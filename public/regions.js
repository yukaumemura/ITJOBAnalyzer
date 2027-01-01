import { regionByPref, projectPref, overviewBounds, overviewPoint, overviewPolygons,
  regionalBorders, insetDividers, seaDividers, labelAnchors } from './japan-layout.js'
import { breakdown, pct, fmt, metricNames } from './model.js'
import { icon } from './icons.js'
const files = new Map()
const fetchFile = (id) => {
  if (!files.has(id))
    files.set(
      id,
      fetch('./map/' + id + '.json').then((r) => r.json()),
    )
  return files.get(id)
}
export const blue = ['#d4e7ff', '#a6ceff', '#72adfc', '#4086f7', '#195ce3', '#103dab']
const warm = ['#ffe3c3', '#ffca8f', '#ffad58', '#fa873d', '#ee582d', '#ba3415']
const band = [0.025, 0.05, 0.1, 0.2, 0.4, 1]
const summary = (s, m) =>
  m === 'longRate' ? pct(s?.longRate) : fmt(s?.[m] ?? 0) + (m === 'vacancies' ? '人' : '件')
const highlights = ['13','27','23','40','01']
const centers = {
  '01': [142.5, 43.45],
  13: [139.61, 35.74],
  23: [137.07, 35.05],
  27: [135.52, 34.68],
  40: [130.65, 33.52],
  47: [127.8, 26.35],
}

// All overlay strokes pass pointer events through to the prefecture polygons.
function drawRegions(map, features, pane) {
  const mesh = regionalBorders(features).map(line => line.points)
  const options = {interactive:false, smoothFactor:0, lineCap:'round', lineJoin:'round'}
  const weight = () => Math.min(3.6, Math.max(1.85, pane.clientWidth / 220))
  L.polyline(insetDividers, {...options, color:'#90add6', weight:1.5, dashArray:'5 5'}).addTo(map)
  const borders = [...mesh, ...seaDividers]
  const halo = L.polyline(borders, {...options, color:'#fff', weight:weight()+1.3}).addTo(map)
  const ink = L.polyline(borders, {...options, color:'#243e65', weight:weight()}).addTo(map)
  return () => {
    halo.setStyle({weight:weight()+1.3})
    ink.setStyle({weight:weight()})
  }
}

function nameRegions(map, pins) {
  const {x:width, y:height} = map.getSize()
  const detailed = Math.min(width, height * 1.42) >= 680
  const controls = map.getContainer().parentElement.querySelector('.mapControls')
  const controlsLeft = controls.offsetLeft, controlsTop = controls.offsetTop
  const fontSize = Math.max(13, Math.min(18, Math.min(width, height * 1.42) / 39))
  for (const [name, pos, end] of labelAnchors) {
    const point = overviewPoint(pos), target = overviewPoint(end)
    const p = map.latLngToContainerPoint(point), q = map.latLngToContainerPoint(target)
    const text = name + (detailed && !['北海道','沖縄'].includes(name) ? '地方' : '')
    const margin = fontSize * text.length / 2 + 3
    if (q.x < 0 || q.x > width || q.y < 0 || q.y > height) continue
    // Keep the name beside its leader when users pan and zoom the map.
    const x = Math.max(margin, Math.min(width - margin, p.x))
    const below = x + margin >= controlsLeft - 2 ? controlsTop - 14 : height - 13
    const y = Math.max(13, Math.min(below, p.y))
    const at = map.containerPointToLatLng([x,y])
    const lead = {interactive:false,color:'#415d85',weight:1.15}
    L.polyline([target,at],lead).addTo(pins)
    L.circleMarker(target,{...lead,fillColor:'#fff',fillOpacity:1,radius:2.2}).addTo(pins)
    L.marker(at,{
      icon:L.divIcon({className:'region-label',iconSize:[0,0],
        html:`<span style="font-size:${fontSize}px">${text}</span>`}),
      keyboard:false,interactive:false,
    }).addTo(pins)
  }
}

