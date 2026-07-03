package com.notepartner.admin.feign;

import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 认证服务 Feign 客户端
 * 调用 notepartner-auth-service 的 API
 */
@FeignClient(name = "notepartner-auth-service", contextId = "adminAuthClient", fallback = AuthFeignClientFallback.class)
public interface AuthFeignClient {

    /**
     * 获取认证统计数据
     */
    @GetMapping("/api/v1/auth/admin/stats")
    R<Map<String, Object>> getAuthStats();

    /**
     * 获取今日登录次数
     */
    @GetMapping("/api/v1/auth/admin/stats/today-login-count")
    R<Long> getTodayLoginCount();

    /**
     * 获取今日登录独立用户数
     */
    @GetMapping("/api/v1/auth/admin/stats/today-unique-users")
    R<Long> getTodayUniqueUsers();

    /**
     * 获取活跃Token数量
     */
    @GetMapping("/api/v1/auth/admin/stats/active-tokens")
    R<Long> getActiveTokenCount();
}