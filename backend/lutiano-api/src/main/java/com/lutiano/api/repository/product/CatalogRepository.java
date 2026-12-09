package com.lutiano.api.repository.product;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import com.lutiano.api.repository.search.SearchOutbox;
import java.util.ArrayList;
import java.util.HashMap;
import com.lutiano.api.definitions.enums.SearchType;
import com.lutiano.api.entity.AddonGroupRule;
import com.lutiano.api.entity.PricedAddon;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.utils.SqlFilter;

/** Catalogue settings: product categories and add-ons. */
@Repository
public class CatalogRepository {
  private static final String CATEGORY_SELECT =
      "select c.*, (select count(*) from product p where p.category=c.name and p.kind<>'VARIANT') product_count from product_category c";
  private static final String ADDON_SELECT = "select a.*, g.name group_name, (select count(*) from product_addon_group pg where pg.group_id=a.group_id) product_count" +
      " from addon a join addon_group g on g.id=a.group_id";
  private static final String GROUP_SELECT = "select g.*, (select count(*) from product_addon_group pg where pg.group_id=g.id) product_count from addon_group g";
  /** The group's default add-on, if it is still active, in the group and free; otherwise null. */
  public static final String FREE_DEFAULT = "(select d.id from addon d where d.id=g.default_addon_id and d.group_id=g.id and d.active=true and d.price_xaf=0) default_addon_id";

  private final JdbcTemplate db;
  private final SearchOutbox search;

  public CatalogRepository(JdbcTemplate db, SearchOutbox search) { this.db = db; this.search = search; }

  // ----- categories -----

  public List<Map<String, Object>> categories() { return db.queryForList(CATEGORY_SELECT + " order by c.sort_order, c.name"); }

  /** One page of categories in sort order. */
  public PageResponse<Map<String, Object>> categoriesPage(PageRequest req) {
    return new SqlFilter(CATEGORY_SELECT).page(db, "order by c.sort_order, c.name, c.id", req);
  }

  public Optional<Map<String, Object>> category(String id) { return db.queryForList(CATEGORY_SELECT + " where c.id=?", id).stream().findFirst(); }

  /** The stored name of an active category matching {@code name} case-insensitively. */
  public Optional<String> activeCategoryName(String name) {
    return db.queryForList("select name from product_category where lower(name)=lower(?) and active=true", String.class, name).stream().findFirst();
  }

  public boolean categoryExists(String name) {
    Integer n = db.queryForObject("select count(*) from product_category where name=?", Integer.class, name);
    return n != null && n > 0;
  }

  public void insertCategory(String id, String name, String description, int sortOrder, boolean active) {
    db.update("insert into product_category(id,name,description,sort_order,active,created_at) values(?,?,?,?,?,UTC_TIMESTAMP())",
        id, name, description, sortOrder, active);
    search.changed(SearchType.CATEGORY, id);
  }

  public void setCategoryImage(String id, String url) { db.update("update product_category set image_url=? where id=?", url, id); }

  public void updateCategory(String id, String name, String description, int sortOrder, boolean active) {
    db.update("update product_category set name=?,description=?,sort_order=?,active=? where id=?", name, description, sortOrder, active, id);
    search.changed(SearchType.CATEGORY, id);
    // products embed the category name, and a rename cascades to them in the database
    search.changedAll(SearchType.PRODUCT, db.queryForList("select p.id from product p join product_category c on c.name=p.category where c.id=? and p.kind <> 'VARIANT'", String.class, id));
  }

  // ----- add-ons and add-on groups -----

  /** Every add-on with the products that offer it through its group ({@code products}: id and name, by name). */
  public PageResponse<Map<String, Object>> addonsPage(PageRequest req) {
    PageResponse<Map<String, Object>> page = new SqlFilter(ADDON_SELECT).page(db, "order by a.sort_order, a.name, a.id", req);
    Map<Object, List<Map<String, Object>>> offered = new HashMap<>();
    for (Map<String, Object> l : db.queryForList("select a.id addon_id, p.id, p.name from addon a join product_addon_group pg on pg.group_id=a.group_id" +
        " join product p on p.id=pg.product_id order by p.name, p.id"))
      offered.computeIfAbsent(l.remove("addon_id"), k -> new ArrayList<>()).add(l);
    for (Map<String, Object> a : page.items()) a.put("products", offered.getOrDefault(a.get("id"), List.of()));
    return page;
  }

  public Optional<Map<String, Object>> addon(String id) { return db.queryForList(ADDON_SELECT + " where a.id=?", id).stream().findFirst(); }

  /** The add-ons a product offers through its groups, groups in their order. */
  public List<Map<String, Object>> addonsForProduct(String productId) {
    return db.queryForList("select a.* from addon a join addon_group g on g.id=a.group_id join product_addon_group pg on pg.group_id=g.id" +
        " where pg.product_id=? order by g.sort_order, g.name, a.sort_order, a.name", productId);
  }

