CREATE TABLE IF NOT EXISTS dispatch_workspaces (
  owner_id TEXT PRIMARY KEY NOT NULL,
  revision TEXT NOT NULL,
  content TEXT NOT NULL CHECK (json_valid(content)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
