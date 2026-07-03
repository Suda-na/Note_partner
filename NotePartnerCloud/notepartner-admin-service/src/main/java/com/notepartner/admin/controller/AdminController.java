package com.notepartner.admin.controller;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.notepartner.admin.dto.*;
import com.notepartner.admin.entity.AdminOperationLog;
import com.notepartner.admin.entity.SystemConfig;
import com.notepartner.admin.service.AdminService;
import com.notepartner.common.result.R;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.alibaba.csp.sentinel.slots.block.BlockException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;

/**
 * 管理后台控制器
 * 微服务架构：通过网关注入X-User-Id头，不再使用@AuthenticationPrincipal
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final ObjectMapper objectMapper;

    // ==================== 仪表盘 ====================

    @GetMapping("/dashboard")
    @SentinelResource(value = "getDashboardStats", blockHandler = "getDashboardStatsBlockHandler")
    public ResponseEntity<R<DashboardStatsDTO>> getDashboardStats() {
        return ResponseEntity.ok(R.ok(adminService.getDashboardStats()));
    }

    @GetMapping("/dashboard/trend")
    public ResponseEntity<R<List<Map<String, Object>>>> getDashboardTrend(
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(R.ok(adminService.getDashboardTrend(days)));
    }

    @GetMapping("/dashboard/top-notes")
    public ResponseEntity<R<List<Map<String, Object>>>> getTopNotes() {
        return ResponseEntity.ok(R.ok(adminService.getTopNotes()));
    }

    // ==================== 用户管理 ====================

    @GetMapping("/users")
    @SentinelResource(value = "getUsers", blockHandler = "getUsersBlockHandler")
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
    public ResponseEntity<R<Map<String, Object>>> getUserStats() {
        return ResponseEntity.ok(R.ok(adminService.getUserStats()));
    }

    @GetMapping("/users/{userId}")
    public ResponseEntity<R<AdminUserDTO>> getUserById(@PathVariable Long userId) {
        return ResponseEntity.ok(R.ok(adminService.getUserById(userId)));
    }

    @PutMapping("/users/{userId}/role")
    public ResponseEntity<R<AdminUserDTO>> updateUserRole(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserRoleRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateUserRole(userId, request.getRole(), adminId)));
    }

    @PutMapping("/users/{userId}/status")
    public ResponseEntity<R<AdminUserDTO>> updateUserStatus(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserStatusRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateUserStatus(userId, request.getStatus(), adminId)));
    }

    @DeleteMapping("/users/{userId}")
    public ResponseEntity<R<Void>> deleteUser(
            @PathVariable Long userId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.deleteUser(userId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/users/batch/status")
    public ResponseEntity<R<Void>> batchUpdateUserStatus(
            @RequestBody BatchStatusRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchUpdateUserStatus(request.getIds(), request.getStatus(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    @DeleteMapping("/users/batch")
    public ResponseEntity<R<Void>> batchDeleteUsers(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchDeleteUsers(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/users/{userId}")
    public ResponseEntity<R<AdminUserDTO>> updateUserProfile(
            @PathVariable Long userId,
            @RequestBody Map<String, Object> data,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateUserProfile(userId, data, adminId)));
    }

    @PostMapping("/users/{userId}/reset-password")
    public ResponseEntity<R<Void>> resetUserPassword(
            @PathVariable Long userId,
            @RequestBody Map<String, Object> body,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.resetUserPassword(userId, body, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/users/{userId}/approve")
    public ResponseEntity<R<AdminUserDTO>> approveUser(
            @PathVariable Long userId,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.approveUser(userId, adminId)));
    }

    @PutMapping("/users/{userId}/reject")
    public ResponseEntity<R<AdminUserDTO>> rejectUser(
            @PathVariable Long userId,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.rejectUser(userId, adminId)));
    }

    // ==================== 笔记管理 ====================

    @GetMapping("/notes")
    @SentinelResource(value = "getNotes", blockHandler = "getNotesBlockHandler")
    public ResponseEntity<R<Page<Map<String, Object>>>> getNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getNotes(page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder)));
    }

    @GetMapping("/notes/all")
    public ResponseEntity<R<Page<Map<String, Object>>>> getAllNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getAllNotes(page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder)));
    }

    @GetMapping("/notes/trashed")
    public ResponseEntity<R<Page<Map<String, Object>>>> getTrashedNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "trashedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getTrashedNotes(page, size, keyword, createdBy, labelId, folderId, sortBy, sortOrder)));
    }

    @GetMapping("/notes/archived")
    public ResponseEntity<R<Page<Map<String, Object>>>> getArchivedNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "archivedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getArchivedNotes(page, size, keyword, createdBy, labelId, folderId, sortBy, sortOrder)));
    }

    @GetMapping("/notes/{noteId}")
    public ResponseEntity<R<Map<String, Object>>> getNoteById(@PathVariable Long noteId) {
        return ResponseEntity.ok(R.ok(adminService.getNoteById(noteId)));
    }

    @GetMapping("/notes/{noteId}/detail")
    public ResponseEntity<R<Map<String, Object>>> getNoteDetail(@PathVariable Long noteId) {
        return ResponseEntity.ok(R.ok(adminService.getNoteById(noteId)));
    }

    @PutMapping("/notes/{noteId}/trash")
    public ResponseEntity<R<Void>> trashNote(
            @PathVariable Long noteId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.trashNote(noteId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/notes/{noteId}/restore")
    public ResponseEntity<R<Void>> restoreNote(
            @PathVariable Long noteId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.restoreNote(noteId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/notes/{noteId}/archive")
    public ResponseEntity<R<Void>> archiveNote(
            @PathVariable Long noteId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.archiveNote(noteId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/notes/{noteId}/unarchive")
    public ResponseEntity<R<Void>> unarchiveNote(
            @PathVariable Long noteId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.unarchiveNote(noteId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @DeleteMapping("/notes/{noteId}")
    public ResponseEntity<R<Void>> deleteNote(
            @PathVariable Long noteId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.deleteNote(noteId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/notes/batch/trash")
    public ResponseEntity<R<Void>> batchTrashNotes(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchTrashNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/notes/batch/restore")
    public ResponseEntity<R<Void>> batchRestoreNotes(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchRestoreNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PutMapping("/notes/batch/unarchive")
    public ResponseEntity<R<Void>> batchUnarchiveNotes(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchUnarchiveNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    @DeleteMapping("/notes/batch")
    public ResponseEntity<R<Void>> batchDeleteNotes(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchDeleteNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    @DeleteMapping("/notes/trash/empty")
    public ResponseEntity<R<Void>> emptyTrash(@RequestHeader("X-User-Id") Long adminId) {
        adminService.emptyTrash(adminId);
        return ResponseEntity.ok(R.ok());
    }

    // 永久删除笔记（单个）
    @DeleteMapping("/notes/{noteId}/permanent")
    public ResponseEntity<R<Void>> permanentDeleteNote(
            @PathVariable Long noteId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.permanentDeleteNote(noteId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    // 批量永久删除笔记
    @DeleteMapping("/notes/batch/permanent")
    public ResponseEntity<R<Void>> batchPermanentDeleteNotes(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchPermanentDeleteNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    // 兼容前端路径：/admin/notes/trash (GET) -> 重定向到 /admin/notes/trashed
    @GetMapping("/notes/trash")
    public ResponseEntity<R<Page<Map<String, Object>>>> getTrashedNotesAlias(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "trashedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getTrashedNotes(page, size, keyword, createdBy, labelId, folderId, sortBy, sortOrder)));
    }

    // 兼容前端路径：/admin/notes/trash/batch (PUT)
    @PutMapping("/notes/trash/batch")
    public ResponseEntity<R<Void>> batchTrashNotesAlias(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchTrashNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    // 兼容前端路径：/admin/notes/restore/batch (PUT)
    @PutMapping("/notes/restore/batch")
    public ResponseEntity<R<Void>> batchRestoreNotesAlias(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchRestoreNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    // 兼容前端路径：/admin/notes/unarchive/batch (PUT)
    @PutMapping("/notes/unarchive/batch")
    public ResponseEntity<R<Void>> batchUnarchiveNotesAlias(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchUnarchiveNotes(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    // ==================== 标签管理 ====================

    @GetMapping("/labels")
    public ResponseEntity<R<List<Map<String, Object>>>> getAllLabels() {
        return ResponseEntity.ok(R.ok(adminService.getAllLabels()));
    }

    @GetMapping("/labels/paged")
    public ResponseEntity<R<Page<Map<String, Object>>>> getPagedLabels(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean isImportant,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return ResponseEntity.ok(R.ok(adminService.getLabels(page, size, keyword, isImportant, userId, startDate, endDate, sortBy, sortOrder)));
    }

    // 合并标签
    @PostMapping("/labels/merge")
    public ResponseEntity<R<Void>> mergeLabels(
            @RequestBody Map<String, Object> request,
            @RequestHeader("X-User-Id") Long adminId) {
        @SuppressWarnings("unchecked")
        List<Long> labelIds = ((List<Number>) request.get("labelIds")).stream()
                .map(Number::longValue)
                .collect(Collectors.toList());
        Long primaryLabelId = ((Number) request.get("primaryLabelId")).longValue();
        adminService.mergeLabels(labelIds, primaryLabelId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @PostMapping("/labels")
    @SentinelResource(value = "createLabel", blockHandler = "createLabelBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> createLabel(
            @Valid @RequestBody CreateLabelRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(R.ok(adminService.createLabel(request, adminId)));
    }

    @PutMapping("/labels/{labelId}")
    public ResponseEntity<R<Map<String, Object>>> updateLabel(
            @PathVariable Long labelId,
            @Valid @RequestBody UpdateLabelRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateLabel(labelId, request, adminId)));
    }

    @DeleteMapping("/labels/{labelId}")
    public ResponseEntity<R<Void>> deleteLabel(
            @PathVariable Long labelId,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.deleteLabel(labelId, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @DeleteMapping("/labels/batch")
    public ResponseEntity<R<Void>> batchDeleteLabels(
            @RequestBody BatchRequest request,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchDeleteLabels(request.getIds(), adminId);
        return ResponseEntity.ok(R.ok());
    }

    @GetMapping("/labels/statistics")
    public ResponseEntity<R<Map<String, Object>>> getLabelStatistics() {
        return ResponseEntity.ok(R.ok(adminService.getLabelStatistics()));
    }

    // ==================== 系统配置 ====================

    @GetMapping("/config")
    public ResponseEntity<R<Map<String, Object>>> getAllConfigs() {
        Map<String, String> configs = adminService.getAllConfigs();
        Map<String, Object> result = new java.util.HashMap<>(configs);
        return ResponseEntity.ok(R.ok(result));
    }

    @GetMapping("/config/{key}")
    public ResponseEntity<R<Map<String, Object>>> getConfigByKey(@PathVariable String key) {
        SystemConfig config = adminService.getConfigByKey(key);
        Map<String, Object> configMap = new java.util.HashMap<>();
        configMap.put("id", config.getId());
        configMap.put("configKey", config.getConfigKey());
        configMap.put("configValue", config.getConfigValue());
        configMap.put("description", config.getDescription());
        configMap.put("createdAt", config.getCreatedAt());
        configMap.put("updatedAt", config.getUpdatedAt());
        return ResponseEntity.ok(R.ok(configMap));
    }

    @PutMapping("/config/{key}")
    @SentinelResource(value = "updateConfig", blockHandler = "updateConfigBlockHandler")
    public ResponseEntity<R<SystemConfig>> updateConfig(
            @PathVariable String key,
            @RequestBody Map<String, String> body,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateConfig(key, body.get("value"), adminId)));
    }

    // ==================== 关键词规则 ====================

    @GetMapping("/keyword-rules")
    public ResponseEntity<R<List<KeywordRuleDTO>>> getAllKeywordRules() {
        return ResponseEntity.ok(R.ok(adminService.getAllKeywordRules()));
    }

    // 兼容前端路径：/admin/keyword-rules/all (GET)
    @GetMapping("/keyword-rules/all")
    public ResponseEntity<R<List<KeywordRuleDTO>>> getAllKeywordRulesAlias() {
        return ResponseEntity.ok(R.ok(adminService.getAllKeywordRules()));
    }

    @GetMapping("/keyword-rules/enabled")
    public ResponseEntity<R<List<KeywordRuleDTO>>> getEnabledKeywordRules() {
        return ResponseEntity.ok(R.ok(adminService.getEnabledKeywordRules()));
    }

    @PostMapping("/keyword-rules")
    public ResponseEntity<R<KeywordRuleDTO>> createKeywordRule(
            @Valid @RequestBody KeywordRuleDTO rule,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(R.ok(adminService.createKeywordRule(rule, adminId)));
    }

    @PutMapping("/keyword-rules/{id}")
    public ResponseEntity<R<KeywordRuleDTO>> updateKeywordRule(
            @PathVariable Long id,
            @Valid @RequestBody KeywordRuleDTO rule,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateKeywordRule(id, rule, adminId)));
    }

    @DeleteMapping("/keyword-rules/{id}")
    public ResponseEntity<R<Void>> deleteKeywordRule(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.deleteKeywordRule(id, adminId);
        return ResponseEntity.ok(R.ok());
    }

    // ==================== 操作日志 ====================

    @GetMapping("/logs")
    public ResponseEntity<R<Page<AdminOperationLog>>> getOperationLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String operation,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String adminName,
            @RequestParam(required = false) String ipAddress,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(R.ok(adminService.getOperationLogs(page, size, operation, targetType, adminName, ipAddress, startDate, endDate, keyword)));
    }

    @GetMapping("/logs/{adminId}")
    public ResponseEntity<R<Page<AdminOperationLog>>> getAdminOperationLogs(
            @PathVariable Long adminId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(R.ok(adminService.getAdminOperationLogs(adminId, page, size)));
    }

    @GetMapping("/logs/stats")
    public ResponseEntity<R<Map<String, Object>>> getLogStats() {
        return ResponseEntity.ok(R.ok(adminService.getLogStats()));
    }

    @GetMapping("/logs/export")
    public ResponseEntity<R<List<AdminOperationLog>>> exportLogs(
            @RequestParam(required = false) String operation,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String adminName,
            @RequestParam(required = false) String ipAddress,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(R.ok(adminService.exportLogs(operation, targetType, adminName, ipAddress, startDate, endDate, keyword)));
    }

    @GetMapping("/logs/count")
    public ResponseEntity<R<Map<String, Object>>> getLogCount(
            @RequestParam(required = false) String operation,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String adminName,
            @RequestParam(required = false) String ipAddress,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(R.ok(adminService.getLogCount(operation, targetType, adminName, ipAddress, startDate, endDate, keyword)));
    }

    // ==================== 内容审核 ====================

    @GetMapping("/ai/stats")
    public ResponseEntity<R<Map<String, Object>>> getAiUsageStats(
            @RequestParam(defaultValue = "30") int days) {
        return ResponseEntity.ok(R.ok(adminService.getAiUsageStats(days)));
    }

    @PostMapping("/content/review")
    public ResponseEntity<R<Map<String, Object>>> moderateContent(
            @RequestBody Map<String, String> request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.moderateContent(request.get("content"), adminId)));
    }

    // ==================== 认证统计 ====================

    @GetMapping("/auth/stats")
    public ResponseEntity<R<Map<String, Object>>> getAuthStats() {
        return ResponseEntity.ok(R.ok(adminService.getAuthStats()));
    }

    // ==================== 通知计数 ====================

    @GetMapping("/notifications/count")
    public ResponseEntity<R<Map<String, Object>>> getNotificationCount() {
        return ResponseEntity.ok(R.ok(adminService.getNotificationCount()));
    }

    // ==================== 模板管理 ====================

    @GetMapping("/templates")
    public ResponseEntity<R<Page<Map<String, Object>>>> getTemplates(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean isSystem) {
        return ResponseEntity.ok(R.ok(adminService.getTemplates(page, size, keyword, category, isSystem)));
    }

    @GetMapping("/templates/stats")
    public ResponseEntity<R<Map<String, Object>>> getTemplateStats() {
        return ResponseEntity.ok(R.ok(adminService.getTemplateStats()));
    }

    @GetMapping("/templates/{id}")
    public ResponseEntity<R<Map<String, Object>>> getTemplate(@PathVariable Long id) {
        return ResponseEntity.ok(R.ok(adminService.getTemplate(id)));
    }

    @PostMapping("/templates")
    public ResponseEntity<R<Map<String, Object>>> createTemplate(
            @RequestBody Map<String, Object> request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(R.ok(adminService.createTemplate(request, adminId)));
    }

    @PutMapping("/templates/{id}")
    public ResponseEntity<R<Map<String, Object>>> updateTemplate(
            @PathVariable Long id,
            @RequestBody Map<String, Object> request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateTemplate(id, request, adminId)));
    }

    @DeleteMapping("/templates/{id}")
    public ResponseEntity<R<Void>> deleteTemplate(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.deleteTemplate(id, adminId);
        return ResponseEntity.ok(R.ok());
    }

    // ==================== AI配置 ====================

    @GetMapping("/ai-config")
    public ResponseEntity<R<Map<String, Object>>> getAIConfig() {
        return ResponseEntity.ok(R.ok(adminService.getAIConfig()));
    }

    @PutMapping("/ai-config")
    public ResponseEntity<R<Map<String, Object>>> updateAIConfig(
            @RequestBody Map<String, String> configs,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateAIConfig(configs, adminId)));
    }

    @PostMapping("/ai-config/test-connection")
    public ResponseEntity<R<Map<String, Object>>> testAIConnection() {
        return ResponseEntity.ok(R.ok(adminService.testAIConnection()));
    }

    @GetMapping("/ai-usage/stats")
    public ResponseEntity<R<Map<String, Object>>> getAIUsageStatsDetail(
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(R.ok(adminService.getAiUsageStats(days)));
    }

    // ==================== 用户分析 ====================

    @GetMapping("/analytics/users")
    public ResponseEntity<R<Map<String, Object>>> getUserAnalytics(
            @RequestParam(defaultValue = "7") int days) {
        return ResponseEntity.ok(R.ok(adminService.getUserAnalytics(days)));
    }

    @PostMapping("/analytics/retention-ai")
    public ResponseEntity<R<Map<String, Object>>> analyzeRetentionWithAI(
            @RequestBody Map<String, String> request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.analyzeRetentionWithAI(request.get("prompt"), adminId)));
    }

    // ==================== 内容审核详情 ====================

    @GetMapping("/content-review")
    public ResponseEntity<R<Map<String, Object>>> getContentForReview(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(R.ok(adminService.getContentForReview(page, size)));
    }

    @PostMapping("/content-review/{noteId}/moderate")
    public ResponseEntity<R<Map<String, Object>>> moderateNoteContent(
            @PathVariable Long noteId,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.moderateNoteContent(noteId, adminId)));
    }

    @PutMapping("/content-review/{noteId}/status")
    public ResponseEntity<R<Map<String, Object>>> updateReviewStatus(
            @PathVariable Long noteId,
            @RequestBody Map<String, String> request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateReviewStatus(noteId, request.get("status"), adminId)));
    }

    @PostMapping("/content-review/batch-moderate")
    public ResponseEntity<R<Map<String, Object>>> batchModeratePending(
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.batchModeratePending(adminId)));
    }

    // ==================== 系统信息 ====================

    @GetMapping("/system/info")
    public ResponseEntity<R<Map<String, Object>>> getSystemInfo() {
        return ResponseEntity.ok(R.ok(adminService.getSystemInfo()));
    }

    @GetMapping("/system/health")
    public ResponseEntity<R<Map<String, Object>>> getSystemHealth() {
        return ResponseEntity.ok(R.ok(adminService.getSystemHealth()));
    }

    // ==================== 邮件配置 ====================

    @GetMapping("/email/config")
    public ResponseEntity<R<Map<String, Object>>> getEmailConfig() {
        return ResponseEntity.ok(R.ok(adminService.getEmailConfig()));
    }

    @PutMapping("/email/config")
    public ResponseEntity<R<Map<String, Object>>> updateEmailConfig(
            @RequestBody Map<String, Object> config,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.updateEmailConfig(config, adminId)));
    }

    @PostMapping("/email/test")
    public ResponseEntity<R<Map<String, Object>>> sendTestEmail(
            @RequestBody Map<String, String> request,
            @RequestHeader("X-User-Id") Long adminId) {
        return ResponseEntity.ok(R.ok(adminService.sendTestEmail(request.get("to"), adminId)));
    }

    // ==================== 缓存管理 ====================

    @GetMapping("/cache/stats")
    public ResponseEntity<R<Map<String, Object>>> getCacheStats() {
        return ResponseEntity.ok(R.ok(adminService.getCacheStats()));
    }

    @DeleteMapping("/cache/{type}")
    public ResponseEntity<R<Void>> clearCache(
            @PathVariable String type,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.clearCache(type, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @DeleteMapping("/cache/all")
    public ResponseEntity<R<Void>> clearAllCache(
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.clearAllCache(adminId);
        return ResponseEntity.ok(R.ok());
    }

    // ==================== 配置批量更新 ====================

    @PutMapping("/config/batch")
    public ResponseEntity<R<Void>> batchUpdateConfigs(
            @RequestBody Map<String, String> configs,
            @RequestHeader("X-User-Id") Long adminId) {
        adminService.batchUpdateConfigs(configs, adminId);
        return ResponseEntity.ok(R.ok());
    }

    @GetMapping("/config/backup")
    public ResponseEntity<byte[]> backupConfigs() throws IOException {
        Map<String, Object> backup = adminService.backupConfigs();
        byte[] bytes = objectMapper.writeValueAsBytes(backup);
        String filename = "config-backup-" + LocalDate.now() + ".json";
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .body(bytes);
    }

    @PostMapping(value = "/config/restore", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<R<Map<String, Object>>> restoreConfigs(
            @RequestParam("file") MultipartFile file,
            @RequestHeader("X-User-Id") Long adminId) throws IOException {
        Map<String, Object> backupData = objectMapper.readValue(file.getInputStream(), new TypeReference<>() {});
        return ResponseEntity.ok(R.ok(adminService.restoreConfigs(backupData, adminId)));
    }

    @PostMapping(value = "/config/restore/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<R<Map<String, Object>>> previewRestore(
            @RequestParam("file") MultipartFile file) throws IOException {
        Map<String, Object> backupData = objectMapper.readValue(file.getInputStream(), new TypeReference<>() {});
        return ResponseEntity.ok(R.ok(adminService.previewRestore(backupData)));
    }

    // ==================== 全局搜索 ====================

    @GetMapping("/search")
    public ResponseEntity<R<Map<String, Object>>> globalSearch(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.globalSearch(keyword, limit)));
    }

    @GetMapping("/search/users")
    public ResponseEntity<R<List<Map<String, Object>>>> searchUsers(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.searchUsersList(keyword, limit)));
    }

    @GetMapping("/search/notes")
    public ResponseEntity<R<List<Map<String, Object>>>> searchNotes(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.searchNotesList(keyword, limit)));
    }

    @GetMapping("/search/labels")
    public ResponseEntity<R<List<Map<String, Object>>>> searchLabels(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(R.ok(adminService.searchLabelsList(keyword, limit)));
    }

    // Block handlers for Sentinel
    public ResponseEntity<R<DashboardStatsDTO>> getDashboardStatsBlockHandler(BlockException ex) {
        log.warn("getDashboardStats 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Page<AdminUserDTO>>> getUsersBlockHandler(int page, int size, String keyword, String status, String role, String sortBy, String sortOrder, BlockException ex) {
        log.warn("getUsers 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Page<Map<String, Object>>>> getNotesBlockHandler(int page, int size, String keyword, Long labelId, Long createdBy, Long folderId, String sortBy, String sortOrder, BlockException ex) {
        log.warn("getNotes 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> createLabelBlockHandler(CreateLabelRequest request, Long adminId, BlockException ex) {
        log.warn("createLabel 被限流, adminId: {}", adminId);
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<SystemConfig>> updateConfigBlockHandler(String key, Map<String, String> body, Long adminId, BlockException ex) {
        log.warn("updateConfig 被限流, key: {}", key);
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }
}
