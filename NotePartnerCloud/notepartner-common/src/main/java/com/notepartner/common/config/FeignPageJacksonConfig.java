package com.notepartner.common.config;

import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.module.SimpleModule;

/**
 * Spring Data {@code Page} Jackson 序列化/反序列化支持配置。
 *
 * <p>仅当 classpath 上存在 Spring Data {@link Page} 类时才加载，
 * 避免没有 JPA/spring-data-commons 的服务（如 gateway）启动失败。</p>
 *
 * <p>使用 {@link BeanPostProcessor} 在 {@link ObjectMapper} 完全初始化后
 * 注册自定义模块，确保 {@link PageSerializer} 在 Spring Data 自带 pageModule 之后注册，
 * 从而覆盖 Spring Data 的 PageImpl 序列化器。</p>
 *
 * <p>直接为 {@link PageImpl} 注册 {@link PageSerializer}（而非 {@link Page} 接口），
 * 因为 Jackson 按运行时具体类型查找 serializer。安全处理 {@code Unpaged}，
 * 避免 Jackson 调用 {@code Unpaged.getOffset()} 抛出
 * {@link UnsupportedOperationException} 导致 500 错误。</p>
 */
@Configuration
@ConditionalOnClass(Page.class)
public class FeignPageJacksonConfig {

    @SuppressWarnings({"rawtypes", "unchecked"})
    @Bean
    public BeanPostProcessor objectMapperPageSerializerPostProcessor() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String beanName) {
                if (bean instanceof ObjectMapper) {
                    SimpleModule module = new SimpleModule("PageOverride");
                    module.addDeserializer(Page.class, new PageDeserializer());
                    module.addSerializer((Class) PageImpl.class, new PageSerializer());
                    ((ObjectMapper) bean).registerModule(module);
                }
                return bean;
            }
        };
    }
}
