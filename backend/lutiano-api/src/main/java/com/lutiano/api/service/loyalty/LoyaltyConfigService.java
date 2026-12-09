package com.lutiano.api.service.loyalty;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import com.lutiano.api.exception.ApiException;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import com.lutiano.api.service.audit.AuditService;
import com.lutiano.api.utils.Validate;
import com.lutiano.api.security.Actor;
import com.lutiano.api.utils.Rows;
import com.lutiano.api.repository.product.CatalogRepository;
import com.lutiano.api.repository.product.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.lutiano.api.repository.loyalty.LoyaltyRepository;
import com.lutiano.api.models.request.loyalty.EarningRuleRequest;
import com.lutiano.api.models.request.loyalty.LoyaltySettingsRequest;
import com.lutiano.api.models.request.loyalty.RewardRequest;
import com.lutiano.api.models.request.loyalty.TierRequest;
import com.lutiano.api.definitions.enums.EarningMethod;
import com.lutiano.api.definitions.enums.EarningScope;
import com.lutiano.api.utils.Enums;
import com.lutiano.api.definitions.enums.RewardType;

/** Programme settings, earning rules, tiers and rewards. Every change is audited and applies to future sales only. */
@Service
public class LoyaltyConfigService {
  public static final Set<String> METHODS = Enums.names(EarningMethod.class);
  public static final Set<String> SCOPES = Enums.names(EarningScope.class);
  public static final Set<String> REWARD_TYPES = Enums.names(RewardType.class);


  private final LoyaltyRepository repo;
  private final ProductRepository products;
  private final CatalogRepository catalog;
  private final AuditService audit;

  public LoyaltyConfigService(LoyaltyRepository repo, ProductRepository products, CatalogRepository catalog, AuditService audit) {
    this.repo = repo; this.products = products; this.catalog = catalog; this.audit = audit;
  }

  // ----- settings -----

  @Cacheable(cacheNames = "loyalty-config", key = "'settings'")
  public Map<String, Object> settings() { return repo.settings(); }

  @Transactional
  @CacheEvict(cacheNames = "loyalty-config", allEntries = true)
  public Map<String, Object> updateSettings(Actor actor, LoyaltySettingsRequest in) {
    int basePoints = Validate.range(in.basePoints(), "Base points", 0, 100000);
    long baseAmount = Validate.range(in.baseAmountXaf(), "Spend per base points", 1, 10_000_000);
    int pointValue = Validate.range(in.pointValueXaf(), "Point value", 0, 100000);
    int months = Validate.range(in.expiryMonths(), "Expiry", 1, 120);
    int notice = Validate.range(in.expiryNoticeDays(), "Expiry reminder", 0, 365);
    int minRedeem = Validate.range(in.minRedeemPoints(), "Minimum points to redeem", 0, 10_000_000);
    repo.updateSettings(!Boolean.FALSE.equals(in.programActive()), basePoints, baseAmount, pointValue, months, notice, minRedeem, actor.id());
    audit.log(actor, "LOYALTY_SETTINGS_UPDATED", "loyalty_settings", null,
        basePoints + " pts / " + baseAmount + " XAF, 1 pt = " + pointValue + " XAF, expiry " + months + " months");
    return repo.settings();
  }

  // ----- rules -----

  @Cacheable(cacheNames = "loyalty-config", key = "'rules'")
  public List<Map<String, Object>> rules() { return repo.rules(); }

