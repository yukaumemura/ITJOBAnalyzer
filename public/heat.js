import { analysis } from './model.js'

// Positions and companies in the prototype are fictional. Ratings compare the
// same city, month, jobs and skills; restricting age must not force a 100% rate.
export const tiers = [
  { key: 'insufficient', label: '判定保留', range: '5件未満', color: '#748299', wash: '#9eafbd' },
  { key: 'low', label: '低め', range: '15%未満', color: '#168684', wash: '#7ed9d0' },
  { key: 'watch', label: '注意', range: '15%以上', color: '#d88808', wash: '#ffc12b' },
  { key: 'high', label: '高い', range: '30%以上', color: '#ed5129', wash: '#ff642d' },
  { key: 'critical', label: '特に高い', range: '40%以上', color: '#d91738', wash: '#ff1e32' },
]
export function heatTier(long, count) {
  if (count < 5 || !Number.isFinite(long) || long > count || long < 0) return 0
  if (long * 100 >= 40 * count) return 4
  if (long * 100 >= 30 * count) return 3
  if (long * 100 >= 15 * count) return 2
  return 1
}
export function companyHeat(data, filters, month, current) {
  const base = filters.age ? analysis(data, { ...filters, age: '' }, month) : current
  const totals = new Map(base.firms.map((c) => [c.id, c]))
  return current.firms
    .map((s) => {
      const ref = totals.get(s.id)
      const level = heatTier(ref.long, ref.postings)
      return {
        ...s,
        ref,
        level,
        tier: tiers[level],
        name: data.name('company', s.id).replace(/株式会社$/, ''),
      }
    })
    .sort((a, b) => b.level - a.level || b.postings - a.postings || a.id.localeCompare(b.id))
}
