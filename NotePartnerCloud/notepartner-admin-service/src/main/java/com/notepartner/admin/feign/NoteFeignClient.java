package com.notepartner.admin.feign;

import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;

/**
 * 笔记服务 Feign 客户端
 * 调用 notepartner-note-service 的 API
 */
@FeignClient(name = "notepartner-note-service", contextId = "adminNoteClient", fallback = NoteFeignClientFallback.class)
public interface NoteFeignClient {

    /**
     * 获取用户的所有笔记
     */
    @GetMapping("/api/v1/note/all")
    R<?> getAllNotes(@RequestHeader("X-User-Id") Long userId,
                     @RequestParam(defaultValue = "0") int page,
                     @RequestParam(defaultValue = "20") int size);

    /**
     * 获取用户的所有回收站笔记
     */
    @GetMapping("/api/v1/note/get/trash")
    R<?> getAllTrashedNotes(@RequestHeader("X-User-Id") Long userId,
                           @RequestParam(defaultValue = "0") int page,
                           @RequestParam(defaultValue = "20") int size);

    /**
     * 获取用户的所有归档笔记
     */
    @GetMapping("/api/v1/note/get/archive")
    R<?> getAllArchivedNotes(@RequestHeader("X-User-Id") Long userId,
                            @RequestParam(defaultValue = "0") int page,
                            @RequestParam(defaultValue = "20") int size);

    /**
     * 获取笔记总数
     */
    @GetMapping("/api/v1/note/admin/count")
    R<Long> getNoteCount();

    /**
     * 获取指定用户的笔记总数
     */
    @GetMapping("/api/v1/note/admin/count")
    R<Long> getNoteCountByUserId(@RequestParam("userId") Long userId);

    /**
     * 获取指定标签关联的笔记数量
     */
    @GetMapping("/api/v1/note/admin/label/{labelId}/note-count")
    R<Long> getNoteCountByLabelId(@PathVariable("labelId") Long labelId);

    /**
     * 批量获取标签关联的笔记数量
     */
    @PostMapping("/api/v1/note/admin/label/note-counts")
    R<Map<Long, Long>> getNoteCountsByLabelIds(@RequestBody List<Long> labelIds);

    /**
     * 获取最近创建的笔记
     */
    @GetMapping("/api/v1/note/admin/recent")
    R<List<Map<String, Object>>> getRecentNotes(@RequestParam(defaultValue = "5") int limit);

    /**
     * 获取今日新增笔记数
     */
    @GetMapping("/api/v1/note/admin/count/today-new")
    R<Long> getTodayNewNotes();

    /**
     * 获取笔记统计数据
     */
    @GetMapping("/api/v1/note/admin/stats")
    R<Map<String, Object>> getNoteStats();

    /**
     * 获取每日新增笔记趋势
     */
    @GetMapping("/api/v1/note/admin/stats/daily-trend")
    R<List<Map<String, Object>>> getDailyNoteTrend(@RequestParam(defaultValue = "30") int days);

    /**
     * 获取用户行为统计
     */
    @GetMapping("/api/v1/note/admin/stats/user-behavior")
    R<Map<String, Object>> getUserBehaviorStats();

    /**
     * 获取模板总数
     */
    @GetMapping("/api/v1/note/admin/templates/count")
    R<Long> getTemplateCount();

    // ==================== 模板管理端点 ====================

