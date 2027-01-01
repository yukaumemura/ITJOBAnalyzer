export const types=['工場','支店','本社','事業所','営業所','開発センター','その他']
export const access=['未確認','あり','条件付き','なし']
export const policies=['未確認','積極的','受入可','条件付き','現在は対象外']
export const facilities={parking:'駐車場',bike:'駐輪場（自転車）',moped:'原付・バイク',shuttle:'駅からの通勤バス'}
export const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function facts(l){
  const status=(name,v)=>`<div data-state="${safe(v)}"><dt>${safe(name)}</dt><dd>${safe(v||'未確認')}</dd></div>`
  return `<dl class="loc-facts">${[...Object.entries(facilities).map(([k,label])=>status(label,l[k])),status('新卒・未経験',l.grad),status('中途・未経験',l.mid)].join('')}</dl>`
}
export function locationDetails(l){
  const items=[['最寄り駅',l.station||'未確認'],['駅から徒歩',l.walk!==''&&l.walk!=null?l.walk+'分':''],
    ['通勤バス',[l.stop,l.minutes!==''&&l.minutes!=null?'乗車 '+l.minutes+'分':'',l.bus].filter(Boolean).join(' ／ ')],
    ['通勤条件',l.notes],['対象職種・条件',l.roles],['研修・受入体制',l.training],['情報確認日',l.asOf||'未確認']]
  return '<dl class="loc-info">'+items.filter(x=>x[1]).map(([k,v])=>`<div><dt>${k}</dt><dd>${safe(v)}</dd></div>`).join('')+'</dl>'
}
export function locationSummary(l){
  return l?`<div class="loc-summary"><strong>${l.demo?'【サンプル】':''}${safe(l.name)}　交通・未経験者の採用方針</strong>
    <p>${safe(l.city)}${safe(l.address||'（詳細住所は未確認）')}</p>${facts(l)}${locationDetails(l)}
    <small>拠点の方針です。個別の募集条件・受入枠を優先してください。</small></div>`:''
}
