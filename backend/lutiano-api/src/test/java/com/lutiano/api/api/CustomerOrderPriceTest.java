package com.lutiano.api.api;

import com.lutiano.api.service.order.PickupCodeAttempts;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * A customer order is charged at the price the customer was shown when ordering, even if the price changes before the
 * seller hands it over, and a repeated hand-over records nothing new.
 */
class CustomerOrderPriceTest extends ApiIntegrationTest {
  private static final String OPERATION = "10000000-0000-4000-8000-000000000001";   // Bonapriso Cafe, seeded by V2
  private static final String ESPRESSO = "30000000-0000-4000-8000-000000000001";    // 2,000 XAF in V2

  @Autowired private JdbcTemplate jdbc;
  private List<Map<String, Object>> savedHours;

  /**
   * Orders are refused outside a location's opening hours, and the seeded hours follow the wall clock, so these tests take the
   * location's hours away (no hours means always open) and put them back afterwards.
   */
  @BeforeEach void openAllDay() {
    savedHours = jdbc.queryForList("SELECT weekday, opens, closes FROM operation_hours WHERE operation_id = ?", OPERATION);
    jdbc.update("DELETE FROM operation_hours WHERE operation_id = ?", OPERATION);
    evictOperationHours();
  }

  @AfterEach void restoreHours() {
    jdbc.update("DELETE FROM operation_hours WHERE operation_id = ?", OPERATION);
    evictOperationHours();
    for (Map<String, Object> h : savedHours) {
      jdbc.update("INSERT INTO operation_hours (operation_id, weekday, opens, closes) VALUES (?, ?, ?, ?)",
          OPERATION, h.get("weekday"), h.get("opens"), h.get("closes"));
    }
  }

