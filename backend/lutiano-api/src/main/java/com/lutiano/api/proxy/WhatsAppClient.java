package com.lutiano.api.proxy;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import com.fasterxml.jackson.databind.JsonNode;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.definitions.enums.DeliveryStatus;
import com.lutiano.api.utils.Phones;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * The only door to the WhatsApp Cloud API (Meta). It sends one approved template to one number and knows nothing about
 * what the template says: the caller (see WhatsAppMessages) picks the template and its parameters. A failure never
 * throws: it comes back as FAILED, so NotificationService can fall back to SMS.
 * <p>
 * WhatsApp accepts free text only inside a 24-hour window the customer opened, so every message is a template. In "dev"
 * mode, or without a token or phone number id, the message is written to the log instead of being sent. Live mode never
 * logs the template parameters.
 * <p>
 * There are no automatic retries, for the same reason as {@link SmsClient}: a timeout may still mean Meta accepted it.
 */
@Component
public class WhatsAppClient {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppClient.class);
  /** Meta's Graph API host and the version the calls use. Change the version here when Meta retires it. */
  static final String BASE_URL = "https://graph.facebook.com", API_VERSION = "v21.0";
  /** App language → the Meta language code the approved template was saved under (WhatsApp needs en_US / fr_FR, not en / fr). */
  static final Map<String, String> LANGUAGE_CODES = Map.of("en", "en_US", "fr", "fr_FR");

  /**
   * One part of a template: a {@code body}, or a URL {@code button} (with its {@code index}). {@code values} fill the
   * component's text parameters in order.
   */
  public record Component(String type, String subType, String index, List<String> values) {
    public static Component body(String... values) { return new Component("body", null, null, List.of(values)); }

    public static Component urlButton(String index, String value) { return new Component("button", "url", index, List.of(value)); }
  }

  private final boolean live;
  private final String phoneNumberId;
  private final RestClient client;

  @Autowired
  public WhatsAppClient(AppProperties.WhatsApp config, AppProperties.Otp otp) {
    this(config, otp, BASE_URL);
  }

  /** The base URL is a parameter only so tests can point the client at a local server. */
  WhatsAppClient(AppProperties.WhatsApp config, AppProperties.Otp otp, String baseUrl) {
    String mode = config.mode(), apiKey = config.accessToken(), devCode = otp.devCode();
    boolean liveMode = "live".equalsIgnoreCase(mode);
    if (liveMode && !devCode.isBlank()) throw new IllegalStateException("lutiano.otp.dev-code must be empty when lutiano.whatsapp.mode is live.");
    this.phoneNumberId = config.phoneNumberId();
    this.live = liveMode && !apiKey.isBlank() && !phoneNumberId.isBlank();
    if (liveMode && !live) log.warn("WhatsApp mode is live but WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is empty: messages will only be logged.");
    JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofMillis(config.connectTimeoutMs())).build());
    factory.setReadTimeout(Duration.ofMillis(config.readTimeoutMs()));
    this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).defaultHeader("Authorization", "Bearer " + apiKey).build();
  }

  /** True when messages really go out on WhatsApp (live mode with a token and a phone number id). */
  public boolean isLive() { return live; }

  /**
   * Sends one approved template. {@code language} is the app language ("en" or "fr"); any other language is sent as
   * French, as NotificationService does for every message.
   */
  public SendResult sendTemplate(String phone, String template, String language, List<Component> components) {
    if (!live) {
      List<String> values = components.stream().flatMap(c -> c.values().stream()).toList();
      log.info("WhatsApp template {} (dev mode, not sent) to {}: {}", template, Phones.mask(phone), values);
      return new SendResult(DeliveryStatus.LOGGED, "Dev mode: written to the log, not sent.");
    }
    String languageCode = LANGUAGE_CODES.getOrDefault(language, LANGUAGE_CODES.get("fr"));
    try {
      Map<String, Object> body = Map.of(
          "messaging_product", "whatsapp",
          "to", phone.substring(1),
          "type", "template",
          "template", Map.of(
              "name", template,
              "language", Map.of("code", languageCode),
              "components", components.stream().map(WhatsAppClient::toMeta).toList()));
      JsonNode response = client.post().uri("/{version}/{id}/messages", API_VERSION, phoneNumberId).body(body).retrieve().body(JsonNode.class);
      String messageId = response == null ? null : response.path("messages").path(0).path("id").asText(null);
      log.info("WhatsApp template {} accepted for {}: message {}", template, Phones.mask(phone), messageId);
      return new SendResult(DeliveryStatus.SENT, messageId, null);
    } catch (RestClientResponseException e) {
      String detail = "HTTP " + e.getStatusCode().value() + ": " + SendResult.clip(e.getResponseBodyAsString());
      log.error("WhatsApp template {} failed for {}: {}", template, Phones.mask(phone), detail);
      return new SendResult(DeliveryStatus.FAILED, detail);
    } catch (Exception e) {
      log.error("WhatsApp template {} failed for {}: {}", template, Phones.mask(phone), e.toString());
      return new SendResult(DeliveryStatus.FAILED, SendResult.clip(e.getClass().getSimpleName() + ": " + e.getMessage()));
    }
  }

  private static Map<String, Object> toMeta(Component c) {
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("type", c.type());
    if (c.subType() != null) out.put("sub_type", c.subType());
    if (c.index() != null) out.put("index", c.index());
    out.put("parameters", c.values().stream().map(v -> Map.of("type", "text", "text", v)).toList());
    return out;
  }
}
