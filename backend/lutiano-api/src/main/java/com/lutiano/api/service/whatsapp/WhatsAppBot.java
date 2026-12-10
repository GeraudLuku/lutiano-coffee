package com.lutiano.api.service.whatsapp;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.BiConsumer;
import java.util.function.Consumer;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Row;
import com.lutiano.api.service.whatsapp.flows.AddToCartFlow;
import com.lutiano.api.service.whatsapp.flows.CartFlow;
import com.lutiano.api.service.whatsapp.flows.CheckoutFlow;
import com.lutiano.api.service.whatsapp.flows.OrdersFlow;
import com.lutiano.api.service.whatsapp.flows.ShopFlow;
import com.lutiano.api.utils.Phones;
import org.springframework.stereotype.Component;

/**
 * Routes one customer message (a typed text or a tapped button or list row) to the flow that owns it. A button id carries its
 * prefix (op:, cat:, p:, cl:, ord:, ...); an id that does not fit the current state is stale and re-shows the current screen.
 * Orders and checkout need a verified link, so they start the linking flow first and then continue where the customer was.
 */
@Component
public class WhatsAppBot {
  private static final Set<String> GREETINGS = Set.of("hi", "hello", "hey", "bonjour", "bonsoir", "salut", "start", "menu");
  private static final Set<String> CANCEL = Set.of("cancel", "annuler", "stop");
  private static final Set<String> HELP = Set.of("help", "aide");
  private static final Set<String> BACK = Set.of("back", "retour");
  private static final Set<String> CART_WORDS = Set.of("cart", "panier");
  private static final Set<String> ORDER_WORDS = Set.of("orders", "commandes", "track", "suivi");

  private final ShopFlow shop;
  private final AddToCartFlow add;
  private final CartFlow cart;
  private final CheckoutFlow checkout;
  private final OrdersFlow orders;
  private final WhatsAppLinkService link;
  private final WhatsAppTexts texts;
  private final AppProperties.Legal legal;

  public WhatsAppBot(ShopFlow shop, AddToCartFlow add, CartFlow cart, CheckoutFlow checkout, OrdersFlow orders, WhatsAppLinkService link,
                     WhatsAppTexts texts, AppProperties.Legal legal) {
    this.shop = shop; this.add = add; this.cart = cart; this.checkout = checkout; this.orders = orders; this.link = link; this.texts = texts; this.legal = legal;
  }

  /** Handles one incoming message. Errors that the customer should see are thrown and shown by the processor. */
  public void handle(Turn t, Incoming in) {
    switch (in.kind()) {
      case BUTTON, LIST -> route(t, in.id());
      case TEXT -> text(t, in.text() == null ? "" : in.text().trim());
      default -> unsupported(t);
    }
  }

  // ----- typed text -----

  private void text(Turn t, String text) {
    Session s = t.session();
    String word = text.toLowerCase(Locale.ROOT);
    if (CANCEL.contains(word)) { menu(t); return; }
    if (GREETINGS.contains(word)) { welcome(t); return; }
    if (HELP.contains(word)) { help(t); return; }
    if (BACK.contains(word)) { back(t); return; }
    if (CART_WORDS.contains(word)) { cart.summary(t); return; }
    if (ORDER_WORDS.contains(word)) { route(t, "orders"); return; }
    switch (s.state()) {
      case SEARCH -> shop.search(t, text);
      case QUANTITY_TEXT -> add.quantityTyped(t, text);
      case CART_QUANTITY_TEXT -> cart.quantityTyped(t, text);
      case LINK_NAME -> linkName(t, text);
      case LINK_CODE -> linkCode(t, text);
      default -> unsupported(t);
    }
  }

  private void unsupported(Turn t) {
    Session s = t.session();
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.unsupported")));
    showCurrent(t);
  }

  /** Back goes one screen up, to the list the current screen was opened from. */
  private void back(Turn t) {
    switch (t.session().state()) {
      case CATEGORIES -> shop.salesPoints(t, false, 1);
      case PRODUCTS -> shop.categories(t, 1);
      case SIZES, ADDONS, QUANTITY, QUANTITY_TEXT -> shop.products(t, t.session().integer("page", 1));
      case CART_LINE, CART_QUANTITY, CART_QUANTITY_TEXT, SALES_POINT_CHANGE, CHECKOUT -> cart.summary(t);
      case ORDER_DETAIL, ORDER_CANCEL -> route(t, "orders");
      default -> menu(t);
    }
  }

