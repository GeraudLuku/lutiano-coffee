package com.lutiano.api.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.models.request.product.CategoryRequest;
import com.lutiano.api.repository.operation.OperationRepository;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.catalogue.PublicCatalogueService;
import com.lutiano.api.service.product.CategoryService;
import java.sql.Time;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * The cached reads return what the database holds, and the writes that change that data evict the entries they affect.
 * Runs against the real Redis container, so the values go through the same JSON round trip as in production.
 */
class CachingIntegrationTest extends ApiIntegrationTest {

  private static final Actor ADMIN = new Actor("00000000-0000-4000-8000-000000000001", "admin@lutiano.local", "Admin", "ADMIN");

  @Autowired CacheManager cacheManager;
  @Autowired PublicCatalogueService catalogue;
  @Autowired CategoryService categories;
  @Autowired OperationRepository operations;
  @Autowired JdbcTemplate db;

  @Test
  void categoryWritesEvictTheCatalogueCache() {
    cacheManager.getCache("catalogue").clear();
    PageRequest req = new PageRequest(1, 100);

    long before = catalogue.categories(req).total();
    assertNotNull(cacheManager.getCache("catalogue").get("categories:" + req), "the first read is cached");

    categories.create(ADMIN, new CategoryRequest("Cache test " + UUID.randomUUID(), "cached read check", 99, true));

    assertNull(cacheManager.getCache("catalogue").get("categories:" + req), "creating a category evicts the catalogue");
    assertEquals(before + 1, catalogue.categories(req).total(), "the next read sees the new category");
  }

  @Test
  void hoursAreCachedAndReplacingThemEvictsThem() {
    String operationId = db.queryForObject("select id from operation order by id limit 1", String.class);
    cacheManager.getCache("operation-hours").clear();

    List<Map<String, Object>> original = operations.hours(operationId);
    assertNotNull(cacheManager.getCache("operation-hours").get(operationId), "the hours are cached");
    assertEquals(original, operations.hours(operationId), "the cached hours read back equal to the stored ones");

    List<Object[]> replacement = new ArrayList<>();
    replacement.add(new Object[] {1, LocalTime.of(7, 0), LocalTime.of(19, 0)});
    operations.replaceHours(operationId, replacement);

    assertNull(cacheManager.getCache("operation-hours").get(operationId), "replacing the hours evicts them");
    assertEquals(1, operations.hours(operationId).size());

    List<Object[]> restore = new ArrayList<>();
    for (Map<String, Object> h : original) {
      restore.add(new Object[] {h.get("weekday"), ((Time) h.get("opens")).toLocalTime(), ((Time) h.get("closes")).toLocalTime()});
    }
    operations.replaceHours(operationId, restore);
    assertEquals(original, operations.hours(operationId), "the seed hours are back");
  }
}
