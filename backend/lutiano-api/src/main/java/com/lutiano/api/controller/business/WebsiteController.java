package com.lutiano.api.controller.business;

import com.lutiano.api.models.request.account.EventRequest;
import com.lutiano.api.models.response.GenericApiResponse;
import com.lutiano.api.models.response.account.EventRequestResponse;
import com.lutiano.api.models.response.business.PublicBusinessResponse;
import com.lutiano.api.service.account.SupportService;
import com.lutiano.api.service.business.BusinessService;
import com.lutiano.api.service.customer.ClientAddress;
import com.lutiano.api.service.search.SearchRateLimiter;
import com.lutiano.api.utils.Responses;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** What the public website needs besides the catalogue, without signing in. Limited per address. */
@RestController
@RequestMapping("/public")
public class WebsiteController {
  private static final int REQUESTS_PER_MINUTE = 3;
  private final BusinessService business;
  private final SupportService support;
  private final SearchRateLimiter limiter;

  public WebsiteController(BusinessService business, SupportService support, SearchRateLimiter limiter) {
    this.business = business; this.support = support; this.limiter = limiter;
  }

  /** The business name and how to contact it. */
  @GetMapping("/business")
  public ResponseEntity<GenericApiResponse<PublicBusinessResponse>> business(HttpServletRequest req) {
    limiter.checkPublic(ClientAddress.of(req));
    return Responses.ok(business.get(), PublicBusinessResponse.class);
  }

  /** Sends an event request to the team's inbox and answers its reference. The date is today or later; the email is optional. */
  @PostMapping("/event-requests")
  public ResponseEntity<GenericApiResponse<EventRequestResponse>> requestEvent(@RequestBody EventRequest body, HttpServletRequest req) {
    limiter.checkAttempt("event-request", ClientAddress.of(req), REQUESTS_PER_MINUTE);
    return Responses.created(new EventRequestResponse(support.requestEvent(body)));
  }
}
