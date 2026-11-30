-- The platform is now "Business OS" for a group of businesses, so the business name drops the product word.
-- Only the seeded value changes; a name an administrator has already edited is left alone.
UPDATE business_info SET name = 'LUTIANO' WHERE id = 1 AND name = 'LUTIANO Coffee';
