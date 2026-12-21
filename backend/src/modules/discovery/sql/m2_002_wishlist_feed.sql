-- Member 2 - Feature 8 (Personalized Feed) and Feature 9 (Wishlist & Alerts).
--
-- Non-destructive and repeatable, like m2_001_lookbooks.sql.
-- Run with:  node scripts/member2-migrate.js   (reads M2_DATABASE_URL or DATABASE_URL)
--
-- listing_id is intentionally NOT a foreign key: listings live in Member 1's module
-- (currently in memory) and may be sold or removed.

BEGIN;

-- Feature 9 ------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS m2_wishlist_items (
  owner_id             TEXT NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 254),
  listing_id           TEXT NOT NULL CHECK (length(listing_id) BETWEEN 1 AND 100),
  snapshot             JSONB NOT NULL,  -- garment details when it was saved
  last_seen            JSONB NOT NULL,  -- availability and prices at the last alert check
  notify_price_drop    BOOLEAN NOT NULL DEFAULT TRUE,
  notify_availability  BOOLEAN NOT NULL DEFAULT TRUE,
  target_mode          TEXT CHECK (target_mode IN ('buy', 'rent', 'swap')),
  target_amount        NUMERIC(12, 2) CHECK (target_amount > 0),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, listing_id),
  CHECK ((target_mode IS NULL) = (target_amount IS NULL))
);

CREATE TABLE IF NOT EXISTS m2_wishlist_alerts (
  id          UUID PRIMARY KEY,
  owner_id    TEXT NOT NULL,
  listing_id  TEXT NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('PRICE_DROP', 'TARGET_REACHED', 'BACK_AVAILABLE', 'RESERVED', 'UNAVAILABLE', 'REMOVED')),
  details     JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at     TIMESTAMPTZ,
  -- Removing a garment from the wishlist also removes its alerts.
  FOREIGN KEY (owner_id, listing_id) REFERENCES m2_wishlist_items (owner_id, listing_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS m2_wishlist_alerts_owner_idx ON m2_wishlist_alerts (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS m2_wishlist_alerts_item_idx ON m2_wishlist_alerts (owner_id, listing_id);

-- Feature 8 ------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS m2_feed_preferences (
  owner_id    TEXT PRIMARY KEY CHECK (length(owner_id) BETWEEN 1 AND 254),
  categories  TEXT[] NOT NULL DEFAULT '{}',
  sizes       TEXT[] NOT NULL DEFAULT '{}',
  modes       TEXT[] NOT NULL DEFAULT '{}',
  max_price   NUMERIC(12, 2) CHECK (max_price > 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS m2_feed_interactions (
  owner_id    TEXT NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 254),
  listing_id  TEXT NOT NULL CHECK (length(listing_id) BETWEEN 1 AND 100),
  type        TEXT NOT NULL CHECK (type IN ('checkout', 'swap', 'outfit')),
  count       INTEGER NOT NULL DEFAULT 1 CHECK (count > 0),
  last_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, listing_id, type)
);

CREATE TABLE IF NOT EXISTS m2_feed_hidden (
  owner_id    TEXT NOT NULL CHECK (length(owner_id) BETWEEN 1 AND 254),
  listing_id  TEXT NOT NULL CHECK (length(listing_id) BETWEEN 1 AND 100),
  hidden_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, listing_id)
);

INSERT INTO m2_schema_migrations (version) VALUES ('m2_002_wishlist_feed') ON CONFLICT (version) DO NOTHING;

COMMIT;
