package com.notepartner.configuration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import lombok.extern.slf4j.Slf4j;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@Slf4j
public class SecurityConfiguration {
    private final AuthenticationProvider authenticationProvider;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    @Value("${app.api.prefix}")
    private String uriPrefix;

    public SecurityConfiguration(JwtAuthenticationFilter jwtAuthenticationFilter,
                                 AuthenticationProvider authenticationProvider) {
        this.authenticationProvider = authenticationProvider;
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }


    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        // 修复 BUG-BE-07：移除 http.cors().disable()，让 WebConfig 中的 CorsFilter 生效
        http.csrf(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(request -> request
                        .requestMatchers(uriPrefix + "/auth/login").permitAll()
                        .requestMatchers(uriPrefix + "/auth/signup").permitAll()
                        .requestMatchers(uriPrefix + "/auth/forgot").permitAll()
                        .requestMatchers(uriPrefix + "/auth/verify-otp").permitAll()
                        .requestMatchers(uriPrefix + "/auth/reset-password").permitAll()
                        .requestMatchers(uriPrefix + "/auth/send-register-code").permitAll()
                        .requestMatchers(uriPrefix + "/auth/admin/login").permitAll()
                        .requestMatchers(uriPrefix + "/auth/admin/signup").permitAll()
                        .requestMatchers(uriPrefix + "/auth/refresh-token").permitAll()
                        .requestMatchers(uriPrefix + "/health").permitAll()
                        .requestMatchers(uriPrefix + "/files/**").permitAll()
                        .requestMatchers(HttpMethod.OPTIONS).permitAll()
                        .requestMatchers("/ws/**").permitAll()
                        .requestMatchers(uriPrefix + "/admin/**").hasAnyRole("ADMIN", "SUPER_ADMIN")
                        .anyRequest().authenticated())
                .sessionManagement(manager -> manager.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authenticationProvider(authenticationProvider)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        SecurityFilterChain chain = http.build();
        log.info("Configured security filter chain: {}", chain);
        return chain;
    }


}
