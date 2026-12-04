package com.lutiano.api.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Locale;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.i18n.LocaleContextHolder;

class ValidateRequestLanguageTest {
  @AfterEach void resetLocale() { LocaleContextHolder.resetLocaleContext(); }

  @Test void aFrenchDeviceGivesFrench() {
    LocaleContextHolder.setLocale(Locale.FRENCH);
    assertEquals("fr", Validate.requestLanguage());
  }

  @Test void anyOtherDeviceGivesEnglish() {
    LocaleContextHolder.setLocale(Locale.GERMAN);
    assertEquals("en", Validate.requestLanguage());
  }

  @Test void aMissingLanguageInTheBodyUsesTheDeviceLanguage() {
    LocaleContextHolder.setLocale(Locale.FRENCH);
    assertEquals("fr", Validate.language(null, Validate.requestLanguage()));
    assertEquals("fr", Validate.language("  ", Validate.requestLanguage()));
  }
}
