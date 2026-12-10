package com.lutiano.api.repository.search;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * The SQL behind search: each type's source row and id list, the sub-queries its documents need, the exact contact
 * lookups, and the authority checks that re-verify candidates in MariaDB. Table and column names are constants here;
 * ids and seller ids are always bound parameters.
 */
@Component
public class SearchRepository {
  /** Where a type's documents come from: the table its ids are listed from, and the select that loads one row by id. */
  private record Source(String table, String byId) {}

  private static final Map<String, Source> SOURCES = Map.ofEntries(
      Map.entry("PRODUCT", new Source("product",
          "select id, kind, sku, name, category, description, active, created_at, updated_at from product where id = ? and kind <> 'VARIANT'")),
      Map.entry("CATEGORY", new Source("product_category",
          "select id, name, description, sort_order, active from product_category where id = ?")),
      Map.entry("ADDON", new Source("addon", "select id, name, sort_order, active from addon where id = ?")),
      Map.entry("OPERATION", new Source("operation",
          "select id, name, code, type, address, description, city, region, active, created_at from operation where id = ?")),
      Map.entry("SALE", new Source("sale", """
          select s.id, s.reference, s.seller_id, s.operation_id, s.customer_id, s.payment_method, s.created_at,
                 u.full_name seller_name, o.name operation_name, c.full_name customer_name
            from sale s join staff_user u on u.id = s.seller_id join operation o on o.id = s.operation_id
            left join customer c on c.id = s.customer_id where s.id = ?""")),
      Map.entry("PAYMENT", new Source("payment", """
          select p.id, p.reference, p.method, p.status, p.created_at, s.reference sale_reference, o.name operation_name, u.full_name seller_name
            from payment p join sale s on s.id = p.sale_id join operation o on o.id = p.operation_id join staff_user u on u.id = p.seller_id where p.id = ?""")),
      Map.entry("REFUND", new Source("refund", """
          select f.id, f.reference, f.reason, f.note, f.status, f.requested_at, s.reference sale_reference
            from refund f join sale s on s.id = f.sale_id where f.id = ?""")),
      Map.entry("STAFF", new Source("staff_user",
          "select id, full_name, role, area, address, active, created_at from staff_user where id = ?")),
      Map.entry("CUSTOMER", new Source("customer", """
          select c.id, c.code, c.full_name, c.status, c.tier_code, c.created_at, t.name tier_name
            from customer c left join loyalty_tier t on t.code = c.tier_code where c.id = ?""")),
      Map.entry("PAYOUT", new Source("payout", """
          select p.id, p.reference, p.method, p.status, p.requested_at, p.seller_id, p.note, p.destination_name, u.full_name seller_name,
                 concat(e.starts_on, ' ', e.ends_on) period
            from payout p join staff_user u on u.id = p.seller_id left join earning_period e on e.id = p.period_id where p.id = ?""")),
      Map.entry("PAYOUT_DESTINATION", new Source("payout_destination", """
          select d.id, d.provider, d.account_name, d.status, d.created_at, d.seller_id, u.full_name seller_name
            from payout_destination d join staff_user u on u.id = d.seller_id where d.id = ?""")),
      Map.entry("TARGET", new Source("seller_target", """
          select t.id, t.name, t.status, t.created_at, t.seller_id, t.product_id, u.full_name seller_name, p.name product_name
            from seller_target t join staff_user u on u.id = t.seller_id left join product p on p.id = t.product_id where t.id = ?""")),
      Map.entry("CASH_OUTFLOW", new Source("cash_outflow", """
          select o.id, o.reference, o.category, o.description, o.status, o.requested_at, o.seller_id, u.full_name seller_name
            from cash_outflow o join staff_user u on u.id = o.seller_id where o.id = ?""")),
      Map.entry("CASH_REMITTANCE", new Source("cash_remittance", """
          select m.id, m.reference, m.method, m.note, m.status, m.recorded_at, m.seller_id, u.full_name seller_name
            from cash_remittance m join staff_user u on u.id = m.seller_id where m.id = ?""")),
      Map.entry("STOCKTAKE", new Source("stocktake", """
          select s.id, s.operation_id, s.status, s.note, s.created_at, o.name operation_name
            from stocktake s left join operation o on o.id = s.operation_id where s.id = ?""")),
      Map.entry("ADJUSTMENT", new Source("stock_adjustment", """
          select a.id, a.operation_id, a.reason, a.note, a.status, a.created_at, p.name product_name, o.name operation_name
            from stock_adjustment a join product p on p.id = a.product_id left join operation o on o.id = a.operation_id where a.id = ?""")),
      Map.entry("REWARD", new Source("reward", "select id, name, reward_type, description, active, created_at from reward where id = ?")),
      Map.entry("EARNING_RULE", new Source("earning_rule", "select id, name, method, category, active, created_at from earning_rule where id = ?")),
      Map.entry("REDEMPTION", new Source("reward_redemption", """
          select r.id, r.reference, r.reward_name, r.status, r.created_at, r.customer_id, c.full_name customer_name
            from reward_redemption r join customer c on c.id = r.customer_id where r.id = ?""")),
      Map.entry("POINTS_ADJUSTMENT", new Source("points_adjustment", """
          select a.id, a.reference, a.reason, a.note, a.created_at, a.customer_id, c.full_name customer_name
            from points_adjustment a join customer c on c.id = a.customer_id where a.id = ?""")),
      Map.entry("TRANSFER", new Source("stock_allocation", """
          select a.id, a.operation_id, a.status, a.request_note, a.decision_note, a.created_at, p.name product_name, o.name operation_name
            from stock_allocation a join product p on p.id = a.product_id join operation o on o.id = a.operation_id where a.id = ?""")),
      Map.entry("DISCREPANCY", new Source("stock_discrepancy", """
          select d.id, d.note, d.created_at, p.name product_name, o.name operation_name
            from stock_discrepancy d join stock_allocation a on a.id = d.allocation_id join product p on p.id = a.product_id
            join operation o on o.id = a.operation_id where d.id = ?""")),
      Map.entry("COMMISSION_RULE", new Source("commission_rule", """
          select c.id, c.seller_role, c.note, c.created_at, c.superseded_at, p.name product_name
            from commission_rule c join product p on p.id = c.product_id where c.id = ?""")),
      Map.entry("DELIVERY", new Source("notification_delivery",
          "select id, event_key, recipient_name, body, status, created_at from notification_delivery where id = ?")));

