package com.lutiano.api.entity;

/**
 * An active add-on group linked to a product, with its selection rules. {@code maxSelect} null means no limit;
 * {@code defaultAddonId} is set only when that add-on is still active and free.
 */
public record AddonGroupRule(String id, String name, int minSelect, Integer maxSelect, String defaultAddonId) {
  public boolean required() { return minSelect >= 1; }
}
