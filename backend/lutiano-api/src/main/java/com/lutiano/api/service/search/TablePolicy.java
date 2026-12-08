package com.lutiano.api.service.search;

import co.elastic.clients.elasticsearch._types.FieldValue;
import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import com.lutiano.api.repository.search.SearchRepository;
import java.util.Collection;
import java.util.List;
import java.util.Set;

/**
 * Policy for a type backed by one table with an {@code active} flag (products, categories, add-ons, sales locations):
 * staff managers see everything, sellers and the public see active records, and, when {@code assignedOnly}, a seller
 * sees only the locations assigned to them.
 */
public class TablePolicy implements SearchPolicy {
  private final SearchRepository repo;
  private final String type;
  private final boolean assignedOnly;

  /** @param assignedOnly sellers see only rows whose id is in their {@code seller_operation} assignments */
  public TablePolicy(SearchRepository repo, String type, boolean assignedOnly) {
    this.repo = repo; this.type = type; this.assignedOnly = assignedOnly;
  }

  @Override public String type() { return type; }

  @Override public Query filter(SearchPrincipal who) {
    if (who.isAdmin() || who.isInventoryManager()) return Query.of(q -> q.matchAll(m -> m));
    if (who.isSeller()) {
      if (assignedOnly) {
        if (who.operationIds().isEmpty()) return Query.of(q -> q.matchNone(m -> m));
        List<FieldValue> ids = who.operationIds().stream().map(FieldValue::of).toList();
        return Query.of(q -> q.bool(b -> b.filter(f -> f.term(t -> t.field("perm.status").value("ACTIVE")))
            .filter(f -> f.terms(t -> t.field("perm.operationIds").terms(v -> v.value(ids))))));
      }
      return Query.of(q -> q.term(t -> t.field("perm.status").value("ACTIVE")));
    }
    if (who.isCustomer()) return Query.of(q -> q.term(t -> t.field("perm.public").value(true)));
    return Query.of(q -> q.matchNone(m -> m));
  }

  @Override public Set<String> authorize(SearchPrincipal who, Collection<String> ids) {
    if (who.isAdmin() || who.isInventoryManager()) return repo.allOf(type, ids);
    if (who.isSeller()) return assignedOnly ? repo.activeAssigned(type, ids, who.id()) : repo.active(type, ids);
    return who.isCustomer() ? repo.active(type, ids) : Set.of();
  }
}
