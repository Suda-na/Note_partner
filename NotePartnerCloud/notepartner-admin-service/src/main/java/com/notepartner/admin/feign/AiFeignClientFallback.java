package com.notepartner.admin.feign;

import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

/**
 * AI Feign 客户端降级处理
 * 当 ai-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class AiFeignClientFallback implements AiFeignClient {

    @Override
    public R<Map<String, Object>> moderateContent(Map<String, String> request) {
        log.warn("调用 ai-service 失败，触发降级，内容审核");
        Map<String, Object> result = new HashMap<>();
        result.put("approved", true);
        result.put("reason", "AI服务暂时不可用，默认通过");
        return R.ok(result);
    }

    @Override
    public R<Map<String, Object>> getAiStats(int days) {
        log.warn("调用 ai-service 失败，触发降级，获取AI使用统计数据");
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalCalls", 0);
        stats.put("successRate", 0.0);
        stats.put("averageResponseTime", 0);
        return R.ok(stats);
    }

    @Override
    public R<Long> getTotalCalls(int days) {
        log.warn("调用 ai-service 失败，触发降级，获取AI调用总数");
        return R.ok(0L);
    }

    @Override
    public R<Double> getSuccessRate(int days) {
        log.warn("调用 ai-service 失败，触发降级，获取AI调用成功率");
        return R.ok(0.0);
    }

    @Override
    public R<Map<String, Object>> analyze(Map<String, String> request) {
        log.warn("调用 ai-service 失败，触发降级，通用AI分析");
        Map<String, Object> result = new HashMap<>();
        result.put("result", "AI服务暂时不可用，请稍后再试。");
        return R.ok(result);
    }
}