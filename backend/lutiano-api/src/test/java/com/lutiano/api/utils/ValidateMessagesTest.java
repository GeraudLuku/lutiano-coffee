package com.lutiano.api.utils;

import static org.junit.jupiter.api.Assertions.*;

import com.lutiano.api.exception.ApiException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.context.support.ResourceBundleMessageSource;

/** Validation messages render in the requested language; the English text stays what callers store and log. */
class ValidateMessagesTest {
  private static final ResourceBundleMessageSource MESSAGES = new ResourceBundleMessageSource();
  static {
    MESSAGES.setBasename("i18n/messages");
    MESSAGES.setDefaultEncoding("UTF-8");
    MESSAGES.setFallbackToSystemLocale(false);
  }

  /** The same rendering as ApiErrors: field labels resolved first, then the message in the locale. */
  private static String render(ApiException e, Locale locale) {
    Object[] args = Arrays.stream(e.args())
        .map(a -> a instanceof MessageSourceResolvable r ? MESSAGES.getMessage(r, locale) : a)
        .toArray();
    return MESSAGES.getMessage(e.key(), args, e.getReason(), locale);
  }

  private static ApiException thrown(Runnable check) {
    return assertThrows(ApiException.class, check::run);
  }

  @Test void requiredFieldIsTranslatedAndKeepsItsEnglishReason() {
    ApiException e = thrown(() -> Validate.text(null, "Subject", 150));
    assertEquals("Subject is required.", e.getReason());
    assertEquals("Sujet est obligatoire.", render(e, Locale.FRENCH));
    assertEquals("Subject is required.", render(e, Locale.ENGLISH));
  }

  @Test void fieldWithoutATranslationKeepsItsEnglishName() {
    ApiException e = thrown(() -> Validate.text(null, "Vehicle", 150));
    assertEquals("Vehicle est obligatoire.", render(e, Locale.FRENCH));
  }

  @Test void lengthLimitIsTranslated() {
    ApiException e = thrown(() -> Validate.text("abcd", "Description", 3));
    assertEquals("Description must be 3 characters or fewer.", e.getReason());
    assertEquals("Description doit comporter au maximum 3 caractères.", render(e, Locale.FRENCH));
  }

  @Test void oneOfKeepsTheListAndTheFrenchApostrophe() {
    ApiException e = thrown(() -> Validate.language("xx", "en"));
    assertTrue(e.getReason().startsWith("Language must be one of "));
    assertTrue(render(e, Locale.FRENCH).startsWith("Langue doit être l'une de ces valeurs : "));
  }

  @Test void passwordLengthsAreTranslated() {
    ApiException e = thrown(() -> Validate.password("short"));
    assertEquals("Password must be at least 10 characters.", e.getReason());
    assertEquals("Le mot de passe doit comporter au moins 10 caractères.", render(e, Locale.FRENCH));
  }

  @Test void rangeIsTranslatedWithItsBounds() {
    ApiException e = thrown(() -> Validate.range(2000, "Quantity", 1, 1000));
    assertEquals("Quantity must be between 1 and 1000.", e.getReason());
    assertEquals("Quantity doit être compris entre 1 et 1000.", render(e, Locale.FRENCH));
  }

  @Test void statusSentenceKeepsTheEnglishStatusWord() {
    ApiException e = assertThrows(ApiException.class,
        () -> Validate.status(Map.of("status", "PAID"), "refund", "approved", "REQUESTED"));
    assertEquals("This refund is paid and cannot be approved.", e.getReason());
  }
}
