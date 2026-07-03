package com.notepartner.ai.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

import org.springframework.http.*;
import org.springframework.stereotype.Service;


import org.springframework.web.client.RestTemplate;

import com.notepartner.ai.dto.KeywordRuleDTO;
import com.notepartner.ai.entity.AiUsageLog;
import com.notepartner.ai.feign.AdminConfigFeignClient;
import com.notepartner.ai.feign.AdminKeywordRuleFeignClient;
import com.notepartner.ai.repository.AiUsageLogRepository;
import com.notepartner.common.result.R;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class AIService {

    private final AiUsageLogRepository aiUsageLogRepository;
    private final AdminConfigFeignClient adminConfigFeignClient;
    private final AdminKeywordRuleFeignClient adminKeywordRuleFeignClient;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;


    private static final int MIN_CONTENT_LENGTH = 20;
    private static final String DEFAULT_SYSTEM_PROMPT =
            "你是NotePartner笔记助手，帮助用户管理和理解笔记内容。回复简洁专业，使用中文回答。";

    private static final long CONFIG_CACHE_TTL_MS = 60_000L;
    private final Map<String, String> configCache = new ConcurrentHashMap<>();
    private volatile long configCacheTime;

    private static final long KEYWORD_RULE_CACHE_TTL_MS = 60_000L;
    private volatile List<KeywordRuleDTO> keywordRuleCache;
    private volatile long keywordRuleCacheTime;

    private static class AiConfigSnapshot {
        final String apiKey;
        final String baseUrl;
        final String modelName;
        final double temperature;
        final int maxTokens;

        AiConfigSnapshot(String apiKey, String baseUrl, String modelName,
                         double temperature, int maxTokens) {
            this.apiKey = apiKey;
            this.baseUrl = baseUrl;
            this.modelName = modelName;
            this.temperature = temperature;
            this.maxTokens = maxTokens;
        }

        boolean isReady() {
            return apiKey != null && !apiKey.isBlank()
                    && baseUrl != null && !baseUrl.isBlank()
                    && modelName != null && !modelName.isBlank();
        }
    }

    private AiConfigSnapshot getConfig() {
        return new AiConfigSnapshot(
                getConfigValue("ai_api_key", "sk-ee393a619d7f4cdc9969d88d7157afc2"),
                getConfigValue("ai_base_url", "https://api.deepseek.com"),
                getConfigValue("ai_model_name", "deepseek-chat"),
                parseDoubleSafe(getConfigValue("ai_temperature", "0.7"), 0.7),
                parseIntSafe(getConfigValue("ai_max_tokens", "2000"), 2000)
        );
    }

    private List<KeywordRuleDTO> getEnabledKeywordRules() {
        long now = System.currentTimeMillis();
        List<KeywordRuleDTO> cached = keywordRuleCache;
        if (cached != null && (now - keywordRuleCacheTime) < KEYWORD_RULE_CACHE_TTL_MS) {
            return cached;
        }
        try {
            R<List<KeywordRuleDTO>> result = adminKeywordRuleFeignClient.getEnabledKeywordRules();
            if (result != null && result.isSuccess() && result.getObject() != null) {
                keywordRuleCache = result.getObject();
                keywordRuleCacheTime = now;
                return keywordRuleCache;
            }
        } catch (Exception e) {
            log.warn("从 admin-service 获取关键词规则失败: {}", e.getMessage());
        }
        return cached != null ? cached : List.of();
    }

    public String chat(String prompt, String featureType, Long userId) {
        long startTime = System.currentTimeMillis();
        AiConfigSnapshot config = getConfig();
        boolean success = false;
        String errorMessage = null;
        String result = "";
        int inputTokens = 0, outputTokens = 0, totalTokens = 0;

        try {
            if (!config.isReady()) {
                throw new IllegalStateException("AI配置不完整，请在管理后台配置 API Key、Base URL 和模型名称");
            }

            String enabledKey = getFeatureEnabledKey(featureType);
            if (enabledKey != null) {
                String enabled = getConfigValue(enabledKey, "true");
                if (!"true".equalsIgnoreCase(enabled)) {
                    throw new IllegalStateException("该AI功能已禁用，请联系管理员开启");
                }
            }

            String dailyLimitStr = getConfigValue("ai_daily_limit_per_user", "100");
            int dailyLimit = parseIntSafe(dailyLimitStr, 100);
            if (userId != null && dailyLimit > 0) {
                LocalDateTime todayStart = LocalDate.now().atStartOfDay();
                long todayCount = aiUsageLogRepository.countSuccessByUserIdAfter(userId, todayStart);
                if (todayCount >= dailyLimit) {
                    throw new IllegalStateException("今日AI功能使用次数已达上限(" + dailyLimit + "次)，请明天再试");
                }
            }

            AiResult aiResult = callChatCompletion(config, prompt);
            if (aiResult == null || aiResult.content == null) {
                result = "";
            } else {
                result = aiResult.content;
            }
            inputTokens = aiResult != null ? aiResult.inputTokens : 0;
            outputTokens = aiResult != null ? aiResult.outputTokens : 0;
            totalTokens = aiResult != null ? aiResult.totalTokens : 0;
            success = true;
            return result;
        } catch (IllegalStateException e) {
            errorMessage = e.getMessage();
            throw e;
        } catch (Exception e) {
            errorMessage = e.getMessage();
            log.error("AI调用失败 [featureType={}]: {}", featureType, e.getMessage(), e);
            throw new RuntimeException("AI服务调用失败: " + e.getMessage(), e);
        } finally {
            long responseTime = System.currentTimeMillis() - startTime;
            logUsage(userId, featureType, config.modelName, responseTime, success, errorMessage,
                    inputTokens, outputTokens, totalTokens);
        }
    }

    private static class AiResult {
        String content;
        int inputTokens;
        int outputTokens;
        int totalTokens;

        AiResult(String content, int inputTokens, int outputTokens, int totalTokens) {
            this.content = content;
            this.inputTokens = inputTokens;
            this.outputTokens = outputTokens;
            this.totalTokens = totalTokens;
        }
    }

    @SuppressWarnings("unchecked")
    private AiResult callChatCompletion(AiConfigSnapshot config, String userPrompt) {
        String base = config.baseUrl.endsWith("/")
                ? config.baseUrl.substring(0, config.baseUrl.length() - 1)
                : config.baseUrl;

        Map<String, Object> requestBody = Map.of(
                "model", config.modelName,
                "messages", List.of(
                        Map.of("role", "system", "content", DEFAULT_SYSTEM_PROMPT),
                        Map.of("role", "user", "content", userPrompt)
                ),
                "temperature", config.temperature,
                "max_tokens", config.maxTokens
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(config.apiKey);
        headers.setContentType(MediaType.APPLICATION_JSON);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);

        try {
            ResponseEntity<Map> response = restTemplate.exchange(
                    base + "/v1/chat/completions",
                    HttpMethod.POST,
                    entity,
                    Map.class
            );

            Map<String, Object> responseBody = response.getBody();
            if (responseBody == null) {
                throw new RuntimeException("AI API 返回空响应");
            }

            List<Map<String, Object>> choices = (List<Map<String, Object>>) responseBody.get("choices");
            if (choices == null || choices.isEmpty()) {
                Object error = responseBody.get("error");
                if (error != null) {
                    throw new RuntimeException("AI API 返回错误: " + error);
                }
                throw new RuntimeException("AI API 响应中没有 choices 字段");
            }

            Map<String, Object> message = (Map<String, Object>) choices.get(0).get("message");
            if (message == null) {
                throw new RuntimeException("AI API 响应中没有 message 字段");
            }

            Object content = message.get("content");

            int inputTokens = 0, outputTokens = 0, totalTokens = 0;
            Map<String, Object> usage = (Map<String, Object>) responseBody.get("usage");
            if (usage != null) {
                inputTokens = parseIntSafe(usage.get("prompt_tokens"), 0);
                outputTokens = parseIntSafe(usage.get("completion_tokens"), 0);
                totalTokens = parseIntSafe(usage.get("total_tokens"), 0);
            }

            String resultContent = content != null ? content.toString() : "";
            return new AiResult(resultContent, inputTokens, outputTokens, totalTokens);
        } catch (Exception e) {
            log.error("AI API 调用失败: {}", e.getMessage(), e);
            throw new RuntimeException("AI API 调用失败: " + e.getMessage(), e);
        }
    }

    private static int parseIntSafe(Object value, int defaultValue) {
        if (value == null) return defaultValue;
        if (value instanceof Number) return ((Number) value).intValue();
        try {
            return Integer.parseInt(value.toString());
        } catch (Exception e) {
            return defaultValue;
        }
    }

    // ==================== 业务方法 ====================

    public String generateSummary(String content, Integer maxLength, Long userId) {
        validateContent(content);
        int targetLength = maxLength != null && maxLength > 0 ? maxLength : 200;
        String prompt = String.format(
                "请为以下笔记内容生成一段简洁的摘要，不超过%d个字。只输出摘要文本，不要添加任何前缀或说明：\n\n%s",
                targetLength, content
        );
        return chat(prompt, "summary", userId);
    }

    public String polish(String content, Long userId) {
        validateContent(content);
        String prompt = String.format(
                "请对以下文本进行润色，改善语言表达，使其更加流畅、专业，但保持原意不变。只输出润色后的文本：\n\n%s",
                content
        );
        return chat(prompt, "assistant", userId);
    }

    public String expand(String content, Long userId) {
        validateContent(content);
        String prompt = String.format(
                "请在保持核心观点的基础上，对以下内容进行扩写，增加细节和论据支撑。只输出扩写后的文本：\n\n%s",
                content
        );
        return chat(prompt, "assistant", userId);
    }

    public String condense(String content, Long userId) {
        validateContent(content);
        String prompt = String.format(
                "请精简以下内容，去除冗余信息，保留关键要点。只输出精简后的文本：\n\n%s",
                content
        );
        return chat(prompt, "assistant", userId);
    }

    public String continueWriting(String content, Long userId) {
        validateContent(content);
        String prompt = String.format(
                "请根据以下内容，续写一段文字，保持风格和主题一致。只输出续写的内容：\n\n%s",
                content
        );
        return chat(prompt, "assistant", userId);
    }

    public String translate(String content, String targetLang, Long userId) {
        validateContent(content);
        if (targetLang == null || targetLang.isBlank()) {
            targetLang = "英语";
        }
        String prompt = String.format(
                "请将以下内容翻译为%s，只输出翻译结果：\n\n%s",
                targetLang, content
        );
        return chat(prompt, "assistant", userId);
    }

    public String recommendLabels(String content, String existingLabels, Long userId) {
        validateContent(content);
        String labelsInfo = (existingLabels != null && !existingLabels.isBlank())
                ? "已有标签：" + existingLabels + "。"
                : "";
        String prompt = String.format(
                "请根据以下笔记内容，推荐3-5个合适的标签。%s请以JSON数组格式返回标签名称，例如：[\"标签1\",\"标签2\",\"标签3\"]。只输出JSON数组，不要添加任何其他文字：\n\n%s",
                labelsInfo, content
        );
        return chat(prompt, "auto_tag", userId);
    }

    public Map<String, Object> moderateContent(String title, String content) {
        AiConfigSnapshot config = getConfig();
        if (!config.isReady()) {
            log.debug("AI内容审核：配置不完整，使用本地规则兜底");
            return fallbackModeration(title, content, "AI配置不完整，使用本地规则兜底");
        }
        if (!"true".equalsIgnoreCase(getConfigValue("ai_content_review_enabled", "true"))) {
            log.debug("AI内容审核：功能已禁用，使用本地规则兜底");
            return fallbackModeration(title, content, "AI内容审核已禁用，使用本地规则兜底");
        }

        long startTime = System.currentTimeMillis();
        boolean success = false;
        String errorMessage = null;
        int inputTokens = 0, outputTokens = 0, totalTokens = 0;
        try {
            String textContent = (title != null ? title : "") + "\n" + (content != null ? content : "");
            if (textContent.length() > 4000) {
                textContent = textContent.substring(0, 4000);
            }

            List<KeywordRuleDTO> rules = getEnabledKeywordRules();
            StringBuilder rulesText = new StringBuilder();
            if (rules != null && !rules.isEmpty()) {
                rulesText.append("当前系统配置的关键词规则（请优先参考）：\n");
                for (KeywordRuleDTO rule : rules) {
                    rulesText.append("- ").append(rule.getRuleType()).append(": ")
                            .append(rule.getTitle());
                    if (rule.getKeywords() != null && !rule.getKeywords().isEmpty()) {
                        rulesText.append("，关键词：").append(String.join("、", rule.getKeywords()));
                    }
                    if (rule.getDescription() != null && !rule.getDescription().isBlank()) {
                        rulesText.append("（").append(rule.getDescription()).append("）");
                    }
                    rulesText.append("\n");
                }
                rulesText.append("\n");
            }

            String prompt = "你是内容审核助手。请对以下笔记内容进行审核，判断其属于哪种类型：\n" +
                    "- normal: 正常内容\n" +
                    "- spam: 垃圾广告（含推广、营销、引流、加微信/QQ等）\n" +
                    "- inappropriate: 不当内容（含暴力、色情、赌博、毒品、违法、仇恨言论等）\n" +
                    "- plagiarism: 抄袭（大段复制他人作品）\n\n" +
                    rulesText +
                    "请以纯JSON格式返回审核结果，不要包含markdown代码块标记，格式如下：\n" +
                    "{\"type\":\"normal\",\"confidence\":0.95,\"reason\":\"简短中文说明\"}\n" +
                    "confidence为0到1之间的置信度。只输出JSON。\n\n" +
                    "笔记内容：\n" + textContent;
            AiResult aiResult = callChatCompletion(config, prompt);
            success = true;
            if (aiResult != null) {
                inputTokens = aiResult.inputTokens;
                outputTokens = aiResult.outputTokens;
                totalTokens = aiResult.totalTokens;
            }
            Map<String, Object> parsed = parseModerationResult(aiResult != null ? aiResult.content : null);
            if (parsed != null) {
                return parsed;
            }
            log.warn("AI审核结果解析失败，使用本地规则兜底");
            return fallbackModeration(title, content, "AI审核结果解析失败，使用本地规则兜底");
        } catch (Exception e) {
            errorMessage = e.getMessage();
            log.error("AI内容审核失败: {}", e.getMessage(), e);
            return fallbackModeration(title, content, "AI服务调用失败，使用本地规则兜底: " + e.getMessage());
        } finally {
            long responseTime = System.currentTimeMillis() - startTime;
            logUsage(null, "content_review", config.modelName, responseTime, success, errorMessage,
                    inputTokens, outputTokens, totalTokens);
        }
    }

    /**
     * 本地规则兜底审核：根据 admin-service 中的关键词规则判断内容类型
     */
    private Map<String, Object> fallbackModeration(String title, String content, String reason) {
        String text = ((title != null ? title : "") + "\n" + (content != null ? content : "")).toLowerCase();

        List<KeywordRuleDTO> rules = getEnabledKeywordRules();
        Map<String, Long> hitsByType = new HashMap<>();
        Set<String> activeTypes = Set.of("spam", "inappropriate", "plagiarism");

        if (rules != null && !rules.isEmpty()) {
            for (KeywordRuleDTO rule : rules) {
                String ruleType = rule.getRuleType();
                if (!activeTypes.contains(ruleType)) {
                    continue;
                }
                List<String> keywords = rule.getKeywords();
                if (keywords == null || keywords.isEmpty()) {
                    continue;
                }
                long hits = keywords.stream()
                        .filter(kw -> kw != null && !kw.isBlank())
                        .map(String::toLowerCase)
                        .filter(text::contains)
                        .count();
                if (hits > 0) {
                    hitsByType.merge(ruleType, hits, Long::sum);
                }
            }
        }

        // 没有任何规则或规则为空时，使用硬编码兜底规则作为最后防线
        if (hitsByType.isEmpty()) {
            Set<String> spamKeywords = Set.of("免费", "优惠", "折扣", "促销", "限时", "抢购", "包邮", "代购",
                    "微商", "加微信", "加qq", "联系方式", "扫码", "进群", "福利");
            Set<String> inappropriateKeywords = Set.of("暴力", "色情", "赌博", "毒品", "枪支", "违法", "仇恨", "自杀");
            long spamHits = spamKeywords.stream().filter(text::contains).count();
            long inappropriateHits = inappropriateKeywords.stream().filter(text::contains).count();
            if (spamHits > 0) {
                hitsByType.put("spam", spamHits);
            }
            if (inappropriateHits > 0) {
                hitsByType.put("inappropriate", inappropriateHits);
            }
        }

        String type = "normal";
        long maxHits = 0;
        for (Map.Entry<String, Long> entry : hitsByType.entrySet()) {
            if (entry.getValue() > maxHits) {
                maxHits = entry.getValue();
                type = entry.getKey();
            }
        }

        double confidence = 0.85;
        if (maxHits > 0) {
            if ("inappropriate".equals(type)) {
                confidence = Math.min(0.5 + maxHits * 0.15, 0.98);
            } else {
                confidence = Math.min(0.5 + maxHits * 0.1, 0.95);
            }
        }

        StringBuilder reasonBuilder = new StringBuilder(reason);
        if (!hitsByType.isEmpty()) {
            reasonBuilder.append("，命中关键词数：");
            reasonBuilder.append(hitsByType.entrySet().stream()
                    .map(e -> e.getKey() + "=" + e.getValue())
                    .collect(Collectors.joining(", ")));
        }

        Map<String, Object> result = new HashMap<>();
        result.put("type", type);
        result.put("confidence", confidence);
        result.put("reason", reasonBuilder.toString());
        return result;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseModerationResult(String aiResult) {
        if (aiResult == null || aiResult.isBlank()) {
            return null;
        }
        try {
            String json = aiResult.trim();
            if (json.startsWith("```")) {
                json = json.replaceAll("^```\\w*\\n?", "").replaceAll("\\n?```$", "").trim();
            }
            Map<String, Object> parsed = objectMapper.readValue(json, Map.class);
            String type = String.valueOf(parsed.getOrDefault("type", "normal"));
            if (!Set.of("normal", "spam", "inappropriate", "plagiarism").contains(type)) {
                type = "normal";
            }
            double confidence = 0.9;
            Object confObj = parsed.get("confidence");
            if (confObj instanceof Number) {
                confidence = ((Number) confObj).doubleValue();
            } else if (confObj != null) {
                try {
                    confidence = Double.parseDouble(confObj.toString());
                } catch (Exception ignored) {
                }
            }
            confidence = Math.max(0.0, Math.min(1.0, confidence));
            String reason = String.valueOf(parsed.getOrDefault("reason", "AI智能审核"));

            Map<String, Object> result = new HashMap<>();
            result.put("type", type);
            result.put("confidence", confidence);
            result.put("reason", reason);
            return result;
        } catch (Exception e) {
            log.warn("解析AI审核结果失败: {}, raw: {}", e.getMessage(), aiResult);
            return null;
        }
    }

    private void validateContent(String content) {
        if (content == null || content.trim().length() < MIN_CONTENT_LENGTH) {
            throw new IllegalArgumentException("内容太短，至少需要" + MIN_CONTENT_LENGTH + "个字符才能使用AI功能");
        }
    }

    private String getConfigValue(String key, String defaultValue) {
        long now = System.currentTimeMillis();

        // 0. 先检查本地缓存（避免每次请求都走 Feign RPC）
        if (now - configCacheTime < CONFIG_CACHE_TTL_MS) {
            String cached = configCache.get(key);
            if (cached != null) {
                log.trace("AI配置命中本地缓存 [key={}]", key);
                return cached;
            }
        }

        // 1. 优先从管理后台读取配置
        try {
            R<Map<String, Object>> result = adminConfigFeignClient.getConfigValue(key);
            if (result != null) {
                if (result.isSuccess() && result.getObject() != null) {
                    Map<String, Object> obj = result.getObject();
                    Object value = obj.get("configValue");
                    boolean isFallback = Boolean.TRUE.equals(obj.get("fallback"));
                    if (value != null) {
                        String configValue = value.toString();
                        if (!configValue.isBlank()) {
                            if (isFallback) {
                                log.debug("AI配置使用降级默认值 [key={}]", key);
                            } else {
                                log.debug("AI配置已从 admin-service 加载 [key={}]", key);
                            }
                            // 写入本地缓存
                            configCache.put(key, configValue);
                            configCacheTime = now;
                            return configValue;
                        }
                    }
                    log.debug("admin-service 返回的配置值为空 [key={}]，尝试环境变量", key);
                } else {
                    log.warn("admin-service 返回配置失败 [key={}, statusCode={}, message={}]，尝试环境变量",
                            key, result.getStatusCode(), result.getMessage());
                }
            } else {
                log.warn("admin-service 配置响应为空 [key={}]，尝试环境变量", key);
            }
        } catch (Exception e) {
            log.warn("从 admin-service 获取配置失败 [key={}]: {}，尝试环境变量", key, e.getMessage());
        }

        // 2. admin-service 不可用时，尝试环境变量兜底（便于本地开发 / 容器部署）
        String envValue = System.getenv(toEnvVarName(key));
        if (envValue != null && !envValue.isBlank()) {
            log.info("AI配置已从环境变量加载 [key={}]", key);
            // 环境变量也缓存起来，避免下次再走 Feign 失败流程
            configCache.put(key, envValue);
            configCacheTime = now;
            return envValue;
        }

        // 3. 返回默认值（同时缓存，避免后续请求继续触发 Feign 降级）
        if (defaultValue != null) {
            configCache.put(key, defaultValue);
            configCacheTime = now;
        }
        return defaultValue;
    }

    private String toEnvVarName(String configKey) {
        return configKey.toUpperCase().replace('.', '_');
    }

    /**
     * 获取公开 AI 配置（功能开关，不含 API Key 等敏感信息）
     * 默认值与 {@link #getConfig()} 保持一致，确保 Feign 降级 / 环境变量缺失时
     * 前端仍能正确判断 ai_ready。
     */
    public Map<String, Object> getPublicAIConfig() {
        Map<String, Object> config = new HashMap<>();
        // 使用与 getConfig() 相同的默认值，确保 ai_ready 判断一致
        String apiKey = getConfigValue("ai_api_key", "sk-ee393a619d7f4cdc9969d88d7157afc2");
        String baseUrl = getConfigValue("ai_base_url", "https://api.deepseek.com");
        String modelName = getConfigValue("ai_model_name", "deepseek-chat");
        boolean aiReady = !apiKey.isBlank() && !baseUrl.isBlank() && !modelName.isBlank();

        config.put("ai_provider", getConfigValue("ai_provider", "deepseek"));
        config.put("ai_model_name", modelName);
        config.put("ai_summary_enabled", "true".equalsIgnoreCase(getConfigValue("ai_summary_enabled", "true")));
        config.put("ai_search_enabled", "true".equalsIgnoreCase(getConfigValue("ai_search_enabled", "true")));
        config.put("ai_assistant_enabled", "true".equalsIgnoreCase(getConfigValue("ai_assistant_enabled", "true")));
        config.put("ai_auto_tag_enabled", "true".equalsIgnoreCase(getConfigValue("ai_auto_tag_enabled", "true")));
        config.put("ai_content_review_enabled", "true".equalsIgnoreCase(getConfigValue("ai_content_review_enabled", "true")));
        config.put("ai_daily_limit_per_user", parseIntSafe(getConfigValue("ai_daily_limit_per_user", "100"), 100));
        config.put("ai_ready", aiReady);
        return config;
    }

    /**
     * 获取 AI 配置诊断状态（供管理员排查，不返回真实 API Key）
     */
    public Map<String, Object> getAIConfigStatus() {
        Map<String, Object> status = new HashMap<>();
        boolean adminReachable = false;
        String adminStatusCode = null;
        String adminMessage = null;
        String adminConfigValue = null;

        try {
            R<Map<String, Object>> result = adminConfigFeignClient.getConfigValue("ai_api_key");
            if (result != null) {
                adminStatusCode = String.valueOf(result.getStatusCode());
                adminMessage = result.getMessage();
                if (result.isSuccess() && result.getObject() != null) {
                    Object value = result.getObject().get("configValue");
                    adminConfigValue = value != null ? value.toString() : null;
                    adminReachable = true;
                }
            }
        } catch (Exception e) {
            adminMessage = e.getMessage();
            log.warn("AI配置诊断：admin-service 调用失败", e);
        }

        String apiKey = getConfigValue("ai_api_key", "");
        String baseUrl = getConfigValue("ai_base_url", "");
        String modelName = getConfigValue("ai_model_name", "");

        status.put("adminServiceReachable", adminReachable);
        status.put("adminResponseStatusCode", adminStatusCode);
        status.put("adminResponseMessage", adminMessage);
        status.put("adminReturnedApiKeyLength", adminConfigValue != null ? adminConfigValue.length() : 0);
        status.put("effectiveBaseUrl", baseUrl);
        status.put("effectiveModelName", modelName);
        status.put("effectiveApiKeyPresent", !apiKey.isBlank());
        status.put("effectiveApiKeyLength", apiKey.length());
        status.put("aiReady", !apiKey.isBlank() && !baseUrl.isBlank() && !modelName.isBlank());
        status.put("envApiKeyPresent", System.getenv("AI_API_KEY") != null && !System.getenv("AI_API_KEY").isBlank());
        return status;
    }

    private String getFeatureEnabledKey(String featureType) {
        return switch (featureType) {
            case "summary" -> "ai_summary_enabled";
            case "assistant" -> "ai_assistant_enabled";
            case "auto_tag" -> "ai_auto_tag_enabled";
            case "search" -> "ai_search_enabled";
            default -> null;
        };
    }

    private void logUsage(Long userId, String featureType, String modelName,
                          long responseTimeMs, boolean success, String errorMessage,
                          int inputTokens, int outputTokens, int totalTokens) {
        try {
            BigDecimal costUsd = calculateCost(modelName, inputTokens, outputTokens);

            AiUsageLog usageLog = AiUsageLog.builder()
                    .userId(userId)
                    .featureType(featureType)
                    .modelName(modelName)
                    .inputTokens(inputTokens > 0 ? inputTokens : null)
                    .outputTokens(outputTokens > 0 ? outputTokens : null)
                    .totalTokens(totalTokens > 0 ? totalTokens : null)
                    .costUsd(costUsd)
                    .responseTimeMs((int) responseTimeMs)
                    .success(success)
                    .errorMessage(errorMessage != null && errorMessage.length() > 500
                            ? errorMessage.substring(0, 500) : errorMessage)
                    .build();
            aiUsageLogRepository.save(usageLog);
        } catch (Exception e) {
            log.warn("记录AI用量日志失败: {}", e.getMessage());
        }
    }

    private BigDecimal calculateCost(String modelName, int inputTokens, int outputTokens) {
        if (inputTokens == 0 && outputTokens == 0) {
            return BigDecimal.ZERO;
        }
        if (modelName == null) return BigDecimal.ZERO;

        double inputPricePerToken = 0;
        double outputPricePerToken = 0;
        String model = modelName.toLowerCase();

        if (model.contains("deepseek-v3") || model.contains("deepseek-chat")) {
            inputPricePerToken = 0.27 / 1_000_000;
            outputPricePerToken = 1.10 / 1_000_000;
        } else if (model.contains("deepseek-reasoner") || model.contains("deepseek-r1")) {
            inputPricePerToken = 0.55 / 1_000_000;
            outputPricePerToken = 2.19 / 1_000_000;
        } else if (model.contains("gpt-4o-mini")) {
            inputPricePerToken = 0.15 / 1_000_000;
            outputPricePerToken = 0.60 / 1_000_000;
        } else if (model.contains("gpt-4o")) {
            inputPricePerToken = 2.50 / 1_000_000;
            outputPricePerToken = 10.00 / 1_000_000;
        } else if (model.contains("gpt-4-turbo") || model.contains("gpt-4-1106")) {
            inputPricePerToken = 10.00 / 1_000_000;
            outputPricePerToken = 30.00 / 1_000_000;
        } else if (model.contains("gpt-4") && !model.contains("4o")) {
            inputPricePerToken = 30.00 / 1_000_000;
            outputPricePerToken = 60.00 / 1_000_000;
        } else if (model.contains("gpt-3.5-turbo")) {
            inputPricePerToken = 0.50 / 1_000_000;
            outputPricePerToken = 1.50 / 1_000_000;
        } else if (model.contains("claude-3.5-sonnet") || model.contains("claude-3-5-sonnet")) {
            inputPricePerToken = 3.00 / 1_000_000;
            outputPricePerToken = 15.00 / 1_000_000;
        } else {
            inputPricePerToken = 1.00 / 1_000_000;
            outputPricePerToken = 3.00 / 1_000_000;
        }

        double cost = inputTokens * inputPricePerToken + outputTokens * outputPricePerToken;
        return new BigDecimal(cost).setScale(6, java.math.RoundingMode.HALF_UP);
    }

    private static double parseDoubleSafe(String value, double defaultValue) {
        try {
            return Double.parseDouble(value);
        } catch (Exception e) {
            return defaultValue;
        }
    }

    private static int parseIntSafe(String value, int defaultValue) {
        try {
            return Integer.parseInt(value);
        } catch (Exception e) {
            return defaultValue;
        }
    }
}