import {byId} from './finder-model.js'
export {byId}
import { dateAt, endOf, filterBase, snapshot, summarize, group } from './model.js'

import {attributes,credentials,credential} from './job-facts.js'
export {attributes,credentials,credential}
export function createIndex(data) {
  const cache = new Map()
  function enrich(j) {
    if (!cache.has(j.id)) cache.set(j.id, attributes(data, j))
    return cache.get(j.id)
  }
  function query(f, month, test=null) {
    const day = endOf(month)
    const scope = filterBase(data, { ...f, role: '' }).map(enrich)
    const base = f.role ? scope.filter((j) => j.role === f.role) : scope
    const sites = new Map(scope.map((j) => [j.siteId, j]))
    const places = f.siteId ? base.filter((j) => j.siteId === f.siteId) : base
    const departments = [
      ...new Set(scope.filter((j) => !f.siteId || f.siteId === j.siteId).map((j) => j.dept)),
    ].sort()
    const assigned = f.dept ? places.filter((j) => j.dept === f.dept) : places
    const subset = test?assigned.filter(test):assigned
    const rows = snapshot(subset, day, f)
    const history = Array.from({ length: 6 }, (_, i) => {
      const d = endOf(month, i - 5)
      return { date: dateAt(d), ...summarize(i === 5 ? rows : snapshot(subset, d, f), d) }
    })
    return { rows, day, history, sites, departments, summary: history.at(-1) }
  }
  return { query, enrich }
}
export function rank(rows, type, order = 'total') {
  return credentials
    .filter((c) => c.type === type)
    .map((c) => {
      const must = rows.filter((r) => r.must.includes(c.id)).length
      const nice = rows.filter((r) => r.nice.includes(c.id)).length
      return { ...c, must, nice, total: must + nice }
    })
    .filter((c) => c[order] > 0)
    .sort((a, b) => b[order] - a[order] || b.must - a.must || b.total - a.total)
}
export function profileBlank() {
  return {
    held: [],
    tech: [],
    years: null,
    dayOnly: false,
    noTransfer: false,
    dispatch: false,
    minutes: null,
    travel: {},
  }
}
export function mismatch(j, p) {
  const gaps = []
  if (p.dispatch && j.contract !== '派遣社員') gaps.push('雇用形態')
  if (p.dayOnly && j.shift !== '日勤') gaps.push(j.shift === '未確認' ? '勤務帯未確認' : j.shift)
  if (p.noTransfer && j.transfer !== 'なし') gaps.push(j.transfer === '未確認' ? '転居未確認' : '転居あり')
  if (p.minutes !== null && j.work !== 'フルリモート') {
    const time = p.travel[j.siteId]
    if (time == null || time > p.minutes) gaps.push(time == null ? '通勤時間未入力' : '通勤時間超過')
  }
  if (p.years !== null && p.years < j.minYears) gaps.push('必要経験年数')
  if (p.tech.length && !(j.skills||[j.primarySkill]).some(id=>p.tech.includes(id))) gaps.push('主スキル')
  return gaps
}
export function matchProfile(rows, p) {
  const base = rows.filter((j) => !mismatch(j, p).length)
  const one = new Map(credentials.map((c) => [c.id, []]))
  const pass = []
  for (const j of base) {
    const missing = j.must.filter((k) => !p.held.includes(k))
    if (!missing.length) pass.push(j)
    if (missing.length === 1) one.get(missing[0]).push(j)
  }
  const extra = credentials
    .filter((c) => !p.held.includes(c.id))
    .map((c) => ({ ...c, list: one.get(c.id) }))
    .sort((a, b) => b.list.length - a.list.length)
  return { pass, base, extra }
}
export function staffing(rows) {
  const filled = rows.reduce((t, j) => t + j.assigned, 0)
  const open = rows.reduce((t, j) => t + j.seats, 0)
  return { filled, open, need: filled + open }
}
export function scenario(need, filled, early, late) {
  let waiting = Math.max(need - filled, 0)
  const stages = [0, early, late].map((n, i) => {
    const use = Math.min(n, waiting)
    waiting -= use
    return {
      label: ['現在', '3か月後', '6か月後'][i],
      used: use,
      remaining: waiting,
      staff: need - waiting,
      unused: n - use,
    }
  })
  return stages
}
export function urgency(rows, day) {
  const periods = ['期限超過', '14日以内', '15〜30日', '31日以降']
  return [...group(rows, 'dept')]
    .map(([name, list]) => ({
      name,
      cells: periods.map((label, i) => {
        const selected = list.filter((j) => {
          const n = j.targetDay - day
          return (n < 0 ? 0 : n <= 14 ? 1 : n <= 30 ? 2 : 3) === i
        })
        return { label, list: selected, count: staffing(selected).open }
      }),
    }))
    .sort((a, b) => b.cells[0].count - a.cells[0].count)
}
export function searchable(t) {
  return t
    .normalize('NFKC')
    .replace(/[\s・]/g, '')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96))
}
export function isToyota(t) {
  return /^(トヨタ(自動車)?|toyota)(株式会社)?$/.test(searchable(t).replace(/^株式会社/, ''))
}
