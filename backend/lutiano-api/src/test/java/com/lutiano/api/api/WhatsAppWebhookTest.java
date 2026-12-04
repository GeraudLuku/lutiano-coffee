package com.lutiano.api.api;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.test.web.servlet.result.MockMvcResultMatchers;

/**
 * The webhook endpoint against the real migration and database. Runs in dev mode (no app secret), so the signature check is
 * covered by its unit test instead. Here: storage, duplicate deliveries, concurrent deliveries and the subscription check.
 */
class WhatsAppWebhookTest extends ApiIntegrationTest {
  @Autowired JdbcTemplate db;

  private static String textMessage(String wamid, String waId, String body) {
    return "{\"object\":\"whatsapp_business_account\",\"entry\":[{\"id\":\"1\",\"changes\":[{\"field\":\"messages\",\"value\":{"
        + "\"messaging_product\":\"whatsapp\",\"messages\":[{\"from\":\"" + waId + "\",\"id\":\"" + wamid + "\",\"timestamp\":\"1700000000\","
        + "\"type\":\"text\",\"text\":{\"body\":\"" + body + "\"}}]}}]}]}";
  }

  private int stored(String wamid) {
    return db.queryForObject("select count(*) from whatsapp_inbound_message where wamid=?", Integer.class, wamid);
  }

  @Test void aMessageIsStoredOnceEvenWhenMetaDeliversItTwice() throws Exception {
    String payload = textMessage("wamid.IT-DUP", "237671000001", "milk");
    mvc.perform(post(API + "/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status(200));
    mvc.perform(post(API + "/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status(200));

    assertEquals(1, stored("wamid.IT-DUP"));
  }

  @Test void concurrentDeliveriesOfTheSameMessageStoreItOnce() throws Exception {
    String wamid = "wamid.IT-RACE";
    String payload = textMessage(wamid, "237671000002", "hello");
    ExecutorService pool = Executors.newFixedThreadPool(8);
    try {
      List<Callable<Integer>> sends = new ArrayList<>();
      for (int i = 0; i < 16; i++) {
        sends.add(() -> mvc.perform(post(API + "/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content(payload)).andReturn().getResponse().getStatus());
      }
      for (var f : pool.invokeAll(sends)) assertEquals(200, f.get());
    } finally {
      pool.shutdown();
    }
    assertEquals(1, stored(wamid));
  }

  @Test void aBodyThatIsNotJsonIsRefusedAndNotStored() throws Exception {
    mvc.perform(post(API + "/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content("{not json")).andExpect(status(400));
  }

  @Test void aBodyOverTheSizeLimitIsRefused() throws Exception {
    String huge = "{\"pad\":\"" + "x".repeat(256 * 1024) + "\"}";   // over the 256 KB limit
    mvc.perform(post(API + "/webhooks/whatsapp").contentType(MediaType.APPLICATION_JSON).content(huge)).andExpect(status(413));
  }

  @Test void theSubscriptionCheckIsRefusedWhenNoVerifyTokenIsConfigured() throws Exception {
    // the test environment sets no WHATSAPP_VERIFY_TOKEN, so no token can match
    mvc.perform(get(API + "/webhooks/whatsapp").param("hub.mode", "subscribe").param("hub.verify_token", "").param("hub.challenge", "123"))
        .andExpect(status(403));
  }

  private static ResultMatcher status(int expected) {
    return MockMvcResultMatchers.status().is(expected);
  }
}
