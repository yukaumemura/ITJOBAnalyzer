import fs from 'node:fs'
import { createSample } from '../public/model.js'
const data = createSample(JSON.parse(fs.readFileSync('public/map/areas.json')))
const locations = {}
const anchors = {
  豊田市: [137.157, 35.086],
  名古屋市: [136.902, 35.17],
  刈谷市: [137.002, 34.991],
  岡崎市: [137.169, 34.956],
  札幌市: [141.352, 43.06],
  仙台市: [140.875, 38.26],
  横浜市: [139.615, 35.456],
  さいたま市: [139.637, 35.89],
  千葉市: [140.12, 35.61],
  京都市: [135.762, 35.005],
  大阪市: [135.507, 34.687],
  神戸市: [135.194, 34.699],
  福岡市: [130.411, 33.587],
  千代田区: [139.765, 35.69],
  渋谷区: [139.701, 35.664],
  港区: [139.746, 35.654],
  新宿区: [139.706, 35.696],
  広島市: [132.456, 34.395],
  静岡市: [138.386, 34.975],
  浜松市: [137.733, 34.713],
  みよし市: [137.076, 35.09],
  豊橋市: [137.385, 34.763],
  瀬戸市: [137.083, 35.222],
  多治見市: [137.124, 35.333],
  岐阜市: [136.758, 35.419],
  熊本市: [130.708, 32.802],
  鹿児島市: [130.55, 31.592],
  那覇市: [127.685, 26.216],
}
function inside([x, y], ring) {
  let ok = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i],
      [xj, yj] = ring[j]
    if (yi > y != yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok
  }
  return ok
}
function area([ring]) {
  return Math.abs(ring.reduce((s, [x, y], i) => (i ? s + ring[i - 1][0] * y - x * ring[i - 1][1] : 0), 0))
}
for (const city of data.cities) {
  const feature = JSON.parse(fs.readFileSync('public/map/' + city.pref + '.json')).features.find(
    (s) => s.id === city.id,
  )
  const [ring, ...holes] = feature.geometry.coordinates.sort((a, b) => area(b) - area(a))[0]
  const contains = (p) => inside(p, ring) && !holes.some((h) => inside(p, h))
  const mean = (axis) => ring.reduce((v, p) => v + p[axis] / ring.length, 0)
  const center = anchors[city.name] || [mean(0), mean(1)]
  let seed = Number(city.id) * 313
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  if (!contains(center)) {
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1])
    const pick = (vs) => Math.min(...vs) + (Math.max(...vs) - Math.min(...vs)) * rand()
    const candidates = Array.from({ length: 200 }, () => [pick(xs), pick(ys)]).filter(contains)
    const distance = (p) => Math.hypot(p[0] - center[0], p[1] - center[1])
    const best = candidates.sort((a, b) => distance(a) - distance(b))[0]
    if (!best) throw Error(city.name)
    center.splice(0, 2, ...best)
  }
  const ids = [...new Set(data.postings.filter((j) => j.city === city.id).map((j) => j.company))].sort()
  const coords = {}
  // Distribute demo offices over land inside each municipality. No real addresses.
  for (const id of ids) {
    let best = null,
      score = -Infinity
    for (let i = 0; i < 150; i++) {
      const x = (rand() - 0.5) * 0.055,
        y = (rand() - 0.5) * 0.029
      const point = [+(center[0] + x).toFixed(6), +(center[1] + y).toFixed(6)]
      if (!contains(point)) continue
      const distance = Math.min(
        ...Object.values(coords).map((p) => Math.hypot((p[0] - point[0]) * 0.82, p[1] - point[1])),
        0.025,
      )
      const quality = distance - 0.05 * Math.hypot(x, y)
      if (quality > score) {
        score = quality
        best = point
      }
    }
    if (!best) throw Error(city.name)
    coords[id] = best
  }
  locations[city.id] = coords
}
fs.writeFileSync('public/map/offices.json', JSON.stringify(locations))
