package com.lutiano.api.api;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The menu at a location lists what can be had there first, and a product leads to the locations that have it. */
class MenuAvailabilityTest extends ApiIntegrationTest {
  private static final String BONAPRISO = "10000000-0000-4000-8000-000000000001", AKWA = "10000000-0000-4000-8000-000000000002";
  private static final String TEA = "Availability tea";

  @Autowired private JdbcTemplate jdbc;
  private final List<String> products = new ArrayList<>();
  private String soldOut, atAkwa, untracked, sized;

  /** Four products of their own category. The menu order (sort_order) puts the one Akwa does not have first. */
  @BeforeEach void menu() {
    jdbc.update("insert into product_category(id,name,active,sort_order) values(?,?,true,99)", UUID.randomUUID().toString(), TEA);
    soldOut = product("Aged", "SIMPLE", null, true, 1);
    atAkwa = product("Black", "SIMPLE", null, true, 2);
    untracked = product("Chamomile", "SIMPLE", null, false, 3);
    sized = product("Darjeeling", "PARENT", null, true, 4);
    String small = product("Darjeeling small", "VARIANT", sized, true, 1), large = product("Darjeeling large", "VARIANT", sized, true, 2);
    stock(BONAPRISO, soldOut, 5);
    stock(AKWA, soldOut, 0);
    stock(AKWA, atAkwa, 3);
    stock(AKWA, small, 0);
    stock(AKWA, large, 2);
    cacheManager.getCache("catalogue").clear();
  }

  @AfterEach void remove() {
    for (String id : products) jdbc.update("delete from inventory_balance where product_id=?", id);
    for (String id : products.reversed()) jdbc.update("delete from product where id=?", id);
    jdbc.update("delete from product_category where name=?", TEA);
    cacheManager.getCache("catalogue").clear();
  }

  @Test void whatIsAvailableComesFirstAcrossPages() throws Exception {
    List<String> ids = new ArrayList<>();
    List<Boolean> available = new ArrayList<>();
    for (int page = 1; page <= 4; page++) {
      JsonNode data = data("/public/operations/" + AKWA + "/products?category=" + TEA + "&size=1&page=" + page);
      assertEquals(4, data.path("total").asInt());
      ids.add(data.path("items").get(0).path("id").asText());
      available.add(data.path("items").get(0).path("available").asBoolean());
    }
    assertEquals(List.of(atAkwa, untracked, sized, soldOut), ids, "available in menu order, then the rest");
    assertEquals(List.of(true, true, true, false), available);
  }

  @Test void theWholeMenuKeepsItsOwnOrder() throws Exception {
    assertEquals(List.of(soldOut, atAkwa, untracked, sized), ids(data("/public/products?category=" + TEA + "&size=10")));
  }

  @Test void aProductLeadsToTheLocationsThatHaveIt() throws Exception {
    assertEquals(List.of(BONAPRISO), locationsWith(soldOut));
    assertEquals(List.of(AKWA), locationsWith(atAkwa));
    assertEquals(List.of(AKWA), locationsWith(sized), "one size is enough");
    assertEquals(new HashSet<>(ids(data("/public/operations?size=100"))), new HashSet<>(locationsWith(untracked)), "stock is not tracked: everywhere");
    assertEquals(List.of(AKWA), ids(data("/public/operations?size=100&lat=4.05&lng=9.7&sort=distance&productId=" + atAkwa)), "with the other filters");
    jdbc.update("update product set active=false where id=?", atAkwa);
    assertEquals(List.of(), locationsWith(atAkwa), "off the menu: nowhere");
  }

  @Test void oneProductSaysWhetherALocationHasIt() throws Exception {
    assertFalse(data("/public/products/" + soldOut + "?operationId=" + AKWA).path("available").asBoolean(true));
    assertTrue(data("/public/products/" + soldOut + "?operationId=" + BONAPRISO).path("available").asBoolean(false));
    assertTrue(data("/public/products/" + soldOut).path("available").isMissingNode(), "no location, no answer");
    mvc.perform(get(API + "/public/products/" + soldOut + "?operationId=" + UUID.randomUUID())).andExpect(status().isNotFound());
  }

  private List<String> locationsWith(String product) throws Exception { return ids(data("/public/operations?size=100&productId=" + product)); }

  private static List<String> ids(JsonNode data) {
    List<String> out = new ArrayList<>();
    data.path("items").forEach(i -> out.add(i.path("id").asText()));
    return out;
  }

  private JsonNode data(String path) throws Exception { return body(mvc.perform(get(API + path)).andExpect(status().isOk()).andReturn()).path("data"); }

  private String product(String name, String kind, String parent, boolean trackStock, int order) {
    String id = UUID.randomUUID().toString();
    jdbc.update("insert into product(id,sku,name,price_xaf,active,category,kind,parent_id,variant_name,track_stock,sort_order) values(?,?,?,1000,true,?,?,?,?,?,?)",
        id, "T-" + id.substring(0, 8), name, TEA, kind, parent, parent == null ? null : name, trackStock, order);
    products.add(id);
    return id;
  }

  private void stock(String operation, String product, int quantity) {
    jdbc.update("insert into inventory_balance(operation_id,product_id,quantity) values(?,?,?)", operation, product, quantity);
  }
}
