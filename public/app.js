import {mountExpenseRanking} from './expense-ranking.js'
import {businessWorkspace,desks} from './business-ui.js'
import {buildDirectory,directoryForRows} from './business-feed.js'
import {personalCandidate} from './personal-fit.js'
const businessPage=key=>Object.hasOwn(desks,key)
let business,businessKey,workspaceContext,businessFeed,feedMonth,legacyAnalysis=false
function directory(){
  if(feedMonth!==month){
    businessFeed=buildDirectory(data,month,statusView.enrich)
    feedMonth=month
  }
  return businessFeed
}
function toFirm(s,tab='overview'){
  f={...emptyFilters(),pref:s.pref,city:s.city,company:s.company}
  statusView.start(f,tab)
  goingStatus=view!=='status'
  navTo('status')
}
function mountCompanyAnalysis(host,rows){
  const sites=directoryForRows(directory(),rows)
  const panel=businessWorkspace({
    host,toast,go:navTo,openFirm:toFirm,
    openCandidates:(site,job)=>{
      workspaceContext={company:site.company,city:site.city,job:job?.id,ids:site.jobs.map(j=>j.id)}
      navTo('talent')
    },
    openArea:s=>{
      f={...emptyFilters(),pref:s.pref,city:s.city}
      Object.assign(regionPrefs,{mode:0,commute:0,query:'',offset:0})
      navTo('dashboard')
    }
  })
  return panel.mount('clients',sites,month)
}
function mountBusiness(){
  const root=$('#content'),page=view,context=workspaceContext
  workspaceContext=null
  let cancelled=false,cleanup
  dispose=()=>{cancelled=true;cleanup?.()}
  root.innerHTML='<p class="loading" role="status">マイページの登録情報を確認しています…</p>'
  async function show(){
    const session=await membership.matchContext(page==='talent')
    if(cancelled)return
    if(session.locked){
      business=null
      root.innerHTML='<div class="card panel">本人の登録情報を確認するには、<a href="#login">マイページにログイン</a>してください。</div>'
      return
    }
    if(!business||businessKey!==session.key){
      businessKey=session.key
      business=businessWorkspace({
        host:root,storage:regionStorage,storageKey:session.key,toast,go:navTo,openFirm:toFirm,openDetail:detail
      })
    }
    const profile=session.profile?personalCandidate(session.profile,session.filters):null
    cleanup=business.mount(page,directory(),month,context,profile)
    $('#live').textContent=headings[page]+'を表示中'
  }
  show().catch(()=>{
    if(cancelled)return
    root.innerHTML='<div class="card panel" role="alert">マイページと求人を読み込めませんでした。<button type="button" class="textBtn">再読み込み</button></div>'
    root.querySelector('button').onclick=()=>{workspaceContext=context;refresh()}
  })
}
const regionStorage={
 getItem:key=>localStorage.getItem('itja:'+key),
 setItem:(key,value)=>localStorage.setItem('itja:'+key,value)
}
import {marketSeries,regionalScope,marketJob} from './regional-source.js'
import {freshRegionState,mountRegional} from './regional-ui.js'
const regionPrefs=freshRegionState()
let regionData
import {careerPanel,marketReport} from './career-insights.js'
import {enableWeekdays} from './weekday-view.js'
import {companyIds,companySelection,withoutCompanies} from './company-selection.js'
import {isToyotaTown} from './toyota-towns.js'
import {jobCity,isWardFilter} from './wards.js'
import {validFirmTab} from './firm-view.js'
import {showIndicators} from './indicator-report.js'
import {reportScope} from './indicator-model.js'
import {intro,mountAtlas,activateAtlas} from './atlas.js'
import {jobPages,jobRoute} from './publication.js'
import {comparisonSeries,mountCareComparison} from './care-compare.js'
import {childcareCard} from './company-insights.js'
import {mountBulletins} from './urgent.js'
import {marketMenu,bindMarketMenu,isMarketPage,rankIndex,workloadCard} from './market.js'
import {regionReport,regionalCSV,monthlyCSV} from './area-model.js'
import {areaTitle,unknownArea,areaOverview,areaDetails,mountArea} from './area.js'
import {waterfall,mountBoxes,mountCompare,slopes} from './market-viz.js'
import {openChartGuide,goChart} from './chart-guide.js'
import {catalog} from './viz-core.js'
// Chart navigation uses the same pages and role checks as normal navigation.
import {spokenRanks,spokenText} from './spoken.js'
import {detailPairs} from './advanced.js'
import {industryFor} from './job-facts.js'
import {keywordIndex} from './entry-model.js'
import {mountRankings,projectDetail,rateText,hoursText} from './dashboard.js'
import {aggregate,projectRecord,period,labelsFor,categories} from './dashboard-model.js'
import {createFinder,jobCards,ageDetail} from './finder.js'
import {fullDescription,updateExpertise} from './finder-model.js'
import {createStudio,sparkIcon} from './chappy.js'
import {calendarPages} from './calendar-model.js'
import {createMembership} from './membership.js'
import {createEntryPaths} from './entry-paths.js'
import {entryRoutes,isEntryPath} from './entry-paths-model.js'
import { createInsights } from './insights.js'
import { createEntry } from './entry.js'
import { createStatus } from './status.js'
import { companyLayout, mountCompanies } from './office-map.js'
import { tiers, companyHeat } from './heat.js'
import { icon as I } from './icons.js'
import { mountMap, mapBody } from './regions.js'
import {
  months,
  roles,
  skillById,
  metricNames,
  labels,
  emptyFilters,
  dateAt,
  monthName,
  fmt,
  pct,
  createSample,
  endOf,snapshot,
  analysis,
  skillStats,
  breakdown,
} from './model.js'
const $ = (sel) => document.querySelector(sel)
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const btn = (act, body, cls = '', attr = '') =>
  `<button data-act="${act}" class="${cls}" ${attr}>${body}</button>`
const info = (label = '集計方法') =>
  btn('guide', I('info', 16), 'info', `aria-label="${label}" title="${label}"`)
const logo = (s) => `<img class="tech" src="./assets/tech/${s.icon}.svg" alt="">`
const navs = {
  entry: ['layers', '未経験参入'],
  compare: ['columns-3', '企業比較'],
  jobs: ['briefcase-business', '求人一覧'],
  contact: ['circle-question-mark','お問い合わせ'],
}
const accountTitles = {...jobPages,licenses:'ライセンス',provider:'派遣元のマイページ',briefing:'初回説明・引き継ぎ',...calendarPages,offers:'案件オファー・求人紹介履歴',review:'外勤・配属確認',contact:'お問い合わせ',publish:'派遣先の求人管理',agencyInbox:'派遣元の受信箱',boss:'派遣元のマイページ（責任者）',promo:'会社紹介・採用プロモ',voice:'相談・改善投稿',settings:'プロフィール設定',client:'派遣先のマイページ',sales:'派遣元のマイページ（営業）',engineer:'派遣元所属社員のマイページ',freelance:'フリーランスのマイページ',agency:'派遣元のマイページ（営業）',hr:'派遣元のマイページ（人事）',inbox:'お知らせ',work:'案件・派遣管理',training:'研修と受講履歴',standby:'待機エンジニア管理',register:'新規会員登録',login:'ログイン',admin:'サイト管理',adminSettings:'管理者ID・パスワード変更',adminLogout:'管理者ログアウト',adminRecover:'管理者の再設定',adminSupport:'お問い合わせ対応',logout:'ログアウト',password:'パスワード変更',recover:'パスワードの再設定',member:'マイページ'}
const accountPages = Object.keys(accountTitles)
const isStudio=k=>k==='chappy'||k==='iot'
let studio
const accountView = () => accountPages.includes(view)
const pageKey = () => {
  if (document.documentElement.hasAttribute('data-intro')) return 'home'
  const raw=location.hash.slice(1)
  legacyAnalysis=raw==='clients'
  const key=legacyAnalysis?'status':jobRoute(raw)
  if(raw!==key)history.replaceState(null,'',location.pathname+location.search+'#'+key)
  return businessPage(key)||isEntryPath(key)||isMarketPage(key)||isStudio(key)||accountPages.includes(key)||Object.hasOwn(navs,key)?key:'dashboard'
}
import {enableJobLicenses} from './license-picker.js'
import {enableLanguageInputs,sourceNote} from './language-ui.js'
import {showLanguages} from './language-report.js'
const languagePages=['dashboard','ranking','jobs','status','compare','entry',...Object.keys(entryRoutes)]
function openIndicators(initial=0){
  if(!languagePages.includes(view))return
  let filters=f,rows=a.rows,refine,listing
  let caption=headings[view]
  if(isEntryPath(view)){
    rows=pathsView.languageRows()
    refine=pathsView.matching
    caption+=' ／ '+pathsView.caption()
  }else if(view==='entry'){
    rows=insights.languageRows()
    refine=insights.matching
  }else if(view==='status'){
    rows=statusView.languageRows()
    filters=statusView.scope()
    refine=statusView.indicatorRefine
    caption+=' ／ '+statusView.indicatorName()
  }else if(view==='compare'){
    filters=withoutCompanies(f)
    rows=compareStats().flatMap(s=>s.list)
    refine=items=>items.filter(j=>pin.includes(j.company))
    caption+=' ／ '+(pin.map(id=>n('company',id)).join('・')||'企業未選択')
  }else if(view==='jobs'){
    const options=finder.listingResult()?.options
    listing=(day,query)=>entryView.search(snapshot(data.postings,day,{}),day,query,options).matches
    if(atlasDrill)caption+=' ／ '+atlasDrill.name
  }
  const scope=reportScope({data,f:filters,month,rows,listing,refine,
    missing:view==='dashboard'&&region.missing,restricted:view==='jobs'&&!!atlasDrill})
  const context=caption+' ／ '+(fullDescription(data,filters)||'全国')
  showIndicators({data,scope,filters,context,modal,initial,enrich:statusView.enrich,companies:view==='compare'?pin:[]})
}
function openLanguageReport(initial=''){
  const rows=isEntryPath(view)?pathsView.languageRows():view==='entry'?insights.languageRows():view==='status'?statusView.languageRows():view==='compare'?compareStats().flatMap(s=>s.list):a.rows
  showLanguages({rows,data,month,context:headings[view],modal,initial,open:item=>{f=emptyFilters();openAtlasJobs(item,f)}})
}
const headings = {
  ...desks,
  chappy:'チャッピーAI',iot:'現場IoT',
  status: '特定企業ステータス',
  ...Object.fromEntries(Object.keys(entryRoutes).map(k=>[k,'未経験参入'])),
  entry: '未経験参入',
  dashboard: '特定エリアステータス',
  ranking: 'ランキング',
  compare: '企業比較',
  jobs: '求人一覧',
}
let data,
  membership,
  finder, statusView,
  entryView, insights, pathsView, beginnerJobs=false,
  a,
  baseComparison, rankingExport, region,
  heat = [],
  month = months[0],
  f = emptyFilters(),
  view = pageKey(),
  metric = 'postings',
  skillTab = 'language',
  pin = [], compareOffset=0, pendingPins=[],
  dispose,
  hoverPopup,
  jobPage = 0,
  sort = 'new',
  expanded = false,
  compareLimit = 12
