package com.lutiano.api.service.whatsapp;

import java.util.Map;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lutiano.api.proxy.WhatsAppClient;
import com.lutiano.api.repository.whatsapp.WhatsAppOutboundRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Replies go into the outbox in the same transaction as the change that produced them, so nothing is sent for a change that
 * rolled back. The worker then sends them one number at a time, in order. A temporary failure is retried with growing pauses; a
 * refusal is recorded (never swallowed) and the later replies to that number are skipped.
 */
@Service
public class WhatsAppOutbox {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppOutbox.class);
  static final int MAX_ATTEMPTS = 5, BATCH = 50, MAX_BACKOFF_SECONDS = 300;
  private static final TypeReference<Map<String, Object>> MESSAGE = new TypeReference<>() {};
  private final WhatsAppOutboundRepository outbox;
  private final WhatsAppClient client;
  private final ObjectMapper json;

  public WhatsAppOutbox(WhatsAppOutboundRepository outbox, WhatsAppClient client, ObjectMapper json) {
    this.outbox = outbox; this.client = client; this.json = json;
  }

  /** Queues one reply for a number. Call inside the transaction that decided it. */
  public void enqueue(String waId, String conversationId, Map<String, Object> content) {
    try {
      outbox.insert(waId, conversationId, (String) content.get("type"), json.writeValueAsString(content));
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("A reply could not be stored", e);
    }
  }

  /** Sends what is due. Called by the scheduler; returns how many messages it handled. */
  public int drain() {
    int handled = 0;
    for (long id : outbox.claimable(BATCH)) {
      if (!outbox.claim(id)) continue;   // another worker took it
      send(id);
      handled++;
    }
    return handled;
  }

  private void send(long id) {
    Map<String, Object> row = outbox.find(id).orElseThrow();
    String waId = (String) row.get("wa_id");
    int attempts = ((Number) row.get("attempts")).intValue();
    Map<String, Object> content;
    try {
      content = json.readValue((String) row.get("payload"), MESSAGE);
    } catch (JsonProcessingException e) {
      outbox.markFailed(id, null, "The stored reply could not be read.");
      log.error("WhatsApp outbox row {} has an unreadable payload.", id);
      return;
    }
    WhatsAppClient.Outcome out = client.sendMessage("+" + waId, content);
    switch (out.kind()) {
      case ACCEPTED -> outbox.markSent(id, out.wamid(), "SENT");
      case LOGGED -> outbox.markSent(id, null, "LOGGED");
      case RETRYABLE, AMBIGUOUS -> {
        if (attempts < MAX_ATTEMPTS) {
          outbox.scheduleRetry(id, backoffSeconds(attempts), out.detail());
        } else {
          outbox.markFailed(id, out.errorCode(), "Gave up after " + attempts + " attempts: " + out.detail());
          log.error("WhatsApp reply {} was not delivered after {} attempts.", id, attempts);
        }
      }
      case PERMANENT, AUTH -> {
        outbox.markFailed(id, out.errorCode(), out.detail());
        outbox.skipLaterFor(waId, id);
        log.error("WhatsApp refused reply {} ({}): {}", id, out.kind(), out.detail());
      }
    }
  }

  /** 2, 4, 8 ... seconds, capped. */
  static int backoffSeconds(int attempts) {
    return (int) Math.min(MAX_BACKOFF_SECONDS, Math.pow(2, attempts));
  }
}
