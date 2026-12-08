package com.lutiano.api.config;

import static com.lutiano.api.service.search.QueryHandler.iso;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import com.lutiano.api.repository.search.SearchRepository;
import com.lutiano.api.service.notification.NotificationCatalog;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import com.lutiano.api.service.search.QueryHandler;
import com.lutiano.api.service.search.SearchDocument;
import com.lutiano.api.service.search.SearchHandler;
import com.lutiano.api.security.Roles;

/**
 * What goes into the index for each type. Allow-list only: names, descriptions, codes and the few filter fields
 * listed in docs/search/. Prices, phone numbers, emails and anything secret are deliberately left out.
 * The SQL that reads each source row lives in {@link SearchRepository}; this class only maps rows to documents.
 */
@Configuration
public class SearchHandlers {
  private static final List<String> ALL_STAFF = Roles.ALL.stream().sorted().toList();

  private static String status(Object active) { return Boolean.TRUE.equals(active) || Integer.valueOf(1).equals(active) ? "ACTIVE" : "INACTIVE"; }

  private static Map<String, Object> meta(Object... kv) {
    Map<String, Object> m = new HashMap<>();
    for (int i = 0; i < kv.length; i += 2) if (kv[i + 1] != null) m.put((String) kv[i], kv[i + 1]);
    return m;
  }

  private static SearchDocument.Perm perm(Object active, List<String> operationIds) {
    String s = status(active);
    return new SearchDocument.Perm(ALL_STAFF, null, null, operationIds, "ACTIVE".equals(s), s);
  }

  /** Simple and parent products. A variant is searched through its parent: its name and SKU are part of the parent's document. */
  @Bean public SearchHandler productHandler(SearchRepository repo) {
    return new QueryHandler(repo, "PRODUCT", r -> {
      String id = (String) r.get("id");
      List<Map<String, Object>> variants = repo.productVariants(id);
      List<String> skus = new ArrayList<>(), names = new ArrayList<>();
      for (Map<String, Object> v : variants) { skus.add((String) v.get("sku")); if (v.get("variant_name") != null) names.add((String) v.get("variant_name")); }
      String description = r.get("description") == null ? "" : (String) r.get("description");
      String content = (description + " " + String.join(" ", names)).trim();
      return new SearchDocument("PRODUCT", id, "CATALOGUE", (String) r.get("name"), (String) r.get("category"),
          content.isEmpty() ? null : content, (String) r.get("sku"), skus,
          meta("status", status(r.get("active")), "category", r.get("category"), "kind", r.get("kind"),
              "createdAt", iso(r.get("created_at")), "updatedAt", iso(r.get("updated_at"))),
          perm(r.get("active"), List.of()), null);
    });
  }

  @Bean public SearchHandler categoryHandler(SearchRepository repo) {
    return new QueryHandler(repo, "CATEGORY", r -> new SearchDocument("CATEGORY", (String) r.get("id"), "CATALOGUE", (String) r.get("name"), null, (String) r.get("description"), null, List.of(),
        meta("status", status(r.get("active")), "sortOrder", r.get("sort_order")), perm(r.get("active"), List.of()), null));
  }

  @Bean public SearchHandler addonHandler(SearchRepository repo) {
    return new QueryHandler(repo, "ADDON", r -> new SearchDocument("ADDON", (String) r.get("id"), "CATALOGUE", (String) r.get("name"), null, null, null, List.of(),
        meta("status", status(r.get("active")), "sortOrder", r.get("sort_order")), perm(r.get("active"), List.of()), null));
  }

  @Bean public SearchHandler operationHandler(SearchRepository repo) {
    return new QueryHandler(repo, "OPERATION", r -> {
      String id = (String) r.get("id");
      String content = join(r.get("description"), r.get("city"), r.get("region"));
      return new SearchDocument("OPERATION", id, "LOCATIONS", (String) r.get("name"), (String) r.get("address"),
          content.isEmpty() ? null : content, (String) r.get("code"), List.of(),
          meta("status", status(r.get("active")), "locationType", r.get("type"), "city", r.get("city"), "region", r.get("region"),
              "operationId", id, "createdAt", iso(r.get("created_at"))),
          perm(r.get("active"), List.of(id)), null);
    });
  }

  private static SearchDocument.Perm adminOnly(String status) { return new SearchDocument.Perm(List.of("ADMIN"), null, null, List.of(), false, status); }

