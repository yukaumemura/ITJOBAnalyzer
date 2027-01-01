CREATE TABLE users (
  owner_id TEXT PRIMARY KEY NOT NULL,
  revision TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE applicants (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE interviews (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE expense_applications (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE routes (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE transportation_expenses (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE attachments (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE application_reviews (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE payments (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE staffing_companies (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE notifications (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE audit_logs (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
CREATE TABLE transportation_types (
  owner_id TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(owner_id, record_key)
);
