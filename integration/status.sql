-- Same 10 positional parameters as summary.sql plus site ID and department.
WITH scoped AS MATERIALIZED (
  SELECT j.as_of,j.posting_id,j.open_seats,j.days_open,a.site_id,a.department
  FROM job_analytics.filtered($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) j
  LEFT JOIN job_analytics.assignment a USING(as_of,posting_id)
  WHERE ($11::text IS NULL OR a.site_id=$11) AND ($12::text IS NULL OR a.department=$12)
), awards AS (
  SELECT c.id,c.name,c.kind,
    count(*) FILTER(WHERE r.level='must') AS must,
    count(*) FILTER(WHERE r.level='nice') AS nice,
    count(*) AS total
  FROM scoped s JOIN job_analytics.requirement r USING(as_of,posting_id)
  JOIN job_analytics.credential c ON c.id=r.credential_id
  GROUP BY c.id
), skill_matrix AS (
  SELECT s.department,sk.skill_id,count(*) AS postings
  FROM scoped s JOIN job_analytics.snapshot_skill sk USING(as_of,posting_id)
  GROUP BY s.department,sk.skill_id
)
SELECT jsonb_build_object(
  'postings',count(*),
  'vacancies',CASE WHEN count(open_seats)=count(*) THEN coalesce(sum(open_seats),0) END,
  'long',count(*) FILTER(WHERE days_open>=60),
  'credentials',coalesce((SELECT jsonb_agg(a ORDER BY total DESC,must DESC,id) FROM awards a),'[]'::jsonb),
  'matrix',coalesce((SELECT jsonb_agg(m ORDER BY department,skill_id) FROM skill_matrix m),'[]'::jsonb)
) AS result FROM scoped;
