import {skillById} from './model.js'
import {h,I,makeUI,n,empty} from './atlas-charts.js'
import {reportContext} from './atlas-model.js'
import {overview,explain,industry,fieldsPage,techPage,growthPage,comparison} from './atlas-analysis.js'
import {projects,shortage,offices,trade,salary,working,education,matchAlerts} from './atlas-work.js'
import {commuting,mountGeo} from './atlas-map.js'
import {mountTraining} from './market-viz.js'
import {boardFocus} from './urgent.js'
export const titles=['総合ステータス','地域特性・長所・短所','産業・業界分析','IT技術・開発環境','職種・開発分野','プロジェクト分析','人材不足・緊急募集','企業・事業所分布','派遣・商流分析','給与・待遇','労働環境・福利厚生','未経験・教育研修','交通・通勤環境','成長性・将来性','地域比較']
export const pages=[overview,explain,industry,techPage,fieldsPage,projects,shortage,offices,trade,salary,working,education,commuting,growthPage,comparison]
export function initialState(){
 return {tab:0,lq:'user',industry:'user',focusIndustry:'',genre:'language',vertical:'user',horizontal:'language',hrow:0,hcol:0,compare:['jp','23211','23100','23210'],compareAdd:'',compareTheme:'industry',compareMetric:'n',compareItem:'',more:false,projectBy:'user',projectKey:'',layer:'0',origin:'',point:null,mode:'5',limit:'60'}
}
const state=initialState()
export const activateAtlas=v=>{state.tab=pages[v]?Number(v):0}
export const names=Object.fromEntries(Object.entries(skillById).map(([k,v])=>[k,v.name]))
export const languages=Object.values(skillById).filter(x=>x.kind==='language').map(x=>x.name)
export function intro(r){
 return `<div class="az-intro"><div>${I('info',18)}<div>地域ごとのIT求人から、産業の特徴・技術需要・働き方・今後の成長性を分析するページです。<br><strong>${r.nation?'現在は日本全国を表示しています。':'現在は'+h(r.name)+'を表示しています。'}</strong> 気になる都道府県・市区町村は<span class="az-side">右の</span>「検索条件」→「勤務地」から設定してください。</div></div></div>`
}
function save(title,body,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([body],{type}));a.download=title
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export const encodeCSV=rows=>'\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
function provenance(c){
 const s=c.source
 return `<details class="az-source"><summary>集計方法と出典　·　サンプルデータ</summary>
 <p>${h(s.source)} ／ 取得日 ${s.asOf} ／ 最終更新 ${s.updated.slice(0,10)} ／ ${s.period}月末の掲載 ${n(s.total)}件 ／ ${s.confidence} ／ ${s.scope}</p>
 <p>47都道府県の162市区町村に求人を収録。未収録は求人の有無が不明です。実案件数は拠点・職名・開発対象・掲載時期（120日単位）が一致する求人をまとめた推定値です。募集人数は求人票の合計です。</p>
 <p>給与は提示年収下限。残業は記載分のみ。人材不足度は60日以上の長期掲載率です。開発炎上率は直近6か月の確認済み案件月のうち、炎上を記録した割合です。育児支援は模擬アンケート、待遇・研修は制度の整備状況を100点換算しています。</p>
 <p>分類・産業・商流・供給・将来予測は架空の補足データです。自動分析は集計結果をもとにしたルール方式です。個別の企業や地域に対する実際の評価ではありません。</p></details>`
}
// Use the applied location IDs, including wards and towns, even if no jobs match.
export function displayMode(data,f){
 const ids=f.more?.locations?.length?f.more.locations:[f.city||f.pref].filter(Boolean)
 const prefs=[...new Set(ids.map(id=>id.slice(0,2)))]
 return !prefs.length||(prefs.length===47&&ids.every(id=>id.length===2))?'全国':prefs.map(id=>data.name('pref',id)).join('・')
}
// One side menu for both reports. The existing actions also serve graph links.
export function analysisMenu(data,f,items,active,company=false){
 const heading=company?'企業分析メニュー':'エリア分析メニュー'
 const label=items.find(([key])=>key===active)?.[1]||items[0][1]
 return `<div role="navigation" class="card az-rail${company?' fx-rail':''}" aria-labelledby="az-menu-heading">
  <div class="az-rail-head"><div class="az-rail-meta"><h2 id="az-menu-heading">${I(company?'building-2':'layout-dashboard',18)}${heading}</h2>
   <div class="az-mode"><span>表示モード</span><strong>${I('map-pin',15)}<span>${h(displayMode(data,f))}</span></strong></div></div>
   <button type="button" class="az-toggle" aria-controls="az-tabs" aria-expanded="false"><span>${h(label)}</span>${I('chevron-down',16)}</button>
  </div>
  <div id="az-tabs" role="group" aria-label="${company?heading:'地域分析メニュー'}">${items.map(([key,title],i)=>{
   const action=company?`data-st="tab" data-val="${h(key)}"`:`data-tabgo="${key}"`
   return `<button type="button" ${action} aria-pressed="${key===active}"><span>${String(i+1).padStart(2,'0')}</span>${h(title)}</button>`
  }).join('')}</div>
 </div>`
}
export const areaMenu=(data,f,tab=0)=>analysisMenu(data,f,titles.map((t,i)=>[i,t]),tab)
export function mountAnalysisMenu(root,html){
 root.insertAdjacentHTML('beforebegin',html)
 const rail=root.previousElementSibling,tabs=rail.querySelector('#az-tabs'),toggle=rail.querySelector('.az-toggle')
 const close=()=>toggle.setAttribute('aria-expanded','false')
 function reveal(active){
   if(!active||!tabs.clientHeight)return
   if(active.offsetTop<tabs.scrollTop)tabs.scrollTop=active.offsetTop
   else if(active.offsetTop+active.offsetHeight>tabs.scrollTop+tabs.clientHeight)tabs.scrollTop=active.offsetTop+active.offsetHeight-tabs.clientHeight
 }
 const selected=()=>tabs.querySelector('[aria-pressed=true]')
 toggle.onclick=()=>{
   const open=toggle.getAttribute('aria-expanded')==='false'
   toggle.setAttribute('aria-expanded',String(open))
   if(open)reveal(selected())
 }
 rail.onkeydown=e=>{if(e.key==='Escape'&&toggle.offsetWidth){close();toggle.focus()}}
 function select(key,focus=false){
   for(const b of tabs.children)b.setAttribute('aria-pressed',String((b.dataset.tabgo??b.dataset.val)===String(key)))
   const active=selected()
   if(!active)return
   toggle.querySelector('span').textContent=active.lastChild.textContent
   close()
   if(focus)(toggle.offsetWidth?toggle:active).focus({preventScroll:true})
   reveal(active)
   if(focus&&root.getBoundingClientRect().top<0)root.scrollIntoView({block:'start'})
 }
 reveal(selected())
 return {tabs,select,remove:()=>rail.remove()}
}
export function mountAtlas(opts){
 const {root,modal,choose,openJobs,toast}=opts
 const ctrl=new AbortController(),signal=ctrl.signal
 const menu=mountAnalysisMenu(root,areaMenu(opts.data,opts.f,state.tab))
 const body=root.querySelector('#az-report'),old=root.querySelector('#az-old'),quick=root.querySelector('#az-quick')
 function selectTab(id){
   activateAtlas(id)
   if(body)paint()
   menu.select(state.tab,true)
 }
 menu.tabs.addEventListener('click',e=>{const b=e.target.closest('[data-tabgo]');if(b)selectTab(b.dataset.tabgo)},{signal})
 signal.addEventListener('abort',menu.remove,{once:true})
 if(!body)return ()=>ctrl.abort()
 const c=reportContext({...opts,state,names,languages})
 const tip=document.createElement('div')
 tip.className='az-tooltip';tip.hidden=true;document.body.append(tip)
 let ui,dropMap
 function paint(){
   if(signal.aborted)return
   tip.hidden=true;dropMap?.();dropMap=null
   const tab=state.tab

   quick.hidden=old.hidden=tab!==0
   opts.onPage?.(tab)
   if(!tab)requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')))
   ui=makeUI(c)
   if(!c.rows.length&&tab!==14){body.innerHTML=empty('検索条件に一致する求人がありません。勤務地や条件を変更してください。');return}
   body.innerHTML=pages[tab](c,ui)+provenance(c)
   const map=body.querySelector('#az-map-host')
   if(map)dropMap=mountGeo(map,c,ui,tab===12)
   if(tab===11)mountTraining(body.querySelector('#az-training'),c.rows)
   const details=body.querySelector('.az-more')
   if(details)details.ontoggle=()=>{if(details.isConnected)state.more=details.open}
   updateCount()
 }
 function updateCount(){
  const num=body.querySelector('[data-alert-total] b')
  if(num)num.textContent=c.loading?'…':c.alertError?'未確認':n(c.alerts.length)+'件'
 }
 c.loading=true
 paint()
 async function alerts(){
   try{
    const r=await fetch('/api/work?role=client&board=bulletins',{signal,cache:'no-store'})
    if(!r.ok)throw Error('未確認')
    const w=await r.json()
    c.alerts=matchAlerts(c,w.items||[])
    c.permissions=w.canDetail===true
   }catch{c.alertError=true}
   c.loading=false
   if(!signal.aborted){updateCount();if([5,6,7,8].includes(state.tab))paint()}
 }
 alerts()
 function focusTip(e){
   const node=e.target.closest?.('[data-tip]')
   tip.hidden=!node
   if(!node)return
   tip.textContent=node.dataset.tip
   const r=node.getBoundingClientRect()
   tip.style.left=Math.max(5,Math.min(window.innerWidth-tip.offsetWidth-8,r.left))+'px'
   tip.style.top=(r.top>tip.offsetHeight+12?r.top-tip.offsetHeight-6:r.bottom+5)+'px'
 }
 function dismiss(){tip.hidden=true}
 body.addEventListener('pointerdown',e=>{
   const cell=e.target.closest('.az-cell[data-jump]')
   if(e.pointerType==='touch'&&cell){
    const status=body.querySelector('.az-touch-info')
    if(status){status.innerHTML=h(cell.dataset.tip)+'　'+ui.link(ui.links[cell.dataset.jump].name,ui.links[cell.dataset.jump].list,'この求人を見る');cell.dataset.touch='1'}
   }
 },{signal})
 body.addEventListener('pointerover',focusTip,{signal});body.addEventListener('focusin',focusTip,{signal});body.addEventListener('pointerleave',dismiss,{signal});body.addEventListener('focusout',dismiss,{signal})
 window.addEventListener('scroll',dismiss,{signal,capture:true})
 function change(e){
   const k=e.target.dataset.azSet
   if(!k)return
   state[k]=e.target.value
   if(k==='compareAdd')return
   if(k==='origin')state.point=null
   if(k==='vertical'||k==='horizontal')state.hrow=state.hcol=0
   if(k==='projectBy')state.projectKey=''
   paint()
   body.querySelector('[data-az-set="'+k+'"]')?.focus({preventScroll:true})
 }
 body.addEventListener('change',change,{signal})
 function click(e){
   const node=e.target.closest('[data-tabgo],[data-az],[data-remove-area],[data-jump],[data-locate],[data-fig-zoom],[data-fig-csv],[data-fig-save],[data-post-open]')
   if(!node)return
   const d=node.dataset
   if(d.postOpen){boardFocus.post=d.postOpen;location.hash='jobs';return}
   if(d.touch){delete d.touch;return}
   if(d.jump!=null)return openJobs(ui.links[d.jump],c.scope)
   if(d.locate)return choose(d.locate.length===2?'pref':'city',d.locate)
   if(d.tabgo!=null){
    selectTab(d.tabgo)
    if(d.box!=null)root.querySelector('#vz-box')?.scrollIntoView({block:'center'})
    return
   }
   const item=ui.charts[d.figZoom??d.figCsv??d.figSave]
   if(item){
    const filename=c.name+'_'+c.month+'_'+item.title
    if(d.figCsv!=null)return save(filename+'.csv',encodeCSV([['地域',c.name,'集計月',c.month,'母数',item.base],['取得元',c.source.source,'取得日',c.source.asOf,'更新',c.source.updated],['区分',c.source.type,'信頼度',c.source.confidence,'公開範囲',c.source.scope],[item.title,item.detail],...item.rows]),'text/csv;charset=utf-8')
    const fig=body.querySelector('[data-fig="'+(d.figZoom??d.figSave)+'"] .az-body')
    if(d.figSave!=null){
      const images=[...fig.querySelectorAll('svg.az-svg')]
      const height=images.reduce((s,x)=>s+x.viewBox.baseVal.height*900/x.viewBox.baseVal.width,0)+80
      let y=55
      const inner=images.map(x=>{const copy=x.cloneNode(true);copy.setAttribute('y',y);copy.setAttribute('width','900')
       const size=x.viewBox.baseVal.height*900/x.viewBox.baseVal.width;copy.setAttribute('height',size);y+=size;return copy.outerHTML}).join('')
      return save(filename+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}"><rect width="100%" height="100%" fill="white"/><text x="15" y="25">${h(filename)}　サンプルデータ</text>${inner}</svg>`,'image/svg+xml')
    }
    const copy=fig.cloneNode(true)
    copy.querySelectorAll('select').forEach(x=>x.parentElement.replaceWith(document.createTextNode(x.selectedOptions[0]?.textContent||'')))
    copy.querySelectorAll('[data-az],[data-remove-area]').forEach(x=>x.remove())
    copy.querySelectorAll('[data-tip]').forEach(x=>x.setAttribute('title',x.dataset.tip))
    return modal(item.title,`<div class="az-zoom"><p>${h(c.name)}　${c.month}　サンプルデータ</p>${copy.outerHTML}<p>${h(item.detail)}</p></div>`,true)
   }
   if(d.removeArea)state.compare=state.compare.filter(x=>x!==d.removeArea)
   else switch(d.az){
    case 'hrow':state.hrow+=12;break
    case 'hcol':state.hcol+=10;break
    case 'swap':[state.horizontal,state.vertical]=[state.vertical,state.horizontal];state.hrow=state.hcol=0;break
    case 'addRegion':{
      const id=body.querySelector('[data-az-set=compareAdd]').value
      if(!id||state.compare.includes(id))return toast('地域を選択してください。')
      state.compare.push(id);state.compareAdd='';break}
    case 'example':state.compare=['jp',...'豊田市 名古屋市 刈谷市 岡崎市 安城市 みよし市 多治見市 土岐市'.split(' ').map(name=>c.data.cities.find(x=>x.name===name)?.id).filter(Boolean)];break
    case 'clearRegions':state.compare=[];break
    default:return
   }
   paint()
 }
 root.addEventListener('click',click,{signal})
 document.addEventListener('click',e=>{
  if(!e.target.closest('.az-zoom'))return
  if(e.target.closest('[data-locate]'))e.target.closest('dialog')?.close()
  click(e)
 },{signal})
 return ()=>{ctrl.abort();dropMap?.();tip.remove()}
}
