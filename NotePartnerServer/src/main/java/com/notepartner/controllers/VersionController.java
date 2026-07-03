package com.notepartner.controllers;

import com.notepartner.entities.NoteVersion;
import com.notepartner.common.result.R;
import com.notepartner.services.NoteService;
import com.notepartner.services.VersionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import com.notepartner.entities.User;

/**
 * 笔记版本历史控制器
 * 提供版本历史查询和回滚功能
 */
@RestController
@RequestMapping("${app.api.prefix}/note/versions")
public class VersionController {

    @Autowired
    private VersionService versionService;

    @Autowired
    private NoteService noteService;

    /**
     * 获取笔记的版本历史列表
     * GET /api/v1/note/versions?noteId=1&page=0&size=20
     */
    @GetMapping
    public ResponseEntity<R<Page<NoteVersion>>> getVersionHistory(
            @RequestParam("noteId") Long noteId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal User user) {
        Pageable pageable = PageRequest.of(page, size);
        Page<NoteVersion> versions = versionService.getVersionHistory(noteId, pageable);
        return ResponseEntity.ok().body(R.ok(versions, "版本历史获取成功"));
    }

    /**
     * 获取笔记的特定版本
     * GET /api/v1/note/versions/detail?noteId=1&versionNumber=3
     */
    @GetMapping("/detail")
    public ResponseEntity<R<NoteVersion>> getVersion(
            @RequestParam("noteId") Long noteId,
            @RequestParam("versionNumber") Integer versionNumber,
            @AuthenticationPrincipal User user) {
        return versionService.getVersion(noteId, versionNumber)
                .map(version -> ResponseEntity.ok().body(R.ok(version, "版本详情获取成功")))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).body(R.fail("版本不存在")));
    }

    /**
     * 获取笔记的最新版本
     * GET /api/v1/note/versions/latest?noteId=1
     */
    @GetMapping("/latest")
    public ResponseEntity<R<NoteVersion>> getLatestVersion(
            @RequestParam("noteId") Long noteId,
            @AuthenticationPrincipal User user) {
        return versionService.getLatestVersion(noteId)
                .map(version -> ResponseEntity.ok().body(R.ok(version, "最新版本获取成功")))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).body(R.fail("版本不存在")));
    }

    /**
     * 获取笔记的版本数量
     * GET /api/v1/note/versions/count?noteId=1
     */
    @GetMapping("/count")
    public ResponseEntity<R<Long>> getVersionCount(
            @RequestParam("noteId") Long noteId,
            @AuthenticationPrincipal User user) {
        long count = versionService.getVersionCount(noteId);
        return ResponseEntity.ok().body(R.ok(count, "版本数量获取成功"));
    }

    /**
     * 回滚笔记到指定版本
     * POST /api/v1/note/versions/rollback?noteId=1&versionNumber=3
     */
    @PostMapping("/rollback")
    public ResponseEntity<R<NoteVersion>> rollbackToVersion(
            @RequestParam("noteId") Long noteId,
            @RequestParam("versionNumber") Integer versionNumber,
            @AuthenticationPrincipal User user) {
        // 验证用户对笔记的编辑权限，防止任意用户回滚他人笔记
        noteService.checkNoteEditPermission(noteId, user);
        NoteVersion rollbackVersion = versionService.rollbackToVersion(noteId, versionNumber, user.getId());
        return ResponseEntity.ok().body(R.ok(rollbackVersion, "版本回滚成功"));
    }
}
