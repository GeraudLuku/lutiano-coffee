package com.lutiano.api.utils;

import com.lutiano.api.exception.ApiException;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.context.support.DefaultMessageSourceResolvable;
import org.springframework.http.HttpStatus;

/**
 * Input checks and the standard HTTP errors used by services. Validation failures are {@link ApiException}s with a message
 * key, so they are returned in the caller's language; the English text is the same as before.
 */
public final class Validate {
  private static final Pattern UUID_RE = Pattern.compile("^[0-9a-fA-F-]{36}$");
  private static final Pattern EMAIL_RE = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
  private static final Set<String> LANGUAGES = Set.of("fr", "en");

  private Validate() {}


  public static String text(String value, String field, int max) {
    if (value == null || value.isBlank()) throw required(field);
    String v = value.trim();
    if (v.length() > max) throw tooLong(field, max);
    return v;
  }

  public static String optional(String value, String field, int max) {
    if (value == null || value.isBlank()) return null;
    String v = value.trim();
    if (v.length() > max) throw tooLong(field, max);
    return v;
  }

  public static String oneOf(String value, String field, Set<String> allowed) {
    if (value == null || !allowed.contains(value)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, field + " must be one of " + allowed + ".", "validation.oneOf", label(field), allowed.toString());
    }
    return value;
  }

  /** An app language, "fr" or "en" (any case); blank gives {@code whenBlank}. */
  public static String language(String value, String whenBlank) {
    return value == null || value.isBlank() ? whenBlank : oneOf(value.trim().toLowerCase(), "Language", LANGUAGES);
  }

  /**
   * The language of the device making the request, from its Accept-Language header: "fr" for French, otherwise "en"
   * (the API answers in English when the header is missing or not French).
   */
  public static String requestLanguage() {
    return Locale.FRENCH.getLanguage().equals(LocaleContextHolder.getLocale().getLanguage()) ? "fr" : "en";
  }

  public static String id(String value, String field) {
    if (value == null || !UUID_RE.matcher(value).matches()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, field + " is missing or invalid.", "validation.id", label(field));
    }
    return value;
  }

  public static String email(String value) {
    String v = text(value, "Email", 190).toLowerCase();
    if (!EMAIL_RE.matcher(v).matches()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a valid email address.", "validation.email.invalid");
    }
    return v;
  }

  /** Like {@link #email}, or null when it is left empty. */
  public static String optionalEmail(String value) { return value == null || value.isBlank() ? null : email(value); }

  public static void password(String value) {
    if (value == null || value.length() < 10) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 10 characters.", "validation.password.min", "10");
    }
    if (value.length() > 72) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be 72 characters or fewer.", "validation.password.max", "72");
    }
  }

  public static int positive(Integer value, String field) {
    if (value == null || value < 1) {
      throw new ApiException(HttpStatus.BAD_REQUEST, field + " must be at least 1.", "validation.atLeast", label(field), "1");
    }
    return value;
  }

  /** Amounts in XAF and other counts that must be above zero. */
  public static long positive(Long value, String field) {
    if (value == null || value <= 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, field + " must be greater than zero.", "validation.greaterThanZero", label(field));
    }
    return value;
  }

  public static int range(Integer value, String field, int min, int max) {
    if (value == null || value < min || value > max) throw between(field, min, max);
    return value;
  }

  public static long range(Long value, String field, long min, long max) {
    if (value == null || value < min || value > max) throw between(field, min, max);
    return value;
  }

  /**
   * Workflow guard: a record must be in one of {@code allowed} statuses for the action ({@code verb}), e.g.
   * "This refund is paid and cannot be approved." Returns the row for chaining.
   */
  public static Map<String, Object> status(Map<String, Object> row, String what, String verb, String... allowed) {
    Object status = row.get("status");
    for (String s : allowed) if (s.equals(status)) return row;
    String word = String.valueOf(status).toLowerCase().replace('_', ' ');
    throw new ApiException(HttpStatus.CONFLICT, "This " + what + " is " + word + " and cannot be " + verb + ".",
        "validation.status", what, word, verb);
  }

  /**
   * The record a state change works on, locked for the change: 404 when it does not exist, then the workflow guard. {@code what}
   * is the lower-case noun ("payout", "stock count") that names the record in the messages.
   */
  public static Map<String, Object> locked(Function<String, Optional<Map<String, Object>>> lock, String what, String id, String verb, String... allowed) {
    String label = Character.toUpperCase(what.charAt(0)) + what.substring(1);
    Map<String, Object> row = lock.apply(id(id, label)).orElseThrow(() ->
        new ApiException(HttpStatus.NOT_FOUND, label + " not found.", "msg." + what.replace(' ', '_') + "_not_found"));
    return status(row, what, verb, allowed);
  }

  private static ApiException required(String field) {
    return new ApiException(HttpStatus.BAD_REQUEST, field + " is required.", "validation.text.required", label(field));
  }

  private static ApiException tooLong(String field, int max) {
    return new ApiException(HttpStatus.BAD_REQUEST, field + " must be " + max + " characters or fewer.",
        "validation.text.max", label(field), String.valueOf(max));
  }

  private static ApiException between(String field, long min, long max) {
    return new ApiException(HttpStatus.BAD_REQUEST, field + " must be between " + min + " and " + max + ".",
        "validation.between", label(field), String.valueOf(min), String.valueOf(max));
  }

  /** A field name, translated through {@code field.<name>} when the catalogue has it; otherwise the English name stays. */
  static DefaultMessageSourceResolvable label(String field) {
    String slug = field.toLowerCase().replaceAll("[^a-z0-9]+", "_").replaceAll("^_|_$", "");
    return new DefaultMessageSourceResolvable(new String[] {"field." + slug}, null, field);
  }
}
