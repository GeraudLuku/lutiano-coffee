package com.lutiano.api.repository.whatsapp;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * The outbox: every reply is written here in the same transaction as the change it answers, then sent right after that
 * transaction. Also holds each message's delivery status as Meta reports it (status webhooks), keyed by the Meta message id.
 */
@Repository
public class WhatsAppOutboundRepository {
  private final JdbcTemplate db;

  public WhatsAppOutboundRepository(JdbcTemplate db) { this.db = db; }

  public void insert(String waId, String conversationId, String messageType, String payload) {
    db.update("insert into whatsapp_outbound_message(wa_id,conversation_id,message_type,payload,status) values(?,?,?,?,'PENDING')",
        waId, conversationId, messageType, payload);
  }

  /** The replies of a number that are still waiting to be sent, oldest first. */
  public List<Map<String, Object>> pending(String waId) {
    return db.queryForList("select id, payload from whatsapp_outbound_message where wa_id=? and status='PENDING' order by id", waId);
  }

  /** Takes a reply for sending. Only one caller wins, so a reply is never sent twice. */
  public boolean claim(long id) {
    return db.update("update whatsapp_outbound_message set status='SENDING' where id=? and status='PENDING'", id) == 1;
  }

  public void markSent(long id, String wamid, String status) {
    db.update("update whatsapp_outbound_message set status=?, wamid=?, error=NULL, error_code=NULL where id=?", status, wamid, id);
  }

  public void markFailed(long id, String errorCode, String error) {
    db.update("update whatsapp_outbound_message set status='FAILED', error_code=?, error=? where id=?", errorCode, truncate(error), id);
  }

  /** After a permanent refusal, the later replies to the same number are not sent (they would answer a conversation that broke). */
  public void skipLaterFor(String waId, long id) {
    db.update("update whatsapp_outbound_message set status='SKIPPED' where wa_id=? and id>? and status='PENDING'", waId, id);
  }

  /** The last delivery status recorded for a Meta message id, if the message is known to us. */
  public Optional<String> deliveryStatus(String wamid) {
    List<String> rows = db.query("select delivery_status from whatsapp_outbound_message where wamid=?", (rs, n) -> rs.getString(1), wamid);
    return rows.isEmpty() ? Optional.empty() : Optional.ofNullable(rows.get(0));
  }

  public void setDeliveryStatus(String wamid, String status, String errorCode, String error) {
    db.update("update whatsapp_outbound_message set delivery_status=?, error_code=?, error=? where wamid=?", status, errorCode, error, wamid);
  }

  private static String truncate(String s) { return s == null ? null : (s.length() > 500 ? s.substring(0, 500) : s); }
}
