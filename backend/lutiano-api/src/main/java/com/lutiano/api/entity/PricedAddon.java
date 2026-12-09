package com.lutiano.api.entity;

/**
 * An add-on with its current price, as chosen for a sale line or an order line. {@code groupId} is set when the price
 * was read from the catalogue; it is null for an add-on taken from a stored line.
 */
public record PricedAddon(String id, String name, long priceXaf, String groupId) {}
