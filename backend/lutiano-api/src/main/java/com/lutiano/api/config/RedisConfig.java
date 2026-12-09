package com.lutiano.api.config;

import com.fasterxml.jackson.annotation.JsonTypeInfo;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.jsontype.BasicPolymorphicTypeValidator;
import com.fasterxml.jackson.databind.jsontype.PolymorphicTypeValidator;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.RedisSerializer;

/**
 * Redis for the app: every key it writes starts with {@code lutiano.redis.key-prefix}, so environments that share one Redis
 * never read each other's one-time codes, sign-in challenges, rate-limit counters or cached reads. Hash field names are
 * not prefixed. Cached reads live under {@code <prefix>:cache:<name>::}, with a time-to-live per cache.
 */
@Configuration
@EnableCaching
public class RedisConfig {

  /** How long each cached read is kept. Writes evict the affected entries at once; the TTL only bounds what they miss. */
  static final Map<String, Duration> TTL = Map.of(
      "catalogue", Duration.ofMinutes(5),
      "operation-hours", Duration.ofMinutes(5),
      "commission-rules", Duration.ofMinutes(10),
      "loyalty-config", Duration.ofMinutes(10),
      "search-suggest", Duration.ofSeconds(30),
      "dashboard", Duration.ofSeconds(60));

  @Bean
  StringRedisTemplate stringRedisTemplate(RedisConnectionFactory connections, AppProperties props) {
    StringRedisTemplate template = new StringRedisTemplate(connections);
    template.setKeySerializer(new PrefixedKeys(props.redis().keyPrefix() + ":"));
    return template;
  }

  @Bean
  CacheManager cacheManager(RedisConnectionFactory connections, AppProperties props) {
    String prefix = props.redis().keyPrefix();
    RedisCacheConfiguration defaults = RedisCacheConfiguration.defaultCacheConfig()
        .computePrefixWith(name -> prefix + ":cache:" + name + "::")
        .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(jsonValues()))
        .entryTtl(Duration.ofMinutes(5))
        .disableCachingNullValues();
    Map<String, RedisCacheConfiguration> perCache = new HashMap<>();
    TTL.forEach((name, ttl) -> perCache.put(name, defaults.entryTtl(ttl)));
    return RedisCacheManager.builder(connections).cacheDefaults(defaults).withInitialCacheConfigurations(perCache).build();
  }

  /**
   * Cached values are the maps, lists and records the services return. Every value carries its class name, so strings and
   * numbers inside a map come back with their original type. Only the app's own types, the JDK and the one Spring map that JDBC returns are allowed to be named.
   */
  static GenericJackson2JsonRedisSerializer jsonValues() {
    ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule()).disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    PolymorphicTypeValidator types = BasicPolymorphicTypeValidator.builder()
        .allowIfSubType("com.lutiano.api.")
        .allowIfSubType("java.")
        .allowIfSubType("org.springframework.util.LinkedCaseInsensitiveMap")
        .build();
    mapper.activateDefaultTyping(types, ObjectMapper.DefaultTyping.EVERYTHING, JsonTypeInfo.As.PROPERTY);
    return new GenericJackson2JsonRedisSerializer(mapper);
  }

  /** Writes a key as {@code <prefix><key>} and strips the prefix again when a key is read back. */
  static final class PrefixedKeys implements RedisSerializer<String> {
    private final String prefix;

    PrefixedKeys(String prefix) { this.prefix = prefix; }

    @Override
    public byte[] serialize(String key) { return key == null ? null : (prefix + key).getBytes(StandardCharsets.UTF_8); }

    @Override
    public String deserialize(byte[] bytes) {
      if (bytes == null) return null;
      String key = new String(bytes, StandardCharsets.UTF_8);
      return key.startsWith(prefix) ? key.substring(prefix.length()) : key;
    }
  }
}
