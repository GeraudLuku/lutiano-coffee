package com.lutiano.api.i18n;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.lutiano.api.config.I18nConfig;
import java.util.Locale;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.servlet.LocaleResolver;

/** Which language a request is answered in, from its Accept-Language header. */
class LocaleResolutionTest {
  private final LocaleResolver resolver = new I18nConfig().localeResolver();

  private Locale resolve(String acceptLanguage) {
    MockHttpServletRequest request = new MockHttpServletRequest();
    if (acceptLanguage != null) request.addHeader("Accept-Language", acceptLanguage);
    return resolver.resolveLocale(request);
  }

  @Test void frenchVariantsAreFrench() {
    assertEquals("fr", resolve("fr").getLanguage());
    assertEquals("fr", resolve("fr-CM").getLanguage());
    assertEquals("fr", resolve("fr-FR,fr;q=0.9").getLanguage());
  }

  @Test void theFirstSupportedLanguageWins() {
    assertEquals("en", resolve("en-US,fr;q=0.8").getLanguage());
    assertEquals("fr", resolve("de, fr;q=0.5").getLanguage());
  }

  @Test void unsupportedOrMissingIsEnglish() {
    assertEquals("en", resolve(null).getLanguage());
    assertEquals("en", resolve("").getLanguage());
    assertEquals("en", resolve("de-DE").getLanguage());
    assertEquals("en", resolve("zh-CN, ja;q=0.8").getLanguage());
    assertEquals("en", resolve("*").getLanguage());
  }
}