  private final JdbcTemplate db;

  public SearchRepository(JdbcTemplate db) { this.db = db; }

  /** The source row of {@code id} for {@code type}, as the type's select returns it. */
  public Optional<Map<String, Object>> row(String type, String id) {
    return db.queryForList(source(type).byId(), id).stream().findFirst();
  }

  /** Ids of {@code type} after {@code afterId} (from the start when null), in order: used to backfill the index. */
  public List<String> idsAfter(String type, String afterId, int limit) {
    return db.queryForList("select id from " + source(type).table() + " where id > ? order by id limit ?", String.class,
        afterId == null ? "" : afterId, limit);
  }

  /** Active variants of a product, for its search content. */
  public List<Map<String, Object>> productVariants(String productId) {
    return db.queryForList("select variant_name, sku from product where parent_id = ? and active = true", productId);
  }

  /** Distinct product names on a sale, for its search content. */
  public List<String> saleProducts(String saleId) {
    return db.queryForList("select distinct product_name from sale_line where sale_id = ?", String.class, saleId);
  }

  /** The locations a seller is assigned to. */
  public List<String> sellerOperations(String sellerId) {
    return db.queryForList("select operation_id from seller_operation where seller_id = ?", String.class, sellerId);
  }

  /** The ids among {@code ids} that exist in the type's table. */
  public Set<String> allOf(String type, Collection<String> ids) { return matching(type, "1=1", ids); }

  /** The ids among {@code ids} that are active. */
  public Set<String> active(String type, Collection<String> ids) { return matching(type, "active = true", ids); }

  /** The ids among {@code ids} that are active and at one of the seller's assigned locations. */
  public Set<String> activeAssigned(String type, Collection<String> ids, String sellerId) {
    return matching(type, "active = true and id in (select operation_id from seller_operation where seller_id = ?)", ids, sellerId);
  }

  /** The ids among {@code ids} whose {@code sellerColumn} holds the seller's id. {@code sellerColumn} is a constant, never input. */
  public Set<String> owned(String type, String sellerColumn, Collection<String> ids, String sellerId) {
    return matching(type, sellerColumn + " = ?", ids, sellerId);
  }

  /** The ids among {@code ids} whose location is one of the seller's assigned locations. */
  public Set<String> atAssignedLocations(String type, Collection<String> ids, String sellerId) {
    return matching(type, "operation_id in (select operation_id from seller_operation where seller_id = ?)", ids, sellerId);
  }

  /** Staff with this (lowercase) email: exact contact lookup, never indexed. */
  public List<Map<String, Object>> staffByEmail(String email) {
    return db.queryForList("select id, full_name, area from staff_user where email = ?", email);
  }

  /** Staff with this phone number: exact contact lookup, never indexed. */
  public List<Map<String, Object>> staffByPhone(String phone) {
    return db.queryForList("select id, full_name, area from staff_user where phone = ?", phone);
  }

  /** Customers with this phone number: exact contact lookup, never indexed. */
  public List<Map<String, Object>> customerByPhone(String phone) {
    return db.queryForList("select id, full_name, code area from customer where phone = ?", phone);
  }

  private Set<String> matching(String type, String rule, Collection<String> ids, Object... ruleArgs) {
    if (ids.isEmpty()) return Set.of();
    List<Object> args = new ArrayList<>(ids);
    args.addAll(List.of(ruleArgs));
    String marks = String.join(",", Collections.nCopies(ids.size(), "?"));
    return new HashSet<>(db.queryForList("select id from " + source(type).table() + " where id in (" + marks + ") and " + rule,
        String.class, args.toArray()));
  }

  private static Source source(String type) {
    Source s = SOURCES.get(type);
    if (s == null) throw new IllegalArgumentException("No search source for " + type);
    return s;
  }
}
