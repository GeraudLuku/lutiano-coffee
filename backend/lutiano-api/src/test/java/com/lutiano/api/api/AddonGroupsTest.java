package com.lutiano.api.api;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Add-on groups: what a customer may choose from a group, the default add-on, prices taken from the catalogue, and what
 * happens when an add-on moves between groups. Espresso is the product under test and its groups are restored afterwards.
 */
class AddonGroupsTest extends ApiIntegrationTest {
  private static final String OPERATION = "10000000-0000-4000-8000-000000000001";   // Bonapriso Cafe, seeded by V2
  private static final String ESPRESSO = "30000000-0000-4000-8000-000000000001";    // 2,000 XAF in V2
  private static final long ESPRESSO_XAF = 2_000;

  @Autowired private JdbcTemplate jdbc;
  private String admin;
  private String customer;
  private List<String> originalGroups;
  private List<Map<String, Object>> savedHours;

  @BeforeEach void setUp() throws Exception {
    admin = staffToken("admin@lutiano.local");
    String seller = staffToken("seller@lutiano.local");
    customer = signUpCustomer();
    savedHours = jdbc.queryForList("SELECT weekday, opens, closes FROM operation_hours WHERE operation_id = ?", OPERATION);
    jdbc.update("DELETE FROM operation_hours WHERE operation_id = ?", OPERATION);
    evictOperationHours();
    mvc.perform(withJson(post(API + "/shifts/open").header("Authorization", "Bearer " + seller), Map.of()));
    originalGroups = new ArrayList<>();
    product().path("addon_group_ids").forEach(g -> originalGroups.add(g.asText()));
  }

  @AfterEach void restore() throws Exception {
    mvc.perform(withJson(put(API + "/products/" + ESPRESSO + "/addon-groups").header("Authorization", "Bearer " + admin), Map.of("groupIds", originalGroups)))
        .andExpect(status().isOk());
    jdbc.update("DELETE FROM operation_hours WHERE operation_id = ?", OPERATION);
    evictOperationHours();
    for (Map<String, Object> h : savedHours) {
      jdbc.update("INSERT INTO operation_hours (operation_id, weekday, opens, closes) VALUES (?, ?, ?, ?)", OPERATION, h.get("weekday"), h.get("opens"), h.get("closes"));
    }
  }

  @Test void aRequiredGroupWithNoDefaultNeedsAChoice() throws Exception {
    String shots = group("Shots", 1, 1, null);
    String single = addon(shots, named("Single"), 0);
    String doubleShot = addon(shots, named("Double"), 500);
    linkOnly(shots);

    place(List.of()).andExpect(status().isConflict());
    assertEquals(ESPRESSO_XAF, placedTotal(place(List.of(single))), "a free choice costs the product price only");
    assertEquals(ESPRESSO_XAF + 500, placedTotal(place(List.of(doubleShot))), "a paid choice adds its price");
  }

  @Test void aFreeDefaultIsAddedWhenARequiredGroupIsEmpty() throws Exception {
    String shots = group("Shots", 1, 1, null);
    String single = addon(shots, named("Single"), 0);
    String doubleShot = addon(shots, named("Double"), 500);
    setDefault(shots, single);
    linkOnly(shots);

    assertEquals(ESPRESSO_XAF, placedTotal(place(List.of())), "the free default fills the empty required group");
    assertEquals(ESPRESSO_XAF + 500, placedTotal(place(List.of(doubleShot))), "a choice is never replaced by the default");
  }

  @Test void aPaidDefaultIsRefused() throws Exception {
    String extras = group("Extras", 0, 1, null);
    String paid = addon(extras, named("Paid"), 300);
    mvc.perform(withJson(put(API + "/addon-groups/" + extras).header("Authorization", "Bearer " + admin), groupBody("Extras", 0, 1, paid)))
        .andExpect(status().isBadRequest());
  }