function mainArea(code, x, y) {
  if (code === '01' && x > 145.9) return false
  if (code === '13' && y < 34.95) return false
  if (code === '46' && y < 30.8) return false
  if (code === '47' && (x < 126.5 || x > 128.5)) return false
  if (code === '42' && y > 34.35) return false
  if (code === '14' && y < 34) return false
  if (code === '32' && y > 36) return false
  return true
}
export function mountMap(container, ctx) {
  const { filters: f, analysis: a, metric, choose, catalog } = ctx
  const code = f.pref || 'jp',
    national = code === 'jp',
    key = national ? 'pref' : 'city'
  const stats = new Map(breakdown(a.rows, a.day, key).map((s) => [s.id, s]))
  const ids = new Set(catalog.cities.map((c) => c.id))
  const top = Math.max(...Array.from(stats.values()).map((s) => s[metric] || 0), 0)
  const colors = metric === 'longRate' ? warm : blue
  const scale = top || 1
  let map,
    observer,
    cancelled = false
  const pane = container.querySelector('.map')
  const legend = container.querySelector('.legend')
  const config = {
    crs: national ? L.CRS.Simple : L.CRS.EPSG3857,
    attributionControl: false,
    zoomControl: false,
    scrollWheelZoom: ctx.expanded,
    zoomSnap: 0.01,
    zoomDelta: 0.5,
    doubleClickZoom: false,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
    boxZoom: false,
  }
  async function run() {
    const geo = await fetchFile(code)
    if (cancelled) return
    map = L.map(pane, config).setView(national ? [0, 0] : [36, 138], national ? 4 : 6)
    const bounds = L.latLngBounds([]),
      poly = new Map()
    let focused
    const fill = (id) => {
      if (!national && !ids.has(id)) return '#e1e7ef'
      const value = stats.get(id)?.[metric]
      if (value == null || (!value && metric !== 'longRate')) return '#f7f9fc'
      return colors[band.findIndex((b) => value <= b * scale)]
    }
    const style = (id) => ({
      fillColor: fill(id),
      fillOpacity: 1,
      color:
        id === f.city
          ? '#113d99'
          : (!stats.has(id) && ids.has(id)) || (national && !stats.has(id))
            ? '#c4cee0'
            : '#fff',
      weight: id === f.city ? 2.7 : national ? 1.05 : 1.2,
      opacity: 1,
      lineJoin: 'round',
    })
    let selected = null
    const hover = (id, layer) => {
      if (selected) selected.layer.setStyle(style(selected.id))
      layer.setStyle({ color: '#143f91', weight: 1.65, fillOpacity: 0.83 })
      selected = { id, layer }
    }
    const restore = (id, layer) => {
      layer.setStyle(style(id))
      selected = null
    }
    for (const feature of geo.features) {
      const id = feature.id,
        enabled = national || ids.has(id)
      const stat = stats.get(id),
        name = feature.properties.name
      const coordsToLatLng = ([x,y]) => national ? L.latLng(...projectPref(id,x,y)) : L.latLng(y,x)
      const polys = national ? overviewPolygons(feature) : feature.geometry.coordinates
      if (!polys.length) continue
      for (const [ring] of polys) {
        if (national) continue
        if (!mainArea(code, ...ring[0]) && !stat) continue
        for (const pos of ring) bounds.extend(coordsToLatLng(pos))
      }
      const layer = L.geoJSON(
        { ...feature, geometry: { type: 'MultiPolygon', coordinates: polys } },
        { coordsToLatLng, style: () => style(id), smoothFactor: national ? 0 : 1, interactive: true },
      ).addTo(map)
      poly.set(id, layer)
      if (id === f.city) focused = layer
      const hint = enabled
        ? `<strong>${name}</strong>${national && !['01','47'].includes(id) ? '（'+regionByPref.get(id)+'）' : ''}　${summary(stat, metric)}<br><span>${metric === 'postings' ? '長期掲載率 ' + pct(stat?.longRate) : '求人 ' + fmt(stat?.postings || 0) + '件'}</span>`
        : `${name}・サンプル対象外`
      layer.bindTooltip(hint, { sticky: true, className: 'geoTip', direction: 'top', opacity: 1 })
      if (enabled)
        layer.on({
          mouseover: () => hover(id, layer),
          mouseout: () => restore(id, layer),
          click: () => choose(key, id === f.city ? '' : id),
        })
      else
        layer.eachLayer((l) => {
          const path = l.getElement()
          if (path) path.style.cursor = 'default'
        })
    }
    if (focused) focused.bringToFront()
    let resizeBorders
    if (national) {
      for (const point of overviewBounds) bounds.extend(point)
      resizeBorders = drawRegions(map, geo.features, pane)
      const accent = metric === 'longRate' ? '#f5772a' : '#2b69df'
      const items = highlights.filter(id => stats.has(id))
      if (!items.length && stats.size) items.push(...[...stats.keys()].slice(0,5))
      const strip = container.querySelector('.jp-figures')
      strip.innerHTML = items.map(id => `<button class="jp-place" data-act="area" data-key="pref" data-id="${id}" style="--accent:${accent}">
        <span><i style="background:${fill(id)}"></i>${catalog.name('pref',id)}</span><b>${summary(stats.get(id),metric)}</b></button>`).join('')
      for (const button of strip.children) {
        const id = button.dataset.id, layer = poly.get(id)
        if (!layer) continue
        button.onfocus = button.onmouseenter = () => hover(id,layer)
        button.onblur = button.onmouseleave = () => restore(id,layer)
      }
    }
    const pins = L.layerGroup().addTo(map)
    let initial
    function annotate() {
      pins.clearLayers()
      if (national) return nameRegions(map, pins)
      const size = map.getSize()
      const occupied = []
      function label(id, where, dx, dy) {
        const point = map.latLngToContainerPoint(where)
        const s = stats.get(id)
        if (!s) return false
        const name = catalog.name(key, id)
        const narrow = size.x < 490
        const w = (narrow ? 12 : 13) * name.length + (narrow ? 51 : 65)
        const x = Math.max(w / 2 + 6, Math.min(size.x - w / 2 - 6, point.x + dx)),
          y = Math.max(18, Math.min(size.y - 23, point.y + dy))
        if (point.x < 0 || point.x > size.x || point.y < 0 || point.y > size.y) return
        if (x > size.x - w / 2 - 35 && y > size.y - 119) return false
        if (occupied.some((o) => Math.abs(o.y - y) < 34 && Math.abs(o.x - x) < (w + o.w) / 2 + 5)) return
        occupied.push({ x, y, w })
        const p = map.containerPointToLatLng([x, y])
        const accent = metric === 'longRate' ? '#f5772a' : '#2b69df'
        L.polyline([where, p], { weight: 1.35, color: accent, interactive: false }).addTo(pins)
        L.circleMarker(where, {
          fillColor: accent,
          color: 'white',
          fillOpacity: 1,
          weight: 1.7,
          radius: 4,
          interactive: false,
        }).addTo(pins)
        const html = `<button class="place" data-act="area" data-key="${key}" data-id="${id}" style="--accent:${accent}">${name}<b>${summary(s, metric)}</b></button>`
        L.marker(p, {
          icon: L.divIcon({ className: 'map-label', html, iconSize: [0, 0] }),
          keyboard: false,
          interactive: false,
        }).addTo(pins)
        return true
      }
      let i = 0
      for (const id of stats.keys()) {
        if (!poly.has(id)) continue
        const center = poly.get(id).getBounds().getCenter()
        const side = map.latLngToContainerPoint(center).x < size.x / 2 ? -1 : 1
        const dirs = [
          [112 * side, -37],
          [117 * side, 36],
          [94 * side, -75],
          [92 * side, 76],
          [80 * -side, -52],
          [92 * -side, 55],
        ]
        for (const d of dirs) {
          if (label(id, center, ...d)) {
            i++
            break
          }
        }
        if (i >= (size.x < 440 ? 3 : 5)) break
      }
    }
    function fit() {
      if (cancelled || !pane.offsetWidth) return
      // A resize can otherwise start a pan toward the previous viewport's
      // limits. Do not let a resize or reset trigger a zoom drill-down.
      initial = undefined
      map.setMaxBounds([])
      map.invalidateSize({ pan: true, animate: false })
      if (!bounds.isValid()) return
      const size = map.getSize()
      resizeBorders?.()
      const pad = national ? [size.x < 490 ? 8 : 12, 4] : [28, 22]
      map.setMinZoom(national ? 0 : 2)
      map.fitBounds(bounds, { padding: pad, animate: false, reset: true })
      initial = map.getZoom()
      map.setMinZoom(initial - 0.01)
      map.setMaxZoom(initial + 3)
      map.setMaxBounds(bounds.pad(0.62))
      annotate()
    }
    fit()
    map.on('moveend', annotate)
    container.addEventListener('mapview', (event) => {
      ctx.expanded = event.detail
      if (ctx.expanded) map.scrollWheelZoom.enable()
      else map.scrollWheelZoom.disable()
    })
    let drilling = false
    function drill() {
      if (cancelled || drilling || !initial || map.getZoom() < initial + 1.65) return
      const center = map.getSize().divideBy(2)
      const nearby = [...stats.keys()]
        .filter((id) => poly.has(id))
        .map((id) => {
          const bounds = poly.get(id).getBounds()
          const where = national && centers[id] ? L.latLng(...projectPref(id,...centers[id])) : bounds.getCenter()
          const pixel = map.latLngToContainerPoint(where)
          const d = pixel.distanceTo(center)
          const visible = map.getBounds().intersects(bounds)
          return { id, d, visible }
        })
        .filter((r) => r.visible)
        .sort((a, b) => a.d - b.d)
      if (nearby.length) {
        drilling = true
        requestAnimationFrame(() => {
          if (!cancelled) choose(key, nearby[0].id)
        })
      } else map.setZoom(initial + 1.5)
    }
    map.on('zoomend', drill)
    map.on('dblclick', (e) => map.setView(e.latlng, map.getZoom() + 1, { animate: false }))
    pane.addEventListener(
      'wheel',
      (e) => {
        if (!ctx.expanded && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          map.setZoomAround(map.mouseEventToContainerPoint(e), map.getZoom() + (e.deltaY < 0 ? 0.6 : -0.6))
        }
      },
      { passive: false },
    )
    observer = new ResizeObserver(fit)
    observer.observe(pane)
    container.querySelectorAll('[data-map]').forEach(
      (btn) =>
        (btn.onclick = () => {
          const action = btn.dataset.map
          if (action === 'fit') fit()
          else if (action === 'in') map.zoomIn(0.6)
          else if (action === 'out') {
            if (!national && map.getZoom() <= initial + 0.05) choose('pref', '')
            else map.zoomOut(0.6)
          }
        }),
    )
    const zero = metric === 'longRate' ? '0%' : '0'
    legend.innerHTML = `<div>${top ? `<span>${zero}</span><i>${colors.map((c) => `<em style="background:${c}"></em>`).join('')}</i><span>${summary({ [metric]: top }, metric)}</span>` : stats.size ? '長期掲載 0件（0%）' : '該当データなし'}</div>${!national ? '<small>灰色はサンプル対象外</small>' : ''}`
    legend.title = metricNames[metric] + 'の最大値に対して、2.5・5・10・20・40%を境に色分け'
  }
  run().catch((e) => {
    if (!cancelled) {
      console.error(e)
      pane.innerHTML = '<div class="empty">地図の読み込みに失敗しました。再読み込みしてください。</div>'
    }
  })
  return () => {
    cancelled = true
    observer?.disconnect()
    map?.remove()
  }
}
export function mapBody(national = false) {
  const key = national ? '<div class="jp-key"><div class="legend national"></div><span>地方境界</span></div>' : ''
  return `${key}<div class="mapStage${national?' national-stage':''}"><div class="map" aria-label="地域を選択できる求人分布図"></div><div class="mapControls">${[
    ['in', 'plus', '拡大'],
    ['out', 'minus', '縮小'],
    ['fit', 'focus', '全体を表示'],
  ]
    .map(([id, i, t]) => `<button data-map="${id}" aria-label="${t}" title="${t}">${icon(i, 17)}</button>`)
    .join('')}</div>${national?'':'<div class="legend"></div>'}</div>${national?'<div class="jp-figures" role="group" aria-label="主な都道府県の集計"></div>':''}`
}
