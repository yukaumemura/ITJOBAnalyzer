import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analysis, createSample } from '../public/model.js'
import { heatTier, companyHeat } from '../public/heat.js'
const load = (name) => JSON.parse(readFileSync('public/map/' + name + '.json', 'utf8'))
const data = createSample(load('areas'))
const offices = load('offices')
const month = '2026-11'
const toyota = (extra) => {
  const filters = { pref: '23', city: '23211', ...extra }
  return companyHeat(data, filters, month, analysis(data, filters, month))
}
test('thresholds, minimum sample, and same incidence at different scales', () => {
  assert.equal(heatTier(4, 4), 0)
  assert.equal(heatTier(0, 0), 0)
  assert.equal(heatTier(0, 5), 1)
  assert.equal(heatTier(7, 50), 1)
  assert.equal(heatTier(15, 100), 2)
  assert.equal(heatTier(3, 10), 3)
  assert.equal(heatTier(2, 5), 4)
  assert.equal(heatTier(9, 30), heatTier(3, 10))
})
test('Toyota map: 19 firms, three at 40% or above, no count-based severity', () => {
  const rows = toyota({})
  assert.equal(rows.length, 19)
  assert.equal(
    rows.reduce((n, r) => n + r.postings, 0),
    268,
  )
  const alert = rows.filter((r) => r.level === 4)
  assert.equal(alert.length, 3)
  assert.equal(
    alert.reduce((n, r) => n + r.postings, 0),
    31,
  )
  assert.ok(rows.find((s) => s.postings === 43).level < 4)
  assert.ok(rows.find((s) => s.postings === 4).level === 0)
})
test('age filter alters counts but cannot inflate the shortage reference rate', () => {
  const rows = toyota({})
  for (const row of toyota({ age: '60日以上' })) {
    const baseline = rows.find((s) => s.id === row.id)
    assert.equal(row.level, baseline.level)
    assert.equal(row.postings, baseline.long)
    assert.equal(row.ref.longRate, baseline.longRate)
  }
  assert.equal(toyota({ company: 'C007', skill: 'fastapi' })[0].postings, 5)
  assert.equal(toyota({ company: 'unknown' }).length, 0)
})
test('every job has a stable point inside the matching sample municipality', () => {
  const inside = ([x, y], ring) => {
    let ok = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i],
        [xj, yj] = ring[j]
      if (yi > y != yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok
    }
    return ok
  }
  const cities = new Map(
    data.prefs.flatMap((p) => load(p.id).features.map((f) => [f.id, f.geometry.coordinates])),
  )
  assert.equal(Object.keys(offices).length, 162)
  for (const [city, points] of Object.entries(offices)) {
    for (const pt of Object.values(points)) {
      assert.ok(
        cities.get(city).some(([ring, ...holes]) => inside(pt, ring) && !holes.some((h) => inside(pt, h))),
        city,
      )
    }
  }
  for (const row of data.postings) assert.ok(offices[row.city][row.company])
})
