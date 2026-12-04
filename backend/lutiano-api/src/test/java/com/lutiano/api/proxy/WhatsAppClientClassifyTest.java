package com.lutiano.api.proxy;

import static org.junit.jupiter.api.Assertions.*;

import com.lutiano.api.proxy.WhatsAppClient.Outcome;
import org.junit.jupiter.api.Test;

/** How Meta's answers map to what the outbox does next. */
class WhatsAppClientClassifyTest {

  @Test void throttlingAndServerErrorsAreRetried() {
    assertEquals(Outcome.Kind.RETRYABLE, WhatsAppClient.classify(429, "{}").kind());
    assertEquals(Outcome.Kind.RETRYABLE, WhatsAppClient.classify(503, "{}").kind());
    assertEquals(Outcome.Kind.RETRYABLE, WhatsAppClient.classify(400, "{\"error\":{\"code\":130429}}").kind());
    assertEquals(Outcome.Kind.RETRYABLE, WhatsAppClient.classify(400, "{\"error\":{\"code\":131016}}").kind());
  }

  @Test void expiredOrWrongTokensAreAuthFailures() {
    assertEquals(Outcome.Kind.AUTH, WhatsAppClient.classify(401, "{}").kind());
    assertEquals(Outcome.Kind.AUTH, WhatsAppClient.classify(400, "{\"error\":{\"code\":190}}").kind());
  }

  @Test void refusedMessagesArePermanent() {
    // 131047: outside the 24-hour customer service window, so only an approved template may be sent
    Outcome window = WhatsAppClient.classify(400, "{\"error\":{\"code\":131047,\"message\":\"Re-engagement message\"}}");
    assertEquals(Outcome.Kind.PERMANENT, window.kind());
    assertEquals("131047", window.errorCode());
    assertEquals(Outcome.Kind.PERMANENT, WhatsAppClient.classify(400, "not json").kind());
  }
}
