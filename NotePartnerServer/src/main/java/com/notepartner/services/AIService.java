package com.notepartner.services;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;

import com.notepartner.entities.AiUsageLog;
import com.notepartner.entities.SystemConfig;
import com.notepartner.entities.User;
import com.notepartner.repositories.AiUsageLogRepository;
import com.notepartner.repositories.SystemConfigRepository;
import com.notepartner.repositories.UserRepository;

import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * AI 智能功能服务
 * 提供摘要生成、润色、扩写、精简、续写、翻译、标签推荐等功能
 * 集成用量记录到 AiUsageLog 表
 *
 * 配置从数据库 system_config 表动态读取，管理后台修改后即时生效（无需重启）。
 * 不再依赖 Spring AI 的 ChatClient，直接用 RestClient 调用 OpenAI 兼容 API，
 * 彻底避免 Spring AI 版本与 DeepSeek 响应格式的反序列化兼容问题。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AIService {

    private final AiUsageLogRepository aiUsageLogRepository;
    private final SystemConfigRepository systemConfigRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    private static final int MIN_CONTENT_LENGTH = 20;
    private static final String DEFAULT_SYSTEM_PROMPT =
            "你是NotePartner笔记助手，帮助用户管理和理解笔记内容。回复简洁专业，使用中文回答。";

    /** 配置缓存 TTL（毫秒），1 分钟内复用缓存避免每次调用都查库 */
    private static final long CONFIG_CACHE_TTL_MS = 60_000L;

    /** 配置缓存（双重检查锁保护） */
    private volatile AiConfigSnapshot configCache;
    private volatile long configCacheTime;

    /** AI 运行时配置快照 */
    private static final class AiConfigSnapshot {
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

    /**
     * 获取 AI 配置（带缓存）
     * 缓存过期后自动从数据库刷新，实现管理后台改配置即时生效
     */
    private AiConfigSnapshot getConfig() {
        AiConfigSnapshot cache = this.configCache;
        if (cache != null && (System.currentTimeMillis() - configCacheTime) < CONFIG_CACHE_TTL_MS) {
            return cache;
        }
        synchronized (this) {
            if (configCache != null && (System.currentTimeMillis() - configCacheTime) < CONFIG_CACHE_TTL_MS) {
                return configCache;
            }
            AiConfigSnapshot snapshot = new AiConfigSnapshot(
                    getConfigValue("ai_api_key", ""),
                    getConfigValue("ai_base_url", "https://api.deepseek.com"),
                    getConfigValue("ai_model_name", "deepseek-chat"),
                    parseDoubleSafe(getConfigValue("ai_temperature", "0.7"), 0.7),
                    parseIntSafe(getConfigValue("ai_max_tokens", "2000"), 2000)
            );
            this.configCache = snapshot;
            this.configCacheTime = System.currentTimeMillis();
            return snapshot;
        }
    }

    /**
     * 通用 AI 调用方法
     * 从数据库读取动态配置，调用 AI 接口，记录用量日志
     */
    public String chat(String prompt, String featureType) {
        long startTime = System.currentTimeMillis();
        Long userId = getCurrentUserId();
        AiConfigSnapshot config = getConfig();
        boolean success = false;
        String errorMessage = null;
        String result = "";
        int inputTokens = 0, outputTokens = 0, totalTokens = 0;

        try {
            // 校验配置完整性
            if (!config.isReady()) {
                throw new IllegalStateException("AI配置不完整，请在管理后台配置 API Key、Base URL 和模型名称");
            }

            // 检查功能是否启用
            String enabledKey = getFeatureEnabledKey(featureType);
            if (enabledKey != null) {
                String enabled = getConfigValue(enabledKey, "true");
                if (!"true".equalsIgnoreCase(enabled)) {
                    throw new IllegalStateException("该AI功能已禁用，请联系管理员开启");
                }
            }

            // 检查每日用量限制
            String dailyLimitStr = getConfigValue("ai_daily_limit_per_user", "50");
            int dailyLimit = parseIntSafe(dailyLimitStr, 50);
            if (userId != null && dailyLimit > 0) {
                LocalDateTime todayStart = LocalDate.now().atStartOfDay();
                long todayCount = aiUsageLogRepository.findByUserId(userId).stream()
                        .filter(l -> l.getCreatedAt() != null && l.getCreatedAt().isAfter(todayStart) && l.getSuccess() == Boolean.TRUE)
                        .count();
                if (todayCount >= dailyLimit) {
                    throw new IllegalStateException("今日AI功能使用次数已达上限(" + dailyLimit + "次)，请明天再试");
                }
            }

            // 调用 AI（直接调用 OpenAI 兼容 API）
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

    /**
     * AI调用结果，包含内容和token使用量
     */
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

    /**
     * 调用 OpenAI 兼容的 Chat Completions API（DeepSeek 等）
     * 使用 RestClient 直接发起请求，完全使用数据库动态配置
     * 返回 AiResult，包含内容和 token 使用量
     */
    @SuppressWarnings("unchecked")
    private AiResult callChatCompletion(AiConfigSnapshot config, String userPrompt) {
        // 统一处理 baseUrl 末尾斜杠
        String base = config.baseUrl.endsWith("/")
                ? config.baseUrl.substring(0, config.baseUrl.length() - 1)
                : config.baseUrl;

        // 构建请求体（OpenAI 兼容格式）
        Map<String, Object> requestBody = Map.of(
                "model", config.modelName,
                "messages", List.of(
                        Map.of("role", "system", "content", DEFAULT_SYSTEM_PROMPT),
                        Map.of("role", "user", "content", userPrompt)
                ),
                "temperature", config.temperature,
                "max_tokens", config.maxTokens
        );

        // 构建 RestClient（设置超时）
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10_000);  // 10 秒连接超时
        factory.setReadTimeout(60_000);     // 60 秒读取超时

        RestClient restClient = RestClient.builder()
                .baseUrl(base)
                .requestFactory(factory)
                .build();

        try {
            Map<String, Object> response = restClient.post()
                    .uri("/v1/chat/completions")
                    .header("Authorization", "Bearer " + config.apiKey)
                    .header("Content-Type", "application/json")
                    .body(requestBody)
                    .retrieve()
                    .body(Map.class);

            if (response == null) {
                throw new RuntimeException("AI API 返回空响应");
            }

            // 解析响应：choices[0].message.content
            List<Map<String, Object>> choices = (List<Map<String, Object>>) response.get("choices");
            if (choices == null || choices.isEmpty()) {
                Object error = response.get("error");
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

            // 提取 usage 信息（OpenAI 标准格式）
            int inputTokens = 0, outputTokens = 0, totalTokens = 0;
            Map<String, Object> usage = (Map<String, Object>) response.get("usage");
            if (usage != null) {
                inputTokens = parseIntSafe(usage.get("prompt_tokens"), 0);
                outputTokens = parseIntSafe(usage.get("completion_tokens"), 0);
                totalTokens = parseIntSafe(usage.get("total_tokens"), 0);
            }

            String resultContent = content != null ? content.toString() : "";
            return new AiResult(resultContent, inputTokens, outputTokens, totalTokens);
        } catch (HttpClientErrorException e) {
            String body = e.getResponseBodyAsString();
            log.error("AI API 客户端错误 [status={}]: {}", e.getStatusCode(), body);
            throw new RuntimeException("AI API 调用失败(" + e.getStatusCode().value() + "): " + body, e);
        } catch (HttpServerErrorException e) {
            String body = e.getResponseBodyAsString();
            log.error("AI API 服务器错误 [status={}]: {}", e.getStatusCode(), body);
            throw new RuntimeException("AI API 服务器错误(" + e.getStatusCode().value() + "): " + body, e);
        }
    }

    /**
     * 安全解析 Object 为 int
     */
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

    /**
     * 生成笔记摘要
     */
    public String generateSummary(String content, Integer maxLength) {
        validateContent(content);
        int targetLength = maxLength != null && maxLength > 0 ? maxLength : 200;
        String prompt = String.format(
                "请为以下笔记内容生成一段简洁的摘要，不超过%d个字。只输出摘要文本，不要添加任何前缀或说明：\n\n%s",
                targetLength, content
        );
        return chat(prompt, "summary");
    }

    /**
     * 润色内容
     */
    public String polish(String content) {
        validateContent(content);
        String prompt = String.format(
                "请对以下文本进行润色，改善语言表达，使其更加流畅、专业，但保持原意不变。只输出润色后的文本：\n\n%s",
                content
        );
        return chat(prompt, "assistant");
    }

    /**
     * 扩写内容
     */
    public String expand(String content) {
        validateContent(content);
        String prompt = String.format(
                "请在保持核心观点的基础上，对以下内容进行扩写，增加细节和论据支撑。只输出扩写后的文本：\n\n%s",
                content
        );
        return chat(prompt, "assistant");
    }

    /**
     * 精简内容
     */
    public String condense(String content) {
        validateContent(content);
        String prompt = String.format(
                "请精简以下内容，去除冗余信息，保留关键要点。只输出精简后的文本：\n\n%s",
                content
        );
        return chat(prompt, "assistant");
    }

    /**
     * 续写内容
     */
    public String continueWriting(String content) {
        validateContent(content);
        String prompt = String.format(
                "请根据以下内容，续写一段文字，保持风格和主题一致。只输出续写的内容：\n\n%s",
                content
        );
        return chat(prompt, "assistant");
    }

    /**
     * 翻译内容
     */
    public String translate(String content, String targetLang) {
        validateContent(content);
        if (targetLang == null || targetLang.isBlank()) {
            targetLang = "英语";
        }
        String prompt = String.format(
                "请将以下内容翻译为%s，只输出翻译结果：\n\n%s",
                targetLang, content
        );
        return chat(prompt, "assistant");
    }

    /**
     * 推荐标签
     */
    public String recommendLabels(String content, String existingLabels) {
        validateContent(content);
        String labelsInfo = (existingLabels != null && !existingLabels.isBlank())
                ? "已有标签：" + existingLabels + "。"
                : "";
        String prompt = String.format(
                "请根据以下笔记内容，推荐3-5个合适的标签。%s请以JSON数组格式返回标签名称，例如：[\"标签1\",\"标签2\",\"标签3\"]。只输出JSON数组，不要添加任何其他文字：\n\n%s",
                labelsInfo, content
        );
        return chat(prompt, "auto_tag");
    }

    // ==================== 辅助方法 ====================

    /**
     * AI 内容审核（管理端）
     * <p>
     * 对笔记内容进行智能审核，返回审核类型、置信度和原因。
     * 此方法为管理员操作，不占用用户每日AI配额。
     *
     * @param title   笔记标题
     * @param content 笔记内容
     * @return 审核结果 Map：{type, confidence, reason}；AI未配置/未启用/调用失败时返回 null
     */
    public Map<String, Object> moderateContent(String title, String content) {
        AiConfigSnapshot config = getConfig();
        if (!config.isReady()) {
            log.debug("AI内容审核跳过：AI配置不完整");
            return null;
        }
        if (!"true".equalsIgnoreCase(getConfigValue("ai_content_review_enabled", "true"))) {
            log.debug("AI内容审核跳过：内容审核功能已禁用");
            return null;
        }

        long startTime = System.currentTimeMillis();
        boolean success = false;
        String errorMessage = null;
        int inputTokens = 0, outputTokens = 0, totalTokens = 0;
        try {
            String textContent = (title != null ? title : "") + "\n" + (content != null ? content : "");
            // 限制内容长度，避免超出模型上下文
            if (textContent.length() > 4000) {
                textContent = textContent.substring(0, 4000);
            }
            String prompt = "你是内容审核助手。请对以下笔记内容进行审核，判断其属于哪种类型：\n" +
                    "- normal: 正常内容\n" +
                    "- spam: 垃圾广告（含推广、营销、引流、加微信/QQ等）\n" +
                    "- inappropriate: 不当内容（含暴力、色情、赌博、毒品、违法、仇恨言论等）\n" +
                    "- plagiarism: 抄袭（大段复制他人作品）\n\n" +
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
            return parseModerationResult(aiResult != null ? aiResult.content : null);
        } catch (Exception e) {
            errorMessage = e.getMessage();
            log.error("AI内容审核失败: {}", e.getMessage(), e);
            return null;
        } finally {
            long responseTime = System.currentTimeMillis() - startTime;
            logUsage(0L, "content_review", config.modelName, responseTime, success, errorMessage,
                    inputTokens, outputTokens, totalTokens);
        }
    }

    /**
     * 解析AI审核结果（JSON字符串 → Map）
     */
    @SuppressWarnings("unchecked")
    private Map<String, Object> parseModerationResult(String aiResult) {
        if (aiResult == null || aiResult.isBlank()) {
            return null;
        }
        try {
            // 去除可能的markdown代码块标记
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

    private Long getCurrentUserId() {
        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication != null && authentication.isAuthenticated()) {
                String email = authentication.getName();
                return userRepository.findByEmail(email)
                        .map(User::getId)
                        .orElse(null);
            }
        } catch (Exception e) {
            log.warn("获取当前用户ID失败: {}", e.getMessage());
        }
        return null;
    }

    private String getConfigValue(String key, String defaultValue) {
        return systemConfigRepository.findByConfigKey(key)
                .map(SystemConfig::getConfigValue)
                .orElse(defaultValue);
    }

    private String getFeatureEnabledKey(String featureType) {
        return switch (featureType) {
            case "summary" -> "ai_summary_enabled";
            case "assistant" -> "ai_assistant_enabled";
            case "auto_tag" -> "ai_auto_tag_enabled";
            default -> null;
        };
    }

    private void logUsage(Long userId, String featureType, String modelName,
                          long responseTimeMs, boolean success, String errorMessage,
                          int inputTokens, int outputTokens, int totalTokens) {
        try {
            // 根据模型计算成本（美元），基于常见AI模型定价
            java.math.BigDecimal costUsd = calculateCost(modelName, inputTokens, outputTokens);

            AiUsageLog usageLog = AiUsageLog.builder()
                    .userId(userId != null ? userId : 0L)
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

    /**
     * 根据模型和token使用量计算成本（美元）
     * 定价基于各AI服务商公开价格
     */
    private java.math.BigDecimal calculateCost(String modelName, int inputTokens, int outputTokens) {
        if (inputTokens == 0 && outputTokens == 0) {
            return java.math.BigDecimal.ZERO;
        }

        double inputPricePerToken = 0;
        double outputPricePerToken = 0;

        if (modelName == null) {
            return java.math.BigDecimal.ZERO;
        }

        String model = modelName.toLowerCase();

        // DeepSeek 系列（价格极具竞争力）
        if (model.contains("deepseek-v3") || model.contains("deepseek-chat")) {
            inputPricePerToken = 0.27 / 1_000_000;   // $0.27/M input tokens
            outputPricePerToken = 1.10 / 1_000_000;   // $1.10/M output tokens
        } else if (model.contains("deepseek-reasoner") || model.contains("deepseek-r1")) {
            inputPricePerToken = 0.55 / 1_000_000;    // $0.55/M input tokens
            outputPricePerToken = 2.19 / 1_000_000;   // $2.19/M output tokens
        }
        // OpenAI GPT-4o 系列
        else if (model.contains("gpt-4o-mini")) {
            inputPricePerToken = 0.15 / 1_000_000;    // $0.15/M input tokens
            outputPricePerToken = 0.60 / 1_000_000;   // $0.60/M output tokens
        } else if (model.contains("gpt-4o")) {
            inputPricePerToken = 2.50 / 1_000_000;    // $2.50/M input tokens
            outputPricePerToken = 10.00 / 1_000_000;  // $10.00/M output tokens
        } else if (model.contains("gpt-4-turbo") || model.contains("gpt-4-1106")) {
            inputPricePerToken = 10.00 / 1_000_000;   // $10.00/M input tokens
            outputPricePerToken = 30.00 / 1_000_000;  // $30.00/M output tokens
        } else if (model.contains("gpt-4") && !model.contains("4o")) {
            inputPricePerToken = 30.00 / 1_000_000;   // $30.00/M input tokens
            outputPricePerToken = 60.00 / 1_000_000;  // $60.00/M output tokens
        } else if (model.contains("gpt-3.5-turbo")) {
            inputPricePerToken = 0.50 / 1_000_000;    // $0.50/M input tokens
            outputPricePerToken = 1.50 / 1_000_000;   // $1.50/M output tokens
        }
        // Claude 系列
        else if (model.contains("claude-3.5-sonnet") || model.contains("claude-3-5-sonnet")) {
            inputPricePerToken = 3.00 / 1_000_000;    // $3.00/M input tokens
            outputPricePerToken = 15.00 / 1_000_000;  // $15.00/M output tokens
        } else if (model.contains("claude-3-haiku") || model.contains("claude-3-5-haiku")) {
            inputPricePerToken = 0.80 / 1_000_000;    // $0.80/M input tokens
            outputPricePerToken = 4.00 / 1_000_000;   // $4.00/M output tokens
        } else if (model.contains("claude-3-opus")) {
            inputPricePerToken = 15.00 / 1_000_000;   // $15.00/M input tokens
            outputPricePerToken = 75.00 / 1_000_000;  // $75.00/M output tokens
        }
        // 通义千问系列
        else if (model.contains("qwen-turbo")) {
            inputPricePerToken = 0.30 / 1_000_000;    // ¥0.002/千tokens ≈ $0.30/M
            outputPricePerToken = 0.60 / 1_000_000;
        } else if (model.contains("qwen-plus")) {
            inputPricePerToken = 0.80 / 1_000_000;
            outputPricePerToken = 2.00 / 1_000_000;
        } else if (model.contains("qwen-max")) {
            inputPricePerToken = 2.00 / 1_000_000;
            outputPricePerToken = 6.00 / 1_000_000;
        }
        // GLM 系列
        else if (model.contains("glm-4")) {
            inputPricePerToken = 0.70 / 1_000_000;    // ¥5/百万tokens ≈ $0.70/M
            outputPricePerToken = 1.40 / 1_000_000;
        } else if (model.contains("glm-3")) {
            inputPricePerToken = 0.35 / 1_000_000;
            outputPricePerToken = 0.70 / 1_000_000;
        }
        // 未知模型使用默认估计价格
        else {
            inputPricePerToken = 1.00 / 1_000_000;    // 默认 $1.00/M
            outputPricePerToken = 3.00 / 1_000_000;   // 默认 $3.00/M
        }

        double cost = inputTokens * inputPricePerToken + outputTokens * outputPricePerToken;
        return new java.math.BigDecimal(cost).setScale(6, java.math.RoundingMode.HALF_UP);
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
