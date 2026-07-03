package com.notepartner.note.controller;

import com.notepartner.common.result.R;
import com.notepartner.note.dto.NoteListDto;
import com.notepartner.note.service.NoteService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 笔记服务管理操作端点
 * 供 admin-service 通过 Feign 调用，提供笔记管理功能
 * 所有操作绕过创建者权限检查（管理员权限）
 */
@RestController
@RequestMapping("/api/v1/note/admin/manage")
@RequiredArgsConstructor
@Slf4j
public class AdminNoteManagementController {

    private final NoteService noteService;

    /**
     * 获取所有笔记列表（分页，支持搜索、标签、创建者筛选）
     * 包括活跃、归档、回收站笔记
     */
    @GetMapping("/list")
    public R<Page<Map<String, Object>>> getAllNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        log.info("管理端获取所有笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        Page<Map<String, Object>> result = noteService.getAllNotesForAdmin(page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
        return R.ok(result);
    }

    /**
     * 获取活跃笔记列表（排除回收站和归档）
     */
    @GetMapping("/list/active")
    public R<Page<Map<String, Object>>> getActiveNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        log.info("管理端获取活跃笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        Page<Map<String, Object>> result = noteService.getActiveNotesForAdmin(page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
        return R.ok(result);
    }

    /**
     * 获取回收站笔记列表
     */
    @GetMapping("/list/trashed")
    public R<Page<Map<String, Object>>> getTrashedNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        log.info("管理端获取回收站笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        Page<Map<String, Object>> result = noteService.getTrashedNotesForAdmin(page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
        return R.ok(result);
    }

    /**
     * 获取归档笔记列表
     */
    @GetMapping("/list/archived")
    public R<Page<Map<String, Object>>> getArchivedNotes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long labelId,
            @RequestParam(required = false) Long createdBy,
            @RequestParam(required = false) Long folderId,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        log.info("管理端获取归档笔记列表: page={}, size={}, keyword={}, folderId={}", page, size, keyword, folderId);
        Page<Map<String, Object>> result = noteService.getArchivedNotesForAdmin(page, size, keyword, labelId, createdBy, folderId, sortBy, sortOrder);
        return R.ok(result);
    }

    /**
     * 获取单个笔记详情
     */
    @GetMapping("/{noteId}")
    public R<Map<String, Object>> getNoteById(@PathVariable Long noteId) {
        log.info("管理端获取笔记详情: noteId={}", noteId);
        Map<String, Object> result = noteService.getNoteByIdForAdmin(noteId);
        return R.ok(result);
    }

    /**
     * 移入回收站
     */
    @PutMapping("/{noteId}/trash")
    public R<Void> trashNote(@PathVariable Long noteId) {
        log.info("管理端移入回收站: noteId={}", noteId);
        noteService.trashNoteForAdmin(noteId);
        return R.ok();
    }

    /**
     * 恢复笔记
     */
    @PutMapping("/{noteId}/restore")
    public R<Void> restoreNote(@PathVariable Long noteId) {
        log.info("管理端恢复笔记: noteId={}", noteId);
        noteService.restoreNoteForAdmin(noteId);
        return R.ok();
    }

    /**
     * 归档笔记
     */
    @PutMapping("/{noteId}/archive")
    public R<Void> archiveNote(@PathVariable Long noteId) {
        log.info("管理端归档笔记: noteId={}", noteId);
        noteService.archiveNoteForAdmin(noteId);
        return R.ok();
    }

    /**
     * 取消归档
     */
    @PutMapping("/{noteId}/unarchive")
    public R<Void> unarchiveNote(@PathVariable Long noteId) {
        log.info("管理端取消归档: noteId={}", noteId);
        noteService.unarchiveNoteForAdmin(noteId);
        return R.ok();
    }

    /**
     * 永久删除笔记
     */
    @DeleteMapping("/{noteId}")
    public R<Void> deleteNote(@PathVariable Long noteId) {
        log.info("管理端永久删除笔记: noteId={}", noteId);
        noteService.deleteNoteForAdmin(noteId);
        return R.ok();
    }

    /**
     * 批量移入回收站
     */
    @PutMapping("/batch/trash")
    public R<Void> batchTrashNotes(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Long> noteIds = ((List<Number>) body.get("ids")).stream()
                .map(Number::longValue)
                .toList();
        log.info("管理端批量移入回收站: noteIds={}", noteIds);
        noteService.batchTrashNotesForAdmin(noteIds);
        return R.ok();
    }

    /**
     * 批量恢复
     */
    @PutMapping("/batch/restore")
    public R<Void> batchRestoreNotes(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Long> noteIds = ((List<Number>) body.get("ids")).stream()
                .map(Number::longValue)
                .toList();
        log.info("管理端批量恢复笔记: noteIds={}", noteIds);
        noteService.batchRestoreNotesForAdmin(noteIds);
        return R.ok();
    }

    /**
     * 批量取消归档
     */
    @PutMapping("/batch/unarchive")
    public R<Void> batchUnarchiveNotes(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Long> noteIds = ((List<Number>) body.get("ids")).stream()
                .map(Number::longValue)
                .toList();
        log.info("管理端批量取消归档笔记: noteIds={}", noteIds);
        noteService.batchUnarchiveNotesForAdmin(noteIds);
        return R.ok();
    }

    /**
     * 更新笔记审核状态
     */
    @PutMapping("/{noteId}/review-status")
    public R<Void> updateReviewStatus(@PathVariable Long noteId, @RequestBody Map<String, String> body) {
        log.info("管理端更新笔记审核状态: noteId={}, status={}", noteId, body.get("status"));
        noteService.updateReviewStatusForAdmin(noteId, body.get("status"));
        return R.ok();
    }

    /**
     * 批量更新笔记审核状态
     */
    @PutMapping("/batch/review-status")
    public R<Void> batchUpdateReviewStatus(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Long> noteIds = ((List<Number>) body.get("ids")).stream()
                .map(Number::longValue)
                .toList();
        String status = (String) body.get("status");
        log.info("管理端批量更新笔记审核状态: noteIds={}, status={}", noteIds, status);
        noteService.batchUpdateReviewStatusForAdmin(noteIds, status);
        return R.ok();
    }

    /**
     * 批量永久删除
     */
    @DeleteMapping("/batch")
    public R<Void> batchDeleteNotes(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Long> noteIds = ((List<Number>) body.get("ids")).stream()
                .map(Number::longValue)
                .toList();
        log.info("管理端批量永久删除笔记: noteIds={}", noteIds);
        noteService.batchDeleteNotesForAdmin(noteIds);
        return R.ok();
    }

    /**
     * 清空回收站
     */
    @DeleteMapping("/trash/empty")
    public R<Void> emptyTrash() {
        log.info("管理端清空回收站");
        noteService.emptyTrashForAdmin();
        return R.ok();
    }
}
