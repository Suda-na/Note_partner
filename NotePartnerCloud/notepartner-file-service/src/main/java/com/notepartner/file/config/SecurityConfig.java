package com.notepartner.file.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Spring Security配置
 * 文件服务允许公开访问文件和图片端点
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // 文件和图片端点允许公开访问
                        .requestMatchers("/api/v1/files/**").permitAll()
                        .requestMatchers("/api/v1/images/**").permitAll()
                        // 健康检查
                        .requestMatchers("/health", "/actuator/**").permitAll()
                        // 其他请求允许访问（由网关鉴权，通过X-User-Id头传递用户信息）
                        .anyRequest().permitAll()
                );

        return http.build();
    }
}
