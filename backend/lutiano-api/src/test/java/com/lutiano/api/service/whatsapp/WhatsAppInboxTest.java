package com.lutiano.api.service.whatsapp;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lutiano.api.repository.whatsapp.WhatsAppInboundRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppOutboundRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class WhatsAppInboxTest {
  private final ObjectMapper json = new ObjectMapper();
  private WhatsAppInboundRepository inbound;
  private WhatsAppOutboundRepository outbound;
  private WhatsAppInbox inbox;

  @BeforeEach void setUp() {
    inbound = mock(WhatsAppInboundRepository.class);
    outbound = mock(WhatsAppOutboundRepository.class);
    inbox = new WhatsAppInbox(inbound, outbound, json);
  }

  @Test void storesEachMessageKindWithItsEssentialsOnly() throws Exception {
    when(inbound.insertIfAbsent(anyString(), anyString(), anyString(), anyString(), anyLong())).thenReturn(Optional.of(7L));

    List<WhatsAppInbox.Arrival> arrived = inbox.receive(json.readTree(webhook(
        "{\"id\":\"wamid.1\",\"from\":\"237671234567\",\"timestamp\":\"1700000001\",\"type\":\"text\",\"text\":{\"body\":\"milk\"}}",
        "{\"id\":\"wamid.2\",\"from\":\"237671234567\",\"timestamp\":\"1700000002\",\"type\":\"interactive\",\"context\":{\"id\":\"wamid.0\"},"
            + "\"interactive\":{\"type\":\"list_reply\",\"list_reply\":{\"id\":\"cat:drinks\",\"title\":\"Drinks\"}}}",
        "{\"id\":\"wamid.3\",\"from\":\"237671234567\",\"timestamp\":\"1700000003\",\"type\":\"interactive\","
            + "\"interactive\":{\"type\":\"button_reply\",\"button_reply\":{\"id\":\"qty:2\",\"title\":\"Qty 2\"}}}",
        "{\"id\":\"wamid.4\",\"from\":\"237671234567\",\"timestamp\":\"1700000004\",\"type\":\"image\"}")));

    assertEquals(4, arrived.size());
    assertEquals(new WhatsAppInbox.Arrival(7L, "237671234567"), arrived.get(0));
    verify(inbound).insertIfAbsent("wamid.1", "237671234567", "TEXT", "{\"text\":\"milk\"}", 1700000001L);
    verify(inbound).insertIfAbsent("wamid.2", "237671234567", "LIST",
        "{\"id\":\"cat:drinks\",\"title\":\"Drinks\",\"context\":\"wamid.0\"}", 1700000002L);
    verify(inbound).insertIfAbsent("wamid.3", "237671234567", "BUTTON", "{\"id\":\"qty:2\",\"title\":\"Qty 2\"}", 1700000003L);
    verify(inbound).insertIfAbsent("wamid.4", "237671234567", "OTHER", "{\"type\":\"image\"}", 1700000004L);
  }

  @Test void aRedeliveredMessageIsNotReturnedAsNewAndNotStoredTwice() throws Exception {
    when(inbound.insertIfAbsent(anyString(), anyString(), anyString(), anyString(), anyLong())).thenReturn(Optional.empty());
    List<WhatsAppInbox.Arrival> arrived = inbox.receive(json.readTree(webhook(
        "{\"id\":\"wamid.1\",\"from\":\"237671234567\",\"timestamp\":\"1\",\"type\":\"text\",\"text\":{\"body\":\"hi\"}}")));
    assertTrue(arrived.isEmpty());
  }

  @Test void aMessageWithoutIdOrSenderIsIgnored() throws Exception {
    List<WhatsAppInbox.Arrival> arrived = inbox.receive(json.readTree(webhook("{\"type\":\"text\",\"text\":{\"body\":\"hi\"}}")));
    assertTrue(arrived.isEmpty());
    verifyNoInteractions(inbound);
  }

  @Test void statusesMoveForwardOnlyAndNeverBackwards() throws Exception {
    when(outbound.deliveryStatus("wamid.out")).thenReturn(Optional.of("DELIVERED"));
    inbox.receive(json.readTree(statusWebhook("wamid.out", "sent")));
    verify(outbound, never()).setDeliveryStatus(eq("wamid.out"), eq("SENT"), any(), any());

    inbox.receive(json.readTree(statusWebhook("wamid.out", "read")));
    verify(outbound).setDeliveryStatus("wamid.out", "READ", null, null);
  }

  @Test void aFailedStatusKeepsMetasErrorCodeAndTitle() throws Exception {
    when(outbound.deliveryStatus("wamid.bad")).thenReturn(Optional.of("SENT"));
    inbox.receive(json.readTree("{\"entry\":[{\"changes\":[{\"field\":\"messages\",\"value\":{\"statuses\":[{\"id\":\"wamid.bad\","
        + "\"status\":\"failed\",\"errors\":[{\"code\":131047,\"title\":\"Message undeliverable\"}]}]}}]}]}"));
    verify(outbound).setDeliveryStatus("wamid.bad", "FAILED", "131047", "Message undeliverable");
  }

  @Test void changesOfOtherFieldsAreIgnored() throws Exception {
    List<WhatsAppInbox.Arrival> arrived = inbox.receive(json.readTree("{\"entry\":[{\"changes\":[{\"field\":\"account_update\",\"value\":{\"messages\":["
        + "{\"id\":\"wamid.x\",\"from\":\"237671234567\",\"type\":\"text\",\"text\":{\"body\":\"x\"}}]}}]}]}"));
    assertTrue(arrived.isEmpty());
    verifyNoInteractions(inbound);
  }

  private static String webhook(String... messages) {
    return "{\"object\":\"whatsapp_business_account\",\"entry\":[{\"changes\":[{\"field\":\"messages\",\"value\":{\"messages\":["
        + String.join(",", messages) + "]}}]}]}";
  }

  private static String statusWebhook(String wamid, String status) {
    return "{\"entry\":[{\"changes\":[{\"field\":\"messages\",\"value\":{\"statuses\":[{\"id\":\"" + wamid + "\",\"status\":\"" + status + "\"}]}}]}]}";
  }
}
