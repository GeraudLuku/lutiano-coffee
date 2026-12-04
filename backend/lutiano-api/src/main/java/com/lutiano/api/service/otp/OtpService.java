package com.lutiano.api.service.otp;

import com.lutiano.api.exception.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.proxy.SendResult;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import java.security.NoSuchAlgorithmException;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.definitions.enums.DeliveryStatus;

/**
 * One-time codes (WhatsApp, or SMS when WhatsApp fails) kept in Redis, so they expire by themselves. A code is stored only as a hash, is valid for a few
 * minutes and a limited number of tries, and can be requested again only after a short wait and a few times per hour.
 * A code is identified by its {@code purpose} (e.g. "signin") and {@code subject} (the person or record it is for).
 */
@Service
public class OtpService {
  /** The code that proves a phone number at checkout. Always limited per hour, even outside live mode. */
  public static final String CUSTOMER_CHECKOUT = "customer-checkout";
  /** The code that links a WhatsApp number to a customer account (the shopping bot). Limited like checkout. */
  public static final String WHATSAPP_LINK = "whatsapp-link";
  private static final SecureRandom RANDOM = new SecureRandom();

  private final StringRedisTemplate redis;
  private final NotificationService notifications;
  private final int length, maxAttempts, maxPerHour;
  private final Duration ttl, cooldown;
  private final String devCode, pepper;

  public OtpService(StringRedisTemplate redis, NotificationService notifications, AppProperties.Otp otp, AppProperties.Jwt jwt) {
    this.redis = redis; this.notifications = notifications; this.length = otp.length(); this.maxAttempts = otp.maxAttempts();
    this.maxPerHour = otp.maxPerHour(); this.ttl = Duration.ofSeconds(otp.ttlSeconds()); this.cooldown = Duration.ofSeconds(otp.resendCooldownSeconds());
    this.devCode = otp.devCode(); this.pepper = jwt.secret();
  }

  /** Seconds a person must wait before asking for another code. */
  public int cooldownSeconds() { return (int) cooldown.toSeconds(); }

  /**
   * Creates a code and sends it with the SMS event {@code event} to {@code phone}. Fails with a clear message when codes
   * are asked for too often or the SMS could not be sent (the code is then discarded, so the person can try again).
   * With {@code reuseRecent}, asking again during the wait keeps the code that was just sent instead of failing.
   */
  public void start(String purpose, String subject, String event, String recipientId, String name, String phone, String language, boolean reuseRecent) {
    String key = key("otp", purpose, subject), cooldownKey = key("cd", purpose, subject), hourKey = key("hr", purpose, subject);
    Long wait = redis.getExpire(cooldownKey);
    if (Boolean.TRUE.equals(redis.hasKey(cooldownKey))) {
      if (reuseRecent && Boolean.TRUE.equals(redis.hasKey(key))) return;
      throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Wait " + Math.max(wait == null ? 1 : wait, 1) + " seconds before asking for a new code.", "msg.wait_seconds_before_asking_for_a_new", String.valueOf(Math.max(wait == null ? 1 : wait, 1)));
    }
    // The hourly limit protects the message budget, so it applies only when messages really go out. Checkout codes are always
    // limited, so a dev or test server cannot be used to flood a number.
    int askedBefore = countOf(redis.opsForValue().get(hourKey));
    boolean alwaysLimited = CUSTOMER_CHECKOUT.equals(purpose) || WHATSAPP_LINK.equals(purpose);
    if ((notifications.anyChannelLive() || alwaysLimited) && askedBefore >= maxPerHour) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many codes were requested. Try again in an hour.", "msg.too_many_codes_were_requested_try_again");
    String code = code();
    redis.opsForHash().putAll(key, Map.of("h", hash(purpose, subject, code), "a", "0"));
    redis.expire(key, ttl);
    SendResult sent = notifications.sendCode(event, recipientId, name, phone, language, Map.of("code", code));
    if (sent.status() == DeliveryStatus.FAILED) {
      redis.delete(key);
      throw new ApiException(HttpStatus.BAD_GATEWAY, "We could not send the code. Try again in a moment.", "msg.we_could_not_send_the_code_try");
    }
    // A failed send costs nothing, so it is not counted. A dev-logged code still counts: the checkout limit must hold on dev servers too.
    Long asked = redis.opsForValue().increment(hourKey);
    if (asked != null && asked == 1) redis.expire(hourKey, Duration.ofHours(1));
    redis.opsForValue().set(cooldownKey, "1", cooldown);
  }

  private static int countOf(String value) { return value == null ? 0 : Integer.parseInt(value); }

  /** Checks a code, using up one try. Succeeds silently (the code is then spent); otherwise explains what is wrong. */
  public void verify(String purpose, String subject, String code) {
    String key = key("otp", purpose, subject);
    Object stored = redis.opsForHash().get(key, "h");
    if (stored == null) throw new ApiException(HttpStatus.BAD_REQUEST, "This code has expired, or none was requested. Ask for a new one.", "msg.this_code_has_expired_or_none_was");
    Long attempts = redis.opsForHash().increment(key, "a", 1);
    if (attempts != null && attempts > maxAttempts) {
      redis.delete(key);
      throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many wrong codes. Ask for a new one.", "msg.too_many_wrong_codes_ask_for_a");
    }
    String given = code == null ? "" : code.trim();
    boolean devAccepted = !notifications.anyChannelLive() && !devCode.isBlank() && devCode.equals(given);
    if (!devAccepted && !MessageDigest.isEqual(stored.toString().getBytes(StandardCharsets.UTF_8), hash(purpose, subject, given).getBytes(StandardCharsets.UTF_8)))
      throw new ApiException(HttpStatus.BAD_REQUEST, "That code is not correct. " + Math.max(maxAttempts - (attempts == null ? 0 : attempts), 0) + " tries left.", "msg.that_code_is_not_correct_tries_left", String.valueOf(Math.max(maxAttempts - (attempts == null ? 0 : attempts), 0)));
    // The code is spent. The delete decides the winner: of two concurrent verifies with the right code, only the one that
    // removes the key succeeds, so a code cannot be used twice.
    if (!Boolean.TRUE.equals(redis.delete(key))) throw new ApiException(HttpStatus.BAD_REQUEST, "This code has expired, or none was requested. Ask for a new one.", "msg.this_code_has_expired_or_none_was");
    // the next sign-in may ask for a new code straight away
    redis.delete(key("cd", purpose, subject));
  }

  private String code() {
    StringBuilder b = new StringBuilder();
    for (int i = 0; i < length; i++) b.append(RANDOM.nextInt(10));
    return b.toString();
  }

  private String hash(String purpose, String subject, String code) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest((pepper + ":" + purpose + ":" + subject + ":" + code).getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
  }

  private static String key(String kind, String purpose, String subject) { return kind + ":" + purpose + ":" + subject; }
}
