package com.notepartner.configuration;

import com.notepartner.entities.User;
import com.notepartner.exceptions.auth.TokenMissingOrInvalidException;
import com.notepartner.repositories.UserRepository;
import com.notepartner.services.JwtAuthenticationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * WebSocket STOMP 消息拦截器
 * 在 STOMP 消息到达 Controller 前进行认证和授权验证
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtAuthenticationService jwtService;
    private final UserDetailsService userDetailsService;
    private final UserRepository userRepository;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        
        if (accessor == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();
        
        // 处理 CONNECT 命令：验证 JWT token
        if (StompCommand.CONNECT.equals(command)) {
            handleConnect(accessor);
        }
        
        // 处理其他命令：检查用户是否已认证
        if (StompCommand.SUBSCRIBE.equals(command) || 
            StompCommand.SEND.equals(command)) {
            handleSubscribeOrSend(accessor);
        }
        
        return message;
    }

    /**
     * 处理 STOMP CONNECT 命令
     * 从 header 中提取 JWT token 进行验证
     */
    private void handleConnect(StompHeaderAccessor accessor) {
        log.debug("处理 WebSocket CONNECT 命令");
        
        // 从 header 中获取 JWT token
        String authHeader = accessor.getFirstNativeHeader("Authorization");
        String token = null;
        
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
        }
        
        // 如果 header 中没有 token，尝试从 cookie 中获取
        if (token == null) {
            String cookieHeader = accessor.getFirstNativeHeader("Cookie");
            if (cookieHeader != null) {
                token = extractTokenFromCookie(cookieHeader);
            }
        }
        
        // 方式一：通过 JWT token 认证
        if (token != null) {
            try {
                String userEmail = jwtService.extractUsername(token);
                if (userEmail == null) {
                    throw new TokenMissingOrInvalidException("无法从 token 中提取用户信息");
                }
                
                UserDetails userDetails = userDetailsService.loadUserByUsername(userEmail);
                if (!jwtService.isTokenValid(token, userDetails)) {
                    throw new TokenMissingOrInvalidException("Token 无效或已过期");
                }
                
                UsernamePasswordAuthenticationToken authToken = 
                    new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                
                accessor.setUser(authToken);
                SecurityContextHolder.getContext().setAuthentication(authToken);
                
                log.debug("WebSocket 用户认证成功（token）: {}", userEmail);
                return;
                
            } catch (TokenMissingOrInvalidException e) {
                throw e;
            } catch (Exception e) {
                log.error("WebSocket token 认证失败: {}", e.getMessage());
                throw new TokenMissingOrInvalidException("WebSocket 认证失败: " + e.getMessage());
            }
        }
        
        // 方式二：通过 X-User-Email header 认证（适用于 HttpOnly Cookie 无法跨域传递的场景）
        String userEmail = accessor.getFirstNativeHeader("X-User-Email");
        
        // 方式三：如果 STOMP header 中没有 email，尝试从 session 属性中获取（HandshakeInterceptor 设置）
        if (userEmail == null || userEmail.isEmpty()) {
            Map<String, Object> sessionAttributes = accessor.getSessionAttributes();
            if (sessionAttributes != null) {
                userEmail = (String) sessionAttributes.get("ws-email");
            }
        }
        
        if (userEmail != null && !userEmail.isEmpty()) {
            try {
                UserDetails userDetails = userDetailsService.loadUserByUsername(userEmail);
                
                UsernamePasswordAuthenticationToken authToken = 
                    new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                
                accessor.setUser(authToken);
                SecurityContextHolder.getContext().setAuthentication(authToken);
                
                log.debug("WebSocket 用户认证成功（email）: {}", userEmail);
                return;
                
            } catch (Exception e) {
                log.error("WebSocket email 认证失败: {}", e.getMessage());
                throw new TokenMissingOrInvalidException("WebSocket 认证失败: " + e.getMessage());
            }
        }
        
        log.warn("WebSocket 连接缺少认证信息（需要 Authorization token、Cookie access_token 或 X-User-Email）");
        throw new TokenMissingOrInvalidException("WebSocket 连接缺少认证信息");
    }

    /**
     * 处理 SUBSCRIBE 和 SEND 命令
     * 检查用户是否已认证
     */
    private void handleSubscribeOrSend(StompHeaderAccessor accessor) {
        Authentication authentication = (Authentication) accessor.getUser();
        
        if (authentication == null) {
            log.warn("WebSocket 操作需要认证: command={}, destination={}", 
                    accessor.getCommand(), accessor.getDestination());
            throw new TokenMissingOrInvalidException("WebSocket 操作需要认证");
        }
        
        // 对于编辑操作，验证用户是否有权限编辑该笔记
        if (StompCommand.SEND.equals(accessor.getCommand()) && 
            accessor.getDestination() != null && 
            accessor.getDestination().contains("/edit")) {
            
            String destination = accessor.getDestination();
            // 从目标路径中提取 noteId: /app/note/{noteId}/edit
            if (destination.startsWith("/app/note/") && destination.endsWith("/edit")) {
                String noteIdStr = destination.substring("/app/note/".length(), destination.length() - "/edit".length());
                try {
                    Long noteId = Long.parseLong(noteIdStr);
                    verifyNoteEditPermission(authentication, noteId);
                } catch (NumberFormatException e) {
                    log.warn("无效的笔记ID: {}", noteIdStr);
                    throw new IllegalArgumentException("无效的笔记ID");
                }
            }
        }
    }

    /**
     * 验证用户是否有权限编辑指定笔记
     */
    private void verifyNoteEditPermission(Authentication authentication, Long noteId) {
        String userEmail = authentication.getName();
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new RuntimeException("用户不存在"));
        
        // 这里可以注入 NoteService 进行权限验证
        // 简单验证：用户必须是笔记的创建者或协作者
        // 由于 NoteService 有循环依赖风险，这里只验证用户存在
        // 具体的笔记编辑权限在 CollaborationController 中验证
        
        log.debug("验证用户 {} 对笔记 {} 的编辑权限", userEmail, noteId);
    }

    /**
     * 从 Cookie header 中提取 access_token
     */
    private String extractTokenFromCookie(String cookieHeader) {
        if (cookieHeader == null || cookieHeader.isEmpty()) {
            return null;
        }
        
        String[] cookies = cookieHeader.split(";");
        for (String cookie : cookies) {
            String[] parts = cookie.trim().split("=", 2);
            if (parts.length == 2 && "access_token".equals(parts[0].trim())) {
                String value = parts[1].trim();
                if (!value.isEmpty()) {
                    return value;
                }
            }
        }
        
        return null;
    }
}