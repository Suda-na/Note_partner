package com.notepartner.user.controller;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.notepartner.common.annotation.AuthUserId;
import com.notepartner.common.result.R;
import com.notepartner.user.dto.ChangePasswordRequest;
import com.notepartner.user.dto.CollaboratorDto;
import com.notepartner.user.dto.UpdateProfileRequest;
import com.notepartner.user.dto.UserResponseDto;
import com.notepartner.user.entity.User;
import com.notepartner.user.service.UserBehaviorService;
import com.notepartner.user.service.UserService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.alibaba.csp.sentinel.slots.block.BlockException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;

/**
 * 用户微服务 REST API 控制器
 * 提供用户管理接口，供其他微服务通过 Feign 调用
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final UserBehaviorService userBehaviorService;

    /**
     * 记录用户行为（供其他微服务调用）
     */
    @PostMapping("/behavior/log")
    public ResponseEntity<R<Boolean>> logBehavior(@RequestBody Map<String, Object> request) {
        Long userId = request.get("userId") instanceof Number ? ((Number) request.get("userId")).longValue() : null;
        String action = request.get("action") != null ? request.get("action").toString() : null;
        String targetType = request.get("targetType") != null ? request.get("targetType").toString() : null;
        Long targetId = request.get("targetId") instanceof Number ? ((Number) request.get("targetId")).longValue() : null;
        userBehaviorService.logBehavior(userId, action, targetType, targetId);
        return ResponseEntity.ok(R.ok(true));
    }

    /**
     * 获取当前用户信息（从网关透传的 X-User-Id 获取）
     */
    @GetMapping("/me")
    @SentinelResource(value = "getCurrentUser", blockHandler = "getCurrentUserBlockHandler")
    public ResponseEntity<R<UserResponseDto>> getCurrentUser(@AuthUserId Long userId) {
        log.info("获取当前用户信息: userId={}", userId);
        UserResponseDto userDto = userService.getProfile(userId);
        userBehaviorService.logBehavior(userId, "VIEW_PROFILE", "USER", userId);
        return ResponseEntity.ok(R.ok(userDto));
    }

    /**
     * 根据用户ID获取用户信息（供其他微服务调用）
     */
    @GetMapping("/{id}")
    @SentinelResource(value = "getUserById", blockHandler = "getUserByIdBlockHandler")
    public ResponseEntity<R<UserResponseDto>> getUserById(@PathVariable Long id) {
        log.info("获取用户信息: id={}", id);
        UserResponseDto userDto = userService.getProfile(id);
        return ResponseEntity.ok(R.ok(userDto));
    }

    /**
     * 根据邮箱获取用户信息
     */
    @GetMapping("/email/{email}")
    @SentinelResource(value = "getUserByEmail", blockHandler = "getUserByEmailBlockHandler")
    public ResponseEntity<R<UserResponseDto>> getUserByEmail(@PathVariable String email) {
        log.info("根据邮箱获取用户: email={}", email);
        User user = userService.getUserByEmail(email);
        if (user == null) {
            return ResponseEntity.ok(R.ok(null));
        }
        UserResponseDto dto = userService.convertToDto(user);
        return ResponseEntity.ok(R.ok(dto));
    }

    /**
     * 根据多个用户ID批量获取用户信息
     */
    @GetMapping("/batch")
    @SentinelResource(value = "getUsersByIds", blockHandler = "getUsersByIdsBlockHandler")
    public ResponseEntity<R<List<UserResponseDto>>> getUsersByIds(@RequestParam List<Long> ids) {
        log.info("批量获取用户信息: ids={}", ids);
        List<UserResponseDto> users = userService.getUsersByIds(ids);
        return ResponseEntity.ok(R.ok(users));
    }

    /**
     * 根据多个邮箱批量获取用户信息
     */
    @GetMapping("/batch/email")
    @SentinelResource(value = "getUsersByEmails", blockHandler = "getUsersByEmailsBlockHandler")
    public ResponseEntity<R<List<UserResponseDto>>> getUsersByEmails(@RequestParam List<String> emails) {
        log.info("批量根据邮箱获取用户: emails={}", emails);
        List<UserResponseDto> users = userService.getUsersByEmails(emails);
        return ResponseEntity.ok(R.ok(users));
    }

    /**
     * 检查用户是否存在（供笔记服务检查协作者）
     */
    @GetMapping("/exist/{email}")
    @SentinelResource(value = "checkUserExist", blockHandler = "checkUserExistBlockHandler")
    public ResponseEntity<R<CollaboratorDto>> checkUserExist(@PathVariable String email) {
        log.info("检查用户是否存在: email={}", email);
        CollaboratorDto collaboratorDto = userService.checkForUserExist(email);
        return ResponseEntity.ok(R.ok(collaboratorDto));
    }

    /**
     * 修改个人资料
     */
    @PutMapping("/me")
    @SentinelResource(value = "updateProfile", blockHandler = "updateProfileBlockHandler")
    public ResponseEntity<R<UserResponseDto>> updateProfile(
            @AuthUserId Long userId,
            @Valid @RequestBody UpdateProfileRequest request) {
        log.info("修改个人资料: userId={}", userId);
        UserResponseDto updatedUser = userService.updateProfile(userId, request);
        userBehaviorService.logBehavior(userId, "UPDATE_PROFILE", "USER", userId);
        return ResponseEntity.ok(R.ok(updatedUser));
    }

    /**
     * 修改密码
     */
    @PutMapping("/me/password")
    @SentinelResource(value = "changePassword", blockHandler = "changePasswordBlockHandler")
    public ResponseEntity<R<Boolean>> changePassword(
            @AuthUserId Long userId,
            @Valid @RequestBody ChangePasswordRequest request) {
        log.info("修改密码: userId={}", userId);
        userService.changePassword(userId, request);
        userBehaviorService.logBehavior(userId, "CHANGE_PASSWORD", "USER", userId);
        return ResponseEntity.ok(R.ok(true));
    }

    /**
     * 删除用户（软删除）
     */
    @DeleteMapping("/me")
    @SentinelResource(value = "deleteUser", blockHandler = "deleteUserBlockHandler")
    public ResponseEntity<R<Boolean>> deleteUser(@AuthUserId Long userId) {
        log.info("删除用户: userId={}", userId);
        boolean isDeleted = userService.deleteUser(userId);
        userBehaviorService.logBehavior(userId, "DELETE_ACCOUNT", "USER", userId);
        return ResponseEntity.ok(R.ok(isDeleted));
    }

    /**
     * 获取所有用户列表（供管理员使用）
     */
    @GetMapping
    @SentinelResource(value = "getAllUsers", blockHandler = "getAllUsersBlockHandler")
    public ResponseEntity<R<List<UserResponseDto>>> getAllUsers() {
        log.info("获取所有用户列表");
        List<UserResponseDto> users = userService.getAllUsers();
        return ResponseEntity.ok(R.ok(users));
    }

    /**
     * 获取所有用户列表（兼容单体版 /api/v1/users/get 路径）
     */
    @GetMapping("/get")
    @SentinelResource(value = "getAllUsersCompat", blockHandler = "getAllUsersBlockHandler")
    public ResponseEntity<R<List<UserResponseDto>>> getAllUsersCompat() {
        log.info("获取所有用户列表（兼容路径）");
        List<UserResponseDto> users = userService.getAllUsers();
        return ResponseEntity.ok(R.ok(users));
    }

    // Block handlers for Sentinel
    public ResponseEntity<R<UserResponseDto>> getCurrentUserBlockHandler(Long userId, BlockException ex) {
        log.warn("getCurrentUser 被限流, userId: {}", userId);
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<List<UserResponseDto>>> getAllUsersBlockHandler(BlockException ex) {
        log.warn("getAllUsers 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }
}
