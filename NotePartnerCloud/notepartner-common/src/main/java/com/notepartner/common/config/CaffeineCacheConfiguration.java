package com.notepartner.common.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Caffeine 本地缓存配置（当 spring.cache.type=simple 时生效）
 * 替代默认的 ConcurrentMapCacheManager，支持自动过期和最大条目限制
 *
 * 所有微服务共享此配置，通过 optional 依赖引入
 * 同时检查 CaffeineCacheManager 和 Caffeine 类：
 * - CaffeineCacheManager 来自 spring-boot-starter-cache
 * - Caffeine 来自 caffeine jar（optional，不会传递到下游模块）
 * 两者都在 classpath 上时才激活，避免 NoClassDefFoundError
 */
@Configuration
@EnableCaching
@ConditionalOnClass({CaffeineCacheManager.class, com.github.benmanes.caffeine.cache.Caffeine.class})
@ConditionalOnProperty(name = "spring.cache.type", havingValue = "simple", matchIfMissing = true)
public class CaffeineCacheConfiguration {

    @Bean
    public CacheManager cacheManager() {
        CaffeineCacheManager cacheManager = new CaffeineCacheManager();
        // 使用 Caffeine spec 字符串配置，避免直接引用 caffeine 类
        // maximumSize=500: 最多缓存500条
        // expireAfterWrite=600s: 写入10分钟后过期
        cacheManager.setCacheSpecification("maximumSize=500,expireAfterWrite=600s");
        // 允许缓存 null 值（避免缓存穿透）
        cacheManager.setAllowNullValues(true);
        return cacheManager;
    }
}
