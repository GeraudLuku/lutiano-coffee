package com.lutiano.api.service.whatsapp.flows;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.service.catalogue.PublicCatalogueService;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.service.whatsapp.ConversationState;
import com.lutiano.api.service.whatsapp.Session;
import com.lutiano.api.service.whatsapp.Turn;
import com.lutiano.api.service.whatsapp.WhatsAppCartService;
import com.lutiano.api.service.whatsapp.WhatsAppMedia;
import com.lutiano.api.service.whatsapp.WhatsAppReplies;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Row;
import com.lutiano.api.service.whatsapp.WhatsAppTexts;
import com.lutiano.api.utils.Rows;
import org.springframework.stereotype.Component;

/** Browsing: sales point, categories, products (paged, or by search), details, sizes, add-ons, quantity and adding to the cart. */
@Component
public class ShopFlow {
  static final int OPERATIONS_PAGE = 9, CATEGORIES_PAGE = 9, PRODUCTS_PAGE = 5, ADDON_ROWS = 8;
  private final PublicCatalogueService catalogue;
  private final WhatsAppCartService cart;
  private final WhatsAppMedia media;
  private final WhatsAppTexts texts;

  public ShopFlow(PublicCatalogueService catalogue, WhatsAppCartService cart, WhatsAppMedia media, WhatsAppTexts texts) {
    this.catalogue = catalogue; this.cart = cart; this.media = media; this.texts = texts;
  }

  // ----- sales points -----

