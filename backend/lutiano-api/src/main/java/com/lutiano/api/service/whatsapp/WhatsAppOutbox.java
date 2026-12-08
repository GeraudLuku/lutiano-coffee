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
 * Replies are queued in the same transaction as the change that produced them, so nothing is queued for a change that rolled
 * back. They are sent right after that transaction, one number at a time, in order. A temporary failure gets one more try at
 * once; after that, or on a refusal, the reply is recorded as failed (never swallowed) and a refusal skips the number's later
 * replies. A reply whose outcome is unknown is not retried, so a customer never receives the same reply twice.
 */
@Service
public class WhatsAppOutbox {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppOutbox.class);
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

  /** Sends the replies waiting for a number, oldest first. */
  public void sendPending(String waId) {
    for (Map<String, Object> row : outbox.pending(waId)) {
      long id = ((Number) row.get("id")).longValue();
      if (outbox.claim(id)) send(id, waId, (String) row.get("payload"));
    }
  }

  private void send(long id, String waId, String payload) {
    Map<String, Object> content;
    try {
      content = json.readValue(payload, MESSAGE);
    } catch (JsonProcessingException e) {
      outbox.markFailed(id, null, "The stored reply could not be read.");
      log.error("WhatsApp reply {} has an unreadable payload.", id);
      return;
    }
    WhatsAppClient.Outcome out = client.sendMessage("+" + waId, content);
    if (out.kind() == WhatsAppClient.Outcome.Kind.RETRYABLE) out = client.sendMessage("+" + waId, content);
    switch (out.kind()) {
      case ACCEPTED -> outbox.markSent(id, out.wamid(), "SENT");
      case LOGGED -> outbox.markSent(id, null, "LOGGED");
      case RETRYABLE, AMBIGUOUS -> {
        outbox.markFailed(id, out.errorCode(), out.detail());
        log.error("WhatsApp reply {} was not delivered ({}): {}", id, out.kind(), out.detail());
      }
      case PERMANENT, AUTH -> {
        outbox.markFailed(id, out.errorCode(), out.detail());
        outbox.skipLaterFor(waId, id);
        log.error("WhatsApp refused reply {} ({}): {}", id, out.kind(), out.detail());
      }
    }
  }
}
