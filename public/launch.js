import {ageState,mountAgeChart} from './entry-age-chart.js'
import {h,n,fmt,empty,table,tools,note,select,line,figureUI,grid} from './firm-common.js'
import {download,savePicture} from './firm-view.js'
import {profileForComparison} from './firm-model.js'
import {encodeCSV} from './atlas.js'
import {mountGeo} from './atlas-map.js'
import {dateAt} from './model.js'
import {courses,defaults,tabs,plots,features,splitTracks,model,metrics,extra,options} from './launch-model.js'
import {panels,comparison} from './launch-tabs.js'
import {go} from './launch-plots.js'
const $=s=>document.querySelector(s),dialog=()=>$('#dialog')
const storage='itja.entry38.'
const read=k=>{try{const a=JSON.parse(localStorage.getItem(storage+k));if(Array.isArray(a))return a}catch{}return []}
const get=async url=>{try{const r=await fetch(url,{cache:'no-store'});if(r.ok)return await r.json()}catch{}}
const maps=[['geo',false],['travel',true]]
const title=(s,q)=>s.compare?'比較':q.track==='grad'?'新卒':'中途'
const link=(i,name)=>`<button data-lc="tab" data-v="${i}" aria-pressed="false"><span>${String(i).padStart(2,'0')}</span>${h(name)}</button>`
const moves=(arr,v)=>arr.includes(v)?arr.filter(x=>x!==v):[...arr,v]
const escapeICS=t=>t.replaceAll('\\','\\\\').replaceAll(',', '\\,').replaceAll(';','\\;').replace(/[\n\r]/g,' ')
const formatDay=d=>d.replaceAll('-','')
const cal=list=>['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//IT Job Analyze//Training//JA',...list.flatMap(([name,from,until],i)=>['BEGIN:VEVENT','UID:training-'+i+'-'+formatDay(from)+'@itja.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','SUMMARY:'+escapeICS(name),'DTSTART;VALUE=DATE:'+formatDay(from),'DTEND;VALUE=DATE:'+formatDay(dateAt(Date.parse(until)/86400000+1)),'END:VEVENT']),'END:VCALENDAR',''].join('\r\n')
export function createLaunch(data,{modal,toast,openJobs,pin,rerun,enrich,evidence}){
 let c,u,s,ages,off=[],seq=0
 const stop=()=>{for(const drop of off)drop?.();off=[]}
 function dispose(){seq++;stop();c=u=null}
 function reset(){
  dispose();s=defaults();ages=ageState()
  for(const k of ['plans','answers','practice'])s[k]=read(k)
 }
 function persist(k){
   try{localStorage.setItem(storage+k,JSON.stringify(s[k]))}
   catch{toast('この端末では保存できません。')}
 }
 const matching=(items,q)=>splitTracks(items,q,s).rows
 const count=(items,q)=>matching(items,q).length
 function prepare(input){
  dispose()
  c=model(data,input,s,evidence,enrich)
  return c
 }
 function filter(){
  const entries=Object.keys(s.filters)
  return `<details class="lc-filter" ${entries.length?'open':''}><summary>未経験参入の詳細条件 ${entries.length?'（'+entries.length+'）':''}</summary>${extra.map(([label],i)=>label==='新卒の募集年度'&&!s.compare&&c.q.track==='mid'?'':select('entry-'+i,label,[['','指定なし'],...options(i)],s.filters[i]||'')).join('')}${go('clear','詳細条件を解除')}</details>`
 }
 function header(){
  const active=title(s,c.q)
  return `<div class="st-page lc-page" id="lc"><div class="lc-intro"><div class="ni-segment" aria-label="新卒と中途の切り替え">${['新卒','中途','比較'].map((t,i)=>`<button type="button" data-lc="track" data-v="${['grad','mid','compare'][i]}" aria-pressed="${active===t}">${i===2?'新卒・中途比較':t}</button>`).join('')}</div>${tools(go('index','グラフ・機能一覧'),go('legacy','応募実績の詳細'))}</div>
  <div class="lc-hint"><a class="ec-link" href="#entry-ages">新卒・中途の年代比較 ›</a>　${h(c.name)}　${c.month}　<span>サンプルデータ</span>　企業・地域・職種ごとに、応募条件と入社後の育成環境を確認できます。</div>
  <div class="st-tabs fx-tabs" aria-label="未経験参入の分析">${tabs.map((t,i)=>link(i+1,t)).join('')}</div>
  <div class="az-row fx-heading" id="lc-heading"></div><div id="lc-body"></div></div>`
 }
 function after(){
  paint()
  const id=seq
  get('/api/member').then(async a=>{
    if(!c||id!==seq)return
    const w=a?.member?await get('/api/work?role=engineer'):null
    if(!c||id!==seq)return
    c.personal=profileForComparison(data,w,a?.profiles?.engineer)
    c.today=w?.today||new Date().toISOString().slice(0,10)
    if([11,12,20].includes(s.tab))paint()
  })
  get('/api/work?role=client&board=bulletins').then(w=>{
    if(!c||id!==seq)return
    const ids=new Set(c.rows.map(j=>j.id))
    c.alerts=(w?.items||[]).filter(p=>p.alert&&ids.has(p.source))
    c.alertError=!w
    if(c.alerts.length&&[3,18].includes(s.tab))paint()
  })
 }
 function paint(){
  stop()
  const body=$('#lc-body'),nav=$('#lc .fx-tabs')
  if(!body||!c)return
  const k=s.tab
  for(const t of nav.children)t.setAttribute('aria-pressed',+t.dataset.v===k)
  const tab=nav.children[k-1],diff=tab.getBoundingClientRect().left-nav.getBoundingClientRect().left
  if(diff<0||diff+tab.offsetWidth>nav.clientWidth)nav.scrollLeft+=diff
  u=figureUI(c,plots)
  $('#lc-heading').innerHTML=`<h2>${tabs[k-1]}</h2>${tools(`<span>対象 <strong>${n(c.rows.length)}</strong> 件</span>`,c.rows.length?go('jobs','求人を見る','',true):go('reset','条件をリセット'))}`
  body.innerHTML=c.rows.length?(s.compare?comparison(c,u):'')+panels[k](c,u):empty('一致する求人がありません。検索条件または募集区分を変更してください。')
  if(s.compare&&k===1&&c.cohorts){
   const chart=document.createElement('div')
   chart.className='ec-root'
   body.prepend(chart)
   mountAgeChart(chart,c.cohorts,ages,{compact:true})
  }
  if(k===3&&c.rows.length)for(const [key,travel] of maps)off.push(mountGeo($('#lc-'+key),c,u,travel))
  body.querySelectorAll('[data-tip]').forEach(e=>e.title=e.dataset.tip)
  body.querySelectorAll('[data-jump]:not(button)').forEach(el=>{el.setAttribute('tabindex','0');el.setAttribute('role','button');el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();el.dispatchEvent(new MouseEvent('click',{bubbles:true}))}}})
 }
 function show(k,no){
   dialog().close()
   s.tab=k;s.page=0
   paint()
   const dest=no&&$('#lc [data-fx-fig="'+no+'"]')||$('#lc-heading')
   if(no||dest.getBoundingClientRect().top<62||dest.getBoundingClientRect().top>innerHeight*.6)dest.scrollIntoView({block:'start'})
 }
 function directory(){
   modal('未経験参入のグラフと独自機能',`<div id="lc-index"><h3>グラフ・地図 30種類</h3><div class="fx-list">${plots.slice(1).map(([k,t],i)=>`<button data-lc="figure" data-v="${i+1}">${k}<small>${tabs[t-1]}</small></button>`).join('')}</div><h3>独自機能 20項目</h3><div class="fx-list">${features.map(([k,t])=>`<button data-lc="tab" data-v="${t}">${k}<small>${tabs[t-1]}</small></button>`).join('')}</div></div>`,true)
 }
 function output(index,type){
   const chart=u.charts[index],root=$('#lc [data-fig="'+index+'"]')
   if(!chart||!root)return
   if(type==='csv'){
    const rows=chart.rows.length?chart.rows:[['求人番号','企業','拠点','部署','タイトル','職種','人数'],...chart.related.map(j=>[j.id,data.name('company',j.company),j.site,j.dept,j.title,j.role,j.seats])]
    return download(chart.title+'.csv',new Blob([encodeCSV([[chart.title,c.name,c.month,'サンプルデータ'],...rows])],{type:'text/csv;charset=utf-8'}))
   }
   if(type==='save'){try{return savePicture(root,chart.title)}catch{return toast('画像を保存できません。CSVをご利用ください。')}}
   const block=root.querySelector('.az-body'),anchor=document.createComment('return')
   block.replaceWith(anchor)
   modal(chart.title,`<div class="fx-zoom"><p>${h(root.querySelector('.az-meta').textContent)}</p><div id="lc-large"></div>${note(h(chart.detail))}${grid([['取得元',c.source.source],['基準日',c.source.asOf],['公開範囲',c.source.scope]])}</div>`,true)
   $('#lc-large').append(block)
   dialog().addEventListener('close',()=>{if(anchor.isConnected)anchor.replaceWith(block)},{once:true})
 }
 function plan(index){
   const p=index===''?{name:'',start:dateAt(c.day+1),end:dateAt(c.day+1)}:s.plans[+index]
   modal('育成計画の予定',`<form class="lc-list" id="lc-plan"><label>予定名<input name="name" required maxlength="48" placeholder="例　研修後のフォロー面談" value="${h(p.name)}"></label><label>開始日<input name="start" type="date" required min="2000-01-01" max="2099-12-31" value="${h(p.start)}"></label><label>終了日<input name="end" type="date" required min="2000-01-01" max="2099-12-31" value="${h(p.end)}"></label><p role="alert"></p><button class="primary">この端末に保存</button></form>`)
   $('#lc-plan').onsubmit=e=>{
     e.preventDefault()
     const v=Object.fromEntries(new FormData(e.target));v.name=v.name.trim()
     if(!v.name||v.end<v.start){e.target.querySelector('p').textContent='予定名と日付の順序をご確認ください。';return}
     if(index==='')s.plans.push(v);else s.plans[index]=v
     s.plans.sort((a,b)=>a.start.localeCompare(b.start));persist('plans');dialog().close();paint()
   }
 }
 function switchTrack(v){
   s.compare=v==='compare'
   if(!s.compare)c.q.track=v
   if(v==='mid')delete s.filters[extra.findIndex(([key])=>key==='新卒の募集年度')]
   s.page=0;rerun()
 }
 function update(t,action){
   const y=t.getBoundingClientRect().top,k=t.dataset.azSet,check=t.dataset.check
   const query=k?'[data-az-set="'+k+'"]':check?'[data-check="'+check+'"][value="'+CSS.escape(t.value)+'"]':null
   const isRail=t.closest('#ni-filters'),offset=isRail?.parentElement.scrollTop
   if(t.closest('#lc-large'))dialog().close()
   action()
   if(!query)return
   const next=$(query)
   if(next){
    next.focus({preventScroll:true})
    if(isRail){$('#ni-filters').parentElement.scrollTop=offset;next.scrollIntoView({block:'nearest'})}
    else window.scrollBy(0,next.getBoundingClientRect().top-y)
   }
 }
 document.addEventListener('change',e=>{
   const t=e.target,k=t.dataset.azSet,v=t.value,check=t.dataset.check
   if(!c||!t.closest('#lc,#lc-large,#ni-filters')||!k&&!check)return
   update(t,()=>{
    if(check){s[check]=moves(s[check],v);if(check==='practice')persist(check)}
    else if(k.startsWith('entry-')){
     const index=k.slice(6)
     if(v)s.filters[index]=v;else delete s.filters[index]
     s.page=0;return rerun()
    }else if(k==='chunk')s.pick=c.rows[+v*100].id
    else{s[k]=v;if(k==='origin')s.point=null;s.page=0}
    paint()
   })
 })
 document.addEventListener('submit',e=>{
   if(e.target.id!=='lc-survey'||!c)return
   e.preventDefault()
   const j=c.rows.find(j=>j.id===s.pick)||c.rows[0]
   s.answers.unshift({id:j.id,uid:Date.now(),options:[...new FormData(e.target).values()]})
   persist('answers');dialog().close();paint();toast('回答をこのブラウザに保存しました。')
 })
 document.addEventListener('click',e=>{
   if(!c)return
   const el=e.target.closest('[data-lc-letter],[data-lc],[data-jump],[data-fx-save],[data-fx-csv],[data-fx-zoom]')
   if(!el||!el.closest('#lc,#lc-index,#lc-large,#ni-filters'))return
   if(el.dataset.lcLetter!==undefined){s.letter=el.dataset.lcLetter;paint();return}
   const {lc:k,v,fxCsv,fxZoom,fxSave,jump}=el.dataset
   if(jump!=null){const item=u.links[jump];if(item){dialog().close();openJobs(item)}return}
   if(!k)return output(fxCsv??fxZoom??fxSave,fxCsv!=null?'csv':fxZoom!=null?'zoom':'save')
   if(k==='track')return switchTrack(v)
   if(k==='index')return directory()
   if(k==='tab')return show(+v)
   if(k==='figure')return show(plots[v][1],+v)
   if(k==='jobs')return openJobs({name:c.name+'・未経験参入',list:c.rows})
   if(k==='reset')return $('#filters [data-jf="reset"]').click()
   if(k==='clear'){s.filters={};s.page=0;return rerun()}
   if(k==='metric'){
    const points=c.series.map(d=>metrics(d)[+v]),[name,,unit]=points[0]
    return modal(name,line(name,points.slice(1).map(x=>x[1]),c.series.slice(1).map(x=>x.date.slice(5)+'月'),unit)+table(['対象月','集計値'],c.series.map((d,i)=>[d.date,fmt(points[i][1],unit)]))+note('同じ検索条件の前年同月と直近6か月のサンプルです。'))
   }
   if(k==='legacy'||k==='qual'){
     dialog().close()
     return $(k==='qual'?'#ni-paths':'#ni-history').scrollIntoView({block:'start'})
   }
   if(k==='pin')return pin(v)
   if(k==='plan')return plan(v)
   if(k==='ics')return download('育成計画.ics',new Blob([cal(u.charts.find(x=>x.no===21).rows.slice(1))],{type:'text/calendar;charset=utf-8'}))
   if(el.closest('#lc-large'))dialog().close()
   if(k==='deletePlan'){s.plans.splice(+v,1);persist('plans')}
   if(k==='erase'){s.answers=s.answers.filter(x=>x.uid!==+v);persist('answers')}
   if(k==='page'){s.page=+v;const offset=el.closest('section')?.getBoundingClientRect().top;paint();if(offset<0)$('#lc-body section:last-of-type')?.scrollIntoView({block:'start'});return}
   if(k==='learn'){s.skills=[...new Set([...s.skills,...courses[s.course]])];return show(20)}
   if(k==='clearConditions')s.conditions=[]
   if(k==='clearSkills')s.skills=s.certs=s.languages=[]
   if(k==='saveJob')s.saved=moves(s.saved,v)
   if(k==='clearJobs')s.saved=[]
   if(k==='review'){s.pick=v;return show(14)}
   paint()
 })
 return {prepare,after,filter,header,count,matching,reset,dispose,switchTrack,languageRows:()=>c?.rows||[],get state(){return s},csv:()=>download('未経験参入_'+c.month+'.csv',new Blob([encodeCSV([['サンプルデータ',c.month,c.name],['求人ID','企業名','職種','新卒','中途','勤務地','研修','年収下限'],...c.rows.map(j=>[j.id,data.name('company',j.company),j.role,j.graduate?'可':'',c.mid.includes(j)?'対象':'',j.site,j.training,j.salary])])],{type:'text/csv;charset=utf-8'}))}
}
