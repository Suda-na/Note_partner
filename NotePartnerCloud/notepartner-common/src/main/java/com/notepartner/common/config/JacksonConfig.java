package com.notepartner.common.config;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.fasterxml.jackson.datatype.jsr310.deser.LocalDateTimeDeserializer;

import java.io.IOException;

/**
 * Jackson 序列化/反序列化配置（基础配置，所有服务共享）
 * - 宽容的 LocalDateTime 反序列化（空字符串 → null）
 * - Java 时间模块支持
 *
 * <p>Spring Data {@code Page} 接口反序列化支持见 {@link FeignPageJacksonConfig}，
 * 该配置仅在 classpath 上存在 {@code spring-data-commons} 时才加载，
 * 避免没有 JPA 的服务（如 gateway）加载失败。</p>
 */
@Configuration
public class JacksonConfig {

    @Bean
    public Jackson2ObjectMapperBuilderCustomizer jsonCustomizer() {
        return builder -> builder.modulesToInstall(
                createLenientJavaTimeModule()
        );
    }

    /**
     * 创建宽容的 JavaTimeModule：空字符串转为 null，避免前端发送 "" 导致反序列化失败
     */
    private JavaTimeModule createLenientJavaTimeModule() {
        JavaTimeModule module = new JavaTimeModule();
        module.addDeserializer(LocalDateTime.class, new LenientLocalDateTimeDeserializer());
        return module;
    }

    /**
     * 自定义 LocalDateTime 反序列化器：
     * - 空字符串 → null
     * - 其他情况委托给标准 LocalDateTimeDeserializer
     */
    static class LenientLocalDateTimeDeserializer extends JsonDeserializer<LocalDateTime> {
        private final LocalDateTimeDeserializer defaultDeserializer = new LocalDateTimeDeserializer(
                DateTimeFormatter.ISO_LOCAL_DATE_TIME);

        @Override
        public LocalDateTime deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
            String value = p.getValueAsString();
            if (value == null || value.trim().isEmpty()) {
                return null;
            }
            return defaultDeserializer.deserialize(p, ctxt);
        }
    }
}
