import {firmDrivingChart} from './driving-chart.js'
import {filterChoices} from './stock-markets.js'
import {menus,figures,figureUI,grid,brief,h,n,fmt,tools,button,select,badge,table,empty,at,co,ranking,m,project,product,division} from './firm-common.js'
import {matches,profileForComparison,priority,incident,makeContext,corp,genres,tech,building,shiftFacts,phases} from './firm-model.js'
import {panels,initial} from './firm-tabs.js'
import {mountGeo} from './atlas-map.js'
import {mountFirmMap} from './firm-map.js'
import {boardFocus} from './urgent.js'
import {encodeCSV,analysisMenu} from './atlas.js'
export const firmMenuKey=key=>key==='clients'?'overview':key==='award'?'education':key==='plan'?'gap':key
export const firmMenu=(data,f,key)=>analysisMenu(data,f,menus,firmMenuKey(key),true)
import {credential} from './job-facts.js'
import {emptyFilters} from './model.js'
const $=q=>document.querySelector(q),dialog=()=>$('#dialog')
export const validFirmTab=k=>Object.hasOwn(panels,k)||['orders','plan','award','clients'].includes(k)
const urgencyRank=(c,j)=>priority(c,j)*10+(incident(c,j)??-1)
const read=k=>{try{return JSON.parse(localStorage.getItem('company37.'+k))||[]}catch{return []}}
const store=(k,v)=>{try{localStorage.setItem('company37.'+k,JSON.stringify(v));return true}catch{return false}}
const get=async path=>{try{const r=await fetch('/api/work?'+path,{cache:'no-store'});return r.ok?await r.json():null}catch{return null}}
export function download(name,blob){
 const el=document.createElement('a')
 el.href=URL.createObjectURL(blob);el.download=name;el.click()
 setTimeout(()=>URL.revokeObjectURL(el.href),5000)
}
export function savePicture(root,title){
 const copy=root.cloneNode(true),all=[root,...root.querySelectorAll('*')]
 const source=[copy,...copy.querySelectorAll('*')]
 source.forEach((el,i)=>{
   const style=getComputedStyle(all[i])
   for(const prop of ['display','position','left','top','right','bottom','gap','color','background-color','text-align','font-size','font-weight','flex','flex-wrap','align-items','justify-content','padding','margin','line-height','border','border-radius','grid-template-columns','grid-template-rows','box-sizing','opacity','transform','overflow','white-space','word-break','min-width','max-width'])el.style.setProperty(prop,style.getPropertyValue(prop))
   el.style.width=style.width;el.style.height=style.height
   if(el.tagName==='CANVAS'){const img=document.createElement('img');img.src=all[i].toDataURL();img.style.cssText=el.style.cssText;el.replaceWith(img)}
 })
 copy.querySelectorAll('.fx-actions,button svg,img:not([src^="data:"]),script').forEach(el=>el.remove())
 const w=root.offsetWidth,height=root.offsetHeight
 const xml=new XMLSerializer().serializeToString(copy)
 download(title+'.svg',new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}"><rect width="100%" height="100%" fill="white"/><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`],{type:'image/svg+xml'}))
}
function options(c,q){
 const {national:all}=c
 const org=c.data.companies.map(x=>corp(c.data,x.id))
 const unique=(a,fn)=>[...new Set(a.map(fn))].sort()
 const pick=(k,t,list)=>select(k,t,[['','指定なし'],...list],q[k]||'').replace('data-az-set','name')
 const num=(k,t)=>`<label class="az-select">${t}<input name="${k}" type="number" min="0" step="any" value="${h(q[k])}"></label>`
 const items=all.filter(j=>(!c.f.companyScope||c.f.companyScope.ids.includes(j.company))&&(!c.f.company||j.company===c.f.company)&&(!c.f.siteId||j.siteId===c.f.siteId))
 const projectList=c.f.company?ranking(items,project).map(([k,b])=>[k,b[0].site+' ／ '+b[0].title+' ・ '+k]):[]
 return `<form id="fx-form"><h3>企業・事業所・プロジェクト</h3><div class="fx-formgrid"><label class="az-select">企業・部署・案件名など<input name="keyword" value="${h(q.keyword)}" placeholder="キーワード・求人ID"></label>${pick('group','企業グループ',unique(org,t=>t.group))}${pick('sector','業界',unique(org,t=>t.sector))}${pick('user','顧客業種',unique(all,j=>m(j).user))}${pick('scale','企業規模',unique(org,t=>t.scale))}${pick('listed','上場市場・上場区分',filterChoices)}${pick('building','事業所種別',unique(all,building))}${pick('division','事業部',unique(all,division))}${c.company?pick('project','案件を指定',projectList):''}</div>
 <h3>開発と募集の条件</h3><div class="fx-formgrid">${pick('field','開発分野',unique(all,j=>m(j).field))}${pick('product','開発製品',unique(all,product))}${pick('phase','主な開発工程',phases)}${pick('genre','技術分類',genres)}${pick('tag','技術・開発環境',[])}${pick('cert','ライセンス',Object.entries(credential))}${pick('contract','雇用形態',unique(all,j=>j.contract))}${pick('path','契約・開発形態',unique(all,j=>m(j).path))}${pick('hot','緊急度',[1,2,3,4,5].map(k=>[k,'Lv.'+k+'以上']))}${pick('incident','開発状況',[0,1,2,3,4,5].map(k=>[k,'Lv.'+k+'以上']))}${num('years','必要経験の上限（年）')}${num('salary','年収下限（万円）')}${num('unit','月額単価の下限（万円）')}${num('gap','不足度の下限（%）')}${num('mins','通勤時間の上限（分）')}${num('ot','月残業の上限（時間）')}${num('holidays','年間休日の下限（日）')}</div>
 <h3>勤務・通勤条件</h3><div class="fx-check">${Object.keys(shiftFacts(all[0])).map(k=>`<label><input name="checks" type="checkbox" value="${h(k)}" ${q.checks?.includes(k)?'checked':''}>${h(k)}</label>`).join('')}</div>
 <div class="fx-formfoot"><button type="button" class="secondary" data-fx="clear">詳細条件をクリア</button><button type="submit" class="btn btn-primary">この条件で検索</button></div></form>`
}
export function createFirm(data,index,ctx){
 let state=initial(),q={},current,ui,active='',teardown=[],snapshot=null,reqNo=0,member=null,applicants=[]
 const stop=()=>{teardown.forEach(fn=>fn());teardown=[]}
 const dispose=()=>{stop();current=null;ui=null;snapshot=null;member=null;applicants=[];reqNo++}
 function load(){
  const id=++reqNo
  get('role=client&board=bulletins&drivingStats=1').then(async w=>{
   if(!current||id!==reqNo)return
   snapshot=w||{error:true,items:[]}
   if(q.hot||q.incident)ctx.draw()
   else{
    const ids=new Set(current.rows.map(j=>j.id))
    current.live=new Map(w?.items?.filter(p=>p.source&&p.alert).map(p=>[p.source,p])||[])
    current.alerts=(w?.items||[]).filter(p=>p.alert&&(p.source?ids.has(p.source):(!current.company||p.client===current.company.name)&&(!current.f.companyScope||current.f.companyScope.ids.some(id=>data.name('company',id)===p.client))&&(!current.f.siteId||p.terms.site===current.result.sites.get(current.f.siteId)?.site)&&(!current.f.dept||p.terms.dept===current.f.dept)))
    current.permissions=!!w?.canDetail;current.alertError=!w
    updateHeader()
    showDrivingStats()
    if(['urgent','gap','trade','sites','openings','matrix'].includes(active))paint(active)
   }
   if(w?.canDetail){
    const result=await get('analysis=1&role=hr')
    if(current&&id===reqNo){applicants=result?.people||[];current.candidates=applicants;if(active==='urgent')paint(active)}
   }
  })
  fetch('/api/member',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null).then(async account=>{
   if(!current||id!==reqNo)return
   const w=account?.member?await get('role=engineer'):null
   if(!current||id!==reqNo)return
   member={personal:profileForComparison(data,w,account?.profiles?.engineer),today:w?.today||current.source.asOf}
   current.personal=member.personal;current.today=member.today
   if(active==='fit')paint(active)
  })
 }
 function prepare(f,month){
  stop()
  current=makeContext(data,f,month,index,q,snapshot?.items||[])
  Object.assign(current,{state,permissions:!!snapshot?.canDetail,personal:member?.personal,today:member?.today||current.source.asOf,candidates:applicants,alertError:snapshot?.error,region:{city:f.city},last:current.year})
  if(!snapshot)load()
  const rec={name:current.name,f:{...f},q:{...q},month}
  if(Object.keys(q).length||Object.values(f).some(Boolean))store('history',[rec,...read('history').filter(r=>JSON.stringify(r)!==JSON.stringify(rec))].slice(0,15))
  return current.result
 }
 function updateHeader(){
   if(!current)return
   const alerts=current.alerts,hot=alerts.filter(p=>Math.max(p.alert.dispatch.level,p.alert.free.level)>=4),alarm=alerts.filter(p=>p.alert.incident===5)
   for(const [k,v] of [['urgent',hot.length],['alarms',alarm.length]]){
    const el=$('[data-fx-active="'+k+'"]');if(el)el.textContent=current.alertError?'未確認':snapshot?v+'件':'確認中'
   }
   const box=$('#fx-alert')
   if(box)box.innerHTML=alerts.length?`<button class="fx-red" data-st="tab" data-val="urgent">発令中 ${alerts.length}件　緊急募集 ${hot.length}件 ／ 開発 Lv.5 ${alarm.length}件　詳細を見る →</button>`:''
 }
 function intro(){
   return `<div class="az-intro">このページでは、特定企業のIT求人情報、事業内容、使用技術、開発環境、プロジェクト状況、IT人材不足状況、労働環境、教育研修制度、企業の強み・弱み・将来性などを総合的に分析できます。<br>企業全体だけでなく、本社・支店・工場・研究所・事業部・部署ごとの詳細な情報も確認できます。<br><strong>${current.company?'現在は'+h(current.name)+'を表示しています。':current.f.city||current.f.pref||current.f.companyScope||current.q.listed||current.q.directory?'現在は'+h(current.name)+'の集計情報を表示しています。':'現在は登録企業全体の集計情報を表示しています。'}</strong> 気になる企業や勤務先がある場合は、<span class="az-side">右側の</span>検索条件から企業名・都道府県・市区町村・事業所名などを設定してください。</div><div id="fx-alert"></div>`
 }
 function header(){
  const s=current.source
  return `<div class="fx-origin">${h(current.month.replace('-','年'))}月末　直近12か月の推移　｜　${h(s.source)}　｜　信頼度　${s.confidence}　｜　最終更新　${s.updated}</div>
  <div class="az-row fx-heading"><h2 id="fx-heading"></h2>${tools(button('graphs','グラフ一覧（30）'),button('links','関連ページ'),button('jobs','求人一覧へ',true))}</div><div id="fx-body"></div>`
 }
 function rail(){
  const fav=read('stars').includes(current.f.company)
  return `<button class="jf-row" data-fx="more"><span><strong>企業・案件・勤務の詳細条件</strong><small>${Object.keys(q).length?h(Object.values(q).filter(x=>x!=='language').map(x=>x?.ids?(x.key||'企業名で絞り込み'):x).flat().join('・').slice(0,58)):'業界・年収・通勤・緊急度など'}</small></span> 〉</button><div class="fx-short">${button('save','条件を保存')}${button('saved','保存・履歴')}${current.company?button('star',fav?'★ 登録済み':'☆ お気に入り'):''}${current.company?button('pin','比較に追加'):''}</div>`.replaceAll('data-az=','data-fx=')
 }
 function detail(){
  modal('企業・案件・勤務の詳細条件',options(current,q),true)
  const form=$('#fx-form'),category=form.elements.genre,tag=form.elements.tag
  function tags(value){
   const arr=ranking(current.national,j=>tech(j,category.value||'language'))
   tag.replaceChildren(new Option('指定なし',''),...arr.map(([k])=>new Option(k,k)))
   tag.value=value||''
  }
  tags(q.tag);category.onchange=()=>tags('')
  form.onsubmit=e=>{
    e.preventDefault()
    const entries=new FormData(form)
    const selection=q.directory
    q=Object.fromEntries([...entries].filter(([k,v])=>v&&k!=='checks'))
    if(selection)q.directory=selection
    if(entries.has('checks'))q.checks=entries.getAll('checks')
    if(!q.tag)delete q.genre
    dialog().close();ctx.draw()
  }
 }
 const {modal,toast}=ctx
 function showDrivingStats(){
  const target=$('#fx-driving-stats')
  if(target)target.innerHTML=firmDrivingChart(snapshot?.drivingStats,current.company)
 }
 function paint(key){
  stop()
  const root=$('#fx-body')
  if(!root||!current)return
  active=key
  const c=current
  const label=key==='clients'?'企業分析':key==='award'?'ライセンス':key==='plan'?'人員計画':menus.find(x=>x[0]===key)?.[1]
  $('#fx-heading').textContent=label||'分析'
  const u=ui=figureUI(c)
  const showStats=['overview','conditions'].includes(key)
  root.innerHTML=(c.rows.length&&panels[key]?panels[key](c,u):'')+(showStats?'<div id="fx-driving-stats"></div>':'')
  if(showStats)showDrivingStats()
  updateHeader()
  if($('#fx-geo'))teardown.push(mountFirmMap($('#fx-geo'),c,u))
  if($('#fx-travel'))teardown.push(mountGeo($('#fx-travel'),c,u,true))
  if($('#fx-urgent'))ctx.urgent($('#fx-urgent'))
  root.querySelectorAll('.az-card[data-fig]').forEach(el=>{
   const item=u.charts[el.dataset.fig]
   const meta=el.querySelector('.az-meta')
   if(!meta||!item)return
   meta.title=c.source.source+'　集計日 '+c.source.asOf
   const desc=el.querySelector('h2')
   if(desc){desc.title=item.detail;desc.setAttribute('data-tip',item.detail)}
  })
  root.querySelectorAll('[data-tip]').forEach(e=>e.setAttribute('title',e.dataset.tip))
  root.querySelectorAll('[data-jump]:not(button)').forEach(el=>{el.setAttribute('tabindex','0');el.setAttribute('role','button');el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.dispatchEvent(new MouseEvent('click',{bubbles:true}))}}})
 }

 function choose(key,no){
  dialog().close()
  const el=$('.fx-rail [data-val="'+key+'"]')
  el?.click()
  const target=no?$('[data-fx-fig="'+no+'"]'):$('#fx-heading')
  target?.scrollIntoView({block:'start'})
 }
 function saved(){
  const items=key=>read(key).map(({name,q,month},i)=>`<button data-fx="load-${key}-${i}">${h(name)} <small>${h(month)}　${h(Object.values(q||{}).flat().join('・'))}</small></button>`).join('')||empty('まだありません')
  modal('保存済み条件と履歴',`<div class="fx-list"><h3>お気に入り企業</h3>${read('stars').map(id=>`<button data-firm="${h(id)}">${h(co(current,id))}</button>`).join('')||empty('まだありません')}<h3>保存した条件</h3>${items('saved')}<h3>検索履歴</h3>${items('history')}<button data-fx="forget">履歴を消去</button></div>`)
 }
 function showLinks(){
  const links={dashboard:'特定エリアステータス',ranking:'ランキング',compare:'企業比較',jobs:'求人一覧',jobNew:'求人新規',jobOps:'求人操作',jobHistory:'求人発行履歴',engineer:'エンジニア',sales:'派遣元営業',hr:'派遣元人事',client:'派遣先マイページ',calendar:'カレンダー',inbox:'お知らせ',offers:'案件オファー'}
  modal('関連ページ','<div class="fx-list">'+Object.entries(links).map(([k,t])=>'<button data-fx="nav-'+k+'">'+t+' →</button>').join('')+'</div>')
 }
 function execute(action,el){
   const c=current,id=c.f.company
   if(action==='graphs')return modal('グラフ一覧 ｜ 全30種類','<div class="fx-list fx-directory">'+figures.slice(1).map(([name,k],i)=>`<button data-fx="graph-${i+1}">${i+1}　${name}<small>${menus.find(x=>x[0]===k)[1]}</small></button>`).join('')+'</div>',true)
   if(action.startsWith('graph-')){const no=+action.slice(6);return choose(figures[no][1],no)}
   if(action==='more')return detail()
   if(action==='clear'){q={};dialog().close();return ctx.draw()}
   if(action==='jobs'||action==='nav-jobs')return c.rows.length?ctx.jobs(c.name,c.rows):toast('該当求人がありません。')
   if(action==='links')return showLinks()
   if(action.startsWith('nav-')){
    const path=action.slice(4)
    const {siteId,dept,...base}=c.f
    if(path.startsWith('job'))boardFocus.client=c.company?.name||''
    if(path==='dashboard'&&!base.companyScope)base.company=''
    return ctx.jump(path,base)
   }
   if(action==='save'){
    modal('検索条件を保存',`<form id="fx-name"><label class="az-select">条件名<input maxlength="80" required value="${h(c.name.slice(0,72))}"></label><button class="btn btn-primary">保存</button></form>`)
    $('#fx-name').onsubmit=e=>{
     e.preventDefault()
     const name=$('#fx-name input').value.trim()
     if(!name)return
     const ok=store('saved',[{name,f:c.f,q,month:c.month},...read('saved').filter(t=>t.name!==name)].slice(0,30))
     dialog().close();toast(ok?'このブラウザに保存しました。':'保存できませんでした。')
    };return
   }
   if(action==='star'){
    const stars=read('stars'),remove=stars.includes(id)
    if(store('stars',remove?stars.filter(v=>v!==id):[id,...stars]))el.textContent=remove?'☆ お気に入り':'★ 登録済み'
    return
   }
   if(action==='pin')return ctx.pin(id)
   if(action==='saved')return saved()
   if(action==='forget'){store('history',[]);return saved()}
   if(action.startsWith('load-')){
    const [,name,i]=action.split('-'),rec=read(name)[+i]
    dialog().close();ctx.restore(rec.f,rec.q,rec.month);return
   }
   if(action.startsWith('isolate-'))return ctx.change('siteId',action.slice(8))
   if(action==='jump-heat')return choose('matrix',9)
   if(action.startsWith('remove-')){state.companies=state.companies.filter(x=>x!==action.slice(7));paint(active)}
 }
 document.addEventListener('change',e=>{
   if(!current||!e.target.closest('#fx-body,#fx-large'))return
   const k=e.target.dataset.azSet,v=e.target.value
   if(!k)return
   if(k==='appendPeer'&&v){state.companies.push(v);state.compareBy='custom'}
   else if(k.startsWith('pg-')){
    const a=k==='pg-watch'?[...current.rows].sort((x,y)=>urgencyRank(current,y)-urgencyRank(current,x)):current.rows
    state[k.slice(3)]=a[+v*100].id
   }else state[k]=v
   if(k==='phaseBy')state.part=''
   if(k==='ax'||k==='ay')state.px=state.py=0
   if(k==='origin')state.point=null
   if(e.target.closest('#fx-large'))dialog().close()
   const y=e.target.getBoundingClientRect().top
   paint(active)
   const el=$('#fx-body [data-az-set="'+k+'"]')
   if(el){el.focus({preventScroll:true});window.scrollBy(0,el.getBoundingClientRect().top-y)}
 })
 document.addEventListener('click',e=>{
   if(!current)return
   const el=e.target.closest('[data-fx],[data-az],[data-firm],[data-jump],[data-fx-save],[data-fx-zoom],[data-fx-csv]')
   if(!el||!el.closest('.st-page,#filters,#dialog'))return
   const d=el.dataset
   if(d.firm){dialog().close();return ctx.restore({company:d.firm},{},current.month)}
   if(d.jump!==undefined){
     const item=ui.links[d.jump]
     if(item){dialog().close();ctx.jobs(item.name,item.list)}
     return
   }
   if(d.fx||d.az)return execute(d.fx||d.az,el)
   const i=d.fxCsv??d.fxSave??d.fxZoom,chart=ui.charts[i]
   if(!chart)return
   const root=$('#fx-body [data-fig="'+i+'"]')
   if(d.fxSave!==undefined){
    try{savePicture(root,chart.title)}catch{toast('この図の画像を保存できません。CSVをご利用ください。')}
    return
   }
   const rows=chart.rows.length?chart.rows:[['求人ID','企業ID','拠点ID','部署','案件ID','求人','募集人数'],...chart.related.map(j=>[j.id,j.company,j.siteId,j.dept,project(j),j.title,j.seats])]
   if(d.fxCsv!==undefined)return download(chart.title+'.csv',new Blob([encodeCSV([[chart.title,current.name,current.month,'サンプルデータ'],...rows])],{type:'text/csv;charset=utf-8'}))
   const box=root.querySelector('.az-body')
   const origin=document.createComment('enlarged')
   box.replaceWith(origin)
   modal(chart.title,`<div class="fx-zoom"><p>${h(root.querySelector('.az-meta').textContent)}</p><div id="fx-large"></div><p>${h(chart.detail)}</p>${grid([['取得元',current.source.source],['基準日',current.source.asOf],['最終更新',current.source.updated],['公開範囲',current.source.scope],['信頼度',current.source.confidence]])}</div>`,true)
   $('#fx-large').append(box)
   const restore=()=>{if(origin.isConnected)origin.replaceWith(box)}
   dialog().addEventListener('close',restore,{once:true})
 })
 function candidateJobs(f,month){
   const {listed,directory,project,...rest}=q
   return index.query(f,month,matches(current,rest)).rows
 }
 function indicatorRefine(items){
   const test=matches(current,q)
   const {siteId,dept}=current.f
   return items.map(index.enrich).filter(j=>(!siteId||j.siteId===siteId)&&(!dept||j.dept===dept)&&test(j))
 }
 return {prepare,paint,rail,header,intro,dispose,candidateJobs,indicatorRefine,indicatorName:()=>current.name,reset(v={}){q=v;state=initial()},narrow(){delete q.project;state.part=state.job=state.watch=''},reload(){snapshot=null;ctx.draw()},get filters(){return q}}
}
