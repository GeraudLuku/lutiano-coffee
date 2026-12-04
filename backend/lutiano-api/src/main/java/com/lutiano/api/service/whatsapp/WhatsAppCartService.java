package com.lutiano.api.service.whatsapp;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeSet;
import com.lutiano.api.entity.PricedAddon;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.models.request.common.LineItemRequest;
import com.lutiano.api.models.request.order.PlaceOrderRequest;
import com.lutiano.api.repository.inventory.InventoryRepository;
import com.lutiano.api.repository.operation.OperationRepository;
import com.lutiano.api.repository.product.ProductRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppCartRepository;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.catalogue.PublicCatalogueService;
import com.lutiano.api.service.order.OrderService;
import com.lutiano.api.service.payment.PaymentService;
import com.lutiano.api.service.product.AddonService;
import com.lutiano.api.utils.Rows;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * The customer's WhatsApp cart, held in its own tables (not in the conversation, so a timeout never empties it). Every change
 * here gives the cart a new checkout key, the way the app does: the key identifies one exact order, so a retry of an unchanged
 * cart reuses it and a changed cart never does. Prices and stock are read from the existing services, never recomputed here.
 */
@Service
public class WhatsAppCartService {
  public static final int MAX_QUANTITY = 50;
  /** Issue codes on a line: why it cannot be ordered as it is. */
  public static final String ISSUE_UNAVAILABLE = "UNAVAILABLE", ISSUE_ADDONS = "ADDONS", ISSUE_SHORT = "SHORT";
  private static final SecureRandom RANDOM = new SecureRandom();
  private final WhatsAppCartRepository carts;
  private final ProductRepository products;
  private final AddonService addons;
  private final InventoryRepository inventory;
  private final OperationRepository operations;
  private final OrderService orders;

  public WhatsAppCartService(WhatsAppCartRepository carts, ProductRepository products, AddonService addons, InventoryRepository inventory,
                             OperationRepository operations, OrderService orders) {
    this.carts = carts; this.products = products; this.addons = addons; this.inventory = inventory; this.operations = operations; this.orders = orders;
  }

  /** One line priced now. {@code available} is the stock the sales point has for the product (Integer.MAX_VALUE when not tracked). */
  public record LineView(String lineId, String productId, String name, int quantity, long unitNow, long seenUnit,
                         List<String> addonIds, List<String> addonNames, String issue, int available) {
    public long subtotal() { return unitNow * quantity; }
  }

  /** The whole cart as it stands now. {@code total} counts the lines that can be ordered. */
  public record CartView(String cartId, String operationId, String checkoutKey, String lastCheckoutKey, String lastOrderId,
                         List<LineView> lines, long total) {
    public boolean isEmpty() { return lines.isEmpty(); }
    public boolean hasIssues() { return lines.stream().anyMatch(l -> l.issue() != null); }
    public boolean priceChanged() { return lines.stream().anyMatch(l -> l.issue() == null && l.unitNow() != l.seenUnit()); }
  }

  /** The result of adding or changing a quantity: done, or the most the sales point can give. */
  public record Change(boolean done, int available) {}

  public static String newKey() {
    byte[] b = new byte[16];
    RANDOM.nextBytes(b);
    return HexFormat.of().formatHex(b);
  }

  /** The cart of a number, created on first use. */
  public Map<String, Object> cart(String waId) {
    return carts.cartFor(waId).orElseGet(() -> {
      carts.ensure(waId, newKey());
      return carts.cartFor(waId).orElseThrow();
    });
  }

