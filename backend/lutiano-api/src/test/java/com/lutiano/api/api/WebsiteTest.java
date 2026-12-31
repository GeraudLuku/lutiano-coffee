package com.lutiano.api.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.lutiano.api.utils.Periods;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** What the public website uses: the contact details, and event requests that land in the team's support inbox. */
class WebsiteTest extends ApiIntegrationTest {
  private static final String NAME = "Website Visitor";

  @Autowired private JdbcTemplate jdbc;
  private static int visitors;   // a new address each time, so the per-address limit does not carry over

  @AfterEach void remove() {
    jdbc.update("delete from support_request where requester_type='WEBSITE'");
    jdbc.update("delete from notification_delivery where event_key='EVENT_REQUESTED'");
  }

  @Test void theContactDetailsAreTheOnlyBusinessDetailsShown() throws Exception {
    JsonNode data = body(mvc.perform(get(API + "/public/business")).andExpect(status().isOk()).andReturn()).path("data");
    List<String> fields = new ArrayList<>();
    data.fieldNames().forEachRemaining(fields::add);
    assertTrue(List.of("name", "phone", "email", "address").containsAll(fields), "only contact details: " + fields);
    assertTrue(fields.contains("name"));
  }

  @Test void aRequestReachesTheInboxAndIsAnsweredByStatusOnly() throws Exception {
    String reference = body(send(request(Map.of()), visitor()).andExpect(status().isCreated()).andReturn()).path("data").path("reference").asText();
    String admin = "Bearer " + staffToken("admin@lutiano.local");

    JsonNode items = body(mvc.perform(get(API + "/support?requester=WEBSITE").header("Authorization", admin)).andExpect(status().isOk()).andReturn()).path("data").path("items");
    assertEquals(1, items.size());
    JsonNode r = items.get(0);
    assertEquals(reference, r.path("reference").asText());
    assertEquals(NAME, r.path("user_name").asText());
    assertEquals("+237671234567", r.path("contact_phone").asText(), "stored in one form");
    assertEquals("EVENT", r.path("type").asText());
    assertTrue(r.path("subject").asText().startsWith("Conference · "));
    assertEquals(jdbc.queryForObject("select count(*) from staff_user where active=true and approval_alerts=true and role='ADMIN'", Integer.class),
        jdbc.queryForObject("select count(*) from notification_delivery where event_key='EVENT_REQUESTED'", Integer.class), "the administrators are told");

    String reply = API + "/support/" + r.path("id").asText() + "/reply";
    mvc.perform(withJson(post(reply).header("Authorization", admin), Map.of("status", "RESOLVED", "reply", "Hello"))).andExpect(status().isBadRequest());
    JsonNode saved = body(mvc.perform(withJson(post(reply).header("Authorization", admin), Map.of("status", "RESOLVED"))).andExpect(status().isOk()).andReturn()).path("data");
    assertEquals("RESOLVED", saved.path("status").asText());
  }

  @Test void aBadRequestIsRefused() throws Exception {
    for (Map<String, Object> wrong : List.<Map<String, Object>>of(
        Map.of("date", Periods.today().minusDays(1).toString()), Map.of("phone", "abc"), Map.of("email", "not-an-email"),
        Map.of("guests", 0), Map.of("name", " "), Map.of("eventType", ""), Map.of("details", ""), Map.of("website", "http://spam.example"))) {
      send(request(wrong), visitor()).andExpect(status().isBadRequest());
    }
    assertEquals(0, jdbc.queryForObject("select count(*) from support_request where requester_type='WEBSITE'", Integer.class));
  }

  @Test void theEmailIsOptionalAndTodayIsFine() throws Exception {
    send(request(Map.of("email", "", "date", Periods.today().toString())), visitor()).andExpect(status().isCreated());
  }

  @Test void oneAddressCannotFloodTheInbox() throws Exception {
    String address = visitor();
    int refused = 0;
    for (int i = 0; i < 8; i++) if (send(request(Map.of()), address).andReturn().getResponse().getStatus() == 429) refused++;
    assertTrue(refused >= 2, "at most 3 a minute, even when the minute changes on the way");
  }

  /** Requests sent together can block each other in the database: one may then fail, but a reference is only given for a saved request. */
  @Test void aReferenceIsOnlyGivenForASavedRequest() throws Exception {
    List<String> addresses = Stream.generate(this::visitor).limit(24).toList();
    List<String> given;
    try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
      given = pool.invokeAll(addresses.stream().<Callable<String>>map(a -> () -> {
        var response = send(request(Map.of()), a).andReturn();
        return response.getResponse().getStatus() == 201 ? body(response).path("data").path("reference").asText() : null;
      }).toList()).stream().map(f -> f.resultNow()).filter(Objects::nonNull).sorted().toList();
    }
    assertEquals(jdbc.queryForList("select reference from support_request where requester_type='WEBSITE' order by reference", String.class), given);
  }

  @Test void theAppsCannotSendAnEventRequest() throws Exception {
    mvc.perform(multipart(API + "/me/support").param("type", "EVENT").param("subject", "x").param("description", "x")
        .header("Authorization", "Bearer " + staffToken("seller@lutiano.local"))).andExpect(status().isBadRequest());
  }

  private String visitor() { return "203.0.113." + (++visitors); }

  private ResultActions send(Map<String, Object> request, String address) throws Exception {
    return mvc.perform(withJson(post(API + "/public/event-requests").header("X-Forwarded-For", address), request));
  }

  private static Map<String, Object> request(Map<String, Object> changes) {
    Map<String, Object> r = new HashMap<>(Map.of("eventType", "Conference", "date", Periods.today().plusDays(10).toString(), "guests", 40,
        "details", "Douala, 09:00", "name", NAME, "phone", "671 23 45 67", "email", "visitor@example.com"));
    r.putAll(changes);
    return r;
  }
}
