package com.lutiano.api.proxy;

import com.lutiano.api.definitions.enums.DeliveryStatus;

/**
 * What every provider client reports back. {@code status} is SENT (the provider accepted it), LOGGED (dev mode, nothing
 * sent) or FAILED. {@code providerMessageId} is the provider's id for an accepted message, when it gives one.
 * {@code detail} explains a failure or a dev-mode log; it never contains a one-time code.
 */
public record SendResult(DeliveryStatus status, String providerMessageId, String detail) {
  private static final int MAX_DETAIL = 400;

  public SendResult(DeliveryStatus status, String detail) { this(status, null, detail); }

  /** Keeps a provider's error text short enough to store and show. */
  static String clip(String s) { return s == null ? "" : s.length() > MAX_DETAIL ? s.substring(0, MAX_DETAIL) : s; }
}
