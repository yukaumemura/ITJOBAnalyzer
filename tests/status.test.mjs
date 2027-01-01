import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSample, analysis, months, skillById, skillStats, group } from '../public/model.js'
import {
  createIndex,
  rank,
  matchProfile,
  profileBlank,
  scenario,
  staffing,
  urgency,
  isToyota,
  searchable,
} from '../public/status-model.js'

const data = createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json', import.meta.url))))
const index = createIndex(data)
const f = { company: 'C007', city: '23211', pref: '23' }
const month = months[0]
const r = index.query(f, month)
test('企業、地域、対象月の集計はダッシュボードと同じ', () => {
  for (const at of months) {
    for (const filter of [
      f,
      { company: 'C007', pref: '23' },
      { ...f, skill: 'fastapi' },
      { ...f, age: '60日以上', contract: '正社員' },
    ]) {
      const a = analysis(data, filter, at)
      const result = index.query(filter, at)
      assert.deepEqual(result.history, a.history.slice(-6))
      assert.deepEqual(
        result.rows.map((j) => j.id),
        a.rows.map((j) => j.id),
      )
    }
  }
  assert.equal(r.summary.postings, 35)
  assert.equal(r.summary.vacancies, 61)
  assert.equal(r.summary.long, 5)
})
test('工場から部署への絞り込みと該当なし', () => {
  const siteId = 'C007-23211-0'
  assert.equal(r.sites.size, 3)
  assert.equal(index.query({ ...f, siteId }, month).rows.length, 21)
  const selected = index.query({ ...f, siteId, dept: '生産技術部' }, month)
  assert.equal(selected.rows.length, 12)
  assert.ok(selected.rows.every((j) => j.site === '豊田第1工場' && j.dept === '生産技術部'))
  assert.equal(skillStats(selected.rows).find((s) => s.id === 'cplusplus').count, 6)
  assert.equal(index.query({ ...f, siteId: 'invalid' }, month).summary.longRate, null)
})
test('資格と免許の順位・分母・区分を混同しない', () => {
  const fe = rank(r.rows, '資格')[0],
    car = rank(r.rows, '免許')[0]
  assert.deepEqual([fe.id, fe.must, fe.nice, fe.total], ['fe', 7, 15, 22])
  assert.deepEqual([car.id, car.must, car.nice, car.total], ['car', 10, 8, 18])
  for (const k of ['must', 'nice', 'total']) {
    for (const t of ['資格', '免許']) {
      const list = rank(r.rows, t, k)
      assert.ok(list.every((c, i) => c[k] > 0 && (!i || list[i - 1][k] >= c[k])))
    }
  }
  assert.deepEqual(rank([], '資格'), [])
})
test('取得による増分は他の条件を維持して全求人を照合し直した差と一致する', () => {
  for (const p of [
    profileBlank(),
    { ...profileBlank(), held: ['fe'], dayOnly: true, years: 2, tech: ['python', 'java'] },
  ]) {
    const { pass, extra } = matchProfile(r.rows, p)
    for (const c of extra) {
      const after = matchProfile(r.rows, { ...p, held: [...p.held, c.id] }).pass
      assert.deepEqual(
        after.filter((j) => !pass.includes(j)),
        c.list,
      )
    }
  }
  assert.equal(matchProfile(r.rows, profileBlank()).pass.length, 12)
  assert.equal(matchProfile(r.rows, { ...profileBlank(), held: ['car'] }).pass.length, 17)
})
test('日勤のみ、転居なし、通勤60分。未確認と超過を除外し、60分は含む', () => {
  const p = { ...profileBlank(), minutes: 60, held: ['car'], dayOnly: true, noTransfer: true }
  const site = 'C007-23211-'
  const job = { ...r.rows[0], work: '出社', siteId: site + 0, shift: '日勤', transfer: 'なし', must: [] }
  assert.equal(matchProfile([job], p).pass.length, 0)
  p.travel = { [site + 0]: 60, [site + 1]: 60, [site + 2]: 80 }
  assert.equal(
    matchProfile(
      [job, { ...job, shift: '未確認' }, { ...job, transfer: '未確認' }, { ...job, siteId: site + 2 }],
      p,
    ).pass.length,
    1,
  )
  p.travel[site + 0] = 40
  assert.equal(matchProfile(r.rows, p).pass.length, 6)
})
test('人員計画は人数単位。未充足は負にならず各期間は重複しない', () => {
  assert.deepEqual(staffing(r.rows), { need: 160, filled: 99, open: 61 })
  assert.deepEqual(
    scenario(50, 20, 15, 10).map((x) => x.remaining),
    [30, 15, 5],
  )
  assert.deepEqual(
    scenario(50, 20, 45, 10).map((x) => x.remaining),
    [30, 0, 0],
  )
  const cells = urgency(r.rows, r.day).flatMap((g) => g.cells)
  assert.equal(
    cells.reduce((sum, c) => sum + c.count, 0),
    61,
  )
  assert.equal(new Set(cells.flatMap((c) => c.list.map((j) => j.id))).size, 35)
})
test('トヨタの検索例と架空企業を区別する', () => {
  for (const q of ['トヨタ自動車株式会社', 'とよた', 'ＴＯＹＯＴＡ', 'トヨタ']) assert.ok(isToyota(q))
  for (const q of ['豊田市', 'クロスレイヤー', 'トヨタテスト']) assert.equal(isToyota(q), false)
  assert.equal(searchable('豊田 第１工場'), searchable('豊田第1工場'))
})
test('全国の集計で求人と必須・歓迎要件が重複しない', () => {
  const a = index.query({}, month)
  assert.equal(a.rows.length, 16485)
  assert.equal(group(a.rows, 'company').size, 244)
  for (const j of a.rows) {
    assert.equal(j.must.length + j.nice.length, new Set([...j.must, ...j.nice]).size)
    assert.equal(skillById[j.primarySkill].kind, 'language')
  }
})