  @Test void aDeactivatedDefaultStopsBeingTheDefault() throws Exception {
    String shots = group("Shots", 1, 1, null);
    String singleName = named("Single");
    String single = addon(shots, singleName, 0);
    addon(shots, named("Double"), 500);
    setDefault(shots, single);
    linkOnly(shots);
    assertEquals(ESPRESSO_XAF, placedTotal(place(List.of())));

    mvc.perform(withJson(put(API + "/addons/" + single).header("Authorization", "Bearer " + admin), addonBody(singleName, 0, false, shots)))
        .andExpect(status().isOk());
    place(List.of()).andExpect(status().isConflict());
  }

  @Test void aGroupOverItsMaximumIsRefused() throws Exception {
    String extras = group("Extras", 0, 1, null);
    String a = addon(extras, named("First"), 0);
    String b = addon(extras, named("Second"), 0);
    linkOnly(extras);

    place(List.of(a, b)).andExpect(status().isConflict());
    assertEquals(ESPRESSO_XAF, placedTotal(place(List.of(a))));
  }

  @Test void anAddOnFromAGroupThatIsNotLinkedIsRefused() throws Exception {
    String linked = group("Linked", 0, null, null);
    addon(linked, named("Free"), 0);
    linkOnly(linked);
    String unlinked = group("Unlinked", 0, null, null);
    String other = addon(unlinked, named("Other"), 100);

    place(List.of(other)).andExpect(status().isConflict());
  }

  @Test void aGroupThatIsInactiveIsNotOffered() throws Exception {
    String retired = group("Retired", 0, null, null);
    String a = addon(retired, named("Old"), 0);
    mvc.perform(withJson(put(API + "/addon-groups/" + retired).header("Authorization", "Bearer " + admin), groupBody("Retired", 0, null, null, false)))
        .andExpect(status().isOk());
    linkOnly(retired);

    place(List.of(a)).andExpect(status().isConflict());
    assertFalse(publicGroupIds().contains(retired), "an inactive group is not on the menu");
  }

  @Test void movingAnAddOnWithoutOfferingTheNewGroupRemovesItFromProducts() throws Exception {
    String oldGroup = group("Old", 0, null, null);
    String newGroup = group("New", 0, null, null);
    String name = named("Mover");
    String a = addon(oldGroup, name, 100);
    linkOnly(oldGroup);
    assertTrue(productAddonIds().contains(a), "offered through the old group before the move");

    mvc.perform(withJson(put(API + "/addons/" + a).header("Authorization", "Bearer " + admin), addonBody(name, 100, true, newGroup)))
        .andExpect(status().isOk());
    assertFalse(productAddonIds().contains(a), "not offered once it is in a group the product does not have");
  }

  @Test void movingAnAddOnAndOfferingTheNewGroupKeepsItOnTheProducts() throws Exception {
    String oldGroup = group("Old", 0, null, null);
    String newGroup = group("New", 0, null, null);
    String name = named("Mover");
    String a = addon(oldGroup, name, 100);
    linkOnly(oldGroup);

    Map<String, Object> move = addonBody(name, 100, true, newGroup);
    move.put("linkGroupToCurrentProducts", true);
    mvc.perform(withJson(put(API + "/addons/" + a).header("Authorization", "Bearer " + admin), move)).andExpect(status().isOk());
    assertTrue(productAddonIds().contains(a), "still offered, now through the new group");
    assertTrue(product().path("addon_group_ids").toString().contains(newGroup), "the new group is linked to the product");
  }

  @Test void theCatalogueOffersGroupsWithTheirRulesAndTheFlatListStillWorks() throws Exception {
    String shots = group("Shots", 1, 1, null);
    String single = addon(shots, named("Single"), 0);
    String doubleShot = addon(shots, named("Double"), 500);
    setDefault(shots, single);
    linkOnly(shots);

    JsonNode espresso = publicEspresso();
    JsonNode groups = espresso.path("addon_groups");
    JsonNode mine = null;
    for (JsonNode g : groups) if (shots.equals(g.path("id").asText())) mine = g;
    assertTrue(mine != null, "the public product lists its groups");
    assertEquals(1, mine.path("min_select").asInt());
    assertEquals(1, mine.path("max_select").asInt());
    assertEquals(single, mine.path("default_addon_id").asText());
    assertEquals(2, mine.path("addons").size());
    List<String> flat = new ArrayList<>();
    espresso.path("addons").forEach(a -> flat.add(a.path("id").asText()));
    assertTrue(flat.containsAll(List.of(single, doubleShot)), "the flat list still carries the add-ons for older apps");
  }

