package com.lutiano.api.repository.whatsapp;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Navigation state per WhatsApp number. Temporary: an inactivity timeout resets it (the cart is stored elsewhere). */
@Repository
public class WhatsAppConversationRepository {
  private final JdbcTemplate db;

  public WhatsAppConversationRepository(JdbcTemplate db) { this.db = db; }

  /** Creates the conversation for a number the first time it writes. */
  public void ensure(String waId, String language, int timeoutMinutes) {
    db.update("insert ignore into whatsapp_conversation(id,wa_id,language,state,version,last_message_at,expires_at) "
            + "values(?,?,?,'MENU',0,UTC_TIMESTAMP(),DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE))",
        UUID.randomUUID().toString(), waId, language, timeoutMinutes);
  }

  /**
   * Reads the conversation and locks its row until the surrounding transaction ends, so one number is handled at a time.
   * {@code expired} is true when the inactivity timeout has passed.
   */
  public Optional<Map<String, Object>> lock(String waId) {
    return db.queryForList("select c.*, (c.expires_at<UTC_TIMESTAMP()) expired from whatsapp_conversation c where c.wa_id=? for update", waId)
        .stream().findFirst();
  }

  /** Saves a new state (the version goes up by one) and pushes the expiry forward. */
  public void save(String waId, String state, String nav, String language, int timeoutMinutes) {
    db.update("update whatsapp_conversation set state=?, nav=?, language=?, version=version+1, last_message_at=UTC_TIMESTAMP(), "
            + "expires_at=DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE) where wa_id=?", state, nav, language, timeoutMinutes, waId);
  }

  /** Numbers that have a received message waiting, for the sweep. */
  public List<String> waitingNumbers() {
    return db.queryForList("select distinct wa_id from whatsapp_inbound_message where status='RECEIVED' and next_attempt_at<=UTC_TIMESTAMP()", String.class);
  }
}
