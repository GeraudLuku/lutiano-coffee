package com.lutiano.api.service.whatsapp;

import java.util.Map;
import java.util.Optional;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.repository.customer.CustomerAccountRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppCartRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppLinkRepository;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.customer.CustomerAuthCodes;
import com.lutiano.api.service.customer.CustomerAuthService;
import com.lutiano.api.service.otp.OtpService;
import com.lutiano.api.utils.Phones;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Who a WhatsApp number belongs to. A message from WhatsApp does not prove that: the number is linked to an account only after a
 * one-time code sent to it has been typed back, the same code the app uses. A new number gets an account with the first name given,
 * after the customer accepts the terms. Orders, pickup codes and cancellation need a valid link (see {@link #linkedCustomer}).
 */
@Service
public class WhatsAppLinkService {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppLinkService.class);
  public static final String PRIVACY_VERSION = "1";
  private final WhatsAppLinkRepository links;
  private final WhatsAppCartRepository carts;
  private final CustomerAccountRepository customers;
  private final CustomerAuthService auth;
  private final CustomerAuthCodes codes;
  private final OtpService otp;
  private final int linkTtlDays;

  public WhatsAppLinkService(WhatsAppLinkRepository links, WhatsAppCartRepository carts, CustomerAccountRepository customers,
                             CustomerAuthService auth, CustomerAuthCodes codes, OtpService otp, AppProperties.WhatsApp config) {
    this.links = links; this.carts = carts; this.customers = customers; this.auth = auth; this.codes = codes; this.otp = otp;
    this.linkTtlDays = config.linkTtlDays();
  }

  /** The customer this number is linked to, when the link is still valid. An invalid link is revoked, so the customer must verify again. */
  @Transactional
  public Optional<Actor> linkedCustomer(String waId) {
    Optional<Map<String, Object>> link = links.find(waId);
    if (link.isEmpty()) return Optional.empty();
    if (!truthy(link.get().get("valid"))) {
      links.revoke(waId);
      log.info("A WhatsApp link was revoked: it is expired, or its account changed.");
      return Optional.empty();
    }
    return Optional.of(CustomerAuthService.actor((String) link.get().get("customer_id"), (String) link.get().get("phone"),
        (String) link.get().get("full_name")));
  }

  /** The number in the form the customer records use, or null when it is not a Cameroonian mobile number. */
  public String phoneOf(String waId) { return Phones.normalize(waId); }

  /** The existing customer with this phone, if there is one. */
  public Optional<Map<String, Object>> customerWithPhone(String phone) { return customers.byPhone(phone); }

  /** Sends the one-time code to the number (WhatsApp, or SMS if WhatsApp fails). Throws the same errors the app gets. */
  public void sendCode(String phone, String name, String language) {
    codes.send(OtpService.WHATSAPP_LINK, phone, null, name, phone, language);
  }

  /**
   * Checks the typed code and links the number. Creates the account for a new number (the terms were accepted before the code was
   * sent). A number that was linked to another account loses its cart. Throws when the code is wrong or the account is suspended.
   * Not transactional on purpose: the caller's transaction is rolled back as a whole when this throws, so the error reply is
   * sent in a fresh pass (see WhatsAppProcessor).
   */
  public Actor complete(String waId, String phone, String name, String language, String code) {
    otp.verify(OtpService.WHATSAPP_LINK, phone, code);
    String customerId = auth.accountForVerifiedPhone(phone, name, language);
    Optional<Map<String, Object>> previous = links.find(waId);
    if (previous.isPresent() && !customerId.equals(previous.get().get("customer_id"))) carts.deleteFor(waId);
    links.upsert(waId, customerId, phone, CustomerAuthService.TERMS_VERSION, PRIVACY_VERSION, linkTtlDays);
    log.info("A WhatsApp number was linked to a customer account.");
    return CustomerAuthService.actor(customerId, phone, name);
  }

  private static boolean truthy(Object v) { return v instanceof Number n ? n.intValue() != 0 : Boolean.TRUE.equals(v); }
}
