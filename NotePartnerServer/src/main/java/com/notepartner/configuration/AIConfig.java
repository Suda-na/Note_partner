package com.notepartner.configuration;

import org.springframework.context.annotation.Configuration;

/**
 * AI 功能配置类
 *
 * AI 调用配置（api key、base url、model、temperature、max_tokens）已改为
 * 从数据库 system_config 表动态读取，见 AIService.getConfig()。
 * 管理后台修改配置后即时生效，无需重启应用。
 *
 * 本类保留用于未来扩展 AI 相关的 Spring Bean 配置。
 */
@Configuration
public class AIConfig {
}
