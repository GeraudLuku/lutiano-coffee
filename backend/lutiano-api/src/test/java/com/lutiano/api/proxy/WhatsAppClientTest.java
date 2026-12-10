package com.lutiano.api.proxy;

import static org.junit.jupiter.api.Assertions.*;

import com.lutiano.api.config.AppProperties;
import com.lutiano.api.definitions.enums.DeliveryStatus;
import com.lutiano.api.proxy.WhatsAppClient.Component;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The transport only: any template, any parameters. The OTP wording is tested in WhatsAppMessagesTest. */
class WhatsAppClientTest {
  private static final Map<String, String> TEMPLATES = Map.of("en", "lutiano_otp_en", "fr", "lutiano_otp_fr");

  private static AppProperties.WhatsApp config(String mode, String token, String phoneNumberId) {
    return new AppProperties.WhatsApp(mode, phoneNumberId, token, TEMPLATES, 1000, 2000, "", "", 60, 90, "https://graph.facebook.com");
  }

  /** A client that talks to the local test server instead of Meta. */
  private WhatsAppClient client(String mode, String token, String phoneNumberId, String devCode) {
    return new WhatsAppClient(config(mode, token, phoneNumberId), new AppProperties.Otp(6, 300, 5, 60, 5, devCode), baseUrl);
  }

  private HttpServer server;
  private String baseUrl;
  private final AtomicReference<String> lastBody = new AtomicReference<>();
  private volatile int replyStatus = 200;
  private volatile String reply = "{\"messages\":[{\"id\":\"wamid.test\"}]}";

  @BeforeEach void startServer() throws IOException {
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext("/", exchange -> {
      lastBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
      byte[] out = reply.getBytes(StandardCharsets.UTF_8);
      exchange.getResponseHeaders().add("Content-Type", "application/json");
      exchange.sendResponseHeaders(replyStatus, out.length);
      exchange.getResponseBody().write(out);
      exchange.close();
    });
    server.start();
    baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
  }

  @AfterEach void stopServer() { server.stop(0); }

  @Test void devModeSendsNothing() {
    WhatsAppClient client = client("dev", "", "", "123456");
    assertFalse(client.isLive());
    assertEquals(DeliveryStatus.LOGGED, client.sendTemplate("+237671234567", "t", "fr", List.of(Component.body("1"))).status());
    assertNull(lastBody.get());
  }

  @Test void liveModeRefusesToStartWhileADevelopmentCodeIsSet() {
    assertThrows(IllegalStateException.class, () -> client("live", "token", "123", "123456"));
  }

  @Test void liveWithoutATokenOrPhoneNumberIdOnlySendsNothing() {
    assertFalse(client("live", "", "123", "").isLive());
    assertFalse(client("live", "token", "", "").isLive());
  }

  @Test void anAcceptedTemplateCarriesItsNameLanguageAndComponents() {
    WhatsAppClient client = client("live", "token", "123", "");
    SendResult r = client.sendTemplate("+237671234567", "order_ready", "fr",
        List.of(Component.body("A-12", "Akwa"), Component.urlButton("0", "track/A-12")));

    assertEquals(DeliveryStatus.SENT, r.status());
    assertEquals("wamid.test", r.providerMessageId());
    String body = lastBody.get();
    assertTrue(body.contains("\"name\":\"order_ready\""), body);
    assertTrue(body.contains("\"to\":\"237671234567\""), body);
    assertTrue(body.contains("\"code\":\"fr_FR\""), body);
    assertTrue(body.contains("\"text\":\"A-12\"") && body.contains("\"text\":\"Akwa\""), body);
    assertTrue(body.contains("\"sub_type\":\"url\"") && body.contains("\"index\":\"0\""), body);
  }

  @Test void englishSendsEnUsAndAnyOtherLanguageSendsFrFr() {
    WhatsAppClient client = client("live", "token", "123", "");
    client.sendTemplate("+237671234567", "t", "en", List.of(Component.body("1")));
    assertTrue(lastBody.get().contains("\"code\":\"en_US\""), lastBody.get());
    client.sendTemplate("+237671234567", "t", "de", List.of(Component.body("1")));
    assertTrue(lastBody.get().contains("\"code\":\"fr_FR\""), lastBody.get());
  }

  @Test void aBodyComponentHasNoButtonFields() {
    WhatsAppClient client = client("live", "token", "123", "");
    client.sendTemplate("+237671234567", "t", "fr", List.of(Component.body("1")));
    assertFalse(lastBody.get().contains("sub_type"), lastBody.get());
    assertFalse(lastBody.get().contains("\"index\""), lastBody.get());
  }

  @Test void aRefusedTemplateFailsWithMetasDetail() {
    replyStatus = 400;
    reply = "{\"error\":{\"message\":\"Template name does not exist\"}}";
    SendResult r = client("live", "token", "123", "").sendTemplate("+237671234567", "missing", "fr", List.of(Component.body("1")));
    assertEquals(DeliveryStatus.FAILED, r.status());
    assertTrue(r.detail().startsWith("HTTP 400"), r.detail());
    assertNull(r.providerMessageId());
  }
}
