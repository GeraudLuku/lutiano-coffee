-- The language the admin web is shown in. NULL until the person chooses one, so the browser language decides first.
-- The existing "language" column stays the language of the messages sent to the person (SMS and notifications).
ALTER TABLE staff_user ADD COLUMN ui_language CHAR(2) NULL;
