package com.lutiano.api.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Ending someone's sessions elsewhere also stops their phones receiving push notifications: the server forgets those phones. */
class DeviceTokenRevocationTest extends ApiIntegrationTest {
  @Autowired JdbcTemplate db;

  @Test void signingOutEveryDeviceForgetsTheStaffMembersPhones() throws Exception {
    String seller = staffToken("seller@lutiano.local");
    String phone = register(seller, "/me/notifications/devices");
    String other = register(staffToken("admin@lutiano.local"), "/me/notifications/devices");

    mvc.perform(post(API + "/me/sessions/revoke").header("Authorization", "Bearer " + seller)).andExpect(status().isOk());

    assertEquals(0, phones(phone), "the seller's phone is forgotten");
    assertEquals(1, phones(other), "someone else's phone is untouched");
  }

  @Test void signingOutEveryDeviceForgetsTheCustomersPhones() throws Exception {
    String customer = customerToken("+2376" + ThreadLocalRandom.current().nextInt(10_000_000, 99_999_999));
    String phone = register(customer, "/customer/notifications/devices");

    mvc.perform(post(API + "/customer/me/sessions/revoke").header("Authorization", "Bearer " + customer)).andExpect(status().isOk());

    assertEquals(0, phones(phone));
  }

  @Test void anAdministratorSigningAStaffMemberOutForgetsTheirPhones() throws Exception {
    String admin = staffToken("admin@lutiano.local");
    String phone = register(staffToken("seller@lutiano.local"), "/me/notifications/devices");

    mvc.perform(post(API + "/staff/" + staffId("seller@lutiano.local") + "/revoke-sessions").header("Authorization", "Bearer " + admin))
        .andExpect(status().isOk());

    assertEquals(0, phones(phone));
  }

  @Test void deactivatingAStaffMemberForgetsTheirPhones() throws Exception {
    String admin = staffToken("admin@lutiano.local");
    String id = staffId("inventory@lutiano.local");
    String phone = register(staffToken("inventory@lutiano.local"), "/me/notifications/devices");
    try {
      mvc.perform(withJson(post(API + "/staff/" + id + "/deactivate").header("Authorization", "Bearer " + admin), Map.of("reason", "Left the company")))
          .andExpect(status().isOk());
      assertEquals(0, phones(phone));
    } finally {
      mvc.perform(post(API + "/staff/" + id + "/activate").header("Authorization", "Bearer " + admin)).andExpect(status().isOk());
    }
  }

  private String register(String token, String path) throws Exception {
    String phone = "test-phone-" + UUID.randomUUID();
    mvc.perform(withJson(post(API + path).header("Authorization", "Bearer " + token), Map.of("token", phone, "platform", "ANDROID")))
        .andExpect(status().is2xxSuccessful());
    assertEquals(1, phones(phone), "the phone is registered");
    return phone;
  }

  private int phones(String token) {
    return db.queryForObject("select count(*) from device_token where token=?", Integer.class, token);
  }

  private String staffId(String email) {
    return db.queryForObject("select id from staff_user where email=?", String.class, email);
  }
}
