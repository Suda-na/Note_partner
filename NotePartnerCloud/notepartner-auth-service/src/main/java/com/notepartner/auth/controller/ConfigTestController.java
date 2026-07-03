package com.notepartner.auth.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.Map;

/**
 * 配置测试控制器
 * 用于验证 Nacos 配置中心是否正常工作
 */
@RestController
@RefreshScope  // 配置变更后自动刷新
public class ConfigTestController {

    @Value("${auth.jwt.secret:未配置}")
    private String jwtSecret;

    @Value("${auth.register.enabled:true}")
    private boolean registerEnabled;

    @Value("${spring.datasource.url:未配置}")
    private String datasourceUrl;

    @Value("${spring.data.redis.host:未配置}")
    private String redisHost;

    @GetMapping("/test/config")
    public Map<String, Object> testConfig() {
        Map<String, Object> result = new HashMap<>();
        result.put("jwtSecret", jwtSecret);
        result.put("registerEnabled", registerEnabled);
        result.put("datasourceUrl", datasourceUrl);
        result.put("redisHost", redisHost);
        result.put("message", "Nacos 配置中心测试成功！");
        return result;
    }
}