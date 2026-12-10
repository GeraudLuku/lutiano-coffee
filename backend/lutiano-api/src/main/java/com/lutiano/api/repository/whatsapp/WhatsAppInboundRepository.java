package com.lutiano.api.repository.whatsapp;

import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** The webhook inbox: one row per WhatsApp message, deduplicated on its message id (wamid). */
@Repository
public class WhatsAppInboundRepository {
  private final JdbcTemplate db;

  public WhatsAppInboundRepository(JdbcTemplate db) { this.db = db; }

  /** Stores a message once. Returns its row id, or empty when the same message id was already stored (a duplicate delivery). */
  public Optional<Long> insertIfAbsent(String wamid, String waId, String kind, String payload, long metaTimestamp) {
    int added = db.update("insert ignore into whatsapp_inbound_message(wamid,wa_id,kind,payload,meta_ts) values(?,?,?,?,?)",
        wamid, waId, kind, payload, metaTimestamp);
    return added == 1
        ? Optional.of(db.queryForObject("select id from whatsapp_inbound_message where wamid=?", Long.class, wamid))
        : Optional.empty();
  }

  /** Locks a message row and returns it only if it is still waiting (a concurrent request may have finished it first). */
  public Optional<Map<String, Object>> lockIfWaiting(long id) {
    return db.queryForList("select * from whatsapp_inbound_message where id=? and status='RECEIVED' for update", id).stream().findFirst();
  }

  public void markProcessed(long id) {
    db.update("update whatsapp_inbound_message set status='PROCESSED', error=null where id=?", id);
  }

  public void markFailed(long id, String error) {
    db.update("update whatsapp_inbound_message set status='FAILED', error=? where id=?", truncate(error), id);
  }

  private static String truncate(String s) { return s == null ? null : (s.length() > 500 ? s.substring(0, 500) : s); }
}