    /**
     * 获取模板列表（分页）
     */
    @GetMapping("/api/v1/note/admin/templates/list")
    R<Map<String, Object>> getTemplatesAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean isSystem);

    /**
     * 获取模板统计
     */
    @GetMapping("/api/v1/note/admin/templates/admin/stats")
    R<Map<String, Object>> getTemplateStatsAdmin();

    /**
     * 获取模板详情
     */
    @GetMapping("/api/v1/note/admin/templates/admin/{id}")
    R<Map<String, Object>> getTemplateAdmin(@PathVariable("id") Long id);

    /**
     * 创建模板
     */
    @PostMapping("/api/v1/note/admin/templates/admin/create")
    R<Map<String, Object>> createTemplateAdmin(@RequestBody Map<String, Object> request);

    /**
     * 更新模板
     */
    @PutMapping("/api/v1/note/admin/templates/admin/{id}")
    R<Map<String, Object>> updateTemplateAdmin(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> request);

    /**
     * 删除模板
     */
    @DeleteMapping("/api/v1/note/admin/templates/admin/{id}")
    R<Void> deleteTemplateAdmin(@PathVariable("id") Long id);

    // ==================== 笔记管理端点 ====================

    /**
     * 获取所有笔记列表（分页，支持搜索、标签、创建者、目录筛选）
     * 包括活跃、归档、回收站笔记
     */
    @GetMapping("/api/v1/note/admin/manage/list")
    R<Page<Map<String, Object>>> getAllNotesAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder);

    /**
     * 获取活跃笔记列表（排除回收站和归档）
     */
    @GetMapping("/api/v1/note/admin/manage/list/active")
    R<Page<Map<String, Object>>> getActiveNotesAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder);

    /**
     * 获取回收站笔记列表
     */
    @GetMapping("/api/v1/note/admin/manage/list/trashed")
    R<Page<Map<String, Object>>> getTrashedNotesAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder);

    /**
     * 获取归档笔记列表
     */
    @GetMapping("/api/v1/note/admin/manage/list/archived")
    R<Page<Map<String, Object>>> getArchivedNotesAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder);

    /**
     * 移入回收站
     */
    @PutMapping("/api/v1/note/admin/manage/{noteId}/trash")
    R<Void> trashNote(@PathVariable("noteId") Long noteId);

    /**
     * 恢复笔记
     */
    @PutMapping("/api/v1/note/admin/manage/{noteId}/restore")
    R<Void> restoreNote(@PathVariable("noteId") Long noteId);

    /**
     * 归档笔记
     */
    @PutMapping("/api/v1/note/admin/manage/{noteId}/archive")
    R<Void> archiveNote(@PathVariable("noteId") Long noteId);

    /**
     * 取消归档
     */
    @PutMapping("/api/v1/note/admin/manage/{noteId}/unarchive")
    R<Void> unarchiveNote(@PathVariable("noteId") Long noteId);

    /**
     * 永久删除笔记
     */
    @DeleteMapping("/api/v1/note/admin/manage/{noteId}")
    R<Void> deleteNote(@PathVariable("noteId") Long noteId);

    /**
     * 批量移入回收站
     */
    @PutMapping("/api/v1/note/admin/manage/batch/trash")
    R<Void> batchTrashNotes(@RequestBody Map<String, Object> body);

    /**
     * 批量恢复笔记
     */
    @PutMapping("/api/v1/note/admin/manage/batch/restore")
    R<Void> batchRestoreNotes(@RequestBody Map<String, Object> body);

    /**
     * 批量取消归档
     */
    @PutMapping("/api/v1/note/admin/manage/batch/unarchive")
    R<Void> batchUnarchiveNotes(@RequestBody Map<String, Object> body);

    /**
     * 批量永久删除笔记
     */
    @DeleteMapping("/api/v1/note/admin/manage/batch")
    R<Void> batchDeleteNotes(@RequestBody Map<String, Object> body);

    /**
     * 更新笔记审核状态
     */
    @PutMapping("/api/v1/note/admin/manage/{noteId}/review-status")
    R<Void> updateReviewStatus(@PathVariable("noteId") Long noteId, @RequestBody Map<String, String> body);

    /**
     * 批量更新笔记审核状态
     */
    @PutMapping("/api/v1/note/admin/manage/batch/review-status")
    R<Void> batchUpdateReviewStatus(@RequestBody Map<String, Object> body);

    /**
     * 清空回收站
     */
    @DeleteMapping("/api/v1/note/admin/manage/trash/empty")
    R<Void> emptyTrash();

    /**
     * 获取单个笔记详情
     */
    @GetMapping("/api/v1/note/admin/manage/{noteId}")
    R<Map<String, Object>> getNoteById(@PathVariable("noteId") Long noteId);
}
