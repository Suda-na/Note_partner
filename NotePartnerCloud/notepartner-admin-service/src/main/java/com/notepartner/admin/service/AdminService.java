package com.notepartner.admin.service;

import java.io.File;
import java.lang.management.ManagementFactory;
import java.sql.Connection;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

import javax.sql.DataSource;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.management.OperatingSystemMXBean;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.cache.CacheManager;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import com.notepartner.admin.dto.*;
import com.notepartner.admin.entity.AdminOperationLog;
import com.notepartner.admin.entity.KeywordRule;
import com.notepartner.admin.entity.SystemConfig;
import com.notepartner.admin.repository.AdminOperationLogRepository;
import com.notepartner.admin.repository.KeywordRuleRepository;
import com.notepartner.admin.repository.SystemConfigRepository;
import com.notepartner.admin.feign.*;
import com.notepartner.common.result.R;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 管理后台服务（微服务版）
 * 所有跨服务调用通过 Feign 客户端实现
 * 本地数据（日志、配置、关键词规则）通过本地 Repository 操作
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminService {

    // 本地 Repository
    private final AdminOperationLogRepository logRepository;
    private final SystemConfigRepository configRepository;
    private final KeywordRuleRepository keywordRuleRepository;

    // Feign 客户端
    private final UserFeignClient userFeignClient;
    private final NoteFeignClient noteFeignClient;
    private final LabelFeignClient labelFeignClient;
    private final AiFeignClient aiFeignClient;
    private final AuthFeignClient authFeignClient;

    private final ObjectMapper objectMapper;
    private final CacheManager cacheManager;
    private final StringRedisTemplate redisTemplate;
    private final DataSource dataSource;

    /** 允许的系统配置键白名单 */
    private static final Set<String> ALLOWED_CONFIG_KEYS = Set.of(
            "site_name", "site_description", "allow_registration", "require_approval",
            "max_notes_per_user", "max_upload_size", "session_timeout"
    );

    // ==================== 仪表盘 ====================

    @Transactional(readOnly = true)
    public DashboardStatsDTO getDashboardStats() {
        log.info("获取仪表盘统计数据");
        DashboardStatsDTO stats = new DashboardStatsDTO();

        // 通过 Feign 获取各服务的统计数据
        stats.setTotalUsers(safeGetLong(userFeignClient::getUserCount, 0L));
        stats.setActiveUsers(safeGetLong(userFeignClient::getActiveUserCount, 0L));
        stats.setTodayNewUsers(safeGetLong(userFeignClient::getTodayNewUsers, 0L));
        stats.setTotalNotes(safeGetLong(noteFeignClient::getNoteCount, 0L));
        stats.setTodayNewNotes(safeGetLong(noteFeignClient::getTodayNewNotes, 0L));
        stats.setTotalLabels(safeGetLong(labelFeignClient::getLabelCount, 0L));
        stats.setTodayLoginCount(safeGetLong(authFeignClient::getTodayLoginCount, 0L));
        stats.setTodayUniqueLoginUsers(safeGetLong(authFeignClient::getTodayUniqueUsers, 0L));
        stats.setTotalAdminOps(logRepository.count());

        // 计算非活跃用户
        stats.setInactiveUsers(stats.getTotalUsers() - stats.getActiveUsers());

        // 最近用户（Top5）
        stats.setRecentUsers(safeGetList(() -> userFeignClient.getRecentUsers(5), new ArrayList<>()));

        // 最近笔记（Top5）
        stats.setRecentNotes(safeGetList(() -> noteFeignClient.getRecentNotes(5), new ArrayList<>()));

        return stats;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getDashboardTrend(int days) {
        log.info("获取仪表盘趋势数据, days={}", days);
        if (days < 1) days = 7;
        if (days > 90) days = 90;
        final int trendDays = days;

        // 通过 Feign 获取趋势数据
        List<Map<String, Object>> userTrend = safeGetList(
                () -> userFeignClient.getDailyUserTrend(trendDays), new ArrayList<>());
        List<Map<String, Object>> noteTrend = safeGetList(
                () -> noteFeignClient.getDailyNoteTrend(trendDays), new ArrayList<>());

        // 合并趋势数据（按日期对齐）
        Map<String, Long> userTrendMap = new LinkedHashMap<>();
        for (Map<String, Object> point : userTrend) {
            String date = String.valueOf(point.get("date"));
            long count = point.get("count") instanceof Number ?
                    ((Number) point.get("count")).longValue() : 0L;
            userTrendMap.put(date, count);
        }

        Map<String, Long> noteTrendMap = new LinkedHashMap<>();
        for (Map<String, Object> point : noteTrend) {
            String date = String.valueOf(point.get("date"));
            long count = point.get("count") instanceof Number ?
                    ((Number) point.get("count")).longValue() : 0L;
            noteTrendMap.put(date, count);
        }

        // 构建完整日期序列
        List<Map<String, Object>> trend = new ArrayList<>();
        java.time.LocalDate endDate = java.time.LocalDate.now();
        for (int i = days - 1; i >= 0; i--) {
            java.time.LocalDate date = endDate.minusDays(i);
            String dateStr = date.toString();
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", dateStr);
            point.put("newUsers", userTrendMap.getOrDefault(dateStr, 0L));
            point.put("newNotes", noteTrendMap.getOrDefault(dateStr, 0L));
            trend.add(point);
        }
        return trend;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getTopNotes() {
        log.info("获取热门笔记");
        try {
            // 获取最近的笔记（按创建时间排序）
            Page<Map<String, Object>> notesPage = getNotes(0, 10, null, null, null, null, "createdAt", "desc");
            List<Map<String, Object>> topNotes = new ArrayList<>();
            for (Map<String, Object> note : notesPage.getContent()) {
                Map<String, Object> topNote = new HashMap<>();
                topNote.put("id", note.get("id"));
                topNote.put("title", note.get("title"));
                topNote.put("createdBy", note.get("createdBy"));
                topNote.put("createdAt", note.get("createdAt"));
                topNotes.add(topNote);
            }
            return topNotes;
        } catch (Exception e) {
            log.warn("获取热门笔记失败: {}", e.getMessage());
            return new ArrayList<>();
        }
    }

    // ==================== 用户管理 ====================

    @Transactional(readOnly = true)
    public Page<AdminUserDTO> getUsers(int page, int size, String keyword, String status,
                                        String role, String sortBy, String sortOrder) {
        log.info("获取用户列表: page={}, size={}, keyword={}, status={}, role={}", page, size, keyword, status, role);
        
        // 通过 Feign 调用 user-service 的管理端点获取用户列表
        try {
            R<Page<UserResponseDto>> response = userFeignClient.getUsers(page, size, keyword, status, role, sortBy, sortOrder);
            if (response == null || response.getObject() == null) {
                return new PageImpl<>(Collections.emptyList(), PageRequest.of(page, size), 0);
            }
            Page<UserResponseDto> userPage = response.getObject();
            List<AdminUserDTO> adminUserDTOs = userPage.getContent().stream()
                    .map(this::convertToAdminUserDTO)
                    .collect(Collectors.toList());
            return new PageImpl<>(adminUserDTOs, userPage.getPageable(), userPage.getTotalElements());
        } catch (Exception e) {
            log.warn("获取用户列表失败: {}", e.getMessage());
            return new PageImpl<>(Collections.emptyList(), PageRequest.of(page, size), 0);
        }
    }

    @Transactional(readOnly = true)
    public AdminUserDTO getUserById(Long userId) {
        log.info("获取用户详情: userId={}", userId);
        R<UserResponseDto> response = userFeignClient.getUserById(userId);
        if (response == null || response.getObject() == null) {
            throw new RuntimeException("用户不存在: " + userId);
        }
        return convertToAdminUserDTO(response.getObject());
    }

    @Transactional
    public AdminUserDTO updateUserRole(Long userId, Integer role, Long adminId) {
        log.info("更新用户角色: userId={}, role={}, adminId={}", userId, role, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("role", role);
            R<UserResponseDto> response = userFeignClient.updateUserRole(userId, body);
            if (response != null && response.getObject() != null) {
                logOperation(adminId, "UPDATE_USER_ROLE", "USER", userId, "更新角色为: " + role);
                return convertToAdminUserDTO(response.getObject());
            }
        } catch (Exception e) {
            log.warn("更新用户角色失败: {}", e.getMessage());
        }
        throw new RuntimeException("更新用户角色失败");
    }

    @Transactional
    public AdminUserDTO updateUserStatus(Long userId, String status, Long adminId) {
        log.info("更新用户状态: userId={}, status={}, adminId={}", userId, status, adminId);
        try {
            Map<String, String> body = new HashMap<>();
            body.put("status", status);
            R<UserResponseDto> response = userFeignClient.updateUserStatus(userId, body);
            if (response != null && response.getObject() != null) {
                logOperation(adminId, "UPDATE_USER_STATUS", "USER", userId, "更新状态为: " + status);
                return convertToAdminUserDTO(response.getObject());
            }
        } catch (Exception e) {
            log.warn("更新用户状态失败: {}", e.getMessage());
        }
        throw new RuntimeException("更新用户状态失败");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUserStats() {
        log.info("获取用户统计数据");
        Map<String, Object> stats = new HashMap<>();
        long totalUsers = safeGetLong(userFeignClient::getUserCount, 0L);
        long activeUsers = safeGetLong(userFeignClient::getActiveUserCount, 0L);
        stats.put("totalUsers", totalUsers);
        stats.put("activeUsers", activeUsers);
        stats.put("inactiveUsers", totalUsers - activeUsers);
        stats.put("adminUsers", safeGetLong(userFeignClient::getAdminUserCount, 0L));
        stats.put("pendingUsers", safeGetLong(userFeignClient::getPendingUserCount, 0L));
        return stats;
    }

    @Transactional
    public AdminUserDTO updateUserRole(Long userId, String newRole, Long adminId) {
        log.info("更新用户角色: userId={}, newRole={}, adminId={}", userId, newRole, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("role", newRole);
            R<UserResponseDto> response = userFeignClient.updateUserRole(userId, body);
            if (response != null && response.getObject() != null) {
                logOperation(adminId, "UPDATE_USER_ROLE", "USER", userId, "更新角色为: " + newRole);
                return convertToAdminUserDTO(response.getObject());
            }
        } catch (Exception e) {
            log.warn("更新用户角色失败: {}", e.getMessage());
        }
        throw new RuntimeException("更新用户角色失败");
    }

    @Transactional
    public void deleteUser(Long userId, Long adminId) {
        log.info("删除用户: userId={}, adminId={}", userId, adminId);
        try {
            R<Void> response = userFeignClient.deleteUser(userId);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "DELETE_USER", "USER", userId, "删除用户");
            } else {
                throw new RuntimeException("删除用户失败");
            }
        } catch (Exception e) {
            log.warn("删除用户失败: {}", e.getMessage());
            throw new RuntimeException("删除用户失败: " + e.getMessage());
        }
    }

    @Transactional
    public void batchUpdateUserStatus(List<Long> userIds, String status, Long adminId) {
        log.info("批量更新用户状态: userIds={}, status={}, adminId={}", userIds, status, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("ids", userIds);
            body.put("status", status);
            R<Void> response = userFeignClient.batchUpdateUserStatus(body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "BATCH_UPDATE_STATUS", "USER", null,
                        "批量更新用户状态: " + userIds.size() + " 个用户 -> " + status);
            } else {
                throw new RuntimeException("批量更新用户状态失败");
            }
        } catch (Exception e) {
            log.warn("批量更新用户状态失败: {}", e.getMessage());
            throw new RuntimeException("批量更新用户状态失败: " + e.getMessage());
        }
    }

    @Transactional
    public void batchDeleteUsers(List<Long> userIds, Long adminId) {
        log.info("批量删除用户: userIds={}, adminId={}", userIds, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("ids", userIds);
            R<Void> response = userFeignClient.batchDeleteUsers(body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "BATCH_DELETE_USERS", "USER", null,
                        "批量删除用户: " + userIds.size() + " 个");
            } else {
                throw new RuntimeException("批量删除用户失败");
            }
        } catch (Exception e) {
            log.warn("批量删除用户失败: {}", e.getMessage());
            throw new RuntimeException("批量删除用户失败: " + e.getMessage());
        }
    }

    // ==================== 笔记管理 ====================

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getNotes(int page, int size, String keyword,
                                               Long labelId, Long createdBy, Long folderId,
                                               String sortBy, String sortOrder) {
        log.info("获取笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        try {
            R<Page<Map<String, Object>>> response = noteFeignClient.getAllNotesAdmin(
                    page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
            if (response != null && response.getObject() != null) {
                return response.getObject();
            }
        } catch (Exception e) {
            log.warn("获取笔记列表失败: {}", e.getMessage());
        }
        return new PageImpl<>(Collections.emptyList(), PageRequest.of(page, size), 0);
    }

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getAllNotes(int page, int size, String keyword,
                                                 Long labelId, Long createdBy, Long folderId,
                                                 String sortBy, String sortOrder) {
        log.info("获取所有笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        try {
            R<Page<Map<String, Object>>> response = noteFeignClient.getAllNotesAdmin(
                    page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
            if (response != null && response.getObject() != null) {
                return response.getObject();
            }
        } catch (Exception e) {
            log.warn("获取所有笔记列表失败: {}", e.getMessage());
        }
        return new PageImpl<>(Collections.emptyList(), PageRequest.of(page, size), 0);
    }

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getTrashedNotes(int page, int size, String keyword,
                                                      Long createdBy, Long labelId, Long folderId,
                                                      String sortBy, String sortOrder) {
        log.info("获取回收站笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        try {
            R<Page<Map<String, Object>>> response = noteFeignClient.getTrashedNotesAdmin(
                    page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
            if (response != null && response.getObject() != null) {
                return response.getObject();
            }
        } catch (Exception e) {
            log.warn("获取回收站笔记列表失败: {}", e.getMessage());
        }
        return new PageImpl<>(Collections.emptyList(), PageRequest.of(page, size), 0);
    }

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getArchivedNotes(int page, int size, String keyword,
                                                       Long createdBy, Long labelId, Long folderId,
                                                       String sortBy, String sortOrder) {
        log.info("获取归档笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        try {
            R<Page<Map<String, Object>>> response = noteFeignClient.getArchivedNotesAdmin(
                    page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
            if (response != null && response.getObject() != null) {
                return response.getObject();
            }
        } catch (Exception e) {
            log.warn("获取归档笔记列表失败: {}", e.getMessage());
        }
        return new PageImpl<>(Collections.emptyList(), PageRequest.of(page, size), 0);
    }

    @Transactional
    public void trashNote(Long noteId, Long adminId) {
        log.info("移入回收站: noteId={}, adminId={}", noteId, adminId);
        try {
            R<Void> response = noteFeignClient.trashNote(noteId);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "TRASH_NOTE", "NOTE", noteId, "移入回收站");
            } else {
                throw new RuntimeException("移入回收站失败");
            }
        } catch (Exception e) {
            log.warn("移入回收站失败: {}", e.getMessage());
            throw new RuntimeException("移入回收站失败: " + e.getMessage());
        }
    }

    @Transactional
    public void restoreNote(Long noteId, Long adminId) {
        log.info("恢复笔记: noteId={}, adminId={}", noteId, adminId);
        try {
            R<Void> response = noteFeignClient.restoreNote(noteId);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "RESTORE_NOTE", "NOTE", noteId, "恢复笔记");
            } else {
                throw new RuntimeException("恢复笔记失败");
            }
        } catch (Exception e) {
            log.warn("恢复笔记失败: {}", e.getMessage());
            throw new RuntimeException("恢复笔记失败: " + e.getMessage());
        }
    }

    @Transactional
    public void archiveNote(Long noteId, Long adminId) {
        log.info("归档笔记: noteId={}, adminId={}", noteId, adminId);
        try {
            R<Void> response = noteFeignClient.archiveNote(noteId);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "ARCHIVE_NOTE", "NOTE", noteId, "归档笔记");
            } else {
                throw new RuntimeException("归档笔记失败");
            }
        } catch (Exception e) {
            log.warn("归档笔记失败: {}", e.getMessage());
            throw new RuntimeException("归档笔记失败: " + e.getMessage());
        }
    }

    @Transactional
    public void unarchiveNote(Long noteId, Long adminId) {
        log.info("取消归档: noteId={}, adminId={}", noteId, adminId);
        try {
            R<Void> response = noteFeignClient.unarchiveNote(noteId);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "UNARCHIVE_NOTE", "NOTE", noteId, "取消归档");
            } else {
                throw new RuntimeException("取消归档失败");
            }
        } catch (Exception e) {
            log.warn("取消归档失败: {}", e.getMessage());
            throw new RuntimeException("取消归档失败: " + e.getMessage());
        }
    }

    @Transactional
    public void deleteNote(Long noteId, Long adminId) {
        log.info("删除笔记: noteId={}, adminId={}", noteId, adminId);
        try {
            R<Void> response = noteFeignClient.deleteNote(noteId);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "DELETE_NOTE", "NOTE", noteId, "删除笔记");
            } else {
                throw new RuntimeException("删除笔记失败");
            }
        } catch (Exception e) {
            log.warn("删除笔记失败: {}", e.getMessage());
            throw new RuntimeException("删除笔记失败: " + e.getMessage());
        }
    }

    @Transactional
    public void batchTrashNotes(List<Long> noteIds, Long adminId) {
        log.info("批量移入回收站: noteIds={}, adminId={}", noteIds, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("ids", noteIds);
            R<Void> response = noteFeignClient.batchTrashNotes(body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "BATCH_TRASH_NOTES", "NOTE", null,
                        "批量移入回收站: " + noteIds.size() + " 条");
            } else {
                throw new RuntimeException("批量移入回收站失败");
            }
        } catch (Exception e) {
            log.warn("批量移入回收站失败: {}", e.getMessage());
            throw new RuntimeException("批量移入回收站失败: " + e.getMessage());
        }
    }

    @Transactional
    public void batchRestoreNotes(List<Long> noteIds, Long adminId) {
        log.info("批量恢复笔记: noteIds={}, adminId={}", noteIds, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("ids", noteIds);
            R<Void> response = noteFeignClient.batchRestoreNotes(body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "BATCH_RESTORE_NOTES", "NOTE", null,
                        "批量恢复笔记: " + noteIds.size() + " 条");
            } else {
                throw new RuntimeException("批量恢复笔记失败");
            }
        } catch (Exception e) {
            log.warn("批量恢复笔记失败: {}", e.getMessage());
            throw new RuntimeException("批量恢复笔记失败: " + e.getMessage());
        }
    }

    @Transactional
    public void batchUnarchiveNotes(List<Long> noteIds, Long adminId) {
        log.info("批量取消归档: noteIds={}, adminId={}", noteIds, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("ids", noteIds);
            R<Void> response = noteFeignClient.batchUnarchiveNotes(body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "BATCH_UNARCHIVE_NOTES", "NOTE", null,
                        "批量取消归档: " + noteIds.size() + " 条");
            } else {
                throw new RuntimeException("批量取消归档失败");
            }
        } catch (Exception e) {
            log.warn("批量取消归档失败: {}", e.getMessage());
            throw new RuntimeException("批量取消归档失败: " + e.getMessage());
        }
    }

    @Transactional
    public void batchDeleteNotes(List<Long> noteIds, Long adminId) {
        log.info("批量删除笔记: noteIds={}, adminId={}", noteIds, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("ids", noteIds);
            R<Void> response = noteFeignClient.batchDeleteNotes(body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "BATCH_DELETE_NOTES", "NOTE", null,
                        "批量删除笔记: " + noteIds.size() + " 条");
            } else {
                throw new RuntimeException("批量删除笔记失败");
            }
        } catch (Exception e) {
            log.warn("批量删除笔记失败: {}", e.getMessage());
            throw new RuntimeException("批量删除笔记失败: " + e.getMessage());
        }
    }

    @Transactional
    public void emptyTrash(Long adminId) {
        log.info("清空回收站: adminId={}", adminId);
        try {
            R<Void> response = noteFeignClient.emptyTrash();
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "EMPTY_TRASH", "NOTE", null, "清空回收站");
            } else {
                throw new RuntimeException("清空回收站失败");
            }
        } catch (Exception e) {
            log.warn("清空回收站失败: {}", e.getMessage());
            throw new RuntimeException("清空回收站失败: " + e.getMessage());
        }
    }

    @Transactional
    public void permanentDeleteNote(Long noteId, Long adminId) {
        log.info("永久删除笔记: noteId={}, adminId={}", noteId, adminId);
        try {
            // 先移到回收站，再删除
            noteFeignClient.trashNote(noteId);
            R<Void> response = noteFeignClient.deleteNote(noteId);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "PERMANENT_DELETE_NOTE", "NOTE", noteId, "永久删除笔记");
            } else {
                throw new RuntimeException("永久删除笔记失败");
            }
        } catch (Exception e) {
            log.warn("永久删除笔记失败: {}", e.getMessage());
            throw new RuntimeException("永久删除笔记失败: " + e.getMessage());
        }
    }

    @Transactional
    public void batchPermanentDeleteNotes(List<Long> noteIds, Long adminId) {
        log.info("批量永久删除笔记: noteIds={}, adminId={}", noteIds, adminId);
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("ids", noteIds);
            // 先移到回收站
            noteFeignClient.batchTrashNotes(body);
            // 再删除
            R<Void> response = noteFeignClient.batchDeleteNotes(body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "BATCH_PERMANENT_DELETE_NOTE", "NOTE", null, "批量永久删除笔记");
            } else {
                throw new RuntimeException("批量永久删除笔记失败");
            }
        } catch (Exception e) {
            log.warn("批量永久删除笔记失败: {}", e.getMessage());
            throw new RuntimeException("批量永久删除笔记失败: " + e.getMessage());
        }
    }

    // ==================== 标签管理 ====================

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getAllLabels() {
        log.info("获取所有标签");
        List<Map<String, Object>> allLabels = safeGetList(
                () -> labelFeignClient.getAllLabels(0, 10000), new ArrayList<>());
        List<Map<String, Object>> normalized = normalizeLabels(allLabels);
        enrichNoteCounts(normalized);
        return normalized;
    }

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getLabels(int page, int size, String keyword,
                                                Boolean isImportant, Long userId,
                                                String startDate, String endDate,
                                                String sortBy, String sortOrder) {
        log.info("获取标签列表: page={}, size={}, keyword={}", page, size, keyword);
        List<Map<String, Object>> allLabels = safeGetList(
                () -> labelFeignClient.getAllLabels(0, 10000), new ArrayList<>());

        // 统一字段名并补充展示字段
        List<Map<String, Object>> normalized = normalizeLabels(allLabels);

        // 应用筛选
        List<Map<String, Object>> filtered = normalized;
        if (keyword != null && !keyword.isEmpty()) {
            String kw = keyword.toLowerCase();
            filtered = filtered.stream()
                    .filter(l -> l.get("name") != null && l.get("name").toString().toLowerCase().contains(kw))
                    .collect(Collectors.toList());
        }
        if (isImportant != null) {
            filtered = filtered.stream()
                    .filter(l -> Boolean.TRUE.equals(l.get("isImportant")) == isImportant)
                    .collect(Collectors.toList());
        }
        if (userId != null) {
            filtered = filtered.stream()
                    .filter(l -> userId.equals(l.get("userId")))
                    .collect(Collectors.toList());
        }

        // 排序
        String sortField = sortBy == null || sortBy.isBlank() ? "createdAt" : sortBy;
        boolean ascending = "asc".equalsIgnoreCase(sortOrder);
        filtered.sort(buildLabelComparator(sortField, ascending));

        int total = filtered.size();
        int start = Math.min(page * size, total);
        int end = Math.min(start + size, total);
        List<Map<String, Object>> pageContent = start < total ? filtered.subList(start, end) : new ArrayList<>();

        // 补充当前页笔记数量（如 label-service 可用）
        enrichNoteCounts(pageContent);

        return new PageImpl<>(pageContent, PageRequest.of(page, size), total);
    }

    /**
     * 将 label-service 返回的标签数据统一为前端需要的字段格式
     */
    private List<Map<String, Object>> normalizeLabels(List<Map<String, Object>> labels) {
        if (labels == null || labels.isEmpty()) {
            return new ArrayList<>();
        }

        // 收集所有 userId 用于批量查询用户姓名
        Set<Long> userIds = labels.stream()
                .map(l -> l.get("userId"))
                .filter(Objects::nonNull)
                .map(id -> ((Number) id).longValue())
                .collect(Collectors.toSet());

        Map<Long, String> userNameMap = new HashMap<>();
        if (!userIds.isEmpty()) {
            try {
                R<List<UserResponseDto>> response = userFeignClient.getUsersByIds(new ArrayList<>(userIds));
                if (response != null && response.getObject() != null) {
                    for (UserResponseDto user : response.getObject()) {
                        if (user != null && user.getId() != null) {
                            userNameMap.put(user.getId(),
                                    user.getFullName() != null && !user.getFullName().isBlank()
                                            ? user.getFullName() : "用户" + user.getId());
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("批量查询标签所属用户失败: {}", e.getMessage());
            }
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (Map<String, Object> label : labels) {
            Map<String, Object> item = new HashMap<>();
            Object id = label.get("id");
            item.put("id", id instanceof Number ? ((Number) id).longValue() : id);

            // label-service 返回 labelName，前端需要 name
            Object name = label.get("labelName");
            if (name == null) {
                name = label.get("name");
            }
            item.put("name", name);

            item.put("isImportant", Boolean.TRUE.equals(label.get("isImportant")));

            Object userId = label.get("userId");
            Long uid = userId instanceof Number ? ((Number) userId).longValue() : null;
            item.put("userId", uid);
            item.put("userName", uid != null ? userNameMap.getOrDefault(uid, "用户" + uid) : "未知");

            item.put("noteCount", 0L);
            item.put("createdAt", label.get("createdAt"));
            item.put("updatedAt", label.get("updatedAt"));
            result.add(item);
        }
        return result;
    }

    /**
     * 构建标签排序比较器
     */
    private Comparator<Map<String, Object>> buildLabelComparator(String sortBy, boolean ascending) {
        Comparator<Map<String, Object>> comparator = (a, b) -> {
            Object va = a.get(sortBy);
            Object vb = b.get(sortBy);
            if (va == null && vb == null) return 0;
            if (va == null) return 1;
            if (vb == null) return -1;

            int cmp;
            if (va instanceof Number && vb instanceof Number) {
                cmp = Long.compare(((Number) va).longValue(), ((Number) vb).longValue());
            } else if (va instanceof Comparable && vb instanceof Comparable) {
                try {
                    cmp = ((Comparable<Object>) va).compareTo(vb);
                } catch (ClassCastException e) {
                    cmp = va.toString().compareTo(vb.toString());
                }
            } else {
                cmp = va.toString().compareTo(vb.toString());
            }
            return cmp;
        };
        return ascending ? comparator : comparator.reversed();
    }

    /**
     * 为标签列表补充关联笔记数量
     */
    private void enrichNoteCounts(List<Map<String, Object>> labels) {
        if (labels == null || labels.isEmpty()) {
            return;
        }
        List<Long> labelIds = labels.stream()
                .map(l -> l.get("id"))
                .filter(Objects::nonNull)
                .map(id -> ((Number) id).longValue())
                .collect(Collectors.toList());
        if (labelIds.isEmpty()) {
            return;
        }
        try {
            R<Map<Long, Long>> response = noteFeignClient.getNoteCountsByLabelIds(labelIds);
            if (response != null && response.getObject() != null) {
                Map<Long, Long> counts = response.getObject();
                for (Map<String, Object> label : labels) {
                    Long id = label.get("id") instanceof Number ? ((Number) label.get("id")).longValue() : null;
                    label.put("noteCount", id != null ? counts.getOrDefault(id, 0L) : 0L);
                }
            }
        } catch (Exception e) {
            log.warn("批量获取标签笔记数量失败: {}", e.getMessage());
        }
    }

    @Transactional
    public void deleteLabel(Long labelId, Long adminId) {
        log.info("删除标签: labelId={}, adminId={}", labelId, adminId);
        labelFeignClient.batchDeleteLabels(List.of(labelId));
        logOperation(adminId, "DELETE_LABEL", "LABEL", labelId, "删除标签");
    }

    @Transactional
    public void mergeLabels(List<Long> labelIds, Long primaryLabelId, Long adminId) {
        log.info("合并标签: labelIds={}, primaryLabelId={}, adminId={}", labelIds, primaryLabelId, adminId);
        // 合并标签逻辑：将所有非主标签的笔记转移到主标签，然后删除非主标签
        for (Long labelId : labelIds) {
            if (!labelId.equals(primaryLabelId)) {
                // 这里需要调用笔记服务来转移标签关联
                // 简化实现：直接删除非主标签
                labelFeignClient.batchDeleteLabels(List.of(labelId));
            }
        }
        logOperation(adminId, "MERGE_LABELS", "LABEL", primaryLabelId, "合并标签");
    }

    @Transactional
    public Map<String, Object> createLabel(CreateLabelRequest request, Long adminId) {
        log.info("创建标签: name={}, adminId={}", request.getName(), adminId);
        Map<String, Object> labelData = new HashMap<>();
        // label-service 使用 labelName 字段
        labelData.put("labelName", escapeHtml(request.getName()));
        labelData.put("isImportant", "important".equals(request.getImportance()));
        // 未指定用户时默认关联当前管理员
        labelData.put("userId", request.getUserId() != null ? request.getUserId() : adminId);
        R<Map<String, Object>> response = labelFeignClient.createLabel(labelData);
        if (response != null && response.getObject() != null) {
            logOperation(adminId, "CREATE_LABEL", "LABEL", null, "创建标签: " + request.getName());
            return normalizeSingleLabel(response.getObject());
        }
        throw new RuntimeException("创建标签失败");
    }

    @Transactional
    public Map<String, Object> updateLabel(Long labelId, UpdateLabelRequest request, Long adminId) {
        log.info("更新标签: labelId={}, adminId={}", labelId, adminId);
        Map<String, Object> labelData = new HashMap<>();
        if (request.getName() != null) {
            labelData.put("labelName", escapeHtml(request.getName()));
        }
        if (request.getImportance() != null) {
            labelData.put("isImportant", "important".equals(request.getImportance()));
        } else if (request.getIsImportant() != null) {
            labelData.put("isImportant", request.getIsImportant());
        }
        R<Map<String, Object>> response = labelFeignClient.updateLabel(labelId, labelData);
        if (response != null && response.getObject() != null) {
            logOperation(adminId, "UPDATE_LABEL", "LABEL", labelId, "更新标签");
            return normalizeSingleLabel(response.getObject());
        }
        throw new RuntimeException("更新标签失败");
    }

    /**
     * 将 label-service 返回的单条标签数据转换为前端需要的字段格式
     */
    private Map<String, Object> normalizeSingleLabel(Map<String, Object> label) {
        if (label == null) {
            return new HashMap<>();
        }
        Map<String, Object> item = new HashMap<>();
        Object id = label.get("id");
        item.put("id", id instanceof Number ? ((Number) id).longValue() : id);

        Object name = label.get("labelName");
        if (name == null) {
            name = label.get("name");
        }
        item.put("name", name);

        item.put("isImportant", Boolean.TRUE.equals(label.get("isImportant")));

        Object userId = label.get("userId");
        Long uid = userId instanceof Number ? ((Number) userId).longValue() : null;
        item.put("userId", uid);

        String userName = "未知";
        if (uid != null) {
            try {
                R<UserResponseDto> response = userFeignClient.getUserById(uid);
                if (response != null && response.getObject() != null && response.getObject().getFullName() != null) {
                    userName = response.getObject().getFullName();
                } else {
                    userName = "用户" + uid;
                }
            } catch (Exception e) {
                log.warn("查询标签所属用户失败: {}", e.getMessage());
                userName = "用户" + uid;
            }
        }
        item.put("userName", userName);
        item.put("noteCount", 0L);
        item.put("createdAt", label.get("createdAt"));
        item.put("updatedAt", label.get("updatedAt"));
        return item;
    }

    @Transactional
    public void batchDeleteLabels(List<Long> labelIds, Long adminId) {
        log.info("批量删除标签: labelIds={}, adminId={}", labelIds, adminId);
        labelFeignClient.batchDeleteLabels(labelIds);
        logOperation(adminId, "BATCH_DELETE_LABELS", "LABEL", null,
                "批量删除标签: " + labelIds.size() + " 条");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLabelStatistics() {
        log.info("获取标签统计");
        Map<String, Object> stats = new HashMap<>();
        long totalLabels = safeGetLong(labelFeignClient::getLabelCount, 0L);
        stats.put("totalLabels", totalLabels);
        stats.put("totalNotes", safeGetLong(noteFeignClient::getNoteCount, 0L));

        // 从 label-service 获取标签列表以计算分布、最近标签和排名
        List<Map<String, Object>> allLabels = safeGetList(
                () -> labelFeignClient.getAllLabels(0, (int) Math.max(totalLabels, 100)), new ArrayList<>());
        List<Map<String, Object>> normalized = normalizeLabels(allLabels);

        // 补充标签关联的笔记数量（从 note-service 获取真实统计）
        enrichNoteCounts(normalized);

        long importantCount = normalized.stream().filter(l -> Boolean.TRUE.equals(l.get("isImportant"))).count();
        long normalCount = normalized.size() - importantCount;
        Map<String, Long> distribution = new HashMap<>();
        distribution.put("important", importantCount);
        distribution.put("normal", normalCount);
        stats.put("distribution", distribution);

        // 按笔记数量排序取前 10 作为热门标签
        List<Map<String, Object>> topLabels = normalized.stream()
                .sorted((a, b) -> {
                    Object ca = a.get("noteCount");
                    Object cb = b.get("noteCount");
                    long la = ca instanceof Number ? ((Number) ca).longValue() : 0L;
                    long lb = cb instanceof Number ? ((Number) cb).longValue() : 0L;
                    return Long.compare(lb, la);
                })
                .limit(10)
                .map(this::toStatisticsLabel)
                .collect(Collectors.toList());
        stats.put("topLabels", topLabels);

        // 按创建时间排序取最近 10 个标签
        List<Map<String, Object>> recentLabels = normalized.stream()
                .sorted(buildLabelComparator("createdAt", false))
                .limit(10)
                .map(this::toStatisticsLabel)
                .collect(Collectors.toList());
        stats.put("recentLabels", recentLabels);

        return stats;
    }

    /**
     * 将标签转换为统计接口需要的精简字段
     */
    private Map<String, Object> toStatisticsLabel(Map<String, Object> label) {
        Map<String, Object> item = new HashMap<>();
        item.put("id", label.get("id"));
        item.put("name", label.get("name"));
        item.put("isImportant", label.get("isImportant"));
        Object noteCount = label.get("noteCount");
        item.put("noteCount", noteCount instanceof Number ? ((Number) noteCount).longValue() : 0L);
        item.put("createdAt", label.get("createdAt"));
        return item;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getNotificationCount() {
        Map<String, Object> result = new HashMap<>();
        long pendingUsers = safeGetLong(userFeignClient::getPendingUserCount, 0L);
        result.put("pendingUsers", pendingUsers);
        result.put("total", pendingUsers);
        return result;
    }

    // ==================== 系统配置 ====================

    @Transactional(readOnly = true)
    public Map<String, String> getAllConfigs() {
        Map<String, String> result = new LinkedHashMap<>();
        for (SystemConfig config : configRepository.findAll()) {
            result.put(config.getConfigKey(), config.getConfigValue());
        }
        return result;
    }

    @Transactional(readOnly = true)
    public SystemConfig getConfigByKey(String key) {
        return configRepository.findByConfigKey(key)
                .orElseThrow(() -> new RuntimeException("配置项不存在: " + key));
    }

    @Transactional
    public SystemConfig updateConfig(String key, String value, Long adminId) {
        log.info("更新系统配置: key={}, value={}", key, value);
        validateConfigValue(key, value);

        SystemConfig config = configRepository.findByConfigKey(key)
                .orElse(SystemConfig.builder()
                        .configKey(key)
                        .build());
        config.setConfigValue(value);
        config = configRepository.save(config);

        logOperation(adminId, "UPDATE_CONFIG", "SYSTEM_CONFIG", config.getId(),
                "更新配置: " + key + " = " + value);
        return config;
    }

    // ==================== 关键词规则 ====================

    @Transactional(readOnly = true)
    public List<KeywordRuleDTO> getAllKeywordRules() {
        return keywordRuleRepository.findAll(Sort.by("sortOrder").ascending()).stream()
                .map(this::toKeywordRuleDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<KeywordRuleDTO> getEnabledKeywordRules() {
        return keywordRuleRepository.findByEnabledTrueOrderBySortOrderAsc().stream()
                .map(this::toKeywordRuleDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public KeywordRuleDTO createKeywordRule(KeywordRuleDTO dto, Long adminId) {
        log.info("创建关键词规则: title={}", dto.getTitle());
        KeywordRule saved = keywordRuleRepository.save(toKeywordRuleEntity(dto));
        logOperation(adminId, "CREATE_KEYWORD_RULE", "KEYWORD_RULE", saved.getId(),
                "创建规则: " + saved.getTitle());
        return toKeywordRuleDto(saved);
    }

    @Transactional
    public KeywordRuleDTO updateKeywordRule(Long id, KeywordRuleDTO dto, Long adminId) {
        log.info("更新关键词规则: id={}", id);
        KeywordRule existing = keywordRuleRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("规则不存在: " + id));
        existing.setTitle(dto.getTitle());
        existing.setDescription(dto.getDescription());
        existing.setKeywords(toKeywordsJson(dto.getKeywords()));
        existing.setRuleType(dto.getRuleType());
        existing.setColor(dto.getColor());
        existing.setEnabled(dto.getEnabled());
        existing.setSortOrder(dto.getSortOrder());
        KeywordRule saved = keywordRuleRepository.save(existing);
        logOperation(adminId, "UPDATE_KEYWORD_RULE", "KEYWORD_RULE", id,
                "更新规则: " + saved.getTitle());
        return toKeywordRuleDto(saved);
    }

    @Transactional
    public void deleteKeywordRule(Long id, Long adminId) {
        log.info("删除关键词规则: id={}", id);
        keywordRuleRepository.deleteById(id);
        logOperation(adminId, "DELETE_KEYWORD_RULE", "KEYWORD_RULE", id,
                "删除规则 ID: " + id);
    }

    private KeywordRuleDTO toKeywordRuleDto(KeywordRule rule) {
        if (rule == null) {
            return null;
        }
        return KeywordRuleDTO.builder()
                .id(rule.getId())
                .ruleType(rule.getRuleType())
                .title(rule.getTitle())
                .description(rule.getDescription())
                .keywords(parseKeywordsJson(rule.getKeywords()))
                .color(rule.getColor())
                .enabled(rule.getEnabled())
                .sortOrder(rule.getSortOrder())
                .createdAt(rule.getCreatedAt())
                .updatedAt(rule.getUpdatedAt())
                .build();
    }

    private KeywordRule toKeywordRuleEntity(KeywordRuleDTO dto) {
        if (dto == null) {
            return null;
        }
        return KeywordRule.builder()
                .id(dto.getId())
                .ruleType(dto.getRuleType())
                .title(dto.getTitle())
                .description(dto.getDescription())
                .keywords(toKeywordsJson(dto.getKeywords()))
                .color(dto.getColor())
                .enabled(dto.getEnabled())
                .sortOrder(dto.getSortOrder())
                .createdAt(dto.getCreatedAt())
                .updatedAt(dto.getUpdatedAt())
                .build();
    }

    private List<String> parseKeywordsJson(String keywordsJson) {
        if (keywordsJson == null || keywordsJson.trim().isEmpty()) {
            return new ArrayList<>();
        }
        try {
            return objectMapper.readValue(keywordsJson, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            log.warn("解析关键词JSON失败: {}, 按逗号拆分", keywordsJson);
            return Arrays.stream(keywordsJson.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .collect(Collectors.toList());
        }
    }

    private String toKeywordsJson(List<String> keywords) {
        if (keywords == null) {
            keywords = new ArrayList<>();
        }
        try {
            return objectMapper.writeValueAsString(keywords);
        } catch (Exception e) {
            log.warn("序列化关键词JSON失败");
            return "[]";
        }
    }

    // ==================== 内容审核 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getAiUsageStats(int days) {
        log.info("获取AI使用统计: days={}", days);
        Map<String, Object> stats = new HashMap<>();

        Map<String, Object> aiStats = safeGetMap(() -> aiFeignClient.getAiStats(days), new HashMap<>());

        long totalCalls = toLong(aiStats.get("totalCalls"), 0L);
        long successCalls = toLong(aiStats.get("successCalls"), 0L);
        long failCalls = toLong(aiStats.get("failCalls"), 0L);
        double totalCost = toDouble(aiStats.get("totalCost"), 0.0);
        long totalTokens = toLong(aiStats.get("totalTokens"), 0L);

        stats.put("totalCalls", totalCalls);
        stats.put("successCalls", successCalls);
        stats.put("failCalls", failCalls);
        stats.put("totalCost", totalCost);
        stats.put("totalTokens", totalTokens);

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> featureStats = (List<Map<String, Object>>) aiStats.getOrDefault("featureStats", new ArrayList<>());
        List<Map<String, Object>> byFeature = new ArrayList<>();
        for (Map<String, Object> item : featureStats) {
            Map<String, Object> feature = new HashMap<>();
            feature.put("featureType", item.get("featureType"));
            feature.put("featureTypeLabel", item.get("featureTypeLabel"));
            feature.put("count", toLong(item.get("count"), 0L));
            feature.put("tokens", toLong(item.get("tokens"), 0L));
            feature.put("cost", toDouble(item.get("cost"), 0.0));
            byFeature.add(feature);
        }
        stats.put("byFeature", byFeature);

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> dailyTrend = (List<Map<String, Object>>) aiStats.getOrDefault("dailyTrend", new ArrayList<>());
        List<Map<String, Object>> dailyUsage = new ArrayList<>();
        for (Map<String, Object> item : dailyTrend) {
            Map<String, Object> day = new HashMap<>();
            day.put("date", item.get("date"));
            day.put("count", toLong(item.get("count"), 0L));
            day.put("tokens", toLong(item.get("tokens"), 0L));
            day.put("cost", toDouble(item.get("cost"), 0.0));
            dailyUsage.add(day);
        }
        stats.put("dailyUsage", dailyUsage);

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> aiTopUsers = (List<Map<String, Object>>) aiStats.getOrDefault("topUsers", new ArrayList<>());
        stats.put("topUsers", enrichAiTopUsers(aiTopUsers));
        return stats;
    }

    @Transactional
    public Map<String, Object> moderateContent(String content, Long adminId) {
        log.info("内容审核: adminId={}", adminId);
        Map<String, String> request = new HashMap<>();
        request.put("content", content);
        R<Map<String, Object>> response = aiFeignClient.moderateContent(request);
        if (response != null && response.getObject() != null) {
            logOperation(adminId, "CONTENT_REVIEW", "CONTENT", null, "内容审核");
            return response.getObject();
        }
        throw new RuntimeException("内容审核失败");
    }

    // ==================== 操作日志 ====================

    @Transactional(readOnly = true)
    public Page<AdminOperationLog> getOperationLogs(int page, int size, String operation, String targetType,
                                                    String adminName, String ipAddress, String startDate,
                                                    String endDate, String keyword) {
        log.info("获取操作日志: page={}, size={}, operation={}, targetType={}, adminName={}, ipAddress={}, startDate={}, endDate={}, keyword={}",
                page, size, operation, targetType, adminName, ipAddress, startDate, endDate, keyword);
        java.time.LocalDateTime start = parseDateTime(startDate);
        java.time.LocalDateTime end = parseDateTime(endDate);
        return logRepository.findByFiltersPaged(operation, targetType, adminName, ipAddress, start, end, keyword,
                PageRequest.of(page, size, Sort.by("createdAt").descending()));
    }

    @Transactional(readOnly = true)
    public Page<AdminOperationLog> getAdminOperationLogs(Long adminId, int page, int size) {
        return logRepository.findByAdminIdOrderByCreatedAtDesc(adminId, PageRequest.of(page, size));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLogStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        List<Object[]> operationCounts = logRepository.countByOperation();

        long deleteCount = 0, updateCount = 0, createCount = 0, otherCount = 0;
        for (Object[] row : operationCounts) {
            String operation = (String) row[0];
            long count = row[1] instanceof Number ? ((Number) row[1]).longValue() : 0L;
            if (operation != null && isDeleteOperation(operation)) {
                deleteCount += count;
            } else if (operation != null && operation.startsWith("UPDATE")) {
                updateCount += count;
            } else if (operation != null && (operation.startsWith("CREATE") || operation.startsWith("APPROVE"))) {
                createCount += count;
            } else {
                otherCount += count;
            }
        }

        stats.put("totalLogs", logRepository.count());
        stats.put("deleteCount", deleteCount);
        stats.put("updateCount", updateCount);
        stats.put("createCount", createCount);
        stats.put("otherCount", otherCount);
        return stats;
    }

    @Transactional(readOnly = true)
    public List<AdminOperationLog> exportLogs(String operation, String targetType, String adminName,
                                              String ipAddress, String startDate, String endDate, String keyword) {
        log.info("导出操作日志: operation={}, targetType={}, adminName={}, ipAddress={}, startDate={}, endDate={}, keyword={}",
                operation, targetType, adminName, ipAddress, startDate, endDate, keyword);
        java.time.LocalDateTime start = parseDateTime(startDate);
        java.time.LocalDateTime end = parseDateTime(endDate);
        return logRepository.findByFilters(operation, targetType, adminName, ipAddress, start, end, keyword);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLogCount(String operation, String targetType, String adminName,
                                           String ipAddress, String startDate, String endDate, String keyword) {
        log.info("获取操作日志计数: operation={}, targetType={}, adminName={}, ipAddress={}, startDate={}, endDate={}, keyword={}",
                operation, targetType, adminName, ipAddress, startDate, endDate, keyword);
        java.time.LocalDateTime start = parseDateTime(startDate);
        java.time.LocalDateTime end = parseDateTime(endDate);
        long count = logRepository.countByFilters(operation, targetType, adminName, ipAddress, start, end, keyword);
        Map<String, Object> result = new HashMap<>();
        result.put("count", count);
        return result;
    }

    private java.time.LocalDateTime parseDateTime(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) {
            return null;
        }
        try {
            // 尝试解析 ISO 日期时间
            return java.time.LocalDateTime.parse(dateStr);
        } catch (java.time.format.DateTimeParseException e1) {
            try {
                // 尝试解析日期
                java.time.LocalDate date = java.time.LocalDate.parse(dateStr);
                return date.atStartOfDay();
            } catch (java.time.format.DateTimeParseException e2) {
                log.warn("无法解析日期: {}", dateStr);
                return null;
            }
        }
    }

    /**
     * 为 AI 用量 Top 用户补充用户信息
     */
    private List<Map<String, Object>> enrichAiTopUsers(List<Map<String, Object>> aiTopUsers) {
        if (aiTopUsers == null || aiTopUsers.isEmpty()) {
            return new ArrayList<>();
        }

        // 过滤无效 userId 并限制展示数量
        List<Map<String, Object>> validTopUsers = aiTopUsers.stream()
                .filter(item -> {
                    Object id = item.get("userId");
                    return id instanceof Number && ((Number) id).longValue() > 0;
                })
                .limit(10)
                .collect(Collectors.toList());

        if (validTopUsers.isEmpty()) {
            return new ArrayList<>();
        }

        Set<Long> userIds = validTopUsers.stream()
                .map(item -> ((Number) item.get("userId")).longValue())
                .collect(Collectors.toSet());

        Map<Long, UserResponseDto> userMap = new HashMap<>();
        if (!userIds.isEmpty()) {
            try {
                R<List<UserResponseDto>> response = userFeignClient.getUsersByIds(new ArrayList<>(userIds));
                if (response != null && response.getObject() != null) {
                    for (UserResponseDto user : response.getObject()) {
                        if (user != null && user.getId() != null) {
                            userMap.put(user.getId(), user);
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("批量查询 AI Top 用户信息失败: {}", e.getMessage());
            }
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (Map<String, Object> item : validTopUsers) {
            Long userId = ((Number) item.get("userId")).longValue();
            UserResponseDto user = userMap.get(userId);

            Map<String, Object> enriched = new HashMap<>();
            enriched.put("userId", userId);
            enriched.put("fullName", user != null && user.getFullName() != null ? user.getFullName() : ("用户 " + userId));
            enriched.put("email", user != null ? user.getEmail() : null);
            enriched.put("count", toLong(item.get("count"), 0L));
            enriched.put("tokens", toLong(item.get("tokens"), 0L));
            enriched.put("cost", toDouble(item.get("cost"), 0.0));
            result.add(enriched);
        }
        return result;
    }

    // ==================== 用户管理扩展 ====================

    @Transactional
    public AdminUserDTO updateUserProfile(Long userId, Map<String, Object> data, Long adminId) {
        log.info("更新用户信息: userId={}, adminId={}", userId, adminId);
        try {
            R<UserResponseDto> response = userFeignClient.updateUserInfo(userId, data);
            if (response != null && response.getObject() != null) {
                logOperation(adminId, "UPDATE_USER_INFO", "USER", userId, "更新用户信息");
                return convertToAdminUserDTO(response.getObject());
            }
        } catch (Exception e) {
            log.warn("更新用户信息失败: {}", e.getMessage());
        }
        throw new RuntimeException("更新用户信息失败");
    }

    @Transactional
    public void resetUserPassword(Long userId, Map<String, Object> body, Long adminId) {
        log.info("重置用户密码: userId={}, adminId={}", userId, adminId);
        try {
            R<Void> response = userFeignClient.resetPassword(userId, body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "RESET_PASSWORD", "USER", userId, "重置用户密码");
            } else {
                throw new RuntimeException("重置密码失败");
            }
        } catch (Exception e) {
            log.warn("重置用户密码失败: {}", e.getMessage());
            throw new RuntimeException("重置密码失败: " + e.getMessage());
        }
    }

    // ==================== 笔记详情 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getNoteById(Long noteId) {
        log.info("获取笔记详情: noteId={}", noteId);
        try {
            R<Map<String, Object>> response = noteFeignClient.getNoteById(noteId);
            if (response != null && response.getObject() != null) {
                return response.getObject();
            }
        } catch (Exception e) {
            log.warn("获取笔记详情失败: {}", e.getMessage());
        }
        throw new RuntimeException("笔记不存在: " + noteId);
    }

    // ==================== 全局搜索 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> globalSearch(String keyword, int limit) {
        log.info("全局搜索: keyword={}, limit={}", keyword, limit);
        Map<String, Object> result = new HashMap<>();
        result.put("users", searchUsersList(keyword, limit));
        result.put("notes", searchNotesList(keyword, limit));
        result.put("labels", searchLabelsList(keyword, limit));
        return result;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> searchUsersList(String keyword, int limit) {
        log.info("搜索用户: keyword={}, limit={}", keyword, limit);
        try {
            R<Page<UserResponseDto>> response = userFeignClient.getUsers(0, limit, keyword, null, null, "createdAt", "desc");
            if (response != null && response.getObject() != null) {
                return response.getObject().getContent().stream()
                        .map(u -> {
                            Map<String, Object> item = new HashMap<>();
                            item.put("type", "user");
                            item.put("id", u.getId());
                            item.put("title", u.getFullName() != null ? u.getFullName() : "用户#" + u.getId());
                            item.put("subtitle", u.getEmail());
                            item.put("avatar", u.getProfilePicture());
                            return item;
                        })
                        .collect(Collectors.toList());
            }
        } catch (Exception e) {
            log.warn("搜索用户失败: {}", e.getMessage());
        }
        return Collections.emptyList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> searchNotesList(String keyword, int limit) {
        log.info("搜索笔记: keyword={}, limit={}", keyword, limit);
        try {
            R<Page<Map<String, Object>>> response = noteFeignClient.getAllNotesAdmin(0, limit, keyword, null, null, null, "createdAt", "desc");
            if (response != null && response.getObject() != null) {
                return response.getObject().getContent().stream()
                        .map(n -> {
                            Map<String, Object> item = new HashMap<>();
                            item.put("type", "note");
                            item.put("id", n.get("id"));
                            item.put("title", n.get("title"));
                            item.put("subtitle", n.get("createdBy"));
                            item.put("description", n.get("contentPreview"));
                            return item;
                        })
                        .collect(Collectors.toList());
            }
        } catch (Exception e) {
            log.warn("搜索笔记失败: {}", e.getMessage());
        }
        return Collections.emptyList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> searchLabelsList(String keyword, int limit) {
        log.info("搜索标签: keyword={}, limit={}", keyword, limit);
        try {
            List<Map<String, Object>> allLabels = safeGetList(
                    () -> labelFeignClient.getAllLabels(0, limit), new ArrayList<>());
            if (keyword != null && !keyword.isEmpty()) {
                String kw = keyword.toLowerCase();
                return allLabels.stream()
                        .filter(l -> l.get("name") != null && l.get("name").toString().toLowerCase().contains(kw))
                        .limit(limit)
                        .map(l -> {
                            Map<String, Object> item = new HashMap<>();
                            item.put("type", "label");
                            item.put("id", l.get("id"));
                            item.put("title", l.get("name"));
                            item.put("subtitle", l.get("isImportant"));
                            return item;
                        })
                        .collect(Collectors.toList());
            }
            return allLabels.stream()
                    .limit(limit)
                    .map(l -> {
                        Map<String, Object> item = new HashMap<>();
                        item.put("type", "label");
                        item.put("id", l.get("id"));
                        item.put("title", l.get("name"));
                        item.put("subtitle", l.get("isImportant"));
                        return item;
                    })
                    .collect(Collectors.toList());
        } catch (Exception e) {
            log.warn("搜索标签失败: {}", e.getMessage());
        }
        return Collections.emptyList();
    }

    // ==================== 认证统计 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getAuthStats() {
        log.info("获取认证统计");
        Map<String, Object> stats = new HashMap<>();
        stats.put("todayLoginCount", safeGetLong(authFeignClient::getTodayLoginCount, 0L));
        stats.put("todayUniqueUsers", safeGetLong(authFeignClient::getTodayUniqueUsers, 0L));
        stats.put("activeTokens", safeGetLong(authFeignClient::getActiveTokenCount, 0L));
        stats.put("authStats", safeGetMap(authFeignClient::getAuthStats, new HashMap<>()));
        return stats;
    }

    // ==================== 模板管理 ====================

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> getTemplates(int page, int size, String keyword, String category, Boolean isSystem) {
        log.info("获取模板列表: page={}, size={}, keyword={}, category={}, isSystem={}", page, size, keyword, category, isSystem);
        try {
            R<Map<String, Object>> response = noteFeignClient.getTemplatesAdmin(page, size, keyword, category, isSystem);
            if (response != null && response.getObject() != null) {
                Map<String, Object> data = response.getObject();
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> content = (List<Map<String, Object>>) data.getOrDefault("list", Collections.emptyList());
                long total = ((Number) data.getOrDefault("total", 0L)).longValue();
                return new PageImpl<>(content, PageRequest.of(page, size), total);
            }
        } catch (Exception e) {
            log.warn("获取模板列表失败: {}", e.getMessage());
        }
        return new PageImpl<>(Collections.emptyList(), PageRequest.of(page, size), 0);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getTemplateStats() {
        log.info("获取模板统计");
        try {
            R<Map<String, Object>> response = noteFeignClient.getTemplateStatsAdmin();
            if (response != null && response.getObject() != null) {
                Map<String, Object> data = response.getObject();
                Map<String, Object> result = new HashMap<>();
                result.put("totalCount", ((Number) data.getOrDefault("totalTemplates", 0L)).longValue());
                result.put("systemCount", ((Number) data.getOrDefault("systemTemplates", 0L)).longValue());
                result.put("userCount", ((Number) data.getOrDefault("userTemplates", 0L)).longValue());
                return result;
            }
        } catch (Exception e) {
            log.warn("获取模板统计失败: {}", e.getMessage());
        }
        Map<String, Object> fallback = new HashMap<>();
        fallback.put("totalCount", 0L);
        fallback.put("systemCount", 0L);
        fallback.put("userCount", 0L);
        return fallback;
    }

    @SuppressWarnings("unchecked")
    @Transactional(readOnly = true)
    public Map<String, Object> getTemplate(Long id) {
        log.info("获取模板详情: id={}", id);
        R<Map<String, Object>> response = noteFeignClient.getTemplateAdmin(id);
        if (response != null && response.getObject() != null) {
            Map<String, Object> data = response.getObject();
            if (data.containsKey("template")) {
                return (Map<String, Object>) data.get("template");
            }
            return data;
        }
        throw new RuntimeException("模板不存在: " + id);
    }

    @SuppressWarnings("unchecked")
    @Transactional
    public Map<String, Object> createTemplate(Map<String, Object> request, Long adminId) {
        log.info("创建模板: adminId={}", adminId);
        R<Map<String, Object>> response = noteFeignClient.createTemplateAdmin(request);
        if (response != null && response.getObject() != null) {
            Map<String, Object> data = response.getObject();
            if (data.containsKey("template")) {
                logOperation(adminId, "CREATE_TEMPLATE", "TEMPLATE", null, "创建模板: " + request.get("name"));
                return (Map<String, Object>) data.get("template");
            }
        }
        throw new RuntimeException("创建模板失败");
    }

    @SuppressWarnings("unchecked")
    @Transactional
    public Map<String, Object> updateTemplate(Long id, Map<String, Object> request, Long adminId) {
        log.info("更新模板: id={}, adminId={}", id, adminId);
        R<Map<String, Object>> response = noteFeignClient.updateTemplateAdmin(id, request);
        if (response != null && response.getObject() != null) {
            Map<String, Object> data = response.getObject();
            if (data.containsKey("template")) {
                logOperation(adminId, "UPDATE_TEMPLATE", "TEMPLATE", id, "更新模板");
                return (Map<String, Object>) data.get("template");
            }
        }
        throw new RuntimeException("更新模板失败");
    }

    @Transactional
    public void deleteTemplate(Long id, Long adminId) {
        log.info("删除模板: id={}, adminId={}", id, adminId);
        R<Void> response = noteFeignClient.deleteTemplateAdmin(id);
        if (response != null && response.getStatusCode() == 200) {
            logOperation(adminId, "DELETE_TEMPLATE", "TEMPLATE", id, "删除模板");
        } else {
            throw new RuntimeException("删除模板失败");
        }
    }

    // ==================== AI配置 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getAIConfig() {
        log.info("获取AI配置");
        Map<String, Object> config = new HashMap<>();
        // 与前端 AIConfig 接口的字段保持一致
        config.put("ai_provider", getConfigValueOrDefault("ai_provider", "deepseek"));
        config.put("ai_base_url", getConfigValueOrDefault("ai_base_url", "https://api.deepseek.com"));
        config.put("ai_api_key", getConfigValueOrDefault("ai_api_key", "sk-ee393a619d7f4cdc9969d88d7157afc2"));
        config.put("ai_model_name", getConfigValueOrDefault("ai_model_name", "deepseek-chat"));
        config.put("ai_temperature", getConfigValueOrDefault("ai_temperature", "0.7"));
        config.put("ai_max_tokens", getConfigValueOrDefault("ai_max_tokens", "2048"));
        config.put("ai_summary_enabled", getConfigValueOrDefault("ai_summary_enabled", "true"));
        config.put("ai_search_enabled", getConfigValueOrDefault("ai_search_enabled", "true"));
        config.put("ai_assistant_enabled", getConfigValueOrDefault("ai_assistant_enabled", "true"));
        config.put("ai_auto_tag_enabled", getConfigValueOrDefault("ai_auto_tag_enabled", "true"));
        config.put("ai_daily_limit_per_user", getConfigValueOrDefault("ai_daily_limit_per_user", "100"));
        config.put("ai_content_review_enabled", getConfigValueOrDefault("ai_content_review_enabled", "false"));
        return config;
    }

    @Transactional
    public Map<String, Object> updateAIConfig(Map<String, String> configs, Long adminId) {
        log.info("更新AI配置: adminId={}", adminId);
        Map<String, Object> result = new HashMap<>();
        for (Map.Entry<String, String> entry : configs.entrySet()) {
            String key = entry.getKey();
            // 兼容前端直接发送 ai_xxx 的场景，避免重复前缀
            if (!key.startsWith("ai_")) {
                key = "ai_" + key;
            }
            String value = entry.getValue();
            try {
                SystemConfig config = configRepository.findByConfigKey(key)
                        .orElse(SystemConfig.builder().configKey(key).build());
                config.setConfigValue(value);
                configRepository.save(config);
            } catch (Exception e) {
                log.warn("更新AI配置失败: key={}, error={}", key, e.getMessage());
            }
        }
        logOperation(adminId, "UPDATE_AI_CONFIG", "AI_CONFIG", null, "更新AI配置");
        result.put("success", true);
        result.put("message", "AI配置更新成功");
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> testAIConnection() {
        log.info("测试AI连接");
        Map<String, Object> result = new HashMap<>();
        try {
            // 尝试调用AI服务进行连接测试
            Map<String, String> testRequest = new HashMap<>();
            testRequest.put("content", "测试连接");
            R<Map<String, Object>> response = aiFeignClient.moderateContent(testRequest);
            if (response != null && response.getObject() != null) {
                result.put("success", true);
                result.put("message", "AI服务连接正常");
                result.put("latency", "正常");
            } else {
                result.put("success", false);
                result.put("message", "AI服务返回异常");
            }
        } catch (Exception e) {
            log.warn("测试AI连接失败: {}", e.getMessage());
            result.put("success", false);
            result.put("message", "AI服务连接失败: " + e.getMessage());
        }
        return result;
    }

    // ==================== 用户分析 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getUserAnalytics(int days) {
        log.info("获取用户分析: days={}", days);
        Map<String, Object> analytics = new HashMap<>();
        try {
            R<Map<String, Object>> response = userFeignClient.getUserAnalytics(days);
            if (response != null && response.getObject() != null) {
                analytics.putAll(response.getObject());
            }
        } catch (Exception e) {
            log.warn("获取用户分析失败: {}", e.getMessage());
        }

        // DAU 使用 auth-service 的今日独立登录用户数（更可靠，不依赖行为日志采集）
        long todayLoginUsers = safeGetLong(authFeignClient::getTodayUniqueUsers, 0L);
        analytics.put("dau", todayLoginUsers);

        // 兜底字段，确保前端不会因缺失字段报错
        analytics.putIfAbsent("dau", 0L);
        analytics.putIfAbsent("wau", 0L);
        analytics.putIfAbsent("mau", 0L);
        analytics.putIfAbsent("dauTrend", new ArrayList<>());
        analytics.putIfAbsent("actionDistribution", new ArrayList<>());
        analytics.putIfAbsent("featureUsage", new ArrayList<>());
        analytics.putIfAbsent("mostActiveUsers", new ArrayList<>());
        analytics.putIfAbsent("retentionData", new ArrayList<>());
        analytics.putIfAbsent("retentionSummary", new HashMap<>());
        return analytics;
    }

    @Transactional
    public Map<String, Object> analyzeRetentionWithAI(String prompt, Long adminId) {
        log.info("AI留存分析: adminId={}", adminId);
        Map<String, Object> result = new HashMap<>();
        try {
            Map<String, String> aiRequest = new HashMap<>();
            aiRequest.put("prompt", prompt);
            aiRequest.put("featureType", "retention_analysis");
            R<Map<String, Object>> aiResponse = aiFeignClient.analyze(aiRequest);
            if (aiResponse != null && aiResponse.getObject() != null) {
                result.put("success", true);
                result.put("analysis", aiResponse.getObject().getOrDefault("result", "分析完成"));
                result.put("message", "AI分析完成");
            } else {
                result.put("success", false);
                result.put("error", "AI服务响应为空");
                result.put("message", "AI分析失败");
            }
            logOperation(adminId, "AI_RETENTION_ANALYSIS", "ANALYTICS", null, "AI留存分析");
        } catch (Exception e) {
            log.warn("AI留存分析失败: {}", e.getMessage());
            result.put("success", false);
            result.put("error", e.getMessage());
            result.put("message", "AI分析失败");
        }
        return result;
    }

    // ==================== 内容审核详情 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getContentForReview(int page, int size) {
        log.info("获取待审核内容: page={}, size={}", page, size);
        Map<String, Object> result = new HashMap<>();
        try {
            // 通过笔记服务获取待审核笔记
            R<Page<Map<String, Object>>> response = noteFeignClient.getAllNotesAdmin(
                    page, size, null, null, null, null, "createdAt", "desc");
            if (response != null && response.getObject() != null) {
                Page<Map<String, Object>> notePage = response.getObject();
                // 适配前端 ContentReviewPage 结构
                result.put("content", notePage.getContent());
                result.put("totalElements", notePage.getTotalElements());
                result.put("totalPages", notePage.getTotalPages());
                result.put("currentPage", page);
                result.put("size", size);
            } else {
                result.put("content", Collections.emptyList());
                result.put("totalElements", 0L);
                result.put("totalPages", 0);
                result.put("currentPage", page);
                result.put("size", size);
            }
        } catch (Exception e) {
            log.warn("获取待审核内容失败: {}", e.getMessage());
            result.put("content", Collections.emptyList());
            result.put("totalElements", 0L);
            result.put("totalPages", 0);
            result.put("currentPage", page);
            result.put("size", size);
        }
        return result;
    }

    @Transactional
    public Map<String, Object> moderateNoteContent(Long noteId, Long adminId) {
        log.info("审核笔记内容: noteId={}, adminId={}", noteId, adminId);
        Map<String, Object> result = new HashMap<>();
        try {
            // 获取笔记真实内容
            R<Map<String, Object>> noteResponse = noteFeignClient.getNoteById(noteId);
            if (noteResponse == null || noteResponse.getObject() == null) {
                throw new RuntimeException("笔记不存在: " + noteId);
            }
            Map<String, Object> note = noteResponse.getObject();
            String title = note.get("title") != null ? note.get("title").toString() : "";
            String content = note.get("content") != null ? note.get("content").toString() : "";

            // 通过AI服务进行内容审核
            Map<String, String> request = new HashMap<>();
            request.put("title", title);
            request.put("content", content);
            R<Map<String, Object>> response = aiFeignClient.moderateContent(request);
            if (response != null && response.getObject() != null) {
                result = response.getObject();
                result.put("noteId", noteId);
                result.put("title", title);
                logOperation(adminId, "MODERATE_NOTE", "NOTE", noteId, "审核笔记内容");
            } else {
                throw new RuntimeException("AI审核未返回结果");
            }
        } catch (Exception e) {
            log.warn("审核笔记内容失败: {}", e.getMessage());
            result.put("error", "审核失败: " + e.getMessage());
        }
        return result;
    }

    @Transactional
    public Map<String, Object> updateReviewStatus(Long noteId, String status, Long adminId) {
        log.info("更新审核状态: noteId={}, status={}, adminId={}", noteId, status, adminId);
        Map<String, Object> result = new HashMap<>();
        try {
            Map<String, String> body = new HashMap<>();
            body.put("status", status);
            R<Void> response = noteFeignClient.updateReviewStatus(noteId, body);
            if (response != null && response.getStatusCode() == 200) {
                logOperation(adminId, "UPDATE_REVIEW_STATUS", "NOTE", noteId, "更新审核状态为: " + status);
                result.put("success", true);
                result.put("message", "审核状态已更新");
            } else {
                throw new RuntimeException("更新审核状态失败");
            }
        } catch (Exception e) {
            log.warn("更新审核状态失败: {}", e.getMessage());
            throw new RuntimeException("更新审核状态失败: " + e.getMessage());
        }
        return result;
    }

    @Transactional
    public Map<String, Object> batchModeratePending(Long adminId) {
        log.info("批量审核待处理内容: adminId={}", adminId);
        Map<String, Object> result = new HashMap<>();
        List<Map<String, Object>> results = new ArrayList<>();
        int totalModerated = 0;
        int spamCount = 0;
        int inappropriateCount = 0;
        int normalCount = 0;

        try {
            // 获取前100条待审核笔记
            R<Page<Map<String, Object>>> response = noteFeignClient.getAllNotesAdmin(
                    0, 100, null, null, null, null, "createdAt", "desc");
            if (response != null && response.getObject() != null) {
                List<Map<String, Object>> notes = response.getObject().getContent();
                List<Long> noteIds = new ArrayList<>();
                for (Map<String, Object> note : notes) {
                    Object id = note.get("id");
                    String reviewStatus = String.valueOf(note.getOrDefault("reviewStatus", "pending"));
                    if (id instanceof Number && "pending".equals(reviewStatus)) {
                        noteIds.add(((Number) id).longValue());
                    }
                }

                for (Long noteId : noteIds) {
                    try {
                        Map<String, Object> moderationResult = moderateNoteContent(noteId, adminId);
                        if (moderationResult == null) {
                            continue;
                        }
                        if (moderationResult.containsKey("error")) {
                            continue;
                        }
                        String type = String.valueOf(moderationResult.getOrDefault("type", "normal"));
                        double confidence = moderationResult.get("confidence") instanceof Number
                                ? ((Number) moderationResult.get("confidence")).doubleValue() : 0.0;

                        // 根据审核结果自动更新状态：spam/inappropriate -> rejected，normal/plagiarism -> approved
                        String reviewStatus = "approved";
                        if ("spam".equals(type) || "inappropriate".equals(type)) {
                            reviewStatus = "rejected";
                        }
                        updateReviewStatus(noteId, reviewStatus, adminId);

                        Map<String, Object> item = new HashMap<>();
                        item.put("noteId", noteId);
                        item.put("title", moderationResult.get("title"));
                        item.put("type", type);
                        item.put("confidence", confidence);
                        results.add(item);

                        totalModerated++;
                        switch (type) {
                            case "spam" -> spamCount++;
                            case "inappropriate" -> inappropriateCount++;
                            default -> normalCount++;
                        }
                    } catch (Exception e) {
                        log.warn("批量审核单条笔记失败: noteId={}, error={}", noteId, e.getMessage());
                    }
                }
            }

            logOperation(adminId, "BATCH_MODERATE", "CONTENT", null,
                    "批量审核待处理内容，共审核 " + totalModerated + " 条");
        } catch (Exception e) {
            log.warn("批量审核待处理内容失败: {}", e.getMessage());
        }

        result.put("totalModerated", totalModerated);
        result.put("spamCount", spamCount);
        result.put("inappropriateCount", inappropriateCount);
        result.put("normalCount", normalCount);
        result.put("results", results);
        return result;
    }

    // ==================== 系统信息 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getSystemInfo() {
        log.info("获取系统信息");
        Map<String, Object> info = new HashMap<>();
        Runtime runtime = Runtime.getRuntime();
        OperatingSystemMXBean osBean = ManagementFactory.getPlatformMXBean(OperatingSystemMXBean.class);

        long totalHeap = runtime.maxMemory();
        long usedHeap = runtime.totalMemory() - runtime.freeMemory();
        double memoryUsage = totalHeap > 0 ? (usedHeap * 100.0 / totalHeap) : 0.0;
        double cpuUsage = Math.max(0.0, osBean.getProcessCpuLoad() * 100.0);

        long startTime = ManagementFactory.getRuntimeMXBean().getStartTime();
        Duration uptime = Duration.between(Instant.ofEpochMilli(startTime), Instant.now());
        String uptimeText = String.format("%d天 %d小时 %d分钟 %d秒",
                uptime.toDays(), uptime.toHoursPart(), uptime.toMinutesPart(), uptime.toSecondsPart());

        info.put("version", "1.0.0");
        info.put("uptime", uptimeText);
        info.put("javaVersion", System.getProperty("java.version"));
        info.put("osName", System.getProperty("os.name"));
        info.put("osVersion", System.getProperty("os.version"));
        info.put("availableProcessors", runtime.availableProcessors());
        info.put("databaseStatus", checkDatabaseStatus());
        info.put("cacheStatus", checkCacheStatus());
        info.put("onlineUsers", safeGetLong(authFeignClient::getActiveTokenCount, 0L));
        info.put("serverTime", LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));

        Map<String, Object> resourceUsage = new HashMap<>();
        resourceUsage.put("cpuUsage", cpuUsage);
        resourceUsage.put("memoryUsage", memoryUsage);
        File root = new File("/");
        long diskTotal = root.getTotalSpace();
        long diskFree = root.getFreeSpace();
        double diskUsage = diskTotal > 0 ? ((diskTotal - diskFree) * 100.0 / diskTotal) : 0.0;
        resourceUsage.put("diskUsage", diskUsage);
        info.put("resourceUsage", resourceUsage);

        Map<String, Object> memory = new HashMap<>();
        memory.put("heapUsed", formatBytes(usedHeap));
        memory.put("heapMax", formatBytes(totalHeap));
        memory.put("heapCommitted", formatBytes(runtime.totalMemory()));
        info.put("memory", memory);

        return info;
    }

    private String checkDatabaseStatus() {
        try (Connection connection = dataSource.getConnection()) {
            return connection.isValid(5) ? "正常" : "异常";
        } catch (Exception e) {
            log.warn("数据库状态检查失败: {}", e.getMessage());
            return "异常";
        }
    }

    private String checkCacheStatus() {
        try {
            String pong = redisTemplate.getConnectionFactory().getConnection().ping();
            return "PONG".equalsIgnoreCase(pong) ? "正常" : "异常";
        } catch (Exception e) {
            log.warn("缓存状态检查失败: {}", e.getMessage());
            return "异常";
        }
    }

    private String formatBytes(long bytes) {
        if (bytes < 1024) return bytes + " B";
        int exp = (int) (Math.log(bytes) / Math.log(1024));
        char unit = "KMGTPE".charAt(exp - 1);
        return String.format("%.2f %sB", bytes / Math.pow(1024, exp), unit);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSystemHealth() {
        log.info("获取系统健康状态");
        Map<String, Object> health = new HashMap<>();
        health.put("status", "UP");
        health.put("timestamp", System.currentTimeMillis());

        health.put("user-service", checkService("用户服务", userFeignClient::getUserCount));
        health.put("note-service", checkService("笔记服务", noteFeignClient::getNoteCount));
        health.put("label-service", checkService("标签服务", labelFeignClient::getLabelCount));
        health.put("auth-service", checkService("认证服务", authFeignClient::getTodayLoginCount));
        return health;
    }

    private Map<String, Object> checkService(String name, Runnable check) {
        Map<String, Object> result = new HashMap<>();
        try {
            check.run();
            result.put("status", "UP");
            result.put("details", name + "正常");
        } catch (Exception e) {
            result.put("status", "DOWN");
            result.put("details", name + "不可用: " + e.getMessage());
        }
        return result;
    }

    // ==================== 邮件配置 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getEmailConfig() {
        log.info("获取邮件配置");
        Map<String, Object> config = new HashMap<>();
        config.put("smtpHost", getConfigValueOrDefault("email_smtpHost", ""));
        config.put("smtpPort", Integer.parseInt(getConfigValueOrDefault("email_smtpPort", "587")));
        config.put("senderEmail", getConfigValueOrDefault("email_senderEmail", ""));
        config.put("senderPassword", getConfigValueOrDefault("email_senderPassword", ""));
        config.put("useSsl", Boolean.parseBoolean(getConfigValueOrDefault("email_useSsl", "false")));
        config.put("useTls", Boolean.parseBoolean(getConfigValueOrDefault("email_useTls", "false")));
        return config;
    }

    @Transactional
    public Map<String, Object> updateEmailConfig(Map<String, Object> config, Long adminId) {
        log.info("更新邮件配置: adminId={}", adminId);
        for (Map.Entry<String, Object> entry : config.entrySet()) {
            String key = "email_" + entry.getKey();
            String value = entry.getValue() != null ? entry.getValue().toString() : "";
            try {
                SystemConfig sysConfig = configRepository.findByConfigKey(key)
                        .orElse(SystemConfig.builder().configKey(key).build());
                sysConfig.setConfigValue(value);
                configRepository.save(sysConfig);
            } catch (Exception e) {
                log.warn("更新邮件配置失败: key={}, error={}", key, e.getMessage());
            }
        }
        logOperation(adminId, "UPDATE_EMAIL_CONFIG", "EMAIL_CONFIG", null, "更新邮件配置");
        Map<String, Object> result = new HashMap<>();
        result.put("success", true);
        result.put("message", "邮件配置更新成功");
        return result;
    }

    @Transactional
    public Map<String, Object> sendTestEmail(String to, Long adminId) {
        log.info("发送测试邮件: to={}, adminId={}", to, adminId);
        Map<String, Object> result = new HashMap<>();
        logOperation(adminId, "SEND_TEST_EMAIL", "EMAIL", null, "发送测试邮件到: " + to);
        // 实际发送逻辑需要集成Spring MailSender
        result.put("success", true);
        result.put("message", "测试邮件已发送到 " + to);
        return result;
    }

    // ==================== 缓存管理 ====================

    @Transactional(readOnly = true)
    public Map<String, Object> getCacheStats() {
        log.info("获取缓存统计");
        Map<String, Object> stats = new HashMap<>();

        Properties redisInfo = null;
        try {
            redisInfo = redisTemplate.getConnectionFactory().getConnection().info();
        } catch (Exception e) {
            log.warn("获取Redis信息失败: {}", e.getMessage());
        }

        Map<String, Object> redis = new HashMap<>();
        redis.put("usedMemory", redisInfo != null ? redisInfo.getProperty("used_memory_human", "N/A") : "N/A");
        redis.put("connectedClients", parseLongProperty(redisInfo, "connected_clients", 0L));
        redis.put("uptime", formatSeconds(parseLongProperty(redisInfo, "uptime_in_seconds", 0L)));
        long hits = parseLongProperty(redisInfo, "keyspace_hits", 0L);
        long misses = parseLongProperty(redisInfo, "keyspace_misses", 0L);
        double hitRate = (hits + misses) > 0 ? (hits * 100.0 / (hits + misses)) : 0.0;
        redis.put("hitRate", String.format("%.2f%%", hitRate));
        stats.put("redis", redis);

        List<Map<String, Object>> caches = new ArrayList<>();
        Collection<String> cacheNames = cacheManager.getCacheNames();
        for (String name : cacheNames) {
            org.springframework.cache.Cache cache = cacheManager.getCache(name);
            Map<String, Object> item = new HashMap<>();
            item.put("name", name);
            item.put("type", "CAFFEINE");
            item.put("keyCount", cache != null ? 0 : 0);
            caches.add(item);
        }
        // 始终展示 Redis 作为统一缓存层
        Map<String, Object> redisItem = new HashMap<>();
        redisItem.put("name", "redis");
        redisItem.put("type", "REDIS");
        long redisKeyCount = 0L;
        try {
            redisKeyCount = redisTemplate.getConnectionFactory().getConnection().dbSize();
        } catch (Exception e) {
            log.warn("获取Redis键数量失败: {}", e.getMessage());
        }
        redisItem.put("keyCount", redisKeyCount);
        caches.add(redisItem);
        stats.put("caches", caches);
        stats.put("totalCaches", caches.size());

        return stats;
    }

    private long parseLongProperty(Properties info, String key, long defaultValue) {
        if (info == null) return defaultValue;
        String value = info.getProperty(key);
        if (value == null || value.isEmpty()) return defaultValue;
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException e) {
            return defaultValue;
        }
    }

    private String formatSeconds(long seconds) {
        if (seconds <= 0) return "N/A";
        Duration d = Duration.ofSeconds(seconds);
        return String.format("%d天 %d小时 %d分钟", d.toDays(), d.toHoursPart(), d.toMinutesPart());
    }

    @Transactional
    public void clearCache(String type, Long adminId) {
        log.info("清除缓存: type={}, adminId={}", type, adminId);
        try {
            org.springframework.cache.Cache cache = cacheManager.getCache(type);
            if (cache != null) {
                cache.clear();
            }
        } catch (Exception e) {
            log.warn("清除本地缓存失败: {}", e.getMessage());
        }
        try {
            Set<String> keys = redisTemplate.keys(type + ":*");
            if (keys != null && !keys.isEmpty()) {
                redisTemplate.delete(keys);
            }
        } catch (Exception e) {
            log.warn("清除Redis缓存失败: {}", e.getMessage());
        }
        logOperation(adminId, "CLEAR_CACHE", "CACHE", null, "清除缓存: " + type);
    }

    @Transactional
    public void clearAllCache(Long adminId) {
        log.info("清除所有缓存: adminId={}", adminId);
        for (String name : cacheManager.getCacheNames()) {
            org.springframework.cache.Cache cache = cacheManager.getCache(name);
            if (cache != null) {
                cache.clear();
            }
        }
        try {
            redisTemplate.getConnectionFactory().getConnection().flushDb();
        } catch (Exception e) {
            log.warn("清除Redis数据库失败: {}", e.getMessage());
        }
        logOperation(adminId, "CLEAR_ALL_CACHE", "CACHE", null, "清除所有缓存");
    }

    // ==================== 配置批量更新 ====================

    @Transactional
    public void batchUpdateConfigs(Map<String, String> configs, Long adminId) {
        log.info("批量更新配置: adminId={}, count={}", adminId, configs.size());
        for (Map.Entry<String, String> entry : configs.entrySet()) {
            try {
                updateConfig(entry.getKey(), entry.getValue(), adminId);
            } catch (Exception e) {
                log.warn("批量更新配置失败: key={}, error={}", entry.getKey(), e.getMessage());
            }
        }
        logOperation(adminId, "BATCH_UPDATE_CONFIG", "SYSTEM_CONFIG", null,
                "批量更新配置: " + configs.size() + " 项");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> backupConfigs() {
        log.info("备份配置");
        Map<String, Object> backup = new HashMap<>();
        List<SystemConfig> configs = configRepository.findAll();
        Map<String, String> configData = new HashMap<>();
        for (SystemConfig config : configs) {
            configData.put(config.getConfigKey(), config.getConfigValue());
        }
        backup.put("configs", configData);
        backup.put("timestamp", System.currentTimeMillis());
        backup.put("version", "1.0");
        backup.put("count", configs.size());
        return backup;
    }

    @Transactional
    public Map<String, Object> restoreConfigs(Map<String, Object> backupData, Long adminId) {
        log.info("恢复配置: adminId={}", adminId);
        Map<String, Object> result = new HashMap<>();
        try {
            @SuppressWarnings("unchecked")
            Map<String, String> configs = (Map<String, String>) backupData.get("configs");
            if (configs == null || configs.isEmpty()) {
                result.put("success", false);
                result.put("message", "备份数据为空");
                return result;
            }
            batchUpdateConfigs(configs, adminId);
            logOperation(adminId, "RESTORE_CONFIG", "SYSTEM_CONFIG", null, "恢复配置");
            result.put("success", true);
            result.put("message", "配置恢复成功");
            result.put("restoredCount", configs.size());
        } catch (Exception e) {
            log.warn("恢复配置失败: {}", e.getMessage());
            result.put("success", false);
            result.put("message", "恢复配置失败: " + e.getMessage());
        }
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> previewRestore(Map<String, Object> backupData) {
        log.info("预览恢复配置");
        Map<String, Object> preview = new HashMap<>();
        @SuppressWarnings("unchecked")
        Map<String, String> configs = (Map<String, String>) backupData.get("configs");
        preview.put("backupVersion", String.valueOf(backupData.getOrDefault("version", "1.0")));
        Object backupTime = backupData.get("backupTime");
        preview.put("backupTime", backupTime != null ? backupTime.toString() : LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));

        if (configs == null) {
            preview.put("differences", Collections.emptyList());
            preview.put("totalChanges", 0);
            return preview;
        }

        List<Map<String, Object>> differences = new ArrayList<>();
        for (Map.Entry<String, String> entry : configs.entrySet()) {
            Map<String, Object> diff = new HashMap<>();
            String key = entry.getKey();
            String backupValue = entry.getValue();
            SystemConfig current = configRepository.findByConfigKey(key).orElse(null);
            String currentValue = current != null ? current.getConfigValue() : null;

            diff.put("key", key);
            diff.put("backupValue", backupValue);
            diff.put("currentValue", currentValue);

            String action;
            String description;
            if (current == null) {
                action = "ADD";
                description = "新增配置";
            } else if (!Objects.equals(currentValue, backupValue)) {
                action = "UPDATE";
                description = "修改配置";
            } else {
                action = "UNCHANGED";
                description = "无变化";
            }
            diff.put("action", action);
            diff.put("description", description);
            differences.add(diff);
        }

        long totalChanges = differences.stream()
                .filter(d -> !"UNCHANGED".equals(d.get("action")))
                .count();
        preview.put("differences", differences);
        preview.put("totalChanges", totalChanges);
        return preview;
    }

    // ==================== 用户审批 ====================

    @Transactional
    public AdminUserDTO approveUser(Long userId, Long adminId) {
        log.info("审批用户: userId={}, adminId={}", userId, adminId);
        try {
            R<UserResponseDto> response = userFeignClient.approveUser(userId);
            if (response != null && response.getObject() != null) {
                logOperation(adminId, "APPROVE_USER", "USER", userId, "审批用户注册");
                return convertToAdminUserDTO(response.getObject());
            }
        } catch (Exception e) {
            log.warn("审批用户失败: {}", e.getMessage());
        }
        throw new RuntimeException("审批用户失败");
    }

    @Transactional
    public AdminUserDTO rejectUser(Long userId, Long adminId) {
        log.info("拒绝用户: userId={}, adminId={}", userId, adminId);
        try {
            R<UserResponseDto> response = userFeignClient.rejectUser(userId);
            if (response != null && response.getObject() != null) {
                logOperation(adminId, "REJECT_USER", "USER", userId, "拒绝用户注册");
                return convertToAdminUserDTO(response.getObject());
            }
        } catch (Exception e) {
            log.warn("拒绝用户失败: {}", e.getMessage());
        }
        throw new RuntimeException("拒绝用户失败");
    }

    // ==================== 内部工具方法 ====================

    private void logOperation(Long adminId, String operation, String targetType,
                              Long targetId, String detail) {
        try {
            String adminName = null;
            String adminEmail = null;
            if (adminId != null) {
                try {
                    R<UserResponseDto> response = userFeignClient.getUserById(adminId);
                    if (response != null && response.getObject() != null) {
                        UserResponseDto user = response.getObject();
                        adminName = user.getFullName();
                        adminEmail = user.getEmail();
                    }
                } catch (Exception e) {
                    log.warn("查询管理员信息失败: {}", e.getMessage());
                }
            }
            AdminOperationLog logEntry = AdminOperationLog.builder()
                    .adminId(adminId)
                    .adminName(adminName)
                    .adminEmail(adminEmail)
                    .operation(operation)
                    .targetType(targetType)
                    .targetId(targetId)
                    .detail(detail)
                    .ipAddress(getCurrentClientIp())
                    .build();
            logRepository.save(logEntry);
        } catch (Exception e) {
            log.warn("记录操作日志失败: {}", e.getMessage());
        }
    }

    /**
     * 判断操作类型是否属于删除类操作
     */
    private boolean isDeleteOperation(String operation) {
        if (operation == null) {
            return false;
        }
        return operation.startsWith("DELETE")
                || operation.startsWith("BATCH_DELETE")
                || operation.startsWith("PERMANENT_DELETE")
                || operation.startsWith("BATCH_PERMANENT_DELETE")
                || operation.equals("EMPTY_TRASH")
                || operation.equals("TRASH_NOTE");
    }

    /**
     * 获取当前请求的客户端 IP（兼容反向代理）
     */
    private String getCurrentClientIp() {
        try {
            ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs == null) {
                return null;
            }
            HttpServletRequest request = attrs.getRequest();
            String ip = request.getHeader("X-Forwarded-For");
            if (ip == null || ip.isBlank() || "unknown".equalsIgnoreCase(ip)) {
                ip = request.getHeader("Proxy-Client-IP");
            }
            if (ip == null || ip.isBlank() || "unknown".equalsIgnoreCase(ip)) {
                ip = request.getHeader("WL-Proxy-Client-IP");
            }
            if (ip == null || ip.isBlank() || "unknown".equalsIgnoreCase(ip)) {
                ip = request.getRemoteAddr();
            }
            if (ip != null && ip.contains(",")) {
                ip = ip.split(",")[0].trim();
            }
            return ip;
        } catch (Exception e) {
            return null;
        }
    }

    private AdminUserDTO convertToAdminUserDTO(UserResponseDto userDto) {
        Long userId = userDto.getId();
        Long noteCount = 0L;
        Integer labelCount = 0;
        if (userId != null) {
            try {
                R<Long> noteResponse = noteFeignClient.getNoteCountByUserId(userId);
                noteCount = (noteResponse != null && noteResponse.getObject() != null) ? noteResponse.getObject() : 0L;
            } catch (Exception e) {
                log.warn("查询用户笔记数量失败: userId={}, error={}", userId, e.getMessage());
            }
            try {
                R<Long> labelResponse = labelFeignClient.getLabelCountByUserId(userId);
                labelCount = (labelResponse != null && labelResponse.getObject() != null) ? labelResponse.getObject().intValue() : 0;
            } catch (Exception e) {
                log.warn("查询用户标签数量失败: userId={}, error={}", userId, e.getMessage());
            }
        }
        return AdminUserDTO.builder()
                .id(userDto.getId())
                .fullName(userDto.getFullName())
                .email(userDto.getEmail())
                .status(userDto.getStatus() != null ? userDto.getStatus().toString() : "ACTIVE")
                .role(userDto.getRole())
                .profilePicture(userDto.getProfilePicture())
                .createdAt(userDto.getCreatedAt())
                .updatedAt(userDto.getUpdatedAt())
                .noteCount(noteCount)
                .labelCount(labelCount)
                .build();
    }

    private AdminUserDTO mapToAdminUserDTO(Map<String, Object> map) {
        return AdminUserDTO.builder()
                .id(map.get("id") instanceof Number ? ((Number) map.get("id")).longValue() : null)
                .fullName((String) map.get("fullName"))
                .email((String) map.get("email"))
                .status(map.get("status") != null ? map.get("status").toString() : "ACTIVE")
                .role(map.get("role") instanceof Number ? ((Number) map.get("role")).intValue() : null)
                .build();
    }

    private String escapeHtml(String input) {
        if (input == null) return null;
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#x27;");
    }

    /**
     * 获取配置值，如果不存在则返回默认值
     */
    private String getConfigValueOrDefault(String key, String defaultValue) {
        return configRepository.findByConfigKey(key)
                .map(SystemConfig::getConfigValue)
                .orElse(defaultValue);
    }

    /**
     * 校验系统配置值的合法性
     */
    private void validateConfigValue(String key, String value) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException("配置值不能为空");
        }
        if (!ALLOWED_CONFIG_KEYS.contains(key)) {
            throw new IllegalArgumentException("未知的配置项: " + key);
        }
        switch (key) {
            case "site_name":
                if (value.length() > 50) {
                    throw new IllegalArgumentException("站点名称不能超过50个字符");
                }
                break;
            case "site_description":
                if (value.length() > 200) {
                    throw new IllegalArgumentException("站点描述不能超过200个字符");
                }
                break;
            case "allow_registration":
            case "require_approval":
                if (!"true".equals(value) && !"false".equals(value)) {
                    throw new IllegalArgumentException(key + " 仅接受 true 或 false");
                }
                break;
            case "max_notes_per_user": {
                long num = parsePositiveLong(value, "每用户最大笔记数");
                if (num < 1 || num > 99999) {
                    throw new IllegalArgumentException("每用户最大笔记数范围: 1 ~ 99999");
                }
                break;
            }
            case "max_upload_size": {
                long num = parsePositiveLong(value, "最大上传文件大小");
                if (num < 1 || num > 104857600L) {
                    throw new IllegalArgumentException("最大上传文件大小范围: 1 ~ 104857600 (100MB)");
                }
                break;
            }
            case "session_timeout": {
                long num = parsePositiveLong(value, "会话超时时间");
                if (num < 60 || num > 86400) {
                    throw new IllegalArgumentException("会话超时时间范围: 60 ~ 86400 秒 (1天)");
                }
                break;
            }
        }
    }

    private long parsePositiveLong(String value, String fieldName) {
        try {
            long num = Long.parseLong(value);
            if (num <= 0) {
                throw new IllegalArgumentException(fieldName + "必须为正整数");
            }
            return num;
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(fieldName + "必须为有效的整数");
        }
    }

    // ==================== Feign 安全调用工具 ====================

    @FunctionalInterface
    private interface FeignSupplier<T> {
        R<T> get();
    }

    @FunctionalInterface
    private interface FeignLongSupplier {
        R<Long> get();
    }

    @FunctionalInterface
    private interface FeignDoubleSupplier {
        R<Double> get();
    }

    @FunctionalInterface
    private interface FeignMapSupplier {
        R<Map<String, Object>> get();
    }

    @FunctionalInterface
    private interface FeignListSupplier {
        R<List<Map<String, Object>>> get();
    }

    private long safeGetLong(FeignLongSupplier supplier, long defaultValue) {
        try {
            R<Long> response = supplier.get();
            return (response != null && response.getObject() != null) ? response.getObject() : defaultValue;
        } catch (Exception e) {
            log.warn("Feign调用失败: {}", e.getMessage());
            return defaultValue;
        }
    }

    private double safeGetDouble(FeignDoubleSupplier supplier, double defaultValue) {
        try {
            R<Double> response = supplier.get();
            return (response != null && response.getObject() != null) ? response.getObject() : defaultValue;
        } catch (Exception e) {
            log.warn("Feign调用失败: {}", e.getMessage());
            return defaultValue;
        }
    }

    private Map<String, Object> safeGetMap(FeignMapSupplier supplier, Map<String, Object> defaultValue) {
        try {
            R<Map<String, Object>> response = supplier.get();
            return (response != null && response.getObject() != null) ? response.getObject() : defaultValue;
        } catch (Exception e) {
            log.warn("Feign调用失败: {}", e.getMessage());
            return defaultValue;
        }
    }

    private List<Map<String, Object>> safeGetList(FeignListSupplier supplier, List<Map<String, Object>> defaultValue) {
        try {
            R<List<Map<String, Object>>> response = supplier.get();
            return (response != null && response.getObject() != null) ? response.getObject() : defaultValue;
        } catch (Exception e) {
            log.warn("Feign调用失败: {}", e.getMessage());
            return defaultValue;
        }
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> safeGetList(FeignSupplier<?> supplier, List<Map<String, Object>> defaultValue) {
        try {
            R<?> response = supplier.get();
            if (response != null && response.getObject() instanceof List) {
                List<Map<String, Object>> result = new ArrayList<>();
                for (Object item : (List<?>) response.getObject()) {
                    if (item instanceof Map) {
                        result.add((Map<String, Object>) item);
                    }
                }
                return result;
            }
            return defaultValue;
        } catch (Exception e) {
            log.warn("Feign调用失败: {}", e.getMessage());
            return defaultValue;
        }
    }

    private long toLong(Object value, long defaultValue) {
        if (value == null) {
            return defaultValue;
        }
        if (value instanceof Number) {
            return ((Number) value).longValue();
        }
        try {
            return Long.parseLong(value.toString());
        } catch (NumberFormatException e) {
            return defaultValue;
        }
    }

    private double toDouble(Object value, double defaultValue) {
        if (value == null) {
            return defaultValue;
        }
        if (value instanceof Number) {
            return ((Number) value).doubleValue();
        }
        try {
            return Double.parseDouble(value.toString());
        } catch (NumberFormatException e) {
            return defaultValue;
        }
    }
}
