package com.lutiano.api.models.request.product;

/** {@code maxSelect} null means no limit. A group is required when {@code minSelect} is at least 1. */
public record AddonGroupRequest(String name, String description, Integer minSelect, Integer maxSelect, String defaultAddonId, Integer sortOrder, Boolean active) {}
