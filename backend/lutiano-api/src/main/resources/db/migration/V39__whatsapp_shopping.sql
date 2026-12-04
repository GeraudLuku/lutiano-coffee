-- WhatsApp shopping (V1). Four kinds of data kept apart on purpose:
--  * whatsapp_conversation   navigation only (temporary; reset by the inactivity timeout, the cart is untouched)
--  * whatsapp_customer_link  who a WhatsApp number belongs to, and the terms/privacy acceptance behind it
--  * whatsapp_cart(_line)    the persistent cart, kept across timeouts and cleared only by checkout or an explicit action
--  * whatsapp_inbound_message / whatsapp_outbound_message   the webhook inbox (dedupe on wamid) and the outbox

CREATE TABLE whatsapp_conversation (
  id CHAR(36) PRIMARY KEY,
  wa_id VARCHAR(20) NOT NULL,
  language CHAR(2) NOT NULL DEFAULT 'fr',
  state VARCHAR(40) NOT NULL DEFAULT 'MAIN_MENU',
  nav LONGTEXT NULL,
  version INT NOT NULL DEFAULT 0,
  last_message_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_whatsapp_conversation_wa UNIQUE (wa_id)
);

CREATE TABLE whatsapp_customer_link (
  wa_id VARCHAR(20) PRIMARY KEY,
  customer_id CHAR(36) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  terms_version VARCHAR(20) NOT NULL,
  terms_accepted_at TIMESTAMP NOT NULL,
  privacy_version VARCHAR(20) NULL,
  privacy_accepted_at TIMESTAMP NULL,
  verified_at TIMESTAMP NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  revoked_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_whatsapp_link_customer FOREIGN KEY (customer_id) REFERENCES customer (id),
  INDEX idx_whatsapp_link_customer (customer_id)
);

CREATE TABLE whatsapp_cart (
  id CHAR(36) PRIMARY KEY,
  wa_id VARCHAR(20) NOT NULL,
  operation_id CHAR(36) NULL,
  checkout_key CHAR(32) NOT NULL,
  last_checkout_key CHAR(32) NULL,
  last_order_id CHAR(36) NULL,
  version INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_whatsapp_cart_wa UNIQUE (wa_id)
);

CREATE TABLE whatsapp_cart_line (
  id CHAR(36) PRIMARY KEY,
  cart_id CHAR(36) NOT NULL,
  line_key VARCHAR(300) NOT NULL,
  product_id CHAR(36) NOT NULL,
  quantity INT NOT NULL,
  seen_unit_xaf BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_whatsapp_cart_line_cart FOREIGN KEY (cart_id) REFERENCES whatsapp_cart (id) ON DELETE CASCADE,
  CONSTRAINT uq_whatsapp_cart_line_key UNIQUE (cart_id, line_key)
);

CREATE TABLE whatsapp_cart_line_addon (
  line_id CHAR(36) NOT NULL,
  addon_id CHAR(36) NOT NULL,
  PRIMARY KEY (line_id, addon_id),
  CONSTRAINT fk_whatsapp_cart_addon_line FOREIGN KEY (line_id) REFERENCES whatsapp_cart_line (id) ON DELETE CASCADE
);

CREATE TABLE whatsapp_inbound_message (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  wamid VARCHAR(128) NOT NULL,
  wa_id VARCHAR(20) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  payload TEXT NOT NULL,
  meta_ts BIGINT NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'RECEIVED',
  attempts INT NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  error VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_whatsapp_inbound_wamid UNIQUE (wamid),
  INDEX idx_whatsapp_inbound_due (status, next_attempt_at),
  INDEX idx_whatsapp_inbound_wa (wa_id, status)
);

CREATE TABLE whatsapp_outbound_message (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  wa_id VARCHAR(20) NOT NULL,
  conversation_id CHAR(36) NULL,
  message_type VARCHAR(20) NOT NULL,
  payload TEXT NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'PENDING',
  attempts INT NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  lease_until TIMESTAMP NULL,
  wamid VARCHAR(128) NULL,
  delivery_status VARCHAR(12) NULL,
  error_code VARCHAR(20) NULL,
  error VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_whatsapp_outbound_wamid UNIQUE (wamid),
  INDEX idx_whatsapp_outbound_due (status, next_attempt_at),
  INDEX idx_whatsapp_outbound_wa (wa_id, status)
);
