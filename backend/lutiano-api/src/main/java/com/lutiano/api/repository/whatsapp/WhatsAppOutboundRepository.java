package com.lutiano.api.repository.whatsapp;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * The outbox: every reply is written here in the same transaction as the change it answers, then sent by a worker. Also holds
 * each message's delivery status as Meta reports it (status webhooks), keyed by the Meta message id.
 */
@Repository
public class WhatsAppOutboundRepository {
  /** How long a claimed row may stay "sending" before another worker takes it over (the worker crashed). */
  static final int LEASE_SECONDS = 60;
  private final JdbcTemplate db;

  public WhatsAppOutboundRepository(JdbcTemplate db) { this.db = db; }

  public void insert(String waId, String conversationId, String messageType, String payload) {
    db.update("insert into whatsapp_outbound_message(wa_id,conversation_id,message_type,payload,status,next_attempt_at) values(?,?,?,?,'PENDING',UTC_TIMESTAMP())",
        waId, conversationId, messageType, payload);
  }

  /**
   * Rows ready to send, oldest first. A row waits while an older row of the same number is still unsent, so replies arrive in order.
   */
  public List<Long> claimable(int limit) {
    return db.queryForList("select o.id from whatsapp_outbound_message o where ((o.status='PENDING' and o.next_attempt_at<=UTC_TIMESTAMP()) "
        + "or (o.status='SENDING' and o.lease_until<UTC_TIMESTAMP())) and not exists (select 1 from whatsapp_outbound_message e "
        + "where e.wa_id=o.wa_id and e.id<o.id and e.status in ('PENDING','SENDING')) order by o.id limit ?", Long.class, limit);
  }

  /** Takes a row for sending. Only one worker wins: the update succeeds for one caller. */
  public boolean claim(long id) {
    return db.update("update whatsapp_outbound_message set status='SENDING', attempts=attempts+1, lease_until=DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND) "
        + "where id=? and (status='PENDING' or (status='SENDING' and lease_until<UTC_TIMESTAMP()))", LEASE_SECONDS, id) == 1;
  }

  public Optional<Map<String, Object>> find(long id) {
    return db.queryForList("select * from whatsapp_outbound_message where id=?", id).stream().findFirst();
  }

  public void markSent(long id, String wamid, String status) {
    db.update("update whatsapp_outbound_message set status=?, wamid=?, lease_until=NULL, error=NULL, error_code=NULL where id=?", status, wamid, id);
  }

  public void scheduleRetry(long id, int delaySeconds, String error) {
    db.update("update whatsapp_outbound_message set status='PENDING', lease_until=NULL, error=?, next_attempt_at=DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND) where id=?",
        truncate(error), delaySeconds, id);
  }

  public void markFailed(long id, String errorCode, String error) {
    db.update("update whatsapp_outbound_message set status='FAILED', lease_until=NULL, error_code=?, error=? where id=?", errorCode, truncate(error), id);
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

  public int purgeOlderThan(int days) {
    return db.update("delete from whatsapp_outbound_message where status in ('SENT','FAILED','SKIPPED','LOGGED') and updated_at<DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)", days);
  }

  private static String truncate(String s) { return s == null ? null : (s.length() > 500 ? s.substring(0, 500) : s); }
}
