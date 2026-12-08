package com.lutiano.api.service.order;

import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.service.audit.AuditService;
import com.lutiano.api.service.catalogue.PublicCatalogueService;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.repository.common.References;
import com.lutiano.api.utils.Rows;
import com.lutiano.api.utils.Validate;
import com.lutiano.api.repository.operation.OperationRepository;
import com.lutiano.api.service.notification.NotificationCatalog;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.service.operation.QrCodeService;
import com.lutiano.api.service.payment.PaymentService;
import com.lutiano.api.service.sales.SaleService;
import com.lutiano.api.security.Actor;
import com.lutiano.api.security.CurrentUser;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.security.SecureRandom;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.lutiano.api.repository.order.OrderRepository;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.models.request.order.PlaceOrderRequest;
import com.lutiano.api.models.request.sales.SaleRequest;
import com.lutiano.api.utils.Enums;
import com.lutiano.api.definitions.enums.OrderGroup;
import com.lutiano.api.definitions.enums.OrderStatus;
import com.lutiano.api.entity.PricedAddon;

/**
 * A customer's order to a sales point. The customer places it (cash at the counter), a seller there accepts, prepares and hands it over,
 * and collecting it records a normal cash sale (stock, commission and loyalty points follow the existing sale flow). Everyone involved is
 * told by notification at each step. Pricing lives in {@link OrderLines}; the time limits in {@link OrderExpiry}.
 */
@Service
public class OrderService {
  private static final Set<String> GROUPS = Enums.names(OrderGroup.class);
  private static final Set<String> STATUSES = Enums.names(OrderStatus.class);
  private static final SecureRandom RANDOM = new SecureRandom();

  public record OrderResult(Map<String, Object> order, boolean created) {}

  private final OrderRepository orders;
  private final OperationRepository operations;
  private final OrderLines orderLines;
  private final SaleService sales;
  private final NotificationService notifications;
  private final CurrentUser current;
  private final AuditService audit;
  private final References references;
  private final int acceptMinutes;
  private final PickupCodeAttempts pickupAttempts;

  public OrderService(OrderRepository orders, OperationRepository operations, OrderLines orderLines, SaleService sales,
                      NotificationService notifications, CurrentUser current, AuditService audit, References references,
                      AppProperties.Orders config, PickupCodeAttempts pickupAttempts) {
    this.orders = orders; this.operations = operations; this.orderLines = orderLines; this.sales = sales;
    this.notifications = notifications; this.current = current; this.audit = audit; this.references = references; this.acceptMinutes = config.acceptTimeoutMinutes();
    this.pickupAttempts = pickupAttempts;
  }

  // ----- the customer -----

  /** Places an order; a retry with the same key returns the order that was placed. Prices are today's, add-ons checked, stock checked. */
  @Transactional
  public OrderResult place(Actor me, String key, PlaceOrderRequest in) {
    if (key == null || key.isBlank() || key.length() > 120) throw new ApiException(HttpStatus.BAD_REQUEST, "Idempotency-Key must be 1-120 characters.", "msg.idempotency_key_must_be_1_120_characters");
    var previous = orders.byKey(key);
    if (previous.isPresent()) {
      if (!me.id().equals(previous.get().get("customer_id"))) throw new ApiException(HttpStatus.CONFLICT, "This idempotency key has already been used.", "msg.this_idempotency_key_has_already_been_used");
      return new OrderResult(detail(previous.get(), true), false);
    }
    String operationId = Validate.id(in.operationId(), "Sales point");
    if (!operations.isActive(operationId)) throw new ApiException(HttpStatus.CONFLICT, "This sales point is not taking orders.", "msg.this_sales_point_is_not_taking_orders");
    if (!operations.accepts(operationId, PaymentService.CASH)) throw new ApiException(HttpStatus.CONFLICT, "This sales point does not take cash payments.", "msg.this_sales_point_does_not_take_cash");
    if (!PublicCatalogueService.openNow(operations.hours(operationId))) throw new ApiException(HttpStatus.CONFLICT, "This sales point is closed right now.", "msg.this_sales_point_is_closed_right_now");
    String note = Validate.optional(in.note(), "Note", 200);

    OrderLines.Quote quote = orderLines.price(operationId, in.lines());
    String id = UUID.randomUUID().toString(), reference = references.dated("ORD", "order_reference_seq");
    orders.insert(id, reference, me.id(), operationId, quote.total(), note, key, String.format("%04d", RANDOM.nextInt(10_000)));
    int lineNo = 0;
    for (OrderLines.Line p : quote.lines()) {
      orders.insertLine(id, ++lineNo, p.productId(), p.name(), p.unit(), p.addonUnit(), p.quantity());
      for (PricedAddon a : p.addons()) orders.insertLineAddon(id, lineNo, a.id(), a.name(), a.priceXaf());
    }
    audit.log(me, "ORDER_PLACED", "customer_order", id, reference + " " + quote.total() + " XAF");
    notifications.notifySellersAt(NotificationCatalog.ORDER_PLACED, operationId,
        Map.of("reference", reference, "customer", me.fullName(), "total", NotificationService.xaf(quote.total())), "customer_order", id);
    return new OrderResult(detail(orders.find(id).orElseThrow(), true), true);
  }

