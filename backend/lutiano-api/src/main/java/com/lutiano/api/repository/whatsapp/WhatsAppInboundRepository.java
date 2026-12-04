package com.lutiano.api.repository.whatsapp;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** The webhook inbox: one row per WhatsApp message, deduplicated on its message id (wamid). */
@Repository
public class WhatsAppInboundRepository {
  private final JdbcTemplate db;

  public WhatsAppInboundRepository(JdbcTemplate db) { this.db = db; }

  /** Stores a message once. Returns false when the same message id was already stored (a duplicate delivery). */
  public boolean insertIfAbsent(String wamid, String waId, String kind, String payload, long metaTimestamp) {
    return db.update("insert ignore into whatsapp_inbound_message(wamid,wa_id,kind,payload,meta_ts,next_attempt_at) values(?,?,?,?,?,UTC_TIMESTAMP())",
        wamid, waId, kind, payload, metaTimestamp) == 1;
  }

  /** The oldest message of a number that is still waiting, if one is due. */
  public Optional<Map<String, Object>> nextDue(String waId) {
    return db.queryForList("select * from whatsapp_inbound_message where wa_id=? and status='RECEIVED' and next_attempt_at<=UTC_TIMESTAMP() "
        + "order by meta_ts, id limit 1", waId).stream().findFirst();
  }

  /** Locks a message row and returns it only if it is still waiting (another worker may have finished it first). */
  public Optional<Map<String, Object>> lockIfWaiting(long id) {
    return db.queryForList("select * from whatsapp_inbound_message where id=? and status='RECEIVED' for update", id).stream().findFirst();
  }

  public void markProcessed(long id) {
    db.update("update whatsapp_inbound_message set status='PROCESSED', error=null where id=?", id);
  }

  /** A failed attempt: wait a little and try again. */
  public void scheduleRetry(long id, int attempts, int delaySeconds, String error) {
    db.update("update whatsapp_inbound_message set attempts=?, next_attempt_at=DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND), error=? where id=?",
        attempts, delaySeconds, truncate(error), id);
  }

  public void markFailed(long id, int attempts, String error) {
    db.update("update whatsapp_inbound_message set status='FAILED', attempts=?, error=? where id=?", attempts, truncate(error), id);
  }

  public List<Map<String, Object>> failedSince(int days) {
    return db.queryForList("select id, wa_id, error, updated_at from whatsapp_inbound_message where status='FAILED' and updated_at>=DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)", days);
  }

  /** Housekeeping: finished messages older than the given days are removed. */
  public int purgeProcessedOlderThan(int days) {
    return db.update("delete from whatsapp_inbound_message where status in ('PROCESSED','FAILED') and updated_at<DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)", days);
  }

  private static String truncate(String s) { return s == null ? null : (s.length() > 500 ? s.substring(0, 500) : s); }
}
