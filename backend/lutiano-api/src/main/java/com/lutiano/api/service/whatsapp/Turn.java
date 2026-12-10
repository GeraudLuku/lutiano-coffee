package com.lutiano.api.service.whatsapp;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** One pass of the bot over one customer message: the session it changes and the replies it produces (sent later, by the outbox). */
public final class Turn {
  private final Session session;
  private final List<Map<String, Object>> replies = new ArrayList<>();

  public Turn(Session session) { this.session = session; }

  public Session session() { return session; }

  public void send(Map<String, Object> content) { replies.add(content); }

  public List<Map<String, Object>> replies() { return replies; }
}
