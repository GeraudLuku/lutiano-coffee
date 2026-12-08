package com.lutiano.api.service.search;

import com.lutiano.api.repository.search.SearchRepository;
import java.sql.Timestamp;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/** A {@link SearchHandler} that loads one row of its type and maps it to a document; see {@link com.lutiano.api.config.SearchHandlers}. */
public class QueryHandler implements SearchHandler {
  private final SearchRepository repo;
  private final String type;
  private final Function<Map<String, Object>, SearchDocument> mapper;

  public QueryHandler(SearchRepository repo, String type, Function<Map<String, Object>, SearchDocument> mapper) {
    this.repo = repo; this.type = type; this.mapper = mapper;
  }

  @Override public String type() { return type; }

  @Override public Optional<SearchDocument> load(String id) {
    return repo.row(type, id).map(mapper);   // a mapper returning null means "not indexed"
  }

  @Override public List<String> idsAfter(String afterId, int limit) {
    return repo.idsAfter(type, afterId, limit);
  }

  /** A MariaDB UTC timestamp as an ISO local date-time string, which the strict date mapping accepts. */
  public static String iso(Object ts) { return ts instanceof Timestamp t ? t.toLocalDateTime().toString() : null; }
}