  /** The customer's orders, each with a short list of what it holds (items_preview) so the list needs no detail calls. */
  public PageResponse<Map<String, Object>> mine(Actor me, String group, PageRequest req) {
    PageResponse<Map<String, Object>> page = orders.ofCustomer(me.id(), group(group), req);
    Map<String, OrderRepository.Preview> previews = orders.previews(page.items().stream().map(o -> (String) o.get("id")).toList());
    return page.map(o -> {
      Map<String, Object> out = clean(o, true);
      OrderRepository.Preview p = previews.get((String) o.get("id"));
      out.put("items_preview", p == null ? List.of() : p.items());
      out.put("image_url", p == null ? null : p.imageUrl());
      return out;
    });
  }

  public Map<String, Object> mine(Actor me, String id) { return detail(own(me, id), true); }

  /** The customer withdraws an order nobody has accepted yet. */
  @Transactional
  public Map<String, Object> cancel(Actor me, String id) {
    Map<String, Object> o = own(me, id);
    if (!orders.transition(id, List.of("PLACED"), "CANCELLED", "closed_at", null, "Cancelled by the customer"))
      throw new ApiException(HttpStatus.CONFLICT, "This order was already accepted or closed, so it can no longer be cancelled here. Ask the sales point.", "msg.this_order_was_already_accepted_or_closed");
    audit.log(me, "ORDER_CANCELLED", "customer_order", id, (String) o.get("reference"));
    return mine(me, id);
  }

  /** The lines of an earlier order at today's prices, each saying whether it can still be ordered, to fill the cart again. */
  public List<Map<String, Object>> reorder(Actor me, String id) {
    Map<String, Object> o = own(me, id);
    return orderLines.reorder(orders.lines((String) o.get("id")));
  }

  /** The sale behind a collected order, for its receipt. */
  public Map<String, Object> receipt(Actor me, String id) {
    Map<String, Object> o = own(me, id);
    if (o.get("sale_id") == null) throw new ApiException(HttpStatus.CONFLICT, "The receipt is available once the order is collected.", "msg.the_receipt_is_available_once_the_order");
    return sales.receiptData((String) o.get("sale_id"));
  }

  // ----- the sales point -----

  /** Orders at the seller's sales points: those still to handle first. */
  public PageResponse<Map<String, Object>> forSeller(Actor seller, String group, String status, String operationId, PageRequest req) {
    List<String> mine = operations.findActiveAssignedTo(seller.id()).stream().map(o -> (String) o.get("id")).toList();
    if (mine.isEmpty()) return PageResponse.of(List.of(), req, 0);
    if (operationId != null && !operationId.isBlank() && !mine.contains(operationId)) throw new ApiException(HttpStatus.FORBIDDEN, "This sales point is not assigned to you.", "msg.this_sales_point_is_not_assigned_to");
    return orders.atOperations(mine, group(group), status(status), blankToNull(operationId), req).map(o -> clean(o, false));
  }

  public Map<String, Object> forSeller(Actor seller, String id) { return detail(atMyOperation(seller, id), false); }

  @Transactional
  public Map<String, Object> accept(Actor seller, String id) {
    Map<String, Object> o = atMyOperation(seller, id);
    if (!orders.transition(id, List.of("PLACED"), "ACCEPTED", "accepted_at", seller.id(), null)) throw new ApiException(HttpStatus.CONFLICT, "This order was already handled.", "msg.this_order_was_already_handled");
    tell(NotificationCatalog.ORDER_ACCEPTED, o, Map.of());
    audit.log(seller, "ORDER_ACCEPTED", "customer_order", id, (String) o.get("reference"));
    return forSeller(seller, id);
  }

