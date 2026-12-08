package com.lutiano.api.controller.whatsapp;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.service.whatsapp.WhatsAppInbox;
import com.lutiano.api.service.whatsapp.WhatsAppProcessor;
import com.lutiano.api.service.whatsapp.WhatsAppSignature;
import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Meta's WhatsApp webhook. GET answers the subscription check; POST stores each new message, handles it and sends its replies
 * before answering. It is not an API for the apps, so it is left out of the published contract. A non-2xx answer makes Meta
 * deliver again: a storage failure is therefore a server error, while a message that cannot be handled is answered or marked
 * failed inside the processor, and the webhook still answers 200.
 */
@Hidden
@RestController
@RequestMapping("/webhooks/whatsapp")
public class WhatsAppWebhookController {
  /** Larger than any real WhatsApp webhook body; anything bigger is refused before it is parsed. */
  static final int MAX_BODY_BYTES = 256 * 1024;
  private final AppProperties.WhatsApp config;
  private final WhatsAppSignature signature;
  private final WhatsAppInbox inbox;
  private final WhatsAppProcessor processor;
  private final ObjectMapper json;

  public WhatsAppWebhookController(AppProperties.WhatsApp config, WhatsAppSignature signature, WhatsAppInbox inbox,
                                   WhatsAppProcessor processor, ObjectMapper json) {
    boolean live = "live".equalsIgnoreCase(config.mode());
    if (live && (config.verifyToken() == null || config.verifyToken().isBlank())) {
      throw new IllegalStateException("WHATSAPP_VERIFY_TOKEN must be set when lutiano.whatsapp.mode is live: Meta cannot subscribe the webhook without it.");
    }
    this.config = config; this.signature = signature; this.inbox = inbox; this.processor = processor; this.json = json;
  }

  /** Meta's subscription check: echoes the challenge when the verify token matches the configured one. */
  @GetMapping(produces = MediaType.TEXT_PLAIN_VALUE)
  public ResponseEntity<String> verify(@RequestParam(name = "hub.mode", required = false) String mode,
                                       @RequestParam(name = "hub.verify_token", required = false) String token,
                                       @RequestParam(name = "hub.challenge", required = false) String challenge) {
    String expected = config.verifyToken();
    if (!"subscribe".equals(mode) || expected == null || expected.isBlank() || token == null || challenge == null
        || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8))) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }
    return ResponseEntity.ok(challenge);
  }

  /** Incoming messages and statuses. The signature is checked over the raw bytes before anything is parsed. */
  @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
  public ResponseEntity<Void> receive(@RequestBody byte[] body,
                                      @RequestHeader(value = "X-Hub-Signature-256", required = false) String header) throws IOException {
    if (body.length > MAX_BODY_BYTES) return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).build();
    if (!signature.accepts(body, header)) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    JsonNode root;
    try {
      root = json.readTree(body);
    } catch (IOException e) {
      return ResponseEntity.badRequest().build();
    }
    for (WhatsAppInbox.Arrival arrival : inbox.receive(root)) processor.handle(arrival.waId(), arrival.id());
    return ResponseEntity.ok().build();
  }
}
