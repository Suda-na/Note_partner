package com.notepartner.common.jwt;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * JWT配置属性
 */
@Data
@Component
@ConfigurationProperties(prefix = "security.jwt")
public class JwtProperties {

    /**
     * JWT密钥
     */
    private String secretKey = "notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes";

    /**
     * 访问令牌过期时间（毫秒）
     */
    private long accessExpirationTime = 36000000; // 10小时

    /**
     * 刷新令牌过期时间（毫秒）
     */
    private long refreshExpirationTime = 604800000; // 7天

    /**
     * Token前缀
     */
    private String tokenPrefix = "Bearer ";

    /**
     * Token请求头
     */
    private String tokenHeader = "Authorization";
}