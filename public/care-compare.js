import {careAxes,carePoint,survey} from './company-insights.js'
import {panel,foot,no,n,pc,h} from './viz-core.js'
import {monthName} from './model.js'
import {icon} from './icons.js'

const palette=['#195edd','#c34b12','#018070','#8347c6','#b52b6c','#006c94','#756408','#34478c']
const glyphs=['<circle r="4.6"/>','<path d="M0-5.5 5.5 0 0 5.5 -5.5 0Z"/>','<path d="M0-5.6 5.3 4.3 -5.3 4.3Z"/>','<rect x="-4" y="-4" width="8" height="8" rx=".6"/>']
const patterns=['','7 3','2 3','9 3 2 3']
const mark=(s,x,y)=>`<g transform="translate(${x},${y})" fill="${s.color}" stroke="white" stroke-width="1.25">${glyphs[s.symbol]}</g>`
const key=s=>`<svg viewBox="0 0 28 14" width="32" height="16" aria-hidden="true"><path d="M0 7H28" stroke="${s.color}" stroke-width="2.6" stroke-dasharray="${s.dash||'none'}"/>${mark(s,14,7)}</svg>`

// Keep each firm's style as others are added or removed. Reuse vacated colours first.
export function comparisonSeries(firms,month,names,enrich,styles=new Map()){
  const chosen=new Set(firms.map(s=>s.id))
  for(const id of styles.keys())if(!chosen.has(id))styles.delete(id)
  const taken=new Set(styles.values())
  let next=0
  return firms.map(({id,list},i)=>{
    if(!styles.has(id)){
      while(taken.has(next))next++
      styles.set(id,next++)
    }
    const slot=styles.get(id), symbol=slot%glyphs.length
    const color=palette[slot]||`hsl(${(slot*137.508).toFixed(2)},68%,38%)`
    return {id,name:names(id),i,color,symbol,dash:patterns[symbol],...survey(list.map(enrich),month)}
  })
}

// Choose common bounds for all visible respondents, with four equal steps.
function domain(series,zoom){
  if(zoom){
    const values=series.flatMap(s=>s.answers.map(a=>a.good*100/s.total))
    const low=Math.min(...values),high=Math.max(...values)
    for(const step of [1,2,3,4,5,10,15,20]){
      const start=Math.max(0,Math.min(100-4*step,Math.round((low+high)/2)-2*step))
      if((start===0||start<=low-.5)&&(start+4*step===100||start+4*step>=high+.5))return [start,step]
    }
  }
  return [0,25]
}

export function comparisonRadar(series,zoom=false){
  const shown=series.filter(s=>s.total)
  if(!shown.length)return no('グラフに表示する企業にチェックを入れてください。')
  const [start,step]=domain(shown,zoom)
  const scale=[1,2,3,4]
  const polygon=k=>careAxes.map((_,i)=>carePoint(i,k)).join(' ')
  const layers=shown.map(s=>{
    const points=s.answers.map((a,i)=>carePoint(i,(100*a.good/s.total-start)/(step*4)))
    return `<g class="cc-series" data-curve="${s.i}">
      <title>${h(s.name)}　${s.answers.map(a=>a.label+' '+pc(a.good,s.total)).join('、')}</title>
      <polygon points="${points.join(' ')}" fill="${s.color}" fill-opacity="${Math.min(.105,.28/shown.length)}" stroke="${s.color}" stroke-width="2.5" stroke-dasharray="${s.dash||'none'}"/>
      ${points.map(([x,y],i)=>`<g><title>${h(s.name)}　${s.answers[i].label}　${pc(s.answers[i].good,s.total)}（${n(s.answers[i].good)}人）</title>${mark(s,x,y)}</g>`).join('')}
    </g>`
  }).join('')
  return `<svg class="care-radar" viewBox="0 0 360 264" role="img" aria-label="育児支援満足度のレーダーチャート。${shown.length}社を比較。中心${start}%、外周${start+4*step}%。企業ごとの値は比較表に記載。">
   <g stroke-linejoin="round" aria-hidden="true">
    ${scale.map(k=>`<polygon points="${polygon(k/4)}" stroke="${k===4?'#9cb6d9':'#ccdaee'}" fill="none"/>`).join('')}
    ${careAxes.map(([label,x,y],i)=>`<path d="M180 150L${carePoint(i,1)}" stroke="#ccdaee"/><text x="${x}" y="${i?y:25}" text-anchor="middle" class="care-label">${label}</text>`).join('')}
    ${layers}
    <g text-anchor="end" class="care-scale">${scale.map(k=>`<text x="169" y="${154-105*k/4}">${start+step*k}</text>`).join('')}</g>
   </g>
  </svg><figcaption>${step<25?'<span class="cc-zoom-note">目盛り拡大中</span> ':''}中心 ${start}% 〜 外周 ${start+4*step}%<span class="cc-interval">1目盛り ${step}ポイント</span></figcaption>`
}

