-- Optional PostgreSQL reference after schema.sql and status-schema.sql.
-- This file is not a Sites migration. No data import or sample generator.
BEGIN;
CREATE TABLE job_analytics.entry_requirements (
  as_of date NOT NULL,
  posting_id text NOT NULL,
  graduate_open boolean,
  midcareer_open boolean,
  industry_code text,
  industry_experience_required boolean,
  starter_task text,
  basic_knowledge text,
  working_language text,
  training_language text,
  residency_support boolean,
  evidence_reference text NOT NULL,
  checked_on date NOT NULL,
  PRIMARY KEY (as_of,posting_id),
  FOREIGN KEY (as_of,posting_id) REFERENCES job_analytics.assignment(as_of,posting_id)
);
-- One recruitment round per posting ID and track. The final observation
-- supplies vacancy attributes. Aggregates are never joined to a live cartesian
-- set of monthly snapshots, credentials or skill rows.
CREATE TABLE job_analytics.entry_round (
  posting_id text NOT NULL,
  track text NOT NULL CHECK (track IN ('graduate','midcareer')),
  as_of date NOT NULL,
  closed_on date NOT NULL CHECK (closed_on > as_of),
  finalized_on date NOT NULL CHECK (finalized_on >= closed_on),
  PRIMARY KEY(posting_id,track),
  FOREIGN KEY(as_of,posting_id) REFERENCES job_analytics.entry_requirements(as_of,posting_id)
);
CREATE INDEX entry_closed ON job_analytics.entry_round(track,closed_on,finalized_on);
-- Aggregate only. Split by role/industry experience at application independently
-- of the vacancy's requirements. Unknown values are neither "no" nor "yes".
CREATE TABLE job_analytics.entry_outcome (
  posting_id text NOT NULL,
  track text NOT NULL,
  role_experience text NOT NULL CHECK (role_experience IN ('none','prior','unknown')),
  industry_experience text NOT NULL CHECK (industry_experience IN ('none','prior','unknown')),
  age_band text NOT NULL CHECK (age_band IN ('u25','25-29','30-39','40-49','50+','unknown')),
  gender_group text NOT NULL CHECK (gender_group IN ('female','male','other','unknown')),
  applications integer NOT NULL,
  interviews integer NOT NULL,
  offers integer NOT NULL,
  starts integer NOT NULL,
  PRIMARY KEY(posting_id,track,role_experience,industry_experience,age_band,gender_group),
  FOREIGN KEY(posting_id,track) REFERENCES job_analytics.entry_round(posting_id,track),
  CHECK (applications >= interviews AND interviews >= offers AND offers >= starts AND starts >= 0)
);
-- No direct public or search-index access to small cross-tabs.
REVOKE ALL ON job_analytics.entry_round, job_analytics.entry_outcome FROM PUBLIC;
COMMIT;
