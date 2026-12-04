package com.lutiano.api.repository.whatsapp;

import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Which customer a WhatsApp number is linked to, and the terms and privacy acceptance behind the link. */
@Repository
public class WhatsAppLinkRepository {
  private final JdbcTemplate db;

  public WhatsAppLinkRepository(JdbcTemplate db) { this.db = db; }

  /**
   * The link of a number with its customer, and {@code valid}: true only while the link is not revoked or expired, the customer
   * is active and not deleted, the customer's phone is still the linked one, and no "sign out everywhere" came after the verification.
   */
  public Optional<Map<String, Object>> find(String waId) {
    return db.queryForList("select l.wa_id, l.customer_id, l.phone, l.verified_at, l.expires_at, l.revoked_at, c.full_name, c.language, "
            + "c.status customer_status, c.terms_version customer_terms_version, "
            + "(l.revoked_at is null and l.expires_at>UTC_TIMESTAMP() and c.status='ACTIVE' and c.deleted_at is null and c.phone=l.phone "
            + "and (c.tokens_valid_after is null or c.tokens_valid_after<=l.verified_at)) valid "
            + "from whatsapp_customer_link l join customer c on c.id=l.customer_id where l.wa_id=?", waId).stream().findFirst();
  }

  /** Links the number to a customer after its code was verified. Replaces any earlier link of the number. */
  public void upsert(String waId, String customerId, String phone, String termsVersion, String privacyVersion, int ttlDays) {
    db.update("insert into whatsapp_customer_link(wa_id,customer_id,phone,terms_version,terms_accepted_at,privacy_version,privacy_accepted_at,"
            + "verified_at,expires_at,revoked_at) values(?,?,?,?,UTC_TIMESTAMP(),?,UTC_TIMESTAMP(),UTC_TIMESTAMP(),"
            + "DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? DAY),NULL) on duplicate key update customer_id=values(customer_id), phone=values(phone), "
            + "terms_version=values(terms_version), terms_accepted_at=values(terms_accepted_at), privacy_version=values(privacy_version), "
            + "privacy_accepted_at=values(privacy_accepted_at), verified_at=values(verified_at), expires_at=values(expires_at), revoked_at=NULL",
        waId, customerId, phone, termsVersion, privacyVersion, ttlDays);
  }

  public void revoke(String waId) {
    db.update("update whatsapp_customer_link set revoked_at=UTC_TIMESTAMP() where wa_id=? and revoked_at is null", waId);
  }
}
