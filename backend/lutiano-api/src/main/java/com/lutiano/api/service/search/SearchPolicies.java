package com.lutiano.api.service.search;

import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import com.lutiano.api.repository.search.SearchRepository;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Registry of the per-type policies. A type with no policy is invisible to everyone (fail closed). */
@Component
public class SearchPolicies {
  private final Map<String, SearchPolicy> byType;

  public SearchPolicies(SearchRepository repo) {
    byType = List.<SearchPolicy>of(
        new TablePolicy(repo, "PRODUCT", false),
        new TablePolicy(repo, "CATEGORY", false),
        new TablePolicy(repo, "ADDON", false),
        new TablePolicy(repo, "OPERATION", true),
        new OwnedPolicy(repo, "SALE", true, "seller_id"),
        new OwnedPolicy(repo, "PAYMENT", false, null),
        new OwnedPolicy(repo, "REFUND", false, null),
        new OwnedPolicy(repo, "STAFF", false, null),
        new OwnedPolicy(repo, "CUSTOMER", false, null),
        new OwnedPolicy(repo, "PAYOUT", false, null),
        new OwnedPolicy(repo, "PAYOUT_DESTINATION", false, null),
        new OwnedPolicy(repo, "TARGET", false, null),
        new OwnedPolicy(repo, "CASH_OUTFLOW", false, "seller_id"),
        new OwnedPolicy(repo, "CASH_REMITTANCE", false, "seller_id"),
        OwnedPolicy.atAssignedLocations(repo, "STOCKTAKE"),
        OwnedPolicy.atAssignedLocations(repo, "ADJUSTMENT"),
        new TablePolicy(repo, "REWARD", false),
        new OwnedPolicy(repo, "EARNING_RULE", false, null),
        new OwnedPolicy(repo, "REDEMPTION", false, null),
        new OwnedPolicy(repo, "POINTS_ADJUSTMENT", false, null),
        OwnedPolicy.atAssignedLocations(repo, "TRANSFER"),
        new OwnedPolicy(repo, "DISCREPANCY", true, null),
        new OwnedPolicy(repo, "COMMISSION_RULE", false, null),
        new OwnedPolicy(repo, "DELIVERY", false, null))
        .stream().collect(Collectors.toUnmodifiableMap(SearchPolicy::type, Function.identity()));
  }

  public Set<String> types() { return byType.keySet(); }

  /** The caller's Elasticsearch filter for {@code type}: match nothing for an unknown type. */
  public Query filter(String type, SearchPrincipal who) {
    SearchPolicy p = byType.get(type);
    return p == null ? Query.of(q -> q.matchNone(m -> m)) : p.filter(who);
  }

  /** The ids of {@code type} the caller may see right now (authoritative, from MariaDB). */
  public Set<String> authorize(String type, SearchPrincipal who, Collection<String> ids) {
    SearchPolicy p = byType.get(type);
    return p == null ? new HashSet<>() : p.authorize(who, ids);
  }
}
