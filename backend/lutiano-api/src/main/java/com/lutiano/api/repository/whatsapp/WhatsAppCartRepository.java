package com.lutiano.api.repository.whatsapp;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** The persistent WhatsApp cart: one per number, its sales point, its lines and their add-ons. Kept across conversation timeouts. */
@Repository
public class WhatsAppCartRepository {
  private final JdbcTemplate db;

  public WhatsAppCartRepository(JdbcTemplate db) { this.db = db; }

  /** The cart of a number, created on first use. Returns its id. */
  public String ensure(String waId, String checkoutKey) {
    db.update("insert ignore into whatsapp_cart(id,wa_id,checkout_key,version) values(?,?,?,0)", UUID.randomUUID().toString(), waId, checkoutKey);
    return db.queryForObject("select id from whatsapp_cart where wa_id=?", String.class, waId);
  }

  public Optional<Map<String, Object>> cartFor(String waId) {
    return db.queryForList("select * from whatsapp_cart where wa_id=?", waId).stream().findFirst();
  }

  public void setOperation(String cartId, String operationId) {
    db.update("update whatsapp_cart set operation_id=?, version=version+1 where id=?", operationId, cartId);
  }

  public void setCheckoutKey(String cartId, String key) {
    db.update("update whatsapp_cart set checkout_key=?, version=version+1 where id=?", key, cartId);
  }

  /** After an order is placed from this cart: remember the key and the order, so a retry shows the same order. */
  public void rememberOrder(String cartId, String key, String orderId) {
    db.update("update whatsapp_cart set last_checkout_key=?, last_order_id=? where id=?", key, orderId, cartId);
  }

  public List<Map<String, Object>> lines(String cartId) {
    return db.queryForList("select * from whatsapp_cart_line where cart_id=? order by created_at, id", cartId);
  }

  /** The add-on ids of every line of the cart, keyed by line id. */
  public Map<String, List<String>> addonsByLine(String cartId) {
    Map<String, List<String>> out = new HashMap<>();
    for (Map<String, Object> r : db.queryForList("select a.line_id, a.addon_id from whatsapp_cart_line_addon a join whatsapp_cart_line l on l.id=a.line_id where l.cart_id=? order by a.addon_id", cartId)) {
      out.computeIfAbsent((String) r.get("line_id"), k -> new java.util.ArrayList<>()).add((String) r.get("addon_id"));
    }
    return out;
  }

  public Optional<Map<String, Object>> lineByKey(String cartId, String lineKey) {
    return db.queryForList("select * from whatsapp_cart_line where cart_id=? and line_key=?", cartId, lineKey).stream().findFirst();
  }

  public Optional<Map<String, Object>> line(String cartId, String lineId) {
    return db.queryForList("select * from whatsapp_cart_line where cart_id=? and id=?", cartId, lineId).stream().findFirst();
  }

  public String addLine(String cartId, String lineKey, String productId, int quantity, long seenUnitXaf, List<String> addonIds) {
    String id = UUID.randomUUID().toString();
    db.update("insert into whatsapp_cart_line(id,cart_id,line_key,product_id,quantity,seen_unit_xaf) values(?,?,?,?,?,?)",
        id, cartId, lineKey, productId, quantity, seenUnitXaf);
    for (String addon : addonIds) db.update("insert into whatsapp_cart_line_addon(line_id,addon_id) values(?,?)", id, addon);
    return id;
  }

  public void setQuantity(String lineId, int quantity) {
    db.update("update whatsapp_cart_line set quantity=? where id=?", quantity, lineId);
  }

  public void setSeenPrice(String lineId, long seenUnitXaf) {
    db.update("update whatsapp_cart_line set seen_unit_xaf=? where id=?", seenUnitXaf, lineId);
  }

  public void deleteLine(String lineId) {
    db.update("delete from whatsapp_cart_line where id=?", lineId);
  }

  public void clearLines(String cartId) {
    db.update("delete from whatsapp_cart_line where cart_id=?", cartId);
  }

  /** Removes the cart of a number (used when the number is linked to a different customer). */
  /** Deletes the carts nobody has touched for the given days (their lines go with them). Every change to a cart updates its row. */
  public int purgeUntouchedOlderThan(int days) {
    return db.update("delete from whatsapp_cart where updated_at<DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)", days);
  }

  public void deleteFor(String waId) {
    Optional<Map<String, Object>> cart = cartFor(waId);
    if (cart.isEmpty()) return;
    clearLines((String) cart.get().get("id"));
    db.update("delete from whatsapp_cart where id=?", cart.get().get("id"));
  }
}
