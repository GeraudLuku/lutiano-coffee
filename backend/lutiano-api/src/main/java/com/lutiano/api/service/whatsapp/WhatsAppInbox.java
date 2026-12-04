package com.lutiano.api.service.whatsapp;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.lutiano.api.repository.whatsapp.WhatsAppInboundRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppOutboundRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stores what Meta sends to the webhook and applies delivery statuses. It only records: no business work happens here, so
 * the webhook can answer Meta at once. Each message is stored once (its id is unique), so a redelivered webhook changes
 * nothing. Processing the stored messages is the job of the conversation processor.
 */
@Service
public class WhatsAppInbox {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppInbox.class);
  /** Meta's status words, in the order they happen. A later status never moves backwards; FAILED is terminal. */
  private static final Map<String, Integer> RANK = Map.of("SENT", 1, "DELIVERED", 2, "READ", 3, "FAILED", 4);

  private final WhatsAppInboundRepository inbound;
  private final WhatsAppOutboundRepository outbound;
  private final ObjectMapper json;

  public WhatsAppInbox(WhatsAppInboundRepository inbound, WhatsAppOutboundRepository outbound, ObjectMapper json) {
    this.inbound = inbound; this.outbound = outbound; this.json = json;
  }

  /** Stores the messages and applies the statuses in one webhook body. Returns how many messages were new. */
  @Transactional
  public int receive(JsonNode root) {
    int added = 0;
    for (JsonNode change : changes(root)) {
      if (!"messages".equals(change.path("field").asText())) continue;
      JsonNode value = change.path("value");
      for (JsonNode message : value.path("messages")) {
        if (store(message)) added++;
      }
      for (JsonNode status : value.path("statuses")) applyStatus(status);
    }
    return added;
  }

  private boolean store(JsonNode m) {
    String wamid = m.path("id").asText("");
    String waId = m.path("from").asText("");
    if (wamid.isBlank() || waId.isBlank()) {
      log.warn("WhatsApp message without an id or sender was ignored.");
      return false;
    }
    ObjectNode payload = json.createObjectNode();
    String type = m.path("type").asText("");
    String kind;
    switch (type) {
      case "text" -> { kind = "TEXT"; payload.put("text", m.path("text").path("body").asText("")); }
      case "interactive" -> {
        JsonNode reply = m.path("interactive");
        String replyType = reply.path("type").asText("");
        JsonNode chosen = "list_reply".equals(replyType) ? reply.path("list_reply") : reply.path("button_reply");
        kind = "list_reply".equals(replyType) ? "LIST" : "BUTTON";
        payload.put("id", chosen.path("id").asText(""));
        payload.put("title", chosen.path("title").asText(""));
      }
      case "button" -> {
        kind = "BUTTON";
        payload.put("id", m.path("button").path("payload").asText(""));
        payload.put("title", m.path("button").path("text").asText(""));
      }
      default -> { kind = "OTHER"; payload.put("type", type); }
    }
    String context = m.path("context").path("id").asText(null);
    if (context != null) payload.put("context", context);
    boolean added = inbound.insertIfAbsent(wamid, waId, kind, payload.toString(), m.path("timestamp").asLong(0));
    if (!added) log.info("WhatsApp message {} was already received; ignored.", wamid);
    return added;
  }

  private void applyStatus(JsonNode s) {
    String wamid = s.path("id").asText("");
    String status = s.path("status").asText("").toUpperCase(Locale.ROOT);
    if (wamid.isBlank() || !RANK.containsKey(status)) return;
    JsonNode error = s.path("errors").path(0);
    String code = error.isMissingNode() ? null : error.path("code").asText(null);
    String detail = error.isMissingNode() ? null : error.path("title").asText(null);
    String current = outbound.deliveryStatus(wamid).orElse(null);
    if (current != null && RANK.getOrDefault(current, 0) >= RANK.get(status)) return;
    outbound.setDeliveryStatus(wamid, status, code, detail);
    if ("FAILED".equals(status)) log.warn("WhatsApp message {} failed with code {}.", wamid, code);
  }

  private static List<JsonNode> changes(JsonNode root) {
    List<JsonNode> out = new ArrayList<>();
    for (JsonNode entry : root.path("entry")) {
      for (JsonNode change : entry.path("changes")) out.add(change);
    }
    return out;
  }
}
