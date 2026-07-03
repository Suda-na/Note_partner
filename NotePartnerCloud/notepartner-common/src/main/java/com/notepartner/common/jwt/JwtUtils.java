package com.notepartner.common.jwt;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;
import java.util.function.Function;

/**
 * JWT工具类
 */
@Slf4j
@Component
public class JwtUtils {

    private final JwtProperties props;
    private final SecretKey key;

    @Autowired
    public JwtUtils(JwtProperties props) {
        this.props = props;
        String secretKey = props.getSecretKey();
        if (secretKey == null || secretKey.isEmpty()) {
            secretKey = "notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes";
            log.warn("JWT secret key not configured, using default key");
        }
        this.key = Keys.hmacShaKeyFor(secretKey.getBytes(StandardCharsets.UTF_8));
    }

    /**
     * 生成令牌
     *
     * @param subject 主题（通常是用户名）
     * @param claims  自定义声明
     * @param expirationMs 过期时间（毫秒）
     * @return JWT令牌
     */
    public String generateToken(String subject, Map<String, Object> claims, long expirationMs) {
        return Jwts.builder()
                .setClaims(claims)
                .setSubject(subject)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + expirationMs))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    /**
     * 生成访问令牌
     *
     * @param subject 主题
     * @param claims  自定义声明
     * @return 访问令牌
     */
    public String generateAccessToken(String subject, Map<String, Object> claims) {
        return generateToken(subject, claims, props.getAccessExpirationTime());
    }

    /**
     * 生成刷新令牌
     *
     * @param subject 主题
     * @param claims  自定义声明
     * @return 刷新令牌
     */
    public String generateRefreshToken(String subject, Map<String, Object> claims) {
        return generateToken(subject, claims, props.getRefreshExpirationTime());
    }

    /**
     * 解析令牌
     *
     * @param token JWT令牌
     * @return Claims对象
     */
    public Claims parseToken(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    /**
     * 验证令牌
     *
     * @param token JWT令牌
     * @return 是否有效
     */
    public boolean validateToken(String token) {
        try {
            parseToken(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            log.warn("JWT token validation failed: {}", e.getMessage());
            return false;
        }
    }

    /**
     * 从令牌中获取用户名
     *
     * @param token JWT令牌
     * @return 用户名
     */
    public String getUsernameFromToken(String token) {
        return getClaimFromToken(token, Claims::getSubject);
    }

    /**
     * 从令牌中获取过期时间
     *
     * @param token JWT令牌
     * @return 过期时间
     */
    public Date getExpirationDateFromToken(String token) {
        return getClaimFromToken(token, Claims::getExpiration);
    }

    /**
     * 从令牌中获取指定声明
     *
     * @param token          JWT令牌
     * @param claimsResolver 声明解析函数
     * @return 声明值
     */
    public <T> T getClaimFromToken(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = parseToken(token);
        return claimsResolver.apply(claims);
    }

    /**
     * 判断令牌是否过期
     *
     * @param token JWT令牌
     * @return 是否过期
     */
    public boolean isTokenExpired(String token) {
        try {
            final Date expiration = getExpirationDateFromToken(token);
            return expiration.before(new Date());
        } catch (ExpiredJwtException e) {
            return true;
        }
    }

    /**
     * 判断令牌是否为访问令牌
     *
     * @param token JWT令牌
     * @return 是否为访问令牌
     */
    public boolean isAccessToken(String token) {
        try {
            final Claims claims = parseToken(token);
            long expirationTime = claims.getExpiration().getTime() - claims.getIssuedAt().getTime();
            return expirationTime == props.getAccessExpirationTime();
        } catch (JwtException e) {
            return false;
        }
    }

    /**
     * 判断令牌是否为刷新令牌
     *
     * @param token JWT令牌
     * @return 是否为刷新令牌
     */
    public boolean isRefreshToken(String token) {
        try {
            final Claims claims = parseToken(token);
            long expirationTime = claims.getExpiration().getTime() - claims.getIssuedAt().getTime();
            return expirationTime == props.getRefreshExpirationTime();
        } catch (JwtException e) {
            return false;
        }
    }

    /**
     * 从令牌中获取所有声明
     *
     * @param token JWT令牌
     * @return 所有声明
     */
    public Claims getAllClaimsFromToken(String token) {
        return parseToken(token);
    }

    /**
     * 从Authorization头中提取令牌
     *
     * @param authorizationHeader Authorization头
     * @return 令牌
     */
    public String extractToken(String authorizationHeader) {
        if (authorizationHeader != null && authorizationHeader.startsWith(props.getTokenPrefix())) {
            return authorizationHeader.substring(props.getTokenPrefix().length());
        }
        return null;
    }
}