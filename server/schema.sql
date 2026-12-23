-- CodeLens PostgreSQL Schema
-- Automatically applied on server startup when connected to PostgreSQL

CREATE TABLE IF NOT EXISTS scenarios (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(32) UNIQUE NOT NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT DEFAULT '',
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('sorting', 'graph', 'bst', 'memory', 'sandbox')),
  algorithm VARCHAR(64) NOT NULL,
  code TEXT NOT NULL,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  views INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_slug ON scenarios (slug);
CREATE INDEX IF NOT EXISTS idx_scenarios_mode ON scenarios (mode);
CREATE INDEX IF NOT EXISTS idx_scenarios_created_at ON scenarios (created_at DESC);
