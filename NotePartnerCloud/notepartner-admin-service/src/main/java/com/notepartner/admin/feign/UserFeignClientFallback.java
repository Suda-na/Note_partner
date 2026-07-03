package com.notepartner.admin.feign;

import com.notepartner.admin.dto.UserResponseDto;
import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;

/**
 * User Feign 客户端降级处理
 * 当 user-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class UserFeignClientFallback implements UserFeignClient {

    @Override
    public R<UserResponseDto> getUserById(Long id) {
        log.warn("调用 user-service 失败，触发降级，userId: {}", id);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<UserResponseDto> getUserByEmail(String email) {
        log.warn("调用 user-service 失败，触发降级，email: {}", email);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<List<UserResponseDto>> getUsersByIds(List<Long> ids) {
        log.warn("调用 user-service 失败，触发降级，userIds: {}", ids);
        return R.ok(Collections.emptyList());
    }

    @Override
    public R<Long> getUserCount() {
        log.warn("调用 user-service 失败，触发降级，获取用户总数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getActiveUserCount() {
        log.warn("调用 user-service 失败，触发降级，获取活跃用户数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getPendingUserCount() {
        log.warn("调用 user-service 失败，触发降级，获取待审核用户数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getAdminUserCount() {
        log.warn("调用 user-service 失败，触发降级，获取管理员用户数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getTodayNewUsers() {
        log.warn("调用 user-service 失败，触发降级，获取今日新增用户数");
        return R.ok(0L);
    }

    @Override
    public R<Map<String, Object>> getUserStats() {
        log.warn("调用 user-service 失败，触发降级，获取用户统计数据");
        Map<String, Object> stats = new HashMap<>();
        stats.put("total", 0);
        stats.put("active", 0);
        stats.put("pending", 0);
        stats.put("admin", 0);
        return R.ok(stats);
    }

    @Override
    public R<List<Map<String, Object>>> getDailyUserTrend(int days) {
        log.warn("调用 user-service 失败，触发降级，获取每日新增用户趋势");
        return R.ok(Collections.emptyList());
    }

    @Override
    public R<List<Map<String, Object>>> getRecentUsers(int limit) {
        log.warn("调用 user-service 失败，触发降级，获取最近注册用户");
        return R.ok(Collections.emptyList());
    }

    @Override
    public R<Map<String, Object>> getUserAnalytics(int days) {
        log.warn("调用 user-service 失败，触发降级，获取用户行为分析数据");
        Map<String, Object> analytics = new HashMap<>();
        analytics.put("dau", 0L);
        analytics.put("wau", 0L);
        analytics.put("mau", 0L);
        analytics.put("dauTrend", Collections.emptyList());
        analytics.put("actionDistribution", Collections.emptyList());
        analytics.put("featureUsage", Collections.emptyList());
        analytics.put("mostActiveUsers", Collections.emptyList());
        analytics.put("retentionData", Collections.emptyList());
        Map<String, Object> retentionSummary = new HashMap<>();
        retentionSummary.put("avgRetention1d", 0.0);
        retentionSummary.put("avgRetention7d", 0.0);
        retentionSummary.put("avgRetention30d", 0.0);
        retentionSummary.put("dataPoints1d", 0);
        retentionSummary.put("dataPoints7d", 0);
        retentionSummary.put("dataPoints30d", 0);
        analytics.put("retentionSummary", retentionSummary);
        return R.ok(analytics);
    }

    // ==================== 用户管理端点降级 ====================

    @Override
    public R<Page<UserResponseDto>> getUsers(int page, int size, String keyword, String status,
                                            String role, String sortBy, String sortOrder) {
        log.warn("调用 user-service 失败，触发降级，获取用户列表");
        return R.ok(new PageImpl<>(Collections.emptyList()));
    }

    @Override
    public R<UserResponseDto> updateUserRole(Long userId, Map<String, Object> body) {
        log.warn("调用 user-service 失败，触发降级，更新用户角色，userId: {}", userId);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<UserResponseDto> updateUserStatus(Long userId, Map<String, String> body) {
        log.warn("调用 user-service 失败，触发降级，更新用户状态，userId: {}", userId);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<Void> deleteUser(Long userId) {
        log.warn("调用 user-service 失败，触发降级，删除用户，userId: {}", userId);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<Void> batchUpdateUserStatus(Map<String, Object> body) {
        log.warn("调用 user-service 失败，触发降级，批量更新用户状态");
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<Void> batchDeleteUsers(Map<String, Object> body) {
        log.warn("调用 user-service 失败，触发降级，批量删除用户");
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<UserResponseDto> approveUser(Long userId) {
        log.warn("调用 user-service 失败，触发降级，审批用户注册，userId: {}", userId);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<UserResponseDto> rejectUser(Long userId) {
        log.warn("调用 user-service 失败，触发降级，拒绝用户注册，userId: {}", userId);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<Void> resetPassword(Long userId, Map<String, Object> body) {
        log.warn("调用 user-service 失败，触发降级，重置用户密码，userId: {}", userId);
        return R.fail("用户服务暂时不可用");
    }

    @Override
    public R<UserResponseDto> updateUserInfo(Long userId, Map<String, Object> body) {
        log.warn("调用 user-service 失败，触发降级，更新用户信息，userId: {}", userId);
        return R.fail("用户服务暂时不可用");
    }
}