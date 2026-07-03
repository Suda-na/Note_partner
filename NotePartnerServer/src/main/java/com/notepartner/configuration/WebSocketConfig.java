package com.notepartner.configuration;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Map;

/**
 * WebSocket 配置
 * 启用 STOMP 协议支持实时协作编辑
 */
@Slf4j
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final WebSocketAuthInterceptor webSocketAuthInterceptor;

    public WebSocketConfig(WebSocketAuthInterceptor webSocketAuthInterceptor) {
        this.webSocketAuthInterceptor = webSocketAuthInterceptor;
    }

    /**
     * 配置消息代理
     * - /topic: 用于广播消息（一对多）
     * - /queue: 用于点对点消息（一对一）
     */
    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic", "/queue");
        config.setApplicationDestinationPrefixes("/app");
    }

    /**
     * 注册 STOMP 端点
     * 客户端通过此端点建立 WebSocket 连接
     * 添加 HandshakeInterceptor 从 SockJS URL 查询参数中提取 email
     */
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns("*")
                .addInterceptors(new HandshakeInterceptor() {
                    @Override
                    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                                   WebSocketHandler wsHandler, Map<String, Object> attributes) {
                        // 从 SockJS URL 查询参数中提取 email
                        try {
                            UriComponentsBuilder uriBuilder = UriComponentsBuilder.fromUri(request.getURI());
                            String email = uriBuilder.build().getQueryParams().getFirst("email");
                            if (email != null && !email.isEmpty()) {
                                attributes.put("ws-email", email);
                                log.debug("Handshake 提取到 email: {}", email);
                            }
                        } catch (Exception e) {
                            log.warn("Handshake 提取 email 失败: {}", e.getMessage());
                        }
                        return true; // 允许握手继续
                    }

                    @Override
                    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                               WebSocketHandler wsHandler, Exception exception) {
                        // 握手完成后的回调，无需处理
                    }
                })
                .withSockJS();
    }

    /**
     * 配置客户端入站通道
     * 注册 WebSocket 认证拦截器
     */
    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(webSocketAuthInterceptor);
    }
}
