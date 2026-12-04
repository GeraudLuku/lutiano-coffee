package com.lutiano.api.service.whatsapp.flows;

import java.util.ArrayList;
import java.util.List;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.catalogue.PublicCatalogueService;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.service.order.OrderService;
import com.lutiano.api.service.whatsapp.ConversationState;
import com.lutiano.api.service.whatsapp.Session;
import com.lutiano.api.service.whatsapp.Turn;
import com.lutiano.api.service.whatsapp.WhatsAppCartService;
import com.lutiano.api.service.whatsapp.WhatsAppCartService.CartView;
import com.lutiano.api.service.whatsapp.WhatsAppCartService.LineView;
import com.lutiano.api.service.whatsapp.WhatsAppReplies;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Row;
import com.lutiano.api.service.whatsapp.WhatsAppTexts;
import org.springframework.stereotype.Component;

/**
 * The cart: its summary, changing or removing lines, moving to another sales point (every line is checked there first), and
 * checkout. Checkout re-prices everything, and the order is placed only by the tap carrying the cart's current checkout key.
 */
@Component
public class CartFlow {
  private final WhatsAppCartService cart;
  private final PublicCatalogueService catalogue;
  private final WhatsAppTexts texts;
  private final ShopFlow shop;
  private final OrdersFlow orders;

  public CartFlow(WhatsAppCartService cart, PublicCatalogueService catalogue, WhatsAppTexts texts, ShopFlow shop, OrdersFlow orders) {
    this.cart = cart; this.catalogue = catalogue; this.texts = texts; this.shop = shop; this.orders = orders;
  }

