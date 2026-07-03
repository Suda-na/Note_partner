package com.notepartner.auth.service;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;

/**
 * JWT认证服务
 * 负责JWT Token的生成、解析和验证
 */
@Slf4j
@Service
public class JwtAuthenticationService {

    @Value("${security.jwt.secret-key:notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes}")
    private String secretKey;

    @Value("${security.jwt.access-expiration-time}")
    private long accessExpirationTime;

    @Value("${security.jwt.refresh-expiration-time}")
    private long refreshExpirationTime;

    private SecretKey getSigningKey() {
        if (secretKey == null || secretKey.isEmpty()) {
            secretKey = "notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes";
            log.warn("JWT secret key not configured, using default key");
        }
        return Keys.hmacShaKeyFor(secretKey.getBytes(StandardCharsets.UTF_8));
    }

    /**
     * 生成AccessToken
     */
    public String generateToken(Long userId, String email, String username, String role) {
        return generateToken(userId, email, username, role, "access");
    }

    /**
     * 生成带额外Claims的Token
     */
    public String generateToken(Long userId, String email, String username, String role, String tokenType) {
        long expiration = "refresh".equals(tokenType) ? refreshExpirationTime : accessExpirationTime;

        return Jwts.builder()
                .setSubject(String.valueOf(userId))
                .claim("userId", userId)
                .claim("email", email)
                .claim("username", username)
                .claim("role", role)
                .claim("tokenType", tokenType)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + expiration))
                .signWith(getSigningKey(), SignatureAlgorithm.HS256)
                .compact();
    }

    /**
     * 生成RefreshToken
     */
    public String generateRefreshToken(Long userId, String email, String username, String role) {
        return generateToken(userId, email, username, role, "refresh");
    }

    /**
     * 从Token中提取用户ID
     */
    public Long extractUserId(String token) {
        Claims claims = extractAllClaims(token);
        return claims.get("userId", Long.class);
    }

    /**
     * 从Token中提取邮箱
     */
    public String extractEmail(String token) {
        Claims claims = extractAllClaims(token);
        return claims.get("email", String.class);
    }

    /**
     * 从Token中提取用户名
     */
    public String extractUsername(String token) {
        Claims claims = extractAllClaims(token);
        return claims.get("username", String.class);
    }

    /**
     * 从Token中提取角色
     */
    public Integer extractRole(String token) {
        Claims claims = extractAllClaims(token);
        return claims.get("role", Integer.class);
    }

    /**
     * 从Token中提取所有Claims
     */
    public Claims extractAllClaims(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    /**
     * 验证Token是否有效
     */
    public boolean validateToken(String token) {
        try {
            Claims claims = extractAllClaims(token);
            return !isTokenExpired(claims.getExpiration());
        } catch (JwtException | IllegalArgumentException e) {
            log.error("JWT Token验证失败: {}", e.getMessage());
            return false;
        }
    }

    /**
     * 检查Token是否过期
     */
    public boolean isTokenExpired(Date expiration) {
        return expiration.before(new Date());
    }

    /**
     * 检查是否为RefreshToken
     */
    public boolean isRefreshToken(String token) {
        Claims claims = extractAllClaims(token);
        return "refresh".equals(claims.get("tokenType"));
    }

    /**
     * 检查是否为AccessToken
     */
    public boolean isAccessToken(String token) {
        Claims claims = extractAllClaims(token);
        return "access".equals(claims.get("tokenType"));
    }

    /**
     * 获取Token剩余有效时间（毫秒）
     */
    public long getTokenRemainingTime(String token) {
        Claims claims = extractAllClaims(token);
        Date expiration = claims.getExpiration();
        return expiration.getTime() - System.currentTimeMillis();
    }
}