// Column headers double as the original series controls. Keep the same colour,
// symbol and slot when a company is unchecked or temporarily has no survey.
function companyColumn(s){
 const count=s.total?`<span>${n(s.sites)}拠点</span> <span>回答 ${n(s.total)}人</span>`:'条件に合う回答なし'
 return `<th scope="col" data-company-line="${s.i}" style="--series:${s.color}">
    <label class="cc-company"><span><input type="checkbox" data-series="${s.i}" aria-label="${h(s.name)}をグラフに表示" ${s.total?'checked':'disabled'}>${key(s)}</span>
    <b>${h(s.name).replace('株式会社','<span class="cc-suffix">株式会社</span>')}</b><small>${count}</small></label></th>`
}
export function comparisonTable(series){
 const rows=careAxes.map(([label],i)=>`<tr><td>${i+1}</td><th scope="row">${label}</th>${series.map(s=>{
   const a=s.answers[i]
   return `<td data-company-line="${s.i}" style="--series:${s.color}" title="${h(s.name)}　${a.label}　${s.total?n(a.good)+'人 / '+n(s.total)+'人':'回答なし'}">${pc(a.good,s.total)}</td>`
 }).join('')}</tr>`).join('')
 return `<div class="cc-scroll" tabindex="0" role="region" aria-label="企業ごとの育児支援満足度">
  <table class="cc-table" aria-label="育児支援満足度の企業比較" style="--companies:${series.length}">
   <colgroup><col><col>${series.map(()=>'<col>').join('')}</colgroup>
   <thead><tr><th scope="col">№</th><th scope="col">指標</th>${series.map(companyColumn).join('')}</tr></thead>
   <tbody>${rows}</tbody>
  </table></div>`
}

export function mountCareComparison(root,series,month){
  const available=series.filter(s=>s.total)
  const add=`<div class="vz-actions"><button type="button" class="btn btn-outline-primary" data-act="comparePick" aria-haspopup="dialog">${icon('plus',16)} 比較企業を追加</button></div>`
  const graph=`<div class="cc-chart">
      <figure class="care-figure" data-comparison-radar></figure>
      <div class="cc-range" role="group" aria-label="目盛りの範囲">
        <button type="button" data-range="full" aria-pressed="true">0〜100%</button>
        <button type="button" data-range="zoom" aria-pressed="false">差を拡大</button>
      </div>
    </div>`
  const content=series.length?`<div class="cc-layout">
    ${available.length?graph:no('選択した企業に該当する回答がありません。検索条件を変更してください。')}
    <div class="cc-legend">
      <div class="cc-toolbar"><strong aria-live="polite" data-show-count></strong>
        ${available.length>1?'<button type="button" class="textBtn" data-lines></button>':''}
      </div>
      ${comparisonTable(series)}
    </div>
  </div>${foot('企業名を押すと、その企業の線を表示・非表示にできます。満足度は5段階で「満足」「やや満足」と回答した人の割合です。総合評価と4つの制度は別々に集計しています。')}`:no('「比較企業を追加」から、比較したい企業を選んでください。')
  root.innerHTML=panel(3,content,'架空アンケート　'+monthName(month),add)
  if(!series.length)return
  const figure=root.querySelector('[data-comparison-radar]')
  const counter=root.querySelector('[data-show-count]')
  const all=root.querySelector('[data-lines]')
  const checks=[...root.querySelectorAll('[data-series]:enabled')]
  const range=root.querySelector('.cc-range')
  // Start close comparisons at a readable scale, labelled with the actual bounds.
  let zoom=available.length>1&&domain(available,true)[1]<=5
  function paint(){
    const shown=checks.filter(el=>el.checked).map(el=>series[+el.dataset.series])
    counter.textContent='表示中 '+shown.length+' / '+series.length+'社'
    if(all)all.textContent=shown.length===available.length?'すべて非表示':'すべて表示'
    const selected=new Set(shown.map(s=>s.i))
    root.querySelectorAll('[data-company-line]').forEach(cell=>cell.classList.toggle('cc-muted',!selected.has(+cell.dataset.companyLine)))
    if(!figure)return
    figure.innerHTML=comparisonRadar(shown,zoom)
    range.hidden=!shown.length
    const canZoom=shown.length>0&&domain(shown,true)[1]<25
    range.querySelector('[data-range="zoom"]').disabled=!canZoom
    const enlarged=canZoom&&zoom
    range.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(enlarged===(b.dataset.range==='zoom'))))
  }
  checks.forEach(box=>box.addEventListener('change',paint))
  if(all)all.onclick=()=>{
    const show=checks.some(el=>!el.checked)
    checks.forEach(el=>{el.checked=show})
    paint()
  }
  if(range)range.onclick=e=>{
    const b=e.target.closest('button')
    if(b){zoom=b.dataset.range==='zoom';paint()}
  }
  function highlight(i){
    if(!figure)return
    root.querySelectorAll('[data-company-line]').forEach(cell=>cell.classList.toggle('cc-hover',cell.dataset.companyLine===i))
    const active=figure.querySelector('[data-curve="'+i+'"]')
    figure.querySelectorAll('.cc-series').forEach(g=>g.classList.toggle('cc-faded',!!active&&g!==active))
  }
  root.querySelectorAll('[data-company-line]').forEach(row=>{
    row.onpointerenter=e=>{if(e.pointerType==='mouse')highlight(row.dataset.companyLine)}
    row.onpointerleave=()=>highlight(null)
    row.addEventListener('focusin',()=>highlight(row.dataset.companyLine))
    row.addEventListener('focusout',()=>highlight(null))
  })
  paint()
}
