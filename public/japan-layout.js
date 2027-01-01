import { regions } from './japan-regions.js'

// The overview is an inset diagram in Leaflet Simple CRS. Keep both the
// source GeoJSON and every real-coordinate map in their original CRS.
export const regionByPref = new Map(regions.flatMap(([name, ids]) =>
  ids.map(id => [String(id).padStart(2, '0'), name])
))
export const overviewPoint = ([x, y]) => [-y / 64, x / 64]
export const overviewBounds = [[0, 0], [1000, 706]].map(overviewPoint)
export function projectPref(id, x, y) {
  if (id === '01') return overviewPoint([30 + (x - 139.37) * 52, 25 + (45.58 - y) * 57 + (x - 142) * 3])
  if (id === '47') {
    // Separate the main island and the western island groups at this scale.
    if (x < 126) return overviewPoint([490 + (x - 122.9) * 90, 671 - (y - 24.3) * 84])
    if (x > 130) return overviewPoint([854 + (x - 131.2) * 90, 643 - (y - 25.8) * 90])
    return overviewPoint([796 + (x - 127.9) * 106, 563 - (y - 26.46) * 106])
  }
  const region = regionByPref.get(id)
  // Leave room for the sea boundaries at the three straits.
  const dx = region === '九州' ? -6 : 0
  const dy = region === '四国' ? 22 : region === '九州' ? 18 : 0
  return overviewPoint([
    54 + (x - 129) * 64 + (y - 34) * 11 + dx,
    38 + (41.73 - y) * 62 + (x - 141) * 7 + dy,
  ])
}

export function overviewPolygons(feature) {
  return feature.geometry.coordinates.filter(([[[x, y]]]) =>
    feature.id === '47' || (y >= 30.25 && y <= 45.7 && x >= 128.3 && x <= (feature.id === '01' ? 149 : 146)))
}

// prepare-map.cjs simplifies shared arcs once. Join only coincident segments
// between *different* regions, so ordinary prefecture borders stay thin.
export function regionalBorders(features) {
  const owner = new Map()
  const lines = []
  for (const feature of features) {
    const id = feature.id
    for (const polygon of overviewPolygons(feature)) {
      for (const ring of polygon) {
        let chain = null
        for (let i = 1; i < ring.length; i++) {
          const a = ring[i - 1], b = ring[i]
          const u = a.join(','), v = b.join(',')
          if (u === v) continue
          const key = u < v ? u + ':' + v : v + ':' + u
          const other = owner.get(key)
          if (!other) owner.set(key, id)
          if (!other || regionByPref.get(other) === regionByPref.get(id)) {
            chain = null
            continue
          }
          if (!chain || chain.other !== other) {
            chain = {id, other, points:[projectPref(id, ...a)]}
            lines.push(chain)
          }
          chain.points.push(projectPref(id, ...b))
        }
      }
    }
  }
  return lines
}

// Lines in open water are guides, not administrative boundaries.
export const insetDividers = [
  [[16,298],[96,291],[167,283],[229,270],[294,249],[362,220],[427,183],[480,143],[526,95],[558,44]],
  [[450,648],[513,633],[573,612],[645,573],[711,536],[775,494],[822,471],[884,455],[969,439]],
].map(line => line.map(overviewPoint))
export const seaDividers = [
  [[146,444],[172,466],[192,471],[211,481],[229,493],[237,510],[237,536],[242,563]],
  [[211,481],[238,478],[264,473],[285,463],[307,457],[332,456],[354,454],[375,450],[395,451],[412,450]],
  [[413,441],[411,454],[416,467],[428,481],[432,508],[438,526]],
].map(line => line.map(overviewPoint))

// Name position, followed by a point in the region, in overview coordinates.
export const labelAnchors = [
  ['北海道', [312, 62], [204,158]],
  ['東北', [698,132], [848,197]],
  ['関東', [918,349], [784,369]],
  ['甲信越', [633,218], [700,300]],
  ['北陸', [483,268], [558,341]],
  ['東海', [602,509], [601,421]],
  ['関西', [404,317], [475,410]],
  ['中国', [232,352], [294,413]],
  ['四国', [348,608], [337,516]],
  ['九州', [48,610], [152,542]],
  ['沖縄', [645,608], [785.4,574.66]],
]
