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

/**
 * Browsing: sales point, categories, products (paged, or by search) and product details. Adding to the cart is
 * {@link AddToCartFlow}.
 */
@Component
public class ShopFlow {
  static final int OPERATIONS_PAGE = 9, CATEGORIES_PAGE = 9, PRODUCTS_PAGE = 5;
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
    PageResponse<Map<String, Object>> locations = catalogue.operations(null, null, null, null, null, "name", null, new PageRequest(page, OPERATIONS_PAGE));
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

  /** The screen for the current state of the browsing flow, re-shown after a stale or failed step. */
  public void showCurrent(Turn t) {
    Session s = t.session();
    switch (s.state()) {
      case SALES_POINTS -> salesPoints(t, false, s.integer("page", 1));
      case CATEGORIES -> categories(t, s.integer("page", 1));
      case PRODUCTS -> products(t, s.integer("page", 1));
      case SEARCH -> t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.search.prompt")));
      default -> { /* not a browsing state */ }
    }
  }

  // ----- helpers (shared with the add-to-cart and cart flows) -----

  /** The sales point being shopped: always the cart's, so a move of the cart is seen at once. */
  String operation(Session s) {
    return (String) cart.cart(s.waId()).get("operation_id");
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
}
