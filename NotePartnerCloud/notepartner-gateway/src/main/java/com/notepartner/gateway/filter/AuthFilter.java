package com.notepartner.gateway.filter;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpCookie;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

@Slf4j
@Component
public class AuthFilter implements GlobalFilter, Ordered {

    private static final AntPathMatcher pathMatcher = new AntPathMatcher();

    @Value("${security.jwt.secret-key:notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes}")
    private String secretKey;

    /**
     * 白名单路径（不需要认证）
     */
    private static final List<String> WHITE_LIST = Arrays.asList(
            "/api/auth/login",
            "/api/auth/register",
            "/api/auth/signup",
            "/api/auth/admin/login",
            "/api/auth/admin/signup",
            "/api/auth/send-code",
            "/api/auth/send-register-code",
            "/api/auth/captcha",
            "/api/auth/refresh-token",
            "/api/auth/forgot",
            "/api/auth/verify-otp",
            "/api/auth/reset-password",
            "/api/auth/merchants",
            "/api/health",
            "/api/v1/health",
            "/api/v1/auth/login",
            "/api/v1/auth/signup",
            "/api/v1/auth/admin/login",
            "/api/v1/auth/admin/signup",
            "/api/v1/auth/send-code",
            "/api/v1/auth/send-register-code",
            "/api/v1/auth/refresh-token",
            "/api/v1/auth/forgot",
            "/api/v1/auth/verify-otp",
            "/api/v1/auth/reset-password",
            "/api/v1/ai/config",           // AI公开配置端点（前端检查ai_ready）
            "/api/v1/ai/config/status",    // AI配置诊断端点
            "/api/admin/login",
            "/api/admin/register",
            "/api/v1/files/**",
            "/api/v1/images/**",
            "/api/files/avatars/**",
            "/api/images/**",
            "/ws/**",
            "/actuator/**",
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/doc.html",
            "/webjars/**"
    );

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getPath().value();

        // 检查是否在白名单中
        if (isWhiteListed(path)) {
            return chain.filter(exchange);
        }

        // 优先从 Authorization 头获取 Token，其次从 Cookie 中获取
        String token = null;
        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
        } else {
            // 尝试从 Cookie 中读取 accessToken
            HttpCookie accessTokenCookie = request.getCookies().getFirst("accessToken");
            if (accessTokenCookie != null && !accessTokenCookie.getValue().isEmpty()) {
                token = accessTokenCookie.getValue();
                log.debug("从Cookie中获取Token: {}", path);
            }
        }

        if (token == null || token.isEmpty()) {
            log.warn("请求未携带有效Token: {}", path);
            return unauthorizedResponse(exchange, "未登录，请先登录");
        }
        try {
            // 验证Token
            SecretKey key = Keys.hmacShaKeyFor(secretKey.getBytes(StandardCharsets.UTF_8));
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            // 提取用户信息
            // 注意：auth-service 的 subject 设置为 userId 字符串，不是 email
            String subject = claims.getSubject();
            Object userIdObj = claims.get("userId");
            Object roleObj = claims.get("role");
            Object usernameObj = claims.get("username");

            Long userId = userIdObj != null ? Long.parseLong(userIdObj.toString()) : (subject != null ? Long.parseLong(subject) : null);
            String role = roleObj != null ? roleObj.toString() : "user";
            String username = usernameObj != null ? usernameObj.toString() : "";
            // email 从 subject 获取（subject 存的是 userId），X-User-Email 暂时传 userId
            // 下游服务主要使用 X-User-Id，不依赖 X-User-Email
            String email = subject != null ? subject : "";

            // 将用户信息注入请求头，传递给下游微服务
            ServerHttpRequest mutatedRequest = request.mutate()
                    .header("X-User-Id", userId != null ? userId.toString() : "")
                    .header("X-User-Email", email != null ? email : "")
                    .header("X-User-Role", role)
                    .header("X-User-Username", username != null ? username : "")
                    .build();

            log.debug("Token验证通过: {} [userId={}, email={}, role={}]", path, userId, email, role);
            return chain.filter(exchange.mutate().request(mutatedRequest).build());

        } catch (ExpiredJwtException e) {
            log.warn("Token已过期: {}", path);
            return unauthorizedResponse(exchange, "登录已过期，请重新登录");
        } catch (MalformedJwtException e) {
            log.warn("Token格式无效: {}", path);
            return unauthorizedResponse(exchange, "无效的登录凭证");
        } catch (UnsupportedJwtException e) {
            log.warn("不支持的Token类型: {}", path);
            return unauthorizedResponse(exchange, "不支持的登录凭证类型");
        } catch (IllegalArgumentException e) {
            log.warn("Token参数异常: {}", path);
            return unauthorizedResponse(exchange, "登录凭证无效");
        } catch (Exception e) {
            log.error("Token验证失败: {} - {}", path, e.getMessage());
            return unauthorizedResponse(exchange, "登录验证失败");
        }
    }

    /**
     * 返回401未授权响应
     */
    private Mono<Void> unauthorizedResponse(ServerWebExchange exchange, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);

        String body = String.format(
                "{\"statusCode\":401,\"message\":\"%s\",\"object\":null,\"timestamp\":%d}",
                message, System.currentTimeMillis()
        );
        DataBuffer buffer = response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(buffer));
    }

    /**
     * 检查路径是否在白名单中
     */
    private boolean isWhiteListed(String path) {
        return WHITE_LIST.stream().anyMatch(pattern -> pathMatcher.match(pattern, path));
    }

    @Override
    public int getOrder() {
        return -50;
    }
}