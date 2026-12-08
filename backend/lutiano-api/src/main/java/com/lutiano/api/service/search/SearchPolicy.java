package com.lutiano.api.service.search;

import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import java.util.Collection;
import java.util.Set;

/**
 * What one type of document a caller may see. {@link #filter} only narrows Elasticsearch candidates (it can lag behind
 * a permission change); {@link #authorize} is the authority: it re-checks the candidates in MariaDB, so a revoked
 * assignment or a deactivated record disappears immediately, before the outbox has caught up.
 */
public interface SearchPolicy {
  String type();

  /** Elasticsearch filter for this caller. A match-nothing query when the caller may not see this type at all. */
  Query filter(SearchPrincipal who);

  /** The subset of {@code ids} the caller may see right now. One batched query, never one per result. */
  Set<String> authorize(SearchPrincipal who, Collection<String> ids);
}
