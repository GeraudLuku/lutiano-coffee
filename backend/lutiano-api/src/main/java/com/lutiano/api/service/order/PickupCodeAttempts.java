package com.lutiano.api.service.order;

import com.lutiano.api.repository.order.OrderRepository;
import com.lutiano.api.utils.Rows;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Checks a pickup code and counts the wrong ones. Each order allows {@link #LOCK_AFTER} wrong codes; after that only a hand-over with a
 * reason (an override) works. The check and the count happen under the order's row lock in their own transaction, so parallel guesses
 * are counted one at a time and the count survives the refused hand-over that reports the wrong code.
 */
@Service
public class PickupCodeAttempts {
  public static final int LOCK_AFTER = 5;

  public enum Guess { MATCH, WRONG, LOCKED }

  private final OrderRepository orders;

  public PickupCodeAttempts(OrderRepository orders) { this.orders = orders; }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public Guess guess(String orderId, String code) {
    var row = orders.pickupForUpdate(orderId);
    if (Rows.asInt(row.get("pickup_attempts")) >= LOCK_AFTER) return Guess.LOCKED;
    if (Objects.equals(row.get("pickup_code"), code)) return Guess.MATCH;
    orders.countWrongPickupCode(orderId);
    return Guess.WRONG;
  }
}
