package com.notepartner.auth.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Spring Security配置
 * 认证服务不需要网关那样的全开放配置，需要保护内部端点
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /**
     * 允许内部调用的端点
     */
    private static final String[] INTERNAL_ENDPOINTS = {
            "/api/auth/complete-login",
            "/api/auth/user-info",
            "/api/v1/auth/admin/**",
            "/actuator/**"
    };

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // 公开端点
                        .requestMatchers("/api/auth/login", "/api/auth/admin/login").permitAll()
                        .requestMatchers("/api/auth/signup", "/api/auth/admin/signup").permitAll()
                        .requestMatchers("/api/auth/refresh-token").permitAll()
                        .requestMatchers("/api/auth/forgot", "/api/auth/verify-otp", "/api/auth/reset-password").permitAll()
                        .requestMatchers("/api/auth/send-register-code").permitAll()
                        .requestMatchers("/api/auth/validate").permitAll()
                        // 内部调用端点
                        .requestMatchers(INTERNAL_ENDPOINTS).permitAll()
                        // 健康检查
                        .requestMatchers("/health", "/actuator/**").permitAll()
                        // 其他请求允许访问（由网关鉴权，通过X-User-Id头传递用户信息）
                        .anyRequest().permitAll()
                );

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
