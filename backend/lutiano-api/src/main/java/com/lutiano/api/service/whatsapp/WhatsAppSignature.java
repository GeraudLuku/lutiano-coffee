package com.lutiano.api.service.whatsapp;

import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import com.lutiano.api.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Checks Meta's {@code X-Hub-Signature-256} header: HMAC-SHA256 of the exact request bytes with the app secret. In live mode
 * the app secret is required at startup, so an unsigned webhook is never accepted. Outside live mode, with no secret set,
 * webhooks are accepted unsigned so local testing works (a warning is logged).
 */
@Component
public class WhatsAppSignature {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppSignature.class);
  private static final String PREFIX = "sha256=";
  private final byte[] secret;

  public WhatsAppSignature(AppProperties.WhatsApp config) {
    boolean live = "live".equalsIgnoreCase(config.mode());
    String appSecret = config.appSecret();
    if (live && (appSecret == null || appSecret.isBlank())) {
      throw new IllegalStateException("WHATSAPP_APP_SECRET must be set when lutiano.whatsapp.mode is live: webhook signatures cannot be checked without it.");
    }
    this.secret = appSecret == null || appSecret.isBlank() ? null : appSecret.getBytes(StandardCharsets.UTF_8);
    if (secret == null) log.warn("WHATSAPP_APP_SECRET is not set: webhook signatures are not checked (dev mode only).");
  }

  /** True when the body may be processed: the signature matches, or no secret is configured (dev mode). */
  public boolean accepts(byte[] body, String header) {
    if (secret == null) return true;
    if (header == null || !header.startsWith(PREFIX)) return false;
    byte[] expected = expectedHex(body).getBytes(StandardCharsets.UTF_8);
    byte[] given = header.substring(PREFIX.length()).trim().toLowerCase().getBytes(StandardCharsets.UTF_8);
    return MessageDigest.isEqual(expected, given);
  }

  private String expectedHex(byte[] body) {
    try {
      Mac mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(secret, "HmacSHA256"));
      return HexFormat.of().formatHex(mac.doFinal(body));
    } catch (NoSuchAlgorithmException | InvalidKeyException e) {
      throw new IllegalStateException("HMAC-SHA256 is not available", e);
    }
  }
}