  /** Re-shows the screen of the current state (used after an unexpected message). */
  public void showCurrent(Turn t) {
    Session s = t.session();
    switch (s.state()) {
      case SALES_POINTS, CATEGORIES, PRODUCTS, SEARCH -> shop.showCurrent(t);
      case SIZES, ADDONS, QUANTITY, QUANTITY_TEXT -> add.showCurrent(t);
      case CART, CART_LINE, CART_QUANTITY, CART_QUANTITY_TEXT, SALES_POINT_CHANGE -> cart.showCurrent(t);
      case CHECKOUT -> checkout.checkout(t);
      case ORDERS, ORDER_DETAIL, ORDER_CANCEL -> route(t, "orders");
      case LINK_NAME -> askName(t);
      case LINK_TERMS -> linkTerms(t);
      case LINK_CODE -> askCode(t);
      default -> menu(t);
    }
  }

  // ----- buttons and list rows -----

  private void route(Turn t, String id) {
    switch (id) {
      case "menu" -> { menu(t); return; }
      case "help" -> { help(t); return; }
      case "lang" -> { toggleLanguage(t); return; }
      case "browse" -> { shop.salesPoints(t, false, 1); return; }
      case "search" -> { askSearch(t); return; }
      case "cats" -> { shop.categories(t, 1); return; }
      case "cart" -> { cart.summary(t); return; }
      case "csp" -> { cart.salesPointList(t); return; }
      case "cl:list" -> { cart.lineList(t); return; }
      case "cl:up" -> { cart.askQuantity(t); return; }
      case "cl:rm" -> { cart.remove(t); return; }
      case "cq:more" -> { cart.askQuantityText(t); return; }
      case "checkout" -> { linked(t, "checkout", a -> checkout.checkout(t)); return; }
      case "orders" -> { linked(t, "orders", a -> orders.list(t, a, 1)); return; }
      case "lk:accept" -> { linkAccept(t); return; }
      case "ad:done" -> { add.addonsDone(t, false); return; }
      case "ad:none" -> { add.addonsDone(t, true); return; }
      case "q:more" -> { add.askQuantityText(t); return; }
      default -> { }
    }
    int colon = id.indexOf(':');
    if (colon < 0) { staleScreen(t); return; }
    String prefix = id.substring(0, colon), rest = id.substring(colon + 1);
    switch (prefix) {
      case "op" -> cart.browseSalesPoint(t, rest);
      case "cs" -> cart.previewSalesPoint(t, rest);
      case "pg" -> page(t, parseInt(rest, 1));
      case "cat" -> shop.openCategory(t, rest);
      case "p" -> shop.details(t, rest);
      case "a" -> add.startAdd(t, rest);
      case "sz" -> add.chooseSize(t, rest);
      case "ad" -> add.toggleAddon(t, rest);
      case "q" -> add.quantity(t, parseInt(rest, -1));
      case "use" -> add.useQuantity(t, parseInt(rest, -1));
      case "cl" -> cart.line(t, rest);
      case "cq" -> cart.setQuantity(t, parseInt(rest, -1));
      case "csok" -> keyed(t, rest, (op, key) -> cart.applyMove(t, op, key, false));
      case "csmove" -> keyed(t, rest, (op, key) -> cart.applyMove(t, op, key, true));
      case "ckacc" -> checkout.acceptPrices(t, rest);
      case "ckpl" -> linked(t, "checkout", a -> checkout.place(t, a, rest));
      case "ord" -> linked(t, "orders", a -> orders.detail(t, a, rest));
      case "oc" -> linked(t, "orders", a -> orders.askCancel(t, a, rest));
      case "ocy" -> linked(t, "orders", a -> orders.cancel(t, a, rest));
      default -> staleScreen(t);
    }
  }

  /** The "More" button: the next page of whatever list the state is showing. */
  private void page(Turn t, int page) {
    switch (t.session().state()) {
      case SALES_POINTS -> shop.salesPoints(t, false, page);
      case SALES_POINT_CHANGE -> shop.salesPoints(t, true, page);
      case CATEGORIES -> shop.categories(t, page);
      case PRODUCTS -> shop.products(t, page);
      case ORDERS -> linked(t, "orders", a -> orders.list(t, a, page));
      default -> staleScreen(t);
    }
  }

  // ----- screens -----

  private void welcome(Turn t) {
    t.send(WhatsAppReplies.text(texts.t(t.session().language(), "wa.welcome")));
    menu(t);
  }

