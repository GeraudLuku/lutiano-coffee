package com.lutiano.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.util.Map;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Every {@code lutiano.*} setting in one typed place (see application.yml for the keys, defaults and the environment
 * variables that fill them). Classes take only the group they need, e.g. {@code AppProperties.Otp}.
 */
@ConfigurationProperties(prefix = "lutiano")
public record AppProperties(Jwt jwt, Cors cors, Storage storage, Social social, Sellers sellers, Refunds refunds, Sms sms, Otp otp, Mfa mfa,
                            Search search, Push push, @DefaultValue Orders orders, @DefaultValue Rewards rewards, @DefaultValue Dashboard dashboard,
                            @DefaultValue Inventory inventory, @DefaultValue Legal legal, WhatsApp whatsapp, @DefaultValue Redis redis) {

  /** Signing key (32+ characters) and how long a sign-in lasts. */
  public record Jwt(String secret, int ttlHours) {}

  /** Origins allowed to call the API from a browser, comma-separated. */
  public record Cors(String allowedOrigins) {}

  /** Any S3-compatible store: images in {@code bucket}, seller documents in the private {@code documentsBucket}. */
  public record Storage(String endpoint, String region, String accessKey, String secretKey, String bucket, String documentsBucket) {}

  /** Customer sign-in with Google or Apple; a provider with no ids is switched off. */
  public record Social(Google google, Apple apple) {
    public record Google(@DefaultValue("") String clientIds) {}
    public record Apple(@DefaultValue("") String audiences) {}
  }

  public record Sellers(String requiredDocuments, @DefaultValue("false") boolean enforceEligibility) {}

  public record Refunds(@DefaultValue("true") boolean secondApprover) {}

  /** Hombee SMS: in "dev" mode (or without an API key) messages are logged instead of sent. */
  public record Sms(String mode, String baseUrl, @DefaultValue("") String apiKey, String senderId, int connectTimeoutMs, int readTimeoutMs) {}

  /**
   * WhatsApp Cloud API (Meta), used for one-time codes before SMS. In "dev" mode (or without a token) codes are logged,
   * not sent. {@code otpTemplates} maps each app language to its approved authentication template name.
   */
  public record WhatsApp(String mode, @DefaultValue("") String phoneNumberId, @DefaultValue("") String accessToken,
                         Map<String, String> otpTemplates, int connectTimeoutMs, int readTimeoutMs,
                         @DefaultValue("") String appSecret, @DefaultValue("") String verifyToken,
                         @DefaultValue("60") int conversationTimeoutMinutes, @DefaultValue("90") int linkTtlDays,
                         @DefaultValue("https://graph.facebook.com") String baseUrl) {}

  /** One-time codes. {@code devCode} is accepted only while no channel is live. */
  public record Otp(int length, int ttlSeconds, int maxAttempts, int resendCooldownSeconds, int maxPerHour, @DefaultValue("") String devCode) {}

  public record Mfa(boolean enabled) {}

  /**
   * Elasticsearch search: indexing switch, batch and retry sizes, and the caps on candidates, verified results and query
   * length. {@code indexPrefix} names the alias ({@code <prefix>-search}), so environments sharing one cluster keep apart.
   */
  public record Search(boolean indexingEnabled, int batchSize, int retryMaxAttempts, int candidateCap, int verificationCap, int maxQueryLength,
                       @DefaultValue("lutiano") String indexPrefix) {
    /** The alias every read and write goes through, for example {@code lutiano-search}. */
    public String alias() { return indexPrefix + "-search"; }
  }

  /** Redis: {@code keyPrefix} is put in front of every key the app writes, so environments sharing one Redis never collide. */
  public record Redis(@DefaultValue("lutiano") String keyPrefix) {}

  /** Firebase service-account file for push notifications; without the file, push is off. */
  public record Push(@DefaultValue("") String credentials) {}

  public record Orders(@DefaultValue("30") int acceptTimeoutMinutes) {}

  public record Rewards(@DefaultValue("30") int walletValidityDays) {}

  public record Dashboard(@DefaultValue("14") int inactivityDays) {}

  public record Inventory(@DefaultValue("true") boolean secondApprover) {}

  /** The terms and privacy pages. The same two settings (and the same values) the customer app is built with. */
  public record Legal(@DefaultValue("https://lutiano.com/terms") String termsUrl,
                      @DefaultValue("https://lutiano.com/privacy") String privacyUrl) {}
}
