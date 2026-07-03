package com.notepartner.note.controller;

import com.notepartner.note.entity.NoteVersion;
import com.notepartner.note.dto.SuccessResponse;
import com.notepartner.note.service.VersionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import com.alibaba.csp.sentinel.slots.block.BlockException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;
import lombok.extern.slf4j.Slf4j;






/**
 * 笔记版本历史控制器
 * 提供版本历史查询和回滚功能
 */
@Slf4j
@RestController
@RequestMapping("${app.api.prefix}/note/versions")
public class VersionController {

    @Autowired
    private VersionService versionService;

    /**
     * 获取笔记的版本历史列表
     * GET /api/v1/note/versions?noteId=1&page=0&size=20
     */
    @GetMapping
    public ResponseEntity<SuccessResponse> getVersionHistory(
            @RequestParam("noteId") Long noteId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestHeader("X-User-Id") Long userId) {
        Pageable pageable = PageRequest.of(page, size);
        Page<NoteVersion> versions = versionService.getVersionHistory(noteId, pageable);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "版本历史获取成功", versions));
    }

    /**
     * 获取笔记的特定版本
     * GET /api/v1/note/versions/detail?noteId=1&versionNumber=3
     */
    @GetMapping("/detail")
    public ResponseEntity<SuccessResponse> getVersion(
            @RequestParam("noteId") Long noteId,
            @RequestParam("versionNumber") Integer versionNumber,
            @RequestHeader("X-User-Id") Long userId) {
        return versionService.getVersion(noteId, versionNumber)
                .map(version -> ResponseEntity.ok()
                        .body(new SuccessResponse(HttpStatus.OK.value(), "版本详情获取成功", version)))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(new SuccessResponse(HttpStatus.NOT_FOUND.value(), "版本不存在", null)));
    }

    /**
     * 获取笔记的最新版本
     * GET /api/v1/note/versions/latest?noteId=1
     */
    @GetMapping("/latest")
    public ResponseEntity<SuccessResponse> getLatestVersion(
            @RequestParam("noteId") Long noteId,
            @RequestHeader("X-User-Id") Long userId) {
        return versionService.getLatestVersion(noteId)
                .map(version -> ResponseEntity.ok()
                        .body(new SuccessResponse(HttpStatus.OK.value(), "最新版本获取成功", version)))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(new SuccessResponse(HttpStatus.NOT_FOUND.value(), "版本不存在", null)));
    }

    /**
     * 获取笔记的版本数量
     * GET /api/v1/note/versions/count?noteId=1
     */
    @GetMapping("/count")
    public ResponseEntity<SuccessResponse> getVersionCount(
            @RequestParam("noteId") Long noteId,
            @RequestHeader("X-User-Id") Long userId) {
        long count = versionService.getVersionCount(noteId);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "版本数量获取成功", count));
    }

    /**
     * 创建笔记版本快照（供协作服务在同步内容时调用）
     * POST /api/v1/note/versions/snapshot?noteId=1&changeDescription=xxx
     */
    @PostMapping("/snapshot")
    public ResponseEntity<SuccessResponse> createSnapshot(
            @RequestParam("noteId") Long noteId,
            @RequestParam(value = "changeDescription", defaultValue = "自动保存") String changeDescription,
            @RequestHeader("X-User-Id") Long userId) {
        NoteVersion snapshot = versionService.createSnapshot(noteId, userId, changeDescription);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "版本快照保存成功", snapshot));
    }

    /**
     * 回滚笔记到指定版本
     * POST /api/v1/note/versions/rollback?noteId=1&versionNumber=3
     */
    @PostMapping("/rollback")
    @SentinelResource(value = "version-rollback", blockHandler = "rollbackToVersionBlockHandler")
    public ResponseEntity<SuccessResponse> rollbackToVersion(
            @RequestParam("noteId") Long noteId,
            @RequestParam("versionNumber") Integer versionNumber,
            @RequestHeader("X-User-Id") Long userId) {
        NoteVersion rollbackVersion = versionService.rollbackToVersion(noteId, versionNumber, userId);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "版本回滚成功", rollbackVersion));
    }

    // ==================== Sentinel blockHandler ====================

    public ResponseEntity<SuccessResponse> getVersionHistoryBlockHandler(Long noteId, int page, int size, Long userId, BlockException ex) {
        log.warn("[Sentinel] getVersionHistory 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(new SuccessResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "系统繁忙，请稍后重试", null));
    }

    public ResponseEntity<SuccessResponse> rollbackToVersionBlockHandler(Long noteId, Integer versionNumber, Long userId, BlockException ex) {
        log.warn("[Sentinel] rollbackToVersion 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(new SuccessResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "系统繁忙，请稍后重试", null));
    }
}

