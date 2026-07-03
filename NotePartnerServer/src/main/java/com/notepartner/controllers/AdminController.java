package com.notepartner.controllers;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;

import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.notepartner.common.result.R;
import com.notepartner.dto.BatchRequest;
import com.notepartner.dto.admin.*;
import com.notepartner.entities.AdminOperationLog;
import com.notepartner.entities.NoteTemplate;
import com.notepartner.entities.SystemConfig;
import com.notepartner.entities.User;
import com.notepartner.enums.UserRole;
import com.notepartner.repositories.AdminOperationLogRepository;
import com.notepartner.repositories.LoginHistoryRepository;
import com.notepartner.repositories.SystemConfigRepository;
import com.notepartner.repositories.UserRepository;
import com.notepartner.services.AdminService;
import com.notepartner.services.AIService;
import com.notepartner.utility.Utils;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@RestController
@RequestMapping("${app.api.prefix}/admin")
@RequiredArgsConstructor
@Slf4j
public class AdminController {

    private final AdminService adminService;
    private final AIService aiService;
    private final UserRepository userRepository;
    private final LoginHistoryRepository loginHistoryRepository;
    private final AdminOperationLogRepository adminOperationLogRepository;
    private final SystemConfigRepository systemConfigRepository;

    // ========== 仪表盘 ==========

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<DashboardStatsDTO>> getDashboardStats() {
        return ResponseEntity.ok(R.ok(adminService.getDashboardStats()));
    }

    @GetMapping("/dashboard/trend")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> getDashboardTrend(
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(R.ok(adminService.getDashboardTrend(days)));
    }

    // ========== 认证统计 ==========

    @GetMapping("/auth/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getAuthStats() {
        LocalDateTime todayStart = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        long totalLoginCountToday = loginHistoryRepository.countByCreatedAtAfter(todayStart);
        long uniqueLoginUsersToday = loginHistoryRepository.countDistinctUsersAfter(todayStart);
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.countActiveUsers(Utils.Status.ACTIVE);
        long adminUsers = userRepository.countByRole(UserRole.ADMIN.getValue()) +
                          userRepository.countByRole(UserRole.SUPER_ADMIN.getValue());
        long pendingUsers = userRepository.countByStatus(Utils.Status.PENDING);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalLoginCountToday", totalLoginCountToday);
        stats.put("uniqueLoginUsersToday", uniqueLoginUsersToday);
        stats.put("totalUsers", totalUsers);
        stats.put("activeUsers", activeUsers);
        stats.put("adminUsers", adminUsers);
        stats.put("pendingUsers", pendingUsers);
        return ResponseEntity.ok(R.ok(stats));
    }

    // ========== 用户管理 ==========

