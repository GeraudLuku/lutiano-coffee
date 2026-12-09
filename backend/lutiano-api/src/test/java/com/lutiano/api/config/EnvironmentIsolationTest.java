package com.lutiano.api.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.serializer.RedisSerializer;

/** Environments that share Redis and Elasticsearch must never read each other's keys or aliases. */
class EnvironmentIsolationTest {

  @Test
  void everyKeyIsPrefixedAndReadBackWithoutThePrefix() {
    var keys = new RedisConfig.PrefixedKeys("lutiano-develop:");

    byte[] stored = keys.serialize("otp:login:+237600000000");

    assertEquals("lutiano-develop:otp:login:+237600000000", new String(stored, StandardCharsets.UTF_8));
    assertEquals("otp:login:+237600000000", keys.deserialize(stored));
    assertNull(keys.serialize(null));
    assertNull(keys.deserialize(null));
  }

  @Test
  void twoPrefixesNeverProduceTheSameStoredKey() {
    byte[] develop = new RedisConfig.PrefixedKeys("lutiano-develop:").serialize("mfa:token");
    byte[] production = new RedisConfig.PrefixedKeys("lutiano-production:").serialize("mfa:token");

    assertNotEquals(new String(develop, StandardCharsets.UTF_8), new String(production, StandardCharsets.UTF_8));
  }

  @Test
  void templateUsesThePrefixForKeysOnly() {
    var props = new AppProperties(null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
        new AppProperties.Redis("lutiano-develop"));

    StringRedisTemplate template = new RedisConfig().stringRedisTemplate(new LettuceConnectionFactory(), props);

    @SuppressWarnings("unchecked")
    RedisSerializer<String> keySerializer = (RedisSerializer<String>) template.getKeySerializer();
    byte[] key = keySerializer.serialize("search:rl:customer:1:1");
    assertEquals("lutiano-develop:search:rl:customer:1:1", new String(key, StandardCharsets.UTF_8));
    // hash field names keep their own serializer and are not prefixed
    @SuppressWarnings("unchecked")
    RedisSerializer<String> hashKeySerializer = (RedisSerializer<String>) template.getHashKeySerializer();
    byte[] field = hashKeySerializer.serialize("h");
    assertEquals("h", new String(field, StandardCharsets.UTF_8));
  }

  @Test
  void searchAliasFollowsTheIndexPrefix() {
    var defaults = new AppProperties.Search(true, 50, 3, 5000, 500, 100, "lutiano");
    var develop = new AppProperties.Search(true, 50, 3, 5000, 500, 100, "develop");

    assertEquals("lutiano-search", defaults.alias());
    assertEquals("develop-search", develop.alias());
  }
}
