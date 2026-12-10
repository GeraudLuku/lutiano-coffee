package com.lutiano.api.proxy;

import java.net.ConnectException;
import java.net.http.HttpClient;
import java.net.http.HttpConnectTimeoutException;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.definitions.enums.DeliveryStatus;
import com.lutiano.api.utils.Phones;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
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
  /** The Graph API version the calls use. Change it here when Meta retires it. The host is {@code lutiano.whatsapp.base-url}. */
  static final String API_VERSION = "v21.0";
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
    this(config, otp, config.baseUrl());
  }

  /** The base URL is a parameter so tests can point the client at a local server; the app reads it from config. */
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

  /** What became of one message the outbox tried to send. {@code wamid} is Meta's id when the message was accepted. */
  public record Outcome(Kind kind, String wamid, String errorCode, String detail) {
    /**
     * LOGGED: dev mode, nothing sent. ACCEPTED: Meta took it. RETRYABLE: certainly not sent, safe to try again.
     * AMBIGUOUS: the request may have reached Meta (timeout after sending), retried as well, since a chat message has no
     * business effect. PERMANENT: Meta refused it; retrying cannot help. AUTH: the token is wrong or expired.
     */
    public enum Kind { LOGGED, ACCEPTED, RETRYABLE, AMBIGUOUS, PERMANENT, AUTH }
  }

  /** Meta error codes that mean "try again later" (throttling, temporary failures). */
  private static final Set<String> RETRYABLE_CODES = Set.of("4", "613", "80007", "130429", "131000", "131016");
  private static final ObjectMapper MAPPER = new ObjectMapper();

  /**
   * Sends one message of any type (text, interactive, image). {@code content} is the part after the recipient: its
   * {@code type} and its body. Unlike {@link #sendTemplate}, the answer is classified, so the outbox knows whether to retry.
   */
  public Outcome sendMessage(String phone, Map<String, Object> content) {
    if (!live) {
      log.info("WhatsApp {} message (dev mode, not sent) to {}", content.get("type"), Phones.mask(phone));
      return new Outcome(Outcome.Kind.LOGGED, null, null, "Dev mode: written to the log, not sent.");
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("messaging_product", "whatsapp");
    body.put("recipient_type", "individual");
    body.put("to", phone.substring(1));
    body.putAll(content);
    try {
      JsonNode response = client.post().uri("/{version}/{id}/messages", API_VERSION, phoneNumberId).body(body).retrieve().body(JsonNode.class);
      String wamid = response == null ? null : response.path("messages").path(0).path("id").asText(null);
      if (wamid == null) return new Outcome(Outcome.Kind.AMBIGUOUS, null, null, "Meta answered without a message id.");
      return new Outcome(Outcome.Kind.ACCEPTED, wamid, null, null);
    } catch (RestClientResponseException e) {
      return classify(e.getStatusCode().value(), e.getResponseBodyAsString());
    } catch (ResourceAccessException e) {
      // a connection that could not be opened means nothing was sent; any later failure may mean Meta already has it
      boolean notSent = e.getCause() instanceof ConnectException || e.getCause() instanceof HttpConnectTimeoutException;
      log.error("WhatsApp {} message to {} failed in transport: {}", content.get("type"), Phones.mask(phone), e.toString());
      return new Outcome(notSent ? Outcome.Kind.RETRYABLE : Outcome.Kind.AMBIGUOUS, null, null, SendResult.clip(e.toString()));
    } catch (RuntimeException e) {
      log.error("WhatsApp {} message to {} failed: {}", content.get("type"), Phones.mask(phone), e.toString());
      return new Outcome(Outcome.Kind.AMBIGUOUS, null, null, SendResult.clip(e.toString()));
    }
  }

  /**
   * Uploads an image once, so messages can refer to it by id (Meta keeps uploads for 30 days). Empty when nothing was uploaded:
   * dev mode, or Meta refused it. The caller then sends the message without the picture.
   */
  public Optional<String> uploadImage(byte[] bytes, String contentType, String fileName) {
    if (!live) return Optional.empty();
    try {
      ByteArrayResource file = new ByteArrayResource(bytes) {
        @Override public String getFilename() { return fileName; }
      };
      HttpHeaders partHeaders = new HttpHeaders();
      partHeaders.setContentType(MediaType.parseMediaType(contentType));
      MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
      form.add("messaging_product", "whatsapp");
      form.add("file", new HttpEntity<>(file, partHeaders));
      JsonNode response = client.post().uri("/{version}/{id}/media", API_VERSION, phoneNumberId)
          .contentType(MediaType.MULTIPART_FORM_DATA).body(form).retrieve().body(JsonNode.class);
      return Optional.ofNullable(response == null ? null : response.path("id").asText(null));
    } catch (Exception e) {
      log.error("WhatsApp image upload ({} bytes) failed: {}", bytes.length, SendResult.clip(e.toString()));
      return Optional.empty();
    }
  }

  /** Maps an HTTP error answer from Meta to what the outbox should do. Package-private for tests. */
  static Outcome classify(int status, String body) {
    String code = errorCode(body);
    String detail = "HTTP " + status + (code == null ? "" : " code " + code) + ": " + SendResult.clip(body);
    if (status == 401 || "190".equals(code)) return new Outcome(Outcome.Kind.AUTH, null, code, detail);
    if (status == 429 || status >= 500 || (code != null && RETRYABLE_CODES.contains(code))) return new Outcome(Outcome.Kind.RETRYABLE, null, code, detail);
    return new Outcome(Outcome.Kind.PERMANENT, null, code, detail);
  }

  private static String errorCode(String body) {
    try {
      JsonNode code = MAPPER.readTree(body).path("error").path("code");
      return code.isMissingNode() || code.isNull() ? null : code.asText();
    } catch (Exception e) {
      return null;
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
