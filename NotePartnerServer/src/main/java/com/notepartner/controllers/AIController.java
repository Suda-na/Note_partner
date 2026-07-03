package com.notepartner.controllers;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.notepartner.common.result.R;
import com.notepartner.services.AIService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * AI 智能功能控制器
 * 提供摘要生成、润色、扩写、精简、续写、翻译、标签推荐等端点
 * 所有端点需要认证
 */
@Slf4j
@RestController
@RequestMapping("${app.api.prefix}/ai")
@RequiredArgsConstructor
public class AIController {

    private final AIService aiService;

    /**
     * 生成笔记摘要
     * POST /api/v1/ai/summary
     * body: { "content": "...", "maxLength": 200 }
     */
    @PostMapping("/summary")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<R<Map<String, Object>>> generateSummary(@RequestBody Map<String, Object> request) {
        String content = (String) request.get("content");
        Integer maxLength = request.get("maxLength") != null
                ? Integer.parseInt(request.get("maxLength").toString())
                : null;

        String summary = aiService.generateSummary(content, maxLength);

        return ResponseEntity.ok().body(R.ok(Map.of("success", true, "data", summary), "摘要生成成功"));
    }

    /**
     * AI润色
     * POST /api/v1/ai/assistant/polish
     * body: { "content": "..." }
     */
    @PostMapping("/assistant/polish")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<R<Map<String, Object>>> polish(@RequestBody Map<String, Object> request) {
        String content = (String) request.get("content");
        String result = aiService.polish(content);

        return ResponseEntity.ok().body(R.ok(Map.of("success", true, "data", result), "润色完成"));
    }

    /**
     * AI扩写
     * POST /api/v1/ai/assistant/expand
     * body: { "content": "..." }
     */
    @PostMapping("/assistant/expand")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<R<Map<String, Object>>> expand(@RequestBody Map<String, Object> request) {
        String content = (String) request.get("content");
        String result = aiService.expand(content);

        return ResponseEntity.ok().body(R.ok(Map.of("success", true, "data", result), "扩写完成"));
    }

    /**
     * AI精简
     * POST /api/v1/ai/assistant/condense
     * body: { "content": "..." }
     */
    @PostMapping("/assistant/condense")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<R<Map<String, Object>>> condense(@RequestBody Map<String, Object> request) {
        String content = (String) request.get("content");
        String result = aiService.condense(content);

        return ResponseEntity.ok().body(R.ok(Map.of("success", true, "data", result), "精简完成"));
    }

    /**
     * AI续写
     * POST /api/v1/ai/assistant/continue
     * body: { "content": "..." }
     */
    @PostMapping("/assistant/continue")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<R<Map<String, Object>>> continueWriting(@RequestBody Map<String, Object> request) {
        String content = (String) request.get("content");
        String result = aiService.continueWriting(content);

        return ResponseEntity.ok().body(R.ok(Map.of("success", true, "data", result), "续写完成"));
    }

    /**
     * AI翻译
     * POST /api/v1/ai/assistant/translate
     * body: { "content": "...", "targetLang": "英语" }
     */
    @PostMapping("/assistant/translate")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<R<Map<String, Object>>> translate(@RequestBody Map<String, Object> request) {
        String content = (String) request.get("content");
        String targetLang = (String) request.get("targetLang");

        String result = aiService.translate(content, targetLang);

        return ResponseEntity.ok().body(R.ok(Map.of("success", true, "data", result), "翻译完成"));
    }

    /**
     * AI标签推荐
     * POST /api/v1/ai/tags/recommend
     * body: { "content": "...", "existingLabels": "标签1,标签2" }
     */
    @PostMapping("/tags/recommend")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<R<Map<String, Object>>> recommendTags(@RequestBody Map<String, Object> request) {
        String content = (String) request.get("content");
        String existingLabels = (String) request.get("existingLabels");

        String result = aiService.recommendLabels(content, existingLabels);

        return ResponseEntity.ok().body(R.ok(Map.of("success", true, "data", result), "标签推荐完成"));
    }
}
