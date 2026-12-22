package com.lutiano.api.repository.catalogue;

import java.sql.Time;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Objects;
import java.util.ArrayList;
import java.util.Set;
import java.util.stream.Collectors;
import com.lutiano.api.repository.product.CatalogRepository;
import com.lutiano.api.utils.Candidates;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.utils.Rows;
import com.lutiano.api.utils.SqlFilter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * What the Customer app may read without signing in: the menu (categories, products with their sizes and add-ons) and the sales
 * locations. Only active records, and nothing about stock quantities, costs or staff.
 */
@Repository
public class PublicCatalogueRepository {
  /** A product shown on the menu: not a size variant, active, and (for a group of sizes) with at least one active size. */
  private static final String MENU_COLUMNS = "p.id,p.name,p.category,p.description,p.image_url,p.kind," +
      " case when p.kind='PARENT' then (select min(v.price_xaf) from product v where v.parent_id=p.id and v.active=true) else p.price_xaf end price_xaf";
  private static final String MENU = "select " + MENU_COLUMNS + " from product p";
  private static final String MENU_RULE = "p.kind<>'VARIANT' and p.active=true and (p.kind<>'PARENT' or exists (select 1 from product v where v.parent_id=p.id and v.active=true))" +
      " and exists (select 1 from product_category c where c.name=p.category and c.active=true)";
  private static final String OPERATION_COLUMNS = "o.id,o.name,o.code,o.type,o.address,o.description,o.image_url,o.city,o.region,o.latitude,o.longitude,o.category";
  private static final String OPERATION = "select " + OPERATION_COLUMNS + " from operation o";
  /** Great-circle distance in metres from the point (latitude ?, longitude ?) to the location; null when the location has no position. */
  private static final String DISTANCE_M = "round(6371000*2*asin(sqrt(power(sin(radians(o.latitude-?)/2),2)+cos(radians(?))*cos(radians(o.latitude))*power(sin(radians(o.longitude-?)/2),2))))";

  /**
   * A search of the sales locations: free text, the point distances are measured from (null for none), one category, only those open
   * now, only those where one product can be had now (null for any), and whether to list the nearest first (otherwise by name).
   * {@code now} is the Douala time the open check uses.
   */
  public record OperationSearch(String q, Double lat, Double lng, String category, boolean openOnly, String productId, boolean byDistance, ZonedDateTime now) {}
  private final JdbcTemplate db;

  public PublicCatalogueRepository(JdbcTemplate db) { this.db = db; }

  public PageResponse<Map<String, Object>> categories(PageRequest req) {
    return new SqlFilter("select c.id,c.name,c.description,c.image_url from product_category c").and("c.active=true").page(db, "order by c.sort_order, c.name, c.id", req);
  }

  public PageResponse<Map<String, Object>> products(String category, Candidates text, PageRequest req) {
    return new SqlFilter(MENU).and(MENU_RULE).and("p.category=?", category).searchIds(text, "p.id").page(db, "order by p.sort_order, p.name, p.id", req);
  }

  /** The menu at one location, each product with whether it is {@code available} there now: those that are come first, on every page. */
  public PageResponse<Map<String, Object>> menuAt(String operationId, String category, Candidates text, PageRequest req) {
    PageResponse<Map<String, Object>> page = new SqlFilter("select " + MENU_COLUMNS + "," + availableAt("?") + " available from product p", operationId)
        .and(MENU_RULE).and("p.category=?", category).searchIds(text, "p.id").page(db, "order by available desc, p.sort_order, p.name, p.id", req);
    page.items().forEach(p -> p.put("available", Rows.truthy(p.get("available"))));
    return page;
  }

