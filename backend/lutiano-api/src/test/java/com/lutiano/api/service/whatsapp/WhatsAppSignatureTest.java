package com.lutiano.api.service.whatsapp;

import static org.junit.jupiter.api.Assertions.*;

import com.lutiano.api.config.AppProperties;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class WhatsAppSignatureTest {
  private static final String SECRET = "test-app-secret";
  private static final byte[] BODY = "{\"object\":\"whatsapp_business_account\"}".getBytes(StandardCharsets.UTF_8);

  @Test void acceptsTheSignatureOfTheExactBody() throws Exception {
    assertTrue(signer("dev", SECRET).accepts(BODY, "sha256=" + hmac(SECRET, BODY)));
  }

  @Test void rejectsAMissingOrMalformedHeaderWhenASecretIsSet() throws Exception {
    WhatsAppSignature sig = signer("live", SECRET);
    assertFalse(sig.accepts(BODY, null));
    assertFalse(sig.accepts(BODY, hmac(SECRET, BODY)));                 // no "sha256=" prefix
    assertFalse(sig.accepts(BODY, "sha1=" + hmac(SECRET, BODY)));
  }

  @Test void rejectsASignatureMadeWithAnotherSecret() throws Exception {
    assertFalse(signer("live", SECRET).accepts(BODY, "sha256=" + hmac("someone-else", BODY)));
  }

  @Test void rejectsABodyThatWasChangedOrReSerialised() throws Exception {
    String signed = "sha256=" + hmac(SECRET, BODY);
    byte[] changed = "{\"object\": \"whatsapp_business_account\"}".getBytes(StandardCharsets.UTF_8); // same JSON, different bytes
    assertFalse(signer("live", SECRET).accepts(changed, signed));
  }

  @Test void acceptsUnsignedWebhooksOnlyOutsideLiveModeWithoutASecret() {
    assertTrue(signer("dev", "").accepts(BODY, null));
  }

  @Test void liveModeWithoutAnAppSecretDoesNotStart() {
    IllegalStateException e = assertThrows(IllegalStateException.class, () -> signer("live", ""));
    assertTrue(e.getMessage().contains("WHATSAPP_APP_SECRET"));
  }

  private static WhatsAppSignature signer(String mode, String secret) {
    return new WhatsAppSignature(new AppProperties.WhatsApp(mode, "", "", Map.of(), 5000, 10000, secret, "verify", 60, 90, "https://graph.facebook.com"));
  }

  private static String hmac(String secret, byte[] body) throws Exception {
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    return HexFormat.of().formatHex(mac.doFinal(body));
  }
}