  /** One page of active add-ons for the Seller app. */
  public PageResponse<Map<String, Object>> activeAddonsPage(PageRequest req) {
    return new SqlFilter("select id,name,price_xaf,sort_order,image_url from addon").and("active=?", true).page(db, "order by sort_order,name,id", req);
  }

  /** Active sellable products an add-on applies to (a parent's group covers its variants). */
  public List<String> addonProductIds(Object addonId) {
    return db.queryForList("select p.id from addon a join product_addon_group pg on pg.group_id=a.group_id" +
        " join product p on (p.id=pg.product_id and p.kind='SIMPLE') or (p.parent_id=pg.product_id) where a.id=? and p.active=true", String.class, addonId);
  }

  /** An active add-on in an active group linked to {@code ownerProductId}, as priced now. */
  public Optional<PricedAddon> pricedAddon(String addonId, String ownerProductId) {
    return db.query("select a.id,a.name,a.price_xaf,a.group_id from addon a join addon_group g on g.id=a.group_id and g.active=true" +
        " join product_addon_group pg on pg.group_id=g.id where a.id=? and pg.product_id=? and a.active=true",
        (rs, n) -> new PricedAddon(rs.getString(1), rs.getString(2), rs.getLong(3), rs.getString(4)), addonId, ownerProductId).stream().findFirst();
  }

  /** The active groups linked to a product that have at least one active add-on, with their rules. */
  public List<AddonGroupRule> linkedGroups(String productId) {
    return db.query("select g.id, g.name, g.min_select, g.max_select, " + FREE_DEFAULT + " from addon_group g" +
        " join product_addon_group pg on pg.group_id=g.id where pg.product_id=? and g.active=true" +
        " and exists (select 1 from addon a where a.group_id=g.id and a.active=true) order by g.sort_order, g.name, g.id",
        (rs, n) -> new AddonGroupRule(rs.getString(1), rs.getString(2), rs.getInt(3), (Integer) rs.getObject(4), rs.getString(5)), productId);
  }

  /** Every add-on group with its rules, its add-ons and the products it is linked to. */
  public PageResponse<Map<String, Object>> addonGroupsPage(PageRequest req) {
    PageResponse<Map<String, Object>> page = new SqlFilter(GROUP_SELECT).page(db, "order by g.sort_order, g.name, g.id", req);
    page.items().forEach(this::attachGroupContents);
    return page;
  }

  public Optional<Map<String, Object>> addonGroup(String id) {
    List<Map<String, Object>> rows = db.queryForList(GROUP_SELECT + " where g.id=?", id);
    rows.forEach(this::attachGroupContents);
    return rows.stream().findFirst();
  }

  /** The group's add-ons, each with the products the group is offered on (an add-on is offered wherever its group is). */
  private void attachGroupContents(Map<String, Object> group) {
    String id = (String) group.get("id");
    List<Map<String, Object>> products = db.queryForList("select p.id, p.name from product_addon_group pg join product p on p.id=pg.product_id where pg.group_id=? order by p.name, p.id", id);
    List<Map<String, Object>> addons = db.queryForList(ADDON_SELECT + " where a.group_id=? order by a.sort_order, a.name, a.id", id);
    addons.forEach(a -> a.put("products", products));
    group.put("addons", addons);
    group.put("products", products);
  }

  /** The products linked to a group. */
  public List<String> productIdsOfGroup(String groupId) {
    return db.queryForList("select product_id from product_addon_group where group_id=?", String.class, groupId);
  }

  public void insertAddonGroup(String id, String name, String description, int minSelect, Integer maxSelect, String defaultAddonId, int sortOrder, boolean active) {
    db.update("insert into addon_group(id,name,description,min_select,max_select,default_addon_id,sort_order,active,created_at) values(?,?,?,?,?,?,?,?,UTC_TIMESTAMP())",
        id, name, description, minSelect, maxSelect, defaultAddonId, sortOrder, active);
  }

  public void updateAddonGroup(String id, String name, String description, int minSelect, Integer maxSelect, String defaultAddonId, int sortOrder, boolean active) {
    db.update("update addon_group set name=?,description=?,min_select=?,max_select=?,default_addon_id=?,sort_order=?,active=? where id=?",
        name, description, minSelect, maxSelect, defaultAddonId, sortOrder, active, id);
  }

  public void setAddonImage(String id, String url) { db.update("update addon set image_url=? where id=?", url, id); }

  public void insertAddon(String id, String name, long price, int sortOrder, boolean active, String description, String groupId) {
    db.update("insert into addon(id,name,price_xaf,sort_order,active,description,group_id,created_at) values(?,?,?,?,?,?,?,UTC_TIMESTAMP())",
        id, name, price, sortOrder, active, description, groupId);
    search.changed(SearchType.ADDON, id);
  }

  public void updateAddon(String id, String name, long price, int sortOrder, boolean active, String description, String groupId) {
    db.update("update addon set name=?,price_xaf=?,sort_order=?,active=?,description=?,group_id=? where id=?", name, price, sortOrder, active, description, groupId, id);
    search.changed(SearchType.ADDON, id);
  }
}
