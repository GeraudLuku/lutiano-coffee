package com.lutiano.api.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.lutiano.api.repository.staff.StaffRepository;
import com.lutiano.api.security.Actor;
import com.lutiano.api.service.audit.AuditService;
import org.springframework.web.server.ResponseStatusException;
import org.junit.jupiter.api.Test;

/** The admin's own language: only French or English is accepted, and the choice is saved on the account. */
class AuthLanguageTest {
  private final StaffRepository staff = mock(StaffRepository.class);
  private final AuditService audit = mock(AuditService.class);
  private final AuthService service = new AuthService(null, null, staff, null, audit, null, null);
  private final Actor actor = new Actor("user-1", "admin@lutiano.local", "Admin", "ADMIN");

  @Test
  void savesFrenchAndEnglishInAnyCase() {
    assertEquals("fr", service.changeLanguage(actor, "FR"));
    assertEquals("en", service.changeLanguage(actor, " en "));
    verify(staff).setUiLanguage("user-1", "fr");
    verify(staff).setUiLanguage("user-1", "en");
  }

  @Test
  void refusesOtherLanguagesAndSavesNothing() {
    assertThrows(ResponseStatusException.class, () -> service.changeLanguage(actor, "de"));
    assertThrows(ResponseStatusException.class, () -> service.changeLanguage(actor, ""));
    assertThrows(ResponseStatusException.class, () -> service.changeLanguage(actor, null));
    verifyNoInteractions(staff);
  }
}
