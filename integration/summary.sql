-- Parameters: date, sample_only, pref, city, company_ids[], role, skill_id, contract, work, long_only.
-- Calculate all panels in one snapshot. Group skills only after deduplication by posting.
WITH f AS MATERIALIZED (
  SELECT * FROM job_analytics.filtered($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
), totals AS (
 SELECT CASE WHEN grouping(company_id)=0 THEN 'company'
             WHEN grouping(city_code)=0 THEN 'city'
             WHEN grouping(prefecture_code)=0 THEN 'pref'
             WHEN grouping(role_name)=0 THEN 'role' ELSE 'total' END AS dimension,
        coalesce(company_id,city_code,prefecture_code,role_name,'all') AS key,
        count(*) AS postings, count(DISTINCT company_id) AS firms,
        CASE WHEN count(open_seats)=count(*) THEN coalesce(sum(open_seats),0) END AS vacancies,
        count(*) FILTER(WHERE days_open>=60) AS long,
        100.0*count(*) FILTER(WHERE days_open>=60)/nullif(count(*),0) AS long_rate,
        round(avg(annual_min_man_yen)) AS salary
 FROM f GROUP BY GROUPING SETS ((),(prefecture_code),(city_code),(company_id),(role_name))
), skills AS (
 SELECT k.kind, k.id, k.name, count(*) AS count,
        100.0*count(*)/nullif((SELECT count(*) FROM f),0) AS rate
 FROM f JOIN job_analytics.snapshot_skill ss USING (as_of,posting_id)
 JOIN job_analytics.skill k ON k.id=ss.skill_id
 GROUP BY k.kind,k.id,k.name
)
SELECT jsonb_build_object(
  'groups',(SELECT jsonb_agg(t ORDER BY dimension,postings DESC,key) FROM totals t),
  'skills',coalesce((SELECT jsonb_agg(s ORDER BY count DESC,id) FROM skills s),'[]'::jsonb)
) AS result;