  @Test void theFlatListKeepsTheAddOnsOwnOrderAcrossGroups() throws Exception {
    String first = group("Order first", 0, null, null);
    String second = group("Order second", 0, null, null);
    String zeta = addon(first, named("Zeta"), 0);
    String alpha = addon(second, named("Alpha"), 0);
    mvc.perform(withJson(put(API + "/products/" + ESPRESSO + "/addon-groups").header("Authorization", "Bearer " + admin), Map.of("groupIds", List.of(first, second))))
        .andExpect(status().isOk());

    // group by group the list would read Zeta first; the add-ons' own order puts Alpha first
    List<String> flat = new ArrayList<>();
    publicEspresso().path("addons").forEach(a -> flat.add(a.path("id").asText()));
    assertEquals(List.of(alpha, zeta), flat);
  }

  @Test void groupRulesAreValidated() throws Exception {
    mvc.perform(withJson(post(API + "/addon-groups").header("Authorization", "Bearer " + admin), groupBody("Bad", -1, null, null)))
        .andExpect(status().isBadRequest());
    mvc.perform(withJson(post(API + "/addon-groups").header("Authorization", "Bearer " + admin), groupBody("Bad", 2, 1, null)))
        .andExpect(status().isBadRequest());
    mvc.perform(withJson(post(API + "/addon-groups").header("Authorization", "Bearer " + admin), groupBody("Bad", 0, 0, null)))
        .andExpect(status().isBadRequest());
  }

  @Test void anAddOnNameIsLimitedToFortyCharacters() throws Exception {
    String groupId = body(mvc.perform(withJson(post(API + "/addon-groups").header("Authorization", "Bearer " + admin),
            groupBody("Name limit " + UUID.randomUUID().toString().substring(0, 8), 0, null, null))).andReturn()).path("data").path("id").asText();
    String fortyChars = UUID.randomUUID().toString().replace("-", "") + "abcdefgh";
    mvc.perform(withJson(post(API + "/addons").header("Authorization", "Bearer " + admin), addonBody(fortyChars + "x", 100, true, groupId)))
        .andExpect(status().isBadRequest());
    mvc.perform(withJson(post(API + "/addons").header("Authorization", "Bearer " + admin), addonBody(fortyChars, 100, true, groupId)))
        .andExpect(status().isCreated());
  }

  @Test void anAddOnNeedsAGroup() throws Exception {
    mvc.perform(withJson(post(API + "/addons").header("Authorization", "Bearer " + admin),
            Map.of("name", "Loose " + UUID.randomUUID().toString().substring(0, 8), "priceXaf", 100, "sortOrder", 0, "active", true)))
        .andExpect(status().isBadRequest());
  }

  // ----- helpers -----

  private JsonNode product() throws Exception {
    return body(mvc.perform(get(API + "/products/" + ESPRESSO).header("Authorization", "Bearer " + admin)).andExpect(status().isOk()).andReturn()).path("data");
  }

  private List<String> productAddonIds() throws Exception {
    List<String> ids = new ArrayList<>();
    product().path("addons").forEach(a -> ids.add(a.path("id").asText()));
    return ids;
  }

  private JsonNode publicEspresso() throws Exception {
    JsonNode items = body(mvc.perform(get(API + "/public/operations/" + OPERATION + "/products?size=200")).andExpect(status().isOk()).andReturn()).path("data").path("items");
    for (JsonNode p : items) if (ESPRESSO.equals(p.path("id").asText())) return p;
    throw new AssertionError("Espresso is not on the public menu");
  }