  /** The products that sold most at one location over the last 30 days, most sold first. A size counts toward its group. */
  public PageResponse<Map<String, Object>> popular(String operationId, PageRequest req) {
    String sold = "select coalesce(v.parent_id,v.id) product_id, sum(l.quantity) sold from sale_line l join sale s on s.id=l.sale_id" +
        " join product v on v.id=l.product_id where s.operation_id=? and s.created_at >= NOW() - INTERVAL 30 DAY group by coalesce(v.parent_id,v.id)";
    Long total = db.queryForObject("select count(*) from (" + sold + ") ranked", Long.class, operationId);
    List<String> ids = db.queryForList(sold + " order by sold desc, product_id limit ? offset ?", operationId, req.size(), req.offset())
        .stream().map(r -> (String) r.get("product_id")).toList();
    if (ids.isEmpty()) return PageResponse.of(List.of(), req, total == null ? 0 : total);
    String in = String.join(",", ids.stream().map(i -> "?").toList());
    Map<String, Map<String, Object>> byId = new HashMap<>();
    for (Map<String, Object> p : db.queryForList(MENU + " where p.id in (" + in + ") and " + MENU_RULE, ids.toArray())) byId.put((String) p.get("id"), p);
    // the sales order, not the menu's: the most sold first, skipping any no longer on the menu
    return PageResponse.of(ids.stream().map(byId::get).filter(Objects::nonNull).toList(), req, total == null ? 0 : total);
  }

  public Optional<Map<String, Object>> product(String id) {
    return db.queryForList(MENU + " where p.id=? and " + MENU_RULE, id).stream().findFirst();
  }

  /** The active sizes of each given group of sizes, by parent id. */
  public Map<String, List<Map<String, Object>>> variants(List<String> parentIds) {
    Map<String, List<Map<String, Object>>> out = new HashMap<>();
    if (parentIds.isEmpty()) return out;
    String in = String.join(",", parentIds.stream().map(i -> "?").toList());
    for (Map<String, Object> v : db.queryForList("select v.id,v.parent_id,v.variant_name,v.price_xaf,v.image_url from product v where v.active=true and v.parent_id in (" + in + ") order by v.sort_order, v.price_xaf, v.id", parentIds.toArray()))
      out.computeIfAbsent((String) v.get("parent_id"), k -> new ArrayList<>()).add(v);
    return out;
  }

  /**
   * What one product offers: its active add-on groups (with their rules and active add-ons), and those add-ons once more as a
   * flat list in their own order, which app versions from before groups read.
   */
  public record AddonOffer(List<Map<String, Object>> groups, List<Map<String, Object>> flat) {}

  /**
   * The active add-on groups linked to each given product, by product id. A group with no active add-ons is left out. One query
   * fetches the add-ons in their own order; each product's groups and flat list are cut from it.
   */
  public Map<String, AddonOffer> addonGroups(List<String> productIds) {
    Map<String, AddonOffer> out = new HashMap<>();
    if (productIds.isEmpty()) return out;
    String in = String.join(",", productIds.stream().map(i -> "?").toList());
    List<Map<String, Object>> links = db.queryForList("select pg.product_id, g.id, g.name, g.description, g.min_select, g.max_select, " + CatalogRepository.FREE_DEFAULT +
        " from product_addon_group pg join addon_group g on g.id=pg.group_id" +
        " where g.active=true and pg.product_id in (" + in + ") and exists (select 1 from addon a where a.group_id=g.id and a.active=true)" +
        " order by g.sort_order, g.name, g.id", productIds.toArray());
    if (links.isEmpty()) return out;
    List<Object> groupIds = links.stream().map(l -> l.get("id")).distinct().toList();
    String groups = String.join(",", groupIds.stream().map(g -> "?").toList());
    List<Map<String, Object>> addons = db.queryForList("select group_id, id, name, description, image_url, price_xaf from addon where active=true and group_id in (" + groups + ")" +
        " order by sort_order, name, id", groupIds.toArray());
    Map<Object, List<Map<String, Object>>> addonsByGroup = new HashMap<>();
    for (Map<String, Object> a : addons) addonsByGroup.computeIfAbsent(a.get("group_id"), k -> new ArrayList<>()).add(withoutGroup(a));
    Map<String, List<Map<String, Object>>> groupsByProduct = new HashMap<>();
    for (Map<String, Object> l : links) {
      Map<String, Object> group = new HashMap<>(l);
      String productId = (String) group.remove("product_id");
      group.put("addons", addonsByGroup.getOrDefault(l.get("id"), List.of()));
      groupsByProduct.computeIfAbsent(productId, k -> new ArrayList<>()).add(group);
    }
    for (Map.Entry<String, List<Map<String, Object>>> e : groupsByProduct.entrySet()) {
      Set<Object> mine = e.getValue().stream().map(g -> g.get("id")).collect(Collectors.toSet());
      List<Map<String, Object>> flat = addons.stream().filter(a -> mine.contains(a.get("group_id"))).map(PublicCatalogueRepository::withoutGroup).toList();
      out.put(e.getKey(), new AddonOffer(e.getValue(), flat));
    }
    return out;
  }

