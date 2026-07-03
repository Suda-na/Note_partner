package com.notepartner.user.controller;

import com.notepartner.common.enums.UserStatus;
import com.notepartner.common.result.R;
import com.notepartner.user.entity.User;
import com.notepartner.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * 用户服务管理数据端点
 * 供 admin-service 通过 Feign 调用，提供统计数据
 */
@RestController
@RequestMapping("/api/v1/users/admin")
@RequiredArgsConstructor
public class AdminUserDataController {

    private final UserRepository userRepository;

    /**
     * 获取用户总数
     */
    @GetMapping("/count")
    public R<Long> getUserCount() {
        return R.ok(userRepository.count());
    }

    /**
     * 获取活跃用户数
     */
    @GetMapping("/count/active")
    public R<Long> getActiveUserCount() {
        return R.ok(userRepository.countByStatus(UserStatus.ACTIVE));
    }

    /**
     * 获取待审核用户数
     */
    @GetMapping("/count/pending")
    public R<Long> getPendingUserCount() {
        return R.ok(userRepository.countByStatus(UserStatus.PENDING));
    }

    /**
     * 获取管理员用户数
     */
    @GetMapping("/count/admin")
    public R<Long> getAdminUserCount() {
        // role=1 是管理员角色
        return R.ok(userRepository.countByRole(1));
    }

    /**
     * 获取今日新增用户数
     */
    @GetMapping("/count/today-new")
    public R<Long> getTodayNewUsers() {
        LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        return R.ok(userRepository.countByCreatedAtAfter(todayStart));
    }

    /**
     * 获取用户统计数据
     */
    @GetMapping("/stats")
    public R<Map<String, Object>> getUserStats() {
        Map<String, Object> stats = new HashMap<>();
        long totalCount = userRepository.count();
        long activeCount = userRepository.countByStatus(UserStatus.ACTIVE);
        long pendingCount = userRepository.countByStatus(UserStatus.PENDING);
        long adminCount = userRepository.countByRole(1);
        
        LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        long todayNew = userRepository.countByCreatedAtAfter(todayStart);
        
        stats.put("totalCount", totalCount);
        stats.put("activeCount", activeCount);
        stats.put("pendingCount", pendingCount);
        stats.put("adminCount", adminCount);
        stats.put("todayNew", todayNew);
        
        return R.ok(stats);
    }

    /**
     * 获取每日新增用户趋势
     */
    @GetMapping("/stats/daily-trend")
    public R<List<Map<String, Object>>> getDailyUserTrend(@RequestParam(defaultValue = "30") int days) {
        LocalDateTime startDate = LocalDateTime.now().minusDays(days);
        List<Object[]> results = userRepository.countByDateAfter(startDate);
        
        List<Map<String, Object>> trend = new ArrayList<>();
        for (Object[] row : results) {
            Map<String, Object> item = new HashMap<>();
            item.put("date", row[0] != null ? row[0].toString() : "");
            item.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            trend.add(item);
        }
        
        return R.ok(trend);
    }

    /**
     * 获取最近注册用户
     */
    @GetMapping("/recent")
    public R<List<Map<String, Object>>> getRecentUsers(@RequestParam(defaultValue = "5") int limit) {
        List<User> users = userRepository.findTop5ByOrderByCreatedAtDesc();
        
        List<Map<String, Object>> result = new ArrayList<>();
        for (User user : users) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", user.getId());
            item.put("email", user.getEmail());
            item.put("fullName", user.getFullName());
            item.put("status", user.getStatus() != null ? user.getStatus().name() : "UNKNOWN");
            item.put("role", user.getRole() != null ? String.valueOf(user.getRole()) : "3");
            item.put("profilePicture", user.getProfilePicture());
            item.put("createdAt", user.getCreatedAt());
            result.add(item);
        }
        
        return R.ok(result);
    }
}