let atlasDrill=null
function openAtlasJobs({name,list,scope},base){
  atlasDrill={name,ids:new Set(list.map(j=>j.id))}
  if(scope&&scope!=='self'){
   f={...base}
   if(scope!=='jp'){
     f.pref=scope.slice(0,2)
     if(scope.length>2)f.city=scope
   }
  }
  entryView.reset()
  beginnerJobs=false
  navTo('jobs')
}
const dialog = $('#dialog'),
  pop = $('#popover')
let timer
function toast(t) {
  clearTimeout(timer)
  $('#toast').textContent = t
  $('#toast').hidden = false
  timer = setTimeout(() => ($('#toast').hidden = true), 3200)
}
const col = (label, text) => `<div><dt>${label}</dt><dd>${text}</dd></div>`
const table = (cols, rows, cls = '') =>
  `<div class="tableWrap"><table class="${cls}"><thead><tr>${cols.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`
const n = (key, id) => data.name(key, id)
const emptystate = (text) =>
  `<div class="empty">${I('search', 25)}<b>${text || '条件に一致する求人がありません'}</b>${btn('reset', '条件をリセット', 'textBtn')}</div>`
const title = (i, text, extras = '') => `<h2>${I(i, 21)}${text}${extras}</h2>`
const shortName = (id) => n('company', id).replace('株式会社', '')
const firmName = (id) =>
  `<span class="firmName"><span class="firmSymbol" style="--tone:${[219, 166, 266, 199, 26, 329][+id.slice(1) % 6]}">${I('building-2', 17)}</span>${esc(shortName(id))}</span>`
