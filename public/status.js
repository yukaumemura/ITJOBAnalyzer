import {openCompanyPicker} from './company-picker.js'
import {companyRows} from './company-results.js'
import {companyDescription,withoutCompanies} from './company-selection.js'
import {listingText,profileDirectory} from './stock-markets.js'
import {getCompanyListings} from './company-source.js'
import {jobCity} from './wards.js'
import {childcareCard,stackCard} from './company-insights.js'
import {mountUrgent} from './urgent.js'
import {sectorGuide} from './business.js'
import {aggregate,period,projectRecord} from './dashboard-model.js'
import {hoursText,rateText,mountWorkload,projectDetail} from './dashboard.js'
import {mountRail,createFinder,expertiseRows} from './finder.js'
import {deptChart} from './market-viz.js'
import {detailPairs} from './advanced.js'
import {spokenText} from './spoken.js'
import {labelsFor} from './skill-catalog.js'
import {fullDescription,splitExpertise,updateExpertise} from './finder-model.js'
import {mountCatalog} from './education.js'
import { showGap } from './gap.js'
import { entrySummary } from './entry.js'
import { joinEntry,entryColumns } from './entry-model.js'
import { icon as I } from './icons.js'
import {
  dateAt,
  fmt,
  monthName,
  pct,
  roles,
  skills,
  skillById,
  emptyFilters,filterBase,snapshot,endOf,
  group,
  breakdown,
  skillStats,
} from './model.js'
import {
  createIndex,
  credential,
  credentials,
  rank,
  matchProfile,
  profileBlank,
  scenario,
  staffing,
  urgency,
  searchable,
} from './status-model.js'
const $ = (sel) => document.querySelector(sel)
const h = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const b = (action, body, cls = '', val = '', attr = '') =>
  `<button type="button" data-st="${action}" data-val="${h(val)}" class="${cls}" ${attr}>${body}</button>`
const head = (icon, label, tools = '') =>
  `<div class="st-head"><h2>${I(icon, 20)}${label}</h2>${tools}</div>`
const note = (msg) => `<p class="st-note">${msg}</p>`
const noData = (msg) => `<p class="st-blank">${msg}</p>`
const badge = (v, t = '') => `<span class="st-badge ${t}">${h(v)}</span>`
const tech = (k) => `<img class="tech" alt="" src="./assets/tech/${skillById[k].icon}.svg">${skillById[k].name}`
const ordered = (list, fn) => [...list].sort((a, b) => fn(a).localeCompare(fn(b), 'ja'))
const tabs = {
  overview: ['chart-column', '概要'],
  workload: ['chart-pie','残業時間と開発状況'],
  education: ['book-open','教育・研修制度'],
  gap: ['trending-up','不足人材'],
  award: ['badge-check', 'ライセンス'],
  matrix: ['blocks', '部署別スキル'],
  fit: ['user-round', '条件照合'],
  plan: ['users', '人員計画'],
}
const fields = {
  company: ['企業名', 'building-2', 'すべての企業'],
  pref: ['都道府県', 'map-pin', '全国'],
  city: ['市区町村', 'map', 'すべての市区町村'],
  siteId: ['工場・拠点', 'factory', 'すべての拠点'],
  dept: ['部署', 'network', 'すべての部署'],
  role: ['職種', 'briefcase-business', 'すべての職種'],
}
const switches = (action, vals, selected) =>
  `<div class="st-switch">${Object.entries(vals)
    .map(([k, v]) => b(action, v, '', k, `aria-pressed="${k === selected}"`))
    .join('')}</div>`
const strip = (p, q = 0) =>
  `<span class="st-strip"><i style="width:${p}%"></i><i style="width:${q}%"></i></span>`
const txtCert = (list) => list.map((id) => credential[id]).join('、') || '記載なし'
const range = (rows) => {
  const vals = rows.map((j) => j.salary).sort((a, b) => a - b)
  const i = (vals.length - 1) / 2
  return vals.length ? (vals[Math.floor(i)] + vals[Math.ceil(i)]) / 2 : null
}
const rowTitle = (r) => h(r.title)
const listNames = (values) => values.map((k) => skillById[k].name).join(' / ')
const delta = (now, prev) =>
  now === prev ? '前月と同じ' : `前月比 ${now > prev ? '+' : ''}${fmt(now - prev)}件`