  /** The cart priced now, with a reason on every line that cannot be ordered as it is. */
  public CartView view(String waId) {
    Map<String, Object> cart = cart(waId);
    String cartId = (String) cart.get("id"), operationId = (String) cart.get("operation_id");
    List<Map<String, Object>> rows = carts.lines(cartId);
    Map<String, List<String>> addonIds = carts.addonsByLine(cartId);
    Map<String, Integer> totalByProduct = new LinkedHashMap<>();
    for (Map<String, Object> r : rows) totalByProduct.merge((String) r.get("product_id"), Rows.asInt(r.get("quantity")), Integer::sum);
    List<LineView> lines = new ArrayList<>();
    long total = 0;
    for (Map<String, Object> r : rows) {
      String productId = (String) r.get("product_id");
      int qty = Rows.asInt(r.get("quantity"));
      List<String> ids = addonIds.getOrDefault((String) r.get("id"), List.of());
      Optional<Map<String, Object>> sellable = products.findSellable(productId);
      String name = sellable.map(p -> (String) p.get("name")).orElse(productId);
      String issue = null;
      long unitNow = 0;
      List<String> addonNames = new ArrayList<>();
      int available = Integer.MAX_VALUE;
      if (sellable.isEmpty()) {
        issue = ISSUE_UNAVAILABLE;
      } else {
        try {
          List<PricedAddon> priced = addons.priceFor(productId, (String) sellable.get().get("parent_id"), ids);
          unitNow = Rows.asLong(sellable.get().get("price_xaf")) + priced.stream().mapToLong(PricedAddon::priceXaf).sum();
          priced.forEach(a -> addonNames.add(a.name()));
        } catch (ApiException e) {
          issue = ISSUE_ADDONS;
        }
        if (issue == null && Boolean.TRUE.equals(sellable.get().get("track_stock")) && operationId != null) {
          available = inventory.quantity(operationId, productId);
          if (totalByProduct.get(productId) > available) issue = ISSUE_SHORT;
        }
      }
      if (issue == null) total += unitNow * qty;
      lines.add(new LineView((String) r.get("id"), productId, name, qty, unitNow, Rows.asLong(r.get("seen_unit_xaf")), ids, addonNames, issue, available));
    }
    return new CartView(cartId, operationId, (String) cart.get("checkout_key"), (String) cart.get("last_checkout_key"),
        (String) cart.get("last_order_id"), lines, total);
  }

  /** Why a sales point cannot take this cart now (open, taking orders, cash), or null when it can. */
  public String locationProblem(String operationId) {
    if (operationId == null) return "NONE";
    if (!operations.isActive(operationId)) return "INACTIVE";
    if (!operations.accepts(operationId, PaymentService.CASH)) return "NO_CASH";
    if (!PublicCatalogueService.openNow(operations.hours(operationId))) return "CLOSED";
    return null;
  }

  /** Adds a product (with its chosen add-ons) to the cart at the cart's sales point. Stock is checked for the whole product. */
  public Change add(String waId, String productId, List<String> addonIds, int quantity) {
    Map<String, Object> cart = cart(waId);
    String cartId = (String) cart.get("id"), operationId = (String) cart.get("operation_id");
    if (operationId == null) throw new ApiException(HttpStatus.CONFLICT, "Choose a sales point first.", "msg.choose_a_sales_point_first");
    Map<String, Object> sellable = products.findSellable(productId).orElseThrow(() ->
        new ApiException(HttpStatus.CONFLICT, "This product is no longer available.", "msg.this_product_is_no_longer_available"));
    List<PricedAddon> priced = addons.priceFor(productId, (String) sellable.get("parent_id"), addonIds);
    List<String> sorted = new ArrayList<>(new TreeSet<>(addonIds));
    String lineKey = productId + "|" + String.join(",", sorted);
    int inCart = carts.lines(cartId).stream().filter(r -> productId.equals(r.get("product_id"))).mapToInt(r -> Rows.asInt(r.get("quantity"))).sum();
    int available = stockFor(operationId, sellable);
    if (inCart + quantity > available) return new Change(false, Math.max(0, available - inCart));
    long unit = Rows.asLong(sellable.get("price_xaf")) + priced.stream().mapToLong(PricedAddon::priceXaf).sum();
    Optional<Map<String, Object>> existing = carts.lineByKey(cartId, lineKey);
    if (existing.isPresent()) {
      carts.setQuantity((String) existing.get().get("id"), Rows.asInt(existing.get().get("quantity")) + quantity);
    } else {
      carts.addLine(cartId, lineKey, productId, quantity, unit, sorted);
    }
    carts.setCheckoutKey(cartId, newKey());
    return new Change(true, available);
  }

  /** Changes the quantity of one line. Refused (with what is available) when the sales point has less. */
  public Change setQuantity(String waId, String lineId, int quantity) {
    Map<String, Object> cart = cart(waId);
    String cartId = (String) cart.get("id");
    Map<String, Object> line = carts.line(cartId, lineId).orElseThrow(() ->
        new ApiException(HttpStatus.CONFLICT, "This item is no longer in your cart.", "msg.this_item_is_no_longer_in_your_cart"));
    String productId = (String) line.get("product_id");
    Map<String, Object> sellable = products.findSellable(productId).orElseThrow(() ->
        new ApiException(HttpStatus.CONFLICT, "This product is no longer available.", "msg.this_product_is_no_longer_available"));
    int others = carts.lines(cartId).stream().filter(r -> productId.equals(r.get("product_id")) && !lineId.equals(r.get("id")))
        .mapToInt(r -> Rows.asInt(r.get("quantity"))).sum();
    int available = stockFor((String) cart.get("operation_id"), sellable);
    if (others + quantity > available) return new Change(false, Math.max(0, available - others));
    carts.setQuantity(lineId, quantity);
    carts.setCheckoutKey(cartId, newKey());
    return new Change(true, available);
  }

