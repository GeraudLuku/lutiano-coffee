package com.lutiano.api.service.order;

import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.entity.PricedAddon;
import com.lutiano.api.models.request.common.LineItemRequest;
import com.lutiano.api.repository.inventory.InventoryRepository;
import com.lutiano.api.repository.product.ProductRepository;
import com.lutiano.api.service.product.AddonService;
import com.lutiano.api.service.sales.SaleService;
import com.lutiano.api.utils.Rows;
import com.lutiano.api.utils.Validate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The lines of an order: how a request is merged and priced (today's prices, add-ons checked, stock checked), how an earlier
 * order is priced again for reordering, and how a stored order becomes the lines of a sale when it is collected.
 */
@Component
public class OrderLines {
  private static final Logger log = LoggerFactory.getLogger(OrderLines.class);
  private static final int MAX_LINES = 30, MAX_QUANTITY = 50;

  /** A requested line, merged with identical ones. */
  private record Merged(String productId, List<String> addonIds, int quantity) {}

  /** A line at today's prices. */
  public record Line(String productId, String name, long unit, List<PricedAddon> addons, int quantity) {
    public long addonUnit() { return addons.stream().mapToLong(PricedAddon::priceXaf).sum(); }
  }

  /** A priced request: its lines and the total. */
  public record Quote(List<Line> lines, long total) {}

  /** The lines of a sale and the prices already agreed for them. */
  public record SaleLines(List<LineItemRequest> lines, Map<String, SaleService.AgreedLine> agreed) {}

  private final ProductRepository products;
  private final AddonService addons;
  private final InventoryRepository inventory;

  public OrderLines(ProductRepository products, AddonService addons, InventoryRepository inventory) {
    this.products = products; this.addons = addons; this.inventory = inventory;
  }

  /** Merges and prices a request at a sales point: today's prices, add-ons checked, and enough stock for every tracked product. */
  public Quote price(String operationId, List<LineItemRequest> requested) {
    List<Merged> merged = merge(requested);
    List<Line> priced = new ArrayList<>();
    TreeMap<String, Integer> tracked = new TreeMap<>();
    Map<String, String> names = new LinkedHashMap<>();
    long total = 0;
    for (Merged m : merged) {
      Map<String, Object> p = products.findSellable(m.productId()).orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "A product in your order is no longer available.", "msg.a_product_in_your_order_is_no"));
      List<PricedAddon> a = addons.priceFor(m.productId(), (String) p.get("parent_id"), m.addonIds(), AddonService.Policy.CUSTOMER_ORDER);
      long unit = Rows.asLong(p.get("price_xaf")), addonUnit = a.stream().mapToLong(PricedAddon::priceXaf).sum();
      total = Math.addExact(total, Math.multiplyExact(Math.addExact(unit, addonUnit), m.quantity()));
      priced.add(new Line(m.productId(), (String) p.get("name"), unit, a, m.quantity()));
      if (Boolean.TRUE.equals(p.get("track_stock"))) { tracked.merge(m.productId(), m.quantity(), Math::addExact); names.put(m.productId(), (String) p.get("name")); }
    }
    tracked.forEach((productId, qty) -> {
      if (inventory.quantity(operationId, productId) < qty) throw new ApiException(HttpStatus.CONFLICT, "Not enough " + names.get(productId) + " at this sales point right now.", "msg.not_enough_at_this_sales_point_right", String.valueOf(names.get(productId)));
    });
    return new Quote(priced, total);
  }

  /** The lines of an earlier order at today's prices, each saying whether it can still be ordered, to fill the cart again. */
  @SuppressWarnings("unchecked")
  public List<Map<String, Object>> reorder(List<Map<String, Object>> previous) {
    List<Map<String, Object>> out = new ArrayList<>();
    for (Map<String, Object> l : previous) {
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("product_id", l.get("product_id"));
      row.put("name", l.get("product_name"));
      row.put("quantity", l.get("quantity"));
      List<String> addonIds = ((List<Map<String, Object>>) l.get("addons")).stream().map(a -> (String) a.get("addon_id")).toList();
      row.put("addon_ids", addonIds);
      var p = products.findSellable((String) l.get("product_id"));
      boolean ok = p.isPresent();
      long unit = 0;
      List<PricedAddon> current = List.of();
      if (ok) {
        try {
          current = addons.priceFor((String) l.get("product_id"), (String) p.get().get("parent_id"), addonIds, AddonService.Policy.CUSTOMER_ORDER);
          unit = Rows.asLong(p.get().get("price_xaf")) + current.stream().mapToLong(PricedAddon::priceXaf).sum();
        } catch (RuntimeException e) { log.warn("Could not price line {} of an order: {}", l.get("product_id"), e.toString()); ok = false; }
      }
      row.put("available", ok);
      row.put("unit_xaf", unit);
      row.put("addons", current.stream().map(x -> Map.of("id", x.id(), "name", x.name(), "price_xaf", x.priceXaf())).toList());
      out.add(row);
    }
    return out;
  }

  /** The lines of a stored order as the sale it becomes at hand-over: the same products, add-ons and agreed prices. */
  @SuppressWarnings("unchecked")
  public SaleLines forSale(List<Map<String, Object>> stored) {
    List<LineItemRequest> lines = new ArrayList<>();
    Map<String, SaleService.AgreedLine> agreed = new LinkedHashMap<>();
    for (Map<String, Object> l : stored) {
      List<Map<String, Object>> addonRows = (List<Map<String, Object>>) l.get("addons");
      String productId = (String) l.get("product_id");
      List<String> addonIds = addonRows.stream().map(a -> (String) a.get("addon_id")).toList();
      lines.add(new LineItemRequest(productId, Rows.asInt(l.get("quantity")), addonIds));
      List<PricedAddon> pricedAddons = addonRows.stream()
          .map(a -> new PricedAddon((String) a.get("addon_id"), (String) a.get("addon_name"), Rows.asLong(a.get("unit_price_xaf")), null)).toList();
      agreed.putIfAbsent(SaleService.lineKey(productId, addonIds), new SaleService.AgreedLine(productId, addonIds, Rows.asLong(l.get("unit_price_xaf")), pricedAddons));
    }
    return new SaleLines(lines, agreed);
  }

  private static List<Merged> merge(List<LineItemRequest> lines) {
    if (lines == null || lines.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Add at least one product to your order.", "msg.add_at_least_one_product_to_your");
    if (lines.size() > MAX_LINES) throw new ApiException(HttpStatus.BAD_REQUEST, "An order can have at most " + MAX_LINES + " lines.", "msg.an_order_can_have_at_most_lines", String.valueOf(MAX_LINES));
    TreeMap<String, Merged> merged = new TreeMap<>();
    for (LineItemRequest l : lines) {
      String id = Validate.id(l.productId(), "Product");
      int qty = Validate.range(l.quantity(), "Each quantity", 1, MAX_QUANTITY);
      List<String> addonIds = l.addonIds() == null ? List.of() : l.addonIds().stream().distinct().sorted().toList();
      merged.merge(id + "|" + String.join(",", addonIds), new Merged(id, addonIds, qty), (a, b) -> new Merged(a.productId(), a.addonIds(), Math.min(MAX_QUANTITY, a.quantity() + b.quantity())));
    }
    return new ArrayList<>(merged.values());
  }
}
