-- The public website sends event requests to the same inbox. The sender has no account: user_id is null, requester_type is WEBSITE
-- and the contact columns say who to call back.
ALTER TABLE support_request
  MODIFY COLUMN user_id CHAR(36) NULL,
  ADD COLUMN contact_name VARCHAR(150) NULL,
  ADD COLUMN contact_phone VARCHAR(20) NULL,
  ADD COLUMN contact_email VARCHAR(190) NULL;
