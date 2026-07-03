package com.notepartner.admin.feign;

import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

/**
 * Auth Feign 客户端降级处理
 * 当 auth-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class AuthFeignClientFallback implements AuthFeignClient {

    @Override
    public R<Map<String, Object>> getAuthStats() {
        log.warn("调用 auth-service 失败，触发降级，获取认证统计数据");
        Map<String, Object> stats = new HashMap<>();
        stats.put("todayLoginCount", 0);
        stats.put("todayUniqueUsers", 0);
        stats.put("activeTokens", 0);
        return R.ok(stats);
    }

    @Override
    public R<Long> getTodayLoginCount() {
        log.warn("调用 auth-service 失败，触发降级，获取今日登录次数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getTodayUniqueUsers() {
        log.warn("调用 auth-service 失败，触发降级，获取今日登录独立用户数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getActiveTokenCount() {
        log.warn("调用 auth-service 失败，触发降级，获取活跃Token数量");
        return R.ok(0L);
    }
}