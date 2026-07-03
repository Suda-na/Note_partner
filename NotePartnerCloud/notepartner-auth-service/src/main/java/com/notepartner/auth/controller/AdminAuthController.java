package com.notepartner.auth.controller;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.notepartner.common.result.R;
import com.notepartner.auth.repository.RefreshTokenRepository;
import com.notepartner.auth.repository.LoginHistoryRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 认证服务管理 Controller - 供 admin-service 通过 Feign 调用
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/auth/admin")
@RequiredArgsConstructor
public class AdminAuthController {

    private final RefreshTokenRepository refreshTokenRepository;
    private final LoginHistoryRepository loginHistoryRepository;

    /**
     * 获取今日登录次数
     */
    @GetMapping("/stats/today-login-count")
    public ResponseEntity<R<Long>> getTodayLoginCount() {
        LocalDateTime todayStart = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        long count = loginHistoryRepository.countByCreatedAtAfter(todayStart);
        return ResponseEntity.ok(R.ok(count));
    }

    /**
     * 获取今日登录独立用户数
     */
    @GetMapping("/stats/today-unique-users")
    public ResponseEntity<R<Long>> getTodayUniqueUsers() {
        LocalDateTime todayStart = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        long count = loginHistoryRepository.countDistinctUsersAfter(todayStart);
        return ResponseEntity.ok(R.ok(count));
    }

    /**
     * 获取活跃Token数量
     */
    @GetMapping("/stats/active-tokens")
    public ResponseEntity<R<Long>> getActiveTokenCount() {
        LocalDateTime now = LocalDateTime.now();
        long count = refreshTokenRepository.countByUpdatedAtAfter(now.minusHours(24));
        return ResponseEntity.ok(R.ok(count));
    }

    /**
     * 获取认证统计数据
     */
    @GetMapping("/stats")
    public ResponseEntity<R<Map<String, Object>>> getAuthStats() {
        LocalDateTime todayStart = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        LocalDateTime now = LocalDateTime.now();
        
        Map<String, Object> stats = new HashMap<>();
        stats.put("todayLoginCount", loginHistoryRepository.countByCreatedAtAfter(todayStart));
        stats.put("todayUniqueUsers", loginHistoryRepository.countDistinctUsersAfter(todayStart));
        stats.put("activeTokens", refreshTokenRepository.countByUpdatedAtAfter(now.minusHours(24)));
        
        return ResponseEntity.ok(R.ok(stats));
    }
}