-- ReWear core persistence used by the backend services.
CREATE TABLE IF NOT EXISTS rewear_state (
  namespace VARCHAR(48) NOT NULL,
  id VARCHAR(128) NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (namespace, id)
);
CREATE INDEX IF NOT EXISTS rewear_state_namespace_position_idx
  ON rewear_state(namespace, position);

-- Relational core tables provide canonical account and listing records.
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  university VARCHAR(160),
  is_student_verified BOOLEAN NOT NULL DEFAULT FALSE,
  swap_credit_balance INTEGER NOT NULL DEFAULT 0,
  reputation_score NUMERIC(3,2) NOT NULL DEFAULT 0,
  password_hash TEXT,
  role VARCHAR(24) NOT NULL DEFAULT 'student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(24) NOT NULL DEFAULT 'student';
CREATE TABLE IF NOT EXISTS listings (
  id VARCHAR(64) PRIMARY KEY,
  seller_id VARCHAR(64) NOT NULL,
  title VARCHAR(200) NOT NULL,
  status VARCHAR(24) NOT NULL,
  sale_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  listing_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS listings_status_idx ON listings(status);
