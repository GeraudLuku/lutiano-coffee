package com.lutiano.api.service.whatsapp;

import java.util.Locale;
import com.lutiano.api.exception.ApiException;
import org.springframework.context.MessageSource;
import org.springframework.stereotype.Component;

/** The bot's words, from the message bundles (wa.* keys in messages.properties and messages_fr.properties). */
@Component
public class WhatsAppTexts {
  private final MessageSource messages;

  public WhatsAppTexts(MessageSource messages) { this.messages = messages; }

  public String t(String language, String key, Object... args) {
    return messages.getMessage(key, args, locale(language));
  }

  /** An error from the services, in the customer's language; the English reason when the key has no translation. */
  public String error(String language, ApiException e) {
    return e.key() == null ? e.getReason() : messages.getMessage(e.key(), e.args(), e.getReason(), locale(language));
  }

  private static Locale locale(String language) {
    return "en".equals(language) ? Locale.ENGLISH : Locale.FRENCH;
  }
}