  /** Sales: who, where and what was sold. Amounts, the customer's phone and payment details are never indexed. */
  @Bean public SearchHandler saleHandler(SearchRepository repo) {
    return new QueryHandler(repo, "SALE", r -> {
      String id = (String) r.get("id");
      List<String> products = repo.saleProducts(id);
      String content = join(r.get("seller_name"), r.get("customer_name"), String.join(" ", products));
      return new SearchDocument("SALE", id, "SALES", (String) r.get("reference"), (String) r.get("operation_name"), content, (String) r.get("reference"), List.of(),
          meta("operationId", r.get("operation_id"), "sellerId", r.get("seller_id"), "customerId", r.get("customer_id"),
              "method", r.get("payment_method"), "createdAt", iso(r.get("created_at"))),
          new SearchDocument.Perm(ALL_STAFF, (String) r.get("seller_id"), (String) r.get("customer_id"), List.of((String) r.get("operation_id")), false, "ACTIVE"), null);
    });
  }

  @Bean public SearchHandler paymentHandler(SearchRepository repo) {
    return new QueryHandler(repo, "PAYMENT", r -> new SearchDocument("PAYMENT", (String) r.get("id"), "PAYMENTS", (String) r.get("reference"), (String) r.get("sale_reference"),
        (r.get("operation_name") + " " + r.get("seller_name")), (String) r.get("reference"), List.of((String) r.get("sale_reference")),
        meta("status", r.get("status"), "method", r.get("method"), "createdAt", iso(r.get("created_at"))), adminOnly((String) r.get("status")), null));
  }

  @Bean public SearchHandler refundHandler(SearchRepository repo) {
    return new QueryHandler(repo, "REFUND", r -> new SearchDocument("REFUND", (String) r.get("id"), "REFUNDS", (String) r.get("reference"), (String) r.get("sale_reference"),
        (r.get("reason") + (r.get("note") == null ? "" : " " + r.get("note"))), (String) r.get("reference"), List.of((String) r.get("sale_reference")),
        meta("status", r.get("status"), "createdAt", iso(r.get("requested_at"))), adminOnly((String) r.get("status")), null));
  }

  /** Staff: name, area and address only. Email, phone and credentials are never indexed. */
  @Bean public SearchHandler staffHandler(SearchRepository repo) {
    return new QueryHandler(repo, "STAFF", r -> new SearchDocument("STAFF", (String) r.get("id"), "PEOPLE", (String) r.get("full_name"), (String) r.get("area"), (String) r.get("address"), null, List.of(),
        meta("role", r.get("role"), "status", status(r.get("active")), "createdAt", iso(r.get("created_at"))), adminOnly(status(r.get("active"))), null));
  }

  /** Customers: name, tier and loyalty code. The phone number is found by exact lookup, never indexed. */
  @Bean public SearchHandler customerHandler(SearchRepository repo) {
    return new QueryHandler(repo, "CUSTOMER", r -> new SearchDocument("CUSTOMER", (String) r.get("id"), "CUSTOMERS", (String) r.get("full_name"), (String) r.get("tier_name"), null, (String) r.get("code"), List.of(),
        meta("status", r.get("status"), "tier", r.get("tier_code"), "createdAt", iso(r.get("created_at"))), adminOnly((String) r.get("status")), null));
  }

  private static String join(Object... parts) {
    return Arrays.stream(parts).filter(Objects::nonNull).map(Object::toString).filter(x -> !x.isBlank()).collect(Collectors.joining(" "));
  }

  private static String orNull(String s) { return s.isEmpty() ? null : s; }

  /** Payouts: seller, period, the account holder's name and the note. The phone number and amount are never indexed. */
  @Bean public SearchHandler payoutHandler(SearchRepository repo) {
    return new QueryHandler(repo, "PAYOUT", r -> {
      SearchDocument.Perm perm = new SearchDocument.Perm(List.of("ADMIN"), (String) r.get("seller_id"), null, List.of(), false, (String) r.get("status"));
      return new SearchDocument("PAYOUT", (String) r.get("id"), "PAYOUTS", (String) r.get("reference"), (String) r.get("seller_name"),
          orNull(join(r.get("seller_name"), r.get("period"), r.get("destination_name"), r.get("note"))), (String) r.get("reference"), List.of(),
          meta("status", r.get("status"), "method", r.get("method"), "sellerId", r.get("seller_id"), "createdAt", iso(r.get("requested_at"))), perm, null);
    });
  }

