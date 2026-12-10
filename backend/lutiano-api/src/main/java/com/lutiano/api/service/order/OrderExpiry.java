package com.lutiano.api.service.order;

import com.lutiano.api.config.AppProperties;
import com.lutiano.api.repository.order.OrderRepository;
import com.lutiano.api.service.notification.NotificationCatalog;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.utils.Periods;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Time limits on orders: one nobody accepted in time expires, and one left open from an earlier day is closed. */
@Component
public class OrderExpiry {
  private static final Logger log = LoggerFactory.getLogger(OrderExpiry.class);
  private final OrderRepository orders;
  private final NotificationService notifications;
  private final int acceptMinutes;

  public OrderExpiry(OrderRepository orders, NotificationService notifications, AppProperties.Orders config) {
    this.orders = orders; this.notifications = notifications; this.acceptMinutes = config.acceptTimeoutMinutes();
  }

  /** Every minute: orders nobody accepted in time expire, and orders left accepted or ready from an earlier day are closed. */
  @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
  public void expire() {
    try {
      for (Map<String, Object> o : orders.unhandledSince(acceptMinutes)) expireOne(o);
      for (Map<String, Object> o : orders.staleBefore(Periods.startOf(Periods.today()))) expireOne(o);
    } catch (RuntimeException e) { log.error("Could not expire old orders: {}", e.toString()); }
  }

  private void expireOne(Map<String, Object> o) {
    if (orders.transition((String) o.get("id"), List.of("PLACED", "ACCEPTED", "READY"), "EXPIRED", "closed_at", null, null)) {
      Map<String, Object> full = orders.find((String) o.get("id")).orElse(o);
      notifications.send(NotificationCatalog.ORDER_EXPIRED, (String) full.get("customer_id"),
          Collections.singletonMap("reference", (String) full.get("reference")), "customer_order", (String) full.get("id"));
    }
  }
}
