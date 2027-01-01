-- Apply after schema.sql in a new test schema. No applicant data.
BEGIN;
CREATE TABLE job_analytics.worksite (
  id text PRIMARY KEY, company_id text NOT NULL REFERENCES job_analytics.company,
  city_code text NOT NULL REFERENCES job_analytics.municipality,
  name text NOT NULL, location geometry(Point,4326),
  UNIQUE(id,company_id,city_code)
);
CREATE INDEX worksite_geo ON job_analytics.worksite USING gist(location);
CREATE INDEX worksite_city ON job_analytics.worksite(company_id,city_code);
ALTER TABLE job_analytics.posting ADD UNIQUE(id,company_id);
ALTER TABLE job_analytics.snapshot ADD UNIQUE(as_of,posting_id,city_code);
CREATE TABLE job_analytics.assignment (
  as_of date NOT NULL, posting_id text NOT NULL, company_id text NOT NULL,
  city_code text NOT NULL, site_id text, department text, shift_type text,
  agency_id text REFERENCES job_analytics.company,
  min_years integer CHECK(min_years>=0), relocation boolean,
  primary_skill_id text REFERENCES job_analytics.skill,
  overtime_hours integer CHECK(overtime_hours>=0), training text,
  target_date date, assigned_count integer CHECK(assigned_count>=0),
  PRIMARY KEY(as_of,posting_id),
  FOREIGN KEY(as_of,posting_id,city_code) REFERENCES job_analytics.snapshot(as_of,posting_id,city_code) ON DELETE CASCADE,
  FOREIGN KEY(posting_id,company_id) REFERENCES job_analytics.posting(id,company_id),
  FOREIGN KEY(site_id,company_id,city_code) REFERENCES job_analytics.worksite(id,company_id,city_code)
);
CREATE INDEX assignment_lookup ON job_analytics.assignment(as_of,site_id,department);
CREATE TABLE job_analytics.credential (
  id text PRIMARY KEY, name text NOT NULL UNIQUE,
  kind text NOT NULL CHECK(kind IN ('資格','免許'))
);
CREATE TABLE job_analytics.requirement (
  as_of date NOT NULL, posting_id text NOT NULL,
  credential_id text NOT NULL REFERENCES job_analytics.credential,
  level text NOT NULL CHECK(level IN ('must','nice')),
  PRIMARY KEY(as_of,posting_id,credential_id),
  FOREIGN KEY(as_of,posting_id) REFERENCES job_analytics.snapshot ON DELETE CASCADE
);
CREATE INDEX requirement_lookup ON job_analytics.requirement(as_of,credential_id,level);
CREATE VIEW job_analytics.status_document AS
 SELECT d.*,a.site_id,w.name AS site_name,a.department,a.shift_type,
   ARRAY(SELECT c.name FROM job_analytics.requirement r JOIN job_analytics.credential c ON c.id=r.credential_id
      WHERE (r.as_of,r.posting_id)=(d.as_of,d.posting_id) ORDER BY c.name) AS credential_names,
   ARRAY(SELECT credential_id FROM job_analytics.requirement r
      WHERE (r.as_of,r.posting_id)=(d.as_of,d.posting_id) AND r.level='must' ORDER BY credential_id) AS required_ids,
   ARRAY(SELECT credential_id FROM job_analytics.requirement r
      WHERE (r.as_of,r.posting_id)=(d.as_of,d.posting_id) AND r.level='nice' ORDER BY credential_id) AS preferred_ids
 FROM job_analytics.job_document d
 LEFT JOIN job_analytics.assignment a USING(as_of,posting_id)
 LEFT JOIN job_analytics.worksite w ON w.id=a.site_id;
COMMIT;
