package com.notepartner.admin.feign;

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
 * Note Feign 客户端降级处理
 * 当 note-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class NoteFeignClientFallback implements NoteFeignClient {

    @Override
    public R<?> getAllNotes(Long userId, int page, int size) {
        log.warn("调用 note-service 失败，触发降级，userId: {}", userId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<?> getAllTrashedNotes(Long userId, int page, int size) {
        log.warn("调用 note-service 失败，触发降级，userId: {}", userId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<?> getAllArchivedNotes(Long userId, int page, int size) {
        log.warn("调用 note-service 失败，触发降级，userId: {}", userId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Long> getNoteCount() {
        log.warn("调用 note-service 失败，触发降级，获取笔记总数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getNoteCountByUserId(Long userId) {
        log.warn("调用 note-service 失败，触发降级，获取用户笔记总数，userId: {}", userId);
        return R.ok(0L);
    }

    @Override
    public R<Long> getNoteCountByLabelId(Long labelId) {
        log.warn("调用 note-service 失败，触发降级，获取标签关联笔记数量，labelId: {}", labelId);
        return R.ok(0L);
    }

    @Override
    public R<Map<Long, Long>> getNoteCountsByLabelIds(List<Long> labelIds) {
        log.warn("调用 note-service 失败，触发降级，批量获取标签关联笔记数量，labelIds: {}", labelIds);
        Map<Long, Long> counts = new HashMap<>();
        if (labelIds != null) {
            labelIds.forEach(id -> counts.put(id, 0L));
        }
        return R.ok(counts);
    }

    @Override
    public R<List<Map<String, Object>>> getRecentNotes(int limit) {
        log.warn("调用 note-service 失败，触发降级，获取最近笔记");
        return R.ok(Collections.emptyList());
    }

    @Override
    public R<Long> getTodayNewNotes() {
        log.warn("调用 note-service 失败，触发降级，获取今日新增笔记数");
        return R.ok(0L);
    }

    @Override
    public R<Map<String, Object>> getNoteStats() {
        log.warn("调用 note-service 失败，触发降级，获取笔记统计数据");
        Map<String, Object> stats = new HashMap<>();
        stats.put("total", 0);
        stats.put("todayNew", 0);
        stats.put("active", 0);
        return R.ok(stats);
    }

    @Override
    public R<List<Map<String, Object>>> getDailyNoteTrend(int days) {
        log.warn("调用 note-service 失败，触发降级，获取每日新增笔记趋势");
        return R.ok(Collections.emptyList());
    }

    @Override
    public R<Map<String, Object>> getUserBehaviorStats() {
        log.warn("调用 note-service 失败，触发降级，获取用户行为统计");
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalNotes", 0);
        stats.put("totalCollaborations", 0);
        return R.ok(stats);
    }

    @Override
    public R<Long> getTemplateCount() {
        log.warn("调用 note-service 失败，触发降级，获取模板总数");
        return R.ok(0L);
    }

    // ==================== 模板管理端点降级 ====================

    @Override
    public R<Map<String, Object>> getTemplatesAdmin(int page, int size, String keyword,
                                                     String category, Boolean isSystem) {
        log.warn("调用 note-service 失败，触发降级，获取模板列表");
        Map<String, Object> result = new HashMap<>();
        result.put("list", Collections.emptyList());
        result.put("total", 0L);
        return R.ok(result);
    }

    @Override
    public R<Map<String, Object>> getTemplateStatsAdmin() {
        log.warn("调用 note-service 失败，触发降级，获取模板统计");
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalTemplates", 0L);
        stats.put("systemTemplates", 0L);
        stats.put("userTemplates", 0L);
        stats.put("enabledTemplates", 0L);
        return R.ok(stats);
    }

    @Override
    public R<Map<String, Object>> getTemplateAdmin(Long id) {
        log.warn("调用 note-service 失败，触发降级，获取模板详情，id: {}", id);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Map<String, Object>> createTemplateAdmin(Map<String, Object> request) {
        log.warn("调用 note-service 失败，触发降级，创建模板");
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Map<String, Object>> updateTemplateAdmin(Long id, Map<String, Object> request) {
        log.warn("调用 note-service 失败，触发降级，更新模板，id: {}", id);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> deleteTemplateAdmin(Long id) {
        log.warn("调用 note-service 失败，触发降级，删除模板，id: {}", id);
        return R.fail("笔记服务暂时不可用");
    }

    // ==================== 笔记管理端点降级 ====================

    @Override
    public R<Page<Map<String, Object>>> getAllNotesAdmin(int page, int size, String keyword,
                                                        Long labelId, Long createdBy, Long folderId,
                                                        String sortBy, String sortOrder) {
        log.warn("调用 note-service 失败，触发降级，获取所有笔记列表");
        return R.ok(new PageImpl<>(Collections.emptyList()));
    }

    @Override
    public R<Page<Map<String, Object>>> getActiveNotesAdmin(int page, int size, String keyword,
                                                           Long labelId, Long createdBy, Long folderId,
                                                           String sortBy, String sortOrder) {
        log.warn("调用 note-service 失败，触发降级，获取活跃笔记列表");
        return R.ok(new PageImpl<>(Collections.emptyList()));
    }

    @Override
    public R<Page<Map<String, Object>>> getTrashedNotesAdmin(int page, int size, String keyword,
                                                            Long labelId, Long createdBy, Long folderId,
                                                            String sortBy, String sortOrder) {
        log.warn("调用 note-service 失败，触发降级，获取回收站笔记列表");
        return R.ok(new PageImpl<>(Collections.emptyList()));
    }

    @Override
    public R<Page<Map<String, Object>>> getArchivedNotesAdmin(int page, int size, String keyword,
                                                             Long labelId, Long createdBy, Long folderId,
                                                             String sortBy, String sortOrder) {
        log.warn("调用 note-service 失败，触发降级，获取归档笔记列表");
        return R.ok(new PageImpl<>(Collections.emptyList()));
    }

    @Override
    public R<Void> trashNote(Long noteId) {
        log.warn("调用 note-service 失败，触发降级，移入回收站，noteId: {}", noteId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> restoreNote(Long noteId) {
        log.warn("调用 note-service 失败，触发降级，恢复笔记，noteId: {}", noteId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> archiveNote(Long noteId) {
        log.warn("调用 note-service 失败，触发降级，归档笔记，noteId: {}", noteId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> unarchiveNote(Long noteId) {
        log.warn("调用 note-service 失败，触发降级，取消归档，noteId: {}", noteId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> deleteNote(Long noteId) {
        log.warn("调用 note-service 失败，触发降级，删除笔记，noteId: {}", noteId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> batchTrashNotes(Map<String, Object> body) {
        log.warn("调用 note-service 失败，触发降级，批量移入回收站");
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> batchRestoreNotes(Map<String, Object> body) {
        log.warn("调用 note-service 失败，触发降级，批量恢复笔记");
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> batchUnarchiveNotes(Map<String, Object> body) {
        log.warn("调用 note-service 失败，触发降级，批量取消归档");
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> batchDeleteNotes(Map<String, Object> body) {
        log.warn("调用 note-service 失败，触发降级，批量删除笔记");
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> updateReviewStatus(Long noteId, Map<String, String> body) {
        log.warn("调用 note-service 失败，触发降级，更新审核状态，noteId: {}", noteId);
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> batchUpdateReviewStatus(Map<String, Object> body) {
        log.warn("调用 note-service 失败，触发降级，批量更新审核状态");
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Void> emptyTrash() {
        log.warn("调用 note-service 失败，触发降级，清空回收站");
        return R.fail("笔记服务暂时不可用");
    }

    @Override
    public R<Map<String, Object>> getNoteById(Long noteId) {
        log.warn("调用 note-service 失败，触发降级，获取笔记详情，noteId: {}", noteId);
        return R.fail("笔记服务暂时不可用");
    }
}