  /** The cart in short: each line with its subtotal and anything that stops it being ordered, then the total and the sales point. */
  public void summary(Turn t) {
    Session s = t.session();
    CartView view = cart.view(s.waId());
    s.go(ConversationState.CART);
    if (view.isEmpty()) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.cart.empty"), List.of(
          new Button("browse", texts.t(s.language(), "wa.button.browse")), new Button("search", texts.t(s.language(), "wa.button.search")))));
      return;
    }
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.cart.summary", view.lines().size(), lines(s, view),
        NotificationService.xaf(view.total()), placeName(view.operationId())), List.of(
        new Button("cl:list", texts.t(s.language(), "wa.button.update_item")),
        new Button("csp", texts.t(s.language(), "wa.button.change_sales_point")),
        new Button("checkout", texts.t(s.language(), "wa.button.checkout")))));
  }

  // ----- lines -----

  /** The lines the customer can pick to change or remove. */
  public void lineList(Turn t) {
    Session s = t.session();
    CartView view = cart.view(s.waId());
    if (view.isEmpty()) { summary(t); return; }
    s.go(ConversationState.CART_LINE);
    s.put("line", null);
    List<Row> rows = new ArrayList<>();
    for (LineView l : view.lines()) {
      if (rows.size() >= 10) break;
      rows.add(new Row("cl:" + l.lineId(), l.name(), l.quantity() + " × " + NotificationService.xaf(l.unitNow())));
    }
    t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.cart.pick_line"), texts.t(s.language(), "wa.button.choose"), rows));
  }

  public void line(Turn t, String lineId) {
    Session s = t.session();
    LineView line = findLine(s, lineId);
    if (line == null) { staleScreen(t); return; }
    s.go(ConversationState.CART_LINE);
    s.put("line", lineId);
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.cart.line", line.name(), line.quantity(), NotificationService.xaf(line.subtotal())),
        List.of(new Button("cl:up", texts.t(s.language(), "wa.button.change_quantity")),
            new Button("cl:rm", texts.t(s.language(), "wa.button.remove")),
            new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
  }

  public void askQuantity(Turn t) {
    Session s = t.session();
    if (!ConversationState.CART_LINE.equals(s.state()) || s.str("line") == null) { staleScreen(t); return; }
    s.go(ConversationState.CART_QUANTITY);
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.cart.quantity_ask"), List.of(
        new Button("cq:1", texts.t(s.language(), "wa.button.qty", 1)),
        new Button("cq:2", texts.t(s.language(), "wa.button.qty", 2)),
        new Button("cq:more", texts.t(s.language(), "wa.button.more_options")))));
  }

  public void askQuantityText(Turn t) {
    Session s = t.session();
    if (!ConversationState.CART_QUANTITY.equals(s.state()) || s.str("line") == null) { staleScreen(t); return; }
    s.go(ConversationState.CART_QUANTITY_TEXT);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.type", WhatsAppCartService.MAX_QUANTITY)));
  }

  /** Sets the line's quantity. Above the stock the sales point has, the bot offers the most it can give and never lowers it silently. */
  public void setQuantity(Turn t, int quantity) {
    Session s = t.session();
    boolean choosing = ConversationState.CART_QUANTITY.equals(s.state()) || ConversationState.CART_QUANTITY_TEXT.equals(s.state());
    if (!choosing || s.str("line") == null) { staleScreen(t); return; }
    if (quantity < 1 || quantity > WhatsAppCartService.MAX_QUANTITY) {
      t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.invalid", WhatsAppCartService.MAX_QUANTITY)));
      return;
    }
    WhatsAppCartService.Change change = cart.setQuantity(s.waId(), s.str("line"), quantity);
    if (change.done()) { summary(t); return; }
    s.go(ConversationState.CART_QUANTITY);
    if (change.available() <= 0) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.stock.out_cart"), List.of(
          new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
      return;
    }
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.stock.short_cart", change.available()), List.of(
        new Button("cq:" + change.available(), texts.t(s.language(), "wa.button.use_n", change.available())),
        new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
  }

  public void quantityTyped(Turn t, String text) {
    Integer n = ShopFlow.parseQuantity(text);
    if (n == null) {
      t.send(WhatsAppReplies.text(texts.t(t.session().language(), "wa.quantity.invalid", WhatsAppCartService.MAX_QUANTITY)));
      return;
    }
    setQuantity(t, n);
  }

  public void remove(Turn t) {
    Session s = t.session();
    if (!ConversationState.CART_LINE.equals(s.state()) || s.str("line") == null) { staleScreen(t); return; }
    cart.remove(s.waId(), s.str("line"));
    s.put("line", null);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.cart.removed")));
    summary(t);
  }

  // ----- sales points -----

  /** The sales point list used to move the cart (its ids start with cs:). */
  public void salesPointList(Turn t) {
    shop.salesPoints(t, true, 1);
  }

  /**
   * A sales point picked while browsing. With an empty cart it simply becomes the cart's place; with a filled cart the cart is
   * compared first, so nothing moves without the customer's tap.
   */
  public void browseSalesPoint(Turn t, String operationId) {
    if (cart.view(t.session().waId()).isEmpty()) {
      shop.chooseSalesPoint(t, operationId);
    } else {
      previewSalesPoint(t, operationId);
    }
  }

  /** Shows what moving the cart to a sales point would mean: nothing blocked, or the lines that would have to go. */
  public void previewSalesPoint(Turn t, String operationId) {
    Session s = t.session();
    CartView view = cart.view(s.waId());
    if (view.isEmpty()) { summary(t); return; }
    if (operationId.equals(view.operationId())) { summary(t); return; }
    if (cart.locationProblem(operationId) != null) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.cart.move.closed", placeName(operationId)),
          List.of(new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
      return;
    }
    List<LineView> blocked = cart.blockersAt(s.waId(), operationId);
    String key = view.checkoutKey();
    s.go(ConversationState.SALES_POINT_CHANGE);
    if (blocked.isEmpty()) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.cart.move.ok", placeName(operationId)), List.of(
          new Button("csok:" + operationId + ":" + key, texts.t(s.language(), "wa.button.move_cart")),
          new Button("cart", texts.t(s.language(), "wa.button.keep_current")))));
    } else {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.cart.move.blocked", placeName(operationId), names(s, blocked)), List.of(
          new Button("csmove:" + operationId + ":" + key, texts.t(s.language(), "wa.button.move_and_remove")),
          new Button("cart", texts.t(s.language(), "wa.button.keep_current")))));
    }
  }

  /** The customer confirmed the move. {@code removeBlocked} drops the lines that do not fit there (only offered when they were shown). */
  public void applyMove(Turn t, String operationId, String key, boolean removeBlocked) {
    Session s = t.session();
    CartView view = cart.view(s.waId());
    if (!key.equals(view.checkoutKey()) || !ConversationState.SALES_POINT_CHANGE.equals(s.state())) {
      staleScreen(t);
      return;
    }
    if (!cart.moveTo(s.waId(), operationId, removeBlocked)) {
      previewSalesPoint(t, operationId);
      return;
    }
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.cart.moved", placeName(operationId))));
    summary(t);
  }

  // ----- checkout -----

  /** The checkout review: every line priced now, anything that stops the order, and the one button that places it. */
  public void checkout(Turn t) {
    Session s = t.session();
    CartView view = cart.view(s.waId());
    if (view.isEmpty()) { summary(t); return; }
    String problem = cart.locationProblem(view.operationId());
    if (problem != null) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.checkout.location", placeName(view.operationId()),
          texts.t(s.language(), "wa.location." + problem)), List.of(new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
      s.go(ConversationState.CART);
      return;
    }
    s.go(ConversationState.CHECKOUT);
    String body = texts.t(s.language(), "wa.checkout.review", lines(s, view), NotificationService.xaf(view.total()), placeName(view.operationId()));
    if (view.hasIssues()) {
      t.send(WhatsAppReplies.buttons(body + "\n\n" + texts.t(s.language(), "wa.checkout.fix"), List.of(
          new Button("cart", texts.t(s.language(), "wa.button.update_cart")))));
    } else if (view.priceChanged()) {
      t.send(WhatsAppReplies.buttons(body + "\n\n" + texts.t(s.language(), "wa.checkout.prices_changed", priceChanges(s, view)), List.of(
          new Button("ckacc:" + view.checkoutKey(), texts.t(s.language(), "wa.button.accept_prices")),
          new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
    } else {
      t.send(WhatsAppReplies.buttons(body, List.of(
          new Button("ckpl:" + view.checkoutKey(), texts.t(s.language(), "wa.button.place_order")),
          new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
    }
  }

  /** The customer accepted the prices shown at the review. */
  public void acceptPrices(Turn t, String key) {
    Session s = t.session();
    if (!key.equals(cart.view(s.waId()).checkoutKey())) { staleScreen(t); return; }
    cart.acceptNewPrices(s.waId());
    checkout(t);
  }

  /**
   * Places the order. A tap with the key of the order just placed shows that order again (a double tap or a retry) instead of
   * ordering twice. A tap for a cart that changed since the review shows the review again.
   */
  public void place(Turn t, Actor customer, String key) {
    Session s = t.session();
    CartView view = cart.view(s.waId());
    if (view.isEmpty() && key.equals(view.lastCheckoutKey()) && view.lastOrderId() != null) {
      orders.confirmation(t, customer, view.lastOrderId());
      return;
    }
    if (!key.equals(view.checkoutKey()) || !ConversationState.CHECKOUT.equals(s.state())) { staleScreen(t); return; }
    if (view.isEmpty() || view.hasIssues() || view.priceChanged() || cart.locationProblem(view.operationId()) != null) {
      checkout(t);
      return;
    }
    OrderService.OrderResult placed = cart.placeOrder(customer, view);
    s.resetNav();
    s.go(ConversationState.MENU);
    orders.placedConfirmation(t, placed.order());
  }

  // ----- screens -----

  /** Re-shows the screen of the current cart state, after a stale or failed step. */
  public void showCurrent(Turn t) {
    Session s = t.session();
    switch (s.state()) {
      case CART_LINE -> { if (s.str("line") != null) line(t, s.str("line")); else lineList(t); }
      case CART_QUANTITY, CART_QUANTITY_TEXT -> askQuantity(t);
      case SALES_POINT_CHANGE -> salesPointList(t);
      case CHECKOUT -> checkout(t);
      default -> summary(t);
    }
  }

  public void staleScreen(Turn t) {
    Session s = t.session();
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.stale")));
    summary(t);
  }

  // ----- helpers -----

  private LineView findLine(Session s, String lineId) {
    for (LineView l : cart.view(s.waId()).lines()) if (l.lineId().equals(lineId)) return l;
    return null;
  }

  /** One block of text per cart line, with the reason a line cannot be ordered as it is. */
  private String lines(Session s, CartView view) {
    List<String> out = new ArrayList<>();
    for (LineView l : view.lines()) {
      String text = l.name() + " × " + l.quantity() + "  " + NotificationService.xaf(l.subtotal());
      if (l.issue() != null) text += "\n   " + issueText(s, l);
      out.add(text);
    }
    return String.join("\n", out);
  }

  private String issueText(Session s, LineView l) {
    return switch (l.issue()) {
      case WhatsAppCartService.ISSUE_SHORT -> texts.t(s.language(), "wa.issue.short", l.available());
      case WhatsAppCartService.ISSUE_ADDONS -> texts.t(s.language(), "wa.issue.addons");
      default -> texts.t(s.language(), "wa.issue.unavailable");
    };
  }

  private String names(Session s, List<LineView> lines) {
    List<String> out = new ArrayList<>();
    for (LineView l : lines) out.add("• " + l.name() + " × " + l.quantity() + " (" + issueText(s, l) + ")");
    return String.join("\n", out);
  }

  private String priceChanges(Session s, CartView view) {
    List<String> out = new ArrayList<>();
    for (LineView l : view.lines()) {
      if (l.issue() == null && l.unitNow() != l.seenUnit()) {
        out.add("• " + l.name() + ": " + NotificationService.xaf(l.seenUnit()) + " → " + NotificationService.xaf(l.unitNow()));
      }
    }
    return String.join("\n", out);
  }

  /** The name of a sales point, or an empty text when it is no longer in the catalogue (the cart still shows its lines). */
  private String placeName(String operationId) {
    if (operationId == null) return "";
    try {
      return (String) catalogue.operation(operationId).get("name");
    } catch (ApiException gone) {
      return "";
    }
  }
}
