package com.lutiano.api.service.search;

import com.lutiano.api.repository.search.SearchRepository;
import com.lutiano.api.utils.Candidates;
import com.lutiano.api.security.Actor;
import java.util.List;
import org.springframework.stereotype.Component;

/** What list services call for their text box: resolves the caller and asks the search service for candidate ids. */
@Component
public class SearchCandidates {
  private final SearchService search;
  private final SearchRepository repo;

  public SearchCandidates(SearchService search, SearchRepository repo) { this.search = search; this.repo = repo; }

  /** The signed-in staff member as a search principal; sellers carry their assigned locations. */
  public SearchPrincipal principal(Actor actor) {
    List<String> ops = actor.isSeller() ? repo.sellerOperations(actor.id()) : List.of();
    return SearchPrincipal.staff(actor, ops);
  }

  /** Candidates for {@code q} among {@code type} records, or null when q is blank. Throws 503 when search is down. */
  public Candidates find(Actor actor, String type, String q) { return search.candidates(principal(actor), type, q); }
}
