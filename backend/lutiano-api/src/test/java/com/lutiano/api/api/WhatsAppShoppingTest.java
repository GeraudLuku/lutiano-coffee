package com.lutiano.api.api;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * The WhatsApp shopping bot end to end, against the real database: messages arrive through the webhook, which handles them and
 * sends their replies before it answers. The replies are checked in the outbox. The seeded Bonapriso Cafe sells the seeded Espresso.
 */
class WhatsAppShoppingTest extends ApiIntegrationTest {
  private static final String OPERATION = "10000000-0000-4000-8000-000000000001";
  private static final String ESPRESSO = "30000000-0000-4000-8000-000000000001";
  private static final AtomicInteger MESSAGES = new AtomicInteger();

  @Autowired private JdbcTemplate db;
  private List<Map<String, Object>> savedHours;
  private long repliesFrom;

  /** Opening hours follow the wall clock, so the location is open all day for these tests (and restored afterwards). */
  @BeforeEach void openAllDay() {
    savedHours = db.queryForList("SELECT weekday, opens, closes FROM operation_hours WHERE operation_id = ?", OPERATION);
    db.update("DELETE FROM operation_hours WHERE operation_id = ?", OPERATION);
    evictOperationHours();
  }

  @AfterEach void restoreHours() {
    db.update("DELETE FROM operation_hours WHERE operation_id = ?", OPERATION);
    evictOperationHours();
    for (Map<String, Object> h : savedHours) {
      db.update("INSERT INTO operation_hours (operation_id, weekday, opens, closes) VALUES (?, ?, ?, ?)",
          OPERATION, h.get("weekday"), h.get("opens"), h.get("closes"));
    }
  }

  @Test void aCustomerBrowsesOrdersLinksTheNumberAndPlacesOneOrder() throws Exception {
    String wa = "237671000101";
    say(wa, "hi");
    tap(wa, "browse");
    tap(wa, "op:" + OPERATION);
    tap(wa, "a:" + ESPRESSO);
    tap(wa, "ad:none");
    tap(wa, "q:2");
    assertTrue(replies(wa).contains("2 x Espresso"), "the product was added: " + replies(wa));

    tap(wa, "checkout");
    assertTrue(replies(wa).contains("prénom"), "an unlinked number is asked for its first name");
    say(wa, "Awa");
    assertTrue(replies(wa).contains("https://lutiano.com/terms") && replies(wa).contains("https://lutiano.com/privacy"),
        "the terms step links the same pages as the customer app: " + replies(wa));
    tap(wa, "lk:accept");
    assertTrue(replies(wa).contains("code"), "the one-time code was sent");
    say(wa, "123456");
    assertTrue(replies(wa).contains("Récapitulatif"), "the number is linked and the review is shown: " + replies(wa));

    String key = db.queryForObject("select checkout_key from whatsapp_cart where wa_id=?", String.class, wa);
    tap(wa, "ckpl:" + key);
    assertEquals(1, ordersOf(wa), "the order is placed");

    tap(wa, "ckpl:" + key);   // a double tap of the same review
    assertEquals(1, ordersOf(wa), "the second tap does not order again");
  }

  @Test void aCartSurvivesAConversationTimeout() throws Exception {
    String wa = "237671000102";
    say(wa, "hi");
    tap(wa, "browse");
    tap(wa, "op:" + OPERATION);
    tap(wa, "a:" + ESPRESSO);
    tap(wa, "ad:none");
    tap(wa, "q:1");

    db.update("UPDATE whatsapp_conversation SET expires_at = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE wa_id = ?", wa);
    say(wa, "cart");

    assertTrue(replies(wa).contains("articles"), "the cart is still there after the timeout: " + replies(wa));
    assertEquals(1, db.queryForObject("select count(*) from whatsapp_cart_line l join whatsapp_cart c on c.id = l.cart_id "
        + "where c.wa_id = ?", Integer.class, wa));
  }

