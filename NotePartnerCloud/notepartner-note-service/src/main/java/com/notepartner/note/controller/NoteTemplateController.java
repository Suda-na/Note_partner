package com.notepartner.note.controller;

import com.notepartner.note.entity.NoteTemplate;
import com.notepartner.note.dto.SuccessResponse;
import com.notepartner.note.service.NoteTemplateService;
import com.notepartner.note.repository.UserRepository;
import com.notepartner.note.entity.User;
import com.notepartner.note.exceptions.users.UserNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

import com.alibaba.csp.sentinel.slots.block.BlockException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;
import lombok.extern.slf4j.Slf4j;

/**
 * 笔记模板控制器（用户端）
 * 仅提供模板查询和使用功能，模板的创建/修改/删除由管理端 AdminController 负责
 */
@Slf4j
@RestController
@RequestMapping("${app.api.prefix}/templates")
public class NoteTemplateController {

    @Autowired
    private NoteTemplateService templateService;

    @Autowired
    private UserRepository userRepository;

    /**
     * 根据用户ID获取User对象
     * 微服务架构中，网关已验证JWT并注入X-User-Id头
     * @param userId 用户ID（从请求头获取）
     * @return User对象
     */
    private User getUserFromHeader(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("用户不存在，ID: " + userId));
    }

    /**
     * 获取所有可用模板
     * GET /api/v1/templates
     */
    @GetMapping
    @SentinelResource(value = "template-list", blockHandler = "getAllTemplatesBlockHandler")
    public ResponseEntity<SuccessResponse> getAllTemplates(
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        List<NoteTemplate> templates = templateService.getAllAvailableTemplates(user.getId());
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "模板列表获取成功", templates));
    }

    /**
     * 按分类获取模板
     * GET /api/v1/templates/category?category=工作
     */
    @GetMapping("/category")
    public ResponseEntity<SuccessResponse> getTemplatesByCategory(
            @RequestParam("category") String category,
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        List<NoteTemplate> templates = templateService.getTemplatesByCategory(category, user.getId());
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "模板列表获取成功", templates));
    }

    /**
     * 获取所有分类
     * GET /api/v1/templates/categories
     */
    @GetMapping("/categories")
    public ResponseEntity<SuccessResponse> getAllCategories(
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        List<String> categories = templateService.getAllCategories(user.getId());
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "分类列表获取成功", categories));
    }

    /**
     * 搜索模板
     * GET /api/v1/templates/search?keyword=会议
     */
    @GetMapping("/search")
    public ResponseEntity<SuccessResponse> searchTemplates(
            @RequestParam("keyword") String keyword,
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        List<NoteTemplate> templates = templateService.searchTemplates(keyword, user.getId());
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "模板搜索成功", templates));
    }

    /**
     * 获取热门模板
     * GET /api/v1/templates/popular?limit=5
     */
    @GetMapping("/popular")
    public ResponseEntity<SuccessResponse> getPopularTemplates(
            @RequestParam(defaultValue = "5") int limit,
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        List<NoteTemplate> templates = templateService.getPopularTemplates(user.getId(), limit);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "热门模板获取成功", templates));
    }

    /**
     * 获取模板详情
     * GET /api/v1/templates/{id}
     */
    @GetMapping("/{id}")
    public ResponseEntity<SuccessResponse> getTemplate(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        return templateService.getTemplate(id)
                .map(template -> ResponseEntity.ok()
                        .body(new SuccessResponse(HttpStatus.OK.value(), "模板详情获取成功", template)))
                .orElse(ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(new SuccessResponse(HttpStatus.NOT_FOUND.value(), "模板不存在", null)));
    }

    /**
     * 使用模板（记录使用次数）
     * POST /api/v1/templates/{id}/use
     */
    @PostMapping("/{id}/use")
    @SentinelResource(value = "template-use", blockHandler = "useTemplateBlockHandler")
    public ResponseEntity<SuccessResponse> useTemplate(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long userId) {
        User user = getUserFromHeader(userId);
        templateService.useTemplate(id);
        return ResponseEntity.ok()
                .body(new SuccessResponse(HttpStatus.OK.value(), "模板使用记录已更新", null));
    }

    // ==================== Sentinel blockHandler ====================

    public ResponseEntity<SuccessResponse> getAllTemplatesBlockHandler(Long userId, BlockException ex) {
        log.warn("[Sentinel] getAllTemplates 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(new SuccessResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "系统繁忙，请稍后重试", null));
    }

    public ResponseEntity<SuccessResponse> useTemplateBlockHandler(Long id, Long userId, BlockException ex) {
        log.warn("[Sentinel] useTemplate 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(new SuccessResponse(HttpStatus.TOO_MANY_REQUESTS.value(), "系统繁忙，请稍后重试", null));
    }
}
