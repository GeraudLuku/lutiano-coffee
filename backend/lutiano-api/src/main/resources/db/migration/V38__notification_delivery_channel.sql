-- Which channel carried each message: SMS (Hombee) or WHATSAPP (Meta Cloud API, used for one-time codes first).
-- Existing rows were all sent by SMS.
ALTER TABLE notification_delivery ADD COLUMN channel VARCHAR(10) NOT NULL DEFAULT 'SMS';