  @Test void aProductPageIsSentWithinTheWebhookRequest() throws Exception {
    String wa = "237671000105";
    say(wa, "hi");
    tap(wa, "browse");
    tap(wa, "op:" + OPERATION);
    String category = db.queryForObject("select category from product where id = ?", String.class, ESPRESSO);
    tap(wa, "cat:" + category);

    assertTrue(replies(wa).contains("Espresso"), "the category page shows the product: " + replies(wa));
    assertEquals(0, db.queryForObject("select count(*) from whatsapp_outbound_message where wa_id = ? and id > ? and status <> 'LOGGED'",
        Integer.class, wa, repliesFrom), "every reply of the page was sent before the webhook answered");
  }

  @Test void aRedeliveredMessageIsNotAnsweredTwice() throws Exception {
    String wa = "237671000106";
    Map<String, Object> hi = Map.of("type", "text", "text", Map.of("body", "hi"));
    String wamid = "wamid.SHOP-REDELIVERED-" + MESSAGES.incrementAndGet();
    deliver(wa, wamid, hi);
    int replied = repliesQueued(wa);

    deliver(wa, wamid, hi);

    assertEquals(replied, repliesQueued(wa), "the second delivery of the same message adds no reply");
  }

  @Test void aButtonFromAnOldScreenIsAnsweredWithTheCurrentOne() throws Exception {
    String wa = "237671000103";
    say(wa, "hi");
    tap(wa, "cq:1");   // no line is being changed
    assertTrue(replies(wa).contains("plus valable"), "the stale option is refused: " + replies(wa));
    assertEquals(0, db.queryForObject("select count(*) from whatsapp_cart_line l join whatsapp_cart c on c.id = l.cart_id "
        + "where c.wa_id = ?", Integer.class, wa), "nothing was added");
  }

  @Test void aWrongCodeLeavesTheNumberUnlinked() throws Exception {
    String wa = "237671000104";
    say(wa, "hi");
    tap(wa, "checkout");
    say(wa, "Awa");
    tap(wa, "lk:accept");
    say(wa, "000000");

    assertTrue(replies(wa).contains("code"), "the code is asked again: " + replies(wa));
    assertEquals(0, db.queryForObject("select count(*) from whatsapp_customer_link where wa_id = ?", Integer.class, wa));
  }

  // ----- helpers -----

  private void say(String waId, String text) throws Exception {
    receive(waId, Map.of("type", "text", "text", Map.of("body", text)));
  }

  private void tap(String waId, String id) throws Exception {
    receive(waId, Map.of("type", "interactive",
        "interactive", Map.of("type", "button_reply", "button_reply", Map.of("id", id, "title", id))));
  }

  /** Delivers one new message the way Meta does; the webhook handles it and sends its replies before it answers. */
  private void receive(String waId, Map<String, Object> content) throws Exception {
    repliesFrom = db.queryForObject("select coalesce(max(id), 0) from whatsapp_outbound_message", Long.class);
    deliver(waId, "wamid.SHOP-" + MESSAGES.incrementAndGet(), content);
  }

  private void deliver(String waId, String wamid, Map<String, Object> content) throws Exception {
    Map<String, Object> message = new java.util.LinkedHashMap<>(content);
    message.put("from", waId);
    message.put("id", wamid);
    message.put("timestamp", "1700000000");
    Map<String, Object> payload = Map.of("object", "whatsapp_business_account", "entry", List.of(Map.of("id", "1", "changes", List.of(
        Map.of("field", "messages", "value", Map.of("messaging_product", "whatsapp", "messages", List.of(message)))))));
    mvc.perform(withJson(post(API + "/webhooks/whatsapp"), payload)).andExpect(status().isOk());
  }

  private int repliesQueued(String waId) {
    return db.queryForObject("select count(*) from whatsapp_outbound_message where wa_id = ?", Integer.class, waId);
  }

  /** The text of every reply queued for the number since the last message it sent. */
  private String replies(String waId) {
    return String.join("\n", db.queryForList("select payload from whatsapp_outbound_message where wa_id = ? and id > ? order by id",
        String.class, waId, repliesFrom));
  }

  private int ordersOf(String waId) {
    return db.queryForObject("select count(*) from customer_order where customer_id = "
        + "(select customer_id from whatsapp_customer_link where wa_id = ?)", Integer.class, waId);
  }
}
