// Inputs: extracted japan-choropleth 0.1.0 and topojson-client 3.1.0
const fs = require('node:fs')
const topo = require(process.argv[3])
const base = process.argv[2]
const read = (name) => JSON.parse(fs.readFileSync(base + '/' + name + '.topojson'))
const save = (file, data) => fs.writeFileSync('public/map/' + file + '.json', JSON.stringify(data))
// Simplify each shared border once so that adjacent regions retain the same vertices.
function simplify(a, tolerance) {
  if (a.length <= 2) return a
  const [x, y] = a[0],
    [x2, y2] = a.at(-1),
    dx = x2 - x,
    dy = y2 - y
  let max = tolerance ** 2,
    at = 0
  for (let k = 1; k < a.length - 1; k++) {
    const px = a[k][0] - x,
      py = a[k][1] - y
    const f = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)))
    const d = (px - dx * f) ** 2 + (py - dy * f) ** 2
    if (d > max) {
      at = k
      max = d
    }
  }
  return at
    ? [...simplify(a.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(a.slice(at), tolerance)]
    : [a[0], a.at(-1)]
}
function prepare(t, name, tol) {
  const shapes = t.objects[name].geometries
  for (let i = 0; i < t.arcs.length; i++) {
    const a = t.arcs[i],
      s = simplify(a, tol)
    t.arcs[i] = (s.length < 4 && a[0].join() == a.at(-1).join() ? simplify(a, 0.0004) : s).map((p) =>
      p.map((n) => +n.toFixed(4)),
    )
  }
  return shapes
}
const polyArea = (ring) =>
  Math.abs(
    ring.reduce((area, [x, y], i) => (i ? area + ring[i - 1][0] * y - x * ring[i - 1][1] : 0), 0) / 2,
  )
function strip(feature, min) {
  const p = feature.geometry,
    polys = p.type === 'Polygon' ? [p.coordinates] : p.coordinates
  const kept = polys.filter((poly) => poly[0].length > 3 && polyArea(poly[0]) > min)
  if (!kept.length) kept.push(polys.sort((a, b) => polyArea(b[0]) - polyArea(a[0]))[0])
  feature.geometry = { type: 'MultiPolygon', coordinates: kept }
  return feature
}
const p = read('prefectures'),
  m = read('municipalities')
const prefs = prepare(p, 'prefectures', 0.012),
  cities = prepare(m, 'municipalities', 0.0016)
const fc = (features) => ({ type: 'FeatureCollection', features })
if (!process.argv.includes('--wards-only')) save('jp', fc(prefs.map((f) => strip(topo.feature(p, f), 0.001))))
const cityCodes = {
  札幌市: '01100',
  仙台市: '04100',
  さいたま市: '11100',
  千葉市: '12100',
  横浜市: '14100',
  川崎市: '14130',
  相模原市: '14150',
  新潟市: '15100',
  静岡市: '22100',
  浜松市: '22130',
  名古屋市: '23100',
  京都市: '26100',
  大阪市: '27100',
  堺市: '27140',
  神戸市: '28100',
  岡山市: '33100',
  広島市: '34100',
  北九州市: '40100',
  福岡市: '40130',
  熊本市: '43100',
}
// Keep ward polygons for the facility drill-down before merging them for
// other maps. The same simplified arcs make the outer city borders match.
const wards = {}
for (const f of cities.filter(f => f.properties.ward)) {
  const city = cityCodes[f.properties.municipality]
  if (!city) throw Error(f.properties.displayName)
  if (!wards[city]) wards[city] = []
  wards[city].push(strip({
    type: 'Feature', id: f.id, properties: {name: f.properties.displayName},
    geometry: topo.feature(m, f).geometry
  }, 0.00002))
}
save('wards', wards)
if (process.argv.includes('--wards-only')) process.exit(0)
let catalog = []
for (const {
  id,
  properties: { name },
} of prefs) {
  const groups = new Map()
  for (const f of cities.filter((o) => o.id.startsWith(id))) {
    const code = f.properties.ward ? cityCodes[f.properties.municipality] : f.id
    if (!code) throw Error(f.properties.displayName)
    if (!groups.has(code)) groups.set(code, [])
    groups.get(code).push(f)
  }
  const features = []
  for (const [code, group] of groups) {
    const city = group[0].properties.municipality || group[0].properties.displayName
    const geometry = group.length > 1 ? topo.merge(m, group) : topo.feature(m, group[0]).geometry
    features.push(strip({ type: 'Feature', id: code, properties: { name: city }, geometry }, 0.00002))
  }
  catalog.push({ id, name, cities: features.map((f) => [f.id, f.properties.name]) })
  save(id, fc(features))
}
save('areas', catalog)
