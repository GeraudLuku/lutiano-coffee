-- The version of the terms the customer accepted (the text is identified by this value), next to terms_accepted_at.
ALTER TABLE customer ADD COLUMN terms_version VARCHAR(20) NULL;
