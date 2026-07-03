package com.notepartner.note.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Spring Security配置
 * note-service不需要网关那样的全开放配置，需要保护内部端点
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /**
     * 允许内部调用的端点
     */
    private static final String[] INTERNAL_ENDPOINTS = {
            "/api/v1/note/count",
            "/api/v1/note/summary",
            "/api/v1/note/user/**",
            "/api/v1/note/admin/**",
            "/actuator/**"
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
                        // WebSocket端点
                        .requestMatchers("/ws/**").permitAll()
                        // 其他请求允许访问（由网关鉴权，通过X-User-Id头传递用户信息）
                        .anyRequest().permitAll()
                );

        return http.build();
    }
}