  /** Removes one line. A line id that is not in this cart (another customer's, or already removed) is refused. */
  public void remove(String waId, String lineId) {
    Map<String, Object> cart = cart(waId);
    String cartId = (String) cart.get("id");
    if (carts.line(cartId, lineId).isEmpty()) {
      throw new ApiException(HttpStatus.CONFLICT, "This item is no longer in your cart.", "msg.this_item_is_no_longer_in_your_cart");
    }
    carts.deleteLine(lineId);
    carts.setCheckoutKey(cartId, newKey());
  }

  /** The lines that could not be ordered at another sales point (the cart would have to change to move there). */
  public List<LineView> blockersAt(String waId, String operationId) {
    List<LineView> out = new ArrayList<>();
    for (LineView l : viewFor(waId, operationId).lines()) {
      if (l.issue() != null) out.add(l);
    }
    return out;
  }

  /**
   * Moves the cart to another sales point. Without {@code removeBlocked} the move happens only when every line fits there, and
   * returns false otherwise (nothing changes). With it, the lines that do not fit are removed and the rest move.
   */
  public boolean moveTo(String waId, String operationId, boolean removeBlocked) {
    Map<String, Object> cart = cart(waId);
    String cartId = (String) cart.get("id");
    List<LineView> blocked = blockersAt(waId, operationId);
    if (!blocked.isEmpty() && !removeBlocked) return false;
    for (LineView l : blocked) carts.deleteLine(l.lineId());
    carts.setOperation(cartId, operationId);
    carts.setCheckoutKey(cartId, newKey());
    return true;
  }

  /** Accepts the prices as they are now: the cart's lines remember them, so the checkout no longer flags them. */
  public void acceptNewPrices(String waId) {
    CartView view = view(waId);
    for (LineView l : view.lines()) {
      if (l.issue() == null) carts.setSeenPrice(l.lineId(), l.unitNow());
    }
    carts.setCheckoutKey(view.cartId(), newKey());
  }

  /**
   * Places the order from the cart through the existing order service, then empties the cart and remembers the order under the key
   * used, so a repeated tap returns the same order instead of creating another. Throws the order service's errors unchanged.
   */
  public OrderService.OrderResult placeOrder(Actor customer, CartView view) {
    List<LineItemRequest> lines = view.lines().stream()
        .map(l -> new LineItemRequest(l.productId(), l.quantity(), l.addonIds())).toList();
    OrderService.OrderResult result = orders.place(customer, "wa-" + view.checkoutKey(), new PlaceOrderRequest(view.operationId(), lines, null));
    carts.clearLines(view.cartId());
    carts.rememberOrder(view.cartId(), view.checkoutKey(), (String) result.order().get("id"));
    carts.setCheckoutKey(view.cartId(), newKey());
    return result;
  }

  /** The cart as it would be at another sales point, lines priced there. Nothing is changed. */
  private CartView viewFor(String waId, String operationId) {
    CartView here = view(waId);
    List<LineView> lines = new ArrayList<>();
    for (LineView l : here.lines()) {
      Map<String, Object> sellable = products.findSellable(l.productId()).orElse(null);
      String issue = null;
      int available = Integer.MAX_VALUE;
      if (sellable == null) issue = ISSUE_UNAVAILABLE;
      else if (Boolean.TRUE.equals(sellable.get("track_stock"))) {
        available = inventory.quantity(operationId, l.productId());
        int total = here.lines().stream().filter(x -> x.productId().equals(l.productId())).mapToInt(LineView::quantity).sum();
        if (total > available) issue = ISSUE_SHORT;
      }
      lines.add(new LineView(l.lineId(), l.productId(), l.name(), l.quantity(), l.unitNow(), l.seenUnit(), l.addonIds(), l.addonNames(), issue, available));
    }
    return new CartView(here.cartId(), operationId, here.checkoutKey(), here.lastCheckoutKey(), here.lastOrderId(), lines, here.total());
  }

  private int stockFor(String operationId, Map<String, Object> sellable) {
    if (!Boolean.TRUE.equals(sellable.get("track_stock")) || operationId == null) return Integer.MAX_VALUE;
    return inventory.quantity(operationId, (String) sellable.get("id"));
  }
}