  private List<String> publicGroupIds() throws Exception {
    List<String> ids = new ArrayList<>();
    publicEspresso().path("addon_groups").forEach(g -> ids.add(g.path("id").asText()));
    return ids;
  }

  private String group(String name, int min, Integer max, String defaultAddonId) throws Exception {
    return body(mvc.perform(withJson(post(API + "/addon-groups").header("Authorization", "Bearer " + admin), groupBody(name + " " + suffix(), min, max, defaultAddonId)))
        .andExpect(status().isCreated()).andReturn()).path("data").path("id").asText();
  }

  /** Creates an add-on with a name unique to this test run; {@link #named} gives the same name again for updates. */
  private String addon(String groupId, String name, long price) throws Exception {
    return body(mvc.perform(withJson(post(API + "/addons").header("Authorization", "Bearer " + admin), addonBody(name, price, true, groupId)))
        .andExpect(status().isCreated()).andReturn()).path("data").path("id").asText();
  }

  private static String named(String base) { return base + " " + suffix(); }

  private void setDefault(String groupId, String addonId) throws Exception {
    mvc.perform(withJson(put(API + "/addon-groups/" + groupId).header("Authorization", "Bearer " + admin), groupBody("Group " + groupId.substring(0, 8), 1, 1, addonId)))
        .andExpect(status().isOk());
  }

  private void linkOnly(String groupId) throws Exception {
    mvc.perform(withJson(put(API + "/products/" + ESPRESSO + "/addon-groups").header("Authorization", "Bearer " + admin), Map.of("groupIds", List.of(groupId))))
        .andExpect(status().isOk());
  }

  private static Map<String, Object> groupBody(String name, int min, Integer max, String defaultAddonId) {
    return groupBody(name, min, max, defaultAddonId, true);
  }

  private static Map<String, Object> groupBody(String name, int min, Integer max, String defaultAddonId, boolean active) {
    Map<String, Object> m = new java.util.HashMap<>();
    m.put("name", name);
    m.put("minSelect", min);
    if (max != null) m.put("maxSelect", max);
    if (defaultAddonId != null) m.put("defaultAddonId", defaultAddonId);
    m.put("sortOrder", 99);
    m.put("active", active);
    return m;
  }

  private static Map<String, Object> addonBody(String name, long price, boolean active, String groupId) {
    return new java.util.HashMap<>(Map.of("name", name, "priceXaf", price, "sortOrder", 99, "active", active, "groupId", groupId));
  }

  /**
   * Signs up a customer from its own client address: sign-ups are limited per address per minute, and the other tests
   * sign up from the default address.
   */
  private String signUpCustomer() throws Exception {
    String address = "10." + ThreadLocalRandom.current().nextInt(256) + "." + ThreadLocalRandom.current().nextInt(256) + ".7";
    String phone = "+2376" + (10_000_000 + ThreadLocalRandom.current().nextInt(89_999_999));
    mvc.perform(withJson(post(API + "/customer/auth/signup").header("X-Forwarded-For", address),
        Map.of("fullName", "Add-on Customer", "phone", phone, "password", PASSWORD, "language", "fr", "acceptTerms", true)));
    return body(mvc.perform(withJson(post(API + "/customer/auth/signup/verify").header("X-Forwarded-For", address), Map.of("phone", phone, "code", DEV_CODE)))
        .andReturn()).path("data").path("token").asText();
  }

  /** Places a one-drink order for the test customer, with the given add-ons. */
  private ResultActions place(List<String> addonIds) throws Exception {
    return mvc.perform(withJson(post(API + "/customer/orders").header("Authorization", "Bearer " + customer).header("Idempotency-Key", UUID.randomUUID().toString()),
        Map.of("operationId", OPERATION, "lines", List.of(Map.of("productId", ESPRESSO, "quantity", 1, "addonIds", addonIds)))));
  }

  private long placedTotal(ResultActions placed) throws Exception {
    return body(placed.andExpect(status().isCreated()).andReturn()).path("data").path("total_xaf").asLong();
  }

  private static String suffix() { return UUID.randomUUID().toString().substring(0, 8); }
}
