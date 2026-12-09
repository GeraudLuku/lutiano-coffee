package com.lutiano.api.repository.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Counters behave like the sequences they replace: no repeats, no reuse after a rollback. */
@Testcontainers
class ReferencesTest {
  @Container static MySQLContainer<?> maria = new MySQLContainer<>("mysql:8.4")
      .withCommand("--character-set-server=utf8mb4", "--collation-server=utf8mb4_unicode_ci");
  static DataSourceTransactionManager tx;
  static References refs;

  @BeforeAll static void setUp() {
    Flyway.configure().dataSource(maria.getJdbcUrl(), maria.getUsername(), maria.getPassword()).load().migrate();
    DriverManagerDataSource ds = new DriverManagerDataSource(maria.getJdbcUrl(), maria.getUsername(), maria.getPassword());
    JdbcTemplate db = new JdbcTemplate(ds);
    tx = new DataSourceTransactionManager(ds);
    refs = new References(db, tx);
  }

  @Test void concurrentCallersGetDistinctConsecutiveNumbers() throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(10);
    try {
      List<Future<String>> futures = new ArrayList<>();
      for (int i = 0; i < 50; i++) futures.add(pool.submit(() -> refs.plain("CU", "customer_code_seq")));
      TreeSet<Integer> numbers = new TreeSet<>();
      for (Future<String> f : futures) numbers.add(Integer.parseInt(f.get().substring(3)));
      assertEquals(50, numbers.size(), "every caller gets its own number");
      assertEquals(49, numbers.last() - numbers.first(), "no gaps while nothing rolls back");
    } finally {
      pool.shutdown();
    }
  }

  @Test void aNumberIsNotGivenBackWhenTheCallerRollsBack() {
    TransactionTemplate t = new TransactionTemplate(tx);
    String[] taken = new String[1];
    assertThrows(IllegalStateException.class, () -> t.executeWithoutResult(s -> {
      taken[0] = refs.plain("ADJ", "points_adjustment_seq");
      throw new IllegalStateException("caller fails after taking a number");
    }));
    assertNotEquals(taken[0], refs.plain("ADJ", "points_adjustment_seq"));
  }

  @Test void anUnknownCounterFails() {
    assertThrows(IllegalStateException.class, () -> refs.plain("XX", "no_such_seq"));
  }
}
