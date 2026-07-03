package com.notepartner.ai.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.notepartner.ai.dto.AiRequest;
import com.notepartner.ai.service.AIService;
import com.notepartner.common.result.R;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import com.alibaba.csp.sentinel.slots.block.BlockException;
import com.alibaba.csp.sentinel.annotation.SentinelResource;

@Slf4j
@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
public class AIController {

    private final AIService aiService;

    @PostMapping("/summary")
    @SentinelResource(value = "ai-summary", blockHandler = "generateSummaryBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> generateSummary(@RequestBody AiRequest request,
                                                                   @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String summary = aiService.generateSummary(request.getContent(), request.getMaxLength(), userId);
        return ResponseEntity.ok(R.ok(Map.of("success", true, "data", summary), "摘要生成成功"));
    }

    @PostMapping("/assistant/polish")
    @SentinelResource(value = "ai-polish", blockHandler = "polishBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> polish(@RequestBody AiRequest request,
                                                          @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String result = aiService.polish(request.getContent(), userId);
        return ResponseEntity.ok(R.ok(Map.of("success", true, "data", result), "润色完成"));
    }

    @PostMapping("/assistant/expand")
    @SentinelResource(value = "ai-expand", blockHandler = "expandBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> expand(@RequestBody AiRequest request,
                                                          @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String result = aiService.expand(request.getContent(), userId);
        return ResponseEntity.ok(R.ok(Map.of("success", true, "data", result), "扩写完成"));
    }

    @PostMapping("/assistant/condense")
    @SentinelResource(value = "ai-condense", blockHandler = "condenseBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> condense(@RequestBody AiRequest request,
                                                            @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String result = aiService.condense(request.getContent(), userId);
        return ResponseEntity.ok(R.ok(Map.of("success", true, "data", result), "精简完成"));
    }

    @PostMapping("/assistant/continue")
    @SentinelResource(value = "ai-continue", blockHandler = "continueWritingBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> continueWriting(@RequestBody AiRequest request,
                                                                   @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String result = aiService.continueWriting(request.getContent(), userId);
        return ResponseEntity.ok(R.ok(Map.of("success", true, "data", result), "续写完成"));
    }

    @PostMapping("/assistant/translate")
    @SentinelResource(value = "ai-translate", blockHandler = "translateBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> translate(@RequestBody AiRequest request,
                                                             @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String result = aiService.translate(request.getContent(), request.getTargetLang(), userId);
        return ResponseEntity.ok(R.ok(Map.of("success", true, "data", result), "翻译完成"));
    }

    @PostMapping("/tags/recommend")
    @SentinelResource(value = "ai-recommend-tags", blockHandler = "recommendTagsBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> recommendTags(@RequestBody AiRequest request,
                                                                 @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String result = aiService.recommendLabels(request.getContent(), request.getExistingLabels(), userId);
        return ResponseEntity.ok(R.ok(Map.of("success", true, "data", result), "标签推荐完成"));
    }

    @PostMapping("/moderate")
    @SentinelResource(value = "ai-moderate", blockHandler = "moderateContentBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> moderateContent(@RequestBody Map<String, String> request) {
        String title = request.get("title");
        String content = request.get("content");
        Map<String, Object> result = aiService.moderateContent(title, content);
        return ResponseEntity.ok(R.ok(result, "内容审核完成"));
    }

    /**
     * 获取公开 AI 配置（功能开关，不含敏感信息）
     */
    @GetMapping("/config")
    public ResponseEntity<R<Map<String, Object>>> getPublicAIConfig() {
        return ResponseEntity.ok(R.ok(aiService.getPublicAIConfig(), "获取AI配置成功"));
    }

    /**
     * AI 配置诊断接口（管理员排查用，不返回真实 API Key）
     */
    @GetMapping("/config/status")
    public ResponseEntity<R<Map<String, Object>>> getAIConfigStatus() {
        return ResponseEntity.ok(R.ok(aiService.getAIConfigStatus(), "获取AI配置诊断信息成功"));
    }

    /**
     * 通用 AI 分析接口
     */
    @PostMapping("/analyze")
    @SentinelResource(value = "ai-analyze", blockHandler = "analyzeBlockHandler")
    public ResponseEntity<R<Map<String, Object>>> analyze(@RequestBody Map<String, String> request,
                                                           @RequestHeader(value = "X-User-Id", required = false) Long userId) {
        String prompt = request.get("prompt");
        String featureType = request.getOrDefault("featureType", "analytics");
        if (prompt == null || prompt.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(R.fail("分析提示不能为空"));
        }
        String result = aiService.chat(prompt, featureType, userId);
        return ResponseEntity.ok(R.ok(Map.of("result", result), "AI分析完成"));
    }

    // ==================== Sentinel blockHandler ====================

    public ResponseEntity<R<Map<String, Object>>> generateSummaryBlockHandler(AiRequest request, BlockException ex) {
        log.warn("[Sentinel] generateSummary 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> polishBlockHandler(AiRequest request, BlockException ex) {
        log.warn("[Sentinel] polish 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> expandBlockHandler(AiRequest request, BlockException ex) {
        log.warn("[Sentinel] expand 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> condenseBlockHandler(AiRequest request, BlockException ex) {
        log.warn("[Sentinel] condense 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> continueWritingBlockHandler(AiRequest request, BlockException ex) {
        log.warn("[Sentinel] continueWriting 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> translateBlockHandler(AiRequest request, BlockException ex) {
        log.warn("[Sentinel] translate 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> recommendTagsBlockHandler(AiRequest request, BlockException ex) {
        log.warn("[Sentinel] recommendTags 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> moderateContentBlockHandler(Map<String, String> request, BlockException ex) {
        log.warn("[Sentinel] moderateContent 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }

    public ResponseEntity<R<Map<String, Object>>> analyzeBlockHandler(Map<String, String> request, BlockException ex) {
        log.warn("[Sentinel] analyze 被限流");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(R.fail(429, "系统繁忙，请稍后重试"));
    }
}