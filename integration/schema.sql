-- Reference for a new schema. Run separately from the static prototype.
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA job_analytics;
CREATE TABLE job_analytics.prefecture (
  code text PRIMARY KEY CHECK (code ~ '^[0-9]{2}$'),
  name text NOT NULL,
  boundary geometry(MultiPolygon,4326)
);
CREATE TABLE job_analytics.municipality (
  code text PRIMARY KEY CHECK (code ~ '^[0-9]{5}$'),
  prefecture_code text GENERATED ALWAYS AS (left(code,2)) STORED REFERENCES job_analytics.prefecture(code),
  name text NOT NULL,
  boundary geometry(MultiPolygon,4326),
  covered boolean NOT NULL DEFAULT false
);
CREATE INDEX municipality_geom ON job_analytics.municipality USING gist(boundary);
CREATE INDEX municipality_pref ON job_analytics.municipality(prefecture_code);
CREATE TABLE job_analytics.company (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE job_analytics.skill (
  id text PRIMARY KEY, name text UNIQUE NOT NULL,
  kind text NOT NULL CHECK (kind IN ('language','framework'))
);
-- One canonical vacancy notice per source key. Do not count link-table rows as jobs.
CREATE TABLE job_analytics.posting (
  id text PRIMARY KEY, company_id text NOT NULL REFERENCES job_analytics.company(id),
  source_name text NOT NULL, source_key text NOT NULL, published_on date NOT NULL,
  is_sample boolean NOT NULL, UNIQUE(source_name,source_key)
);
-- One version of the open posting per observation date. Observations capture
-- the remaining advertised headcount and requirements effective on that date.
CREATE TABLE job_analytics.snapshot (
  as_of date NOT NULL, posting_id text NOT NULL REFERENCES job_analytics.posting(id),
  city_code text NOT NULL REFERENCES job_analytics.municipality(code),
  title text NOT NULL, role_name text NOT NULL, contract_type text NOT NULL,
  work_style text NOT NULL, open_seats integer CHECK(open_seats>0),
  annual_min_man_yen integer CHECK(annual_min_man_yen>=0),
  PRIMARY KEY(as_of,posting_id)
);
CREATE INDEX snapshot_location ON job_analytics.snapshot(city_code,as_of,role_name);
CREATE INDEX posting_company ON job_analytics.posting(company_id);
CREATE TABLE job_analytics.snapshot_skill (
  as_of date NOT NULL, posting_id text NOT NULL, skill_id text NOT NULL REFERENCES job_analytics.skill(id),
  PRIMARY KEY(as_of,posting_id,skill_id),
  FOREIGN KEY(as_of,posting_id) REFERENCES job_analytics.snapshot(as_of,posting_id) ON DELETE CASCADE
);
CREATE INDEX skill_lookup ON job_analytics.snapshot_skill(skill_id,as_of,posting_id);
CREATE VIEW job_analytics.job_document AS
 SELECT to_char(s.as_of,'YYYYMMDD')||'_'||p.id AS document_id,
   s.as_of,p.id AS posting_id,p.is_sample,p.published_on,p.company_id,c.name AS company_name,
   m.prefecture_code,r.name AS prefecture_name,s.city_code,m.name AS city_name,s.title,
   s.role_name,s.contract_type,s.work_style,s.open_seats,s.annual_min_man_yen,
   s.as_of - p.published_on + 1 AS days_open,
   ARRAY(SELECT x.skill_id FROM job_analytics.snapshot_skill x
         WHERE x.posting_id=p.id AND x.as_of=s.as_of ORDER BY x.skill_id) AS skill_ids,
   ARRAY(SELECT k.name FROM job_analytics.snapshot_skill x JOIN job_analytics.skill k ON k.id=x.skill_id
         WHERE x.posting_id=p.id AND x.as_of=s.as_of ORDER BY x.skill_id) AS skill_names
 FROM job_analytics.snapshot s JOIN job_analytics.posting p ON p.id=s.posting_id
 JOIN job_analytics.company c ON c.id=p.company_id
 JOIN job_analytics.municipality m ON m.code=s.city_code
 JOIN job_analytics.prefecture r ON r.code=m.prefecture_code
 WHERE p.published_on<=s.as_of;
-- Keep unmatched companies when displaying a comparison by joining requested ids in the API.
CREATE FUNCTION job_analytics.filtered(
  at_date date, sample_only boolean, pref text DEFAULT NULL, city text DEFAULT NULL,
  companies text[] DEFAULT NULL, role_filter text DEFAULT NULL, skill_filter text DEFAULT NULL,
  employment text DEFAULT NULL, work_filter text DEFAULT NULL, long_only boolean DEFAULT NULL)
RETURNS SETOF job_analytics.job_document LANGUAGE sql STABLE AS $$
 SELECT d.* FROM job_analytics.job_document d
 WHERE d.as_of=at_date AND d.is_sample=sample_only
   AND (pref IS NULL OR d.prefecture_code=pref)
   AND (city IS NULL OR d.city_code=city)
   AND (companies IS NULL OR d.company_id=ANY(companies))
   AND (role_filter IS NULL OR d.role_name=role_filter)
   AND (skill_filter IS NULL OR skill_filter=ANY(d.skill_ids))
   AND (employment IS NULL OR d.contract_type=employment)
   AND (work_filter IS NULL OR d.work_style=work_filter)
   AND (long_only IS NULL OR (d.days_open>=60)=long_only)
$$;
COMMIT;