function pick(k, txt, icon, cls = '', more = '') {
  const active = !!f[k]
  return btn(
    'pick',
    (icon ? I(icon, 18) : '') + `<span>${esc(active ? n(k, f[k]) : txt)}</span>` + I('chevron-down', 16),
    'pick ' + cls + (active ? ' set' : ''),
    `data-key="${k}" aria-expanded="false" aria-label="${labels[k] || { metric: '地図の指標', month: '集計月', sort: '並び順' }[k] || txt}　${esc(active ? n(k, f[k]) : txt)}" ${more}`,
  )
}
function choose(k, id, keepCompany=false) {
  closePop()
  if (k === 'month') {month = id;atlasDrill=null}
  else if (k === 'metric') {
    metric = id
    return renderMain()
  } else if (k === 'sort') {
    sort = id
    jobPage = 0
    return updateRows()
  } else {
    if (['company','pref','city'].includes(k)) entryView.detachScope()
    if(f.more){
      const prop={skill:'skillIds',pref:'locations',city:'locations',role:'roles',work:'styles',contract:'contracts'}[k]
      if(prop)delete f.more[prop]
      if(!Object.keys(f.more).length)delete f.more
    }
    if(k==='company')delete f.companyScope
    f[k] = id
    if (k === 'pref') f.city = ''
    if (k === 'city' && id) {
      f.pref = id.slice(0, 2)
      if (!data.cities.some(c=>c.id===id)) {
        f.city = ''
        f.more = {...f.more,locations:[id]}
      }
    }
    if (k === 'company' && view === 'compare' && id) {
      pinCompany(id)
      f.company = ''
    }
    if (['city', 'pref'].includes(k) && !keepCompany && f.company && !hasFirm(f.company)) {
      f.company = ''
      toast('地域が変わったため、対象外の企業指定を解除しました。')
    }
  }
  refresh()
}
function hasFirm(id) {
  return data.postings.some(
    (j) => j.company === id && (!f.pref || j.pref === f.pref) && (!f.city || j.city === f.city),
  )
}
function refresh() {
  // Job lists need the current month's search result only. Other views use the full history.
  if(view==='dashboard')regionData=regionalScope(data,regionPrefs)
  if(businessPage(view)){drawShell();renderMain();return}
  if(view!=='jobs')a=analysis(view==='dashboard'?regionData:data,f,month,view==='dashboard'||view==='ranking')
  jobPage = 0
  compareLimit = 12
  baseComparison = view === 'compare' && (f.company||f.companyScope) ? analysis(data,withoutCompanies(f),month) : a
  compareOffset=0
  drawShell()
  renderMain()
  if (isEntryPath(view) || view === 'status' || view === 'entry' || view==='jobs' || accountView()) return
  $('#live').textContent = `${monthName(month)}、求人${fmt(a.rows.length)}件、${a.summary.firms}社`
}
function drawShell() {
  const showDesk=businessPage(view)
  document.body.classList.toggle('business-page',showDesk)
  document.title=accountTitles[view] ? accountTitles[view]+' | ITジョブアナライズ' : 'ITジョブアナライズ | '+headings[view]
  $('#nav').innerHTML = marketMenu(view) + Object.entries(navs)
    .map(
      ([k, [i, t]]) => k==='entry'?marketMenu(view,'entry'):k==='jobs'?marketMenu(view,'jobs'):
        `<a href="#${k}" ${view === k ? 'aria-current="page"' : ''}>${I(i, 18)}${t}${k === 'compare' && pin.length ? `<small>${pin.length}</small>` : ''}</a>`,
    )
    .join('')
  $('#help').innerHTML =
    btn('guide', I('database', 15) + 'サンプルデータ', 'sample','aria-label="使い方とサンプルデータ" title="使い方と集計方法"') +
    `<span class="divider"></span>` +
    `<a href="#chappy" class="cp-access" aria-label="チャッピーAI" title="チャッピーAI" ${isStudio(view)?'aria-current="page"':''}>${sparkIcon}<span>AI</span></a>`+
    '<div id="mb-nav"></div>'
  membership.header()
  const market=isEntryPath(view)||isMarketPage(view)||['jobs','entry','compare'].includes(view)
  $('main').classList.toggle('jf-layout',market)
  if(accountView()||showDesk){
    $('#toolbar').innerHTML=''
    $('#filters').innerHTML=''
    return
  }
  $('#toolbar').innerHTML =
    `<h1>${headings[view]}</h1><div>${languagePages.includes(view)?btn('indicators',I('chart-bar',17)+'25指標','secondary ix-button','aria-label="25指標の見方と計算式" aria-haspopup="dialog"')+btn('languageReport',I('code-xml',17)+'言語 A〜Z','secondary pl-head','aria-label="プログラミング言語 A〜Z"'):''}${pick('month', monthName(month), 'calendar-days', 'month')}${isStudio(view)?'':btn('csv', I('download', 17) + 'CSV出力', 'primary', 'title="表示中のデータをCSVファイルで保存"')}</div>`
  if (view === 'status') return
  if(isEntryPath(view))pathsView.activate(view)
  finder.mount($('#filters'),f,month,view,!market,view==='jobs'?entryView:null,beginnerJobs,isEntryPath(view)?pathsView:view==='entry'?insights:null,view==='jobs'?atlasDrill?.ids:null,()=>{
    atlasDrill=null
    if(view==='dashboard')Object.assign(regionPrefs,{mode:0,commute:0,offset:0,query:''})
  },view==='dashboard'?regionData.postings:data.postings)
  if(view==='compare')drawCompareFilters()
}
function delta(current, previous, key) {
  if (current == null || previous == null || (!previous && key !== 'longRate')) return '比較なし'
  const value = key === 'longRate' ? current - previous : (100 * (current - previous)) / previous
  return `<b class="${value > 0 ? 'up' : value < 0 ? 'down' : ''}">${value === 0 ? '' : I(value > 0 ? 'trending-up' : 'trending-down', 15)}${value > 0 ? '+' : ''}${value.toFixed(1)}${key === 'longRate' ? 'pt' : '%'}</b>`
}
function spark(key, color) {
  const vs = a.history.map((s) => s[key])
  if (vs.some((v) => v == null) || !Math.max(...vs)) return ''
  const min = Math.min(...vs),
    max = Math.max(...vs)
  const y = (i) => +(39 - ((vs[i] - min) / (max - min || 1)) * 33).toFixed(1)
  let path = `M2,${y(0)}`
  for (let i = 1; i < 12; i++) {
    let x = i * 10 + 2
    path += ` C${x - 6} ${y(i - 1)},${x - 4} ${y(i)},${x} ${y(i)}`
  }
  return `<svg class="spark" viewBox="0 0 116 52" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="grad${key}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".20"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs><path d="${path} L112 52 L2 52Z" fill="url(#grad${key})"/><path d="${path}" stroke="${color}" stroke-width="2.3" vector-effect="non-scaling-stroke" stroke-linecap="round" fill="none"/></svg>`
}
function kpis() {
  return `<section class="kpis" aria-label="主要指標">${[
    ['postings', 'briefcase-business', '件', '#286af8'],
    ['vacancies', 'users', '人', '#06ae91'],
    ['firms', 'building-2', '社', '#8554ed'],
    ['longRate', 'clock-3', '%', '#f28a30'],
  ]
    .map(([key, i, unit, c]) => {
      const v = a.summary[key],
        prev = a.history.at(-2)[key]
      return `<article class="card kpi" style="--color:${c}"><div class="kTitle"><span>${I(i, 18)}</span>${metricNames[key]}${key === 'longRate' ? info('長期掲載率の定義') : key==='firms'?btn('indicators',I('info',16),'info','data-id="16" aria-label="求人企業数の説明と計算式"'):''}</div>
    <button class="metric" data-act="history" data-id="${key}" aria-label="${metricNames[key]}の月別推移"><strong>${v === null ? '—' : key === 'longRate' ? v.toFixed(1) : fmt(v)}</strong>${v != null ? unit : ''}${spark(key, c)}</button>
    <div class="delta">前月比 ${delta(v, prev, key)}</div></article>`
    })
    .join('')}</section>`
}
function skillContent(full = false) {
  const all = skillStats(a.rows, skillTab),
    list = full ? all : all.slice(0, 6)
  return `<div class="chartHead">${title('chart-column', 'スキル別需要')}<div class="tabs">${[
    ['language', '言語'],
    ['framework', 'フレームワーク'],
  ]
    .map(([id, t]) => btn('tab', t, '', `data-id="${id}" aria-pressed="${skillTab === id}"`))
    .join('')}</div></div>
    ${
      list.length
        ? `<div class="skillLabels"><span>スキル</span><span>求人件数</span><span>割合</span></div>
    <div class="skills">${list.map((s) => btn('skill', `<span class="skillName">${logo(s)}${s.name}</span><i><em style="width:${(100 * s.count) / all[0].count}%"></em></i><strong>${fmt(s.count)}<small> 件</small></strong><span>${pct(s.rate)}</span>`, 'barRow' + (f.skill === s.id ? ' active' : ''), `data-id="${s.id}" title="${s.name}の条件を${f.skill === s.id ? '解除' : '適用'}"`)).join('')}</div>`
        : emptystate(skillTab === 'framework' && a.rows.length ? '該当するフレームワークの記載なし' : '')
    }
    <div class="chartFoot"><span>1求人に複数スキルを含む</span>${!full && all.length > 6 ? btn('allSkills', 'すべて表示' + I('chevron-right', 15), 'textBtn') : info('集計方法')}</div>`
}
function shortage() {
  const list = a.roles
  return `<div class="chartHead">${title('chart-no-axes-combined', 'エンジニア不足傾向', info('不足傾向の見方'))}</div>
    <p class="muted note">掲載が60日以上続く求人の割合で、募集の長期化を比較します。</p>
    ${!list.length ? emptystate() : table(['職種', '長期掲載率', '長期掲載', '求人件数'], list.map((r, i) => `<tr><td>${btn('role', `<span class="rank">${i+1}</span>${r.id}`, 'rowlink', `data-id="${r.id}"`)}</td><td><div class="ratio"><i><em style="width:${r.longRate}%"></em></i>${pct(r.longRate)}</div></td><td>${fmt(r.long)}件</td><td>${fmt(r.postings)}件</td></tr>`).join(''), 'roleTable')}
    <p class="muted note">長期掲載には採用条件や採用方針なども影響します。人数不足を直接測る指標ではなく、個人の採用可能性は推定できません。</p>`
}
function firmRanking(full = false) {
  return `<div class="chartHead">${title('building-2', '企業別求人ランキング')}<a class="textBtn" href="#compare">企業比較${I('chevron-right', 15)}</a></div><p class="muted note">企業名を選ぶと、その企業の求人一覧を確認できます。</p>${
    !a.firms.length
      ? emptystate()
      : table(
          ['企業名', '求人件数', '長期掲載率'],
          a.firms
            .slice(0, full ? undefined : 5)
            .map(
              (s, i) =>
                `<tr><td>${btn('firmJobs', `<span class="rank">${i + 1}</span>${esc(shortName(s.id))}`, 'rowlink', `data-id="${s.id}"`)}</td><td><b>${fmt(s.postings)}</b>件</td><td>${pct(s.longRate)}</td></tr>`,
            )
            .join(''),
        )
  }${!full && a.firms.length > 5 ? `<div class="chartFoot"><span>上位5社を表示</span>${btn('allFirms','全'+fmt(a.firms.length)+'社を表示','textBtn')}</div>` : ''}`
}
function mapCard() {
  const cityView = !!f.city
  const headAction = cityView
    ? btn('officeList', I('list', 16) + fmt(heat.length) + '社の一覧', 'nameList')
    : pick('metric', metricNames[metric], '', 'mini')
  const levels = f.pref
    ? `<div class="crumb">${btn('allArea', '全国', 'textBtn')}${I('chevron-right', 14)}${btn('prefArea', n('pref', f.pref), f.city ? 'textBtn' : '')}${cityView ? I('chevron-right', 14) + btn('mapCities', esc(n('city', f.city)) + I('chevron-down', 14), 'geoChoose') : ''}${cityView ? `<span>${fmt(a.summary.postings)}件</span>` : ''}</div>`
    : ''
  return `<article class="card mapCard ${expanded ? 'bigMap' : ''} ${cityView ? 'cityView' : ''}"><div class="chartHead">${title('map', cityView ? '企業別案件マップ' : '地域別求人マップ')}<div class="inline">${headAction}${btn('expand', I(expanded ? 'x' : 'maximize', expanded ? 20 : 17), 'iconBtn', `aria-label="地図を${expanded ? '元のサイズに戻す' : '拡大表示'}"`)}</div></div>
   ${levels}${cityView ? companyLayout(heat, f.age) : mapBody(!f.pref)}
   ${cityView ? '' : `<div class="mapEntry"><span>${I('map-pin', 16)}市区町村を選ぶと企業名・案件数を表示</span>${btn('mapCities', '企業マップを開く' + I('chevron-right', 15), 'textBtn')}</div>`}</article>`
}
const basisText = `<p class="mapDisclaimer">長期掲載率は人手不足を考えるための参考値です。実際の職場の状況や採用されやすさは判断できません。</p>`
function showTiers() {
  modal(
    '色と😱の見方',
    `<div class="guide"><p>市区町村ごとに、各社の募集中の求人に占める<strong>掲載60日以上の求人の割合</strong>を計算します。案件1件は求人IDの1件に対応します。</p>
    <ul class="tierList">${[4, 3, 2, 1, 0].map((i) => `<li style="--tint:${tiers[i].color}"><span>${i === 4 ? '😱' : '<i></i>'}${tiers[i].label}</span><b>${['案件5件未満', '15%未満', '15%以上30%未満', '30%以上40%未満', '40%以上'][i]}</b></li>`).join('')}</ul>
    <p>試作上の仮の基準です。色は企業の周辺に広げて表示しています。範囲は通勤距離や実際の影響範囲を表しません。</p><p>案件が5件未満の企業は割合が大きく変動するため判定を保留します。「掲載期間」で絞り込んだ場合も、色は掲載期間の条件を外して計算します。</p>${basisText}</div>`,
  )
}
function officeList() {
  const filtered = $('.onlyHot')?.getAttribute('aria-pressed') === 'true'
  const list = filtered ? heat.filter((s) => s.level === 4) : heat
  const rows = list
    .map((s) =>
      btn(
        'office',
        `<span class="heatMark" style="--tint:${s.tier.color}">${s.level === 4 ? '😱' : I('building-2', 16)}</span><span>${esc(s.name)}<small>${s.tier.label}　長期掲載率 ${pct(s.ref.longRate)}</small></span><strong>${fmt(s.postings)}件</strong>${I('chevron-right', 16)}`,
        'entryRow',
        `data-id="${s.id}"`,
      ),
    )
    .join('')
  modal(
    `${n('city', f.city)}の企業　${list.length}社`,
    `<div class="panelIntro">${fmt(list.reduce((sum, r) => sum + r.postings, 0))}件の案件　${btn('severityHelp', '判定基準を見る', 'textBtn')}</div><div class="selectList">${rows || emptystate()}</div>`,
  )
}
function officeDetail(id) {
  const s = heat.find((item) => item.id === id)
  if (!s) return
  const jobsByRole = breakdown(s.list, a.day, 'role').slice(0, 3)
  const skills = skillStats(s.list).slice(0, 4)
  modal(
    n('company', id),
    `<div class="officeProfile" style="--tint:${s.tier.color}">
    <div class="profileHeader">${I('map-pin', 16)}${n('pref', f.pref)} ${n('city', f.city)}　${monthName(month)}<span>サンプル</span></div>
    <div class="heatRead"><b>${s.level === 4 ? '😱 ' : ''}長期掲載率　${pct(s.ref.longRate)}</b><span>${s.tier.label}</span></div>
    <p class="heatWhy">${f.age ? '掲載期間の条件を外した' : ''}全${fmt(s.ref.postings)}件のうち、${fmt(s.ref.long)}件が掲載60日以上です。${s.level ? `判定の目安　${['', '15%未満', '15%以上30%未満', '30%以上40%未満', '40%以上'][s.level]}` : '5件未満のため判定を保留しています。'}</p>
    <dl class="details">${col('案件数', `<strong>${fmt(s.postings)}件</strong>　募集 ${fmt(s.vacancies)}人`)}${col('主な職種', jobsByRole.map((r) => '<span>' + esc(r.id) + ' ' + r.postings + '件</span>').join('、'))}${col('主なスキル', skills.map((r) => '<span>' + esc(r.name) + ' ' + r.count + '件</span>').join('、') || '記載なし')}</dl>
    ${basisText}
    <div class="st-office-link">${btn('firmStatus', I('building-2', 16) + '特定企業ステータス' + I('chevron-right', 15), 'textBtn', `data-id="${id}"`)}</div>
    <div class="actions">${btn('compareFirm', I('columns-3', 16) + '企業を比較', 'secondary', `data-id="${id}"`)}${btn('firmJobs', '案件を見る（' + s.postings + '件）', 'primary', `data-id="${id}"`)}</div>
  </div>`,
  )
}
function chooseMapCity() {
  const scope = f.city ? analysis(regionData, { ...f, city: '' }, month) : a
  const available = breakdown(scope.rows, scope.day, 'city')
  modal(
    '企業マップを開く',
    `<label class="input">${I('search', 17)}<input type="search" aria-label="企業マップの市区町村を検索" placeholder="市区町村名を入力"></label>
  <p class="muted note">${f.pref ? esc(n('pref', f.pref)) : '全国'}の対象地域から選択してください。</p><div class="selectList" id="cityChoices"></div>`,
  )
  const input = dialog.querySelector('input')
  function show() {
    const list = available.filter((s) =>
      normalize(n('pref', s.id.slice(0, 2)) + n('city', s.id)).includes(normalize(input.value)),
    )
    list.sort((a, b) => Number(b.id === '23211') - Number(a.id === '23211'))
    $('#cityChoices').innerHTML =
      list
        .map((s) =>
          btn(
            'openCity',
            `<span class="mapPickIcon">${I('map-pin', 17)}</span><span>${esc(n('city', s.id))}<small>${n('pref', s.id.slice(0, 2))}　${s.firms}社</small></span><strong>${fmt(s.postings)}件</strong>${I('chevron-right', 16)}`,
            'entryRow',
            `data-id="${s.id}"`,
          ),
        )
        .join('') ||
      '<p class="muted note">該当する地域がありません。検索語や絞り込み条件を変更してください。</p>'
  }
  show()
  input.oninput = show
}

