package com.lutiano.api.service.search;

import co.elastic.clients.elasticsearch._types.FieldValue;
import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import com.lutiano.api.repository.search.SearchRepository;
import java.util.Collection;
import java.util.List;
import java.util.Set;

/**
 * Policy for records that belong to a seller (sales) or are back-office only (payments, refunds, staff, customers):
 * administrators see all, inventory managers only when {@code inventoryManagers}, and a seller only their own rows
 * (the {@code sellerColumn} holds their id), or, by location, the rows at their assigned locations. Being assigned to
 * the same location grants nothing for a row that is not at it.
 * The public and customers see none of these (customer self-service search is not specified yet).
 */
public class OwnedPolicy implements SearchPolicy {
  private final SearchRepository repo;
  private final String type, sellerColumn;   // sellerColumn is null when sellers have no own-row rule
  private final boolean inventoryManagers, byLocation;

  /** Own rows: {@code sellerColumn} names the column holding the seller's id; null for back-office only. */
  public OwnedPolicy(SearchRepository repo, String type, boolean inventoryManagers, String sellerColumn) {
    this(repo, type, inventoryManagers, sellerColumn, false);
  }

  /** Rows at the seller's assigned locations (stock records). */
  public static OwnedPolicy atAssignedLocations(SearchRepository repo, String type) {
    return new OwnedPolicy(repo, type, true, null, true);
  }

  private OwnedPolicy(SearchRepository repo, String type, boolean inventoryManagers, String sellerColumn, boolean byLocation) {
    this.repo = repo; this.type = type; this.inventoryManagers = inventoryManagers; this.sellerColumn = sellerColumn; this.byLocation = byLocation;
  }

  private boolean sellerRule() { return byLocation || sellerColumn != null; }

  @Override public String type() { return type; }

  @Override public Query filter(SearchPrincipal who) {
    if (who.isAdmin() || (who.isInventoryManager() && inventoryManagers)) return Query.of(q -> q.matchAll(m -> m));
    if (who.isSeller() && sellerRule()) {
      if (!byLocation) return Query.of(q -> q.term(t -> t.field("perm.sellerId").value(who.id())));
      if (who.operationIds().isEmpty()) return Query.of(q -> q.matchNone(m -> m));
      List<FieldValue> ops = who.operationIds().stream().map(FieldValue::of).toList();
      return Query.of(q -> q.terms(t -> t.field("perm.operationIds").terms(v -> v.value(ops))));
    }
    return Query.of(q -> q.matchNone(m -> m));
  }

  @Override public Set<String> authorize(SearchPrincipal who, Collection<String> ids) {
    if (who.isAdmin() || (who.isInventoryManager() && inventoryManagers)) return repo.allOf(type, ids);
    if (who.isSeller() && byLocation) return repo.atAssignedLocations(type, ids, who.id());
    if (who.isSeller() && sellerColumn != null) return repo.owned(type, sellerColumn, ids, who.id());
    return Set.of();
  }
}