  private static Map<String, Object> withoutGroup(Map<String, Object> addon) {
    Map<String, Object> copy = new HashMap<>(addon);
    copy.remove("group_id");
    return copy;
  }

  // ----- sales locations -----

  /** The active locations matching the search, each with its distance_m (null without a position). Open-now is joined on today's hours. */
  public PageResponse<Map<String, Object>> operations(OperationSearch s, PageRequest req) {
    LocalTime t = s.now().toLocalTime();
    SqlFilter f = new SqlFilter("select " + OPERATION_COLUMNS + "," + DISTANCE_M + " distance_m from operation o" +
        " left join operation_hours h on h.operation_id=o.id and h.weekday=? and ? >= h.opens and ? < h.closes",
        s.lat(), s.lat(), s.lng(), s.now().getDayOfWeek().getValue(), Time.valueOf(t), Time.valueOf(t));
    f.and("o.active=true").search(s.q(), "o.name", "o.city", "o.address").and("o.category=?", s.category());
    // a location with no hours counts as open (see PublicCatalogueService.openAt)
    if (s.openOnly()) f.and("(h.operation_id is not null or not exists (select 1 from operation_hours x where x.operation_id=o.id))");
    f.and("exists (select 1 from product p where p.id=? and " + MENU_RULE + " and " + availableAt("o.id") + ")", s.productId());
    return f.page(db, s.byDistance() ? "order by distance_m is null, distance_m, o.name, o.id" : "order by o.name, o.id", req);
  }

  public Optional<Map<String, Object>> operation(String id) { return db.queryForList(OPERATION + " where o.id=? and o.active=true", id).stream().findFirst(); }

  public Optional<Map<String, Object>> operationByQr(String qrToken) { return db.queryForList(OPERATION + " where o.qr_token=? and o.active=true", qrToken).stream().findFirst(); }

  /** Payment methods the location accepts that are switched on in the business. */
  public List<String> paymentMethods(String operationId) {
    return db.queryForList("select m.method from operation_payment_method m join payment_method pm on pm.code=m.method where m.operation_id=? and pm.available=true and pm.enabled=true order by pm.sort_order", String.class, operationId);
  }

  /**
   * Whether product {@code p} can be had now at the location {@code operation} (a column or "?"): stock is not tracked, or some is left.
   * Groups of sizes count when any size is.
   */
  private static String availableAt(String operation) {
    return "exists (select 1 from product s left join inventory_balance b on b.product_id=s.id and b.operation_id=" + operation +
        " where s.active=true and (s.id=p.id or s.parent_id=p.id) and s.kind<>'PARENT' and (s.track_stock=false or coalesce(b.quantity,0)>0))";
  }

  /** Whether each given product can be had at the location now. */
  public Map<String, Boolean> availability(String operationId, List<String> productIds) {
    Map<String, Boolean> out = new HashMap<>();
    if (productIds.isEmpty()) return out;
    String in = String.join(",", productIds.stream().map(i -> "?").toList());
    List<Object> args = new ArrayList<>();
    args.add(operationId);
    args.addAll(productIds);
    for (Map<String, Object> r : db.queryForList("select p.id," + availableAt("?") + " available from product p where p.id in (" + in + ")", args.toArray()))
      out.put((String) r.get("id"), Rows.truthy(r.get("available")));
    return out;
  }
}
