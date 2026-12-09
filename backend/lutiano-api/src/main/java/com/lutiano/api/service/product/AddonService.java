package com.lutiano.api.service.product;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import com.lutiano.api.service.audit.AuditService;
import com.lutiano.api.utils.Rows;
import com.lutiano.api.utils.Validate;
import com.lutiano.api.proxy.ImageStorage;
import com.lutiano.api.security.Actor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import com.lutiano.api.repository.product.CatalogRepository;
import com.lutiano.api.repository.product.ProductRepository;
import com.lutiano.api.models.request.product.AddonGroupRequest;
import com.lutiano.api.models.request.product.AddonRequest;
import com.lutiano.api.entity.AddonGroupRule;
import com.lutiano.api.entity.PricedAddon;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.models.response.PageResponse;

/**
 * Add-ons (extra shot, syrup…) in groups that products offer as a whole. An add-on adds a price per unit to a sale line
 * and does not track stock. A group sets how many of its add-ons may be chosen.
 */
@Service
public class AddonService {

  /** Longest add-on name a customer sees on a tile; longer names are refused when saved. */
  public static final int NAME_MAX = 40;

  /** How a chosen set of add-ons is checked. Customer orders fill in a missing default and enforce required groups; in-person sales do neither. */
  public enum Policy { CUSTOMER_ORDER, IN_PERSON_SALE }

  private final CatalogRepository catalog;
  private final ProductRepository products;
  private final AuditService audit;
  private final ImageStorage images;

  public AddonService(CatalogRepository catalog, ProductRepository products, AuditService audit, ImageStorage images) {
    this.catalog = catalog; this.products = products; this.audit = audit; this.images = images;
  }

  public PageResponse<Map<String, Object>> list(PageRequest req) { return catalog.addonsPage(req); }

