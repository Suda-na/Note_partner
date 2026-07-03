package com.notepartner.controllers;

import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import com.notepartner.common.result.R;
import com.notepartner.dto.NoteListDto;
import com.notepartner.entities.User;
import com.notepartner.services.FolderService;
import com.notepartner.services.NoteService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 文件夹控制器 - 用户端文件夹管理
 * 映射前端期望的 /api/v1/note/folder* 路径
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/note")
@RequiredArgsConstructor
public class FolderController {

    private final FolderService folderService;
    private final NoteService noteService;

    /**
     * 获取用户的文件夹树形结构
     * GET /api/v1/note/folders
     */
    @GetMapping("/folders")
    public ResponseEntity<R<List<Map<String, Object>>>> getFolderTree(
            @AuthenticationPrincipal User user) {
        List<Map<String, Object>> tree = folderService.getFolderTree(user);
        return ResponseEntity.ok(R.ok(tree));
    }

    /**
     * 创建文件夹
     * POST /api/v1/note/folder
     */
    @PostMapping("/folder")
    public ResponseEntity<R<Map<String, Object>>> createFolder(
            @AuthenticationPrincipal User user,
            @RequestBody Map<String, Object> body) {
        String name = (String) body.get("name");
        Long parentId = body.get("parentId") != null ? Long.valueOf(body.get("parentId").toString()) : null;
        Integer sortOrder = body.get("sortOrder") != null ? Integer.valueOf(body.get("sortOrder").toString()) : null;

        Map<String, Object> folder = folderService.createFolder(user, name, parentId, sortOrder);
        return ResponseEntity.ok(R.ok(folder));
    }

    /**
     * 更新文件夹
     * PUT /api/v1/note/folder/{id}
     */
    @PutMapping("/folder/{id}")
    public ResponseEntity<R<Map<String, Object>>> updateFolder(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        String name = (String) body.get("name");
        Integer sortOrder = body.get("sortOrder") != null ? Integer.valueOf(body.get("sortOrder").toString()) : null;

        Map<String, Object> folder = folderService.updateFolder(user, id, name, sortOrder);
        return ResponseEntity.ok(R.ok(folder));
    }

    /**
     * 删除文件夹
     * DELETE /api/v1/note/folder/{id}
     */
    @DeleteMapping("/folder/{id}")
    public ResponseEntity<R<Map<String, String>>> deleteFolder(
            @AuthenticationPrincipal User user,
            @PathVariable Long id) {
        folderService.deleteFolder(user, id);
        return ResponseEntity.ok(R.ok(Map.of("message", "文件夹删除成功")));
    }

    /**
     * 移动文件夹
     * PUT /api/v1/note/folder/{id}/move
     */
    @PutMapping("/folder/{id}/move")
    public ResponseEntity<R<Map<String, Object>>> moveFolder(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        Long newParentId = body.get("parentId") != null ? Long.valueOf(body.get("parentId").toString()) : null;
        Integer newSortOrder = body.get("sortOrder") != null ? Integer.valueOf(body.get("sortOrder").toString()) : null;

        Map<String, Object> folder = folderService.moveFolder(user, id, newParentId, newSortOrder);
        return ResponseEntity.ok(R.ok(folder));
    }

    /**
     * 获取文件夹路径（从根到当前文件夹）
     * GET /api/v1/note/folder/{id}/path
     */
    @GetMapping("/folder/{id}/path")
    public ResponseEntity<R<List<Map<String, Object>>>> getFolderPath(
            @AuthenticationPrincipal User user,
            @PathVariable Long id) {
        List<Map<String, Object>> path = folderService.getFolderPath(user, id);
        return ResponseEntity.ok(R.ok(path));
    }

    /**
     * 获取文件夹内的笔记（分页）
     * GET /api/v1/note/folder/{folderId}
     */
    @GetMapping("/folder/{folderId}")
    public ResponseEntity<R<Page<NoteListDto>>> getNotesByFolder(
            @AuthenticationPrincipal User user,
            @PathVariable Long folderId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Page<NoteListDto> notes = folderService.getNotesByFolder(user, folderId, page, size);
        return ResponseEntity.ok(R.ok(notes));
    }

    /**
     * 移动笔记到文件夹
     * PUT /api/v1/note/{noteId}/folder
     */
    @PutMapping("/{noteId}/folder")
    public ResponseEntity<R<Map<String, String>>> moveNoteToFolder(
            @AuthenticationPrincipal User user,
            @PathVariable Long noteId,
            @RequestBody Map<String, Object> body) {
        Long folderId = body.get("folderId") != null ? Long.valueOf(body.get("folderId").toString()) : null;
        noteService.moveNoteToFolder(user, noteId, folderId);
        return ResponseEntity.ok(R.ok(Map.of("message", "笔记移动成功")));
    }
}
