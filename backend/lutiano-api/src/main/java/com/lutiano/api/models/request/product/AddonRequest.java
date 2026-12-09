package com.lutiano.api.models.request.product;

/** {@code linkGroupToCurrentProducts}: when moving an add-on to another group, also offer that group on the products that had the old one. */
public record AddonRequest(String name, Long priceXaf, Integer sortOrder, Boolean active, String description, String groupId, Boolean linkGroupToCurrentProducts) {}
