package com.lutiano.api.service.catalogue;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.utils.Candidates;
import com.lutiano.api.models.response.PageResponse;
import com.lutiano.api.models.request.PageRequest;
import com.lutiano.api.utils.Periods;
import com.lutiano.api.utils.Rows;
import com.lutiano.api.utils.Validate;
import com.lutiano.api.repository.operation.OperationRepository;
import com.lutiano.api.service.operation.OperationService;
import com.lutiano.api.service.operation.QrCodeService;
import com.lutiano.api.service.search.SearchPrincipal;
import com.lutiano.api.service.search.SearchService;
import java.sql.Time;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import com.lutiano.api.repository.catalogue.PublicCatalogueRepository;
import com.lutiano.api.repository.catalogue.PublicCatalogueRepository.OperationSearch;

/** The public menu and sales locations, shaped for the Customer app (sizes and add-ons attached, "open now" worked out). */
@Service
public class PublicCatalogueService {
  private final PublicCatalogueRepository repo;
  private final OperationRepository operations;
  private final SearchService search;

  public PublicCatalogueService(PublicCatalogueRepository repo, OperationRepository operations, SearchService search) { this.repo = repo; this.operations = operations; this.search = search; }

  @Cacheable(cacheNames = "catalogue", key = "'categories:' + #req")
  public PageResponse<Map<String, Object>> categories(PageRequest req) { return repo.categories(req); }

  /** The menu, optionally one category and/or a text the search service understands (typos, accents, French and English). */
  @Cacheable(cacheNames = "catalogue", key = "'products:' + #category + ':' + #q + ':' + #req")
  public PageResponse<Map<String, Object>> products(String category, String q, PageRequest req) {
    Candidates text = search.candidates(SearchPrincipal.publicCatalogue(), "PRODUCT", q);
    PageResponse<Map<String, Object>> page = repo.products(category == null || category.isBlank() ? null : category, text, req);
    attach(page.items());
    return page;
  }

