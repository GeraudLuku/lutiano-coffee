package com.lutiano.api.service.whatsapp;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Builds the WhatsApp Cloud API message bodies the bot sends, and keeps every one inside Meta's limits: reply buttons (3 buttons,
 * titles of 20 characters, body of 1024), list messages (10 rows in all, row titles of 24, descriptions of 72, body of 4096) and
 * text (4096). Longer text is cut with an ellipsis here, so no flow can send a message Meta would refuse.
 */
public final class WhatsAppReplies {
  static final int MAX_BUTTONS = 3, MAX_BUTTON_TITLE = 20, MAX_BUTTON_BODY = 1024;
  static final int MAX_LIST_ROWS = 10, MAX_ROW_TITLE = 24, MAX_ROW_DESCRIPTION = 72, MAX_LIST_BODY = 4096, MAX_LIST_BUTTON = 20;
  static final int MAX_TEXT = 4096;

  /** A reply button: {@code id} is what the bot reads back (stable, never the label). */
  public record Button(String id, String title) {}

  /** A list row. */
  public record Row(String id, String title, String description) {}

  private WhatsAppReplies() {}

  public static Map<String, Object> text(String body) {
    return Map.of("type", "text", "text", Map.of("body", clip(body, MAX_TEXT), "preview_url", false));
  }

  /** Text followed by reply buttons (at most three). */
  public static Map<String, Object> buttons(String body, List<Button> choices) {
    return buttonsWithImage(null, body, choices);
  }

  /**
   * Reply buttons with an optional picture above the text. {@code image} is the Cloud API image object, either {"id": mediaId}
   * or {"link": url}; null sends no picture.
   */
  public static Map<String, Object> buttonsWithImage(Map<String, Object> image, String body, List<Button> choices) {
    List<Map<String, Object>> buttons = new ArrayList<>();
    for (Button b : choices.subList(0, Math.min(choices.size(), MAX_BUTTONS))) {
      buttons.add(Map.of("type", "reply", "reply", Map.of("id", clip(b.id(), 256), "title", clip(b.title(), MAX_BUTTON_TITLE))));
    }
    Map<String, Object> interactive = new LinkedHashMap<>();
    interactive.put("type", "button");
    if (image != null) interactive.put("header", Map.of("type", "image", "image", image));
    interactive.put("body", Map.of("text", clip(nonBlank(body), MAX_BUTTON_BODY)));
    interactive.put("action", Map.of("buttons", buttons));
    return Map.of("type", "interactive", "interactive", interactive);
  }

  /** A list message: at most ten rows in all, the caller pages the rest. */
  public static Map<String, Object> list(String body, String buttonLabel, List<Row> rows) {
    List<Map<String, Object>> items = new ArrayList<>();
    for (Row r : rows.subList(0, Math.min(rows.size(), MAX_LIST_ROWS))) {
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("id", clip(r.id(), 200));
      row.put("title", clip(r.title(), MAX_ROW_TITLE));
      if (r.description() != null && !r.description().isBlank()) row.put("description", clip(r.description(), MAX_ROW_DESCRIPTION));
      items.add(row);
    }
    Map<String, Object> interactive = Map.of(
        "type", "list",
        "body", Map.of("text", clip(nonBlank(body), MAX_LIST_BODY)),
        "action", Map.of("button", clip(buttonLabel, MAX_LIST_BUTTON), "sections", List.of(Map.of("rows", items))));
    return Map.of("type", "interactive", "interactive", interactive);
  }

  /** Cuts a string to {@code max} characters, ending with an ellipsis when it was longer. */
  public static String clip(String s, int max) {
    if (s == null) return "";
    if (s.length() <= max) return s;
    return s.substring(0, Math.max(0, max - 1)) + "…";
  }

  private static String nonBlank(String s) { return s == null || s.isBlank() ? " " : s; }
}