  public Map<String, Object> get(String id) { return catalog.addon(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Add-on not found.", "msg.add_on_not_found")); }

  /** Add-ons offered through the product's groups. */
  public List<Map<String, Object>> forProduct(String productId) { return catalog.addonsForProduct(productId); }

  /** Active add-ons with the sellable product ids each applies to (parents expanded to their variants), for the Seller app. */
  public PageResponse<Map<String, Object>> forSellers(PageRequest req) {
    PageResponse<Map<String, Object>> page = catalog.activeAddonsPage(req);
    for (Map<String, Object> a : page.items()) a.put("product_ids", catalog.addonProductIds(a.get("id")));
    return page;
  }

  /**
   * Validates the chosen add-ons for a sellable product and returns them priced from the catalogue. Allowed add-ons are
   * those in a group linked to the product itself or, for a variant, to its parent. Chosen add-ons are de-duplicated.
   */
  public List<PricedAddon> priceFor(String productId, String parentId, List<String> addonIds, Policy policy) {
    String owner = parentId != null ? parentId : productId;
    Set<String> ids = new LinkedHashSet<>();
    if (addonIds != null) for (String id : addonIds) ids.add(Validate.id(id, "Add-on"));
    List<PricedAddon> chosen = new ArrayList<>();
    for (String id : ids) chosen.add(priced(id, owner));
    for (AddonGroupRule g : catalog.linkedGroups(owner)) {
      long count = chosen.stream().filter(c -> g.id().equals(c.groupId())).count();
      if (count == 0 && policy == Policy.CUSTOMER_ORDER && g.required() && g.defaultAddonId() != null) {
        chosen.add(priced(g.defaultAddonId(), owner));
        count = 1;
      }
      if (g.maxSelect() != null && count > g.maxSelect())
        throw new ApiException(HttpStatus.CONFLICT, "Choose up to " + g.maxSelect() + " in " + g.name() + ".", "msg.add_on_group_too_many", g.maxSelect(), g.name());
      if (policy == Policy.CUSTOMER_ORDER && g.required() && count < g.minSelect())
        throw new ApiException(HttpStatus.CONFLICT, "Choose at least " + g.minSelect() + " in " + g.name() + ".", "msg.add_on_group_too_few", g.minSelect(), g.name());
    }
    return chosen;
  }

  /** An add-on as priced for this product, or a conflict when it is inactive, in an inactive group, or not offered here. */
  private PricedAddon priced(String addonId, String ownerProductId) {
    return catalog.pricedAddon(addonId, ownerProductId).orElseThrow(() -> new ApiException(HttpStatus.CONFLICT,
        "An add-on in this sale is not available for this product. Refresh the catalogue.", "msg.an_add_on_in_this_sale_is"));
  }

  // ----- add-on groups -----

  public PageResponse<Map<String, Object>> groups(PageRequest req) { return catalog.addonGroupsPage(req); }

  public Map<String, Object> group(String id) {
    return catalog.addonGroup(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Add-on group not found.", "msg.add_on_group_not_found"));
  }

  @CacheEvict(cacheNames = "catalogue", allEntries = true)
  public Map<String, Object> createGroup(Actor actor, AddonGroupRequest in) {
    String id = UUID.randomUUID().toString();
    GroupRules r = groupRules(in);
    if (in.defaultAddonId() != null && !in.defaultAddonId().isBlank())
      throw new ApiException(HttpStatus.BAD_REQUEST, "Choose the default after the group has add-ons.", "msg.add_on_group_default_later");
    catalog.insertAddonGroup(id, r.name(), r.description(), r.min(), r.max(), null, r.sortOrder(), r.active());
    audit.log(actor, "ADDON_GROUP_CREATED", "addon_group", id, r.name());
    return group(id);
  }

  @CacheEvict(cacheNames = "catalogue", allEntries = true)
  public Map<String, Object> updateGroup(Actor actor, String id, AddonGroupRequest in) {
    group(id);
    GroupRules r = groupRules(in);
    catalog.updateAddonGroup(id, r.name(), r.description(), r.min(), r.max(), defaultInGroup(in.defaultAddonId(), id), r.sortOrder(), r.active());
    audit.log(actor, "ADDON_GROUP_UPDATED", "addon_group", id, r.name());
    return group(id);
  }

  /** Validated group fields: the name, description, rules and order. */
  private record GroupRules(String name, String description, int min, Integer max, int sortOrder, boolean active) {}

  private static GroupRules groupRules(AddonGroupRequest in) {
    String name = Validate.text(in.name(), "Name", 80);
    String description = Validate.optional(in.description(), "Description", 255);
    int min = in.minSelect() == null ? 0 : in.minSelect();
    if (min < 0) throw new ApiException(HttpStatus.BAD_REQUEST, "The fewest choices must be zero or more.", "msg.add_on_group_min_invalid");
    Integer max = in.maxSelect();
    if (max != null && max < Math.max(min, 1))
      throw new ApiException(HttpStatus.BAD_REQUEST, "The most choices must be at least the fewest, and at least 1. Leave it empty for no limit.", "msg.add_on_group_max_invalid");
    return new GroupRules(name, description, min, max, sortOrder(in.sortOrder()), active(in.active()));
  }

  /** The group's default add-on, which must be an active, free add-on of that group; null when none is set. */
  private String defaultInGroup(String defaultAddonId, String groupId) {
    if (defaultAddonId == null || defaultAddonId.isBlank()) return null;
    String id = Validate.id(defaultAddonId, "Default add-on");
    Map<String, Object> a = get(id);
    if (!groupId.equals(a.get("group_id")) || !Rows.truthy(a.get("active")))
      throw new ApiException(HttpStatus.BAD_REQUEST, "The default must be an active add-on in this group.", "msg.add_on_group_default_not_in_group");
    if (Rows.asLong(a.get("price_xaf")) != 0)
      throw new ApiException(HttpStatus.BAD_REQUEST, "The default must be free, so it is never chosen without the customer seeing it.", "msg.add_on_group_default_must_be_free");
    return id;
  }

  // ----- add-ons -----

  @CacheEvict(cacheNames = "catalogue", allEntries = true)
  public Map<String, Object> create(Actor actor, AddonRequest in) {
    String id = UUID.randomUUID().toString();
    String groupId = requireGroup(in.groupId());
    catalog.insertAddon(id, Validate.text(in.name(), "Name", NAME_MAX), price(in.priceXaf()), sortOrder(in.sortOrder()),
        active(in.active()), Validate.optional(in.description(), "Description", 255), groupId);
    audit.log(actor, "ADDON_CREATED", "addon", id, in.name() + " +" + in.priceXaf() + " XAF");
    return get(id);
  }

  /**
   * Updates an add-on. When it moves to another group, {@code linkGroupToCurrentProducts} also offers the new group on the
   * products that offered the old one; otherwise those products stop offering it.
   */
  @CacheEvict(cacheNames = "catalogue", allEntries = true)
  public Map<String, Object> update(Actor actor, String id, AddonRequest in) {
    Map<String, Object> before = get(id);
    String groupId = requireGroup(in.groupId());
    long price = price(in.priceXaf());
    String oldGroupId = (String) before.get("group_id");
    List<String> offering = !groupId.equals(oldGroupId) && Boolean.TRUE.equals(in.linkGroupToCurrentProducts())
        ? catalog.productIdsOfGroup(oldGroupId) : List.of();
    catalog.updateAddon(id, Validate.text(in.name(), "Name", NAME_MAX), price, sortOrder(in.sortOrder()),
        active(in.active()), Validate.optional(in.description(), "Description", 255), groupId);
    for (String product : offering) products.linkProductToGroup(product, groupId);
    long old = Rows.asLong(before.get("price_xaf"));
    audit.log(actor, "ADDON_UPDATED", "addon", id, old != price ? "price " + old + " -> " + price + " XAF" : null);
    return get(id);
  }

  @CacheEvict(cacheNames = "catalogue", allEntries = true)
  public String uploadImage(Actor actor, String id, MultipartFile file) throws Exception {
    get(id);
    String url = images.save(ImageStorage.ADDONS, id, file);
    catalog.setAddonImage(id, url);
    audit.log(actor, "ADDON_IMAGE_UPDATED", "addon", id);
    return url;
  }

  private String requireGroup(String groupId) {
    if (groupId == null || groupId.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "Choose a group for this add-on.", "msg.add_on_group_required");
    String id = Validate.id(groupId, "Add-on group");
    group(id);
    return id;
  }

  /** A missing sort order counts as 0. */
  private static int sortOrder(Integer value) { return value == null ? 0 : value; }

  /** A missing active flag counts as active. */
  private static boolean active(Boolean value) { return value == null || value; }

  private static long price(Long p) {
    if (p == null || p < 0) throw new ApiException(HttpStatus.BAD_REQUEST, "Price must be zero or more (whole FCFA).", "msg.price_must_be_zero_or_more_whole");
    return p;
  }
}
