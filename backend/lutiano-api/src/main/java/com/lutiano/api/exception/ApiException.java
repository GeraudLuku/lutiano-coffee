package com.lutiano.api.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * An error whose message can be translated. {@link #getReason()} stays the English text, for callers that store or log it;
 * the response is rendered in the request's language from {@link #key()} and {@link #args()}. Arguments may be
 * {@link org.springframework.context.MessageSourceResolvable}s (field labels), resolved when the response is written.
 */
public class ApiException extends ResponseStatusException {
  private final String key;
  private final Object[] args;

  public ApiException(HttpStatus status, String english, String key, Object... args) {
    super(status, english);
    this.key = key;
    this.args = args == null ? new Object[0] : args;
  }

  public String key() { return key; }

  public Object[] args() { return args; }
}
