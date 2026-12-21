-- Member 2 - Feature 10: lookbooks now belong to the signed-in demonstration login (an email),
-- like the wishlist and feed, instead of one fixed demo owner. Emails can be up to 254
-- characters, so the owner limit set in m2_001 (100) is widened to match m2_002.
--
-- Non-destructive and repeatable: only the length check is replaced; no rows change.
-- Lookbooks saved earlier under the old fixed owner ("demo_buyer_m2") stay in the table but
-- no signed-in user sees them.
-- Run with:  node scripts/member2-migrate.js

BEGIN;

ALTER TABLE m2_lookbooks DROP CONSTRAINT IF EXISTS m2_lookbooks_owner_id_check;
ALTER TABLE m2_lookbooks ADD CONSTRAINT m2_lookbooks_owner_id_check CHECK (length(owner_id) BETWEEN 1 AND 254);

INSERT INTO m2_schema_migrations (version) VALUES ('m2_003_lookbook_owner') ON CONFLICT (version) DO NOTHING;

COMMIT;