  @Bean public SearchHandler payoutDestinationHandler(SearchRepository repo) {
    return new QueryHandler(repo, "PAYOUT_DESTINATION", r -> new SearchDocument("PAYOUT_DESTINATION", (String) r.get("id"), "PAYOUTS", (String) r.get("account_name"), (String) r.get("seller_name"), (String) r.get("provider"), null, List.of(),
        meta("status", r.get("status"), "provider", r.get("provider"), "sellerId", r.get("seller_id"), "createdAt", iso(r.get("created_at"))),
        new SearchDocument.Perm(List.of("ADMIN"), (String) r.get("seller_id"), null, List.of(), false, (String) r.get("status")), null));
  }

  @Bean public SearchHandler targetHandler(SearchRepository repo) {
    return new QueryHandler(repo, "TARGET", r -> new SearchDocument("TARGET", (String) r.get("id"), "TARGETS", (String) r.get("name"), (String) r.get("seller_name"), (String) r.get("product_name"), null, List.of(),
        meta("status", r.get("status"), "sellerId", r.get("seller_id"), "productId", r.get("product_id"), "createdAt", iso(r.get("created_at"))),
        new SearchDocument.Perm(List.of("ADMIN"), (String) r.get("seller_id"), null, List.of(), false, (String) r.get("status")), null));
  }

  /** Cash records belong to a seller: administrators see all, a seller only their own. */
  private static SearchDocument.Perm cashPerm(Map<String, Object> r) {
    return new SearchDocument.Perm(List.of("ADMIN", "SELLER"), (String) r.get("seller_id"), null, List.of(), false, (String) r.get("status"));
  }

  @Bean public SearchHandler cashOutflowHandler(SearchRepository repo) {
    return new QueryHandler(repo, "CASH_OUTFLOW", r -> new SearchDocument("CASH_OUTFLOW", (String) r.get("id"), "CASH", (String) r.get("reference"), (String) r.get("seller_name"),
        join(r.get("category"), r.get("description")), (String) r.get("reference"), List.of(),
        meta("status", r.get("status"), "category", r.get("category"), "sellerId", r.get("seller_id"), "createdAt", iso(r.get("requested_at"))), cashPerm(r), null));
  }

  @Bean public SearchHandler cashRemittanceHandler(SearchRepository repo) {
    return new QueryHandler(repo, "CASH_REMITTANCE", r -> new SearchDocument("CASH_REMITTANCE", (String) r.get("id"), "CASH", (String) r.get("reference"), (String) r.get("seller_name"),
        orNull(join(r.get("note"))), (String) r.get("reference"), List.of(),
        meta("status", r.get("status"), "method", r.get("method"), "sellerId", r.get("seller_id"), "createdAt", iso(r.get("recorded_at"))), cashPerm(r), null));
  }

  /** Stock records: back-office staff see all, a seller those at their assigned locations. */
  private static SearchDocument.Perm stockPerm(Map<String, Object> r) {
    Object op = r.get("operation_id");
    return new SearchDocument.Perm(List.of("ADMIN", "INVENTORY_MANAGER", "SELLER"), null, null, op == null ? List.of() : List.of((String) op), false, (String) r.get("status"));
  }

  @Bean public SearchHandler stocktakeHandler(SearchRepository repo) {
    return new QueryHandler(repo, "STOCKTAKE", r -> new SearchDocument("STOCKTAKE", (String) r.get("id"), "INVENTORY", "Stocktake " + (r.get("operation_name") == null ? "central stock" : r.get("operation_name")),
        (String) r.get("status"), (String) r.get("note"), null, List.of(),
        meta("status", r.get("status"), "operationId", r.get("operation_id"), "createdAt", iso(r.get("created_at"))), stockPerm(r), null));
  }

  @Bean public SearchHandler adjustmentHandler(SearchRepository repo) {
    return new QueryHandler(repo, "ADJUSTMENT", r -> new SearchDocument("ADJUSTMENT", (String) r.get("id"), "INVENTORY", (String) r.get("product_name"), (String) r.get("operation_name"),
        join(r.get("reason"), r.get("note")), null, List.of(),
        meta("status", r.get("status"), "operationId", r.get("operation_id"), "createdAt", iso(r.get("created_at"))), stockPerm(r), null));
  }

  @Bean public SearchHandler rewardHandler(SearchRepository repo) {
    return new QueryHandler(repo, "REWARD", r -> new SearchDocument("REWARD", (String) r.get("id"), "LOYALTY", (String) r.get("name"), null, (String) r.get("description"), null, List.of(),
        meta("status", status(r.get("active")), "kind", r.get("reward_type"), "createdAt", iso(r.get("created_at"))), perm(r.get("active"), List.of()), null));
  }