function toggleMapView() {
  const card = $('.mapCard')
  if (!card) return
  expanded = !expanded
  document.body.classList.toggle('expanded', expanded)
  card.classList.toggle('bigMap', expanded)
  const control = card.querySelector('[data-act=expand]')
  control.setAttribute('aria-label', expanded ? '地図を元のサイズに戻す' : '地図を拡大表示')
  control.innerHTML = I(expanded ? 'x' : 'maximize', expanded ? 20 : 17)
  card.dispatchEvent(new CustomEvent('mapview', { detail: expanded }))
}
let initialMember
const careerJob=j=>({companyName:n('company',j.company),location:n('pref',j.pref)+' '+jobCity(n,j)})
function careerPage({profile,cases},mode){
  const rows=profile.skills.length?snapshot(data.postings,endOf(month),{}):[]
  const report=marketReport(profile,rows,labelsFor,careerJob,mode==='recommend'?10:0)
  return careerPanel(profile,report,{mode,context:monthName(month)+'・全国のサンプル求人',cases})
}
async function overlaySkills(host,rows,mode){
  if(!host)return
  try{
    await initialMember
    if(!host.isConnected)return
    const profile=await membership.savedSkills()
    if(!host.isConnected||!profile?.skills.length)return
    const report=marketReport(profile,rows,labelsFor,careerJob,5)
    host.innerHTML=careerPanel(profile,report,{mode,context:monthName(month)+'・絞り込み後のサンプル求人'})
  }catch{
    if(host.isConnected)host.textContent='職歴スキルとの照合を読み込めませんでした。'
  }
}
function renderMain() {
  dispose?.()
  dispose = null
  rankingExport = null
  document.body.classList.toggle('expanded', expanded)
  document.body.classList.toggle('mb-page',accountView())
  if(businessPage(view))return mountBusiness()
  if(accountView())return membership.mount(view)
  if(isStudio(view)){
    dispose=studio.mount($('#content'),view,a,f,month)
    return
  }
  if (view === 'dashboard') {
    region = regionReport(regionData,f,month,a)
    document.title = region.name+'の特定エリアステータス | ITジョブアナライズ'
    heat = f.city ? companyHeat(regionData, f, month, a) : []
    $('#content').innerHTML = (region.missing?'':'<section class="rg rg-card" id="rg-top" aria-label="地域分析の視点と絞り込み"></section>') + studio.banner() + areaTitle(region) + '<div id="ca-area"></div>' + intro(region) +
      (region.missing ? unknownArea(region) :
        '<div id="az-quick">'+kpis()+'</div><div id="rg-spot"></div><section id="er-area" class="er-panel" aria-label="派遣先別の交通費申請" hidden></section><div id="az-report"></div><div id="az-old">'+
        areaOverview(region) +
        `<div class="grid hero">${mapCard()}${workloadCard(a.rows.map(statusView.enrich),month)}</div>` +
        '<div id="rg-home"><section class="rg rg-card" id="rg-body" aria-label="地域別アクションとグラフ"></section></div>'+
        childcareCard(a.rows.map(statusView.enrich),month,region.name)+
        '<div class="vz-areas">'+waterfall(region)+'<div id="vz-box"></div></div>'+areaDetails(region)+'</div>')
    mountArea($('#content'),region)
    overlaySkills($('#ca-area'),a.rows,'area')
    const extra=$('#rg-body')
    const pro=extra&&mountRegional({
      top:$('#rg-top'),body:extra,region:region.name,month,state:regionPrefs,
      national:()=>regionData.postings.filter(j=>j.from<=a.day&&j.until>a.day).map(j=>marketJob(j,data,statusView.enrich)),
      series:marketSeries(a.series,data,statusView.enrich),conditions:fullDescription(data,f),
      modal,toast,storage:regionStorage,openJobs:openAtlasJobs,
      change:key=>{
        refresh()
        if(key)$('#rg-top')?.querySelector(`[data-filter="${key}"]`)?.focus({preventScroll:true})
      },
      jump:()=>{if(extra.hidden)$('#az-tabs [data-tabgo="0"]')?.click()}
    })
    const dropAtlas=mountAtlas({root:$('#content'),data:regionData,f,month,a,region,enrich:statusView.enrich,choose,modal,toast,openJobs:openAtlasJobs,
      onPage:tab=>{
        const ranking=$('#er-area')
        if(ranking){
          ranking.hidden=tab!==0&&tab!==12
          if(!ranking.hidden&&!ranking.hasChildNodes())Promise.resolve(initialMember).then(()=>{
            const desk=membership.providerDesk()
            if(desk&&ranking.isConnected&&!ranking.hidden&&!ranking.hasChildNodes())mountExpenseRanking(ranking,desk)
          })
        }
        if(!pro)return
        const target=$(tab?'#rg-spot':'#rg-home')
        if(extra.parentElement!==target)target.append(extra)
        pro.tab(tab)
      }
    })
    if(region.missing){dispose=dropAtlas;return}
    mountBoxes($('#vz-box'),region,data,f.role)
    const dropMap = (f.city ? mountCompanies : mountMap)($('.mapCard'), {
      filters: f,
      analysis: a,
      metric,
      choose,
      catalog: regionData,
      heat,
      expanded,
    })
    dispose=()=>{pro?.dispose();dropAtlas();dropMap?.()}
  } else if (view === 'ranking') {
    $('#content').innerHTML = rankIndex(a.summary) + `<div id="ca-rank"></div><div class="rank-page">
      <div class="grid rank-pair">
        <article id="skillCard" class="card chart">${skillContent()}</article>
        <article id="firm-ranking" class="card panel">${firmRanking()}</article>
      </div>
      <div id="vz-slopes">${slopes(a.rows,a.series.at(-2),skillTab,month)}</div>
      <section id="jtrend-rank" class="card jtrend"></section>
      <article id="role-ranking" class="card panel">${shortage()}</article>
      <section id="jtrend-speech" class="card jtrend"></section>
      <section id="jtrend-tools" class="card jtrend"></section>
    </div>`
    rankingExport=mountRankings(a.rows.map(statusView.enrich))
    overlaySkills($('#ca-rank'),a.rows,'ranking')
  } else if (view === 'status') {
    statusView.activate({})
    statusView.draw(month)
  } else if (isEntryPath(view)) dispose=pathsView.draw(a,month,f)
  else if (view === 'entry') insights.draw(a,month,f)
  else if (view === 'compare') renderCompare()
  else renderJobs()
}
let goingStatus = false
function navTo(path) {
  closePop()
  if (dialog.open) dialog.close()
  expanded = false
  if (view === path) refresh()
  else location.hash = path
}
window.addEventListener('hashchange', () => {
  if (document.documentElement.hasAttribute('data-intro')) {
    if(view==='status')statusView?.dispose()
    if(view==='entry')insights?.dispose()
    dispose?.()
    dispose=null
    dialog.close()
    closePop()
    view='home'
    document.body.classList.remove('mb-page','business-page','expanded')
    window.scrollTo(0,0)
    return
  }
  if (!data) {
    view=pageKey()
    startApplication()
    return
  }
  const prev = view
  const incomingScope=prev==='status'?statusView.scope():['dashboard','ranking','jobs','compare'].includes(prev)?f:{}
  if(prev==='status')statusView.dispose()
  if(prev==='entry')insights.dispose()
  view = pageKey()
  if(businessPage(view)&&!businessPage(prev)&&!workspaceContext){
    const {city,pref,company}=incomingScope
    workspaceContext=city||pref||company?{city,pref,company}:{}
  }
  if(view!=='jobs')atlasDrill=null
  expanded = false
  closePop()
  dialog.close()
  if(Object.hasOwn(calendarPages,view)&&membership.openCalendar(view))return
  if(view==='entry'&&prev==='jobs'&&beginnerJobs)insights.fromListing(entryView.analysisScope())
  if((view==='entry'||isEntryPath(view)) && prev==='status'){
    const {siteId,dept,...shared}=statusView.scope()
    f={...emptyFilters(),...shared}
  }
  if (view === 'status' && !goingStatus) {
    const company = f.company || ''
    statusView.activate({ ...f, company }, legacyAnalysis?'clients':company ? 'overview' : undefined)
  }
  goingStatus = false
  if(view==='compare'){
    const ids=companyIds(f)
    if(pendingPins.length){
      pin=[...new Set([...ids,...pendingPins])]
      pendingPins=[]
      f={...withoutCompanies(f),...companySelection(pin,[])}
    }else if(f.company||f.companyScope)pin=[...ids]
    else pin=analysis(data,f,month).firms.slice(0,2).map(s=>s.id)
  }
  refresh()
  window.scrollTo(0, 0)
})

function normalize(t) {
  return t.normalize('NFKC').toLowerCase().replace(/\s/g, '')
}
function jobs() {
  const list = [...a.rows]
  list.sort((x, y) =>
    sort === 'new' ? y.from - x.from : sort === 'old' ? x.from - y.from : y.salary - x.salary,
  )
  return list
}
const sortOptions = { new: '掲載日の新しい順', old: '掲載日の古い順', salary: '年収下限の高い順' }
function updateRows() {
  let list = jobs(),
    limit = 15
  let pages = Math.max(1, Math.ceil(list.length / limit))
  jobPage = Math.max(0, Math.min(jobPage, pages - 1))
  $('#jobCount').textContent = fmt(list.length) + '件'
  $('#live').textContent='検索結果 '+fmt(list.length)+'件'
  const scope=[atlasDrill?.name,fullDescription(data,f)].filter(Boolean).join(' ／ ')
  $('#jf-active').innerHTML=scope?'<span>'+esc(scope)+'</span>'+btn('reset','条件を解除','textBtn'):''
  $('#rows').innerHTML = !list.length
    ? emptystate()
    : jobCards(data,list.slice(jobPage*limit,jobPage*limit+limit),f,a.day) +
      `<div class="pager">${btn('prev', I('chevron-left', 16) + '前へ', 'secondary', jobPage ? '' : 'disabled')}${jobPage + 1} / ${pages} ページ${btn('next', '次へ' + I('chevron-right', 16), 'secondary', jobPage + 1 >= pages ? 'disabled' : '')}</div>`
  $('#sort').innerHTML = pick('sort', sortOptions[sort], '', 'mini')
}
function renderJobs() {
  $('#content').innerHTML = `<div class="ni-jobs-head"><div class="ni-segment">
    ${btn('jobSet', 'すべての求人','','data-id="all" aria-pressed="'+!beginnerJobs+'"')}
    ${btn('jobSet', '未経験から探す','','data-id="beginner" aria-pressed="'+beginnerJobs+'"')}
    </div><a href="#publish" class="secondary">${I('briefcase-business',17)}派遣先の求人管理</a><a href="#entry" class="textBtn">${I('chart-column',17)}未経験参入の分析</a></div><div id="live-posts"></div><div id="jobs-body"></div>`
  if(!beginnerJobs)$('#jobs-body').innerHTML =
    `<article class="card panel jobs"><div class="chartHead">${title('clipboard-list', '掲載中の求人', '<span id="jobCount"></span>')}<div class="inline"><div id="sort"></div></div></div><div id="jf-active"></div><div id="rows"></div></article>`
  showListing(finder.listingResult())
}
function showListing(result){
  f=result.filters
  a={day:result.day,rows:result.matches}
  jobPage=0
  mountBulletins($('#live-posts'),{modal,toast,advanced:f.more?.advanced,companies:f.company||f.companyScope?new Set(companyIds(f).map(id=>n('company',id))):null})
  if(beginnerJobs)return entryView.draw(result,month,$('#jobs-body'))
  updateRows()
}
function detail(id) {
  const j = a?.rows.find((job) => job.id === id) || data.postings.find(job=>job.id===id)
  if(!j)return
  const extraInfo = statusView.jobInfo(j)
  modal(
    j.title,
    `<p class="muted">${n('company', j.company)}　/　${j.id}</p><dl class="details">${col('勤務地', n('pref', j.pref) + ' ' + jobCity(n,j))}${col('拠点・部署', esc(extraInfo.site + ' / ' + extraInfo.dept))}${col('勤務帯', extraInfo.shift)}${col('求人票の研修',esc(extraInfo.training))}${col('職種', j.role)}${col('業界',industryFor(j))}${detailPairs(statusView.enrich(j)).map(([k,v])=>col(k,esc(v))).join('')}${col('語学',esc(spokenText(j)))}${col('職場の在籍例',ageDetail(j))}${col('募集人数', j.seats + '人')}${col('年収下限', j.salary + '万円')}${col('雇用・勤務形態', j.contract + '・' + j.work)}${col('掲載日', dateAt(j.from) + '（' + (endOf(month) - j.from + 1) + '日間）')}${col('スキル', j.skills.map((s) => n('skill', s)).join(' / '))}${col('必須ライセンス', esc(extraInfo.must))}${col('歓迎ライセンス', esc(extraInfo.nice))}${col('月間残業の目安',hoursText({hours:statusView.enrich(j).overtime}))}</dl>${projectDetail(j,month)}<div class="st-office-link">${btn('firmEducation',I('book-open',16)+'教育・研修制度','textBtn',`data-id="${j.company}"`)}${btn('firmFocus', '特定エリアステータスで分析' + I('chevron-right', 15), 'textBtn', `data-id="${j.company}"`)}</div><div class="actions">${btn('firmStatus', '特定企業ステータス', 'secondary', `data-id="${j.company}"`)}${btn('compareFirm', '企業を比較', 'primary', `data-id="${j.company}"`)}</div>`,
  )
}
function pinCompany(id) {
  if(!id)return
  if(view!=='compare'&&!pendingPins.includes(id))pendingPins.push(id)
  if(!pin.includes(id))pin.push(id)
}
const compareStats = () =>
  pin.map(
    (id) =>
      baseComparison.firms.find((j) => j.id === id) || {
        id,
        list: [],
        postings: 0,
        vacancies: 0,
        long: 0,
        salary: null,
        longRate: null,
      },
  )
