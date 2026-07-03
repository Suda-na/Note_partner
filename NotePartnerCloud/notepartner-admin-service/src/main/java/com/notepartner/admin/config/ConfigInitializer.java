package com.notepartner.admin.config;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import com.notepartner.admin.entity.SystemConfig;
import com.notepartner.admin.repository.SystemConfigRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 系统配置初始化器
 * 应用启动时检查并补齐默认配置，确保管理端设置页面始终有数据展示。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ConfigInitializer implements CommandLineRunner {

    private final SystemConfigRepository configRepository;

    private static final Map<String, String> DEFAULT_CONFIGS = new LinkedHashMap<>();

    static {
        DEFAULT_CONFIGS.put("site_name", "NotePartner");
        DEFAULT_CONFIGS.put("site_description", "协作式笔记管理系统");
        DEFAULT_CONFIGS.put("allow_registration", "true");
        DEFAULT_CONFIGS.put("require_approval", "false");
        DEFAULT_CONFIGS.put("max_notes_per_user", "1000");
        DEFAULT_CONFIGS.put("max_upload_size", "10485760");
        DEFAULT_CONFIGS.put("session_timeout", "36000");

        // AI 功能配置（启动时初始化占位，管理员需在后台填写真实 API Key 后启用）
        DEFAULT_CONFIGS.put("ai_provider", "deepseek");
        DEFAULT_CONFIGS.put("ai_base_url", "https://api.deepseek.com");
        DEFAULT_CONFIGS.put("ai_api_key", "");
        DEFAULT_CONFIGS.put("ai_model_name", "deepseek-chat");
        DEFAULT_CONFIGS.put("ai_temperature", "0.7");
        DEFAULT_CONFIGS.put("ai_max_tokens", "2048");
        DEFAULT_CONFIGS.put("ai_summary_enabled", "true");
        DEFAULT_CONFIGS.put("ai_search_enabled", "true");
        DEFAULT_CONFIGS.put("ai_assistant_enabled", "true");
        DEFAULT_CONFIGS.put("ai_auto_tag_enabled", "true");
        DEFAULT_CONFIGS.put("ai_daily_limit_per_user", "100");
        DEFAULT_CONFIGS.put("ai_content_review_enabled", "false");
    }

    @Override
    public void run(String... args) {
        for (Map.Entry<String, String> entry : DEFAULT_CONFIGS.entrySet()) {
            String key = entry.getKey();
            String value = entry.getValue();
            configRepository.findByConfigKey(key).ifPresentOrElse(
                    existing -> log.debug("系统配置已存在: {} = {}", key, existing.getConfigValue()),
                    () -> {
                        SystemConfig config = SystemConfig.builder()
                                .configKey(key)
                                .configValue(value)
                                .description(getDescription(key))
                                .build();
                        configRepository.save(config);
                        log.info("初始化系统配置: {} = {}", key, value);
                    }
            );
        }
    }

    private String getDescription(String key) {
        return switch (key) {
            case "site_name" -> "站点名称";
            case "site_description" -> "站点描述";
            case "allow_registration" -> "是否允许注册";
            case "require_approval" -> "新用户注册是否需要管理员审批";
            case "max_notes_per_user" -> "每用户最大笔记数";
            case "max_upload_size" -> "最大上传文件大小(字节)";
            case "session_timeout" -> "会话超时时间(秒)";
            case "ai_provider" -> "AI 服务商";
            case "ai_base_url" -> "AI API 基础地址";
            case "ai_api_key" -> "AI API 密钥（敏感信息，仅管理员可见）";
            case "ai_model_name" -> "AI 模型名称";
            case "ai_temperature" -> "AI 生成温度(0-2)";
            case "ai_max_tokens" -> "AI 最大输出 Token 数";
            case "ai_summary_enabled" -> "是否启用 AI 智能摘要";
            case "ai_search_enabled" -> "是否启用 AI 语义搜索";
            case "ai_assistant_enabled" -> "是否启用 AI 写作助手";
            case "ai_auto_tag_enabled" -> "是否启用 AI 自动标签推荐";
            case "ai_daily_limit_per_user" -> "每用户每日 AI 调用上限";
            case "ai_content_review_enabled" -> "是否启用 AI 内容审核";
            default -> "";
        };
    }
}
