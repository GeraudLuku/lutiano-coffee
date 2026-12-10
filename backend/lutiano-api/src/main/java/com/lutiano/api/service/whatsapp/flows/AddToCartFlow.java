package com.lutiano.api.service.whatsapp.flows;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import com.lutiano.api.service.catalogue.PublicCatalogueService;
import com.lutiano.api.service.whatsapp.ConversationState;
import com.lutiano.api.service.whatsapp.Session;
import com.lutiano.api.service.whatsapp.Turn;
import com.lutiano.api.service.whatsapp.WhatsAppCartService;
import com.lutiano.api.service.whatsapp.WhatsAppReplies;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Button;
import com.lutiano.api.service.whatsapp.WhatsAppReplies.Row;
import com.lutiano.api.service.whatsapp.WhatsAppTexts;
import org.springframework.stereotype.Component;

/**
 * Adding a product to the cart: a size if it has sizes, then add-ons if it takes any, then the quantity (or the most the
 * sales point has left). Browsing is {@link ShopFlow}.
 */
@Component
public class AddToCartFlow {
    private static final int ADDON_ROWS = 8;
    private final PublicCatalogueService catalogue;
    private final WhatsAppCartService cart;
    private final WhatsAppTexts texts;
    private final ShopFlow shop;

    public AddToCartFlow(PublicCatalogueService catalogue, WhatsAppCartService cart, WhatsAppTexts texts, ShopFlow shop) {
        this.catalogue = catalogue;
        this.cart = cart;
        this.texts = texts;
        this.shop = shop;
    }

    /**
     * Starts adding a product: a size first if it has sizes, then add-ons if it takes any, then the quantity.
     */
    public void startAdd(Turn t, String productId) {
        Session s = t.session();
        if (shop.operation(s) == null) {
            shop.salesPoints(t, false, 1);
            return;
        }
        Map<String, Object> p = catalogue.product(productId);
        clearAdding(s);
        List<Map<String, Object>> sizes = castList(p.get("variants"));
        if (!sizes.isEmpty()) {
            s.put("parent", productId);
            sizeScreen(t, sizes);
            return;
        }
        s.put("product", productId);
        s.put("parent", productId);
        afterSize(t, p);
    }

    public void chooseSize(Turn t, String variantId) {
        Session s = t.session();
        if (!ConversationState.SIZES.equals(s.state()) || s.str("parent") == null) {
            staleScreen(t);
            return;
        }
        s.put("product", variantId);
        afterSize(t, catalogue.product(s.str("parent")));
    }

    private void afterSize(Turn t, Map<String, Object> product) {
        Session s = t.session();
        List<Map<String, Object>> addons = castList(product.get("addons"));
        if (s.str("addons") == null) s.put("addons", new ArrayList<String>());
        if (addons.isEmpty()) {
            quantityScreen(t);
            return;
        }
        addonScreen(t, addons, product);
    }

    public void toggleAddon(Turn t, String addonId) {
        Session s = t.session();
        if (!ConversationState.ADDONS.equals(s.state())) {
            staleScreen(t);
            return;
        }
        List<String> chosen = new ArrayList<>(s.list("addons"));
        if (!chosen.remove(addonId)) chosen.add(addonId);
        s.put("addons", chosen);
        addonScreen(t, castList(catalogue.product(s.str("parent")).get("addons")), catalogue.product(s.str("parent")));
    }

    public void addonsDone(Turn t, boolean none) {
        Session s = t.session();
        if (!ConversationState.ADDONS.equals(s.state())) {
            staleScreen(t);
            return;
        }
        if (none) s.put("addons", new ArrayList<String>());
        quantityScreen(t);
    }

