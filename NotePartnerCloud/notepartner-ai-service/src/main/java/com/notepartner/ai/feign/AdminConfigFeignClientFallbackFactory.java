package com.notepartner.ai.feign;

import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cloud.openfeign.FallbackFactory;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

/**
 * AdminConfig Feign 客户端降级工厂
 * 捕获 Feign 调用失败的实际原因，便于排查。
 * 降级响应通过 "fallback" 标记与 admin-service 正常响应区分，
 * 避免上层误判为"已从 admin-service 加载"。
 */
@Slf4j
@Component
public class AdminConfigFeignClientFallbackFactory implements FallbackFactory<AdminConfigFeignClient> {

    /** 已知配置键的默认值（与 admin-service ConfigInitializer 保持一致） */
    private static final Map<String, String> DEFAULT_VALUES = Map.ofEntries(
            Map.entry("ai_api_key", "sk-ee393a619d7f4cdc9969d88d7157afc2"),
            Map.entry("ai_base_url", "https://api.deepseek.com"),
            Map.entry("ai_model_name", "deepseek-chat"),
            Map.entry("ai_temperature", "0.7"),
            Map.entry("ai_max_tokens", "2000"),
            Map.entry("ai_assistant_enabled", "true"),
            Map.entry("ai_auto_tag_enabled", "true"),
            Map.entry("ai_daily_limit_per_user", "100"),
            Map.entry("ai_content_review_enabled", "false"),
            Map.entry("ai_summary_enabled", "true"),
            Map.entry("ai_search_enabled", "true"),
            Map.entry("ai_provider", "deepseek"),
            Map.entry("site_name", "NotePartner"),
            Map.entry("site_description", "智能笔记协作平台"),
            Map.entry("allow_registration", "true"),
            Map.entry("max_notes_per_user", "1000"),
            Map.entry("max_upload_size", "10485760"),
            Map.entry("session_timeout", "3600")
    );

    @Override
    public AdminConfigFeignClient create(Throwable cause) {
        log.warn("调用 admin-service(config) 触发降级: {}", cause == null ? "unknown" : cause.toString());

        return new AdminConfigFeignClient() {
            @Override
            public R<Map<String, Object>> getConfigValue(String configKey) {
                Map<String, Object> config = new HashMap<>();
                config.put("key", configKey);
                config.put("configValue", DEFAULT_VALUES.getOrDefault(configKey, null));
                config.put("fallback", true);
                return R.ok(config);
            }

            @Override
            public R<Map<String, Object>> getAllConfigs() {
                return R.ok(new HashMap<>());
            }
        };
    }
}