  /** Lists the active sales points by name. {@code change} selects the list used to move a cart (ids cs:…), otherwise browsing (op:…). */
  public void salesPoints(Turn t, boolean change, int page) {
    Session s = t.session();
    PageResponse<Map<String, Object>> locations = catalogue.operations(null, null, null, null, null, "name", new PageRequest(page, OPERATIONS_PAGE));
    List<Row> rows = new ArrayList<>();
    for (Map<String, Object> o : locations.items()) {
      boolean open = Boolean.TRUE.equals(o.get("open_now"));
      String place = o.get("address") == null ? "" : o.get("address").toString();
      String note = open ? place : texts.t(s.language(), "wa.salespoint.closed") + (place.isEmpty() ? "" : " · " + place);
      rows.add(new Row((change ? "cs:" : "op:") + o.get("id"), (String) o.get("name"), note));
    }
    if (rows.isEmpty()) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.salespoint.none"), List.of(new Button("menu", texts.t(s.language(), "wa.button.menu")))));
      s.go(ConversationState.MENU);
      return;
    }
    addMore(rows, s, locations.page(), locations.pages());
    t.send(WhatsAppReplies.list(texts.t(s.language(), change ? "wa.salespoint.change" : "wa.salespoint.choose"),
        texts.t(s.language(), "wa.button.choose"), rows));
    s.go(change ? ConversationState.SALES_POINT_CHANGE : ConversationState.SALES_POINTS);
    s.put("page", locations.page());
  }

  /** A sales point was picked while browsing. With an empty cart it becomes the cart's sales point; otherwise the cart is compared first. */
  public void chooseSalesPoint(Turn t, String operationId) {
    Session s = t.session();
    catalogue.operation(operationId);   // 404 for an unknown or inactive one
    cart.moveTo(s.waId(), operationId, false);   // an empty cart takes the place; the bot compares a filled cart first
    s.put("operation", operationId);
    categories(t, 1);
  }

  // ----- categories -----

  public void categories(Turn t, int page) {
    Session s = t.session();
    if (operation(s) == null) { salesPoints(t, false, 1); return; }
    PageResponse<Map<String, Object>> categories = catalogue.categories(new PageRequest(page, CATEGORIES_PAGE));
    List<Row> rows = new ArrayList<>();
    for (Map<String, Object> c : categories.items()) rows.add(new Row("cat:" + c.get("name"), (String) c.get("name"), (String) c.get("description")));
    if (rows.isEmpty()) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.categories.none"), List.of(new Button("search", texts.t(s.language(), "wa.button.search")),
          new Button("menu", texts.t(s.language(), "wa.button.menu")))));
      s.go(ConversationState.MENU);
      return;
    }
    addMore(rows, s, categories.page(), categories.pages());
    t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.categories.choose"), texts.t(s.language(), "wa.button.choose"), rows));
    s.go(ConversationState.CATEGORIES);
    s.put("page", categories.page());
  }

  public void openCategory(Turn t, String name) {
    Session s = t.session();
    s.put("category", name);
    s.put("query", null);
    products(t, 1);
  }

  // ----- products -----

  /** The products of the chosen category, or of the last search, at the chosen sales point: one photo message per product. */
  public void products(Turn t, int page) {
    Session s = t.session();
    String operation = operation(s);
    if (operation == null) { salesPoints(t, false, 1); return; }
    String category = s.str("category"), query = s.str("query");
    PageResponse<Map<String, Object>> menu = catalogue.menuAt(operation, category, query, new PageRequest(page, PRODUCTS_PAGE));
    s.go(ConversationState.PRODUCTS);
    s.put("page", menu.page());
    if (menu.items().isEmpty()) {
      boolean searching = query != null;
      String text = texts.t(s.language(), searching ? "wa.search.none" : "wa.products.none");
      List<Button> choices = searching
          ? List.of(new Button("search", texts.t(s.language(), "wa.button.search_again")), new Button("cats", texts.t(s.language(), "wa.button.categories")))
          : List.of(new Button("cats", texts.t(s.language(), "wa.button.categories")), new Button("menu", texts.t(s.language(), "wa.button.menu")));
      t.send(WhatsAppReplies.buttons(text, choices));
      return;
    }
    for (Map<String, Object> p : menu.items()) t.send(productMessage(s, p));
    List<Button> nav = new ArrayList<>();
    if (menu.page() < menu.pages()) nav.add(new Button("pg:" + (menu.page() + 1), texts.t(s.language(), "wa.button.more")));
    nav.add(new Button("cats", texts.t(s.language(), "wa.button.categories")));
    nav.add(new Button("menu", texts.t(s.language(), "wa.button.menu")));
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.products.page", menu.page(), Math.max(menu.pages(), 1)), nav));
  }

  public void search(Turn t, String query) {
    Session s = t.session();
    s.put("query", query.trim());
    s.put("category", null);
    products(t, 1);
  }

  /** One product as a photo message with its name, price and what it is; "Add to cart" when it can be had here now. */
  private Map<String, Object> productMessage(Session s, Map<String, Object> p) {
    String id = (String) p.get("id");
    boolean available = Boolean.TRUE.equals(p.get("available"));
    String body = texts.t(s.language(), "wa.product.card", p.get("name"), price(s, p), clip(p.get("description")));
    if (!available) body = body + "\n" + texts.t(s.language(), "wa.product.unavailable");
    List<Button> choices = new ArrayList<>();
    if (available) choices.add(new Button("a:" + id, texts.t(s.language(), "wa.button.add_to_cart")));
    choices.add(new Button("p:" + id, texts.t(s.language(), "wa.button.details")));
    Optional<Map<String, Object>> image = media.header((String) p.get("image_url"), (String) p.get("category"));
    return WhatsAppReplies.buttonsWithImage(image.orElse(null), body, choices);
  }

  /** Product details: description, unit and price, with "Add to cart" and a way back to the list. */
  public void details(Turn t, String productId) {
    Session s = t.session();
    Map<String, Object> p = catalogue.product(productId);
    String body = texts.t(s.language(), "wa.product.details", p.get("name"), price(s, p), clip(p.get("description")),
        p.get("unit") == null ? "" : p.get("unit"));
    List<Button> choices = List.of(new Button("a:" + productId, texts.t(s.language(), "wa.button.add_to_cart")),
        new Button("pg:" + s.integer("page", 1), texts.t(s.language(), "wa.button.back")));
    Optional<Map<String, Object>> image = media.header((String) p.get("image_url"), (String) p.get("category"));
    t.send(WhatsAppReplies.buttonsWithImage(image.orElse(null), body, choices));
  }

  // ----- adding to the cart -----

  /** Starts adding a product: a size first if it has sizes, then add-ons if it takes any, then the quantity. */
  public void startAdd(Turn t, String productId) {
    Session s = t.session();
    if (operation(s) == null) { salesPoints(t, false, 1); return; }
    Map<String, Object> p = catalogue.product(productId);
    clearAdding(s);
    List<Map<String, Object>> sizes = castList(p.get("variants"));
    if (!sizes.isEmpty()) {
      s.put("parent", productId);
      sizeScreen(t, sizes);
      return;
    }
    s.put("product", productId);
    s.put("parent", productId);
    afterSize(t, p);
  }

  public void chooseSize(Turn t, String variantId) {
    Session s = t.session();
    if (!ConversationState.SIZES.equals(s.state()) || s.str("parent") == null) { staleScreen(t); return; }
    s.put("product", variantId);
    afterSize(t, catalogue.product(s.str("parent")));
  }

  private void afterSize(Turn t, Map<String, Object> product) {
    Session s = t.session();
    List<Map<String, Object>> addons = castList(product.get("addons"));
    if (s.str("addons") == null) s.put("addons", new ArrayList<String>());
    if (addons.isEmpty()) { quantityScreen(t); return; }
    addonScreen(t, addons, product);
  }

  public void toggleAddon(Turn t, String addonId) {
    Session s = t.session();
    if (!ConversationState.ADDONS.equals(s.state())) { staleScreen(t); return; }
    List<String> chosen = new ArrayList<>(s.list("addons"));
    if (!chosen.remove(addonId)) chosen.add(addonId);
    s.put("addons", chosen);
    addonScreen(t, castList(catalogue.product(s.str("parent")).get("addons")), catalogue.product(s.str("parent")));
  }

  public void addonsDone(Turn t, boolean none) {
    Session s = t.session();
    if (!ConversationState.ADDONS.equals(s.state())) { staleScreen(t); return; }
    if (none) s.put("addons", new ArrayList<String>());
    quantityScreen(t);
  }

  public void quantityScreen(Turn t) {
    Session s = t.session();
    if (s.str("product") == null) { staleScreen(t); return; }
    s.go(ConversationState.QUANTITY);
    Map<String, Object> p = catalogue.product(s.str("product"));
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.quantity.ask", p.get("name")), List.of(
        new Button("q:1", texts.t(s.language(), "wa.button.qty", 1)),
        new Button("q:2", texts.t(s.language(), "wa.button.qty", 2)),
        new Button("q:more", texts.t(s.language(), "wa.button.more_options")))));
  }

  /** The customer tapped a quantity, or used the one the sales point offered. */
  public void quantity(Turn t, int quantity) {
    Session s = t.session();
    if (!ConversationState.QUANTITY.equals(s.state()) && !ConversationState.QUANTITY_TEXT.equals(s.state())) { staleScreen(t); return; }
    addToCart(t, quantity);
  }

  public void quantityTyped(Turn t, String text) {
    Session s = t.session();
    Integer n = parseQuantity(text);
    if (n == null) { t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.invalid", WhatsAppCartService.MAX_QUANTITY))); return; }
    addToCart(t, n);
  }

  public void askQuantityText(Turn t) {
    Session s = t.session();
    s.go(ConversationState.QUANTITY_TEXT);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.type", WhatsAppCartService.MAX_QUANTITY)));
  }

  private void addToCart(Turn t, int quantity) {
    Session s = t.session();
    if (quantity < 1 || quantity > WhatsAppCartService.MAX_QUANTITY) {
      t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.invalid", WhatsAppCartService.MAX_QUANTITY)));
      return;
    }
    String productId = s.str("product");
    if (productId == null) { staleScreen(t); return; }
    String name = (String) catalogue.product(productId).get("name");
    WhatsAppCartService.Change change = cart.add(s.waId(), productId, s.list("addons"), quantity);
    if (!change.done()) {
      if (change.available() <= 0) {
        t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.stock.out", name), List.of(
            new Button("cats", texts.t(s.language(), "wa.button.categories")), new Button("menu", texts.t(s.language(), "wa.button.menu")))));
        s.go(ConversationState.PRODUCTS);
        return;
      }
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.stock.short", change.available(), name), List.of(
          new Button("use:" + change.available(), texts.t(s.language(), "wa.button.use_n", change.available())),
          new Button("q:more", texts.t(s.language(), "wa.button.change")))));
      s.go(ConversationState.QUANTITY_TEXT);
      return;
    }
    String place = operationName(s);
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.added", quantity, name, place), List.of(
        new Button("cats", texts.t(s.language(), "wa.button.continue_shopping")),
        new Button("cart", texts.t(s.language(), "wa.button.view_cart")))));
    clearAdding(s);
    s.go(ConversationState.PRODUCTS);
  }

  /** The customer accepted what the sales point has left instead of the quantity asked. */
  public void useQuantity(Turn t, int quantity) {
    Session s = t.session();
    if (!ConversationState.QUANTITY.equals(s.state()) && !ConversationState.QUANTITY_TEXT.equals(s.state())) { staleScreen(t); return; }
    addToCart(t, quantity);
  }

  // ----- screens for the current state (used when a message needs showing again) -----

  private void sizeScreen(Turn t, List<Map<String, Object>> sizes) {
    Session s = t.session();
    s.go(ConversationState.SIZES);
    List<Row> rows = new ArrayList<>();
    for (Map<String, Object> v : sizes) rows.add(new Row("sz:" + v.get("id"), (String) v.get("variant_name"), price(s, v)));
    t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.size.choose"), texts.t(s.language(), "wa.button.choose"), rows));
  }

  private void addonScreen(Turn t, List<Map<String, Object>> addons, Map<String, Object> product) {
    Session s = t.session();
    s.go(ConversationState.ADDONS);
    List<String> chosen = s.list("addons");
    List<Row> rows = new ArrayList<>();
    for (Map<String, Object> a : addons) {
      if (rows.size() >= ADDON_ROWS) break;
      String id = (String) a.get("id");
      rows.add(new Row("ad:" + id, (chosen.contains(id) ? "✓ " : "") + a.get("name"), price(s, a)));
    }
    rows.add(new Row("ad:done", texts.t(s.language(), "wa.addon.done"), null));
    rows.add(new Row("ad:none", texts.t(s.language(), "wa.addon.none"), null));
    t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.addon.choose", product.get("name")), texts.t(s.language(), "wa.button.choose"), rows));
  }

  /** The screen for the current state of the shopping flow, re-shown after a stale or failed step. */
  public void showCurrent(Turn t) {
    Session s = t.session();
    switch (s.state()) {
      case SALES_POINTS -> salesPoints(t, false, s.integer("page", 1));
      case CATEGORIES -> categories(t, s.integer("page", 1));
      case PRODUCTS -> products(t, s.integer("page", 1));
      case SEARCH -> t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.search.prompt")));
      case SIZES -> { List<Map<String, Object>> sizes = castList(catalogue.product(s.str("parent")).get("variants")); sizeScreen(t, sizes); }
      case ADDONS -> { Map<String, Object> p = catalogue.product(s.str("parent")); addonScreen(t, castList(p.get("addons")), p); }
      case QUANTITY -> quantityScreen(t);
      case QUANTITY_TEXT -> askQuantityText(t);
      default -> { /* not a shopping state */ }
    }
  }

  public void staleScreen(Turn t) {
    Session s = t.session();
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.stale")));
    showCurrent(t);
  }

  // ----- helpers -----

  /** The sales point being shopped: the one the conversation remembers, else the cart's. */
  private String operation(Session s) {
    String op = s.str("operation");
    if (op == null) {
      op = (String) cart.cart(s.waId()).get("operation_id");
      s.put("operation", op);
    }
    return op;
  }

  private static void clearAdding(Session s) {
    s.put("product", null);
    s.put("parent", null);
    s.put("addons", null);
  }

  private String operationName(Session s) {
    String op = operation(s);
    return op == null ? "" : (String) catalogue.operation(op).get("name");
  }

  String price(Session s, Map<String, Object> p) {
    Object amount = p.get("price_xaf");
    if (amount == null) return "";
    String label = NotificationService.xaf(Rows.asLong(amount));
    return "PARENT".equals(p.get("kind")) ? texts.t(s.language(), "wa.price.from", label) : label;
  }

  private String clip(Object description) {
    return description == null ? "" : WhatsAppReplies.clip(description.toString(), 300);
  }

  private void addMore(List<Row> rows, Session s, int page, int pages) {
    if (page < pages) rows.add(new Row("pg:" + (page + 1), texts.t(s.language(), "wa.button.more"), null));
  }

  static Integer parseQuantity(String text) {
    try {
      int n = Integer.parseInt(text.trim().toLowerCase(Locale.ROOT).replace("x", ""));
      return n >= 1 && n <= WhatsAppCartService.MAX_QUANTITY ? n : null;
    } catch (NumberFormatException e) {
      return null;
    }
  }

  @SuppressWarnings("unchecked")
  static List<Map<String, Object>> castList(Object value) {
    return value instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();
  }
}
