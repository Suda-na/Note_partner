package com.notepartner.user.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.notepartner.user.entity.UserBehavior;
import com.notepartner.user.repository.UserBehaviorRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 用户行为日志服务
 * 记录行为日志并提供分析数据
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class UserBehaviorService {

    private final UserBehaviorRepository userBehaviorRepository;

    /**
     * 记录用户行为
     */
    @Transactional
    public void logBehavior(Long userId, String action, String targetType, Long targetId) {
        if (userId == null || action == null || action.isBlank()) {
            return;
        }
        try {
            UserBehavior behavior = UserBehavior.builder()
                    .userId(userId)
                    .action(action)
                    .targetType(targetType)
                    .targetId(targetId)
                    .build();
            userBehaviorRepository.save(behavior);
        } catch (Exception e) {
            log.warn("记录用户行为失败: {}", e.getMessage());
        }
    }

    /**
     * 获取用户行为分析数据
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getUserAnalytics(int days) {
        if (days < 1) days = 7;
        if (days > 90) days = 90;

        LocalDateTime startDate = LocalDate.now().minusDays(days).atStartOfDay();
        LocalDateTime now = LocalDateTime.now();

        Map<String, Object> result = new LinkedHashMap<>();

        // DAU/WAU/MAU
        long dau = userBehaviorRepository.countActiveUsersAfter(LocalDate.now().atStartOfDay());
        LocalDateTime weekStart = now.minusDays(7);
        long wau = userBehaviorRepository.countWeeklyActiveUsers(weekStart, now);
        long mau = userBehaviorRepository.countMonthlyActiveUsers(now.minusMonths(1));

        result.put("dau", dau);
        result.put("wau", wau);
        result.put("mau", mau);

        // DAU 趋势
        List<Map<String, Object>> dauTrend = new ArrayList<>();
        userBehaviorRepository.getDailyActiveUsers(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", row[0] != null ? row[0].toString() : "");
            m.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            dauTrend.add(m);
        });
        result.put("dauTrend", dauTrend);

        // 操作分布
        List<Map<String, Object>> actionDist = new ArrayList<>();
        userBehaviorRepository.getActionDistribution(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("action", row[0]);
            m.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            actionDist.add(m);
        });
        result.put("actionDistribution", actionDist);

        // 功能使用
        List<Map<String, Object>> featureUsage = new ArrayList<>();
        userBehaviorRepository.getFeatureUsage(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("feature", row[0]);
            m.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            featureUsage.add(m);
        });
        result.put("featureUsage", featureUsage);

        // 最活跃用户
        List<Map<String, Object>> activeUsers = new ArrayList<>();
        userBehaviorRepository.getMostActiveUsers(startDate).forEach(row -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("userId", row[0] instanceof Number ? ((Number) row[0]).longValue() : row[0]);
            m.put("fullName", row[1]);
            m.put("email", row[2]);
            m.put("count", row[3] != null ? ((Number) row[3]).longValue() : 0L);
            activeUsers.add(m);
        });
        result.put("mostActiveUsers", activeUsers);

        // 留存率计算
        LocalDate today = LocalDate.now();
        List<Map<String, Object>> retentionData = new ArrayList<>();

        int retentionDays = Math.min(days, 30);
        for (int i = retentionDays - 1; i >= 1; i--) {
            LocalDate cohortDate = today.minusDays(i);
            LocalDate day1Date = cohortDate.plusDays(1);
            LocalDate day7Date = cohortDate.plusDays(7);
            LocalDate day30Date = cohortDate.plusDays(30);

            long cohortUsers = userBehaviorRepository.countActiveUsersOnDate(cohortDate);
            if (cohortUsers == 0) continue;

            Map<String, Object> dayData = new LinkedHashMap<>();
            dayData.put("date", cohortDate.toString());
            dayData.put("cohortUsers", cohortUsers);

            if (!day1Date.isAfter(today)) {
                long retained1d = userBehaviorRepository.countRetainedUsers(cohortDate, day1Date);
                double rate1d = cohortUsers > 0 ? (double) retained1d / cohortUsers * 100 : 0;
                dayData.put("retention1d", Math.round(rate1d * 10.0) / 10.0);
                dayData.put("retainedUsers1d", retained1d);
            }

            if (!day7Date.isAfter(today)) {
                long retained7d = userBehaviorRepository.countRetainedUsers(cohortDate, day7Date);
                double rate7d = cohortUsers > 0 ? (double) retained7d / cohortUsers * 100 : 0;
                dayData.put("retention7d", Math.round(rate7d * 10.0) / 10.0);
                dayData.put("retainedUsers7d", retained7d);
            }

            if (!day30Date.isAfter(today)) {
                long retained30d = userBehaviorRepository.countRetainedUsers(cohortDate, day30Date);
                double rate30d = cohortUsers > 0 ? (double) retained30d / cohortUsers * 100 : 0;
                dayData.put("retention30d", Math.round(rate30d * 10.0) / 10.0);
                dayData.put("retainedUsers30d", retained30d);
            }

            retentionData.add(dayData);
        }
        result.put("retentionData", retentionData);

        // 留存率摘要
        double avgRetention1d = 0, avgRetention7d = 0, avgRetention30d = 0;
        int count1d = 0, count7d = 0, count30d = 0;

        for (Map<String, Object> day : retentionData) {
            if (day.containsKey("retention1d")) {
                avgRetention1d += ((Number) day.get("retention1d")).doubleValue();
                count1d++;
            }
            if (day.containsKey("retention7d")) {
                avgRetention7d += ((Number) day.get("retention7d")).doubleValue();
                count7d++;
            }
            if (day.containsKey("retention30d")) {
                avgRetention30d += ((Number) day.get("retention30d")).doubleValue();
                count30d++;
            }
        }

        Map<String, Object> retentionSummary = new LinkedHashMap<>();
        retentionSummary.put("avgRetention1d", count1d > 0 ? Math.round(avgRetention1d / count1d * 10.0) / 10.0 : 0);
        retentionSummary.put("avgRetention7d", count7d > 0 ? Math.round(avgRetention7d / count7d * 10.0) / 10.0 : 0);
        retentionSummary.put("avgRetention30d", count30d > 0 ? Math.round(avgRetention30d / count30d * 10.0) / 10.0 : 0);
        retentionSummary.put("dataPoints1d", count1d);
        retentionSummary.put("dataPoints7d", count7d);
        retentionSummary.put("dataPoints30d", count30d);
        result.put("retentionSummary", retentionSummary);

        return result;
    }
}
