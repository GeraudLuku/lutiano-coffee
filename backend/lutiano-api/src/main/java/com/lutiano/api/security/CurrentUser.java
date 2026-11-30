package com.lutiano.api.security;

import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import java.time.Instant;
import com.lutiano.api.utils.Validate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import com.lutiano.api.repository.security.ActorRepository;

/**
 * Resolves the caller from the JWT subject and enforces role and location access.
 * Roles are re-read from the database so role changes and deactivation apply immediately.
 */
@Component
public class CurrentUser {
  private final ActorRepository actors;

  public CurrentUser(ActorRepository actors) { this.actors = actors; }

  /**
   * The signed-in staff member. Rejects deactivated accounts and tokens issued before the account's
   * sessions were revoked (sign out of all devices, password reset, deactivation).
   */
  public Actor get(Authentication a) {
    ActorRepository.Session session = actors.findActive(a.getName())
        .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Your session is no longer valid. Sign in again.", "msg.your_session_is_no_longer_valid_sign"));
    Instant issuedAt = a.getPrincipal() instanceof Jwt jwt ? jwt.getIssuedAt() : null;
    if (session.tokensValidAfter() != null && (issuedAt == null || issuedAt.isBefore(session.tokensValidAfter())))
      throw new ApiException(HttpStatus.UNAUTHORIZED, "You were signed out. Sign in again.", "msg.you_were_signed_out_sign_in_again");
    return session.actor();
  }

  public Actor require(Authentication a, String... roles) {
    Actor actor = get(a);
    if (!actor.is(roles)) throw new ApiException(HttpStatus.FORBIDDEN, "You do not have permission to do this.", "msg.you_do_not_have_permission_to_do");
    return actor;
  }

  /** An active seller account, for an administrator recording a sale on their behalf. */
  public Actor activeSeller(String id) {
    return actors.findActive(id).map(ActorRepository.Session::actor).filter(Actor::isSeller)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Active seller not found.", "msg.active_seller_not_found"));
  }

  public boolean isAssigned(Actor seller, String operationId) { return actors.isAssigned(seller.id(), operationId); }

  /** Staff may see any operation; sellers only those assigned to them. */
  public void requireOperationAccess(Actor actor, String operationId) {
    if (actor.isSeller() && !actors.isAssigned(actor.id(), operationId))
      throw new ApiException(HttpStatus.FORBIDDEN, "This sales operation is not assigned to you.", "msg.this_sales_operation_is_not_assigned_to");
  }
}
