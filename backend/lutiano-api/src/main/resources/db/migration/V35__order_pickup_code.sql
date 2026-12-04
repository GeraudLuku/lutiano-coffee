-- A four-digit code the customer gets when the order is placed and shows at the counter. The seller types it to hand the order over,
-- so the right person collects it. Orders placed before this change and still open get a code now; closed ones keep none, and their
-- hand-over needs no code.
ALTER TABLE customer_order
  ADD COLUMN pickup_code CHAR(4) NULL,
  ADD COLUMN pickup_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN pickup_override_reason VARCHAR(200) NULL;
UPDATE customer_order SET pickup_code = LPAD(FLOOR(RAND() * 10000), 4, '0') WHERE status IN ('PLACED', 'ACCEPTED', 'READY');