import {createFirm,firmMenu,firmMenuKey} from './firm-view.js'
import {mountAnalysisMenu,displayMode} from './atlas.js'
import {corp} from './firm-model.js'
export function createStatus(data, { mountCompanyAnalysis,modal, toast, jump, syncExpertise,syncCompany,jobs,pin,setMonth,overlaySkills }) {
  const index = createIndex(data)
  let directoryLoad=null,listingError=false,menu
  function ensureDirectory(){
    if(directoryLoad)return directoryLoad
    listingError=false
    const ticket=getCompanyListings().catch(()=>{if(ticket===directoryLoad)listingError=true;return []}).then(items=>{
      if(ticket!==directoryLoad)return
      data.companyDirectory=profileDirectory(data.companies,items)
      if(data.companyDirectory.linked.size&&$('#st-view'))draw()
    })
    directoryLoad=ticket
    return ticket
  }
  let closeAnalysis
  function dispose(){
    closeAnalysis?.();closeAnalysis=null
    directoryLoad=null
    delete data.companyDirectory
    menu?.remove()
    menu=null
    desk.dispose()
  }
  const expertise=createFinder(data,modal,next=>{
    filter=updateExpertise(filter,next)
    syncExpertise(next)
    draw()
  })
  let filter,
    month,
    result,
    workloadExport,
    tab = 'overview',
    order = 'total',
    kind = 'language',
    groupBy = 'siteId',
    profile = profileBlank()
  let queue = [],
    stageKey = '',
    training = [0, 0],
    pickerList = [],
    custom = null
  const n = (k, id) => data.name(k, id)
  const cname = (id) => n('company', id)
  const place = (j) => n('pref', j.pref) + ' ' + jobCity(n,j)
  const title = () => {
    const {listed,directory}=desk.filters
    if(filter.company)return cname(filter.company)
    if(filter.companyScope)return [listed,companyDescription(data,filter)].filter(Boolean).join(' ／ ')
    const part=directory?([directory.key,directory.word&&'検索結果','選択企業'].filter(Boolean).join(' ')):''
    return [listed,part].filter(Boolean).join(' ／ ')||'すべての企業'
  }
  const control = (key) => {
    const id = filter[key]
    if(key==='company')return id&&desk.filters.listed?cname(id)+' ／ '+desk.filters.listed:title()
    if(!id)return fields[key][2]
    if(key==='siteId'){
      const current=result.sites.get(id)
      if(current)return current.site
      // Keep the selected site visible even when the new filters have zero hits.
      const firm=id.split('-')[0]
      const raw=data.postings.find(j=>j.company===firm&&index.enrich(j).siteId===id)
      return raw?index.enrich(raw).site:'指定した拠点'
    }
    return key==='dept'?id:n(key,id)
  }
  const label = (j) => j.site + (filter.company ? '' : ' ｜ ' + cname(j.company).replace('株式会社', ''))
  const sources = (r) => `${h(place(r))}　${h(r.site)}　${h(r.dept)}`
  const drill = (name, list, body, css = '', attr = '') => {
    const id = queue.push({ name, list }) - 1
    return b('list', body, css, id, attr)
  }
  const edit = (val, caption) => b('picker', caption, 'textBtn', val)
  const showTab = (k, link) => b('tab', link + I('chevron-right', 15), 'textBtn', k)
  const gapPrefs={}
  const desk=createFirm(data,index,{modal,toast,draw,change,jobs,jump,pin,
    restore(f,q,m){start(f,tab);desk.reset(q);syncExpertise(f);setMonth(m);draw(m);window.scrollTo(0,0)},
    urgent(root){mountUrgent(root,{modal,toast,rows:result.rows,company:filter.company?title():'',place,skills:j=>listNames(j.skills),certs:j=>txtCert(j.must),preferred:j=>txtCert(j.nice),updated:()=>desk.reload()})}
  })
  function start(f = {}, next = 'overview') {
    desk.reset()
    filter = { ...emptyFilters(), siteId: '', dept: '', ...f }
    if(filter.company)delete filter.companyScope
    if(next==='orders'){next='gap';gapPrefs.orders=true}
    tab = next
    order = 'total'
    kind = 'language'
    groupBy = 'siteId'
  }
  function activate(f, at) {
    // A cleared global search has no "more" property. Drop stale language/tool choices, too.
    if(filter&&'skill' in f&&!at)filter=updateExpertise(filter,f)
    if (!filter || at || ('company' in f&&JSON.stringify(f.companyScope)!==JSON.stringify(filter.companyScope)) || (f.more&&JSON.stringify(f.more)!==JSON.stringify(filter.more)) || Object.keys(emptyFilters()).some((k) => f[k] && f[k] !== filter[k])) {
      let company = f.company || ''
      start({ ...f, company }, at || 'overview')
    }
  }
  function draw(m = month) {
    ensureDirectory()
    month = m
    result = desk.prepare(filter, month)
    const { rows, summary: s } = result
    const sk = JSON.stringify([filter, m,desk.filters])
    if (stageKey !== sk) {
      stageKey = sk
      custom = null
      training = [0, 0]
    }
    const {base:carry,editable}=splitExpertise(filter)
    const extra = ['contract','work','age'].filter(k=>filter[k])
    const fieldsHtml=Object.entries(fields).map(([key,[t,icon]])=>b('picker',
      I(icon,18)+`<span><strong>${t}</strong><small class="${filter[key]||key==='company'&&filter.companyScope?'chosen':''}">${h(control(key))}</small></span>`+I(key==='company'?'search':'chevron-right',16),
      'jf-row',key,`aria-label="${t}を検索　${h(control(key))}" aria-haspopup="dialog"`)).join('')
    mountRail($('#filters'),`<div class="jf-items">${fieldsHtml}${expertiseRows(data,editable)}${desk.rail()}</div>
      ${carry.more||extra.length?`<div class="jf-quick"><strong>引き継いだ条件</strong><div class="st-carry">
        ${carry.more?b('remove',h(fullDescription(data,{more:carry.more}))+I('x',14),'token','more'):''}
        ${extra.map(k=>b('remove',h(n(k,filter[k]))+I('x',14),'token',k)).join('')}</div></div>`:''}
      <div class="jf-bottom"><span class="jf-total">該当求人 <b>${fmt(s.postings)}</b> 件</span>
      ${b('allJobs',I('clipboard-list',18)+'求人明細を見る','btn btn-primary jf-submit','',rows.length?'':'disabled')}</div>`,
      true,'jf-status',b('reset',I('rotate-ccw',15)+'リセット','jf-reset'))
    $('#live').textContent = `${title()}、${monthName(m)}、求人${s.postings}件、募集${s.vacancies}人`
    menu?.remove()
    menu=mountAnalysisMenu($('#content'),firmMenu(data,filter,tab))
    $('#content').innerHTML =
      `<div class="st-page">${desk.intro()}<div class="st-identity"><div class="st-company"><span class="st-logo">${I(filter.company ? 'building-2' : 'globe', 24)}</span><div><h2>${h(title())}${filter.company?badge(listingText(corp(data,filter.company).markets)):''}${badge('サンプル')}</h2><p>${h([displayMode(data,filter), filter.city && control('city'), filter.siteId && control('siteId'), filter.dept].filter(Boolean).join(' / '))}　·　${fmt(new Set(rows.map((j) => j.siteId)).size)}拠点　·　求人 ${fmt(s.postings)}件</p></div></div>
    <div class="st-tool">${b('tab',I('chart-column',16)+'企業分析','secondary st-office','clients','aria-pressed="'+(tab==='clients')+'"')}${b('sectorGuide',I('book-open',16)+'IT企業の分類','secondary')}${filter.city ? b('map', I('map', 16) + '地域マップ', 'secondary') : ''}${filter.company||filter.companyScope ? b('compare', I('columns-3', 16) + '企業比較', 'secondary') : ''}</div></div>
    <div id="ca-company"></div>${desk.header()}<div id="st-view"></div></div>`
    overlaySkills?.($('#ca-company'),rows,'company')
    renderTab()
  }
  function renderTab(focusMenu=false) {
    closeAnalysis?.();closeAnalysis=null
    $('.st-office')?.setAttribute('aria-pressed',String(tab==='clients'))
    const { rows } = result
    queue = []
    workloadExport=null
    desk.paint(tab)
    menu?.select(firmMenuKey(tab),focusMenu===true)
    if(tab==='clients'){
      const host=$('#st-view')
      host.innerHTML=''
      if(rows.length)closeAnalysis=mountCompanyAnalysis(host,rows)
      else host.innerHTML=noData('選択中の条件に一致する求人がありません。')+b('reset','検索条件をリセット','textBtn')
      return
    }
    if(!Object.hasOwn(tabs,tab)&&rows.length){$('#st-view').innerHTML='';return}
    if(tab==='workload'&&rows.length){
      $('#st-view').innerHTML=`<div id="st-workload">
        <article class="card" id="work-phases"></article>${deptChart(rows)}
        <article class="card jtrend" id="jtrend-analysis">
          <div id="jtrend-method"></div><div id="jtrend-firms"></div><div id="jtrend-projects"></div>
        </article></div>`
      workloadExport=mountWorkload($('#st-workload'),data,rows,month,{
        modal,detail:j=>modal(j.title,details(j,true)+projectDetail(j,month),true)
      })
      return
    }
    if(tab==='education'){
      const described=rows.filter(j=>j.training&&j.training!=='未確認')
      $('#st-view').innerHTML=`<article class="card st-card" id="ed-profile"></article>
        <article class="card st-card">${head('briefcase-business','求人票に記載された研修',badge('サンプル'))}
        ${rows.length?`<p>選択中の求人 ${fmt(rows.length)}件のうち、<strong>${fmt(described.length)}件</strong>に研修内容の記載があります。</p>
        ${bars(rows,[...group(rows,'training')].sort((a,b)=>b[1].length-a[1].length))}
        ${note('拠点・職種などの検索条件を反映しています。各行を押すと該当する求人を確認できます。未確認には記載がない求人を含みます。')}`:noData('現在の条件に一致する求人はありません。')}</article>`
      if(filter.company)mountCatalog($('#ed-profile'),filter.company,title(),modal,toast)
      else $('#ed-profile').innerHTML=head('book-open','教育・研修制度')+note('企業を選択すると、研修の内容や費用負担が表示されます。')+b('picker','企業を選ぶ','primary','company')
      return
    }
    if(tab==='gap'){
      $('#st-view').innerHTML='<div class="pt dg" style="--tone:#215ace">分析中…</div>'
      return showGap($('.dg'),{rows,data,filter,modal,date:dateAt(result.day),prefs:gapPrefs})
    }
    $('#st-view').innerHTML = rows.length
      ? { overview, award, matrix, fit, plan }[tab]() + (tab==='overview'?deptChart(rows):'') +
        `<div class="st-caption">${I('database', 15)}<span>${dateAt(result.day)} 時点の架空データ　·　求人IDごとに集計。採用確率は算出していません。</span>${b('method', '集計の詳細', 'textBtn')}</div>`
      : `<section class="card st-card">${noData('この条件に一致する求人はありません。')}${b('reset', '検索条件をリセット', 'textBtn')}</section>`
    if(tab==='overview'&&rows.length){
      mountUrgent($('#urgent-company'),{modal,toast,rows,company:filter.company?title():'',place,skills:j=>listNames(j.skills),certs:j=>txtCert(j.must),preferred:j=>txtCert(j.nice),updated:()=>desk.reload()})
    }
  }
  function options(key) {
    const set = (items) => items.map((j) => ({ id: j.id, text: j.name, hint: j.hint || '' }))
    if(key==='company'){
      const f={...withoutCompanies(filter),siteId:'',dept:''}
      return companyRows(data,desk.candidateJobs(f,month),index.enrich)
    }
    if (key === 'siteId')
      return ordered(
        [...result.sites.values()].map((j) => ({
          id: j.siteId,
          text: j.site,
          hint: place(j) + '　' + cname(j.company),
        })),
        (j) => j.text,
      )
    if (key === 'role') return roles.map((x) => ({ id: x, text: x }))
    if (key === 'dept') return result.departments.map((x) => ({ id: x, text: x }))
    const ok = new Set(
      data.postings
        .filter(
          (j) =>
            (!filter.company || filter.company === j.company) && (!filter.companyScope||filter.companyScope.ids.includes(j.company)) &&
            (key === 'pref' || !filter.pref || j.pref === filter.pref),
        )
        .map((j) => j[key]),
    )
    if (key === 'pref') return set(data.prefs.filter((j) => ok.has(j.id)))
    return set(data.cities.filter((j) => ok.has(j.id)).map((j) => ({ ...j, hint: n('pref', j.pref) })))
  }
  function picker(key) {
    const [, icon, all] = fields[key]
    if(key==='company'){
      const pending=ensureDirectory()
      return pending.then(()=>{
        if(directoryLoad!==pending||!$('#st-view'))return
        openCompanyPicker({modal,rows:options('company'),selected:filter.company,market:desk.filters.listed,
          warning:listingError,scope:filter.companyScope||desk.filters.directory,apply(selection){
            delete desk.filters.directory
            delete desk.filters.listed
            filter={...withoutCompanies(filter),...selection}
            change('company',selection.company)
            syncCompany(filter)
          }})
      })
    }
    pickerList = options(key)
    modal(
      fields[key][0] + 'を検索',
      `<div class="st-search"><label>${I('search', 18)}<input autocomplete="off" id="st-query" aria-label="${fields[key][0]}を入力" placeholder="${fields[key][0] + 'で検索'}"></label>
    ${note(key === 'siteId' ? '選択条件に含まれる工場・拠点を全期間から検索します。' : '選択した企業・地域に対応する候補を表示します。')}
    <div id="st-options" class="st-options"></div></div>`,
    )
    const input = $('#st-query')
    const show = () => {
      const q = searchable(input.value)
      const list = pickerList.filter(v=>searchable(v.text+' '+(v.hint||'')).includes(q))
      const item = (id, text, hint, count) =>
        b(
          'select',
          `${I(icon, 17)}<span>${h(text)}${hint ? `<small>${h(hint)}</small>` : ''}</span>${count === undefined ? '' : `<em>${fmt(count)}件</em>`}${I(filter[key] === id ? 'check' : 'chevron-right', 15)}`,
          'st-option',
          id,
          `data-field="${key}"`,
        )
      const limit = 120
      $('#st-options').innerHTML = (!q ? item('', all) : '') +
          list
            .slice(0, limit)
            .map((v) => item(v.id, v.text, v.hint, v.amount))
            .join('') +
          (list.length > limit
            ? b('moreOptions', '残り' + fmt(list.length - limit) + '件を表示', 'textBtn')
            : '') +
          (list.length ? '' : noData('一致する候補がありません。別の名前で検索してください。'))
      const more = $('[data-st="moreOptions"]')
      if (more)
        more.onclick = () => {
          more.outerHTML = list
            .slice(limit)
            .map((v) => item(v.id, v.text, v.hint, v.amount))
            .join('')
        }
      $('#st-options').scrollTop = 0
    }
    input.oninput = show
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing && input.value.trim()) $('#st-options .st-option')?.click()
    }
    show()
    input.focus()
  }
  function change(key, id) {
    desk.narrow()
    // The company picker previews the current location, including zero matches.
    // Keep that location intact when a single firm is applied as well.
    if(filter.more){
      const more={...filter.more}
      if(['pref','city','siteId'].includes(key))delete more.locations
      if(key==='role')delete more.roles
      if(Object.keys(more).length)filter.more=more
      else delete filter.more
    }
    if (key === 'pref') filter.city = ''
    if (key === 'city' && id) filter.pref = id.slice(0, 2)
    if (key === 'siteId' && id) {
      const j = result.sites.get(id)
      Object.assign(filter, { company: j.company, pref: j.pref, city: j.city })
    }
    if (key !== 'dept' && key !== 'role') filter.dept = ''
    if (key !== 'siteId' && key !== 'dept' && key !== 'role') filter.siteId = ''
    filter[key] = id
    if(filter.company)delete filter.companyScope
    $('#dialog').close()
    draw()
  }

  function overview() {
    const { rows, summary: s, history } = result
    const long = rows.filter((j) => result.day - j.from >= 59)
    const dispatch = rows.filter((j) => j.contract === '派遣社員')
    const max = Math.max(...history.map((r) => r.postings))
    const tiles = [
      [
        'briefcase-business',
        '募集中の求人',
        fmt(s.postings),
        '件',
        delta(s.postings, history.at(-2).postings),
        '#2169ee',
        rows,
      ],
      [
        'users',
        '募集人数',
        fmt(s.vacancies),
        '人',
        `派遣の募集枠 ${fmt(staffing(dispatch).open)}人`,
        '#009884',
        rows,
      ],
      [
        'clock-3',
        '長期掲載率',
        s.longRate.toFixed(1),
        '%',
        `掲載60日以上 ${fmt(s.long)}件`,
        '#e57824',
        long,
      ],
      ['wallet', '年収下限の中央値', fmt(range(rows)), '万円', '求人1件ごとに集計', '#7955d9', rows],
    ]
    const rankList = rank(rows, '資格').slice(0, 4)
    const dates=period(month)
    const work=aggregate(rows.map(j=>projectRecord(j,dates)))
    return `<div class="st-metrics">${tiles.map(([i, name, v, unit, label, color, items]) => drill(name, items, `<span>${I(i, 17)}${name}</span><strong>${v}<small>${unit}</small></strong><em>${label}</em>`, 'card st-stat', `style="--accent:${color}"`)).join('')}</div>
      <div id="urgent-company"></div>
      <article class="card jtrend-summary">
        <div>${head('clock-3','月平均残業の目安')}<strong>${hoursText(work)}</strong>${note('残業時間の記載がある求人 '+fmt(work.known)+' 件で集計')}</div>
        <div>${head('clock-alert','開発炎上率（直近6か月）',showTab('workload','担当工程の比率を見る'))}<strong>${rateText(work)}</strong>${note('架空の案件の炎上月数 / 記録月数。納期が14日以上遅れた月、または重大障害が発生した月を集計。')}</div>
      </article>
      ${childcareCard(rows,month,title())}
      ${stackCard(rows,title())}
      ${entrySummary(rows,'<div class="ed-links">'+b('entry',I('layers',16)+'未経験から探す','primary')+b('tab',I('book-open',16)+'教育・研修制度','secondary','education')+'</div>')}
      <div class="st-grid"><article class="card st-card">${head('chart-column', '求人件数の推移', badge('直近6か月'))}
      <div class="st-legend"><span>掲載60日未満</span><span class="warm">60日以上</span><small>各月末・件</small></div>
      <div class="st-bars">${history.map((v) => `<div aria-label="${v.date} 求人${v.postings}件 うち長期掲載${v.long}件" title="${v.date}　長期掲載 ${v.long}件"><b>${fmt(v.postings)}</b><div style="height:${(125 * v.postings) / max}px"><i style="height:${v.longRate || 0}%"></i></div><span>${Number(v.date.slice(5, 7))}月</span></div>`).join('')}</div>
      ${note('長期掲載率は募集の長期化を示す参考値です。人員不足の原因は未確認です。')}</article>
      <article class="card st-card">${head('badge-check', '求められる資格', showTab('award', '免許も見る'))}${legend()}${rankChart(rankList)}
      ${note('棒の長さは最多の資格を基準にしています。選択すると求人明細が開きます。')}</article></div>
      <div class="st-grid"><article class="card st-card">${head('factory', '求人の内訳', switches('group', { siteId: '拠点', dept: '部署', role: '職種' }, groupBy))}
      ${breakRows(rows, groupBy)}${note('各行からその条件の求人を確認できます。')}</article>
      <article class="card st-card">${head('banknote', '年収下限の分布', showTab('fit', '勤務条件を照合'))}
      ${bars(
        rows,
        [
          [0, 400],
          [400, 500],
          [500, 600],
          [600, 700],
          [700, Infinity],
        ].map(([l, r]) => [
          l === 0 ? '400万円未満' : r === Infinity ? '700万円以上' : l + '〜' + (r - 1) + '万円',
          rows.filter((j) => j.salary >= l && j.salary < r),
        ]),
      )}
      ${note('求人票の年収下限を集計。実際の支給額や派遣先の契約単価は未確認です。')}</article></div>
      <div class="st-grid"><article class="card st-card">${head('clock-3', '勤務帯')}${bars(
        rows,
        ['日勤', '交替勤務', '夜勤あり', '未確認'].map((v) => [v, rows.filter((j) => j.shift === v)]),
      )}</article>
      <article class="card st-card">${head('briefcase-business', '雇用形態')}${bars(rows, [...group(rows, 'contract')])}${note('派遣社員の求人では、派遣元と配属先を分けて明細に表示します。')}</article></div>`
  }
  function bars(rows, items) {
    return `<div class="st-hbars">${items.map(([name, list]) => drill(name, list, `<span>${h(name)}</span>${strip((list.length * 100) / rows.length)}<b>${fmt(list.length)}件</b>`, 'st-line', list.length ? '' : 'disabled')).join('')}</div>`
  }
  function breakRows(rows, k) {
    const list = breakdown(rows, result.day, k)
    function section(items) {
      return items
        .map((g) => {
          const name = k === 'siteId' ? label(g.list[0]) : g.id
          return `<div class="st-break">${drill(name, g.list, `<span>${h(name)}</span><strong>${fmt(g.postings)}件</strong><span>${fmt(g.vacancies)}人</span><span>${pct(g.longRate)}</span>`, 'st-break-row')}${k === 'siteId' ? b('site', '絞る', 'textBtn', g.id, `aria-label="${h(name)}に絞る"`) : ''}</div>`
        })
        .join('')
    }
    return `<div class="st-break-h ${k === 'siteId' ? 'by-site' : ''}"><div class="st-break-row"><span>${k === 'role' ? '職種' : fields[k][0]}</span><span>求人</span><span>募集</span><span>長期掲載率</span></div></div><div class="st-listbox">${section(list.slice(0, 100))}${list.length > 100 ? note('上位100拠点を表示中です。工場・拠点の検索で絞り込めます。') : ''}</div>`
  }
  function legend() {
    return `<div class="st-legend"><span>必須</span><span class="good">歓迎</span><small>求人件数</small></div>`
  }
  function rankChart(list, sort = 'total', full = false) {
    if (!list.length) return noData('該当する記載はありません。')
    return `<div class="st-ranks">${list
      .map((c, i) => {
        const max = list[0][sort]
        const selected = result.rows.filter(
          (j) => (sort !== 'nice' && j.must.includes(c.id)) || (sort !== 'must' && j.nice.includes(c.id)),
        )
        return drill(
          c.name + '・' + { total: '必須または歓迎', must: '必須', nice: '歓迎' }[sort],
          selected,
          `<small>${i + 1}</small><span><strong>${c.name}</strong>${strip(sort === 'nice' ? 0 : (c.must * 100) / max, sort === 'must' ? 0 : (c.nice * 100) / max)}${full ? `<em>必須 ${fmt(c.must)}件　歓迎 ${fmt(c.nice)}件</em>` : ''}</span><b>${fmt(c[sort])}件${full ? `<em>${pct((c[sort] * 100) / result.rows.length)}</em>` : ''}</b>${I('chevron-right', 14)}`,
          'st-rank',
        )
      })
      .join('')}</div>`
  }
  function award() {
    const { rows } = result
    const total = rows.filter((j) => j.must.length + j.nice.length)
    return `<article class="card st-card">${head('badge-check', 'ライセンスランキング', switches('order', { total: '合計', must: '必須のみ', nice: '歓迎のみ' }, order))}
      <div class="st-tools"><span>対象 ${fmt(rows.length)}件のうち、ライセンスの記載は <b>${fmt(total.length)}件</b></span>${filter.company ? b('allCompanies', '地域を維持して全企業を見る' + I('chevron-right', 15), 'textBtn') : edit('company', '企業別に見る')}</div>
      ${note('資格と免許を分け、同じ求人での重複を除外。割合の分母は対象の全求人です。各行を押すと選択中の区分に該当する求人を表示します。')}</article>
    <div class="st-grid">${['資格', '免許']
      .map(
        (
          type,
          i,
        ) => `<article class="card st-card">${head(i ? 'file-text' : 'badge-check', type + 'ランキング')}${legend()}${rankChart(rank(rows, type, order), order, true)}
      ${i ? `<div class="st-message"><b>ライセンスを一つ増やしたら？</b><p>保有ライセンスと勤務条件を指定して、新たに条件に合う求人件数を確認できます。</p>${showTab('fit', '条件照合を開く')}</div>` : ''}</article>`,
      )
      .join('')}</div>`
  }
  function matrix() {
    const { rows } = result
    const stats = skillStats(rows, kind)
    const departments = breakdown(rows, result.day, 'dept')
    const grid = departments.map(({ list }) =>
      stats.map((s) => list.filter((j) => j.skills.includes(s.id))),
    )
    const max = Math.max(1, ...grid.flat().map((list) => list.length))
    const cells = departments
      .map(
        ({ id, postings }, i) =>
          `<tr><th>${h(id)}<small>${fmt(postings)}件</small></th>${grid[i]
            .map((list, k) => {
              const name = id + ' × ' + stats[k].name
              return `<td>${list.length ? drill(name, list, fmt(list.length), 'st-cell', `style="--fill:${0.1 + 0.9 * Math.sqrt(list.length / max)};color:${list.length / max > 0.59 ? 'white' : '#113579'}" aria-label="${name} ${list.length}件"`) : '–'}</td>`
            })
            .join('')}</tr>`,
      )
      .join('')
    return `<article class="card st-card">${head('blocks', '部署別のスキル需要', switches('kind', { language: '言語', framework: 'フレームワーク' }, kind))}
    ${note('色が濃いほど、技術を記載した求人が多い部署です。数値を選ぶと求人明細を開きます。複数の技術を含む求人は各列に1回ずつ計上します。')}
    ${stats.length ? `<div class="st-overflow"><table class="st-matrix"><thead><tr><th>部署 / 求人</th>${stats.map((s) => `<th><span>${tech(s.id)}</span></th>`).join('')}</tr></thead><tbody>${cells}</tbody></table></div><div class="st-scale">少ない<i></i>多い　最大 ${fmt(max)}件　– は0件</div>` : noData('この条件での記載はありません。')}</article>
    <div class="st-grid"><article class="card st-card">${head('chart-column', '職種別の求人と募集人数')}${breakRows(rows, 'role')}</article>
    <article class="card st-card">${head('book-open', '受け入れ時の教育体制')}${bars(rows, [...group(rows, 'training')])}${note('研修制度の記載を集計。受講できるかどうかは配属先ごとに確認が必要です。')}</article></div>`
  }
  function fit() {
    const { rows } = result
    const p = profile
    const chip = (k, id, str) =>
      b(
        'chip',
        str,
        'st-chip',
        id,
        `data-field="${k}" aria-pressed="${Array.isArray(p[k]) ? p[k].includes(id) : p[k]}"`,
      )
    const selector = (k, t, vals, unit) =>
      `<label>${t}<select aria-label="${t}" data-profile="${k}"><option value="">指定なし</option>${vals.map((v) => `<option value="${v}" ${p[k] === v ? 'selected' : ''}>${v}${unit}</option>`).join('')}</select></label>`
    const sites = [
      ...group(
        rows.filter((j) => j.work !== 'フルリモート'),
        'siteId',
      ),
    ].map(([, list]) => list[0])
    const { pass, base, extra } = matchProfile(rows, p)
    const gain = extra.filter((c) => c.list.length)
    const max = gain[0]?.list.length || 1
    const unknown = rows.filter(
      (j) => p.minutes !== null && j.work !== 'フルリモート' && p.travel[j.siteId] == null,
    )
    return `<div class="st-grid fit-grid"><article class="card st-card">${head('user-round', '希望条件と保有ライセンス', b('clearProfile', '入力をクリア', 'textBtn'))}
      ${note('入力はこの画面のメモリ内だけで使用し、再読み込みで消去します。')}
      <h3>勤務条件</h3><div class="st-chips">${chip('dayOnly', '', '日勤のみ')}${chip('noTransfer', '', '転居なし')}${chip('dispatch', '', '派遣社員のみ')}</div>
      <div class="st-fieldpair">${selector('years', '職種経験', [0, 1, 2, 3, 4, 5], '年')}${selector('minutes', '片道の上限', [20, 30, 40, 45, 60, 75, 90, 120], '分')}</div>
      ${
        p.minutes !== null && sites.length
          ? `<div class="st-commutes"><b>自宅から拠点までの片道時間（分）</b>${note('ご自身で見積もった総時間を入力します。未入力は照合から外し、フルリモートは通勤不要として扱います。')}
      <div>${sites
        .slice(0, 50)
        .map(
          (j) =>
            `<label>${h(label(j))}<input aria-label="${h(label(j))}までの片道時間" inputmode="numeric" type="number" min="0" max="1440" placeholder="未入力" value="${p.travel[j.siteId] ?? ''}" data-travel="${j.siteId}"></label>`,
        )
        .join(
          '',
        )}</div>${sites.length > 50 ? note('先頭50拠点を表示中。上部の工場・拠点で対象を絞れます。') : ''}</div>`
          : ''
      }
      <h3>保有するライセンス</h3><div class="st-chips">${credentials.map((c) => chip('held', c.id, c.name)).join('')}</div>
      <h3>経験のあるプログラミング言語</h3>${note('未選択ならスキルは不問。対象求人に記載された言語のいずれかを選んで絞ります。')}
      <div class="st-chips pl-chips">${skills
        .filter((s) => s.kind === 'language'&&(p.tech.includes(s.id)||rows.some(j=>j.skills.includes(s.id))))
        .map((s) => chip('tech', s.id, tech(s.id)))
        .join('')}</div>
      </article>
      <div class="st-stack"><article class="card st-card">${head('list-checks', '指定条件との照合')}
      <div class="st-match" role="status"><strong>${fmt(pass.length)}<small>件 / ${fmt(rows.length)}件</small></strong>${drill('指定条件に合う求人', pass, '明細を見る' + I('chevron-right', 14), 'textBtn', pass.length ? '' : 'disabled')}</div>
      ${strip((pass.length * 100) / rows.length)}${note(`勤務・経験などの条件を通過した ${fmt(base.length)}件のうち、必須ライセンスをすべて満たす件数です。歓迎条件は不問です。指定した条件が未確認の場合は除外します。`)}
      ${unknown.length ? drill('通勤時間未入力の求人', unknown, '通勤時間が未入力の求人　' + fmt(unknown.length) + '件', 'textBtn') : ''}
      </article><article class="card st-card">${head('trending-up', '一つ取得した場合の増加件数')}
      ${note('ほかの条件を固定し、足りない必須ライセンスがその一つだけの求人を集計しています。')}
      <div class="st-gains">${gain.map((c) => drill(c.name + 'の取得で条件に合う求人', c.list, `<span>${c.name}${strip((100 * c.list.length) / max)}</span><strong>+${fmt(c.list.length)}件</strong>${I('chevron-right', 14)}`, 'st-gain')).join('') || noData('一つの取得で新たに一致する求人はありません。')}</div>
      ${note('照合は選択した条件とサンプルの必須要件に限ります。応募資格全体や採用の可否は判断できません。')}</article></div>
      </div>`
  }
  function stages() {
    const { need, filled } = custom || staffing(result.rows)
    const sets = scenario(need, filled, ...training)
    return `<div class="st-forecast" aria-live="polite"><div class="st-legend"><span>配置済み</span><span class="good">育成後の配置</span><span class="warm">未充足</span></div>
    ${sets.map((s) => `<div><span>${s.label}</span>${strip((100 * filled) / need, (100 * (s.staff - filled)) / need)}<b>残り ${fmt(s.remaining)}人</b></div>`).join('')}
    <p>6か月後に新たな配置が必要な人数　<strong>${fmt(sets[2].remaining)}人</strong></p>
    ${note(`${custom ? '手入力の計画で試算。 ' : ''}必要人数 ${fmt(need)}人のうち現在 ${fmt(filled)}人が配置済み。育成により ${fmt(sets[2].staff - filled)}人を追加できます。` + (sets.some((s) => s.unused) ? '募集枠を超えた分は計上しません。' : ''))}</div>`
  }
  function plan() {
    const { rows, day } = result
    const { need, filled } = custom || staffing(rows)
    const open = need - filled
    const grid = urgency(rows, day)
    const max = Math.max(...grid.flatMap((g) => g.cells.map((c) => c.count)))
    return `<div class="st-grid"><article class="card st-card">${head('users', '配置と育成の試算', b('customPlan', I('sliders-horizontal', 15) + '人数を設定', 'textBtn'))}
      <div class="st-numbers">${[
        ['必要人数', need],
        ['配置済み', filled],
        ['未充足', open],
      ]
        .map(([t, v]) => `<div>${t}<strong>${fmt(v)}<small>人</small></strong></div>`)
        .join('')}</div>
      ${custom ? `<div class="st-tools">${badge('手入力の計画')}${b('clearPlan', '求人ベースの試算に戻す', 'textBtn')}</div>` : note('各求人の募集枠を未充足人数と仮定し、架空の配置済み人数を加えています。実際の欠員数は未確認です。')}
      <h3>育成を終え、新たに配属できる人数</h3>
      <div class="st-fieldpair">${['1〜3か月目', '4〜6か月目'].map((t, i) => `<label>${t}（人）<input type="number" data-train="${i}" aria-label="${t}の育成人数" min="0" max="99999" step="1" value="${training[i]}"></label>`).join('')}</div>
      <div id="st-forecast">${stages()}</div></article>
      <article class="card st-card">${head('clock-alert', '配属希望日別の未充足人数')}
      ${note('求人データを配属希望日までの日数で分類しています。手入力の試算は反映しません。人数を押すと該当の求人を開けます。')}
      <div class="st-overflow"><table class="st-matrix urgent"><thead><tr><th>部署</th>${grid[0].cells.map((c) => `<th>${c.label}</th>`).join('')}</tr></thead><tbody>${grid.map((g) => `<tr><th>${g.name}</th>${g.cells.map((c, i) => `<td>${c.count ? drill(g.name + '・' + c.label, c.list, fmt(c.count), 'st-cell', `style="--hue:${[0, 24, 37, 208][i]};--fill:${0.12 + (0.78 * c.count) / max}" aria-label="${g.name} ${c.label} ${c.count}人"`) : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${note('赤は希望日を過ぎた枠、色の濃さは人数です。日付は試作用の仮定で、実際の緊急度は確認できません。')}</article></div>
      <article class="card st-card">${head('info', '試算の前提と、判断前に確認すること')}${note('育成後に対象のどの枠にも配属できると仮定し、退職・異動・追加募集は考慮していません。期間・対象条件の変更で人数入力を初期化します。職種ごとに試すには上部の「職種」で絞ってください。')}${note('採用実績・定着率・辞退理由・派遣料金は未登録です。集計元と対象期間の確認が必要なため推定値は表示していません。')}</article>`
  }
  function customPlan() {
    const baseline = custom || staffing(result.rows)
    modal(
      '試算する人数を設定',
      `<div class="st-note">必要人数と現在の配置済み人数を入力すると、育成によって残りの人数がどう変わるかを試せます。求人データは変更されません。</div>
      <form id="st-custom"><div class="st-fieldpair">
        <label>必要人数（人）<input type="number" name="need" min="1" step="1" max="99999" value="${baseline.need}" required></label>
        <label>配置済み（人）<input type="number" name="filled" min="0" step="1" max="99999" value="${baseline.filled}" required></label>
      </div><p id="st-validation" class="st-note" role="alert"></p>
      <div class="actions">${b('samplePlan', '50人・20人の例を入力', 'textBtn')}<button class="primary" type="submit">試算に反映</button></div></form>`,
    )
    const form = $('#st-custom')
    form.querySelector('[data-st=samplePlan]').onclick = () => {
      form.elements.need.value = 50
      form.elements.filled.value = 20
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      const need = +form.elements.need.value,
        filled = +form.elements.filled.value
      if (filled > need) {
        $('#st-validation').textContent = '配置済み人数は必要人数以下にしてください。'
        return
      }
      custom = { need, filled }
      $('#dialog').close()
      renderTab()
    }
  }
  function details(j,expanded=false) {
    const posted = result.day - j.from + 1
    const dispatch = j.contract === '派遣社員'
    const items = [
      [dispatch ? '派遣先' : '雇用企業', h(cname(j.company))],
      ...(dispatch ? [['派遣元・契約経路', '未確認']] : []),
      ['業務内容', h(j.task)],
      ...detailPairs(j).map(([key,value])=>[key,h(value)]),
      ...entryColumns(joinEntry(j)).map(([key,value])=>[key,h(value)]),
      ['勤務地・部署', sources(j)],
      ['主スキル', skillById[j.primarySkill].name],
      ['記載の全技術', h(listNames(j.skills))],
      ...(!expanded?[['ビジネスチャットツール',h(labelsFor(j).chat.join('、')||'記載なし')]]:[]),
      ['必須ライセンス', h(txtCert(j.must))],
      ['歓迎ライセンス', h(txtCert(j.nice))],

      ['勤務・転居', j.work + ' / ' + j.shift + ' / 転居' + j.transfer],
      ['月間残業の目安', j.overtime == null ? '未確認' : j.overtime + '時間'],
      [
        '通勤',
        j.work === 'フルリモート'
          ? '通勤不要'
          : j.walk == null
            ? '未確認'
            : '最寄り駅から徒歩' + j.walk + '分（仮定）',
      ],
      ['募集条件', j.contract + ' / 年収下限 ' + j.salary + '万円 / ' + j.seats + '人'],
      ['掲載開始', dateAt(j.from) + '（' + posted + '日間）'],
      ['配属希望日', dateAt(j.targetDay) + '（仮定）'],
      ['出典・確認日', 'サンプル ' + j.id + ' / ' + dateAt(result.day)],
    ]
    return `<details class="st-job"${expanded?" open":""}><summary><span><b>${rowTitle(j)}</b><small>${sources(j)}</small><small>${h(j.role)}　·　${h(j.contract)}　·　${j.shift}　·　${j.seats}人　·　${j.id}</small></span>${I('chevron-down', 16)}</summary><dl>${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${b('toTraining','教育・研修制度を見る','textBtn',j.id)}${b('toSite', h(cname(j.company)) + 'の拠点を見る', 'textBtn', j.id)}</details>`
  }
  function openList(q, page = 0) {
    const { name, list } = q
    const pages = Math.ceil(list.length / 12)
    modal(
      name,
      `<div class="st-list-caption">${h(title())}　·　${monthName(month)}　·　サンプル</div>
    <div class="st-list-control"><b>求人 ${fmt(list.length)}件　募集 ${fmt(staffing(list).open)}人</b>${list.length ? b('drillCsv', I('download', 15) + 'この一覧をCSV出力', 'textBtn') : ''}</div>
    ${
      list
        .slice(12 * page, 12 * page + 12)
        .map(j=>details(j))
        .join('') || noData('該当する求人はありません。')
    }
    ${pages > 1 ? `<div class="st-pages">${b('drillPage', '前へ', 'secondary', page - 1, page === 0 ? 'disabled' : '')}${page + 1} / ${pages}${b('drillPage', '次へ', 'secondary', page + 1, page === pages - 1 ? 'disabled' : '')}</div>` : ''}`,
      true,
    )
    $('#dialog').scrollTop = 0
    $('#dialog')
      .querySelectorAll('[data-st=drillPage]')
      .forEach((btn) => (btn.onclick = () => openList(q, +btn.dataset.val)))
    const exportBtn = $('#dialog [data-st=drillCsv]')
    if (exportBtn) exportBtn.onclick = () => csv(list, name)
  }
  function csv(list = result.rows, name = '特定企業ステータス') {
    if(workloadExport&&arguments.length===0){
      const values=workloadExport().map((line,i)=>[...(i?['サンプル',dateAt(result.day)]:['区分','基準日']),...line])
      return downloadCsv(values,'残業時間と開発工程')
    }
    if (!list.length) return toast('出力する求人がありません。')
    const dates=period(month)
    const metrics=j=>{
      const p=projectRecord(j,dates)
      return [j.overtime??'',p.flagged,p.observed,p.rate?.toFixed(1)??'']
    }
    const table = [
      [
        '区分',
        '基準日',
        '集計',
        '求人ID',
        '企業ID',
        '企業名（派遣は派遣先）',
        '都道府県',
        '市区町村',
        '拠点ID',
        '工場・拠点',
        '部署',
        '職種',
        '求人名',
        '雇用形態',
        '勤務形態',
        '勤務帯',
        '転居',
        '年収下限（万円）',
        '募集人数',
        '掲載日数',
        '技術','語学','ビジネスチャットツール',...detailPairs(list[0]).map(x=>x[0]),
        '必須ライセンス',
        '歓迎ライセンス',
        '研修',
        '配属希望日（仮定）',
        '月間残業の目安(時間)','6か月の炎上月数','6か月の記録月数','開発炎上率(%)',
      ],
      ...list.map((j) => [
        'サンプル',
        dateAt(result.day),
        name,
        j.id,
        j.company,
        cname(j.company),
        n('pref', j.pref),
        jobCity(n,j),
        j.siteId,
        j.site,
        j.dept,
        j.role,
        j.title,
        j.contract,
        j.work,
        j.shift,
        j.transfer,
        j.salary,
        j.seats,
        result.day - j.from + 1,
        listNames(j.skills),spokenText(j),labelsFor(j).chat.join(' / '),...detailPairs(j).map(x=>x[1]),
        txtCert(j.must),
        txtCert(j.nice),
        j.training,
        dateAt(j.targetDay),
        ...metrics(j),
      ]),
    ]
    downloadCsv(table,'企業別求人')
  }
  function downloadCsv(table,caption){
    const csv = table
      .map((row) =>
        row
          .map(
            (cell) =>
              '"' +
              String(cell)
                .replace(/^([=+@\-\t\r])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(','),
      )
      .join('\r\n')
    const a = document.createElement('a')
    a.download = `ITジョブアナライズ_${caption}_サンプル_${month}.csv`
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 15000)
    toast(fmt(table.length-1) + '件のCSVを作成しました。')
  }

  function method() {
    modal(
      '集計の詳細',
      `<div class="guide"><div class="notice">企業・求人・拠点・要件・人員はすべて架空です。実在企業の採用状況とは関係ありません。</div>
    <h3>集計範囲</h3><p>${dateAt(result.day)} に募集中の ${fmt(result.rows.length)}件を求人IDごとに集計しました。年収は各求人に記載した下限額の中央値、長期掲載率は掲載開始から60日以上の求人の割合です。月別推移は同じ絞り込みを各月末に適用します。</p>
    <h3>ライセンスと技術</h3><p>同じ要件は求人1件につき一度だけ集計します。複数項目があるため割合の合計は100%を超える場合があります。「記載なし」はサンプルの中に明記された要求がない状態です。資格取得による増加件数は他の条件を固定した試算です。</p>
    <h3>残業時間と開発状況</h3><p>求人1件を1案件とし、8工程の想定工数の割合を表示します。企業別は条件に一致する案件の割合を同じ重みで平均します。残業時間は記載のある案件の平均です。「残業時間と開発状況」のCSVには企業別と案件別の全ページの数値を出力します。企業を指定した案件一覧では、その企業の案件だけを出力します。</p>
    <h3>地図・比較・CSV</h3><p>企業比較と地域マップには地域、職種、詳細条件を引き継ぎます。拠点・部署は特定企業ステータス内の絞り込みです。「残業時間と開発状況」以外では画面上部のCSVに対象求人全件、明細からのCSVにはその一覧の全件を出力します。入力した個人の希望条件や育成人数は含めません。</p></div>`,
    )
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-st]')
    if (!el) return
    const { st, val, field } = el.dataset
    if (st === 'expertise'){
      const {base,editable}=splitExpertise(filter)
      expertise.openExpertise($('#filters'),editable,index.query(base,month).rows,val,month)
      return
    }
    if (st === 'picker') return picker(val)
    if (st === 'select') return change(field, val)
    if (st === 'toyota') {
      $('#dialog').close()
      start({ company: 'C007', pref: '23', city: '23211' }, tab)
      return draw()
    }
    if (st === 'site') return change('siteId', val)
    if (st === 'toSite'||st==='toTraining') {
      const j = index.enrich(data.postings.find((j) => j.id === val))
      $('#dialog').close()
      start({ company: j.company, pref: j.pref, city: j.city, siteId: j.siteId },st==='toTraining'?'education':'overview')
      draw()
      window.scrollTo(0, 0)
      return
    }
    if (st === 'remove') {
      if(val==='more'){
        const {editable}=splitExpertise(filter)
        if(editable.more)filter.more=editable.more
        else delete filter.more
      }else filter[val] = ''
      return draw()
    }
    if (st === 'allCompanies') {
      start(
        {
          pref: filter.pref,
          city: filter.city,
          role: filter.role,
          work: filter.work,
          contract: filter.contract,
          skill: filter.skill,
          age: filter.age,
          more: filter.more,
        },
        'award',
      )
      return draw()
    }
    if (st === 'reset') {
      syncExpertise({})
      syncCompany({})
      start({}, tab)
      return draw()
    }
    if(st==='entry')return jump('beginnerJobs',filter)
    if (st === 'sectorGuide') {
      modal('IT企業の分類と特徴',sectorGuide(),true)
      $('#dialog').scrollTop=0
      return
    }
    if (st === 'compare' || st === 'map') {
      const { siteId, dept, ...base } = filter
      return jump(st === 'compare' ? 'compare' : 'dashboard', base)
    }
    if (st === 'method') return method()
    if (st === 'customPlan') return customPlan()
    if (st === 'clearPlan') {
      custom = null
      return renderTab()
    }
    if (st === 'allJobs') return openList({ name: '求人明細', list: result.rows })
    if (st === 'list') return openList(queue[+val])
    if (st === 'tab') {
      tab = val
      renderTab(true)
      return
    }
    if (st === 'order') order = val
    else if (st === 'group') groupBy = val
    else if (st === 'kind') kind = val
    else if (st === 'clearProfile') profile = profileBlank()
    else if (st === 'chip') {
      const x = profile[field]
      profile[field] = Array.isArray(x)
        ? x.includes(val)
          ? x.filter((id) => id !== val)
          : [...x, val]
        : !x
    } else return
    renderTab()
    document.querySelectorAll('#st-view [data-st]').forEach((item) => {
      if (item.dataset.st === st && item.dataset.field === field && item.dataset.val === val)
        item.focus({ preventScroll: true })
    })
  })
  document.addEventListener('change', (e) => {
    const el = e.target
    if (el.dataset.profile) {
      profile[el.dataset.profile] = el.value === '' ? null : Number(el.value)
      renderTab()
    }
    if (el.dataset.travel || el.dataset.train != null) {
      if (el.value !== '') el.value = Math.min(+el.max, Math.max(0, Math.floor(+el.value)))
      else if (el.dataset.train != null) el.value = '0'
    }
  })
  document.addEventListener('input', (e) => {
    const el = e.target
    if (el.dataset.train != null) {
      training[Number(el.dataset.train)] = Math.max(0, Math.min(+el.max, Math.floor(+el.value)))
      $('#st-forecast').innerHTML = stages()
    }
    if (el.dataset.travel) {
      profile.travel[el.dataset.travel] =
        el.value === '' ? null : Math.max(0, Math.min(+el.max, Math.floor(+el.value)))
      queue = []
      const tmp = document.createElement('div')
      tmp.innerHTML = fit()
      $('.fit-grid .st-stack').replaceWith(tmp.querySelector('.st-stack'))
    }
  })
  const jobInfo = (j) => {
    const r = index.enrich(j)
    return { training:r.training, site: r.site, dept: r.dept, must: txtCert(r.must), nice: txtCert(r.nice), shift: r.shift }
  }
  return { activate, start, draw, csv, openCompanies:()=>picker('company'), languageRows:()=>result?.rows||[],indicatorRefine:desk.indicatorRefine,indicatorName:desk.indicatorName, dispose,jobInfo, enrich:index.enrich, scope:()=>({...filter}) }
}
