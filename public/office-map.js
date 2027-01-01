import { icon } from './icons.js'
import { tiers } from './heat.js'
import { fmt, pct } from './model.js'
const html = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
let locationData
const readOffices = () => (locationData ??= fetch('./map/offices.json').then((r) => r.json()))

export function companyLayout(firms, age) {
  const panic = firms.filter((s) => s.level === 4).length
  return `<div class="mapStage offices">
    <div class="map" aria-label="企業名と案件数を表示する企業マップ"></div>
    <div class="heatActions">
       <button class="onlyHot" aria-pressed="false" ${panic ? '' : 'disabled'} title="長期掲載率40%以上の企業だけを表示">😱 のみ<span>${panic}社</span></button>
       <span>架空の企業・位置</span>
    </div>
    <div class="mapControls">${[
      ['in', 'plus', '拡大'],
      ['out', 'minus', '縮小'],
      ['fit', 'focus', '全社を表示'],
    ]
      .map(
        ([id, i, label]) =>
          `<button data-office="${id}" aria-label="${label}" title="${label}">${icon(i, 17)}</button>`,
      )
      .join('')}</div>
    <div class="mapCredit"><span class="baseStatus" role="status"></span><a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a></div>
    <div class="areaEmpty" hidden></div>
  </div><button class="heatLegend" data-act="severityHelp" aria-label="人手不足の目安と判定基準"><b>長期掲載率</b>${[1, 2, 3, 4, 0].map((i) => `<span>${i === 4 ? '😱' : `<i style="--tint:${tiers[i].color}"></i>`}${['保留', '15%未満', '15%〜', '30%〜', '40%〜'][i]}</span>`).join('')}${icon('info', 15)}</button>
  ${age ? '<p class="ageNotice">色は掲載期間の条件を外して計算。件数は絞り込み後です。</p>' : ''}`
}
const colors = (s) =>
  `--ink-pin:${s.tier.color};--wash:${s.tier.wash};--spread:${[0, 125, 175, 217, 270][s.level]}px;--opacity:${[0, 0.18, 0.35, 0.47, 0.66][s.level]}`