    @GetMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<AdminUserDTO>>> getUsers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String role,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getUsers(page, size, keyword, status, role, sortBy, sortOrder)));
    }

    @GetMapping("/users/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getUserStats() {
        return ResponseEntity.ok(R.ok(adminService.getUserStats()));
    }

    @GetMapping("/users/{userId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<AdminUserDTO>> getUserById(@PathVariable Long userId) {
        return ResponseEntity.ok(R.ok(adminService.getUserById(userId)));
    }

    @PutMapping("/users/{userId}/role")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<AdminUserDTO>> updateUserRole(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserRoleRequest request,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.updateUserRole(userId, request.getRole(), admin)));
    }

    @PutMapping("/users/{userId}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<AdminUserDTO>> updateUserStatus(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserStatusRequest request,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.updateUserStatus(userId, request.getStatus(), admin)));
    }

    @PutMapping("/users/{userId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<AdminUserDTO>> updateUserInfo(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserInfoRequest request,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.updateUserInfo(userId, request, admin)));
    }

    @DeleteMapping("/users/{userId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> deleteUser(
            @PathVariable Long userId,
            @AuthenticationPrincipal User admin) {
        adminService.deleteUser(userId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "用户已删除")));
    }

    @PutMapping("/users/{userId}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<AdminUserDTO>> approveUser(
            @PathVariable Long userId,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.approveUser(userId, admin)));
    }

    @PutMapping("/users/{userId}/reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<AdminUserDTO>> rejectUser(
            @PathVariable Long userId,
            @Valid @RequestBody RejectUserRequest request,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.rejectUser(userId, request.getReason(), admin)));
    }

    @PostMapping("/users/{userId}/reset-password")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> resetUserPassword(
            @PathVariable Long userId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User admin) {
        String newPassword = (String) body.get("newPassword");
        if (newPassword == null || newPassword.isBlank()) {
            throw new IllegalArgumentException("新密码不能为空");
        }
        Boolean forceChange = body.containsKey("forceChange") ? (Boolean) body.get("forceChange") : true;
        adminService.resetUserPassword(userId, newPassword, forceChange, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "密码已重置")));
    }

    @PutMapping("/users/batch/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchUpdateUserStatus(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User admin) {
        Object idsObj = body.get("ids");
        if (!(idsObj instanceof List) || ((List<?>) idsObj).isEmpty()) {
            throw new IllegalArgumentException("用户ID列表不能为空");
        }
        @SuppressWarnings("unchecked")
        List<Long> ids = ((List<Number>) idsObj).stream()
                .map(Number::longValue).collect(java.util.stream.Collectors.toList());
        String status = (String) body.get("status");
        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException("状态值不能为空");
        }
        adminService.batchUpdateUserStatus(ids, status, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量更新成功")));
    }

    @DeleteMapping("/users/batch")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchDeleteUsers(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User admin) {
        Object idsObj = body.get("ids");
        if (!(idsObj instanceof List) || ((List<?>) idsObj).isEmpty()) {
            throw new IllegalArgumentException("用户ID列表不能为空");
        }
        @SuppressWarnings("unchecked")
        List<Long> ids = ((List<Number>) idsObj).stream()
                .map(Number::longValue).collect(java.util.stream.Collectors.toList());
        adminService.batchDeleteUsers(ids, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量删除成功")));
    }

    // ========== 笔记管理 ==========

    /**
     * 获取所有笔记（包括归档和回收站），用于"全部笔记"页面
     */
    @GetMapping("/notes/all")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<AdminNoteDTO>>> getAllNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortOrder,
            @RequestParam(required = false) Long folderId) {
        return ResponseEntity.ok(R.ok(adminService.getAllNotes(page, size, keyword, labelId, createdBy, sortBy, sortOrder, folderId)));
    }

    @GetMapping("/notes")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<AdminNoteDTO>>> getNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortOrder,
            @RequestParam(required = false) Long folderId) {
        return ResponseEntity.ok(R.ok(adminService.getNotes(page, size, keyword, labelId, createdBy, sortBy, sortOrder, folderId)));
    }

    // 批量删除笔记（放在 /notes/{noteId} 之前，避免 "batch" 被当作 noteId）
    @DeleteMapping("/notes/batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchDeleteNotes(
            @Valid @RequestBody BatchRequest request,
            @AuthenticationPrincipal User admin) {
        adminService.batchDeleteNotes(request.ids(), admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量删除成功")));
    }

    // ========== 回收站管理（字面路径放在 {noteId} 之前）==========

    @GetMapping("/notes/trash")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<AdminNoteDTO>>> getTrashedNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortOrder,
            @RequestParam(required = false) Long folderId) {
        return ResponseEntity.ok(R.ok(adminService.getTrashedNotes(page, size, keyword, createdBy, labelId, sortBy, sortOrder, folderId)));
    }

    @PutMapping("/notes/trash/batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchTrashNotes(
            @Valid @RequestBody BatchRequest request,
            @AuthenticationPrincipal User admin) {
        adminService.batchTrashNotes(request.ids(), admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量移入回收站成功")));
    }

    @DeleteMapping("/notes/trash/empty")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> emptyTrash(
            @AuthenticationPrincipal User admin) {
        adminService.emptyTrash(admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "回收站已清空")));
    }

    // ========== 归档管理（字面路径放在 {noteId} 之前）==========

    @GetMapping("/notes/archived")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<AdminNoteDTO>>> getArchivedNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortOrder,
            @RequestParam(required = false) Long folderId) {
        return ResponseEntity.ok(R.ok(adminService.getArchivedNotes(page, size, keyword, createdBy, labelId, sortBy, sortOrder, folderId)));
    }

    // ========== 路径变量路由（放在字面路径之后）==========

    @GetMapping("/notes/{noteId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<AdminNoteDTO>> getNoteById(@PathVariable Long noteId) {
        return ResponseEntity.ok(R.ok(adminService.getNoteById(noteId)));
    }

    @GetMapping("/notes/{noteId}/detail")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<AdminNoteDTO>> getNoteDetail(@PathVariable Long noteId) {
        return ResponseEntity.ok(R.ok(adminService.getNoteDetail(noteId)));
    }

    @DeleteMapping("/notes/{noteId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> trashNote(
            @PathVariable Long noteId,
            @AuthenticationPrincipal User admin) {
        adminService.trashNote(noteId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "笔记已移入回收站")));
    }

    @DeleteMapping("/notes/{noteId}/permanent")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> permanentDeleteNote(
            @PathVariable Long noteId,
            @AuthenticationPrincipal User admin) {
        adminService.deleteNote(noteId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "笔记已永久删除")));
    }

    @DeleteMapping("/notes/batch/permanent")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchPermanentDeleteNotes(
            @Valid @RequestBody BatchRequest request,
            @AuthenticationPrincipal User admin) {
        adminService.batchDeleteNotes(request.ids(), admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量永久删除成功")));
    }

    // 注意：trashNote 已在 @DeleteMapping("/notes/{noteId}") 处定义（行 206），
    // 此处使用不同方法名以避免 Java 编译错误（重复方法签名）
    @PutMapping("/notes/{noteId}/trash")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> trashNoteByPut(
            @PathVariable Long noteId,
            @AuthenticationPrincipal User admin) {
        adminService.trashNote(noteId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "笔记已移入回收站")));
    }

    @PutMapping("/notes/{noteId}/restore")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> restoreNote(
            @PathVariable Long noteId,
            @AuthenticationPrincipal User admin) {
        adminService.restoreNote(noteId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "笔记已恢复")));
    }

    @PutMapping("/notes/restore/batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchRestoreNotes(
            @Valid @RequestBody BatchRequest request,
            @AuthenticationPrincipal User admin) {
        adminService.batchRestoreNotes(request.ids(), admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量恢复成功")));
    }

    @PutMapping("/notes/{noteId}/archive")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> archiveNote(
            @PathVariable Long noteId,
            @AuthenticationPrincipal User admin) {
        adminService.archiveNote(noteId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "笔记已归档")));
    }

    @PutMapping("/notes/{noteId}/unarchive")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> unarchiveNote(
            @PathVariable Long noteId,
            @AuthenticationPrincipal User admin) {
        adminService.unarchiveNote(noteId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "笔记已取消归档")));
    }

    @PutMapping("/notes/unarchive/batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchUnarchiveNotes(
            @Valid @RequestBody BatchRequest request,
            @AuthenticationPrincipal User admin) {
        adminService.batchUnarchiveNotes(request.ids(), admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量取消归档成功")));
    }

    // ========== 标签管理 ==========

    @GetMapping("/labels")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> getAllLabels() {
        return ResponseEntity.ok(R.ok(adminService.getAllLabels()));
    }

    @GetMapping("/labels/paged")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<Map<String, Object>>>> getPagedLabels(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean isImportant,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getLabels(page, size, keyword, isImportant, userId, startDate, endDate, sortBy, sortOrder)));
    }

    @GetMapping("/notifications/count")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getNotificationCount() {
        return ResponseEntity.ok(R.ok(adminService.getNotificationCount()));
    }

    @PostMapping("/labels")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> createLabel(
            @Valid @RequestBody CreateLabelRequest request,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.createLabel(request, admin)));
    }

    @PutMapping("/labels/{labelId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> updateLabel(
            @PathVariable Long labelId,
            @Valid @RequestBody UpdateLabelRequest request,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.updateLabel(labelId, request, admin)));
    }

    @DeleteMapping("/labels/{labelId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> deleteLabel(
            @PathVariable Long labelId,
            @AuthenticationPrincipal User admin) {
        adminService.deleteLabel(labelId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "标签已删除")));
    }

    // 步骤 7：批量删除标签
    @DeleteMapping("/labels/batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchDeleteLabels(
            @Valid @RequestBody BatchRequest request,
            @AuthenticationPrincipal User admin) {
        adminService.batchDeleteLabels(request.ids(), admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量删除成功")));
    }

    @PostMapping("/labels/merge")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> mergeLabels(
            @Valid @RequestBody MergeLabelsRequest request,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.mergeLabels(request, admin)));
    }

    @GetMapping("/labels/statistics")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getLabelStatistics() {
        return ResponseEntity.ok(R.ok(adminService.getLabelStatistics()));
    }

    // ========== 操作日志 ==========

    @GetMapping("/logs")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<Map<String, Object>>>> getOperationLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String operation,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String adminName,
            @RequestParam(required = false) String ipAddress,
            @RequestParam(required = false) String targetType) {
        return ResponseEntity.ok(R.ok(adminService.getOperationLogs(
                page, size, operation, startDate, endDate, keyword,
                adminName, ipAddress, targetType)));
    }

    @GetMapping("/logs/export")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> exportOperationLogs(
            @RequestParam(required = false) String operation,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String adminName,
            @RequestParam(required = false) String ipAddress,
            @RequestParam(required = false) String targetType) {
        return ResponseEntity.ok(R.ok(adminService.exportOperationLogs(
                operation, startDate, endDate, keyword,
                adminName, ipAddress, targetType)));
    }

    @GetMapping("/logs/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getLogStats() {
        return ResponseEntity.ok(R.ok(adminService.getLogStats()));
    }

    @GetMapping("/logs/count")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Long>>> getOperationLogCount(
            @RequestParam(required = false) String operation,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String adminName,
            @RequestParam(required = false) String ipAddress,
            @RequestParam(required = false) String targetType) {
        long count = adminService.getOperationLogCount(
                operation, startDate, endDate, keyword,
                adminName, ipAddress, targetType);
        return ResponseEntity.ok(R.ok(Map.of("count", count)));
    }

    @GetMapping("/logs/{adminId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<Map<String, Object>>>> getOperationLogsByAdmin(
            @PathVariable Long adminId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Page<AdminOperationLog> logs = adminOperationLogRepository.findByAdminIdOrderByCreatedAtDesc(
                adminId, PageRequest.of(page, size, Sort.by("createdAt").descending()));
        Page<Map<String, Object>> result = logs.map(log -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", log.getId());
            m.put("operation", log.getOperation());
            m.put("detail", log.getDetail());
            m.put("targetType", log.getTargetType());
            m.put("targetId", log.getTargetId());
            m.put("ipAddress", log.getIpAddress());
            m.put("createdAt", log.getCreatedAt());
            m.put("adminName", log.getAdmin() != null ? log.getAdmin().getFullName() : null);
            return m;
        });
        return ResponseEntity.ok(R.ok(result));
    }

    // ========== 系统配置 ==========

    @GetMapping("/config")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> getAllConfigs() {
        return ResponseEntity.ok(R.ok(adminService.getAllConfigs()));
    }

    @PutMapping("/config/batch")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> batchUpdateConfigs(
            @RequestBody @Size(max = 1000) Map<String, String> configs,
            @AuthenticationPrincipal User admin) {
        adminService.batchUpdateConfigs(configs, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "批量更新配置成功")));
    }

    @GetMapping("/config/{key}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> getConfigByKey(@PathVariable String key) {
        Optional<SystemConfig> config = systemConfigRepository.findByConfigKey(key);
        Map<String, String> result = new HashMap<>();
        result.put("key", key);
        result.put("value", config.map(SystemConfig::getConfigValue).orElse(null));
        return ResponseEntity.ok(R.ok(result));
    }

    @PutMapping("/config/{key}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> updateConfig(
            @PathVariable String key,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User admin) {
        String value = body.get("value");
        if (value == null) {
            throw new IllegalArgumentException("配置值不能为空");
        }
        adminService.updateConfig(key, value, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "配置已更新")));
    }

    // ========== 配置备份与恢复 ==========

    @GetMapping("/config/backup")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<Resource> backupConfigs(@AuthenticationPrincipal User admin) {
        Resource resource = adminService.backupConfigs(admin);
        String filename = "config-backup-" + System.currentTimeMillis() + ".json";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + filename)
                .contentType(MediaType.APPLICATION_JSON)
                .body(resource);
    }

    @PostMapping("/config/restore")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> restoreConfigs(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal User admin) {
        adminService.restoreConfigs(file, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "配置恢复成功")));
    }

    @PostMapping("/config/restore/preview")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> previewRestoreConfigs(
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(R.ok(adminService.previewRestoreConfigs(file)));
    }

    // ========== 系统信息 ==========

    @GetMapping("/system/info")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getSystemInfo() {
        return ResponseEntity.ok(R.ok(adminService.getSystemInfo()));
    }

    @GetMapping("/system/health")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getSystemHealth() {
        return ResponseEntity.ok(R.ok(adminService.getSystemHealth()));
    }

    // ========== 邮件配置 ==========

    @GetMapping("/email/config")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getEmailConfig() {
        return ResponseEntity.ok(R.ok(adminService.getEmailConfig()));
    }

    @PutMapping("/email/config")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> updateEmailConfig(
            @RequestBody Map<String, Object> config,
            @AuthenticationPrincipal User admin) {
        adminService.updateEmailConfig(config, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "邮件配置已更新")));
    }

    @PostMapping("/email/test")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> sendTestEmail(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User admin) {
        String to = body.get("to");
        adminService.sendTestEmail(to, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "测试邮件已发送")));
    }

    // ========== 缓存管理 ==========

    @GetMapping("/cache/stats")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getCacheStats() {
        return ResponseEntity.ok(R.ok(adminService.getCacheStats()));
    }

    @DeleteMapping("/cache/{type}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> clearCache(
            @PathVariable String type,
            @AuthenticationPrincipal User admin) {
        adminService.clearCache(type, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "缓存清理成功")));
    }

    @DeleteMapping("/cache/all")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> clearAllCache(
            @AuthenticationPrincipal User admin) {
        adminService.clearAllCache(admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "全部缓存清理成功")));
    }

    // ========== 热门笔记 ==========

    @GetMapping("/dashboard/top-notes")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> getTopNotes() {
        return ResponseEntity.ok(R.ok(adminService.getTopNotes()));
    }

    // ========== AI 配置管理 ==========

    @GetMapping("/ai-config")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getAIConfig() {
        return ResponseEntity.ok(R.ok(adminService.getAIConfig()));
    }

    @PutMapping("/ai-config")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> updateAIConfig(
            @RequestBody Map<String, String> configs,
            @AuthenticationPrincipal User admin) {
        adminService.updateAIConfig(configs, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "AI配置已更新")));
    }

    @PostMapping("/ai-config/test-connection")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> testAIConnection() {
        return ResponseEntity.ok(R.ok(adminService.testAIConnection()));
    }

    // ========== AI 用量统计 ==========

    @GetMapping("/ai-usage/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getAIUsageStats(
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(R.ok(adminService.getAIUsageStats(days)));
    }

    @GetMapping("/ai/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getAIStats() {
        return ResponseEntity.ok(R.ok(adminService.getAIUsageStats(30)));
    }

    // ========== 用户行为分析 ==========

    @GetMapping("/analytics/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getUserAnalytics(
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(R.ok(adminService.getUserAnalytics(days)));
    }

    @PostMapping("/analytics/retention-ai")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> analyzeRetentionWithAI(
            @RequestBody Map<String, Object> request) {
        String prompt = (String) request.get("prompt");
        if (prompt == null || prompt.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(R.fail("分析提示不能为空"));
        }

        try {
            // 使用AI服务分析留存数据
            String analysis = aiService.chat(prompt, "analytics");
            return ResponseEntity.ok(R.ok(Map.of(
                "success", true,
                "analysis", analysis,
                "message", "AI分析完成"
            )));
        } catch (Exception e) {
            log.error("AI分析留存趋势失败", e);
            return ResponseEntity.ok(R.ok(Map.of(
                "success", false,
                "error", "AI分析暂时不可用: " + e.getMessage(),
                "message", "分析失败"
            )));
        }
    }

    // ========== 内容审核 ==========

    @GetMapping("/content-review")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getContentForReview(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(R.ok(adminService.getContentForReview(page, size)));
    }

    @PostMapping("/content/review")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> moderateContentByText(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User admin) {
        String content = body.get("content");
        // adminService.moderateContent(content, adminId) 在当前服务中不存在，返回空结果占位
        return ResponseEntity.ok(R.ok(Map.of()));
    }

    @PostMapping("/content-review/{noteId}/moderate")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> moderateContent(
            @PathVariable Long noteId) {
        return ResponseEntity.ok(R.ok(adminService.moderateContent(noteId)));
    }

    @PutMapping("/content-review/{noteId}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> updateReviewStatus(
            @PathVariable Long noteId,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User admin) {
        String status = body.get("status");
        adminService.updateReviewStatus(noteId, status, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "审核状态已更新")));
    }

    @GetMapping("/keyword-rules")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> getKeywordRules() {
        return ResponseEntity.ok(R.ok(adminService.getKeywordRules()));
    }

    @GetMapping("/keyword-rules/all")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> getAllKeywordRules() {
        return ResponseEntity.ok(R.ok(adminService.getAllKeywordRules()));
    }

    @PostMapping("/keyword-rules")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> createKeywordRule(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.createKeywordRule(body, admin)));
    }

    @PutMapping("/keyword-rules/{ruleId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> updateKeywordRule(
            @PathVariable Long ruleId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.updateKeywordRule(ruleId, body, admin)));
    }

    @DeleteMapping("/keyword-rules/{ruleId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> deleteKeywordRule(
            @PathVariable Long ruleId,
            @AuthenticationPrincipal User admin) {
        adminService.deleteKeywordRule(ruleId, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "关键词规则已删除")));
    }

    @PostMapping("/content-review/batch-moderate")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> batchModeratePending(
            @AuthenticationPrincipal User admin) {
        return ResponseEntity.ok(R.ok(adminService.batchModeratePending(admin)));
    }

    // ========== 模板管理 ==========

    @GetMapping("/templates")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Page<NoteTemplate>>> getTemplates(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean isSystem) {
        return ResponseEntity.ok(R.ok(adminService.getTemplates(page, size, keyword, category, isSystem)));
    }

    @GetMapping("/templates/stats")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, Object>>> getTemplateStats() {
        return ResponseEntity.ok(R.ok(adminService.getTemplateStats()));
    }

    @GetMapping("/templates/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<NoteTemplate>> getTemplate(@PathVariable Long id) {
        return ResponseEntity.ok(R.ok(adminService.getTemplateById(id)));
    }

    @PostMapping("/templates")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<NoteTemplate>> createTemplate(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User admin) {
        String name = (String) body.get("name");
        String description = (String) body.get("description");
        String content = (String) body.get("content");
        String category = (String) body.get("category");
        String icon = (String) body.get("icon");
        Boolean isSystem = body.get("isSystem") != null ? (Boolean) body.get("isSystem") : false;
        return ResponseEntity.ok(R.ok(adminService.createTemplate(name, description, content, category, icon, isSystem, admin)));
    }

    @PutMapping("/templates/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<NoteTemplate>> updateTemplate(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User admin) {
        String name = (String) body.get("name");
        String description = (String) body.get("description");
        String content = (String) body.get("content");
        String category = (String) body.get("category");
        String icon = (String) body.get("icon");
        Boolean isSystem = body.containsKey("isSystem") ? (Boolean) body.get("isSystem") : null;
        return ResponseEntity.ok(R.ok(adminService.updateTemplate(id, name, description, content, category, icon, isSystem, admin)));
    }

    @DeleteMapping("/templates/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, String>>> deleteTemplate(
            @PathVariable Long id,
            @AuthenticationPrincipal User admin) {
        adminService.deleteTemplate(id, admin);
        return ResponseEntity.ok(R.ok(Map.of("message", "模板已删除")));
    }

    // ========== 全局搜索 ==========

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<Map<String, List<Map<String, Object>>>>> globalSearch(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.globalSearch(keyword, limit)));
    }

    @GetMapping("/search/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> searchUsers(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.searchUsers(keyword, limit)));
    }

    @GetMapping("/search/notes")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> searchNotes(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.searchNotes(keyword, limit)));
    }

    @GetMapping("/search/labels")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<R<List<Map<String, Object>>>> searchLabels(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.searchLabels(keyword, limit)));
    }
}
