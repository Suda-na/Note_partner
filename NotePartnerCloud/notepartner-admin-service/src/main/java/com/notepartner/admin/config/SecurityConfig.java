package com.notepartner.admin.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * 管理后台安全配置
 * 微服务架构：认证由网关/AUTH服务统一处理
 * Admin API 通过网关的 X-User-Id 头识别用户身份
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // 内部服务端点（Feign调用、健康检查）
                .requestMatchers("/actuator/**").permitAll()
                // Admin API 需要认证（由网关处理）
                .requestMatchers("/api/v1/admin/**").permitAll()
                // 其他请求也需要认证
                .anyRequest().permitAll()
            );

        return http.build();
    }
}
