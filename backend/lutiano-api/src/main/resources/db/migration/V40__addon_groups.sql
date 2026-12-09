-- Add-on groups: a named set of add-ons with selection rules, linked to products as a whole.
CREATE TABLE addon_group (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  min_select INT NOT NULL DEFAULT 0,
  max_select INT NULL,
  default_addon_id CHAR(36) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE product_addon_group (
  product_id CHAR(36) NOT NULL,
  group_id CHAR(36) NOT NULL,
  PRIMARY KEY (product_id, group_id)
);

-- Every existing add-on gets its own group (same id), so each product keeps exactly the add-ons it offered.
ALTER TABLE addon ADD COLUMN group_id CHAR(36) NULL, ADD INDEX idx_addon_group (group_id);
INSERT INTO addon_group (id, name, description, min_select, max_select, default_addon_id, sort_order, active, created_at)
  SELECT id, name, NULL, 0, NULL, NULL, sort_order, active, created_at FROM addon;
UPDATE addon SET group_id = id;
ALTER TABLE addon MODIFY group_id CHAR(36) NOT NULL;
INSERT INTO product_addon_group (product_id, group_id) SELECT product_id, addon_id FROM product_addon;
