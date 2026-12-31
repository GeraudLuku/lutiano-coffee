package com.lutiano.api.service.account;

import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.service.audit.AuditService;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.repository.common.References;
import com.lutiano.api.utils.Validate;
import com.lutiano.api.proxy.EvidenceStorage;
import com.lutiano.api.service.notification.NotificationCatalog;
import com.lutiano.api.service.notification.NotificationService;
import com.lutiano.api.security.Actor;
import com.lutiano.api.security.Roles;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import com.lutiano.api.repository.account.SupportRepository;
import com.lutiano.api.models.request.account.EventRequest;
import com.lutiano.api.utils.Enums;
import com.lutiano.api.utils.Periods;
import com.lutiano.api.utils.Phones;
import com.lutiano.api.definitions.enums.SupportStatus;
import com.lutiano.api.definitions.enums.SupportType;

/**
 * Help requests from sellers and customers (a question, an issue, an idea, an account matter), with an optional file, answered by the team.
 * The public website sends its event requests here too; the team calls those people back.
 */
@Service
public class SupportService {
  /** What the apps can send: everything except the website's event requests. */
  static final Set<String> TYPES = EnumSet.complementOf(EnumSet.of(SupportType.EVENT)).stream().map(Enum::name).collect(Collectors.toUnmodifiableSet());
  static final Set<String> REQUESTERS = Set.of("STAFF", "CUSTOMER", "WEBSITE");
  static final Set<String> STATUSES = Enums.names(SupportStatus.class);
  private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy");

  private final SupportRepository requests;
  private final EvidenceStorage files;
  private final References references;
  private final AuditService audit;
  private final NotificationService notifications;

  public SupportService(SupportRepository requests, EvidenceStorage files, References references, AuditService audit, NotificationService notifications) {
    this.requests = requests; this.files = files; this.references = references; this.audit = audit; this.notifications = notifications;
  }

  @Transactional
  public Map<String, Object> create(Actor me, String type, String subject, String description, MultipartFile file) throws Exception {
    String t = Validate.oneOf(type, "Request type", TYPES);
    String s = Validate.text(subject, "Subject", 150), d = Validate.text(description, "Description", 2000);
    EvidenceStorage.Saved saved = file == null || file.isEmpty() ? null : files.save("support/" + me.id(), file, "attachment");
    String reference = references.yearly("SP", "support_request_seq");
    String id = requests.insert(reference, me.id(), Roles.CUSTOMER.equals(me.role()) ? "CUSTOMER" : "STAFF", t, s, d, saved == null ? null : saved.key(), saved == null ? null : saved.fileName(), saved == null ? null : saved.contentType());
    audit.log(me, "SUPPORT_REQUESTED", "support_request", id, reference + ": " + s);
    return requests.find(id).orElseThrow();
  }

  /** An event request from the public website, by someone without an account. Answers its reference. */
  @Transactional
  public String requestEvent(EventRequest in) {
    if (in.website() != null && !in.website().isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "The request could not be sent.", "msg.the_request_could_not_be_sent");
    String name = Validate.text(in.name(), "Name", 150), phone = Phones.require(in.phone(), "Phone");
    String email = Validate.optionalEmail(in.email()), details = Validate.text(in.details(), "Description", 2000);
    LocalDate date = in.date();
    if (date == null || date.isBefore(Periods.today())) throw new ApiException(HttpStatus.BAD_REQUEST, "Choose a date from today.", "msg.choose_a_date_from_today");
    int guests = Validate.range(in.guests(), "Guests", 1, 100_000);
    String subject = Validate.text(in.eventType(), "Event type", 100) + " · " + date.format(DAY) + " · " + guests + " pers.";
    String reference = references.yearly("SP", "support_request_seq");
    String id = requests.insertFromWebsite(reference, SupportType.EVENT.name(), subject, details, name, phone, email);
    audit.log(null, "SUPPORT_REQUESTED", "support_request", id, reference + ": " + subject);
    notifications.notifyApprovers(NotificationCatalog.EVENT_REQUESTED, null, Map.of("reference", reference, "event", subject, "by", name), "support_request", id);
    return reference;
  }

  public PageResponse<Map<String, Object>> mine(Actor me, String status, PageRequest req) { return requests.ofUser(me.id(), validStatus(status), req); }

  /** One request; a seller can read only their own. */
  public Map<String, Object> get(Actor actor, String id) {
    Map<String, Object> r = requests.find(Validate.id(id, "Request")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Request not found.", "msg.request_not_found"));
    if (!actor.is(Roles.ADMIN, Roles.INVENTORY_MANAGER) && !actor.id().equals(r.get("user_id"))) throw new ApiException(HttpStatus.NOT_FOUND, "Request not found.", "msg.request_not_found");
    return r;
  }

  public record Attachment(String fileName, String contentType, byte[] bytes) {}

  /** The attached file of a request: the sender or staff. */
  public Attachment attachmentOf(Actor actor, String id) throws Exception {
    Map<String, Object> a = requests.attachment(Validate.id(id, "Request")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "This request has no attachment.", "msg.this_request_has_no_attachment"));
    if (!actor.is(Roles.ADMIN, Roles.INVENTORY_MANAGER) && !actor.id().equals(a.get("user_id"))) throw new ApiException(HttpStatus.NOT_FOUND, "This request has no attachment.", "msg.this_request_has_no_attachment");
    var stored = files.load((String) a.get("attachment_key"), "attachment");
    return new Attachment((String) a.get("attachment_name"), (String) a.get("attachment_type"), stored.bytes());
  }

  // ----- the team -----

  /** requester: STAFF, CUSTOMER or WEBSITE, to see one kind of sender (null for all). */
  public PageResponse<Map<String, Object>> all(String status, String requester, PageRequest req) {
    return requests.all(validStatus(status), requester == null || requester.isBlank() ? null : Validate.oneOf(requester, "Requester", REQUESTERS), req);
  }

  /** Sets the status and/or writes the reply the sender will read in the app, which notifies them. A website request has no app to reply in. */
  @Transactional
  public Map<String, Object> reply(Actor admin, String id, String status, String reply) {
    Map<String, Object> r = get(admin, id);
    String st = status == null || status.isBlank() ? (String) r.get("status") : Validate.oneOf(status, "Status", STATUSES);
    String text = Validate.optional(reply, "Reply", 2000);
    if (text != null && r.get("user_id") == null) throw new ApiException(HttpStatus.BAD_REQUEST, "This person has no account. Contact them by phone or email.", "msg.this_person_has_no_account_contact_them");
    if (text == null && st.equals(r.get("status"))) throw new ApiException(HttpStatus.BAD_REQUEST, "Write a reply or change the status.", "msg.write_a_reply_or_change_the_status");
    requests.reply(id, st, text, admin.id());
    audit.log(admin, "SUPPORT_UPDATED", "support_request", id, r.get("reference") + " → " + st + (text == null ? "" : " (replied)"));
    if (text != null) notifications.send(NotificationCatalog.SUPPORT_REPLIED, (String) r.get("user_id"), Map.of("reference", (String) r.get("reference")), "support_request", id);
    return requests.find(id).orElseThrow();
  }

  private static String validStatus(String status) { return status == null || status.isBlank() ? null : Validate.oneOf(status, "Status", STATUSES); }
}
