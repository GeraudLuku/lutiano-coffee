package com.lutiano.api.repository.whatsapp;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Catalogue lookups the shopping bot needs beyond the public catalogue service (the category photo for products without one). */
@Repository
public class WhatsAppCatalogRepository {
  private final JdbcTemplate db;

  public WhatsAppCatalogRepository(JdbcTemplate db) { this.db = db; }

  /** The photo path of a category, or null when it has none. */
  public String categoryImage(String categoryName) {
    List<String> rows = db.queryForList("select image_url from product_category where name=?", String.class, categoryName);
    return rows.isEmpty() ? null : rows.get(0);
  }
}