function popular(s, kind) {
  return (
    skillStats(s.list, kind)
      .slice(0, 3)
      .map((r) => `<div class="topSkill">${logo(r)}${r.name}<span>${fmt(r.count)}件</span></div>`)
      .join('') || '—'
  )
}
function mainRole(s) {
  return breakdown(s.list, a.day, 'role')[0]?.id || '—'
}
function workStats(s){
  const dates=period(month)
  return aggregate(s.list.map(j=>projectRecord(statusView.enrich(j),dates)))
}
function comparison() {
  const ss = comparePage().map(s=>({...s,metrics:workStats(s)}))
  const items = [
    ['求人件数', (s) => `<strong>${fmt(s.postings)}</strong> 件`],
    ['募集人数', (s) => fmt(s.vacancies) + '人'],
    ['長期掲載率', (s) => pct(s.longRate) + ' <small>（' + s.long + '件）</small>'],
    ['求人が多い職種', mainRole],
    ['年収下限の平均', (s) => (s.salary != null ? s.salary + '万円' : '—')],
    ['月平均残業の目安',s=>hoursText(s.metrics)+' <small>（記載 '+fmt(s.metrics.known)+' 件）</small>'],
    ['開発炎上率（6か月）',s=>rateText(s.metrics)],
    ['語学',s=>spokenRanks(s.list).slice(0,3).map(x=>`<div class="topSkill">${x.name}<span>${fmt(x.count)}件</span></div>`).join('')||'—'],
    ['主なプログラミング言語', (s) => popular(s, 'language')],
    ['主なフレームワーク', (s) => popular(s, 'framework')],
    ['教育・研修制度', (s) => `<span>研修の記載 ${fmt(s.list.filter(j=>statusView.enrich(j).training!=='未確認').length)}件</span><br>${btn('firmEducation','制度の詳細','textBtn',`data-id="${s.id}"`)}`],
    ['企業の詳細', (s) => btn('firmStatus', '特定企業ステータス', 'textBtn', `data-id="${s.id}"`)],
    [
      '求人詳細',
      (s) => btn('firmJobs', '求人を見る', 'textBtn', `data-id="${s.id}" ${s.postings ? '' : 'disabled'}`),
    ],
  ]
  return `<article class="card panel compareBox"><div class="chartHead">${title('columns-3', '比較中の企業', '<span>' + pin.length + '社</span>')}${btn('emptyCompare', '選択をクリア', 'textBtn', pin.length ? '' : 'disabled')}</div>
    ${ss.length ? table(['比較項目', ...ss.map((s) => `<div class="companyHead">${firmName(s.id)}${btn('unpin', I('x', 17), 'iconBtn', `aria-label="${shortName(s.id)}を解除" data-id="${s.id}"`)}</div>`)], items.map(([name, fn]) => `<tr><td>${name}</td>${ss.map((s) => `<td>${fn(s)}</td>`).join('')}</tr>`).join(''), 'comparison') : '<div class="empty">「比較企業を追加」または下の一覧から企業を選んでください。</div>'}
    <p class="muted note">各社に同じ地域・職種・詳細条件を適用しています。残業は記載求人の平均です。開発炎上率は、架空の案件で納期が14日以上遅れたか重大障害が発生した月数を、記録月数で割った値です。${info()}</p></article>`
}
function updateChoices() {
  const candidates = f.companyScope&&!f.companyScope.explicit?a.firms:baseComparison.firms
  $('#firms').innerHTML =
    (!candidates.length
      ? '<p class="muted">一致する企業はありません。</p>'
      : table(
          ['比較', '企業名', '求人件数', '募集人数', '長期掲載率', '求人が多い職種'],
          candidates
            .slice(0, compareLimit)
            .map(
              (s) =>
                `<tr><td>${btn('toggle', I(pin.includes(s.id) ? 'check' : 'plus', 16) + (pin.includes(s.id) ? '選択中' : '追加'), pin.includes(s.id) ? 'checked' : 'secondary', `aria-pressed="${pin.includes(s.id)}" aria-label="${shortName(s.id)}を比較対象に追加または解除" data-id="${s.id}"`)}</td><td>${firmName(s.id)}</td><td>${fmt(s.postings)}件</td><td>${fmt(s.vacancies)}人</td><td>${pct(s.longRate)}</td><td>${mainRole(s)}</td></tr>`,
            )
            .join(''),
          'choices',
        )) +
    (candidates.length > compareLimit
      ? `<div class="pager">${btn('moreFirms', 'さらに表示', 'secondary')}</div>`
      : '')
}
const compareSize=4
const comparePage=()=>compareStats().slice(compareOffset,compareOffset+compareSize)
function drawCompareFilters(){
  $('#compare-filters').innerHTML=`<div class="en-rail">
    <div class="en-rail-heading"><strong>比較する企業</strong><small>${pin.length}社</small></div>
    <div class="ci-tags">${pin.map(id=>btn('unpin',esc(shortName(id))+I('x',15),'token',`type="button" data-id="${id}" aria-label="比較から${esc(shortName(id))}を外す"`)).join('')}</div>
    ${btn('comparePick',I('plus',16)+'比較企業を追加','btn btn-outline-primary','type="button" aria-haspopup="dialog"')}
  </div>`
}
const careStyles=new Map()
function renderCompare(){
  $('#content').innerHTML='<div id="vz-care-comparison"></div><div id="compare-tables"></div>'
  const series=comparisonSeries(compareStats(),month,id=>n('company',id),statusView.enrich,careStyles)
  mountCareComparison($('#vz-care-comparison'),series,month)
  renderCompareTables()
}
function renderCompareTables(){
  const end=Math.min(pin.length,compareOffset+compareSize)
  const pager=pin.length>compareSize?`<div class="ci-pages card"><strong>以下の表の比較対象　${compareOffset+1}〜${end} / ${pin.length}社</strong><div>${btn('cmpPrev','前へ','secondary',compareOffset?'':'disabled')}${btn('cmpNext','次へ','secondary',end===pin.length?'disabled':'')}</div></div>`:''
  $('#compare-tables').innerHTML=pager+`<div id="vz-pairs"></div><div id="comparison">${comparison()}</div><article class="card panel cmpList"><div class="chartHead">${title('building-2','比較する企業を選択')}</div><div id="firms"></div></article>`
  mountCompare($('#vz-pairs'),baseComparison.rows,comparePage(),data,statusView.enrich)
  updateChoices()
}
function repin(){
  finder.setCompanies(companySelection(pin,[]))
}
function closePop() {
  if (hoverPopup) hoverPopup.setAttribute('aria-expanded', 'false')
  pop.hidden = true
  pop.innerHTML = ''
  hoverPopup = null
}
function options(k) {
  if (k === 'month') return months.map((id) => [id, monthName(id)])
  if (k === 'metric') return ['postings', 'vacancies', 'longRate'].map((id) => [id, metricNames[id]])
  if (k === 'sort') return Object.entries(sortOptions)
  let list
  if (k === 'pref') list = data.prefs.map((p) => [p.id, p.name])
  if (k === 'city')
    list = data.cities
      .filter((c) => !f.pref || c.pref === f.pref)
      .map((c) => [c.id, c.name, f.pref ? '' : n('pref', c.pref)])
  if (k === 'role') list = roles.map((s) => [s, s])
  if (k === 'company') {
    const ids = new Set(
      data.postings
        .filter((j) => (!f.city || j.city === f.city) && (!f.pref || j.pref === f.pref))
        .map((j) => j.company),
    )
    list = data.companies.filter((c) => ids.has(c.id)).map((c) => [c.id, c.name])
    if (view === 'compare')
      return baseComparison.firms.filter((s) => !pin.includes(s.id)).map((s) => [s.id, n('company', s.id)])
  }
  return [['', k === 'pref' ? '全国' : 'すべての' + labels[k]], ...list]
}
function dropdown(target, k) {
  const same = hoverPopup === target
  closePop()
  if (same) return
  hoverPopup = target
  target.setAttribute('aria-expanded', 'true')
  let items = options(k),
    searchable = ['pref', 'city', 'company'].includes(k)
  const val = { metric, month, sort }[k] ?? f[k]
  const rect = target.getBoundingClientRect()
  pop.hidden = false
  pop.innerHTML =
    (searchable
      ? `<label class="input">${I('search', 16)}<input type="search" placeholder="${labels[k]}を検索" aria-label="${labels[k]}の候補を検索"></label>`
      : '') + '<div id="options"></div>'
  function list(q) {
    $('#options').innerHTML =
      items
        .filter(([, name, hint]) => normalize(name + (hint || '')).includes(normalize(q)))
        .map(([id, name, hint]) =>
          btn(
            'option',
            `<span>${esc(name)}${hint ? `<small>${hint}</small>` : ''}</span>${val === id ? I('check', 16) : ''}`,
            val === id ? 'selected' : '',
            `data-id="${id}" data-key="${k}"`,
          ),
        )
        .join('') || '<p class="muted">該当なし</p>'
  }
  list('')
  const width = Math.min(
    window.innerWidth - 24,
    Math.max(rect.width, k === 'company' ? 324 : searchable ? 228 : 167),
  )
  pop.style.width = width + 'px'
  pop.style.left = Math.max(12, Math.min(rect.left, window.innerWidth - 12 - width)) + 'px'
  const space = window.innerHeight - rect.bottom
  const above = space < Math.min(300, pop.offsetHeight) && rect.top > space
  pop.style.top = above ? 'auto' : rect.bottom + 6 + 'px'
  pop.style.bottom = above ? innerHeight - rect.top + 6 + 'px' : 'auto'
  $('#options').style.maxHeight =
    Math.max(120, Math.min(330, (above ? rect.top : space) - (searchable ? 80 : 24))) + 'px'
  if (searchable) {
    const input = $('#popover input')
    input.focus({ preventScroll: true })
    input.oninput = () => list(input.value)
  } else $('#options button')?.focus({ preventScroll: true })
}
function modal(name, html, wide = false) {
  closePop()
  dialog.className = wide ? 'wide' : ''
  dialog.innerHTML = `<div class="modalHd"><h2 id="dialogTitle">${esc(name)}</h2>${btn('close', I('x', 20), 'iconBtn', 'aria-label="閉じる"')}</div><div class="modalContent">${html}</div>`
  if (!dialog.open) dialog.showModal()
}
function guide() {
  modal(
    '使い方と集計方法',
    `<div class="guide">
  <div class="notice">サンプルデータを使用しています。47都道府県の162市区町村が対象で、企業・求人・人数・給与はすべて架空です。東京23区・政令指定都市の区別件数は架空の拠点に基づく集計です。</div>
  <h3>25指標の見方と計算式</h3><p>分析画面上部の「25指標」を開き、指標名や番号から検索できます。「週次レポート」では公開統計の変化を出典付きで確認できます。求人・求職は労働局の公表資料、ほかの指標は適用した条件に合う架空の求人が対象です。民間集計は出典と対象月を分けて表示しています。</p>
  <h3>会員登録</h3><p>マイページでは、エンジニア（フリーランス・派遣元所属社員）と企業（派遣元・派遣先）を選べます。派遣元の担当は営業・人事・責任者から切り替えられます。プロフィール設定から区分や検索条件を保存できます。登録情報はログイン中の本人にのみ表示されます。</p>\n  <h3>地域と企業を絞り込む</h3><p>右側の「勤務地」または地図から都道府県・市区町村を選べます。年齢・年代は職場の架空の在籍例で、応募条件とは別です。「スキル」では左のジャンルとスキル名で候補を探せます。同じジャンル内はどれか一つ、異なるジャンル間はすべてのジャンルに一致する求人が対象です。「求人を検索」で求人一覧を開きます。特定エリアステータス、ランキング、未経験参入、企業比較では「この条件で集計」を押します。灰色はサンプル対象外、白は条件に合う求人が0件の地域です。数値カードを押すと過去12か月の推移を確認できます。</p>
  <h3>特定エリアステータス</h3><p>右の「検索条件」の「勤務地」で地方を開き、地方全域・都道府県・市区町村を指定します。「全国」で勤務地だけを解除できます。「地域比較」で市区町村別の数字を確認できます。全国は前月、都道府県は全国、市区町村は都道府県全体と比較します。地域別のCSVは選択地域と周辺地域を同じ条件で集計し、未収録の地域は空欄にします。</p>
  <p>「ライセンス」では分野・等級・略称からライセンスを選び、求人票の必須・歓迎を指定できます。複数選択ではいずれかに一致する求人を表示し、「選んだライセンスをすべて含む」にも切り替えられます。詳細条件は開発工程や残業時間など9項目です。通勤時間は架空の出発地点からの目安です。プロジェクトの体制・金額・勤務条件もサンプルです。</p>
  <h3>ランキング</h3><p>上部の「特定エリアステータス」を開き「ランキング」を選ぶと、集計月と適用済みの検索条件を引き継ぎます。スキルや職種を押すとランキングを絞り込めます。企業別求人ランキングで企業名を押すと、その企業の求人一覧を開きます。CSVには各項目の上位以外も含めて出力します。</p>
  <h3>特定企業ステータス</h3><p>上部の「特定エリアステータス」から「特定企業ステータス」を開きます。企業名、都道府県、市区町村、工場・拠点、部署を選びます。初回はサンプル企業を表示します。右側のリセットで全社に戻ります。「残業時間と開発状況」で企業と案件の担当工程比率を比較できます。ライセンスの必須と歓迎を切り替えたり、部署別スキルの件数から求人を開いたりできます。条件照合と人員計画は入力に基づく試算です。拠点・部署と入力内容は比較や地域マップには引き継ぎません。</p>
  <h3>プログラミング言語</h3>${sourceNote()}<p>同じ求人に複数の言語があると、それぞれの言語に1件ずつ計上します。言語別の割合の合計は100%を超えることがあります。希少な言語を含む求人は操作確認用の架空の例です。</p><h3>未経験参入</h3><p>「企業で初めて働く」は職種経験不問の求人、「初めて独立する」は現在の実務年数で検討できるフリーランス受入候補を表示します。「両方を比較」では割合や件数から求人を確認できます。「新卒・中途の年代比較」では募集が終了した過去12か月の選考実績を、新卒と中途20代・30代・40代に分けて確認できます。独立候補の初受注可否と契約単価は未確認です。</p><p>「新卒・中途の詳細分析」では新卒・中途・比較から募集区分を選び、20タブで企業別の募集、配属例、研修などを分析します。「グラフ・機能一覧」で各図に移動できます。比較の合計は併記求人の重複を除外します。初任給の目安は提示年収下限の14分の1です。右の「未経験参入の詳細条件」は選択時に反映されます。年代・性別の図は選考が終了した架空の募集の集計です。個人の選考結果を予測するものではありません。</p>
  <h3>語学とビジネスチャット</h3><p>「語学」ではよく使われる言語、地域、言語名から選べます。「語学レベル」で使用レベルと使用場面を指定します。たとえば「英語」と「会議・打ち合わせ」を選ぶと、英語で会議を行う求人に絞れます。研修資料の言語は別項目です。「スキル」の「業務支援」にある「ビジネスチャットツール」とも組み合わせられます。言語や導入ツールは架空の求人に設定したサンプルです。</p>
  <h3>求人一覧の「未経験から探す」</h3><p>右側の「検索条件」で中途・新卒、経験条件、業界、業務で使う言語を選べます。スマホでは右上の「検索条件」から開きます。企業ステータスの概要から開くと企業・拠点・部署を引き継ぎます。職種経験と業界経験を分けて選択し、最初の仕事・研修・業務言語などを比較できます。どなたでも同じ求人を閲覧でき、国籍は判定に使いません。</p>
  <h3>育児支援満足度</h3><p>五角形のレーダーチャートで、総合評価と育休取得・復職支援・柔軟勤務・看護休暇の満足度を比較できます。外側ほど、5段階で4点か5点を付けた人の割合が高くなります。集計月と検索条件に合う拠点の架空アンケートを使っています。</p>
  <h3>求人発行と超特大炎上警報</h3><p>「求人一覧」のメニューから新規発行、内容更新、掲載休止・再開、削除・復元、発行履歴を開けます。特定企業ステータスの概要では案件ごとに派遣とフリーランスの必要人数と緊急度を設定できます。警報を付けた求人は派遣元の受信箱と営業のお知らせに届き、通常求人の前に表示されます。発行と通知は自分の試作環境の中だけで行われます。</p>
  <h3>同じ条件で企業を比較する</h3><p>企業比較では地域、職種、詳細条件を保ち、企業指定を比較対象に移します。初回は求人件数の多い企業を最大2社表示します。企業名の頭文字や上場市場から複数社を選べます。5社以上では4社ずつ切り替えて比較でき、CSVには全選択企業が入ります。CSV出力は開いているページが対象です。</p>
  <h3>求人とスキルの数え方</h3><p>選択月の末日に募集中の求人IDを1件ずつ数え、募集人数はその時点の募集枠、求人企業数は企業IDの重複を除いて集計します。前月比は同じ条件の前月末との比較です。年収下限の平均は求人1件を1票として計算します。</p>
  <p>各スキルの割合は、そのスキルが記載された求人数を対象の全求人件数で割った値です。複数スキルを持つ求人は各スキルで1件ずつ計上します。棒の長さは最上位を基準にしています。</p>
  <h3>開発環境と開発状況</h3><p>言語とフレームワークは求人のスキル欄から集計しています。その他のツールと月別の開発記録、工程別の工数配分はサンプルです。企業の工程比率は、条件に該当する案件の工数配分を同じ重みで平均して算出します。月平均残業は求人票に記載のある月間残業時間の平均です。求人1件を架空の1案件とし、掲載期間とは別に直近6か月の記録を設定しています。納期が14日以上遅れた月、または重大障害が発生した月を炎上月とし、同じ月に両方起きても1回と数えます。開発炎上率の分母は記録のある延べ月数です。</p>
  <h3>人材不足をどう読むか</h3><p><b>長期掲載率 ＝ 掲載開始日を含めて60日以上募集中の求人件数 ÷ 募集中の求人件数</b>。前月との差はポイント（pt）で示します。60日は試作用の仮の基準です。常時募集や条件の影響もあり、人材不足を断定することはできません。応募数や選考実績は含まれず、採用されやすさは判断できません。</p>
  <h3>企業別案件マップ</h3><p>市区町村を指定すると、架空の所在地に企業名と案件数が表示されます。地図を拡大すると重なっていた企業名が現れます。「😱 のみ」で特に長期化している企業に絞れます。地図上の企業を押すと職種・スキル・掲載期間を確認できます。</p><p>掲載60日以上の求人が15%未満は青緑、15%以上は黄、30%以上は赤、40%以上は濃い赤と😱で示します。5件未満は判定保留とし、掲載期間を指定しても色の計算からはその条件を外します。所在地はすべて架空です。</p>
  <h3>地図と素材</h3><p>企業地図の背景には<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院の地理院タイル（淡色地図）</a>を使用しています。</p><p>表示地域内の最大値に対する比率が2.5、5、10、20、40%を超えるごとに色が濃くなります。地図は概略図で、沖縄県は全国表示で移動し、一部離島を省略しています。</p><p>出典　国土交通省 国土数値情報「<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html" target="_blank" rel="noopener">行政区域データ 2025年版</a>」（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）を共同通信社が加工した japan-choropleth をさらに簡略化し、政令指定都市の区を統合。</p>
  <p>${['Leaflet', 'Lucide', 'Devicon', 'Inter', 'Bootstrap', 'Chart'].map((x) => `<a href="./assets/lib/${x.toLowerCase()}-LICENSE.txt" target="_blank" rel="noopener">${x}</a>`).join('　')}</p></div>`,
    true,
  )
}

