package com.notepartner.user.controller;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.notepartner.common.result.R;
import com.notepartner.user.service.UserBehaviorService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 用户行为分析数据端点
 * 供 admin-service 通过 Feign 调用
 */
@RestController
@RequestMapping("/api/v1/users/admin")
@RequiredArgsConstructor
@Slf4j
public class UserAnalyticsController {

    private final UserBehaviorService userBehaviorService;

    /**
     * 获取用户行为分析数据
     */
    @GetMapping("/analytics")
    public R<Map<String, Object>> getUserAnalytics(@RequestParam(defaultValue = "7") int days) {
        log.info("获取用户行为分析数据: days={}", days);
        return R.ok(userBehaviorService.getUserAnalytics(days));
    }
}
