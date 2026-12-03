package com.lutiano.api.service.account;

import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.service.audit.AuditService;
import com.lutiano.api.service.auth.AuthService;
import com.lutiano.api.service.auth.TokenService;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.utils.Phones;
import com.lutiano.api.utils.Validate;
import com.lutiano.api.proxy.ImageStorage;
import com.lutiano.api.service.notification.NotificationCatalog;
import com.lutiano.api.service.otp.OtpService;
import com.lutiano.api.security.Actor;
import com.lutiano.api.repository.staff.StaffRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import com.lutiano.api.repository.account.AccountRepository;
import com.lutiano.api.repository.notification.DeviceTokenRepository;
import com.lutiano.api.utils.Enums;
import com.lutiano.api.definitions.enums.StaffActivity;

/**
 * What a signed-in person can change about themselves: name, language, photo and phone (the new phone must be confirmed with a code
 * sent to it), plus their sign-in history and signing out of every other device.
 */
@Service
public class AccountService {
  private static final String PHONE_PURPOSE = "phone-change";
  private static final List<String> ACTIVITY = Enums.list(StaffActivity.class);

  private final AccountRepository account;
  private final StaffRepository staff;
  private final AuthService auth;
  private final TokenService tokens;
  private final OtpService otp;
  private final ImageStorage images;
  private final AuditService audit;
  private final DeviceTokenRepository devices;

  public AccountService(AccountRepository account, StaffRepository staff, AuthService auth, TokenService tokens, OtpService otp, ImageStorage images, AuditService audit,
                        DeviceTokenRepository devices) {
    this.account = account; this.staff = staff; this.auth = auth; this.tokens = tokens; this.otp = otp; this.images = images; this.audit = audit;
    this.devices = devices;
  }

  /** Changes the name and/or the language (fr or en); what is left out stays as it is. */
  @Transactional
  public Map<String, Object> update(Actor me, String fullName, String language) {
    String name = fullName == null ? null : Validate.text(fullName, "Name", 150);
    String lang = Validate.language(language, null);
    if (name == null && lang == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Say what to change.", "msg.say_what_to_change");
    account.updateProfile(me.id(), name, lang);
    audit.log(me, "PROFILE_UPDATED", "staff_user", me.id(), (name != null ? "name" : "") + (name != null && lang != null ? ", " : "") + (lang != null ? "language " + lang : ""));
    return auth.profile(me.id());
  }

  /** Sends a code to the new number; the number only changes once the code is confirmed. */
  public Map<String, Object> startPhoneChange(Actor me, String rawPhone) {
    String phone = Phones.normalize(rawPhone);
    if (phone == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a valid mobile number, for example +237 6 90 00 00 00.", "msg.enter_a_valid_mobile_number_for_example");
    Map<String, Object> user = staff.findById(me.id()).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Account not found.", "msg.account_not_found"));
    if (phone.equals(Phones.normalize((String) user.get("phone")))) throw new ApiException(HttpStatus.BAD_REQUEST, "That is already your number.", "msg.that_is_already_your_number");
    if (account.phoneTakenByOther(phone, me.id())) throw new ApiException(HttpStatus.CONFLICT, "Another account already uses this number.", "msg.another_account_already_uses_this_number");
    account.savePendingPhone(me.id(), phone);
    otp.start(PHONE_PURPOSE, me.id(), NotificationCatalog.OTP_PHONE_CHANGE, me.id(), me.fullName(), phone, (String) user.get("language"), false);
    return Map.of("status", "sent", "resendAfterSeconds", otp.cooldownSeconds());
  }

  @Transactional
  public Map<String, Object> confirmPhoneChange(Actor me, String code) {
    String phone = account.pendingPhone(me.id()).orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "No phone change is waiting. Start again.", "msg.no_phone_change_is_waiting_start_again"));
    otp.verify(PHONE_PURPOSE, me.id(), code);
    if (account.phoneTakenByOther(phone, me.id())) throw new ApiException(HttpStatus.CONFLICT, "Another account already uses this number.", "msg.another_account_already_uses_this_number");
    account.setPhone(me.id(), phone);
    account.clearPendingPhone(me.id());
    audit.log(me, "PHONE_CHANGED", "staff_user", me.id());
    return auth.profile(me.id());
  }

  public Map<String, Object> uploadPhoto(Actor me, MultipartFile file) throws Exception {
    String url = images.save(ImageStorage.STAFF, me.id(), file);
    staff.setImageUrl(me.id(), url);
    audit.log(me, "PROFILE_UPDATED", "staff_user", me.id(), "photo");
    return Map.of("imageUrl", url);
  }

  public PageResponse<Map<String, Object>> activity(Actor me, PageRequest req) { return account.activity(me.id(), ACTIVITY, req); }

  /** Signs out every other device: older tokens stop working, and this device gets a fresh one. */
  @Transactional
  public Map<String, Object> signOutEverywhere(Actor me, String role) {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);   // token times are whole seconds: the new token is not older than this
    account.revokeTokensBefore(me.id(), Timestamp.from(now));
    devices.forgetUser(me.id());
    TokenService.IssuedToken token = tokens.issue(me.id(), role);
    audit.log(me, "SESSIONS_REVOKED", "staff_user", me.id(), "signed out of every other device");
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("token", token.value());
    out.put("expiresAt", token.expiresAt().toString());
    return out;
  }
}
