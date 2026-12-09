-- What kind of place a sales location is, for the Customer app's Café and Restaurant filters. Existing rows: the two demo locations
-- are coffee places; the rest stay OTHER until an admin sets them.
ALTER TABLE operation ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT 'OTHER';
UPDATE operation SET category = 'CAFE' WHERE id IN ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002');

-- Locations with no opening hours yet get 07:00 to 20:00 every day (weekday 1 = Monday ... 7 = Sunday). Locations that already have
-- hours keep them. Without hours a location counts as always open, so this makes the Closed status and "Opens at" text reachable.
INSERT INTO operation_hours (operation_id, weekday, opens, closes)
SELECT o.id, d.weekday, '07:00:00', '20:00:00'
FROM operation o
CROSS JOIN (SELECT 1 AS weekday UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7) d
WHERE NOT EXISTS (SELECT 1 FROM operation_hours h WHERE h.operation_id = o.id);
