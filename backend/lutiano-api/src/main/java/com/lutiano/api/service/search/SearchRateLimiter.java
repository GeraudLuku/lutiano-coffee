package com.lutiano.api.service.search;

import com.lutiano.api.utils.Validate;
import java.time.Duration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Per-key fixed-window limit kept in Redis: search and exact phone/email lookups cannot be used to enumerate data,
 * and sign-in, code and password-reset endpoints cannot be used to guess passwords or codes.
 */
@Component
public class SearchRateLimiter {
  /** The 429 message for sign-in, code and password-reset endpoints. */
  public static final String TOO_MANY_ATTEMPTS = "Too many attempts. Wait a minute and try again.";

  private final StringRedisTemplate redis;

  public SearchRateLimiter(StringRedisTemplate redis) { this.redis = redis; }

  /** Counts one search for {@code userId} in the current minute; throws 429 beyond {@code perMinute}. */
  public void check(String bucket, String userId, int perMinute) {
    check(bucket, userId, perMinute, "Too many searches. Wait a moment and try again.");
  }

  /** Counts one call for {@code key} in the current minute; throws 429 with {@code message} beyond {@code perMinute}. */
  public void check(String bucket, String key, int perMinute, String message) {
    String redisKey = "search:rl:" + bucket + ":" + key + ":" + (System.currentTimeMillis() / 60_000);
    Long n = redis.opsForValue().increment(redisKey);
    if (n != null && n == 1) redis.expire(redisKey, Duration.ofSeconds(90));
    if (n != null && n > perMinute) throw Validate.tooMany(message);
  }
}
