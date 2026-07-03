package com.notepartner.configuration;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.JdkSerializationRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;

/**
 * Redis 缓存配置 — 使用 JDK 序列化，彻底避免 JSON 类型信息反序列化冲突。
 *
 * 之前使用 TypedJsonRedisSerializer + DefaultTyping(NON_FINAL) 的 As-Array 格式，
 * 在 User 对象（实现 UserDetails 接口、含大量 @JsonIgnore 懒加载集合）场景下，
 * 反序列化频繁报 "expecting VALUE_STRING but found START_OBJECT" 错误。
 *
 * JDK 序列化是 Spring Cache 的默认方案，天然支持所有 Serializable 对象，
 * 无需处理 JSON 类型信息、泛型擦除、Jackson 注解冲突等问题。
 *
 * 注意：切换序列化器后，Redis 中的旧格式缓存数据必须清除（格式不兼容）。
 * 启动时 cacheManager 会自动重建缓存条目。
 */
@Configuration
@ConditionalOnProperty(name = "spring.cache.type", havingValue = "redis")
public class RedisConfiguration {

	@Value("${spring.data.redis.host:localhost}")
	private String redisHost;

	@Value("${spring.data.redis.port:6379}")
	private int redisPort;

	@Bean
	public LettuceConnectionFactory redisConnectionFactory() {
		RedisStandaloneConfiguration config = new RedisStandaloneConfiguration(redisHost, redisPort);
		return new LettuceConnectionFactory(config);
	}

	@Bean
	public RedisTemplate<String, Object> redisTemplate() {
		RedisTemplate<String, Object> template = new RedisTemplate<>();
		template.setConnectionFactory(redisConnectionFactory());

		// Key 用 String 序列化，Value 用 JDK 序列化
		JdkSerializationRedisSerializer jdkSerializer = new JdkSerializationRedisSerializer();

		template.setKeySerializer(new StringRedisSerializer());
		template.setHashKeySerializer(new StringRedisSerializer());
		template.setValueSerializer(jdkSerializer);
		template.setHashValueSerializer(jdkSerializer);
		template.afterPropertiesSet();
		return template;
	}

	@Bean
	public CacheManager cacheManager(RedisConnectionFactory factory) {
		JdkSerializationRedisSerializer jdkSerializer = new JdkSerializationRedisSerializer();

		RedisCacheConfiguration defaultConfig = RedisCacheConfiguration.defaultCacheConfig()
				.entryTtl(Duration.ofMinutes(30))
				.serializeKeysWith(SerializationPair.fromSerializer(new StringRedisSerializer()))
				.serializeValuesWith(SerializationPair.fromSerializer(jdkSerializer))
				.disableCachingNullValues();

		// 为不同缓存设置不同 TTL
		Map<String, RedisCacheConfiguration> cacheConfigurations = new HashMap<>();
		cacheConfigurations.put("labels", defaultConfig.entryTtl(Duration.ofMinutes(10)));
		cacheConfigurations.put("systemConfig", defaultConfig.entryTtl(Duration.ofHours(2)));
		cacheConfigurations.put("dashboardStats", defaultConfig.entryTtl(Duration.ofMinutes(5)));
		cacheConfigurations.put("userCache", defaultConfig.entryTtl(Duration.ofMinutes(30)));
		cacheConfigurations.put("userAuth", defaultConfig.entryTtl(Duration.ofMinutes(2)));

		return RedisCacheManager.builder(factory)
				.cacheDefaults(defaultConfig)
				.withInitialCacheConfigurations(cacheConfigurations)
				.build();
	}
}