  private void menu(Turn t) {
    Session s = t.session();
    s.go(ConversationState.MENU);
    s.resetNav();
    t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.menu.title"), texts.t(s.language(), "wa.button.choose"), List.of(
        new Row("browse", texts.t(s.language(), "wa.menu.browse"), texts.t(s.language(), "wa.menu.browse_hint")),
        new Row("search", texts.t(s.language(), "wa.menu.search"), texts.t(s.language(), "wa.menu.search_hint")),
        new Row("cart", texts.t(s.language(), "wa.menu.cart"), texts.t(s.language(), "wa.menu.cart_hint")),
        new Row("orders", texts.t(s.language(), "wa.menu.orders"), texts.t(s.language(), "wa.menu.orders_hint")),
        new Row("lang", texts.t(s.language(), "wa.menu.language"), texts.t(s.language(), "wa.menu.language_hint")),
        new Row("help", texts.t(s.language(), "wa.menu.help"), texts.t(s.language(), "wa.menu.help_hint")))));
  }

  private void help(Turn t) {
    Session s = t.session();
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.help"), List.of(
        new Button("menu", texts.t(s.language(), "wa.button.menu")))));
  }

  private void askSearch(Turn t) {
    Session s = t.session();
    s.go(ConversationState.SEARCH);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.search.prompt")));
  }

  private void toggleLanguage(Turn t) {
    Session s = t.session();
    s.language("en".equals(s.language()) ? "fr" : "en");
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.language.changed")));
    menu(t);
  }

  private void staleScreen(Turn t) {
    t.send(WhatsAppReplies.text(texts.t(t.session().language(), "wa.stale")));
    showCurrent(t);
  }

  // ----- linking (OTP) -----

  /**
   * Runs the action only with a verified link. Otherwise the linking flow starts, and the action is the one it continues with.
   */
  private void linked(Turn t, String then, Consumer<Actor> action) {
    Optional<Actor> actor = link.linkedCustomer(t.session().waId());
    if (actor.isPresent()) { action.accept(actor.get()); return; }
    startLink(t, then);
  }

  private void startLink(Turn t, String then) {
    Session s = t.session();
    String phone = link.phoneOf(s.waId());
    if (phone == null) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.link.not_mobile"), List.of(new Button("menu", texts.t(s.language(), "wa.button.menu")))));
      s.go(ConversationState.MENU);
      return;
    }
    s.put("then", then);
    s.put("phone", phone);
    Optional<Map<String, Object>> existing = link.customerWithPhone(phone);
    if (existing.isPresent()) {
      s.put("name", existing.get().get("full_name"));
      sendCode(t);
    } else {
      askName(t);
    }
  }

  private void askName(Turn t) {
    Session s = t.session();
    s.go(ConversationState.LINK_NAME);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.link.name")));
  }

  private void linkName(Turn t, String name) {
    Session s = t.session();
    if (name.isBlank() || name.length() > 60) { askName(t); return; }
    s.put("name", name);
    linkTerms(t);
  }

  private void linkTerms(Turn t) {
    Session s = t.session();
    s.go(ConversationState.LINK_TERMS);
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.link.terms", legal.termsUrl(), legal.privacyUrl()), List.of(
        new Button("lk:accept", texts.t(s.language(), "wa.button.accept_terms")),
        new Button("menu", texts.t(s.language(), "wa.button.cancel")))));
  }

  private void linkAccept(Turn t) {
    Session s = t.session();
    if (!ConversationState.LINK_TERMS.equals(s.state()) || s.str("name") == null) { staleScreen(t); return; }
    sendCode(t);
  }

  /** Sends the one-time code to the number and asks for it. Throws the usual errors (for example, too many codes this hour). */
  private void sendCode(Turn t) {
    Session s = t.session();
    link.sendCode(s.str("phone"), s.str("name"), s.language());
    s.go(ConversationState.LINK_CODE);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.link.code_sent", Phones.mask(s.str("phone")))));
  }

  private void askCode(Turn t) {
    Session s = t.session();
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.link.code_ask")));
  }

  /** Checks the typed code. A wrong code throws and the processor shows the error with the same question again. */
  private void linkCode(Turn t, String typed) {
    Session s = t.session();
    String code = typed.replaceAll("\\s", "");
    if (!code.matches("\\d{4,8}")) { askCode(t); return; }
    link.complete(s.waId(), s.str("phone"), s.str("name"), s.language(), code);
    String then = s.str("then") == null ? "menu" : s.str("then");
    s.put("then", null);
    s.put("phone", null);
    s.put("name", null);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.link.done")));
    route(t, then);
  }

  // ----- helpers -----

  private static int parseInt(String text, int fallback) {
    try {
      return Integer.parseInt(text);
    } catch (NumberFormatException e) {
      return fallback;
    }
  }

  /** Splits "op:key" (the operation id, then the checkout key the cart had when the question was shown). */
  private void keyed(Turn t, String rest, BiConsumer<String, String> action) {
    int colon = rest.lastIndexOf(':');
    if (colon < 0) { staleScreen(t); return; }
    action.accept(rest.substring(0, colon), rest.substring(colon + 1));
  }
}
