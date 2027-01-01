-- Optional production extension after integration/schema.sql. No connection from the demo.
BEGIN;
CREATE TABLE job_analytics.region_source (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 source_kind text NOT NULL CHECK (source_kind IN ('求人票','企業公式サイト','e-Stat','自治体公開データ','派遣元企業登録情報','派遣先企業登録情報','エンジニアアンケート','AIによる集計・分析','架空データ')),
 uri text, acquired_on date NOT NULL, updated_at timestamptz NOT NULL,
 confidence numeric(4,3) CHECK (confidence BETWEEN 0 AND 1),
 evidence text NOT NULL CHECK (evidence IN ('公式情報','企業申告','アンケート','推定','未確認','サンプルデータ')),
 visibility text NOT NULL CHECK (visibility IN ('公開','企業限定','取引先限定','所有者限定')),
 is_sample boolean NOT NULL,
 CHECK (NOT is_sample OR evidence='サンプルデータ')
);
CREATE TABLE job_analytics.region_measure (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 area_code text NOT NULL CHECK(area_code ~ '^(jp|[0-9]{2}|[0-9]{5})$'),
 window_start date NOT NULL, window_end date NOT NULL CHECK (window_end>=window_start),
 metric text NOT NULL, dimensions jsonb NOT NULL DEFAULT '{}',
 source_id bigint NOT NULL REFERENCES job_analytics.region_source(id),
 sample_size bigint NOT NULL CHECK(sample_size>=0),
 unit text NOT NULL, value numeric, method text NOT NULL,
 series text NOT NULL CHECK(series IN ('観測','推計','予測')),
 UNIQUE(area_code,window_start,window_end,metric,dimensions,source_id,series)
);
CREATE TABLE job_analytics.atlas_project (
 id text PRIMARY KEY, end_industry text, system_name text, engineering_domain text,
 worksite geometry(Point,4326), origin_id bigint NOT NULL REFERENCES job_analytics.region_source(id)
);
CREATE INDEX atlas_worksite_idx ON job_analytics.atlas_project USING gist(worksite);
CREATE TABLE job_analytics.atlas_listing (
 as_of date NOT NULL, posting_id text NOT NULL, issuer_industry text,
 project_id text REFERENCES job_analytics.atlas_project(id),
 PRIMARY KEY(as_of,posting_id),
 FOREIGN KEY(as_of,posting_id) REFERENCES job_analytics.snapshot(as_of,posting_id)
);
-- One recruitment plan per project and date. Do not sum the same seats across repeated postings.
CREATE TABLE job_analytics.atlas_plan (
 project_id text NOT NULL REFERENCES job_analytics.atlas_project(id), as_of date NOT NULL,
 target integer NOT NULL CHECK(target>0), secured integer CHECK(secured BETWEEN 0 AND target),
 dispatch integer CHECK(dispatch>=0), freelance integer CHECK(freelance>=0),
 dispatch_priority smallint CHECK(dispatch_priority BETWEEN 0 AND 5),
 freelance_priority smallint CHECK(freelance_priority BETWEEN 0 AND 5),
 start_on date, expires_on date, recruitment_reason text, project_status text,
 source_id bigint NOT NULL REFERENCES job_analytics.region_source(id),
 PRIMARY KEY(project_id,as_of), CHECK(dispatch+freelance<=target)
);
CREATE TABLE job_analytics.atlas_delivery (
 project_id text NOT NULL REFERENCES job_analytics.atlas_project(id),
 as_of date NOT NULL, delay_days int, major_incident boolean,
 source_id bigint NOT NULL REFERENCES job_analytics.region_source(id),
 PRIMARY KEY(project_id,as_of)
);
CREATE TABLE job_analytics.atlas_private_contract (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 project_id text NOT NULL REFERENCES job_analytics.atlas_project(id),
 buyer text NOT NULL REFERENCES job_analytics.company(id),
 supplier text NOT NULL REFERENCES job_analytics.company(id),
 monthly_yen integer CHECK(monthly_yen>=0), start_on date, end_on date,
 source_id bigint NOT NULL REFERENCES job_analytics.region_source(id),
 CHECK(buyer<>supplier),CHECK(start_on<=end_on)
);
-- Deny by default. Add company membership policies before consenting to any API read.
ALTER TABLE job_analytics.atlas_private_contract ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_analytics.atlas_private_contract FORCE ROW LEVEL SECURITY;
REVOKE ALL ON job_analytics.atlas_private_contract FROM PUBLIC;
CREATE INDEX atlas_region_period ON job_analytics.region_measure(area_code,window_end,metric);
COMMIT;