    public void quantityScreen(Turn t) {
        Session s = t.session();
        if (s.str("product") == null) {
            staleScreen(t);
            return;
        }
        s.go(ConversationState.QUANTITY);
        Map<String, Object> p = catalogue.product(s.str("product"));
        t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.quantity.ask", p.get("name")), List.of(
                new Button("q:1", texts.t(s.language(), "wa.button.qty", 1)),
                new Button("q:2", texts.t(s.language(), "wa.button.qty", 2)),
                new Button("q:more", texts.t(s.language(), "wa.button.more_options")))));
    }

    /**
     * The customer tapped a quantity, or used the one the sales point offered.
     */
    public void quantity(Turn t, int quantity) {
        Session s = t.session();
        if (!ConversationState.QUANTITY.equals(s.state()) && !ConversationState.QUANTITY_TEXT.equals(s.state())) {
            staleScreen(t);
            return;
        }
        addToCart(t, quantity);
    }

    public void quantityTyped(Turn t, String text) {
        Session s = t.session();
        Integer n = ShopFlow.parseQuantity(text);
        if (n == null) {
            t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.invalid", WhatsAppCartService.MAX_QUANTITY)));
            return;
        }
        addToCart(t, n);
    }

    public void askQuantityText(Turn t) {
        Session s = t.session();
        s.go(ConversationState.QUANTITY_TEXT);
        t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.type", WhatsAppCartService.MAX_QUANTITY)));
    }

    private void addToCart(Turn t, int quantity) {
        Session s = t.session();
        if (quantity < 1 || quantity > WhatsAppCartService.MAX_QUANTITY) {
            t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.quantity.invalid", WhatsAppCartService.MAX_QUANTITY)));
            return;
        }
        String productId = s.str("product");
        if (productId == null) {
            staleScreen(t);
            return;
        }
        String name = (String) catalogue.product(productId).get("name");
        WhatsAppCartService.Change change = cart.add(s.waId(), productId, s.list("addons"), quantity);
        if (!change.done()) {
            if (change.available() <= 0) {
                t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.stock.out", name), List.of(
                        new Button("cats", texts.t(s.language(), "wa.button.categories")), new Button("menu", texts.t(s.language(), "wa.button.menu")))));
                s.go(ConversationState.PRODUCTS);
                return;
            }
            t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.stock.short", change.available(), name), List.of(
                    new Button("use:" + change.available(), texts.t(s.language(), "wa.button.use_n", change.available())),
                    new Button("q:more", texts.t(s.language(), "wa.button.change")))));
            s.go(ConversationState.QUANTITY_TEXT);
            return;
        }
        String place = operationName(s);
        t.send(WhatsAppReplies.buttons(texts.t(s.language(), "wa.added", quantity, name, place), List.of(
                new Button("cats", texts.t(s.language(), "wa.button.continue_shopping")),
                new Button("cart", texts.t(s.language(), "wa.button.view_cart")))));
        clearAdding(s);
        s.go(ConversationState.PRODUCTS);
    }

    /**
     * The customer accepted what the sales point has left instead of the quantity asked.
     */
    public void useQuantity(Turn t, int quantity) {
        Session s = t.session();
        if (!ConversationState.QUANTITY.equals(s.state()) && !ConversationState.QUANTITY_TEXT.equals(s.state())) {
            staleScreen(t);
            return;
        }
        addToCart(t, quantity);
    }

    /**
     * The screen for the current state of the add-to-cart flow, re-shown after a stale or failed step.
     */
    public void showCurrent(Turn t) {
        Session s = t.session();
        switch (s.state()) {
            case SIZES -> sizeScreen(t, castList(catalogue.product(s.str("parent")).get("variants")));
            case ADDONS -> {
                Map<String, Object> p = catalogue.product(s.str("parent"));
                addonScreen(t, castList(p.get("addons")), p);
            }
            case QUANTITY -> quantityScreen(t);
            case QUANTITY_TEXT -> askQuantityText(t);
            default -> shop.showCurrent(t);
        }
    }

    public void staleScreen(Turn t) {
        Session s = t.session();
        t.send(WhatsAppReplies.text(texts.t(s.language(), "wa.stale")));
        showCurrent(t);
    }

    // ----- screens -----

    private void sizeScreen(Turn t, List<Map<String, Object>> sizes) {
        Session s = t.session();
        s.go(ConversationState.SIZES);
        List<Row> rows = new ArrayList<>();
        for (Map<String, Object> v : sizes)
            rows.add(new Row("sz:" + v.get("id"), (String) v.get("variant_name"), shop.price(s, v)));
        t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.size.choose"), texts.t(s.language(), "wa.button.choose"), rows));
    }

    private void addonScreen(Turn t, List<Map<String, Object>> addons, Map<String, Object> product) {
        Session s = t.session();
        s.go(ConversationState.ADDONS);
        List<String> chosen = s.list("addons");
        List<Row> rows = new ArrayList<>();
        for (Map<String, Object> a : addons) {
            if (rows.size() >= ADDON_ROWS) break;
            String id = (String) a.get("id");
            rows.add(new Row("ad:" + id, (chosen.contains(id) ? "✓ " : "") + a.get("name"), shop.price(s, a)));
        }
        rows.add(new Row("ad:done", texts.t(s.language(), "wa.addon.done"), null));
        rows.add(new Row("ad:none", texts.t(s.language(), "wa.addon.none"), null));
        t.send(WhatsAppReplies.list(texts.t(s.language(), "wa.addon.choose", product.get("name")), texts.t(s.language(), "wa.button.choose"), rows));
    }

    // ----- helpers -----

    private static void clearAdding(Session s) {
        s.put("product", null);
        s.put("parent", null);
        s.put("addons", null);
    }

    private String operationName(Session s) {
        String op = shop.operation(s);
        return op == null ? "" : (String) catalogue.operation(op).get("name");
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> castList(Object value) {
        return value instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();
    }
}