  @Transactional
  public Map<String, Object> reject(Actor seller, String id, String reason) {
    Map<String, Object> o = atMyOperation(seller, id);
    String why = Validate.text(reason, "Reason", 200);
    if (!orders.transition(id, List.of("PLACED", "ACCEPTED"), "REJECTED", "closed_at", seller.id(), why)) throw new ApiException(HttpStatus.CONFLICT, "This order was already handled.", "msg.this_order_was_already_handled");
    tell(NotificationCatalog.ORDER_REJECTED, o, Map.of("reason", why));
    audit.log(seller, "ORDER_REJECTED", "customer_order", id, (String) o.get("reference"));
    return forSeller(seller, id);
  }

  @Transactional
  public Map<String, Object> ready(Actor seller, String id) {
    Map<String, Object> o = atMyOperation(seller, id);
    if (!orders.transition(id, List.of("ACCEPTED"), "READY", "ready_at", seller.id(), null)) throw new ApiException(HttpStatus.CONFLICT, "Accept the order first, or it was already handled.", "msg.accept_the_order_first_or_it_was");
    tell(NotificationCatalog.ORDER_READY, o, Map.of());
    return forSeller(seller, id);
  }

  /**
   * The seller hands the order over. An order with a pickup code needs that code; after {@link PickupCodeAttempts#LOCK_AFTER} wrong codes
   * only an override with a reason works, and the reason is kept on the order and audited. The cash sale is recorded (stock, shift,
   * commission and points follow) and the customer is thanked. If the sale cannot be made (no open shift, not enough stock) nothing
   * changes and the seller is told why.
   */
  @Transactional
  public Map<String, Object> collect(Actor seller, String id, Long cashReceivedXaf, String pickupCode, String overrideReason) {
    Map<String, Object> o = atMyOperation(seller, id);
    String expected = (String) o.get("pickup_code");
    String override = blankToNull(overrideReason == null ? null : overrideReason.trim());
    boolean overridden = false;
    if (expected != null) {
      switch (pickupAttempts.guess(id, blankToNull(pickupCode == null ? null : pickupCode.trim()))) {
        case LOCKED -> {
          if (override == null) throw new ApiException(HttpStatus.CONFLICT, "Too many wrong pickup codes. Give a reason to hand the order over without the code.", "msg.too_many_wrong_pickup_codes");
          overridden = true;
        }
        case WRONG -> throw new ApiException(HttpStatus.CONFLICT, "The pickup code does not match this order. Ask the customer for the code shown in their app.", "msg.the_pickup_code_does_not_match_this_order");
        case MATCH -> { }
      }
    }
    if (!orders.transition(id, List.of("ACCEPTED", "READY"), "COLLECTED", "closed_at", seller.id(), null)) throw new ApiException(HttpStatus.CONFLICT, "Accept the order before handing it over, or it was already handled.", "msg.accept_the_order_before_handing_it_over");
    OrderLines.SaleLines sale = orderLines.forSale(orders.lines(id));
    var input = new SaleRequest((String) o.get("operation_id"), sale.lines(), cashReceivedXaf, PaymentService.CASH, QrCodeService.CUSTOMER_PREFIX + orders.loyaltyToken((String) o.get("customer_id")));
    SaleService.SaleResult result = sales.completeAgreed(seller, "order:" + id, input, sale.agreed());
    String saleId = (String) result.sale().get("id");
    orders.setSale(id, saleId, Rows.asLong(result.sale().get("total_xaf")));
    if (overridden) {
      orders.setPickupOverride(id, override);
      audit.log(seller, "ORDER_PICKUP_OVERRIDE", "customer_order", id, (String) o.get("reference") + ": " + override);
    }
    long points = orders.pointsOfSale(saleId);
    if (points > 0) tell(NotificationCatalog.ORDER_COLLECTED_POINTS, o, Map.of("points", String.valueOf(points)));
    else tell(NotificationCatalog.ORDER_COLLECTED, o, Map.of());
    return forSeller(seller, id);
  }

  // ----- administrators -----

  public PageResponse<Map<String, Object>> all(String group, String status, String operationId, PageRequest req) {
    return orders.atOperations(List.of(), group(group), status(status), blankToNull(operationId), req).map(o -> clean(o, false));
  }

