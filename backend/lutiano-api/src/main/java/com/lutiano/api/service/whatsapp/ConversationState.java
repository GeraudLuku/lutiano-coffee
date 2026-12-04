package com.lutiano.api.service.whatsapp;

/** Where a WhatsApp conversation is. Stored per number and reset by the inactivity timeout (the cart is not part of it). */
public enum ConversationState {
  MENU,
  LINK_NAME, LINK_TERMS, LINK_CODE,
  SALES_POINTS, CATEGORIES, PRODUCTS, SEARCH,
  SIZES, ADDONS, QUANTITY, QUANTITY_TEXT,
  CART, CART_LINE, CART_QUANTITY, CART_QUANTITY_TEXT, SALES_POINT_CHANGE,
  CHECKOUT,
  ORDERS, ORDER_DETAIL, ORDER_CANCEL
}
