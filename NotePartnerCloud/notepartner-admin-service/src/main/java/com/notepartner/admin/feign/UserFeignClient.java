package com.notepartner.admin.feign;

import com.notepartner.admin.dto.UserResponseDto;
import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;

/**
 * 用户服务 Feign 客户端
 * 调用 notepartner-user-service 的 API
 */
@FeignClient(name = "notepartner-user-service", contextId = "adminUserClient", fallback = UserFeignClientFallback.class)
public interface UserFeignClient {

    /**
     * 根据ID获取用户
     */
    @GetMapping("/api/v1/users/{id}")
    R<UserResponseDto> getUserById(@PathVariable("id") Long id);

    /**
     * 根据邮箱获取用户
     */
    @GetMapping("/api/v1/users/email/{email}")
    R<UserResponseDto> getUserByEmail(@PathVariable("email") String email);

    /**
     * 批量获取用户
     */
    @GetMapping("/api/v1/users/batch")
    R<List<UserResponseDto>> getUsersByIds(@RequestParam("ids") List<Long> ids);

    /**
     * 获取用户总数
     */
    @GetMapping("/api/v1/users/admin/count")
    R<Long> getUserCount();

    /**
     * 获取活跃用户数
     */
    @GetMapping("/api/v1/users/admin/count/active")
    R<Long> getActiveUserCount();

    /**
     * 获取待审核用户数
     */
    @GetMapping("/api/v1/users/admin/count/pending")
    R<Long> getPendingUserCount();

    /**
     * 获取管理员用户数
     */
    @GetMapping("/api/v1/users/admin/count/admin")
    R<Long> getAdminUserCount();

    /**
     * 获取今日新增用户数
     */
    @GetMapping("/api/v1/users/admin/count/today-new")
    R<Long> getTodayNewUsers();

    /**
     * 获取用户统计数据
     */
    @GetMapping("/api/v1/users/admin/stats")
    R<Map<String, Object>> getUserStats();

    /**
     * 获取每日新增用户趋势
     */
    @GetMapping("/api/v1/users/admin/stats/daily-trend")
    R<List<Map<String, Object>>> getDailyUserTrend(@RequestParam(defaultValue = "30") int days);

    /**
     * 获取最近注册用户
     */
    @GetMapping("/api/v1/users/admin/recent")
    R<List<Map<String, Object>>> getRecentUsers(@RequestParam(defaultValue = "5") int limit);

    /**
     * 获取用户行为分析数据
     */
    @GetMapping("/api/v1/users/admin/analytics")
    R<Map<String, Object>> getUserAnalytics(@RequestParam(defaultValue = "7") int days);

    // ==================== 用户管理端点 ====================

    /**
     * 获取用户列表（分页，支持搜索、状态、角色筛选）
     */
    @GetMapping("/api/v1/users/admin/manage/list")
    R<Page<UserResponseDto>> getUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String role,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder);

    /**
     * 更新用户角色
     */
    @PutMapping("/api/v1/users/admin/manage/{userId}/role")
    R<UserResponseDto> updateUserRole(
            @PathVariable("userId") Long userId,
            @RequestBody Map<String, Object> body);

    /**
     * 更新用户状态
     */
    @PutMapping("/api/v1/users/admin/manage/{userId}/status")
    R<UserResponseDto> updateUserStatus(
            @PathVariable("userId") Long userId,
            @RequestBody Map<String, String> body);

    /**
     * 删除用户（软删除）
     */
    @DeleteMapping("/api/v1/users/admin/manage/{userId}")
    R<Void> deleteUser(@PathVariable("userId") Long userId);

    /**
     * 批量更新用户状态
     */
    @PutMapping("/api/v1/users/admin/manage/batch/status")
    R<Void> batchUpdateUserStatus(@RequestBody Map<String, Object> body);

    /**
     * 批量删除用户
     */
    @DeleteMapping("/api/v1/users/admin/manage/batch")
    R<Void> batchDeleteUsers(@RequestBody Map<String, Object> body);

    /**
     * 审批用户注册
     */
    @PutMapping("/api/v1/users/admin/manage/{userId}/approve")
    R<UserResponseDto> approveUser(@PathVariable("userId") Long userId);

    /**
     * 拒绝用户注册
     */
    @PutMapping("/api/v1/users/admin/manage/{userId}/reject")
    R<UserResponseDto> rejectUser(@PathVariable("userId") Long userId);

    /**
     * 重置用户密码
     */
    @PostMapping("/api/v1/users/admin/manage/{userId}/reset-password")
    R<Void> resetPassword(
            @PathVariable("userId") Long userId,
            @RequestBody Map<String, Object> body);

    /**
     * 更新用户基本信息（姓名、邮箱等）
     */
    @PutMapping("/api/v1/users/admin/manage/{userId}/info")
    R<UserResponseDto> updateUserInfo(
            @PathVariable("userId") Long userId,
            @RequestBody Map<String, Object> body);
}
