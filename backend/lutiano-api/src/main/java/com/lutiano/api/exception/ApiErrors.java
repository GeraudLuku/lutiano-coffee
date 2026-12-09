package com.lutiano.api.exception;

import java.util.Arrays;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSource;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import com.lutiano.api.models.response.GenericApiResponse;

/**
 * Every error is a {@link GenericApiResponse} with {status, code, message}, so clients can always show a readable message.
 * Messages are rendered in the request's language; the English text is the fallback.
 */
@RestControllerAdvice
public class ApiErrors {
  private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);

  private final MessageSource messages;

  public ApiErrors(MessageSource messages) { this.messages = messages; }

  static ResponseEntity<GenericApiResponse<Void>> body(HttpStatus status, String message) {
    return ResponseEntity.status(status).body(GenericApiResponse.error(status, message));
  }

  private String text(String key, String english, Object... args) {
    return messages.getMessage(key, args, english, LocaleContextHolder.getLocale());
  }

  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<GenericApiResponse<Void>> status(ResponseStatusException e) {
    HttpStatus s = HttpStatus.valueOf(e.getStatusCode().value());
    if (e instanceof ApiException a) return body(s, render(a));
    return body(s, e.getReason() != null ? e.getReason() : s.getReasonPhrase());
  }

  /** The message for an {@link ApiException} in the request's language, with field labels translated too. */
  String render(ApiException e) {
    Locale locale = LocaleContextHolder.getLocale();
    Object[] args = Arrays.stream(e.args())
        .map(a -> a instanceof MessageSourceResolvable r ? messages.getMessage(r, locale) : a)
        .toArray();
    return messages.getMessage(e.key(), args, e.getReason(), locale);
  }

  @ExceptionHandler(EmptyResultDataAccessException.class)
  ResponseEntity<GenericApiResponse<Void>> notFound(EmptyResultDataAccessException e) {
    return body(HttpStatus.NOT_FOUND, text("error.notFound", "The requested record was not found."));
  }

  @ExceptionHandler(DuplicateKeyException.class)
  ResponseEntity<GenericApiResponse<Void>> duplicate(DuplicateKeyException e) {
    return body(HttpStatus.CONFLICT, text("error.duplicate",
        "A record with the same unique value (code, SKU, email or reference) already exists."));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<GenericApiResponse<Void>> integrity(DataIntegrityViolationException e) {
    log.warn("Data integrity violation", e);
    return body(HttpStatus.BAD_REQUEST, text("error.invalidValues", "The request contains invalid or missing values."));
  }

  @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
      MissingServletRequestParameterException.class})
  ResponseEntity<GenericApiResponse<Void>> badRequest(Exception e) {
    return body(HttpStatus.BAD_REQUEST, text("error.malformed",
        "The request is malformed or has a missing or invalid value."));
  }

  @ExceptionHandler(MissingRequestHeaderException.class)
  ResponseEntity<GenericApiResponse<Void>> missingHeader(MissingRequestHeaderException e) {
    return body(HttpStatus.BAD_REQUEST, text("error.headerMissing", "Missing required header: {0}", e.getHeaderName()));
  }

  @ExceptionHandler(MaxUploadSizeExceededException.class)
  ResponseEntity<GenericApiResponse<Void>> tooLarge(MaxUploadSizeExceededException e) {
    return body(HttpStatus.PAYLOAD_TOO_LARGE, text("error.fileTooLarge", "Files must be 5 MB or smaller."));
  }

  @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
  ResponseEntity<GenericApiResponse<Void>> mediaType(HttpMediaTypeNotSupportedException e) {
    return body(HttpStatus.UNSUPPORTED_MEDIA_TYPE, text("error.jsonRequired",
        "Send the request body as JSON (Content-Type: application/json)."));
  }

  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  ResponseEntity<GenericApiResponse<Void>> method(HttpRequestMethodNotSupportedException e) {
    return body(HttpStatus.METHOD_NOT_ALLOWED, text("error.methodNotAllowed", "This method is not supported for this endpoint."));
  }

  @ExceptionHandler(NoResourceFoundException.class)
  ResponseEntity<GenericApiResponse<Void>> noResource(NoResourceFoundException e) {
    return body(HttpStatus.NOT_FOUND, text("error.pageNotFound", "Not found."));
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<GenericApiResponse<Void>> unexpected(Exception e) {
    log.error("Unhandled error", e);
    return body(HttpStatus.INTERNAL_SERVER_ERROR, text("error.unexpected",
        "Something went wrong. Try again or contact support."));
  }
}