  public Map<String, Object> get(String id) { return detail(orders.find(Validate.id(id, "Order")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found.", "msg.order_not_found")), false, true); }

  @Transactional
  public Map<String, Object> adminCancel(Actor admin, String id, String reason) {
    Map<String, Object> o = orders.find(Validate.id(id, "Order")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found.", "msg.order_not_found"));
    String why = Validate.text(reason, "Reason", 200);
    if (!orders.transition(id, List.of("PLACED", "ACCEPTED", "READY"), "CANCELLED", "closed_at", admin.id(), why)) throw new ApiException(HttpStatus.CONFLICT, "Only an order still in progress can be cancelled.", "msg.only_an_order_still_in_progress_can");
    tell(NotificationCatalog.ORDER_CANCELLED, o, Map.of());
    audit.log(admin, "ORDER_CANCELLED", "customer_order", id, o.get("reference") + ": " + why);
    return get(id);
  }

  // ----- helpers -----

  private void tell(String event, Map<String, Object> order, Map<String, String> extra) {
    Map<String, String> params = new LinkedHashMap<>(extra);
    params.put("reference", (String) order.get("reference"));
    notifications.send(event, (String) order.get("customer_id"), params, "customer_order", (String) order.get("id"));
  }

  private Map<String, Object> own(Actor me, String id) {
    Map<String, Object> o = orders.find(Validate.id(id, "Order")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found.", "msg.order_not_found"));
    if (!me.id().equals(o.get("customer_id"))) throw new ApiException(HttpStatus.NOT_FOUND, "Order not found.", "msg.order_not_found");
    return o;
  }

  private Map<String, Object> atMyOperation(Actor seller, String id) {
    Map<String, Object> o = orders.find(Validate.id(id, "Order")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Order not found.", "msg.order_not_found"));
    if (!current.isAssigned(seller, (String) o.get("operation_id"))) throw new ApiException(HttpStatus.FORBIDDEN, "This order is at a sales point that is not assigned to you.", "msg.this_order_is_at_a_sales_point");
    return o;
  }

  private Map<String, Object> detail(Map<String, Object> o, boolean customerView) { return detail(o, customerView, false); }

  private Map<String, Object> detail(Map<String, Object> o, boolean customerView, boolean admin) {
    Map<String, Object> out = clean(new LinkedHashMap<>(o), customerView);
    if (admin) {
      out.put("customer_phone", o.get("customer_phone")); out.put("handled_by", o.get("handled_by")); out.put("pickup_code", o.get("pickup_code"));
      out.put("pickup_attempts", o.get("pickup_attempts")); out.put("pickup_override_reason", o.get("pickup_override_reason"));
    }
    out.put("lines", orders.lines((String) o.get("id")));
    List<Map<String, Object>> timeline = new ArrayList<>();
    timeline.add(step("PLACED", o.get("placed_at")));
    if (o.get("accepted_at") != null) timeline.add(step("ACCEPTED", o.get("accepted_at")));
    if (o.get("ready_at") != null) timeline.add(step("READY", o.get("ready_at")));
    if (o.get("closed_at") != null) timeline.add(step((String) o.get("status"), o.get("closed_at")));
    out.put("timeline", timeline);
    // while it waits to be accepted, the customer sees by when it must be (the same time the order expires)
    if ("PLACED".equals(o.get("status")) && o.get("placed_at") instanceof java.sql.Timestamp placed)
      out.put("accept_by", new java.sql.Timestamp(placed.getTime() + acceptMinutes * 60_000L));
    return out;
  }

  private static Map<String, Object> step(String status, Object at) { Map<String, Object> m = new LinkedHashMap<>(); m.put("status", status); m.put("at", at); return m; }

  /** What each side may see: the customer never sees staff ids; a seller never sees the customer's phone. */
  private static Map<String, Object> clean(Map<String, Object> o, boolean customerView) {
    Map<String, Object> out = new LinkedHashMap<>(o);
    out.remove("idempotency_key");
    out.remove("handled_by");
    out.remove("customer_phone");
    // the seller asks the customer for the code, so only the customer (and admin, added in detail) see it; the lock counter is staff-only
    if (!customerView) out.remove("pickup_code");
    out.remove("pickup_attempts");
    out.remove("pickup_override_reason");
    if (customerView) out.remove("customer_name");
    return out;
  }

  private static String group(String g) { return g == null || g.isBlank() ? null : Validate.oneOf(g, "Status group", GROUPS); }
  private static String status(String s) { return s == null || s.isBlank() ? null : Validate.oneOf(s, "Status", STATUSES); }
  private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s; }
}
