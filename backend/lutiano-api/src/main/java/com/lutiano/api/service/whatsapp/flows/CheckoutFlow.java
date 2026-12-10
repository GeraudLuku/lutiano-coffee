package com.lutiano.api.service.whatsapp.flows;

import java.util.ArrayList;
import java.util.List;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.service.whatsapp.ConversationState;
import com.lutiano.api.service.whatsapp.Session;
import com.lutiano.api.service.whatsapp.Turn;
import com.lutiano.api.service.whatsapp.WhatsAppCartService;
import com.lutiano.api.service.whatsapp.WhatsAppCartService.CartView;
import com.lutiano.api.service.whatsapp.WhatsAppCartService.LineView;
import com.lutiano.api.service.whatsapp.WhatsAppReplies;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.service.whatsapp.WhatsAppTexts;
import com.lutiano.api.service.order.OrderService;
import org.springframework.stereotype.Component;

/**
 * Checkout: the review (every line priced now, and anything that stops the order), accepting changed prices, and the one
 * tap that places the order. The order is placed only by the tap carrying the cart's current checkout key.
 */
@Component
public class CheckoutFlow {
  private final WhatsAppCartService cart;
  private final WhatsAppTexts texts;
  private final CartFlow carts;
  private final OrdersFlow orders;

  public CheckoutFlow(WhatsAppCartService cart, WhatsAppTexts texts, CartFlow carts, OrdersFlow orders) {
    this.cart = cart; this.texts = texts; this.carts = carts; this.orders = orders;
  }

  /** The checkout review: every line priced now, anything that stops the order, and the one button that places it. */
  public void checkout(Turn t) {
    Session s = t.session();
    CartView view = cart.view(s.waId());
    if (view.isEmpty()) { carts.summary(t); return; }
    String problem = cart.locationProblem(view.operationId());
    if (problem != null) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.checkout.location", carts.placeName(view.operationId()),
          texts.t(s.language(), "wa.location." + problem)), List.of(new Button("cart", texts.t(s.language(), "wa.button.back_to_cart")))));
      s.go(ConversationState.CART);
      return;
    }
    s.go(ConversationState.CHECKOUT);
    String body = texts.t(s.language(), "wa.checkout.review", carts.lines(s, view), NotificationService.xaf(view.total()), carts.placeName(view.operationId()));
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
    if (!key.equals(cart.view(s.waId()).checkoutKey())) { carts.staleScreen(t); return; }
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
    if (!key.equals(view.checkoutKey()) || !ConversationState.CHECKOUT.equals(s.state())) { carts.staleScreen(t); return; }
    if (view.isEmpty() || view.hasIssues() || view.priceChanged() || cart.locationProblem(view.operationId()) != null) {
      checkout(t);
      return;
    }
    OrderService.OrderResult placed = cart.placeOrder(customer, view);
    s.resetNav();
    s.go(ConversationState.MENU);
    orders.placedConfirmation(t, placed.order());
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
}
