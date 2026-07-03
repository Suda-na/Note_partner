package com.notepartner.ai.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Spring Security配置
 * AI服务不需要网关那样的全开放配置，需要保护内部端点
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /**
     * 允许内部调用的端点
     */
    private static final String[] INTERNAL_ENDPOINTS = {
            "/api/v1/ai/admin/**",
            "/actuator/**"
    };

    /**
     * 公开端点（不需要 X-User-Id）
     * /config       — 前端检查 AI 是否就绪（ai_ready）
     * /config/status — 管理员诊断 AI 配置
     */
    private static final String[] PUBLIC_ENDPOINTS = {
            "/api/v1/ai/config",
            "/api/v1/ai/config/status"
    };

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // 内部调用端点（Feign调用）
                        .requestMatchers(INTERNAL_ENDPOINTS).permitAll()
                        // 健康检查
                        .requestMatchers("/health", "/actuator/**").permitAll()
                        // 公开配置端点（不需要认证）
                        .requestMatchers(PUBLIC_ENDPOINTS).permitAll()
                        // AI其他端点需要X-User-Id Header（由网关注入）
                        .requestMatchers("/api/v1/ai/**").access((authentication, context) -> {
                            String userId = context.getRequest().getHeader("X-User-Id");
                            if (userId != null && !userId.isBlank()) {
                                return new org.springframework.security.authorization.AuthorizationDecision(true);
                            }
                            return new org.springframework.security.authorization.AuthorizationDecision(false);
                        })
                        // 其他请求拒绝访问
                        .anyRequest().denyAll()
                );

        return http.build();
    }
}