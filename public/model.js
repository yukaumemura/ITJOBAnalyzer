import {applyLanguageSamples,skills,skillById} from './skill-catalog.js'
export {skills,skillById}
import {historyPredicate,hasHistory} from './advanced.js'
import {assignSampleWards} from './wards.js'
import {extraTest} from './finder-model.js'
// All firm and vacancy data in this adapter is fictional. Month-end is Japan local date.
export const months = ['2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06']
import {roles,sampleSiteKind} from './job-facts.js'
import {assignSampleTowns} from './toyota-towns.js'
export {roles}
export const contracts = ['正社員', '派遣社員', '契約社員']
export const workstyles = ['出社', '一部リモート', 'フルリモート']
export const metricNames = {
  postings: '求人件数',
  vacancies: '募集人数',
  firms: '求人企業数',
  longRate: '長期掲載率',
}
export const labels = {
  pref: '都道府県',
  city: '市区町村',
  company: '企業',
  role: '職種',
  skill: 'スキル',
  contract: '雇用形態',
  work: '勤務形態',
  age: '掲載期間',
}
export const emptyFilters = () => Object.fromEntries(Object.keys(labels).map((k) => [k, '']))
const day = 86400000
export const dateAt = (n) => new Date(n * day).toISOString().slice(0, 10)
export const endOf = (month, offset = 0) => Date.UTC(+month.slice(0, 4), +month.slice(5) + offset, 0) / day
export const monthName = (m) => m.slice(0, 4) + '年' + Number(m.slice(5)) + '月'
export const fmt = (n) => (n == null ? '—' : n.toLocaleString('ja-JP'))
export const pct = (n) => (n == null ? '—' : n.toFixed(1) + '%')
export const rates = (a, b) => (b ? (100 * a) / b : null)
export function group(items, key) {
  const g = new Map()
  for (const row of items) {
    const k = row[key]
    if (!g.has(k)) g.set(k, [])
    g.get(k).push(row)
  }
  return g
}
const seeds = [
  '札幌市:32 旭川市:4 函館市:4 千歳市:3',
  '青森市:4 八戸市:3',
  '盛岡市:5 北上市:2',
  '仙台市:27 名取市:2',
  '秋田市:4 横手市:2',
  '山形市:4 米沢市:3',
  '郡山市:6 福島市:5 いわき市:3',
  'つくば市:11 水戸市:6 日立市:5',
  '宇都宮市:10 小山市:4',
  '高崎市:8 前橋市:5 太田市:4',
  'さいたま市:22 川越市:6 川口市:7 所沢市:5',
  '千葉市:17 船橋市:8 柏市:7 市川市:6',
  '千代田区:46 港区:48 渋谷区:42 新宿区:37 品川区:32 江東区:23 中央区:29 豊島区:11 目黒区:11 文京区:7 世田谷区:7 八王子市:6 立川市:5 大田区:9 武蔵野市:4',
  '横浜市:52 川崎市:29 相模原市:8 厚木市:9 藤沢市:6',
  '新潟市:11 長岡市:5',
  '富山市:8 高岡市:4',
  '金沢市:12 白山市:3',
  '福井市:6 坂井市:2',
  '甲府市:5 甲斐市:2',
  '長野市:8 松本市:7 塩尻市:3',
  '岐阜市:8 大垣市:5 多治見市:4 土岐市:3',
  '静岡市:13 浜松市:15 沼津市:6 磐田市:4',
  '名古屋市:58 豊田市:22 刈谷市:14 岡崎市:9 安城市:6 豊橋市:5 みよし市:4 瀬戸市:3 日進市:3 長久手市:2 尾張旭市:2 一宮市:3 春日井市:3 小牧市:4',
  '四日市市:9 津市:5 鈴鹿市:4',
  '大津市:5 草津市:6 彦根市:3',
  '京都市:28 宇治市:4 長岡京市:5',
  '大阪市:103 堺市:14 吹田市:12 東大阪市:9 豊中市:6 門真市:5 高槻市:4',
  '神戸市:28 姫路市:8 尼崎市:7 西宮市:5 明石市:4',
  '奈良市:5 生駒市:3',
  '和歌山市:5 橋本市:2',
  '鳥取市:3 米子市:3',
  '松江市:5 出雲市:3',
  '岡山市:12 倉敷市:6',
  '広島市:21 福山市:6 東広島市:4',
  '下関市:4 山口市:4 宇部市:3',
  '徳島市:5 鳴門市:2',
  '高松市:8 丸亀市:3',
  '松山市:8 今治市:3',
  '高知市:5 南国市:2',
  '福岡市:52 北九州市:14 久留米市:5',
  '佐賀市:4 鳥栖市:3',
  '長崎市:6 佐世保市:3',
  '熊本市:10 菊陽町:5',
  '大分市:7 別府市:2',
  '宮崎市:6 都城市:2',
  '鹿児島市:8 霧島市:3',
  '那覇市:12 浦添市:4 宜野湾市:4',
]
const names = [
  'アオバテクノロジーズ',
  'ネクスコード',
  'リンクスフィア',
  'ブルーリッジシステムズ',
  'テックフォレスト',
  'ミライエンジニアリング',
  'クロスレイヤー',
  'オービットデータ',
  'ノースグリッド',
  'トーカイデジタル',
  'アイビット開発',
  'リベルタソフト',
  'サクラコンピュート',
  'みなと情報技研',
  '東雲クラウド',
  'ユニゾンテック',
  'セントラルウェア',
  'プライムノード',
  'ソラノデータ',
  'ウィルベース',
]
const brands = [
  'アクト',
  'コア',
  'ウィズ',
  'フェイズ',
  'イースト',
  'トライ',
  'リーフ',
  'クリア',
  'アーク',
  'アイリス',
  'ブライト',
  'コバルト',
  'オルカ',
  'ルート',
  'ミント',
  'ライズ',
  'ジェイ',
  'グロウ',
  'パルス',
  'テラ',
  'ナイン',
  'エコー',
  'フォルテ',
  'デルタ',
  'スカイ',
  'ソニック',
  'クオン',
  'エイブル',
  'コスモ',
  'ビスタ',
]
const suffix = [
  'テクノロジー',
  'システムズ',
  'ネットワーク',
  'デジタル',
  'ソリューションズ',
  'データラボ',
  'ソフトウェア',
  '情報開発',
]
const stacks = [
  ['java', 'java', 'java', 'python', 'python', 'csharp', 'go', 'php', 'ruby', 'typescript'],
  ['typescript', 'typescript', 'javascript', 'javascript'],
  ['python', 'python', 'go', 'java', 'csharp', 'rust'],
  ['python', 'python', 'python', 'python', 'java', 'go'],
  ['cplusplus', 'cplusplus', 'cplusplus', 'csharp', 'rust', 'python'],
  ['swift', 'kotlin', 'java', 'typescript'],
  ['java', 'java', 'csharp', 'csharp', 'php', 'javascript', 'python'],
  ['java', 'javascript', 'typescript', 'python', 'csharp'],
]
const frameworks = {
  java: ['spring'],
  typescript: ['react', 'react', 'vuejs', 'nextjs', 'angular'],
  javascript: ['react', 'vuejs', 'vuejs', 'react', 'nextjs'],
  python: ['django', 'fastapi', 'fastapi', 'flask'],
  php: ['laravel'],
  ruby: ['rails'],
  csharp: ['dotnetcore'],
  kotlin: ['spring'],
}
const contents = [
  ['基幹システム開発', '業務API開発', 'ECサイトの設計・開発'],
  ['管理画面の開発', 'WebアプリのUI開発', '予約サービスの開発'],
  ['クラウド基盤構築', '監視・運用の自動化', '社内ネットワーク運用'],
  ['データ分析基盤の開発', '需要予測モデルの構築', 'データ処理の自動化'],
  ['車載ソフトウェア開発', 'センサー制御システム開発', '産業機器の制御開発'],
  ['スマホアプリ開発', '会員アプリの機能追加'],
  ['社内システム運用', '業務効率化ツール開発'],
  ['自動テスト設計', '結合テスト・品質管理'],
]
export function createSample(areas) {
  let seed = 3269
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const int = (n) => Math.floor(random() * n),
    pick = (a) => a[int(a.length)]
  const prefs = areas.map(({ id, name }) => ({ id, name })),
    cities = []
  for (const [i, line] of seeds.entries()) {
    let area = areas[i]
    for (const item of line.split(' ')) {
      const [name, weight] = item.split(':')
      const ref = area.cities.find((c) => c[1] === name)
      if (!ref) throw Error('unknown area ' + name)
      cities.push({ id: ref[0], pref: area.id, name, weight: +weight })
    }
  }
  const companies = Array.from({ length: 244 }, (_, i) => ({
    id: 'C' + String(i + 1).padStart(3, '0'),
    name: (names[i] || brands[(i - 20) % 30] + suffix[Math.floor((i - 20) / 30)]) + '株式会社',
    bias: int(8),
  }))
  const postings = []
  // Earlier cohorts supply a full lookback for the oldest selectable month.
  for (const [start, stop] of [
    [0, 16],
    [-6, 0],
  ])
    for (const c of cities) {
      const pool = [
        ...new Set([
          ...Array.from({ length: 4 }, () => int(20)),
          ...Array.from({ length: 5 + Math.ceil(c.weight * 0.52) }, () => 20 + int(companies.length - 20)),
        ]),
      ]
      const industrial = ['23211', '23210', '23202', '23212', '23236', '22130', '10205', '14150'].includes(
        c.id,
      )
      for (let m = start; m < stop; m++) {
        let day1 = Date.UTC(2025, 7 + m, 1) / day,
          days = Date.UTC(2025, 8 + m, 0) / day - day1 + 1
        const count = Math.round(
          (3.8 + m * 0.087 + (m === 14 ? -0.18 : m === 15 ? 0.91 : 0)) * c.weight * (0.8 + 0.4 * random()),
        )
        for (let n = 0; n < count; n++) {
          const col = random() < 0.32 ? int(4) : int(pool.length)
          let ci = pool[col]
          if (ci >= 210 && m < [5, 7, 7, 9, 9, 9, 10, 12, 13, 13, 14, 14, 14, 15, 15][ci % 15]) ci = pool[0]
          const firm = companies[ci]
          const role =
            industrial && random() < 0.43
              ? 4
              : random() < 0.25
                ? firm.bias
                : pick([0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 5, 6, 7])
          const lang = pick(stacks[role]),
            tech = [lang]
          if (random() < 0.45)
            tech.push(
              pick([
                'javascript',
                'java',
                'python',
                'typescript',
                'javascript',
                'csharp',
                'python',
                'java',
                'cplusplus',
              ]),
            )
          if (
            frameworks[lang] &&
            random() < (role === 1 ? 0.96 : role === 0 ? 0.88 : role === 2 ? 0.24 : 0.56)
          )
            tech.push(pick(frameworks[lang]))
          if (tech.includes('nextjs')) tech.push('react')
          const seats = pick(m % 3 === 0 ? [1, 1, 1, 1, 2, 2, 2, 3, 4] : [1, 1, 1, 1, 1, 2, 2, 3, 4])
          const from = day1 + int(days),
            duration =
              18 +
              int(47) +
              ([2, 3, 4].includes(role) ? int(56) : int(23)) +
              (ci % 9) +
              (m % 4 === 0 ? 8 : 0)
          postings.push({
            id: 'J' + String(postings.length + 1).padStart(6, '0'),
            company: firm.id,
            pref: c.pref,
            city: c.id,
            role: roles[role],
            title: pick(contents[role]),
            contract: pick([0, 0, 0, 1, 1, 2].map((i) => contracts[i])),
            work: workstyles[pick(role === 4 ? [0, 0, 1] : [0, 1, 1, 2])],
            skills: [...new Set(tech)],
            from,
            until: from + duration,
            seats,
            salary: 360 + int(13) * 30 + ([0, 2, 3].includes(role) ? 80 : 0),
          })
        }
      }
    }
  applyLanguageSamples(postings)
  const reportDays=months.map(m=>endOf(m))
  assignSampleWards(cities,postings,reportDays)
  assignSampleTowns(postings,reportDays,j=>j.company+'-'+j.city+'-'+sampleSiteKind(j))
  const index = Object.fromEntries(
    Object.entries({ pref: prefs, city: cities, company: companies, skill: skills }).map(([k, v]) => [
      k,
      Object.fromEntries(v.map((a) => [a.id, a.name])),
    ]),
  )
  const name = (k, id) => index[k]?.[id] || id
  return { prefs, cities, companies, postings, name, areas }
}
export function snapshot(rows, day, filters) {
  const adv=filters.more?.advanced
  const risk=hasHistory(adv)&&historyPredicate(adv,dateAt(day).slice(0,7))
  return rows.filter(
    (j) =>
      j.from <= day &&
      j.until > day && (!risk||risk(j)) &&
      (!filters.age || (filters.age === '60日以上' ? day - j.from + 1 >= 60 : day - j.from + 1 < 60)),
  )
}
export function filterBase(data, f, month) {
  const fields = ['pref', 'city', 'company', 'role', 'contract', 'work'].filter((k) => !!f[k])
  const companies=!f.company&&f.companyScope?new Set(f.companyScope.ids):null
  const test=f.more?extraTest(data,f.more,month):null
  return data.postings.filter(
    (row) => (!companies||companies.has(row.company)) && fields.every((k) => row[k] === f[k]) && (!f.skill || row.skills.includes(f.skill)) && (!test||test(row)),
  )
}
export function summarize(rows, day) {
  const postings = rows.length,
    firms = new Set(rows.map((r) => r.company)).size
  let vacancies = 0,
    long = 0,
    salaries = 0
  for (const j of rows) {
    vacancies += j.seats
    long += Number(day - j.from + 1 >= 60)
    salaries += j.salary
  }
  return {
    postings,
    firms,
    vacancies,
    long,
    longRate: rates(long, postings),
    salary: postings ? Math.round(salaries / postings) : null,
  }
}
export function skillStats(rows, kind) {
  const stats = new Map()
  for (const row of rows) for (const id of row.skills) stats.set(id, (stats.get(id) || 0) + 1)
  return [...stats]
    .map(([id, count]) => ({ ...skillById[id], count, rate: rates(count, rows.length) }))
    .filter((s) => !kind || s.kind === kind)
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
}
export function breakdown(rows, day, key) {
  return [...group(rows, key)]
    .map(([id, list]) => ({ id, ...summarize(list, day), list }))
    .sort((a, b) => b.postings - a.postings)
}
export function analysis(data, filters, month, includeSeries = false) {
  const day = endOf(month),
    base = filterBase(data, filters),
    rows = snapshot(base, day, filters)
  const series = []
  const history = Array.from({ length: 12 }, (_, i) => {
    const d = endOf(month, i - 11)
    const list = i === 11 ? rows : snapshot(base, d, filters)
    if (includeSeries) series.push(list)
    return { date: dateAt(d), ...summarize(list, d) }
  })
  return {
    rows,
    ...(includeSeries ? { series } : {}),
    history,
    day,
    summary: history.at(-1),
    firms: breakdown(rows, day, 'company'),
    roles: breakdown(rows, day, 'role').sort((a, b) => b.longRate - a.longRate),
  }
}
