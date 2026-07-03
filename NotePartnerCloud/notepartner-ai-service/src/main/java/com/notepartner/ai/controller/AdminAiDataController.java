package com.notepartner.ai.controller;

import com.notepartner.common.result.R;
import com.notepartner.ai.repository.AiUsageLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

/**
 * AI服务管理数据端点
 * 供 admin-service 通过 Feign 调用，提供统计数据
 */
@RestController
@RequestMapping("/api/v1/ai/admin")
@RequiredArgsConstructor
public class AdminAiDataController {

    private final AiUsageLogRepository aiUsageLogRepository;

    /**
     * 获取AI使用统计数据
     */
    @GetMapping("/stats")
    public R<Map<String, Object>> getAiStats(@RequestParam(defaultValue = "30") int days) {
        LocalDateTime startDate = LocalDateTime.now().minusDays(days);
        
        Map<String, Object> stats = new HashMap<>();
        long totalCalls = aiUsageLogRepository.countAfter(startDate);
        long successCalls = aiUsageLogRepository.countSuccessAfter(startDate);
        long failCalls = aiUsageLogRepository.countFailAfter(startDate);
        BigDecimal totalCost = aiUsageLogRepository.getTotalCostAfter(startDate);
        Long totalTokens = aiUsageLogRepository.getTotalTokensAfter(startDate);
        
        double successRate = totalCalls > 0 ? (double) successCalls / totalCalls * 100 : 0;
        
        stats.put("totalCalls", totalCalls);
        stats.put("successCalls", successCalls);
        stats.put("failCalls", failCalls);
        stats.put("successRate", Math.round(successRate * 100.0) / 100.0);
        stats.put("totalCost", totalCost);
        stats.put("totalTokens", totalTokens);
        stats.put("days", days);
        
        // 按功能类型统计
        List<Object[]> featureStats = aiUsageLogRepository.getUsageByFeatureType(startDate);
        List<Map<String, Object>> featureList = new ArrayList<>();
        for (Object[] row : featureStats) {
            Map<String, Object> item = new HashMap<>();
            item.put("featureType", row[0] != null ? row[0].toString() : "unknown");
            item.put("featureTypeLabel", getFeatureTypeLabel(row[0]));
            item.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            item.put("tokens", row[2] != null ? ((Number) row[2]).longValue() : 0L);
            item.put("cost", toDouble(row[3]));
            featureList.add(item);
        }
        stats.put("featureStats", featureList);

        // 每日使用趋势
        List<Object[]> dailyUsage = aiUsageLogRepository.getDailyUsage(startDate);
        List<Map<String, Object>> dailyTrend = new ArrayList<>();
        for (Object[] row : dailyUsage) {
            Map<String, Object> item = new HashMap<>();
            item.put("date", row[0] != null ? row[0].toString() : "");
            item.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            item.put("tokens", row[2] != null ? ((Number) row[2]).longValue() : 0L);
            item.put("cost", toDouble(row[3]));
            dailyTrend.add(item);
        }
        stats.put("dailyTrend", dailyTrend);

        // Top 用户（限制前 20，避免数据量过大）
        List<Object[]> topUsers = aiUsageLogRepository.getTopUsers(startDate);
        List<Map<String, Object>> topUserList = new ArrayList<>();
        int topUserLimit = Math.min(topUsers.size(), 20);
        for (int i = 0; i < topUserLimit; i++) {
            Object[] row = topUsers.get(i);
            Map<String, Object> item = new HashMap<>();
            item.put("userId", row[0] != null ? ((Number) row[0]).longValue() : 0L);
            item.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            item.put("tokens", row[2] != null ? ((Number) row[2]).longValue() : 0L);
            item.put("cost", toDouble(row[3]));
            topUserList.add(item);
        }
        stats.put("topUsers", topUserList);

        return R.ok(stats);
    }

    private String getFeatureTypeLabel(Object featureType) {
        if (featureType == null) {
            return "未知";
        }
        return switch (featureType.toString()) {
            case "summary" -> "笔记摘要";
            case "assistant" -> "AI 助手";
            case "auto_tag" -> "智能标签";
            case "content_review" -> "内容审核";
            case "search" -> "AI 搜索";
            default -> featureType.toString();
        };
    }

    private double toDouble(Object value) {
        if (value == null) {
            return 0.0;
        }
        if (value instanceof Number) {
            return ((Number) value).doubleValue();
        }
        try {
            return Double.parseDouble(value.toString());
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }

    /**
     * 获取AI调用总数
     */
    @GetMapping("/stats/total-calls")
    public R<Long> getTotalCalls(@RequestParam(defaultValue = "30") int days) {
        LocalDateTime startDate = LocalDateTime.now().minusDays(days);
        return R.ok(aiUsageLogRepository.countAfter(startDate));
    }

    /**
     * 获取AI调用成功率
     */
    @GetMapping("/stats/success-rate")
    public R<Double> getSuccessRate(@RequestParam(defaultValue = "30") int days) {
        LocalDateTime startDate = LocalDateTime.now().minusDays(days);
        long totalCalls = aiUsageLogRepository.countAfter(startDate);
        long successCalls = aiUsageLogRepository.countSuccessAfter(startDate);
        
        double successRate = totalCalls > 0 ? (double) successCalls / totalCalls * 100 : 0;
        return R.ok(Math.round(successRate * 100.0) / 100.0);
    }
}
