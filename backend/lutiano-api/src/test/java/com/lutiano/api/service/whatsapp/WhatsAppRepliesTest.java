package com.lutiano.api.service.whatsapp;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.Map;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Row;
import org.junit.jupiter.api.Test;

/** The limits of the WhatsApp Cloud API message types, enforced where the messages are built. */
class WhatsAppRepliesTest {

  @Test void aButtonMessageHasAtMostThreeButtonsAndItsTitlesAreClipped() {
    List<Button> many = List.of(new Button("a", "One"), new Button("b", "Two"), new Button("c", "Three"), new Button("d", "Four"));
    Map<String, Object> message = WhatsAppReplies.buttons("Choose", many);

    List<?> buttons = (List<?>) ((Map<?, ?>) ((Map<?, ?>) message.get("interactive")).get("action")).get("buttons");
    assertEquals(3, buttons.size());

    Map<String, Object> long_ = WhatsAppReplies.buttons("Choose", List.of(new Button("x", "A title that is far too long for a button")));
    List<?> clipped = (List<?>) ((Map<?, ?>) ((Map<?, ?>) long_.get("interactive")).get("action")).get("buttons");
    String title = (String) ((Map<?, ?>) ((Map<?, ?>) clipped.get(0)).get("reply")).get("title");
    assertTrue(title.length() <= 20, title);
    assertTrue(title.endsWith("…"));
  }

  @Test void aListMessageHasAtMostTenRowsInAllAndItsRowsAreClipped() {
    List<Row> rows = new java.util.ArrayList<>();
    for (int i = 0; i < 12; i++) rows.add(new Row("r" + i, "Row " + i, "d".repeat(200)));
    Map<String, Object> message = WhatsAppReplies.list("Pick one", "Choose", rows);

    Map<?, ?> action = (Map<?, ?>) ((Map<?, ?>) message.get("interactive")).get("action");
    List<?> items = (List<?>) ((Map<?, ?>) ((List<?>) action.get("sections")).get(0)).get("rows");
    assertEquals(10, items.size());
    Map<?, ?> first = (Map<?, ?>) items.get(0);
    assertTrue(((String) first.get("title")).length() <= 24);
    assertTrue(((String) first.get("description")).length() <= 72);
  }

  @Test void aTextMessageIsClippedToTheBodyLimit() {
    String body = WhatsAppReplies.text("x".repeat(5000)).get("text") instanceof Map<?, ?> t ? (String) t.get("body") : "";
    assertTrue(body.length() <= 4096);
  }

  @Test void clipLeavesShortTextAloneAndEndsLongTextWithAnEllipsis() {
    assertEquals("short", WhatsAppReplies.clip("short", 10));
    assertEquals("abcd…", WhatsAppReplies.clip("abcdefgh", 5));
    assertEquals("", WhatsAppReplies.clip(null, 5));
  }
}
