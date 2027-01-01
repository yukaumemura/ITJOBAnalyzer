import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import {
  months,
  skills,
  skillStats,
  analysis,
  createSample,
  breakdown,
  summarize,
  snapshot,
  endOf,
  dateAt,
} from '../public/model.js'

const read = (id) => JSON.parse(readFileSync(new URL('../public/map/' + id + '.json', import.meta.url)))
const data = createSample(read('areas'))
const run = (f = {}, month = months[0]) => analysis(data, f, month)
const national = run()
test('GeoJSON ids match every sample location, including designated cities', () => {
  const prefIds = read('jp').features.map((v) => v.id)
  assert.equal(new Set(prefIds).size, 47)
  const areas = new Map(prefIds.map((id) => [id, read(id).features]))
  assert.equal(data.cities.length, 162)
  for (const c of data.cities) {
    const feature = areas.get(c.pref).find((f) => f.id === c.id)
    assert.equal(feature.properties.name, c.name)
    assert.ok(feature.geometry.coordinates.length > 0)
    assert.ok(c.id.startsWith(c.pref))
  }
  for (const city of data.cities) assert.ok(national.rows.some((j) => j.city === city.id))
})
test('unique posting ids and skills, complete history, no predicted probability', () => {
  assert.equal(new Set(data.postings.map((j) => j.id)).size, data.postings.length)
  assert.equal(new Set(data.companies.map((j) => j.name)).size, data.companies.length)
  for (const j of data.postings) {
    assert.equal(new Set(j.skills).size, j.skills.length)
    assert.ok(j.until > j.from && j.seats > 0)
    assert.ok(!('probability' in j))
  }
  assert.ok(run({}, months.at(-1)).history.every((s) => s.postings > 0))
  assert.equal(dateAt(endOf('2026-02')), '2026-02-28')
  assert.equal(dateAt(endOf('2026-06', -11)), '2025-07-31')
})
test('same KPI totals from region, firm and role rollups for all 6 months', () => {
  for (const m of months) {
    const a = run({}, m),
      s = a.summary
    assert.ok(s.postings < s.vacancies)
    for (const key of ['pref', 'city', 'role', 'company']) {
      const groups = breakdown(a.rows, a.day, key)
      for (const measure of ['postings', 'vacancies', 'long'])
        assert.equal(
          groups.reduce((acc, x) => acc + x[measure], 0),
          s[measure],
        )
    }
    assert.equal(s.firms, a.firms.length)
  }
})
test('nation → Aichi → Toyota → company → FastAPI. Compare group with independent slice', () => {
  const pref = run({ pref: '23' }),
    toyota = run({ pref: '23', city: '23211' })
  assert.equal(national.summary.postings, 16485)
  assert.equal(pref.summary.postings, 1522)
  assert.equal(toyota.summary.postings, 268)
  assert.equal(toyota.summary.firms, 19)
  assert.ok(toyota.rows.every((j) => j.city === '23211' && j.pref === '23'))
  const ids = ['C007', 'C003', 'C005']
  const rows = ids.map((company) => run({ city: '23211', pref: '23', company }))
  assert.deepEqual(
    rows.map((s) => s.summary.postings),
    [35, 43, 34],
  )
  for (const [idx, id] of ids.entries()) {
    const s = toyota.firms.find((g) => g.id === id)
    for (const k of ['postings', 'vacancies', 'long', 'longRate', 'salary'])
      assert.equal(s[k], rows[idx].summary[k])
  }
  const filtered = run({ city: '23211', company: ids[0], skill: 'fastapi' })
  assert.equal(filtered.summary.postings, 5)
  assert.equal(filtered.summary.longRate, 0)
  assert.ok(filtered.rows.every((j) => j.skills.includes('fastapi')))
})
test('multi-valued skills use distinct posting counts and full denominator', () => {
  for (const s of skills) {
    assert.ok(existsSync('public/assets/tech/' + s.icon + '.svg'))
    const stat = skillStats(national.rows, s.kind).find((r) => r.id === s.id)
    assert.equal(stat.count, national.rows.filter((j) => j.skills.includes(s.id)).length)
    assert.equal(stat.rate, (stat.count * 100) / national.rows.length)
  }
})
test('age threshold includes first day. End date is exclusive. Empty set has no rate', () => {
  const d = 100,
    rows = [41, 42, 100, 101].map((from) => ({ from, until: 200, seats: 1, company: 'C' }))
  rows.push({ from: 1, until: 100 })
  assert.equal(snapshot(rows, d, {}).length, 3)
  assert.equal(snapshot(rows, d, { age: '60日以上' }).length, 1)
  assert.equal(snapshot(rows, d, { age: '60日未満' }).length, 2)
  assert.equal(summarize(snapshot(rows, d, {}), d).long, 1)
  assert.equal(run({ pref: '13', city: '23211' }).summary.longRate, null)
})
test('role, work style, employment and age are ANDed before comparing months', () => {
  const f = { role: '組み込み', contract: '派遣社員', work: '出社', age: '60日以上' }
  const s = run(f)
  assert.ok(s.rows.length)
  assert.equal(s.summary.longRate, 100)
  assert.ok(s.rows.every((r) => r.role === f.role && r.contract === f.contract && r.work === f.work))
  assert.deepEqual(s.history.at(-2), run(f, '2026-10').summary)
})
