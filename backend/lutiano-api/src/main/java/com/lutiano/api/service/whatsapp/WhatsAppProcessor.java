package com.lutiano.api.service.whatsapp;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.repository.whatsapp.WhatsAppConversationRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppInboundRepository;
import com.lutiano.api.service.whatsapp.Incoming.Kind;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.utils.Rows;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Handles the waiting customer messages, one at a time per message, each in its own transaction. The conversation row is locked
 * first, so one number is never handled twice at once and the order of its messages is kept. A message that cannot be handled
 * is rolled back as a whole (nothing is half-applied and no reply is sent for it): a business refusal is answered with its
 * message; any other failure is retried a few times, then reported with an apology.
 */
@Service
public class WhatsAppProcessor {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppProcessor.class);
  static final int MAX_ATTEMPTS = 3, MAX_PER_SWEEP = 50;
  private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {};
  private final WhatsAppConversationRepository conversations;
  private final WhatsAppInboundRepository inbound;
  private final WhatsAppBot bot;
  private final WhatsAppOutbox outbox;
  private final WhatsAppTexts texts;
  private final ObjectMapper json;
  private final TransactionTemplate tx;
  private final int timeoutMinutes;

  public WhatsAppProcessor(WhatsAppConversationRepository conversations, WhatsAppInboundRepository inbound, WhatsAppBot bot,
                           WhatsAppOutbox outbox, WhatsAppTexts texts, ObjectMapper json, PlatformTransactionManager transactions,
                           AppProperties.WhatsApp config) {
    this.conversations = conversations; this.inbound = inbound; this.bot = bot; this.outbox = outbox; this.texts = texts;
    this.json = json; this.tx = new TransactionTemplate(transactions); this.timeoutMinutes = config.conversationTimeoutMinutes();
  }

  /** Works through every number that has a waiting message. Returns how many messages were handled. */
  public int drain() {
    int handled = 0;
    for (String waId : conversations.waitingNumbers()) handled += drain(waId);
    return handled;
  }

  int drain(String waId) {
    int handled = 0;
    while (handled < MAX_PER_SWEEP) {
      Optional<Map<String, Object>> due = inbound.nextDue(waId);
      if (due.isEmpty()) break;
      process(waId, ((Number) due.get().get("id")).longValue());
      handled++;
    }
    return handled;
  }

  private void process(String waId, long id) {
    try {
      tx.executeWithoutResult(status -> handle(waId, id));
    } catch (ApiException refused) {
      answerRefusal(waId, id, refused);
    } catch (RuntimeException failure) {
      retryOrFail(waId, id, failure);
    }
  }

  /** The normal path: the bot's replies and the state change are saved, and the replies are queued, in one transaction. */
  private void handle(String waId, long id) {
    conversations.ensure(waId, "fr", timeoutMinutes);
    Map<String, Object> conversation = conversations.lock(waId).orElseThrow();
    Optional<Map<String, Object>> row = inbound.lockIfWaiting(id);
    if (row.isEmpty()) return;   // another pass finished it
    Session session = sessionOf(conversation);
    Turn turn = new Turn(session);
    bot.handle(turn, incomingOf(row.get()));
    conversations.save(waId, session.state().name(), writeNav(session.nav()), session.language(), timeoutMinutes);
    queue(waId, conversation.get("id"), turn);
    inbound.markProcessed(id);
  }

  /**
   * A refusal from the services (for example a closed sales point, a wrong code, a cancelled order). The first attempt was rolled
   * back, so the state is the one before the message; the refusal is shown, with the question still open where there was one.
   */
  private void answerRefusal(String waId, long id, ApiException refused) {
    try {
      tx.executeWithoutResult(status -> {
        conversations.ensure(waId, "fr", timeoutMinutes);
        Map<String, Object> conversation = conversations.lock(waId).orElseThrow();
        if (inbound.lockIfWaiting(id).isEmpty()) return;
        Session session = sessionOf(conversation);
        Turn turn = new Turn(session);
        String message = texts.error(session.language(), refused);
        if (ConversationState.LINK_CODE.equals(session.state())) {
          turn.send(WhatsAppReplies.text(message));
          turn.send(WhatsAppReplies.text(texts.t(session.language(), "wa.link.code_ask")));
        } else {
          turn.send(WhatsAppReplies.buttons(message, List.of(new Button("menu", texts.t(session.language(), "wa.button.menu")))));
        }
        queue(waId, conversation.get("id"), turn);
        inbound.markProcessed(id);
      });
    } catch (RuntimeException again) {
      retryOrFail(waId, id, again);
    }
  }

  /** Any other failure: the message is retried after a short, growing pause; after the last attempt the customer is told so. */
  private void retryOrFail(String waId, long id, RuntimeException failure) {
    log.error("A WhatsApp message (row {}) could not be handled: {}.", id, failure.getClass().getSimpleName(), failure);
    try {
      tx.executeWithoutResult(status -> {
        conversations.ensure(waId, "fr", timeoutMinutes);
        Map<String, Object> conversation = conversations.lock(waId).orElseThrow();
        Optional<Map<String, Object>> row = inbound.lockIfWaiting(id);
        if (row.isEmpty()) return;
        int attempts = Rows.asInt(row.get().get("attempts")) + 1;
        String error = failure.getClass().getSimpleName();
        if (attempts < MAX_ATTEMPTS) {
          inbound.scheduleRetry(id, attempts, 5 * attempts, error);
          return;
        }
        inbound.markFailed(id, attempts, error);
        String language = (String) conversation.get("language");
        outbox.enqueue(waId, (String) conversation.get("id"), WhatsAppReplies.buttons(texts.t(language, "wa.error.generic"),
            List.of(new Button("menu", texts.t(language, "wa.button.menu")))));
      });
    } catch (RuntimeException stillFailing) {
      log.error("A WhatsApp message (row {}) could not be recorded as failed.", id, stillFailing);
    }
  }

  // ----- conversation state -----

  /** The session as it is stored. A conversation that has been quiet longer than the timeout starts again at the menu, keeping its cart. */
  private Session sessionOf(Map<String, Object> conversation) {
    String waId = (String) conversation.get("wa_id");
    String language = (String) conversation.get("language");
    if (Rows.truthy(conversation.get("expired"))) {
      return new Session(waId, language, ConversationState.MENU, new LinkedHashMap<>());
    }
    return new Session(waId, language, stateOf((String) conversation.get("state")), readNav((String) conversation.get("nav")));
  }

  private static ConversationState stateOf(String stored) {
    try {
      return ConversationState.valueOf(stored);
    } catch (IllegalArgumentException | NullPointerException unknown) {
      return ConversationState.MENU;
    }
  }

  private Map<String, Object> readNav(String stored) {
    if (stored == null || stored.isBlank()) return new LinkedHashMap<>();
    try {
      return new LinkedHashMap<>(json.readValue(stored, MAP));
    } catch (JsonProcessingException e) {
      log.warn("A WhatsApp conversation had unreadable navigation details; they were cleared.");
      return new LinkedHashMap<>();
    }
  }

  private String writeNav(Map<String, Object> nav) {
    try {
      return json.writeValueAsString(nav);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("The conversation could not be saved", e);
    }
  }

  private void queue(String waId, Object conversationId, Turn turn) {
    for (Map<String, Object> reply : turn.replies()) outbox.enqueue(waId, (String) conversationId, reply);
  }

  private Incoming incomingOf(Map<String, Object> row) {
    Map<String, Object> payload = readPayload((String) row.get("payload"));
    String kind = (String) row.get("kind");
    return switch (kind) {
      case "TEXT" -> new Incoming(Kind.TEXT, null, null, text(payload.get("text")));
      case "BUTTON" -> new Incoming(Kind.BUTTON, text(payload.get("id")), text(payload.get("title")), null);
      case "LIST" -> new Incoming(Kind.LIST, text(payload.get("id")), text(payload.get("title")), null);
      default -> new Incoming(Kind.OTHER, null, null, null);
    };
  }

  private Map<String, Object> readPayload(String stored) {
    try {
      return stored == null ? Map.of() : json.readValue(stored, MAP);
    } catch (JsonProcessingException e) {
      return Map.of();
    }
  }

  private static String text(Object value) {
    return value == null ? null : value.toString();
  }
}