  @Transactional
  @CacheEvict(cacheNames = "loyalty-config", allEntries = true)
  public Map<String, Object> saveRule(Actor actor, String id, EarningRuleRequest in) {
    boolean insert = id == null;
    if (!insert) repo.rule(Validate.id(id, "Rule")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Earning rule not found.", "msg.earning_rule_not_found"));
    String ruleId = insert ? UUID.randomUUID().toString() : id;
    String name = Validate.text(in.name(), "Rule name", 100);
    String method = Validate.oneOf(in.method(), "Earning method", METHODS);
    String scope = "FIRST_PURCHASE".equals(method) ? "ALL" : Validate.oneOf(in.scope(), "Applies to", SCOPES);
    if (("RATE".equals(method) || "PER_UNIT".equals(method)) && "ALL".equals(scope))
      throw new ApiException(HttpStatus.BAD_REQUEST, "Rate and per-unit rules apply to a product or a category. Change the default rate in Point Settings instead.", "msg.rate_and_per_unit_rules_apply_to");
    String productId = null, category = null;
    if ("PRODUCT".equals(scope)) {
      productId = Validate.id(in.productId(), "Product");
      if (products.findById(productId).isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Product not found.", "msg.product_not_found");
    } else if ("CATEGORY".equals(scope)) {
      category = Validate.text(in.category(), "Category", 60);
      if (!catalog.categoryExists(category)) throw new ApiException(HttpStatus.BAD_REQUEST, "Category not found.", "msg.category_not_found");
    }
    int points = 0; Long amount = null; Integer multiplier = null;
    switch (method) {
      case "RATE" -> { points = Validate.range(in.points(), "Points", 1, 100000); amount = Validate.range(in.amountXaf(), "Per amount", 1, 10_000_000); }
      case "PER_UNIT", "FIRST_PURCHASE" -> points = Validate.range(in.points(), "Points", 1, 1_000_000);
      case "MULTIPLIER" -> multiplier = Validate.range(in.multiplierPct(), "Multiplier", 101, 1000);
      default -> { }
    }
    if (in.startsOn() != null && in.endsOn() != null && in.endsOn().isBefore(in.startsOn())) throw new ApiException(HttpStatus.BAD_REQUEST, "The end date is before the start date.", "msg.the_end_date_is_before_the_start");
    repo.saveRule(ruleId, insert, name, method, scope, productId, category, points, amount, multiplier, in.startsOn(), in.endsOn(), !Boolean.FALSE.equals(in.active()));
    audit.log(actor, insert ? "EARNING_RULE_CREATED" : "EARNING_RULE_UPDATED", "earning_rule", ruleId, name + " (" + method + ")");
    return repo.rule(ruleId).orElseThrow();
  }

  @Transactional
  @CacheEvict(cacheNames = "loyalty-config", allEntries = true)
  public void deleteRule(Actor actor, String id) {
    Map<String, Object> r = repo.rule(Validate.id(id, "Rule")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Earning rule not found.", "msg.earning_rule_not_found"));
    repo.deleteRule(id);
    audit.log(actor, "EARNING_RULE_DELETED", "earning_rule", id, (String) r.get("name"));
  }

  // ----- tiers -----

  @Cacheable(cacheNames = "loyalty-config", key = "'tiers'")
  public List<Map<String, Object>> tiers() { return repo.tiers(); }

  @Transactional
  @CacheEvict(cacheNames = "loyalty-config", allEntries = true)
  public List<Map<String, Object>> updateTier(Actor actor, String code, TierRequest in) {
    Map<String, Object> tier = repo.tiers().stream().filter(t -> t.get("code").equals(code)).findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Tier not found.", "msg.tier_not_found"));
    long minSpend = Validate.range(in.minAnnualSpendXaf(), "Qualifying annual spend", 0, 1_000_000_000L);
    if ("BRONZE".equals(code) && minSpend != 0) throw new ApiException(HttpStatus.BAD_REQUEST, "The entry tier must start at 0 XAF.", "msg.the_entry_tier_must_start_at_0");
    String color = in.color() == null || !in.color().matches("^#[0-9A-Fa-f]{6}$") ? (String) tier.get("color") : in.color();
    repo.updateTier(code, Validate.text(in.name(), "Tier name", 40), color, minSpend, Validate.range(in.multiplierPct(), "Multiplier", 100, 1000),
        Validate.optional(in.benefits(), "Benefits", 500), "BRONZE".equals(code) || !Boolean.FALSE.equals(in.active()));
    audit.log(actor, "LOYALTY_TIER_UPDATED", "loyalty_tier", null, code + ": from " + minSpend + " XAF, ×" + in.multiplierPct() + "%");
    return repo.tiers();
  }

  // ----- rewards -----

  @Cacheable(cacheNames = "loyalty-config", key = "'rewards'")
  public List<Map<String, Object>> rewards() { return repo.rewards(); }

  @Transactional
  @CacheEvict(cacheNames = "loyalty-config", allEntries = true)
  public Map<String, Object> saveReward(Actor actor, String id, RewardRequest in) {
    boolean insert = id == null;
    if (!insert) repo.reward(Validate.id(id, "Reward")).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Reward not found.", "msg.reward_not_found"));
    String rewardId = insert ? UUID.randomUUID().toString() : id;
    String type = Validate.oneOf(in.rewardType(), "Reward type", REWARD_TYPES);
    String productId = in.productId() == null || in.productId().isBlank() ? null : Validate.id(in.productId(), "Product");
    boolean requiresStock = Boolean.TRUE.equals(in.requiresStock());
    Integer discount = null;
    if ("DISCOUNT_VOUCHER".equals(type)) { discount = Validate.range(in.discountPct(), "Discount", 1, 100); productId = null; requiresStock = false; }
    else if (!"MERCHANDISE".equals(type) && productId == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Choose the product given with this reward.", "msg.choose_the_product_given_with_this_reward");
    if (requiresStock) {
      if (productId == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Choose the product whose stock this reward uses.", "msg.choose_the_product_whose_stock_this_reward");
      boolean tracked = products.findById(productId).map(x -> Rows.truthy(x.get("track_stock"))).orElse(false);
      if (!tracked) throw new ApiException(HttpStatus.BAD_REQUEST, "That product is not stock-tracked, so the reward cannot take stock.", "msg.that_product_is_not_stock_tracked_so");
    }
    repo.saveReward(rewardId, insert, Validate.text(in.name(), "Reward name", 100), type, Validate.optional(in.description(), "Description", 500),
        Validate.range(in.pointCost(), "Point cost", 1, 10_000_000), productId, requiresStock, discount,
        in.minPurchases() == null ? 0 : Validate.range(in.minPurchases(), "Minimum purchases", 0, 100000),
        in.minSpendXaf() == null ? 0 : Validate.range(in.minSpendXaf(), "Minimum spend", 0, 1_000_000_000L), !Boolean.FALSE.equals(in.active()));
    audit.log(actor, insert ? "REWARD_CREATED" : "REWARD_UPDATED", "reward", rewardId, in.name() + " (" + in.pointCost() + " pts)");
    return repo.reward(rewardId).orElseThrow();
  }


}
