package com.lutiano.api.service.whatsapp;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * One conversation as the bot works on it: its state, the navigation details of that state (category, page, pending product,
 * ...) and the language. Only the state and the navigation are saved; the cart is saved separately.
 */
public final class Session {
  private final String waId;
  private String language;
  private ConversationState state;
  private final Map<String, Object> nav;

  public Session(String waId, String language, ConversationState state, Map<String, Object> nav) {
    this.waId = waId; this.language = language; this.state = state; this.nav = nav == null ? new LinkedHashMap<>() : nav;
  }

  public String waId() { return waId; }
  public String language() { return language; }
  public void language(String lang) { this.language = "en".equals(lang) ? "en" : "fr"; }
  public ConversationState state() { return state; }
  public void go(ConversationState next) { this.state = next; }
  public Map<String, Object> nav() { return nav; }

  public String str(String key) {
    Object v = nav.get(key);
    return v == null ? null : v.toString();
  }

  public int integer(String key, int fallback) {
    Object v = nav.get(key);
    return v instanceof Number n ? n.intValue() : fallback;
  }

  public List<String> list(String key) {
    List<String> out = new ArrayList<>();
    if (nav.get(key) instanceof List<?> items) for (Object o : items) out.add(o.toString());
    return out;
  }

  public void put(String key, Object value) {
    if (value == null) nav.remove(key); else nav.put(key, value);
  }

  /** Clears the navigation details that belong to the current screen, keeping the language. */
  public void resetNav() { nav.clear(); }
}
