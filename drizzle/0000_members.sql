CREATE TABLE IF NOT EXISTS member_accounts (
  owner_id TEXT PRIMARY KEY NOT NULL,
  company TEXT,
  engineer TEXT,
  active TEXT NOT NULL CHECK (active IN ('company','engineer')),
  revision TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((active = 'company' AND company IS NOT NULL) OR
         (active = 'engineer' AND engineer IS NOT NULL))
);