  @Test void handOverChargesThePriceTheCustomerWasShownEvenAfterAPriceChange() throws Exception {
    String seller = staffToken("seller@lutiano.local");
    String admin = staffToken("admin@lutiano.local");
    String customer = newCustomer();
    openShift(seller);

    JsonNode placed = body(mvc.perform(withJson(post(API + "/customer/orders")
            .header("Authorization", "Bearer " + customer).header("Idempotency-Key", UUID.randomUUID().toString()),
            Map.of("operationId", OPERATION, "lines", List.of(Map.of("productId", ESPRESSO, "quantity", 2, "addonIds", List.of())))))
        .andExpect(status().isCreated()).andReturn()).path("data");
    String orderId = placed.path("id").asText();
    assertEquals(4_000, placed.path("total_xaf").asLong());

    mvc.perform(post(API + "/seller/orders/" + orderId + "/accept").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());
    mvc.perform(post(API + "/seller/orders/" + orderId + "/ready").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());
    String pickup = placed.path("pickup_code").asText();
    setEspressoPrice(admin, 3_000);
    try {
      mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller), Map.of("cashReceivedXaf", 10_000, "pickupCode", pickup)))
          .andExpect(status().isOk());

      JsonNode collected = order(customer, orderId);
      assertEquals("COLLECTED", collected.path("status").asText());
      assertEquals(4_000, collected.path("total_xaf").asLong(), "the order keeps the price the customer was shown");
      String saleId = collected.path("sale_id").asText();
      JsonNode sale = body(mvc.perform(get(API + "/sales/" + saleId).header("Authorization", "Bearer " + seller)).andReturn()).path("data");
      assertEquals(4_000, sale.path("total_xaf").asLong(), "the sale is recorded at the placed price");
      assertEquals(2_000, sale.path("lines").get(0).path("unit_price_xaf").asLong(), "the sale line keeps the placed unit price");

      mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller), Map.of("cashReceivedXaf", 5_000, "pickupCode", pickup)))
          .andExpect(status().isConflict());
      assertEquals(saleId, order(customer, orderId).path("sale_id").asText(), "a repeated hand-over records no second sale");

      JsonNode popular = body(mvc.perform(get(API + "/public/products/popular?operationId=" + OPERATION)).andExpect(status().isOk()).andReturn()).path("data").path("items");
      boolean soldHere = false;
      for (JsonNode p : popular) soldHere |= ESPRESSO.equals(p.path("id").asText());
      assertTrue(soldHere, "a product sold at this location in the last 30 days is popular there");
    } finally {
      setEspressoPrice(admin, 2_000);
    }
  }

  @Test void handOverChargesTheAddOnPriceTheCustomerWasShown() throws Exception {
    String seller = staffToken("seller@lutiano.local");
    String admin = staffToken("admin@lutiano.local");
    String customer = newCustomer();
    openShift(seller);

    JsonNode product = body(mvc.perform(get(API + "/products/" + ESPRESSO).header("Authorization", "Bearer " + admin)).andReturn()).path("data");
    List<String> originalGroups = new ArrayList<>();
    product.path("addon_group_ids").forEach(g -> originalGroups.add(g.asText()));
    String group = body(mvc.perform(withJson(post(API + "/addon-groups").header("Authorization", "Bearer " + admin),
            Map.of("name", "Test group " + UUID.randomUUID(), "minSelect", 0, "sortOrder", 99, "active", true)))
        .andExpect(status().isCreated()).andReturn()).path("data").path("id").asText();
    String addon = body(mvc.perform(withJson(post(API + "/addons").header("Authorization", "Bearer " + admin),
            Map.of("name", "Test syrup " + UUID.randomUUID().toString().substring(0, 8), "priceXaf", 300, "sortOrder", 99, "active", true, "groupId", group)))
        .andExpect(status().isCreated()).andReturn()).path("data").path("id").asText();
    mvc.perform(withJson(put(API + "/products/" + ESPRESSO + "/addon-groups").header("Authorization", "Bearer " + admin), Map.of("groupIds", List.of(group))))
        .andExpect(status().isOk());
    try {
      JsonNode placed = body(mvc.perform(withJson(post(API + "/customer/orders")
              .header("Authorization", "Bearer " + customer).header("Idempotency-Key", UUID.randomUUID().toString()),
              Map.of("operationId", OPERATION, "lines", List.of(Map.of("productId", ESPRESSO, "quantity", 2, "addonIds", List.of(addon))))))
          .andExpect(status().isCreated()).andReturn()).path("data");
      String orderId = placed.path("id").asText();
      assertEquals(2 * (2_000 + 300), placed.path("total_xaf").asLong(), "two espressos with a syrup each");

      mvc.perform(post(API + "/seller/orders/" + orderId + "/accept").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());
      mvc.perform(post(API + "/seller/orders/" + orderId + "/ready").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());
      mvc.perform(withJson(put(API + "/addons/" + addon).header("Authorization", "Bearer " + admin),
              Map.of("name", "Test syrup", "priceXaf", 500, "sortOrder", 99, "active", true, "groupId", group))).andExpect(status().isOk());
      try {
        mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller),
                Map.of("cashReceivedXaf", 10_000, "pickupCode", placed.path("pickup_code").asText())))
            .andExpect(status().isOk());
        JsonNode collected = order(customer, orderId);
        assertEquals(2 * (2_000 + 300), collected.path("total_xaf").asLong(), "the add-on keeps the price it was shown at");
        JsonNode sale = body(mvc.perform(get(API + "/sales/" + collected.path("sale_id").asText()).header("Authorization", "Bearer " + seller)).andReturn()).path("data");
        assertEquals(2 * (2_000 + 300), sale.path("total_xaf").asLong(), "the sale is recorded with the placed add-on price");
        assertEquals(300, sale.path("lines").get(0).path("addons").get(0).path("unit_price_xaf").asLong(), "the sale line keeps the placed add-on price");
      } finally {
        mvc.perform(withJson(put(API + "/addons/" + addon).header("Authorization", "Bearer " + admin),
                Map.of("name", "Test syrup", "priceXaf", 300, "sortOrder", 99, "active", false, "groupId", group))).andExpect(status().isOk());
      }
    } finally {
      mvc.perform(withJson(put(API + "/products/" + ESPRESSO + "/addon-groups").header("Authorization", "Bearer " + admin), Map.of("groupIds", originalGroups)))
          .andExpect(status().isOk());
    }
  }

  @Test void handOverNeedsTheCodeTheCustomerShowsAndTheSellerDoesNotSeeIt() throws Exception {
    String seller = staffToken("seller@lutiano.local");
    String customer = newCustomer();
    openShift(seller);

    JsonNode placed = body(mvc.perform(withJson(post(API + "/customer/orders")
            .header("Authorization", "Bearer " + customer).header("Idempotency-Key", UUID.randomUUID().toString()),
            Map.of("operationId", OPERATION, "lines", List.of(Map.of("productId", ESPRESSO, "quantity", 1, "addonIds", List.of())))))
        .andExpect(status().isCreated()).andReturn()).path("data");
    String orderId = placed.path("id").asText();
    String code = placed.path("pickup_code").asText();
    assertTrue(code.matches("\\d{4}"), "the customer gets a four-digit pickup code");
    assertTrue(placed.path("accept_by").isTextual() || placed.path("accept_by").isNumber(), "the customer sees by when the order must be accepted");

    mvc.perform(post(API + "/seller/orders/" + orderId + "/accept").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());
    mvc.perform(post(API + "/seller/orders/" + orderId + "/ready").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());

    JsonNode forSeller = body(mvc.perform(get(API + "/seller/orders/" + orderId).header("Authorization", "Bearer " + seller)).andReturn()).path("data");
    assertTrue(forSeller.path("pickup_code").isMissingNode() || forSeller.path("pickup_code").isNull(), "the seller asks for the code; it is not shown to them");

    String wrong = code.equals("0000") ? "1111" : "0000";
    mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller), Map.of("cashReceivedXaf", 2_000, "pickupCode", wrong)))
        .andExpect(status().isConflict());
    mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller), Map.of("cashReceivedXaf", 2_000)))
        .andExpect(status().isConflict());
    assertEquals("READY", order(customer, orderId).path("status").asText(), "a refused hand-over changes nothing");

    mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller), Map.of("cashReceivedXaf", 2_000, "pickupCode", code)))
        .andExpect(status().isOk());
    assertEquals("COLLECTED", order(customer, orderId).path("status").asText());
  }

  @Test void aPickupCodeLocksAfterFiveWrongTriesUntilAnOverrideGivesAReason() throws Exception {
    String seller = staffToken("seller@lutiano.local");
    String admin = staffToken("admin@lutiano.local");
    String customer = newCustomer();
    openShift(seller);

    JsonNode placed = body(mvc.perform(withJson(post(API + "/customer/orders")
            .header("Authorization", "Bearer " + customer).header("Idempotency-Key", UUID.randomUUID().toString()),
            Map.of("operationId", OPERATION, "lines", List.of(Map.of("productId", ESPRESSO, "quantity", 1, "addonIds", List.of())))))
        .andExpect(status().isCreated()).andReturn()).path("data");
    String orderId = placed.path("id").asText();
    String code = placed.path("pickup_code").asText();
    String wrong = code.equals("0000") ? "1111" : "0000";
    mvc.perform(post(API + "/seller/orders/" + orderId + "/accept").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());
    mvc.perform(post(API + "/seller/orders/" + orderId + "/ready").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());

    for (int i = 0; i < PickupCodeAttempts.LOCK_AFTER; i++)
      mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller), Map.of("cashReceivedXaf", 2_000, "pickupCode", wrong)))
          .andExpect(status().isConflict());
    mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller), Map.of("cashReceivedXaf", 2_000, "pickupCode", code)))
        .andExpect(status().isConflict());
    assertEquals("READY", order(customer, orderId).path("status").asText(), "a locked order is not handed over on the code alone");

    mvc.perform(withJson(post(API + "/seller/orders/" + orderId + "/collect").header("Authorization", "Bearer " + seller),
            Map.of("cashReceivedXaf", 2_000, "overrideReason", "Customer lost the code; checked the phone number")))
        .andExpect(status().isOk());
    assertEquals("COLLECTED", order(customer, orderId).path("status").asText());

    JsonNode forAdmin = body(mvc.perform(get(API + "/orders/" + orderId).header("Authorization", "Bearer " + admin)).andReturn()).path("data");
    assertEquals("Customer lost the code; checked the phone number", forAdmin.path("pickup_override_reason").asText(), "admin sees why the code was skipped");
    assertEquals(PickupCodeAttempts.LOCK_AFTER, forAdmin.path("pickup_attempts").asInt());
  }

  private String newCustomer() throws Exception {
    return customerToken("+2376" + (10_000_000 + ThreadLocalRandom.current().nextInt(89_999_999)));
  }

  /** Opening an already open shift is a no-op for the tests. */
  private void openShift(String seller) throws Exception {
    mvc.perform(withJson(post(API + "/shifts/open").header("Authorization", "Bearer " + seller), Map.of()));
  }

  private JsonNode order(String customer, String orderId) throws Exception {
    return body(mvc.perform(get(API + "/customer/orders/" + orderId).header("Authorization", "Bearer " + customer)).andExpect(status().isOk()).andReturn()).path("data");
  }

  /** Changes the Espresso price through the admin API, keeping the rest of the product as seeded. */
  private void setEspressoPrice(String admin, long price) throws Exception {
    JsonNode current = body(mvc.perform(get(API + "/products/" + ESPRESSO).header("Authorization", "Bearer " + admin)).andExpect(status().isOk()).andReturn()).path("data");
    Map<String, Object> product = new HashMap<>();
    product.put("sku", "COF-ESP");
    product.put("name", "Espresso");
    product.put("category", current.path("category").asText());
    product.put("unit", current.path("unit").isNull() ? null : current.path("unit").asText(null));
    product.put("priceXaf", price);
    product.put("active", true);
    product.put("trackStock", true);
    product.put("loyaltyEligible", true);
    product.put("promotionEligible", true);
    product.put("requireVariants", false);
    mvc.perform(withJson(put(API + "/products/" + ESPRESSO).header("Authorization", "Bearer " + admin), product)).andExpect(status().isOk());
  }
}
