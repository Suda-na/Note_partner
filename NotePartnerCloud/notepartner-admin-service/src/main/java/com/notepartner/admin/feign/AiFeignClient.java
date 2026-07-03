package com.notepartner.admin.feign;

import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * AI服务 Feign 客户端
 * 调用 notepartner-ai-service 的 API
 */
@FeignClient(name = "notepartner-ai-service", contextId = "adminAiClient", fallback = AiFeignClientFallback.class)
public interface AiFeignClient {

    /**
     * 内容审核
     */
    @PostMapping("/api/v1/ai/moderate")
    R<Map<String, Object>> moderateContent(@RequestBody Map<String, String> request);

    /**
     * 获取AI使用统计数据
     */
    @GetMapping("/api/v1/ai/admin/stats")
    R<Map<String, Object>> getAiStats(@RequestParam(defaultValue = "30") int days);

    /**
     * 获取AI调用总数
     */
    @GetMapping("/api/v1/ai/admin/stats/total-calls")
    R<Long> getTotalCalls(@RequestParam(defaultValue = "30") int days);

    /**
     * 获取AI调用成功率
     */
    @GetMapping("/api/v1/ai/admin/stats/success-rate")
    R<Double> getSuccessRate(@RequestParam(defaultValue = "30") int days);

    /**
     * 通用 AI 分析
     */
    @PostMapping("/api/v1/ai/analyze")
    R<Map<String, Object>> analyze(@RequestBody Map<String, String> request);
}
