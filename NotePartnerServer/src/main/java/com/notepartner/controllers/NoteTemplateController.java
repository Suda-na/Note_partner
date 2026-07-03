package com.notepartner.controllers;

import com.notepartner.entities.NoteTemplate;
import com.notepartner.entities.User;
import com.notepartner.common.result.R;
import com.notepartner.services.NoteTemplateService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 笔记模板控制器（用户端）
 * 仅提供模板查询和使用功能，模板的创建/修改/删除由管理端 AdminController 负责
 */
@RestController
@RequestMapping("${app.api.prefix}/templates")
public class NoteTemplateController {

    @Autowired
    private NoteTemplateService templateService;

    /**
     * 获取所有可用模板
     * GET /api/v1/templates
     */
    @GetMapping
    public ResponseEntity<R<List<NoteTemplate>>> getAllTemplates(
            @AuthenticationPrincipal User user) {
        List<NoteTemplate> templates = templateService.getAllAvailableTemplates(user.getId());
        return ResponseEntity.ok().body(R.ok(templates, "模板列表获取成功"));
    }

    /**
     * 按分类获取模板
     * GET /api/v1/templates/category?category=工作
     */
    @GetMapping("/category")
    public ResponseEntity<R<List<NoteTemplate>>> getTemplatesByCategory(
            @RequestParam("category") String category,
            @AuthenticationPrincipal User user) {
        List<NoteTemplate> templates = templateService.getTemplatesByCategory(category, user.getId());
        return ResponseEntity.ok().body(R.ok(templates, "模板列表获取成功"));
    }

    /**
     * 获取所有分类
     * GET /api/v1/templates/categories
     */
    @GetMapping("/categories")
    public ResponseEntity<R<List<String>>> getAllCategories(
            @AuthenticationPrincipal User user) {
        List<String> categories = templateService.getAllCategories(user.getId());
        return ResponseEntity.ok().body(R.ok(categories, "分类列表获取成功"));
    }

    /**
     * 搜索模板
     * GET /api/v1/templates/search?keyword=会议
     */
    @GetMapping("/search")
    public ResponseEntity<R<List<NoteTemplate>>> searchTemplates(
            @RequestParam("keyword") String keyword,
            @AuthenticationPrincipal User user) {
        List<NoteTemplate> templates = templateService.searchTemplates(keyword, user.getId());
        return ResponseEntity.ok().body(R.ok(templates, "模板搜索成功"));
    }

    /**
     * 获取热门模板
     * GET /api/v1/templates/popular?limit=5
     */
    @GetMapping("/popular")
    public ResponseEntity<R<List<NoteTemplate>>> getPopularTemplates(
            @RequestParam(defaultValue = "5") int limit,
            @AuthenticationPrincipal User user) {
        List<NoteTemplate> templates = templateService.getPopularTemplates(user.getId(), limit);
        return ResponseEntity.ok().body(R.ok(templates, "热门模板获取成功"));
    }

    /**
     * 获取模板详情
     * GET /api/v1/templates/{id}
     */
    @GetMapping("/{id}")
    public ResponseEntity<R<NoteTemplate>> getTemplate(
            @PathVariable Long id,
            @AuthenticationPrincipal User user) {
        return templateService.getTemplate(id)
                .map(template -> ResponseEntity.ok().body(R.ok(template, "模板详情获取成功")))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND).body(R.fail("模板不存在")));
    }

    /**
     * 使用模板（记录使用次数）
     * POST /api/v1/templates/{id}/use
     */
    @PostMapping("/{id}/use")
    public ResponseEntity<R<Void>> useTemplate(
            @PathVariable Long id,
            @AuthenticationPrincipal User user) {
        templateService.useTemplate(id);
        return ResponseEntity.ok().body(R.ok(null, "模板使用记录已更新"));
    }
}