  @Cacheable(cacheNames = "catalogue", key = "'product:' + #id")
  public Map<String, Object> product(String id) {
    Map<String, Object> p = repo.product(Validate.id(id, "Product")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Product not found.", "msg.product_not_found"));
    attach(List.of(p));
    return p;
  }

  /** One product, saying whether it can be had at a location now. */
  public Map<String, Object> productAt(String id, String operationId) {
    location(operationId);
    Map<String, Object> p = product(id);
    markAvailable(operationId, List.of(p));
    return p;
  }

  /** A group of sizes lists its sizes; every product lists the add-on groups it takes, and their add-ons as a flat list too. */
  private void attach(List<Map<String, Object>> products) {
    Map<String, List<Map<String, Object>>> sizes = repo.variants(products.stream().filter(p -> "PARENT".equals(p.get("kind"))).map(p -> (String) p.get("id")).toList());
    Map<String, PublicCatalogueRepository.AddonOffer> offers = repo.addonGroups(products.stream().map(p -> (String) p.get("id")).toList());
    for (Map<String, Object> p : products) {
      PublicCatalogueRepository.AddonOffer offer = offers.getOrDefault((String) p.get("id"), new PublicCatalogueRepository.AddonOffer(List.of(), List.of()));
      p.put("variants", sizes.getOrDefault((String) p.get("id"), List.of()));
      p.put("addons", offer.flat());
      p.put("addon_groups", offer.groups());
    }
  }

  /** The products that sold most at a location over the last 30 days, each saying whether it can be had there now. */
  public PageResponse<Map<String, Object>> popular(String operationId, PageRequest req) {
    location(operationId);
    PageResponse<Map<String, Object>> page = repo.popular(operationId, req);
    attach(page.items());
    markAvailable(operationId, page.items());
    return page;
  }

  private void markAvailable(String operationId, List<Map<String, Object>> products) {
    Map<String, Boolean> available = repo.availability(operationId, products.stream().map(p -> (String) p.get("id")).toList());
    products.forEach(p -> p.put("available", available.getOrDefault((String) p.get("id"), false)));
  }

  /** An active location, or a 404. */
  private Map<String, Object> location(String id) {
    return repo.operation(Validate.id(id, "Sales location")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sales location not found.", "msg.sales_location_not_found"));
  }

  // ----- sales locations -----

  /**
   * The active locations. lat and lng go together and give each one's distance_m; sort "distance" lists the nearest first, anything else by
   * name; category is CAFE, RESTAURANT or OTHER; open true keeps only the locations open now (false or missing keeps all); productId
   * keeps only the locations where that product can be had now.
   */
  public PageResponse<Map<String, Object>> operations(String q, Double lat, Double lng, String category, Boolean open, String sort, String productId, PageRequest req) {
    if ((lat == null) != (lng == null)) throw new ApiException(HttpStatus.BAD_REQUEST, "Send both latitude and longitude.", "msg.send_both_latitude_and_longitude");
    if (lat != null && (Math.abs(lat) > 90 || Math.abs(lng) > 180)) throw new ApiException(HttpStatus.BAD_REQUEST, "The position is not on Earth.", "msg.the_position_is_not_on_earth");
    boolean byDistance = "distance".equals(sort);
    if (byDistance && lat == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Sorting by distance needs a position.", "msg.sorting_by_distance_needs_a_position");
    String cat = category == null || category.isBlank() ? null : Validate.oneOf(category, "Category", OperationService.CATEGORIES);
    String product = productId == null || productId.isBlank() ? null : Validate.id(productId, "Product");
    PageResponse<Map<String, Object>> page = repo.operations(new OperationSearch(q, lat, lng, cat, Boolean.TRUE.equals(open), product, byDistance, ZonedDateTime.now(Periods.DOUALA)), req);
    page.items().forEach(o -> o.put("open_now", openNow(operations.hours((String) o.get("id")))));
    return page;
  }

  public Map<String, Object> operation(String id) { return detail(location(id)); }

  /** The location behind a scanned QR code ("LUTIANO:OP:…"); a code that is not ours is a 400, an unknown or closed one a 404. */
  public Map<String, Object> operationByQr(String code) {
    String c = code == null ? "" : code.trim();
    if (!c.startsWith(QrCodeService.PREFIX)) throw new ApiException(HttpStatus.BAD_REQUEST, "This is not a LUTIANO sales point code.", "msg.this_is_not_a_lutiano_sales_point");
    return detail(repo.operationByQr(c.substring(QrCodeService.PREFIX.length())).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "This sales point is not available.", "msg.this_sales_point_is_not_available")));
  }

  private Map<String, Object> detail(Map<String, Object> o) {
    List<Map<String, Object>> hours = operations.hours((String) o.get("id"));
    Map<String, Object> out = new LinkedHashMap<>(o);
    out.put("hours", hours);
    out.put("open_now", openNow(hours));
    out.put("payment_methods", repo.paymentMethods((String) o.get("id")));
    return out;
  }

  /** The menu as sold at one location: each product says whether it can be had there now, and those that can come first. */
  @Cacheable(cacheNames = "catalogue", key = "'menu:' + #operationId + ':' + #category + ':' + #q + ':' + #req")
  public PageResponse<Map<String, Object>> menuAt(String operationId, String category, String q, PageRequest req) {
    location(operationId);
    PageResponse<Map<String, Object>> page = repo.menuAt(operationId, category, search.candidates(SearchPrincipal.publicCatalogue(), "PRODUCT", q), req);
    attach(page.items());
    return page;
  }

  /** Open now in Douala time. A location with no hours set is treated as always open. */
  public static boolean openNow(List<Map<String, Object>> hours) { return openAt(hours, ZonedDateTime.now(Periods.DOUALA)); }

  public static boolean openAt(List<Map<String, Object>> hours, ZonedDateTime now) {
    if (hours.isEmpty()) return true;
    int weekday = now.getDayOfWeek().getValue();
    LocalTime t = now.toLocalTime();
    return hours.stream().anyMatch(h -> Rows.asInt(h.get("weekday")) == weekday && !t.isBefore(((Time) h.get("opens")).toLocalTime()) && t.isBefore(((Time) h.get("closes")).toLocalTime()));
  }
}
