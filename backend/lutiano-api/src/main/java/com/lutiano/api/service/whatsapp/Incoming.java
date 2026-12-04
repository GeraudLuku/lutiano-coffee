package com.lutiano.api.service.whatsapp;

/**
 * One message the customer sent, as parsed from the inbox: typed text, a reply-button or list choice (its stable {@code id}
 * decides what happens, never its label), or something the bot does not handle.
 */
public record Incoming(Kind kind, String id, String title, String text) {
  public enum Kind { TEXT, BUTTON, LIST, OTHER }
}
