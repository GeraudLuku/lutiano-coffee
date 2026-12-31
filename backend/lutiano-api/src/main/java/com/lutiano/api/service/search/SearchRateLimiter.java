package com.lutiano.api.service.search;

import com.lutiano.api.exception.ApiException;
import org.springframework.http.HttpStatus;
import java.time.Duration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Per-key fixed-window limit kept in Redis: search and exact phone/email lookups cannot be used to enumerate data,
 * and sign-in, code and password-reset endpoints cannot be used to guess passwords or codes.
 */
@Component
public class SearchRateLimiter {
  private static final int PUBLIC_PER_MINUTE = 120;

  private final StringRedisTemplate redis;

  public SearchRateLimiter(StringRedisTemplate redis) { this.redis = redis; }

  /** Counts one search for {@code userId} in the current minute; throws 429 beyond {@code perMinute}. */
  public void check(String bucket, String userId, int perMinute) {
    check(bucket, userId, perMinute, "msg.too_many_searches", "Too many searches. Wait a moment and try again.");
  }

  /** Counts one read without signing in. All public reads share one limit per address. */
  public void checkPublic(String address) { check("public", address, PUBLIC_PER_MINUTE); }

  /** Counts one try at something open to anyone (sign-in, a code, a password reset, a request to the team). */
  public void checkAttempt(String bucket, String address, int perMinute) {
    check(bucket, address, perMinute, "msg.too_many_attempts", "Too many attempts. Wait a minute and try again.");
  }

  /** Counts one call for {@code key} in the current minute; throws 429 with {@code message} beyond {@code perMinute}. */
  private void check(String bucket, String key, int perMinute, String messageKey, String message) {
    String redisKey = "search:rl:" + bucket + ":" + key + ":" + (System.currentTimeMillis() / 60_000);
    Long n = redis.opsForValue().increment(redisKey);
    if (n != null && n == 1) redis.expire(redisKey, Duration.ofSeconds(90));
    if (n != null && n > perMinute) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, message, messageKey);
  }
}
