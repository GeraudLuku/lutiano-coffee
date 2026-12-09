package com.lutiano.api.i18n;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.io.InputStreamReader;
import java.util.Properties;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/** The English and French catalogues must describe the same messages, with the same placeholders, and quote them correctly. */
class MessageCatalogTest {
  private static final Pattern PLACEHOLDER = Pattern.compile("\\{(\\d+)}");

  static Properties load(String name) throws IOException {
    Properties p = new Properties();
    try (var in = MessageCatalogTest.class.getClassLoader().getResourceAsStream("i18n/" + name);
         var reader = new InputStreamReader(in, UTF_8)) {
      p.load(reader);
    }
    return p;
  }

  static Set<String> placeholders(String text) {
    Set<String> out = new TreeSet<>();
    Matcher m = PLACEHOLDER.matcher(text);
    while (m.find()) out.add(m.group(1));
    return out;
  }

  @Test void everyEnglishMessageHasAFrenchTranslation() throws IOException {
    Set<String> missing = new TreeSet<>(load("messages.properties").stringPropertyNames());
    missing.removeAll(load("messages_fr.properties").stringPropertyNames());
    assertTrue(missing.isEmpty(), "missing in messages_fr.properties: " + missing);
  }

  @Test void frenchHasNoExtraKeys() throws IOException {
    Set<String> extra = new TreeSet<>(load("messages_fr.properties").stringPropertyNames());
    extra.removeAll(load("messages.properties").stringPropertyNames());
    assertTrue(extra.isEmpty(), "in messages_fr.properties but not in messages.properties: " + extra);
  }

  @Test void placeholdersMatchInEveryLanguage() throws IOException {
    Properties en = load("messages.properties"), fr = load("messages_fr.properties");
    for (String key : en.stringPropertyNames()) {
      assertEquals(placeholders(en.getProperty(key)), placeholders(fr.getProperty(key)), "placeholders differ for " + key);
    }
  }

  /** With arguments, MessageFormat treats a single apostrophe as the start of quoted text, so French must double them. */
  @Test void apostrophesInFormattedFrenchMessagesAreDoubled() throws IOException {
    Properties fr = load("messages_fr.properties");
    for (String key : fr.stringPropertyNames()) {
      String text = fr.getProperty(key);
      if (placeholders(text).isEmpty()) continue;
      assertFalse(text.replace("''", "").contains("'"), "single apostrophe in formatted message " + key + ": " + text);
    }
  }
}
