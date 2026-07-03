package com.notepartner.user.controller;

import com.notepartner.common.enums.UserRole;
import com.notepartner.common.enums.UserStatus;
import com.notepartner.common.result.R;
import com.notepartner.user.dto.UserResponseDto;
import com.notepartner.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 用户服务管理操作端点
 * 供 admin-service 通过 Feign 调用，提供用户管理功能
 */
@RestController
@RequestMapping("/api/v1/users/admin/manage")
@RequiredArgsConstructor
@Slf4j
public class AdminUserManagementController {

    private final UserService userService;

    /**
     * 获取用户列表（分页，支持搜索、状态、角色筛选）
     */
    @GetMapping("/list")
    public R<Page<UserResponseDto>> getUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String role,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        log.info("管理端获取用户列表: page={}, size={}, keyword={}, status={}, role={}", page, size, keyword, status, role);
        Page<UserResponseDto> result = userService.getUsersForAdmin(page, size, keyword, status, role, sortBy, sortOrder);
        return R.ok(result);
    }

    /**
     * 更新用户角色
     */
    @PutMapping("/{userId}/role")
    public R<UserResponseDto> updateUserRole(
            @PathVariable Long userId,
            @RequestBody Map<String, Object> body) {
        Integer newRole = body.get("role") instanceof Number ? ((Number) body.get("role")).intValue() : null;
        if (newRole == null) {
            // 尝试从字符串解析
            String roleStr = (String) body.get("role");
            if (roleStr != null) {
                try {
                    newRole = UserRole.fromString(roleStr).getValue();
                } catch (IllegalArgumentException e) {
                    return R.fail("无效的角色值: " + roleStr);
                }
            } else {
                return R.fail("缺少 role 参数");
            }
        }
        log.info("管理端更新用户角色: userId={}, newRole={}", userId, newRole);
        UserResponseDto result = userService.updateUserRoleForAdmin(userId, newRole);
        return R.ok(result);
    }

    /**
     * 更新用户状态
     */
    @PutMapping("/{userId}/status")
    public R<UserResponseDto> updateUserStatus(
            @PathVariable Long userId,
            @RequestBody Map<String, String> body) {
        String newStatus = body.get("status");
        if (newStatus == null || newStatus.isBlank()) {
            return R.fail("缺少 status 参数");
        }
        log.info("管理端更新用户状态: userId={}, newStatus={}", userId, newStatus);
        UserStatus status;
        try {
            status = UserStatus.valueOf(newStatus.toUpperCase());
        } catch (IllegalArgumentException e) {
            return R.fail("无效的状态值: " + newStatus);
        }
        UserResponseDto result = userService.updateUserStatusForAdmin(userId, status);
        return R.ok(result);
    }

    /**
     * 删除用户（软删除：设置状态为 INACTIVE）
     */
    @DeleteMapping("/{userId}")
    public R<Void> deleteUser(@PathVariable Long userId) {
        log.info("管理端删除用户: userId={}", userId);
        userService.deleteUserForAdmin(userId);
        return R.ok();
    }

    /**
     * 批量更新用户状态
     */
    @PutMapping("/batch/status")
    public R<Void> batchUpdateUserStatus(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Long> userIds = ((List<Number>) body.get("ids")).stream()
                .map(Number::longValue)
                .toList();
        String status = (String) body.get("status");
        if (userIds == null || userIds.isEmpty()) {
            return R.fail("缺少用户ID列表");
        }
        if (status == null || status.isBlank()) {
            return R.fail("缺少 status 参数");
        }
        log.info("管理端批量更新用户状态: userIds={}, status={}", userIds, status);
        UserStatus userStatus;
        try {
            userStatus = UserStatus.valueOf(status.toUpperCase());
        } catch (IllegalArgumentException e) {
            return R.fail("无效的状态值: " + status);
        }
        userService.batchUpdateUserStatusForAdmin(userIds, userStatus);
        return R.ok();
    }

    /**
     * 批量删除用户
     */
    @DeleteMapping("/batch")
    public R<Void> batchDeleteUsers(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Long> userIds = ((List<Number>) body.get("ids")).stream()
                .map(Number::longValue)
                .toList();
        if (userIds == null || userIds.isEmpty()) {
            return R.fail("缺少用户ID列表");
        }
        log.info("管理端批量删除用户: userIds={}", userIds);
        userService.batchDeleteUsersForAdmin(userIds);
        return R.ok();
    }

    /**
     * 重置用户密码
     */
    @PostMapping("/{userId}/reset-password")
    public R<Void> resetUserPassword(
            @PathVariable Long userId,
            @RequestBody Map<String, Object> body) {
        String newPassword = body.get("newPassword") != null ? body.get("newPassword").toString() : null;
        if (newPassword == null || newPassword.isBlank()) {
            return R.fail("缺少 newPassword 参数");
        }
        log.info("管理端重置用户密码: userId={}", userId);
        userService.resetPasswordForAdmin(userId, newPassword);
        return R.ok();
    }

    /**
     * 更新用户基本信息（姓名等）
     */
    @PutMapping("/{userId}/info")
    public R<UserResponseDto> updateUserInfo(
            @PathVariable Long userId,
            @RequestBody Map<String, Object> body) {
        String fullName = body.get("fullName") != null ? body.get("fullName").toString() : null;
        log.info("管理端更新用户信息: userId={}, fullName={}", userId, fullName);
        UserResponseDto result = userService.updateUserInfoForAdmin(userId, fullName);
        return R.ok(result);
    }

    /**
     * 审批用户注册（将 PENDING 状态改为 ACTIVE）
     */
    @PutMapping("/{userId}/approve")
    public R<UserResponseDto> approveUser(@PathVariable Long userId) {
        log.info("管理端审批用户注册: userId={}", userId);
        UserResponseDto result = userService.updateUserStatusForAdmin(userId, UserStatus.ACTIVE);
        return R.ok(result);
    }

    /**
     * 拒绝用户注册（将 PENDING 状态改为 REJECTED）
     */
    @PutMapping("/{userId}/reject")
    public R<UserResponseDto> rejectUser(@PathVariable Long userId) {
        log.info("管理端拒绝用户注册: userId={}", userId);
        UserResponseDto result = userService.updateUserStatusForAdmin(userId, UserStatus.REJECTED);
        return R.ok(result);
    }
}