function layout(items, w, h) {
  const small = w < 480
  const blocked = [
    { x: 0, y: 0, w: w, h: 44 },
    { x: w - (small ? 48 : 62), y: h - 137, w: 65, h: 137 },
    { x: w - 110, y: h - 21, w: 110, h: 21 },
  ]
  const overlap = (a, b, gap) =>
    a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap
  for (const item of items) {
    const { x, y, s } = item
    const radius = s.level === 4 ? 18 : 14
    item.dot = { x: x - radius, y: y - radius, w: 2 * radius, h: 2 * radius }
    blocked.push(item.dot)
  }
  for (const item of items) {
    const { x, y, s } = item
    const width =
      Math.ceil(
        [...s.name].reduce((l, c) => l + (c.charCodeAt(0) > 127 ? 1 : 0.58), 0) * (small ? 12 : 13),
      ) +
      43 +
      String(s.postings).length * 8
    const height = 27,
      gap = s.level === 4 ? 21 : 17
    const side = x > w / 2 ? -1 : 1
    const offsets = [
      [0, -gap - height / 2],
      [0, gap + height / 2],
      [side * (width / 2 + gap), 0],
      [-side * (width / 2 + gap), 0],
      [width * 0.39 * side, -gap - height / 2],
      [width * 0.39 * side, gap + height / 2],
    ]
    if (s.level >= 3) {
      const sign = y > h / 2 ? 1 : -1
      for (const distance of [68, 99, 130, 161, 192]) {
        for (const dir of [sign, -sign])
          for (const delta of [0, 50 * side, -50 * side]) {
            offsets.push([delta, dir * distance])
          }
      }
    }
    for (let [dx, dy] of offsets) {
      const rect = {
        x: Math.max(6, Math.min(w - 6 - width, x + dx - width / 2)),
        y: y + dy - height / 2,
        w: width,
        h: height,
      }
      if (rect.y < 5 || rect.y + height > h - 5 || blocked.some((p) => overlap(rect, p, 1))) continue
      const offsetX = rect.x + width / 2 - x
      if (Math.abs(dy) > 49) {
        const lineBlocked = blocked.some((obstacle) => {
          if (obstacle === item.dot) return false
          for (let i = 0.12; i < 0.94; i += 0.06) {
            const pt = { x: x + offsetX * i, y: y + dy * i, w: 1, h: 1 }
            if (overlap(pt, obstacle, 0)) return true
          }
          return false
        })
        if (lineBlocked) continue
      }
      item.label = [Math.round(offsetX), Math.round(dy)]
      blocked.push(rect)
      break
    }
  }
}
export function mountCompanies(container, ctx) {
  const { filters: f, heat, choose } = ctx
  let expanded = ctx.expanded
  const el = container.querySelector('.map')
  const status = container.querySelector('.baseStatus')
  const empty = container.querySelector('.areaEmpty')
  const toggle = container.querySelector('.onlyHot')
  const zoomIn = container.querySelector('[data-office=in]')
  const zoomOut = container.querySelector('[data-office=out]')
  let cancelled = false,
    map,
    observer,
    onlyHot = false,
    minimum,
    renderFrame
  async function start() {
    const coords = (await readOffices())[f.city]
    if (cancelled) return
    if (!coords) throw Error('Unknown municipality')
    const where = (id) => L.latLng(coords[id][1], coords[id][0])
    const allBounds = L.latLngBounds(Object.keys(coords).map(where))
    map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: expanded,
      zoomSnap: 0.1,
      zoomDelta: 0.7,
      minZoom: 8,
      maxZoom: 18,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
      keyboard: true,
      doubleClickZoom: true,
      tapHold: false,
    })
    map.setView(allBounds.getCenter(), 13)
    map.setMaxBounds(allBounds.pad(1.5))
    const tiles = L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      referrerPolicy: 'no-referrer',
      maxZoom: 18,
      minZoom: 5,
      keepBuffer: 1,
      updateWhenIdle: true,
      className: 'streetTiles',
    })
    let loaded = 0,
      failed = 0
    tiles.on('tileload', () => {
      loaded++
      status.textContent = ''
    })
    tiles.on('tileerror', () => {
      failed++
      if (!loaded && failed > 1) status.textContent = '背景地図を取得できません　'
    })
    const washes = L.layerGroup().addTo(map)
    const dots = L.layerGroup().addTo(map)
    const displayed = () => (onlyHot ? heat.filter((s) => s.level === 4) : heat)
    function render() {
      if (cancelled) return
      const { x: w, y: h } = map.getSize()
      const items = displayed()
        .map((s) => ({ s, pos: where(s.id), ...map.latLngToContainerPoint(where(s.id)) }))
        .filter((p) => p.x > -18 && p.y > -18 && p.x < w + 18 && p.y < h + 18)
      layout(items, w, h)
      washes.clearLayers()
      dots.clearLayers()
      for (const { s, pos, label } of items) {
        const style = colors(s)
        if (s.level)
          L.marker(pos, {
            keyboard: false,
            interactive: false,
            pane: 'overlayPane',
            icon: L.divIcon({
              className: 'haloPin',
              iconSize: [0, 0],
              html: `<span style="${style}"></span>`,
            }),
          }).addTo(washes)
        if (label && Math.abs(label[1]) > 49) {
          const anchor = map.latLngToContainerPoint(pos)
          const destination = map.containerPointToLatLng(anchor.add(L.point(label[0], label[1])))
          L.polyline([pos, destination], {
            color: s.tier.color,
            opacity: 0.85,
            weight: 1.5,
            interactive: false,
            pane: 'shadowPane',
          }).addTo(washes)
        }
        const hint = `${s.name}　${s.postings}件　${s.level ? '長期掲載率 ' + pct(s.ref.longRate) : '判定保留'}`
        const text = `<span class="officeTag">${html(s.name)} <strong>${fmt(s.postings)}件</strong></span>`
        const pin = `<button type="button" style="${style};--dx:${label?.[0] ?? 0}px;--dy:${label?.[1] ?? -34}px" class="officeDot level${s.level} ${label ? 'named' : 'smallPin'}" data-act="office" data-id="${s.id}" aria-label="${html(hint)}" title="${html(hint)}"><span class="pinDisc">${s.level === 4 ? '😱' : label ? icon('building-2', 16) : s.postings}</span>${text}</button>`
        L.marker(pos, {
          interactive: false,
          keyboard: false,
          zIndexOffset: s.level * 800 + (label ? 300 : 0),
          icon: L.divIcon({ className: 'officeMarker', html: pin, iconSize: [0, 0] }),
        }).addTo(dots)
      }
      zoomIn.disabled = map.getZoom() >= 18
      zoomOut.title = map.getZoom() <= minimum + 0.05 ? '市区町村の地図に戻る' : '縮小'
      empty.hidden = items.length > 0
      if (!items.length)
        empty.innerHTML = heat.length
          ? '<button class="secondary" data-office="home">企業の位置に戻る</button>'
          : '<span>条件に合う案件がありません</span><button class="textBtn" data-act="reset">条件をリセット</button>'
    }
    function fit() {
      if (cancelled || !el.clientWidth) return
      map.invalidateSize({ pan: false })
      map.setMinZoom(8)
      const current = displayed()
      let viewBounds = current.length ? L.latLngBounds(current.map((s) => where(s.id))) : allBounds
      const small = map.getSize().x < 480
      map.fitBounds(viewBounds, {
        paddingTopLeft: [small ? 32 : 65, small ? 69 : 86],
        paddingBottomRight: [small ? 49 : 76, small ? 46 : 60],
        maxZoom: 15.5,
        animate: false,
      })
      minimum = map.getZoom()
      map.setMinZoom(minimum)
      render()
    }
    fit()
    tiles.addTo(map)
    container.addEventListener('mapview', (event) => {
      expanded = event.detail
      if (expanded) map.scrollWheelZoom.enable()
      else map.scrollWheelZoom.disable()
    })
    map.on('moveend', () => {
      cancelAnimationFrame(renderFrame)
      renderFrame = requestAnimationFrame(render)
    })
    el.addEventListener(
      'wheel',
      (e) => {
        if (!expanded && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          map.setZoomAround(map.mouseEventToContainerPoint(e), map.getZoom() + (e.deltaY < 0 ? 0.6 : -0.6))
        }
      },
      { passive: false },
    )
    toggle.onclick = () => {
      onlyHot = !onlyHot
      toggle.setAttribute('aria-pressed', String(onlyHot))
      const shown = displayed()
      container.querySelector('.nameList').innerHTML = icon('list', 16) + shown.length + '社の一覧'
      container.querySelector('.crumb span').textContent =
        fmt(shown.reduce((sum, s) => sum + s.postings, 0)) + '件'
      container.querySelector('[data-office=fit]').title = onlyHot ? '絞り込んだ企業を表示' : '全社を表示'
      fit()
    }
    container.addEventListener('click', (e) => {
      const action = e.target.closest('[data-office]')?.dataset.office
      if (action === 'in') {
        const targetZoom = Math.min(18, map.getZoom() + 0.7)
        const center = map.getCenter()
        const visible = displayed().filter((s) => map.getBounds().contains(where(s.id)))
        const nearest = visible.sort(
          (a, b) => map.distance(center, where(a.id)) - map.distance(center, where(b.id)),
        )[0]
        if (!nearest) {
          fit()
          return
        }
        const pt = map.latLngToContainerPoint(where(nearest.id))
        const size = map.getSize()
        const nearEdge =
          Math.abs(pt.x - size.x / 2) > size.x * 0.245 || Math.abs(pt.y - size.y / 2) > size.y * 0.245
        map.setView(nearEdge ? where(nearest.id) : center, targetZoom, { animate: false })
      }
      if (action === 'out') {
        if (map.getZoom() <= minimum + 0.05) choose('city', '')
        else map.zoomOut(0.7)
      }
      if (action === 'home' || action === 'fit') fit()
    })
    observer = new ResizeObserver(fit)
    observer.observe(el)
  }
  start().catch((error) => {
    if (!cancelled) {
      console.error(error)
      empty.hidden = false
      empty.innerHTML = '地図を表示できません。企業一覧をご利用ください。'
    }
  })
  return () => {
    cancelled = true
    cancelAnimationFrame(renderFrame)
    observer?.disconnect()
    map?.remove()
  }
}
