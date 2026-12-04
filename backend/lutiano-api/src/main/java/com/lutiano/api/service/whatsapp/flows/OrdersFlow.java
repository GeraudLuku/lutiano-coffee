package com.lutiano.api.service.whatsapp.flows;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.repository.operation.OperationRepository;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.service.order.OrderService;
import com.lutiano.api.service.whatsapp.ConversationState;
import com.lutiano.api.service.whatsapp.Session;
import com.lutiano.api.service.whatsapp.Turn;
import com.lutiano.api.service.whatsapp.WhatsAppReplies;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Row;
import com.lutiano.api.service.whatsapp.WhatsAppTexts;
import com.lutiano.api.utils.Rows;
import org.springframework.stereotype.Component;

/**
 * Track My Order: the customer's orders (ongoing first, from the existing order service), one order's details with its pickup code
 * and collection details, and cancellation while the order is still PLACED.
 */
@Component
public class OrdersFlow {
  static final int ORDERS_PAGE = 9;
  private final OrderService orders;
  private final OperationRepository operations;
  private final WhatsAppTexts texts;

  public OrdersFlow(OrderService orders, OperationRepository operations, WhatsAppTexts texts) {
    this.orders = orders; this.operations = operations; this.texts = texts;
  }

  /** The customer's orders, newest ongoing ones first. */
  public void list(Turn t, Actor customer, int page) {
    Session s = t.session();
    s.go(ConversationState.ORDERS);
    PageResponse<Map<String, Object>> res = orders.mine(customer, null, new PageRequest(page, ORDERS_PAGE));
    if (res.items().isEmpty()) {
      t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.orders.empty"), List.of(
          new Button("browse", texts.t(s.language(), "wa.button.browse")), new Button("menu", texts.t(s.language(), "wa.button.menu")))));
      return;
    }
    List<Row> rows = new ArrayList<>();
    for (Map<String, Object> o : res.items()) {
      rows.add(new Row("ord:" + o.get("id"), (String) o.get("reference"),
          status(s, (String) o.get("status")) + " · " + NotificationService.xaf(Rows.asLong(o.get("total_xaf")))));
    }
    if (res.page() < res.pages()) rows.add(new Row("pg:" + (res.page() + 1), texts.t(s.language(), "wa.button.more"), null));
    s.put("page", res.page());
    t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.orders.title"), texts.t(s.language(), "wa.button.choose"), rows));
  }

  /** One order: its status, lines, the reason when it was refused or cancelled, the pickup code and collection details when it is ready. */
  public void detail(Turn t, Actor customer, String orderId) {
    Session s = t.session();
    Map<String, Object> o = orders.mine(customer, orderId);
    s.go(ConversationState.ORDER_DETAIL);
    s.put("order", orderId);
    String status = (String) o.get("status");
    List<String> parts = new ArrayList<>();
    parts.add(texts.t(s.language(), "wa.order.head", o.get("reference"), status(s, status),
        NotificationService.xaf(Rows.asLong(o.get("total_xaf"))), o.get("operation_name")));
    parts.add(linesText(o));
    if (("REJECTED".equals(status) || "CANCELLED".equals(status)) && o.get("reason") != null) {
      parts.add(texts.t(s.language(), "wa.order.reason", o.get("reason")));
    }
    if (("ACCEPTED".equals(status) || "READY".equals(status)) && o.get("pickup_code") != null) {
      parts.add(texts.t(s.language(), "wa.order.code", o.get("pickup_code")));
    }
    if ("READY".equals(status)) {
      parts.add(texts.t(s.language(), "wa.order.collect", o.get("operation_name"), address(o)));
    }
    List<Button> buttons = new ArrayList<>();
    if ("PLACED".equals(status)) buttons.add(new Button("oc:" + orderId, texts.t(s.language(), "wa.button.cancel_order")));
    buttons.add(new Button("orders", texts.t(s.language(), "wa.button.my_orders")));
    buttons.add(new Button("menu", texts.t(s.language(), "wa.button.menu")));
    t.send(WhatsAppReplies.buttons(String.join("\n\n", parts), buttons));
  }

  /** Asks for the second tap before cancelling; only a PLACED order can be cancelled. */
  public void askCancel(Turn t, Actor customer, String orderId) {
    Session s = t.session();
    Map<String, Object> o = orders.mine(customer, orderId);
    if (!"PLACED".equals(o.get("status")) || !orderId.equals(s.str("order"))) {
      detail(t, customer, orderId);
      return;
    }
    s.go(ConversationState.ORDER_CANCEL);
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.order.cancel_ask", o.get("reference"),
        NotificationService.xaf(Rows.asLong(o.get("total_xaf")))), List.of(
        new Button("ocy:" + orderId, texts.t(s.language(), "wa.button.confirm_cancel")),
        new Button("ord:" + orderId, texts.t(s.language(), "wa.button.keep_order")))));
  }

  /** The cancellation the customer confirmed. A second tap finds the order no longer PLACED and shows its state instead. */
  public void cancel(Turn t, Actor customer, String orderId) {
    Session s = t.session();
    if (!ConversationState.ORDER_CANCEL.equals(s.state()) || !orderId.equals(s.str("order"))) {
      staleList(t, customer);
      return;
    }
    orders.cancel(customer, orderId);
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.order.cancelled")));
    detail(t, customer, orderId);
  }

  /** The screen after an order was placed from the cart. */
  public void confirmation(Turn t, Actor customer, String orderId) {
    placedConfirmation(t, orders.mine(customer, orderId));
  }

  public void placedConfirmation(Turn t, Map<String, Object> order) {
    Session s = t.session();
    t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.order.placed", order.get("reference"),
        NotificationService.xaf(Rows.asLong(order.get("total_xaf")))), List.of(
        new Button("ord:" + order.get("id"), texts.t(s.language(), "wa.button.order_details")),
        new Button("menu", texts.t(s.language(), "wa.button.menu")))));
  }

  /** Re-shows the orders after a stale step. */
  public void staleList(Turn t, Actor customer) {
    Session s = t.session();
    t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.stale")));
    list(t, customer, 1);
  }

  // ----- helpers -----

  private String status(Session s, String status) {
    return texts.t(s.language(), "wa.status." + status);
  }

  private String address(Map<String, Object> o) {
    if (o.get("operation_id") == null) return "";
    return operations.findById((String) o.get("operation_id")).map(op -> String.valueOf(op.get("address"))).orElse("");
  }

  private String linesText(Map<String, Object> o) {
    List<String> out = new ArrayList<>();
    if (o.get("lines") instanceof List<?> lines) {
      for (Object line : lines) {
        Map<?, ?> l = (Map<?, ?>) line;
        long unit = Rows.asLong(l.get("unit_price_xaf")) + Rows.asLong(l.get("addons_unit_xaf"));
        int quantity = Rows.asInt(l.get("quantity"));
        out.add(quantity + " × " + l.get("product_name") + addonNames(l) + "  " + NotificationService.xaf(unit * quantity));
      }
    }
    return String.join("\n", out);
  }

  private static String addonNames(Map<?, ?> line) {
    if (!(line.get("addons") instanceof List<?> addons) || addons.isEmpty()) return "";
    List<String> names = new ArrayList<>();
    for (Object a : addons) names.add(String.valueOf(((Map<?, ?>) a).get("addon_name")));
    return " (" + String.join(", ", names) + ")";
  }
}
