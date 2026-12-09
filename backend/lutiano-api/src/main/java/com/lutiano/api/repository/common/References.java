package com.lutiano.api.repository.common;

import java.time.format.DateTimeFormatter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import com.lutiano.api.utils.Periods;

/**
 * Human-readable references from counters in {@code reference_counter} (one row per name, never reused):
 * dated ones such as SL-20261116-00012 and plain ones such as CU-000031.
 */
@Component
public class References {
  private static final DateTimeFormatter DAY = DateTimeFormatter.BASIC_ISO_DATE;

  private final JdbcTemplate db;
  private final TransactionTemplate counterTx;

  public References(JdbcTemplate db, PlatformTransactionManager transactions) {
    this.db = db;
    this.counterTx = new TransactionTemplate(transactions);
    this.counterTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
  }

  /** PREFIX-yyyyMMdd-NNNNN using today's Douala date. */
  public String dated(String prefix, String sequence) {
    return prefix + "-" + Periods.today().format(DAY) + "-" + String.format("%05d", next(sequence));
  }

  /** PREFIX-yyyy-NNNNN using today's Douala year, e.g. SR-2026-00457. */
  public String yearly(String prefix, String sequence) {
    return prefix + "-" + Periods.today().getYear() + "-" + String.format("%05d", next(sequence));
  }

  /** PREFIX-NNNNNN. */
  public String plain(String prefix, String sequence) { return prefix + "-" + String.format("%06d", next(sequence)); }

  /** Takes the next number in its own transaction, so it commits at once and a rollback of the caller does not return it. */
  private long next(String sequence) {
    if (!sequence.matches("[a-z_]+")) throw new IllegalArgumentException("Bad sequence name");
    Long value = counterTx.execute(status -> {
      if (db.update("update reference_counter set value = last_insert_id(value + 1) where name = ?", sequence) != 1)
        throw new IllegalStateException("No reference counter named " + sequence);
      return db.queryForObject("select last_insert_id()", Long.class);
    });
    return value;
  }
}