  @Bean public SearchHandler earningRuleHandler(SearchRepository repo) {
    return new QueryHandler(repo, "EARNING_RULE", r -> new SearchDocument("EARNING_RULE", (String) r.get("id"), "LOYALTY", (String) r.get("name"), (String) r.get("category"), null, null, List.of(),
        meta("status", status(r.get("active")), "method", r.get("method"), "createdAt", iso(r.get("created_at"))), adminOnly(status(r.get("active"))), null));
  }

  @Bean public SearchHandler redemptionHandler(SearchRepository repo) {
    return new QueryHandler(repo, "REDEMPTION", r -> new SearchDocument("REDEMPTION", (String) r.get("id"), "LOYALTY", (String) r.get("reference"), (String) r.get("reward_name"), (String) r.get("customer_name"),
        (String) r.get("reference"), List.of(), meta("status", r.get("status"), "customerId", r.get("customer_id"), "createdAt", iso(r.get("created_at"))),
        new SearchDocument.Perm(List.of("ADMIN"), null, (String) r.get("customer_id"), List.of(), false, (String) r.get("status")), null));
  }

  @Bean public SearchHandler pointsAdjustmentHandler(SearchRepository repo) {
    return new QueryHandler(repo, "POINTS_ADJUSTMENT", r -> new SearchDocument("POINTS_ADJUSTMENT", (String) r.get("id"), "LOYALTY", (String) r.get("reference"), (String) r.get("customer_name"),
        join(r.get("reason"), r.get("note")), (String) r.get("reference"), List.of(),
        meta("customerId", r.get("customer_id"), "createdAt", iso(r.get("created_at"))),
        new SearchDocument.Perm(List.of("ADMIN"), null, (String) r.get("customer_id"), List.of(), false, "ACTIVE"), null));
  }

  /** A transfer of stock to a location: back-office staff see all, a seller those to their assigned locations. */
  @Bean public SearchHandler transferHandler(SearchRepository repo) {
    return new QueryHandler(repo, "TRANSFER", r -> new SearchDocument("TRANSFER", (String) r.get("id"), "INVENTORY", (String) r.get("product_name"), (String) r.get("operation_name"),
        orNull(join(r.get("request_note"), r.get("decision_note"))), null, List.of(),
        meta("status", r.get("status"), "operationId", r.get("operation_id"), "createdAt", iso(r.get("created_at"))), stockPerm(r), null));
  }

  /** Quantity differences on a transfer: back-office only (the table has no location column to scope a seller by). */
  @Bean public SearchHandler discrepancyHandler(SearchRepository repo) {
    return new QueryHandler(repo, "DISCREPANCY", r -> new SearchDocument("DISCREPANCY", (String) r.get("id"), "INVENTORY", (String) r.get("product_name"), (String) r.get("operation_name"),
        (String) r.get("note"), null, List.of(), meta("createdAt", iso(r.get("created_at"))),
        new SearchDocument.Perm(List.of("ADMIN", "INVENTORY_MANAGER"), null, null, List.of(), false, "ACTIVE"), null));
  }

  @Bean public SearchHandler commissionRuleHandler(SearchRepository repo) {
    return new QueryHandler(repo, "COMMISSION_RULE", r -> new SearchDocument("COMMISSION_RULE", (String) r.get("id"), "COMMISSIONS", (String) r.get("product_name"), (String) r.get("seller_role"),
        (String) r.get("note"), null, List.of(), meta("status", r.get("superseded_at") == null ? "ACTIVE" : "INACTIVE", "role", r.get("seller_role"), "createdAt", iso(r.get("created_at"))),
        adminOnly(r.get("superseded_at") == null ? "ACTIVE" : "INACTIVE"), null));
  }

  /** SMS delivery log. Messages that carry a one-time code are never indexed, whatever their stored text. */
  @Bean public SearchHandler deliveryHandler(SearchRepository repo) {
    return new QueryHandler(repo, "DELIVERY", r -> {
      String key = (String) r.get("event_key");
      if (NotificationCatalog.exists(key) && NotificationCatalog.get(key).oneTimeCode()) return null;
      String name = NotificationCatalog.exists(key) ? NotificationCatalog.get(key).name() : key;
      return new SearchDocument("DELIVERY", (String) r.get("id"), "NOTIFICATIONS", name, (String) r.get("recipient_name"), (String) r.get("body"), null, List.of(),
          meta("status", r.get("status"), "event", key, "createdAt", iso(r.get("created_at"))), adminOnly((String) r.get("status")), null);
    });
  }
}
