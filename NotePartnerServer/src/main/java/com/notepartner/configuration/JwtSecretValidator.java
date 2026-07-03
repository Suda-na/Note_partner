package com.notepartner.configuration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
public class JwtSecretValidator {

    @Value("${security.jwt.secret-key}")
    private String jwtSecret;

    @EventListener(ApplicationReadyEvent.class)
    public void validateJwtSecret() {
        if (jwtSecret == null || jwtSecret.isBlank()) {
            log.error("CRITICAL: JWT_SECRET environment variable is not set! " +
                      "The application cannot start without a secure JWT secret key. " +
                      "Please set JWT_SECRET environment variable with a strong secret (at least 64 characters).");
            throw new IllegalStateException("JWT_SECRET environment variable is required but not set");
        }
        if (jwtSecret.length() < 64) {
            log.warn("WARNING: JWT_SECRET is too short ({} characters). " +
                     "For security, it should be at least 64 characters long.", jwtSecret.length());
        }
        log.info("JWT secret key configured successfully (length: {} characters)", jwtSecret.length());
    }
}
