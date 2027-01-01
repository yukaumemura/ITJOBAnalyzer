import { createIndex, credentials, rank } from '../public/status-model.js'
// Optional integration test in an isolated in-memory database.
// Pass an absolute path to a node_modules directory containing matching PGlite + PostGIS builds.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { createSample, analysis, skillStats, skills, dateAt } from '../public/model.js'
const require = createRequire(import.meta.url)
const local = process.argv[2] ? process.argv[2] + '/' : ''
const { PGlite } = require(local + '@electric-sql/pglite')
const { postgis } = require(local + '@electric-sql/pglite-postgis')
const db = new PGlite({ extensions: { postgis } })
const file = (p) => readFileSync(p, 'utf8')
const data = createSample(JSON.parse(file('public/map/areas.json')))
const month = '2026-11',
  f = { city: '23211', pref: '23' }
const base = analysis(data, f, month)
const sql = file('integration/summary.sql')
const city = JSON.parse(file('public/map/23.json')).features.find((t) => t.id === f.city)
const asOf = dateAt(base.day)
const project = (values) => JSON.stringify(values)
try {
  await db.exec(file('integration/schema.sql'))
  await db.exec("INSERT INTO job_analytics.prefecture (code,name) VALUES ('23','愛知県')")
  await db.query(
    "INSERT INTO job_analytics.municipality(code,name,covered,boundary) VALUES ('23211','豊田市',true,ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON($1::text),4326)))",
    [project(city.geometry)],
  )
  const shape = await db.query(
    'SELECT ST_SRID(boundary) AS srid, ST_Area(boundary)>0 AS positive FROM job_analytics.municipality',
  )
  assert.equal(shape.rows[0].srid, 4326)
  assert.ok(shape.rows[0].positive)
  await db.query(
    'INSERT INTO job_analytics.company SELECT id,name FROM jsonb_to_recordset($1::jsonb) s(id text,name text)',
    [project(data.companies)],
  )
  await db.query(
    'INSERT INTO job_analytics.skill SELECT * FROM jsonb_to_recordset($1::jsonb) s(id text,name text,kind text)',
    [project(skills)],
  )
  const rows = project(base.rows.map((j) => ({ ...j, published: dateAt(j.from) })))
  await db.query(
    "INSERT INTO job_analytics.posting SELECT id,company,'sample',id,published,true FROM jsonb_to_recordset($1::jsonb) s(id text,company text,published date)",
    [rows],
  )
  await db.query(
    'INSERT INTO job_analytics.snapshot SELECT $2::date,id,city,title,role,contract,work,seats,salary FROM jsonb_to_recordset($1::jsonb) s(id text,city text,title text,role text,contract text,work text,seats int,salary int)',
    [rows, asOf],
  )
  await db.query(
    'INSERT INTO job_analytics.snapshot_skill SELECT $2::date,id,unnest(skills) FROM jsonb_to_recordset($1::jsonb) s(id text,skills text[])',
    [rows, asOf],
  )
  for (const partial of [
    {},
    { company: 'C007' },
    { company: 'C007', skill: 'fastapi' },
    { role: '組み込み', age: '60日以上' },
    { company: 'missing' },
  ]) {
    const args = [
      asOf,
      true,
      f.pref,
      f.city,
      partial.company ? [partial.company] : null,
      partial.role ?? null,
      partial.skill ?? null,
      null,
      null,
      partial.age ? true : null,
    ]
    const result = (await db.query(sql, args)).rows[0].result
    const a = analysis(data, { ...f, ...partial }, month)
    const total = result.groups.find((r) => r.dimension === 'total')
    for (const metric of ['postings', 'firms', 'vacancies', 'long', 'salary'])
      assert.equal(total[metric], a.summary[metric])
    assert.equal(total.long_rate?.toFixed(5), a.summary.longRate?.toFixed(5))
    for (const stat of skillStats(a.rows))
      assert.equal(result.skills.find((r) => r.id === stat.id).count, stat.count)
    console.log('OK', partial, total.postings)
  }
  await db.exec(file('integration/status-schema.sql'))
  const index = createIndex(data)
  const enriched = base.rows.map((j) => index.enrich(j))
  const jobs = project(enriched.map((j) => ({ ...j, site_id: j.siteId })))
  await db.query(
    'INSERT INTO job_analytics.worksite (id,company_id,city_code,name) SELECT DISTINCT site_id,company,city,site FROM jsonb_to_recordset($1::jsonb) s(site_id text,company text,city text,site text)',
    [jobs],
  )
  await db.query(
    'INSERT INTO job_analytics.assignment (as_of,posting_id,company_id,city_code,site_id,department) SELECT $2::date,id,company,city,site_id,dept FROM jsonb_to_recordset($1::jsonb) s(id text,company text,city text,site_id text,dept text)',
    [jobs, asOf],
  )
  await db.query(
    'INSERT INTO job_analytics.credential SELECT id,name,type FROM jsonb_to_recordset($1::jsonb) s(id text,name text,type text)',
    [project(credentials)],
  )
  for (const level of ['must', 'nice']) {
    await db.query(
      `INSERT INTO job_analytics.requirement SELECT $2::date,id,unnest(${level}),$3 FROM jsonb_to_recordset($1::jsonb) s(id text,must text[],nice text[])`,
      [jobs, asOf, level],
    )
  }
  const docs = (await db.query('SELECT * FROM job_analytics.status_document')).rows
  assert.equal(docs.length, base.rows.length)
  for (const row of docs) {
    const j = enriched.find((t) => t.id === row.posting_id)
    assert.deepEqual(row.required_ids, [...j.must].sort())
    assert.deepEqual(row.preferred_ids, [...j.nice].sort())
  }
  for (const partial of [
    {},
    { siteId: 'C007-23211-0' },
    { siteId: 'C007-23211-0', dept: '生産技術部' },
    { siteId: 'absent' },
  ]) {
    const args = [
      asOf,
      true,
      f.pref,
      f.city,
      ['C007'],
      null,
      null,
      null,
      null,
      null,
      partial.siteId ?? null,
      partial.dept ?? null,
    ]
    const result = (await db.query(file('integration/status.sql'), args)).rows[0].result
    const a = index.query({ ...f, company: 'C007', ...partial }, month)
    for (const m of ['postings', 'vacancies', 'long']) assert.equal(result[m], a.summary[m])
    const ranked = ['資格', '免許'].flatMap((type) => rank(a.rows, type))
    assert.equal(result.credentials.length, ranked.length)
    for (const { id, must, nice, total } of ranked) {
      const stat = result.credentials.find((x) => x.id === id)
      assert.deepEqual([stat.must, stat.nice, stat.total], [must, nice, total])
    }
    assert.equal(
      result.matrix.reduce((t, v) => t + v.postings, 0),
      a.rows.reduce((t, j) => t + j.skills.length, 0),
    )
    for (const m of result.matrix)
      assert.equal(
        m.postings,
        a.rows.filter((j) => j.dept === m.department && j.skills.includes(m.skill_id)).length,
      )
    console.log('OK status', partial, result.postings)
  }
} finally {
  await db.close()
}
