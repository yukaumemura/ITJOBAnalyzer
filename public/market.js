import {icon as I} from './icons.js'
import {calendarPages} from './calendar-model.js'
import {jobPages} from './publication.js'
import {fmt,pct} from './model.js'
import {workloadSummary} from './dashboard-model.js'

const pages = {
  dashboard: ['layout-dashboard','特定エリアステータス'],
  status: ['building-2','特定企業ステータス'],
  ranking: ['list-ordered','ランキング'],
}
export const isMarketPage = key => Object.hasOwn(pages, key)

const jobLinks={
  jobs:['briefcase-business','求人一覧'],
  talent:['users','人材マッチング'],
  dispatchdesk:['columns-3','派遣業務管理','常用雇用型派遣'],
  ...Object.fromEntries(Object.entries(jobPages).map(([k,v],i)=>[k,[['plus','sliders-horizontal','clock-3'][i],v]])),
  publish:['clipboard-list','派遣先の求人管理'],agencyInbox:['messages-square','派遣元の受信箱']
}
const entryLinks={
  'entry-work':['building-2','企業で初めて働く'],
  'entry-free':['laptop','初めて独立する'],
  'entry-compare':['layers','両方を比較'],
  'entry-ages':['chart-bar','新卒・中途の年代比較'],
  entry:['chart-column','新卒・中途の詳細分析']
}
export function marketMenu(view,prefix='market') {
  const links=prefix==='market'?pages:prefix==='entry'?entryLinks:prefix==='calendar'?
    Object.fromEntries(Object.entries(calendarPages).map(([id,title],i)=>[id,[['calendar-days','plus','clock-3','briefcase-business'][i],title]])):jobLinks
  const [symbol,title]=prefix==='entry'?['layers','未経験参入']:Object.values(links)[0]
  const items = Object.entries(links).map(([key,[icon,label,detail]]) => {
    const caption=detail?`<span>${label}<small>${detail}</small></span>`:label
    return `<a href="#${key}" ${key===view?'aria-current="page"':''}>${I(icon,18)}${caption}${key===view?I('check',16):''}</a>`
  })
  return `<button id="${prefix}-toggle" type="button" aria-expanded="false" aria-controls="${prefix}-links" class="${Object.hasOwn(links,view)?'current':''}">
    ${I(symbol,18)}${title}${I('chevron-down',15)}</button>
    <div id="${prefix}-links" hidden>${items.join('')}</div>`
}

// The menu stays in the navigation's tab order, even where the header scrolls horizontally.
export function bindMarketMenu(nav) {
  for(const key of ['market','entry','jobs','calendar'])bindDisclosure(nav,key)
}
export function bindDisclosure(nav,key,btn='#'+key+'-toggle'){
  const menu='#'+key+'-links'
  const trigger=()=>nav.querySelector(btn)
  const list=()=>nav.querySelector(menu)
  const close=()=>{
    if(!list()||list().hidden)return
    list().hidden=true
    trigger().setAttribute('aria-expanded','false')
  }
  function open(){
    const links=list(), rect=trigger().getBoundingClientRect()
    links.hidden=false
    links.style.left=Math.max(8,Math.min(key==='account'?rect.right-links.offsetWidth:rect.left,document.documentElement.clientWidth-links.offsetWidth-8))+'px'
    links.style.top=rect.bottom+4+'px'
    links.style.maxHeight=Math.max(100,innerHeight-rect.bottom-12)+'px'
    trigger().setAttribute('aria-expanded','true')
  }
  nav.addEventListener('click',e=>{
    if(e.target.closest(btn)){
      if(list().hidden)open()
      else close()
    }else if(e.target.closest(menu+' a')){
      if(e.target.closest('a').hasAttribute('aria-current'))trigger().focus({preventScroll:true})
      close()
    }
  })
  nav.addEventListener('keydown',e=>{
    if(!e.target.closest(btn+','+menu))return
    if(e.key==='Escape'&&!list().hidden){
      e.preventDefault()
      close()
      trigger().focus({preventScroll:true})
    }else if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault()
      if(list().hidden)open()
      const links=[...list().querySelectorAll('a')]
      const i=links.indexOf(e.target)
      const next=e.key==='ArrowDown'?i+1:(i<0?links.length-1:i-1)
      const item=links[(next+links.length)%links.length]
      item.focus({preventScroll:true})
      item.scrollIntoView({block:'nearest',inline:'nearest'})
    }
  })
  const outside=e=>{if(!e.target.closest(btn+','+menu))close()}
  document.addEventListener('click',outside)
  document.addEventListener('focusin',outside)
  nav.addEventListener('scroll',close,{passive:true})
  window.addEventListener('scroll',close,{passive:true})
  window.addEventListener('resize',close)
}

export const sections = [
  ['skillCard','スキル別需要','code-xml'],
  ['firm-ranking','企業別求人','building-2'],
  ['jtrend-rank','ライセンス','badge-check'],
  ['role-ranking','エンジニア不足','chart-no-axes-combined'],
  ['jtrend-speech','語学','globe'],
  ['jtrend-tools','開発環境・ツール','layers'],
]
export function rankIndex(summary){
  return `<div class="rank-index" role="group" aria-label="ランキングの項目">
    <div class="rank-scope">集計対象 <strong>${fmt(summary.postings)} 件</strong><span>／</span>${fmt(summary.firms)} 社</div>
    <div class="rank-jumps">${sections.map(([key,label,icon])=>`<button type="button" data-act="rankJump" data-id="${key}">${I(icon,16)}${label}</button>`).join('')}</div>
  </div>`
}

export function workloadCard(rows,month) {
  const {total,history}=workloadSummary(rows,month)
  const peak=Math.max(1,...history.map(x=>x.rate||0))
  const chart=history.map(({date,flagged,observed,rate})=>{
    const label=`${date}　記録 ${fmt(observed)}件、納期遅延または重大障害 ${fmt(flagged)}件`
    return `<div class="market-month" title="${label}" role="img" aria-label="${label}、${pct(rate)}">
      <div><span>${pct(rate)}</span><i style="height:${(rate||0)/peak*100}%"></i></div>
      <small>${Number(date.slice(-2))}月</small></div>`
  }).join('')
  return `<article class="card chart market-summary">
    <div class="chartHead"><h2>${I('clock-alert',20)}残業時間と開発状況</h2><span class="jtrend-tag">サンプル</span></div>
    ${!rows.length?'<p class="jtrend-none">条件に合う案件がありません。</p>':`<dl>
      <div><dt>月平均残業</dt><dd>${total.hours==null?'—':total.hours.toFixed(1)} <small>時間</small></dd>
      <small>記載のある ${fmt(total.known)} 件</small></div>
      <div><dt>開発炎上率</dt><dd>${total.rate==null?'—':total.rate.toFixed(1)} <small>%</small></dd>
      <small>直近6か月の記録から集計</small></div>
    </dl>
    <h3>開発炎上率の月別推移</h3>
    <div class="market-history">${chart}</div>
    <p class="jtrend-note">月ごとに、納期が14日以上遅れた案件または重大障害があった案件の割合を示します。</p>`}
    <div class="chartFoot"><button type="button" class="textBtn" data-act="viewWorkload">${I('chart-pie',17)}企業・案件別の内訳を見る</button>
    <button type="button" class="textBtn" data-act="guide">集計方法</button></div>
    </article>`
}