function historyModal(key) {
  const unit = { postings: '件', firms: '社', vacancies: '人', longRate: '%' }[key]
  const max = Math.max(...a.history.map((s) => s[key]), 1)
  modal(
    metricNames[key] + 'の月別推移',
    `<p class="muted note">現在の条件で集計した各月末の値</p><div class="history">${a.history.map((s) => `<div><span>${monthName(s.date.slice(0, 7))}</span><i><em style="width:${(100 * (s[key] || 0)) / max}%"></em></i><b>${key === 'longRate' ? pct(s[key]) : fmt(s[key]) + unit}</b></div>`).join('')}</div>`,
  )
}
function csv(kind) {
  if(view==='dashboard'&&!kind){
    const downloads=[
      ['regions','map','地域別ステータス','選択地域と'+(region.pref?esc(region.prefName)+'の市区町村':'全都道府県')+'を比較'],
      ['monthly','chart-column','直近12か月の推移','求人数・企業数・募集人数・職種別の月末件数'],
      ['rows','briefcase-business','求人一覧','選択した地域・条件に当てはまる求人の明細'],
    ]
    modal('CSV出力',`<div class="ar-csv">${downloads.filter(([type])=>type==='regions'||!region.missing&&(type!=='rows'||a.rows.length))
      .map(([id,icon,title,help])=>btn('areaCSV',I(icon,22)+'<span>'+title+'<small>'+help+'</small></span>','',`data-id="${id}"`)).join('')}</div>`)
    return
  }
  if (isEntryPath(view)) return pathsView.csv()
  if (view === 'entry') return insights.csv()
  if (view==='jobs'&&beginnerJobs) return entryView.csv()
  if (view === 'status') return statusView.csv()
  const table = []
  if (kind==='regions')table.push(...regionalCSV(region))
  else if(kind==='monthly')table.push(...monthlyCSV(region))
  else if (view === 'ranking') {
    if (!a.rows.length) return toast('出力できるランキングがありません。')
    table.push(['分類','順位','項目','求人・案件数','割合(%)','長期掲載率(%)','必須(件)','歓迎(件)'])
    for(const [i,x] of skillStats(a.rows,skillTab).entries())
      table.push(['スキル別需要',i+1,x.name,x.count,x.rate.toFixed(1)])
    a.firms.forEach((x,i)=>table.push(['企業別求人',i+1,n('company',x.id),x.postings,'',x.longRate.toFixed(1)]))
    a.roles.forEach((x,i)=>table.push(['エンジニア不足傾向',i+1,x.id,x.postings,'',x.longRate.toFixed(1)]))
    rankingExport(table)
    for(const row of table)while(row.length<table[0].length)row.push('')
  } else if (view === 'compare') {
    if (!pin.length) return toast('比較する企業を選択してください。')
    table.push([
      '企業',
      '求人件数',
      '募集人数',
      '長期掲載件数',
      '長期掲載率(%)',
      '年収下限平均(万円)',
      '求人が多い職種',
      '語学(件数)','プログラミング言語(件数)',
      'フレームワーク(件数)',
      '月平均残業の目安(時間)','残業記載求人(件)','6か月の炎上月数','6か月の記録月数','開発炎上率(%)',
    ])
    for (const s of compareStats()) {
      const stats=workStats(s)
      const stack = (kind) =>
        skillStats(s.list, kind)
          .slice(0, 3)
          .map((r) => r.name + '(' + r.count + ')')
          .join(' / ')
      table.push([
        n('company', s.id),
        s.postings,
        s.vacancies,
        s.long,
        s.longRate?.toFixed(1),
        s.salary,
        mainRole(s),spokenRanks(s.list).slice(0,3).map(x=>x.name+'('+x.count+')').join(' / '),
        stack('language'),
        stack('framework'),
        stats.hours?.toFixed(1),stats.known,stats.flagged,stats.observed,stats.rate?.toFixed(1),
      ])
    }
  } else {
    const list = view === 'jobs' ? jobs() : a.rows
    if (!list.length) return toast('出力できる求人がありません。')
    table.push([
      '求人ID',
      '企業ID',
      '企業名',
      '求人名',
      '都道府県',
      '市区町村',
      '職種',
      '雇用形態',
      '勤務形態',
      '募集人数',
      '年収下限(万円)',
      '掲載開始日',
      '掲載日数',
      '60日以上',
      '業界',...detailPairs(statusView.enrich(list[0])).map(x=>x[0]),'語学','プログラミング言語',
      'フレームワーク',
      '必須ライセンス','歓迎ライセンス',...categories.slice(2).map(x=>x[1]),
      '月間残業の目安(時間)','6か月の炎上月数','6か月の記録月数','開発炎上率(%)',
    ])
    const dates=period(month)
    for (const j of list) {
      const info=statusView.jobInfo(j),rich=statusView.enrich(j),tags=labelsFor(rich),record=projectRecord(rich,dates)
      const stack = (kind) =>
        j.skills
          .map((k) => skillById[k])
          .filter((s) => s.kind === kind)
          .map((s) => s.name)
          .join(' / ')
      table.push([
        j.id,
        j.company,
        n('company', j.company),
        j.title,
        n('pref', j.pref),
        jobCity(n,j),
        j.role,
        j.contract,
        j.work,
        j.seats,
        j.salary,
        dateAt(j.from),
        a.day - j.from + 1,
        a.day - j.from >= 59 ? '該当' : '非該当',industryFor(j),...detailPairs(rich).map(x=>x[1]),spokenText(j),
        stack('language'),
        stack('framework'),
        info.must,info.nice,...categories.slice(2).map(([k])=>tags[k].join(' / ')),
        record.hours,record.flagged,record.observed,record.rate?.toFixed(1),
      ])
    }
  }
  const conditions = fullDescription(data,kind==='regions'?{...f,pref:'',city:'',more:{...f.more,locations:[]}}:f) || (kind==='regions'?'地域ごとに集計':'全国・全条件')
  const csv = table
    .map((row, i) =>
      [...(i ? ['サンプル', dateAt(a.day), conditions] : ['データ種別', '基準日', '絞り込み条件']), ...row]
        .map((cell) => '"' + String(cell ?? '').replaceAll('"', '""') + '"')
        .join(','),
    )
    .join('\r\n')
  const link = document.createElement('a')
  link.download =
    'ITジョブアナライズ_サンプル_' + (view === 'compare' ? '企業比較' : view === 'ranking' ? 'ランキング' : kind==='regions'?'特定エリアステータス':kind==='monthly'?'月別推移':'求人一覧') + '_' + month + '.csv'
  link.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 15000)
  toast(fmt(table.length - 1) + '件のCSVを作成しました。')
}
function applySearch(filters,target,entryOptions,live){
  if(live)return showListing(live)
  if(view==='compare'&&target==='compare'){
    pin=[...companyIds(filters)]
    pendingPins=[]
  }
  if(entryOptions){
    entryView.setOptions(entryOptions)
  }else if(target==='jobs'){
    beginnerJobs=false
    entryView.reset()
  }else entryView.detachScope()
  f=filters
  if(target===view){
    refresh()
    window.scrollTo(0,0)
  }else navTo(target)
}
function reset() {
  regionPrefs.mode=regionPrefs.commute=regionPrefs.offset=0
  regionPrefs.query=""
  atlasDrill=null
  studio?.reset()
  insights.reset()
  pathsView.reset()
  entryView.reset()
  f = emptyFilters()
  metric = 'postings'
  skillTab = 'language'
  sort = 'new'
  refresh()
}
function handle(e) {
  const el = e.target.closest('[data-act]'),
    action = el?.dataset.act
  if (action !== 'pick' && !pop.contains(e.target)) closePop()
  if (!el) return
  const { id, key } = el.dataset
  switch (action) {
    case 'pick':
      dropdown(el, key)
      break
    case 'option':
    case 'area':
      choose(key, id)
      break
    case 'areaSelect':
    case 'areaParent':
    case 'areaNation':
      choose(action==='areaSelect'?key:'pref',action==='areaSelect'?id:action==='areaParent'?f.pref:'',true)
      window.scrollTo(0,0)
      break
    case 'areaJobs':
      if(regionPrefs.mode||regionPrefs.commute)return openAtlasJobs({name:region.name+'・勤務形態と通勤条件を適用',list:a.rows})
      beginnerJobs=false
      entryView.reset()
      navTo('jobs')
      break
    case 'areaGuide':
      openChartGuide(modal)
      break
    case 'mapCities':
      chooseMapCity()
      break
    case 'openCity':
      dialog.close()
      choose('city', id)
      break
    case 'office':
      officeDetail(id)
      break
    case 'severityHelp':
      showTiers()
      break
    case 'officeList':
      officeList()
      break
    case 'prefArea':
      choose('city', '')
      break
    case 'allArea':
      choose('pref', '')
      break
    case 'clear':
      choose(key, '')
      break
    case 'reset':
      dialog.close()
      reset()
      break
    case 'history':
      historyModal(id)
      break
    case 'guide':
      guide()
      break
    case 'close':
      dialog.close()
      break
    case 'tab':
      skillTab = id
      if($('#vz-slopes'))$('#vz-slopes').innerHTML=slopes(a.rows,a.series.at(-2),skillTab,month)
      $('#skillCard').innerHTML = skillContent()
      if (dialog.open) modal('すべてのスキル', skillContent(true), true)
      break
    case 'skill':
      dialog.close()
      choose('skill', f.skill === id ? '' : id)
      break
    case 'role':
      dialog.close()
      choose('role', f.role === id ? '' : id)
      window.scrollTo(0, 0)
      break
    case 'allSkills':
      if(skillTab==='language')return openLanguageReport()
      modal('すべてのスキル', skillContent(true), true)
      break
    case 'allFirms':
      modal('全企業の求人件数',firmRanking(true),true)
      break
    case 'rankJump': {
      const section=document.getElementById(id)
      if(!section)break
      section.tabIndex=-1
      section.focus({preventScroll:true})
      section.scrollIntoView({block:'start'})
      break
    }
    case 'expand':
      toggleMapView()
      break
    case 'areaCSV':
      dialog.close()
      csv(id)
      break
    case 'indicators':return openIndicators(Number(id)||0)
    case 'languageReport':return openLanguageReport()
    case 'csv':
      csv()
      break
    case 'cmpPrev':
    case 'cmpNext':
      compareOffset+=action==='cmpPrev'?-compareSize:compareSize
      renderCompareTables()
      $('.ci-pages button:not(:disabled)')?.focus({preventScroll:true})
      break
    case 'comparePick':
      finder.openCompanies(pin)
      break
    case 'compareAdd':
      dialog.close()
      pinCompany(id)
      repin()
      break
    case 'toggle':
      if (pin.includes(id)) pin = pin.filter((x) => x !== id)
      else pinCompany(id)
      repin()
      break
    case 'unpin':
      pin = pin.filter((x) => x !== id)
      repin()
      break
    case 'emptyCompare':
      pin = []
      repin()
      break
    case 'moreFirms':
      compareLimit += 15
      updateChoices()
      break
    case 'prev':
    case 'next':
      jobPage += action === 'next' ? 1 : -1
      updateRows()
      $('.jobs').scrollIntoView({ block: 'start' })
      break
    case 'job':
      detail(id)
      break
    case 'jobSet':
      beginnerJobs=id==='beginner'
      refresh()
      break
    case 'firmJobs':
      beginnerJobs=false
      delete f.companyScope
      f.company = id
      navTo('jobs')
      break
    case 'viewWorkload':
      statusView.start(f,'workload')
      goingStatus=true
      navTo('status')
      break
    case 'firmFocus':
      delete f.companyScope
      f.company = id
      navTo('dashboard')
      break
    case 'award':
    case 'firmEducation':
    case 'firmStatus':
      statusView.start({ ...f, company: id || f.company }, action === 'firmEducation'?'education':action === 'award' ? 'award' : 'overview')
      goingStatus = view !== 'status'
      navTo('status')
      break
    case 'compareFirm':
      delete f.companyScope
      f.company = id
      navTo('compare')
      break
  }
}
window.addEventListener('keydown', (e) => {
  if (!pop.hidden) {
    if (e.key === 'Escape') {
      hoverPopup?.focus()
      closePop()
      return
    }
    if (e.key === 'Enter' && e.target.matches('#popover input')) $('#options button')?.click()
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      let items = [...document.querySelectorAll('#options button')],
        i = items.indexOf(document.activeElement)
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
    }
  } else if (e.key === 'Escape' && !dialog.open && expanded) {
    toggleMapView()
  }
})
window.addEventListener('resize', closePop)
window.addEventListener('scroll', closePop, { passive: true })
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    let r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close()
  }
})
async function init() {
  const areas=await fetch('./map/areas.json').then((r) => r.json())
  if(document.documentElement.hasAttribute('data-intro')){starting=false;return}
  data=createSample(areas)
  data.keywordTest=keywordIndex(data)
  finder=createFinder(data,modal,applySearch,j=>statusView.enrich(j))
  const params = new URLSearchParams(location.search)
  activateAtlas(Number(params.get('atlas')))
  const cityId = params.get('city')
  statusView = createStatus(data, {
    mountCompanyAnalysis,
    overlaySkills,
    jobs:(name,list)=>{f=emptyFilters();openAtlasJobs({name,list},f)},
    pin:id=>{pinCompany(id);if(pin.includes(id))toast('企業比較に追加しました。')},
    setMonth:v=>{month=v},
    syncCompany:next=>{
      f={...withoutCompanies(f),company:next.company||'',...(next.companyScope?{companyScope:next.companyScope}:{})}
    },
    syncExpertise:next=>{f=updateExpertise(f,next)},
    modal,
    toast,
    jump: (path, base) => {
      if(path==='beginnerJobs'){
        const {siteId,dept,...shared}=base
        f={...emptyFilters(),...shared}
        beginnerJobs=true
        entryView.reset({siteId,dept})
        return navTo('jobs')
      }
      f = { ...emptyFilters(), ...base }
      navTo(path)
    },
  })
  entryView=createEntry(data,{
    enrich:statusView.enrich,modal,toast,choose,redraw:refresh,
    openStatus:j=>{
      statusView.start({...f,company:j.company,pref:j.pref,city:j.city,siteId:j.siteId})
      goingStatus=true
      navTo('status')
    },
  })
  pathsView=createEntryPaths(data,{navigate:navTo,recount:()=>finder.recount(),monthName})
  insights=createInsights(data,{
    openJobs:({name,list})=>{f=emptyFilters();openAtlasJobs({name,list},f)},
    pin:id=>{pinCompany(id);if(pin.includes(id))toast('企業比較に追加しました。')},
    enrich:statusView.enrich,modal,toast,detail:entryView.detail,recount:()=>finder.recount(),
    setSector:value=>{
      f.more={...f.more,advanced:{...f.more?.advanced,sector:[value]}}
      refresh()
    },
    toJobs:(scope,more={})=>{
      f={...(more.company?withoutCompanies(f):f),...more}
      entryView.reset(scope)
      beginnerJobs=true
      navTo('jobs')
    }
  })
  membership=createMembership(data,{
    careerPage,
    toast,modal,apply:(profile,path)=>{
      const {pref,city,role,skill,contract}=profile
      f={...emptyFilters(),pref,city,role,skill,contract}
      if(path==='compare')pin=[]
      entryView.reset()
      if(path==='jobs')beginnerJobs=true
      navTo(path)
      toast('登録した検索条件を適用しました。')
    }
  })
  studio=createStudio(data,{
    detail,toast,modal,enrich:statusView.enrich,
    setFilters(next){f={...next};entryView.detachScope();refresh()}
  })
  const destination=jobRoute(params.get('page'))
  if(businessPage(destination)||accountPages.includes(destination)||isStudio(destination)){
    view=destination
    const section=view==='engineer'?params.get('section'):null
    history.replaceState(section?{engineerSection:section}:null,'',location.pathname+'#'+view)
  }
  if(legacyAnalysis||destination==='clients')params.set('tab','clients')
  const companyId = params.get('company')
  if(params.get('filter')==='company'&&(!location.hash||!languagePages.includes(view)))view='status'
  const pathPage=isEntryPath(params.get('page'))?params.get('page'):''
  const entryPath=!!pathPage||params.get('page')==='entry'
  const jobPath=params.get('page')==='jobs'
  if (entryPath || jobPath || data.companies.some((c) => c.id === companyId) || validFirmTab(params.get('tab'))) {
    const scope = emptyFilters()
    if (data.companies.some((c) => c.id === companyId)) scope.company = companyId
    if (data.cities.some((c) => c.id === cityId)) {
      scope.city = cityId
      scope.pref = cityId.slice(0, 2)
    }
    if((entryPath||jobPath)&&(isWardFilter(cityId)||isToyotaTown(cityId))){
      scope.pref=cityId.slice(0,2)
      scope.more={locations:[cityId]}
    }
    if(entryPath||jobPath){
      f=scope
      view=jobPath?'jobs':pathPage||'entry'
      const track=params.get('track')==='grad'?'grad':'mid'
      if(jobPath){
        beginnerJobs=params.get('section')==='beginner'||params.has('track')
        entryView.reset({track,mode:'role'})
      }else if(!pathPage){
        insights.reset(track,params.get('cert')||'')
        insights.start(Number(params.get('analysis')),params.get('track')==='compare')
      }
    } else {
      if(['gap','orders','education','workload'].includes(params.get('tab'))&&!scope.company)scope.company='C007'
      statusView.start(scope, validFirmTab(params.get('tab')) ? params.get('tab') : 'overview')
      view = 'status'
    }
    history.replaceState(null, '', location.pathname + '#'+view)
  }
  const graph=Number(params.get('graph'))
  if(catalog[graph]){
    const target=catalog[graph][0]
    view=params.get('page')===catalog[graph][5]&&catalog[graph][5]||target
    if(view==='status')statusView.start({...f,company:f.company||'C007'},'workload')
    history.replaceState(null,'',location.pathname+'#'+view)
  }
  const prefId=params.get('pref')
  if(view==='dashboard'&&data.prefs.some(c=>c.id===prefId)){
    f.pref=prefId
    history.replaceState(null,'',location.pathname+'#dashboard')
  }
  if((view==='dashboard'||view==='ranking')&&(isWardFilter(cityId)||isToyotaTown(cityId))){
    f.pref=cityId.slice(0,2)
    f.more={locations:[cityId]}
  }
  if(view==='dashboard'&&cityId&&!data.cities.some(c=>c.id===cityId)&&data.areas.some(p=>p.cities.some(([id,name])=>id===cityId&&name!=='所属未定地'))){
    f.pref=cityId.slice(0,2)
    f.more={locations:[cityId]}
    history.replaceState(null,'',location.pathname+'#dashboard')
  }
  if ((view==='dashboard'||view==='ranking'||isStudio(view)) && data.cities.some((c) => c.id === cityId)) {
    f.city = cityId
    f.pref = cityId.slice(0, 2)
    expanded = view==='dashboard' && params.get('map') === '1'
    history.replaceState(null, '', location.pathname + '#'+view)
  }
  if (view === 'compare')
    pin = analysis(data, f, month)
      .firms.slice(0, 2)
      .map((s) => s.id)
  bindMarketMenu($('#nav'))
  enableLanguageInputs()
  enableJobLicenses()
  document.addEventListener('click', handle)
  if(!accountView())initialMember=membership.load()
  refresh()
  if(params.get('filter')==='company'&&languagePages.includes(view)){
    history.replaceState(null,'',location.pathname+'#'+view)
    if(view==='status')statusView.openCompanies()
    else finder.openCompanies()
  }else if(catalog[graph])goChart(graph)
  else if(params.has('indicators')&&languagePages.includes(view)){
    const id=Number(params.get('indicators'))
    openIndicators(params.get('indicators')==='weekly'?'weekly':Number.isInteger(id)&&id>=1&&id<=25?id:0)
  }
  else if(params.get('languages')==='1'&&languagePages.includes(view))openLanguageReport(params.get('language')||'')
  else if(view==='dashboard'&&!f.pref&&params.get('map')==='japan')
    $('.mapCard')?.scrollIntoView({block:'center'})
  else if(['dashboard','ranking','jobs','entry','compare',...Object.keys(entryRoutes)].includes(view)&&params.get('areas')==='toyota'){
    history.replaceState(null,'',location.pathname+'#'+view)
    finder.open('place','toyota')
  }else if(view==='dashboard'&&params.get('areas')==='1')finder.open('place')
  if(view==='dashboard'&&params.get('guide')==='charts'){
    history.replaceState(null,'',location.pathname+'#dashboard')
    openChartGuide(modal)
  }
  if(jobPath&&view==='jobs'){
    if(params.get('filter')==='place')finder.open('place')
    if(params.get('filter')==='advanced')finder.open('advanced')
    if(params.get('filter')==='speech')finder.open('speech')
    if(params.get('filter')==='asia')finder.open('speech','asia')
    if(params.get('filter')==='chat')finder.open('other','chat')
    if(params.get('filter')==='framework')finder.open('other','framework')
    if(params.get('filter')==='design')finder.open('other','design')
    if(['licenses','certificates'].includes(params.get('filter')))finder.open('certificates')
    if(['codeExam','spokenExam'].includes(params.get('filter')))finder.open('certificates',params.get('filter'))
  }
}
let starting=false
function startApplication(){
  if(starting)return
  starting=true
  init().catch(e=>{
    starting=false
    console.error(e)
    $('#content').innerHTML='<div class="empty">読み込めませんでした。ページを再読み込みしてください。</div>'
  })
}
if(view!=='home')startApplication()
enableWeekdays()
