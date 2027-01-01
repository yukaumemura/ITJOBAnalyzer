import {jobLicenseLink} from './license-picker.js'
import {pickerLink} from './language-ui.js'
import {prefOptions,areaText,salesText} from './business-model.js'
import {licenseTitles,licenseRows,licenseEditor,bindLicenses,readSheetLicenses,licenseNote} from './license-fields.js'
import {openPortrait} from './portraits.js'
import {gantt} from './operations-viz.js'
import {development} from './development.js'
import {assess,historyFor,standbyInfo} from './development-model.js'
import {courseList,editCourses,collectCourses,bindCourses} from './education.js'
import {geography,buildSearch,emptySearch,activeSearch,genders,personState,placementState} from './work-search.js'
import {searchPanel,searchCount,suggestions} from './work-search-ui.js'
import {commute} from './career.js'
import {locationSummary} from './locations.js'
import {briefFields,briefLabel,findBriefing,reminder} from './briefing.js'
import {scopeNote,ackBox,pathCheck,paths} from './planning.js'
import {openIntroduction,getWorkTarget,remember} from './portal-model.js'
import {icon as I} from './icons.js'
import {rolesMap,axes,available,assigned,heat,lift,day,diff,split,current,norm,licenseList,currentLicenses} from './work-model.js'
import {techKey} from './programming-languages.js'
import {snapshot,filterBase,months,emptyFilters,endOf,fmt,skills} from './model.js'
import {attributes,credential} from './status-model.js'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(key,title,id='',style='secondary',icon='')=>`<button type="button" data-w="${key}" data-id="${esc(id)}" class="${style}">${icon?I(icon,17):''}${esc(title)}</button>`
const options=(arr,val)=>arr.map(x=>{const [k,n]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${String(val)===String(k)?'selected':''}>${esc(n)}</option>`}).join('')
const pick=(name,label,arr,val)=>`<label class="w-pick"><span class="sr">${label}</span><select aria-label="${label}" name="${name}">${options(arr,val)}</select>${I('chevron-down',16)}</label>`
const badge=(s,c='')=>`<span class="w-badge ${c}">${esc(s)}</span>`
const stage=s=>badge(s,(['受注','条件一致','実施済','配属済','継続希望','更新','稼働中','充足','希望'].includes(s)?'green':['終了希望','緊急','更新なし','必須条件外','辞退','中止'].includes(s)?'red':['依頼中','要確認','不足','保留','再調整','資格不足','相談中','修了・実務確認'].includes(s)?'orange':''))
const row=(a,b='')=>`<div class="w-row"><div>${a}</div><div class="w-actions">${b}</div></div>`
const head=(t,h='',buttons='')=>row(`<h2>${esc(t)}</h2>${h?`<p>${esc(h)}</p>`:''}`,buttons)
const panel=(body,cls='')=>`<section class="card w-panel ${cls}">${body}</section>`
const none=(s='該当する記録がありません')=>`<div class="w-none">${esc(s)}</div>`
const info=(t)=>`<div class="w-info">${I('info',17)}<span>${esc(t)}</span></div>`
const details=items=>`<dl class="w-data">${items.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v==null||v===''?'未確認':v)}</dd></div>`).join('')}</dl>`
const table=(headers,rows)=>rows.length?`<div class="w-table"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((x,i)=>`<td data-label="${headers[i]}">${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:none()
const sub=(title,body)=>`<div class="w-sub"><h3>${esc(title)}</h3>${body}</div>`
const group=(title,body)=>`<fieldset><legend>${esc(title)}</legend><div class="w-grid">${body}</div></fieldset>`
function field(k,title,v='',type='text',must=false,limit=120){
  const a=`name="${k}" aria-label="${esc(title)}" ${must?'required':''}`
  return `<label class="w-field ${type==='area'?'w-full':''}"><span>${esc(title)}${must?'<b>必須</b>':''}</span>${Array.isArray(type)?`<span class="w-pick"><select ${a}>${options(type,v)}</select>${I('chevron-down',16)}</span>`:
  type==='area'?`<textarea ${a} maxlength="${limit}" rows="3">${esc(v)}</textarea>`:`<input ${a} type="${type}" ${type==='number'?'min="0" max="'+limit+'"':type==='date'?'min="2000-01-01" max="2099-12-31"':'maxlength="'+limit+'"'} value="${esc(v)}">`}${title==='技術名'?pickerLink('one'):['skills','tech','study'].includes(k)?pickerLink():jobLicenseLink(k)}<\/label>`
}
const rankFields=(k,v)=>axes.map((name,i)=>field(k+i,name,v?.[i]??'',[['','未評価'],1,2,3,4,5])).join('')
const ranks=(d,k)=>axes.map((_,i)=>d[k+i]?Number(d[k+i]):null)
const bars=(entries,max,suffix='')=>entries.map(([n,v])=>`<div class="w-bar"><span>${esc(n)}</span><i><b style="width:${Math.min(100,v*100/Math.max(1,max))}%"></b></i><strong>${esc(v)+suffix}</strong></div>`).join('')||none()
function radar(p,j){
  const point=(i,r)=>[200+Math.sin(i*Math.PI/5)*r,157-Math.cos(i*Math.PI/5)*r]
  const points=r=>axes.map((_,i)=>point(i,r).join(',')).join(' ')
  const series=[[p.self,'#2563eb','自己申告'],[p.verified,'#009888','確認済み'],[j?.target,'#df5546','案件要件']]
  return `<svg class="w-radar" viewBox="0 0 400 315" role="img" aria-label="能力比較。詳細は下の表に記載">
  ${[1,2,3,4,5].map(n=>`<polygon points="${points(n*23)}" fill="none" stroke="#dce5f1"/>`).join('')}
  ${axes.map((name,i)=>`<line x1="200" y1="157" x2="${point(i,115)[0]}" y2="${point(i,115)[1]}" stroke="#dce5f1"/><text x="${point(i,144)[0]}" y="${point(i,144)[1]+5}" text-anchor="middle" font-size="14" fill="#495e7b">${name}</text>`).join('')}
  ${series.map(([v,c])=>v?`${v.every(Boolean)?`<polygon fill="${c}" fill-opacity=".07" stroke="${c}" stroke-width="2" points="${v.map((n,i)=>point(i,n*23).join(',')).join(' ')}"/>`:''}${v.map((n,i)=>n?`<circle fill="${c}" cx="${point(i,n*23)[0]}" cy="${point(i,n*23)[1]}" r="3.6"/>`:'').join('')}`:'').join('')}</svg>
  <div class="w-legend">${series.map(([,c,t])=>`<span style="color:${c}">● ${t}</span>`).join('')}</div>
  <details><summary>評価の内訳・根拠</summary>${table(['項目','本人','確認','案件'],axes.map((s,i)=>[s,...series.map(([v])=>v?.[i]??'未評価')]))}<p>${esc(p.checked||'')} ${esc(p.proof||'確認記録なし')}</p></details>`
}
const directory=Object.entries(rolesMap)
const dayName=['指定なし','希望','必須']
const newSkill=(s={},i)=>`<div class="w-skill">
${field('sk'+i,'技術名',s.name)}${field('mon'+i,'経験月数',s.months??0,'number',false,900)}${field('lv'+i,'習熟度',s.level||1,[1,2,3,4,5])}${field('last'+i,'最終使用年',s.last,'number',false,2099)}${field('ev'+i,'実績・根拠',s.evidence)}${btn('delRow','削除','','textBtn')}</div>`
export function startWork(root,account,{data,modal,toast,notices,page}){
  let jump=getWorkTarget(),repName=jump?.name||''
  const company=account.profiles.company, engineer=account.profiles.engineer
  let role=account.active==='engineer'?'engineer':directory.find(([,v])=>v===company?.department)?.[0]||(['人事・採用','自社開発・受託開発'].includes(company?.department)?'hr':'sales')
  let w,tab=role==='engineer'?'people':'jobs',jobId='',pid='',aid='',who='',as='',clientScope='',searches={}, busy=false,serial=0,roleBusy=false
  if(!jump&&['training','standby'].includes(page)){
    if(role!=='hr'&&!(role==='engineer'&&page==='training'))role='sales'
    tab=page
  }
  const newStaff=jump?.newStaff
  if(jump){role=jump.role;who=jump.who;tab=jump.tab;clientScope=jump.scope||''}
  const staff=()=>['sales','hr'].includes(role),personal=()=>role==='engineer',sales=()=>role==='sales'
  const job=id=>w.jobs.find(j=>j.id===id),person=id=>w.people.find(p=>p.id===id),placement=id=>w.placements.find(a=>a.id===id)
  const title=id=>job(id)?.title||'案件未設定'
  const actor=()=>w.contact||repName||company?.displayName||account.member.displayName
  const name=id=>person(id)?.name||'配属 '+id.slice(0,6)
  const go=(t,id='')=>{tab=t;if(['detail','match'].includes(t)&&id)jobId=id;if(['follow','renew'].includes(t))aid=id;if(['people','analysis','training'].includes(t)&&id)pid=id
    if(t==='people'&&id)delete searches.people
    render()
    if(['training','standby'].includes(t))focusWork()
    else window.scrollTo(0,0)}
  const focusWork=(selector='.w-tabs')=>{
    const target=root.querySelector(selector)
    target?.scrollIntoView({block:'start'})
    root.querySelector('.w-tabs [aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function pickTraining(personId,selectedJob,target='training'){
    pid=personId
    if(target==='match')return go('match',selectedJob)
    const p=person(pid)
    const jobs=myJobs().filter(j=>j.end>=w.today)
    jobId=selectedJob||jobs.find(j=>assess(w,p,j).suggestions.length)?.id||jobs[0]?.id||myJobs()[0]?.id||''
    go('training',pid)
  }
  const dv=development({
    state:()=>({w,p:person(pid),j:job(jobId),jobs:myJobs(),personal:personal()}),
    form,choose:pickTraining,redraw:selector=>{render();root.querySelector(selector)?.scrollIntoView({block:'start'})}
  })
  const api=async(change)=>{
    const qs=new URLSearchParams({role,who,as,client:clientScope})
    const res=await fetch('/api/work?'+qs,{cache:'no-store',...change?{method:'POST',headers:{'Content-Type':'application/json','x-itja-request':'work'},body:JSON.stringify({...change,revision:w.revision})}:{}})
    if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('ログインし直してください。')
    const v=await res.json()
    if(!res.ok)throw Object.assign(new Error(v.message),{code:res.status})
    clientScope=v.scope||''
    if(role==='engineer')who=v.people[0]?.id||''
    return v
  }
  async function load(){
    const request=++serial
    roleBusy=true
    root.innerHTML='<p class="loading">案件を読み込んでいます…</p>'
    try{
      const result=await api()
      if(serial!==request||!root.isConnected)return
      w=result
      const registerNow=!!jump&&!!newStaff&&staff()
      if(jump){
        if(['detail','match'].includes(tab))jobId=jump.id
        if(['follow','renew'].includes(tab))aid=jump.id
        if(['people','analysis'].includes(tab))pid=jump.id
        jump=null
      }
      if(personal())remember(account,'engineer','e:'+w.people[0].id)
      else if(role==='hr')remember(account,'hr','hr')
      notices()
      if(personal()||!person(pid))pid=w.people[0]?.id||''
      if(!job(jobId)||(!jump&&tab==='jobs'&&repName&&!myJobs().some(x=>x.id===jobId))){if(tab==='detail')tab='jobs';jobId=myJobs()[0]?.id||''}
      if(tab==='training'){
        const idle=w.people.find(p=>standbyInfo(w,p)?.waiting)
        pickTraining(idle?.id||pid)
      }else{
        render()
        if(tab==='standby')focusWork()
        if(registerNow){
          if(tab==='people')personForm('',false)
          if(tab==='directory')action('contact','')
        }
      }
    }catch(e){root.innerHTML=panel(none(e.message)+btn('refresh','再読み込み'))}
    finally{roleBusy=false}
  }
  function form(title,body,action,id='',submit='保存する',convert=x=>x,after){
    const dlg=document.querySelector('#dialog')
    const modern=['training','removeTraining','standby'].includes(action)
    if(modern){
      modal(title,`<form class="modal-content"><div class="modal-body">${body}<div class="w-error" role="alert"></div></div><div class="modal-footer">
      ${btn('cancel','キャンセル','','btn btn-outline-secondary')}<button class="btn btn-${action==='removeTraining'?'outline-danger':'primary'}" type="submit">${esc(submit)}</button></div></form>`,true)
      dlg.classList.add('bs17','dv-dialog')
    }else modal(title,`<form class="wk w-form">${body}<div class="w-error" role="alert"></div><div class="w-formbar">${btn('cancel','キャンセル')}<button class="primary" type="submit">${esc(submit)}</button></div></form>`,true)
    const f=dlg.querySelector('form')
    dlg.addEventListener('close',()=>{if(!dlg.open&&dlg.contains(f))dlg.replaceChildren()},{once:true})
    dlg.scrollTop=0
    if(f.querySelector('[data-license-list]'))bindLicenses(f,w.today)
    f.onclick=e=>{
      const b=e.target.closest('[data-w]')
      if(!b||busy)return
      if(b.dataset.w==='cancel')dlg.close()
      if(b.dataset.w==='refresh'){dlg.close();load()}
      if(b.dataset.w==='addRow'){f.querySelector('.w-skill-list').insertAdjacentHTML('beforeend',newSkill({},crypto.randomUUID()))}
      if(b.dataset.w==='delRow')b.closest('.w-skill').remove()
    }
    f.onsubmit=async e=>{
      e.preventDefault()
      if(busy||!root.isConnected)return
      busy=true
      const save=f.querySelector('button[type=submit]')
      save.disabled=true
      const error=f.querySelector('.w-error')
      error.textContent=''
      try{
        const values=Object.fromEntries(new FormData(f))
        f.querySelectorAll('[type=number]').forEach(x=>values[x.name]=x.value===''?null:Number(x.value))
        const result=await api({action,id,data:convert(values,f)})
        if(!root.isConnected)return
        w=result
        if(personal())remember(account,'engineer','e:'+w.people[0].id)
        notices()
        if(dlg.contains(f))dlg.close()
        if(after)after();else render()
        toast('保存しました。')
      }catch(ex){error.innerHTML=esc(ex.message)+(ex.code===409?btn('refresh','最新の状態を開く','','textBtn'):'');error.scrollIntoView({block:'nearest'})}
      finally{busy=false;save.disabled=false}
    }
    return f
  }
  const metrics=items=>`<div class="w-metrics">${items.map(([label,num,unit,i,c,target])=>`<button class="card" data-w="tab" data-id="${target}"><span class="w-micon ${c}">${I(i,20)}</span><span>${label}<strong>${num}<small> ${unit}</small></strong></span></button>`).join('')}</div>`
  const myJobs=()=>!repName?w.jobs:w.jobs.filter(j=>j.owner===repName||(!j.owner&&repName==='営業A'))
  const myPlacements=()=>!repName?w.placements:w.placements.filter(a=>a.owner===repName||(!a.owner&&repName==='営業A'))
  const locate=geography(data.areas)
  const filters=()=>searches[tab]??=emptySearch()
  let searchIndex,filtered
  const searchItems=()=>filtered.results.map(r=>r.item)
  const pageBody=()=>({jobs:list,detail:detailView,people:peopleView,analysis:analysisView,match:matchView,training:dv.training,standby:dv.waiting,follow:followView,renew:renewView,directory:directoryView})[tab]()
  function searchView(){
    const enabled=tab==='jobs'||(tab==='people'||tab==='directory')&&staff()||['follow','renew'].includes(tab)&&!placement(aid)
    searchIndex=null
    if(!enabled)return ''
    searchIndex=buildSearch({jobs:myJobs(),people:w.people,placements:myPlacements(),contacts:w.contacts,
      register:staff()?w.register:{},today:w.today,locate})
    return searchPanel(tab,staff(),filters(),searchIndex.options(tab,filters().pref))
  }
  function updateResults(){
    const view=root.querySelector('#w-view')
    const timeline=root.querySelector('#vz-period')
    const schedule=()=>{
      if(!['jobs','follow','renew','detail','people'].includes(tab))return
      const list=myPlacements().filter(x=>{
        if(tab==='jobs'&&searchIndex)return filtered.results.some(y=>y.item.id===x.job)
        if(tab==='people')return x.person===pid
        if(tab==='detail')return x.job===jobId
        return searchIndex?filtered.results.some(y=>y.item.id===x.id):!aid||x.id===aid
      })
      let lead='30',currentPage=0
      const chart=()=>{timeline.innerHTML=gantt(list,myJobs(),w.today,lead,currentPage)}
      timeline.onchange=e=>{lead=e.target.value;chart()}
      timeline.onclick=e=>{if(e.target.dataset.vzPage!=null){currentPage=+e.target.dataset.vzPage;chart()}}
      chart()
    }
    if(!searchIndex){view.innerHTML=pageBody();schedule();return}
    const f=filters()
    filtered=searchIndex.search(tab,f)
    if(!filtered.err)schedule();else timeline.innerHTML=""
    root.querySelector('#ws-count').innerHTML=searchCount(tab,f,filtered)
    root.querySelector('#ws-error').textContent=filtered.err
    view.innerHTML=filtered.err?'':!filtered.results.length&&activeSearch(f)?
      panel(none('条件に一致する記録がありません。条件を減らすか、リセットしてください。')):pageBody()
  }
  function updateField(node){
    if(!searchIndex||busy||roleBusy)return
    const key=node.name,f=filters()
    if(!Object.hasOwn(f,key))return
    const value=['min','max'].includes(key)?node.value.normalize('NFKC').trim():node.value
    // Blurring a search input fires change before the clicked result receives its click.
    if(f[key]===value)return
    f[key]=value
    if(key==='pref'){
      const areas=searchIndex.options(tab,f.pref)
      root.querySelector('#ws-city').innerHTML=suggestions(areas.cities)
      if(f.city&&areas.prefs.includes(f.pref)&&!areas.cities.some(c=>norm(c).includes(norm(f.city)))){
        f.city='';node.form.elements.city.value=''
      }
    }
    updateResults()
  }
  function clearSearch(){
    if(!searchIndex)return
    searches[tab]=emptySearch()
    root.querySelector('#work-search').outerHTML=searchView()
    updateResults()
    root.querySelector('#work-search input').focus({preventScroll:true})
  }
  function render(){
    const active=myPlacements().filter(p=>current(p,w.today)),soon=myPlacements().filter(p=>!p.closed&&diff(p.end,w.today)<=30&&p.end>=w.today)
    const meetings=myPlacements().flatMap(p=>p.meetings).filter(m=>m.status==='予定'&&m.date>=w.today)
    const tabs=[['jobs','案件一覧','briefcase-business'],...staff()?[['match','スキル照合','git-compare-arrows']]:[],...w.people.length?[['people',personal()?'スキルシート':'人材・経歴','users'],['training','研修・受講履歴','book-open'],...staff()?[['standby','待機管理','clock-3']]:[],['analysis','資格・分析','chart-column']]:[],['follow','配属・面談','calendar-days'],['renew','契約更新','clock-alert'],...staff()?[['directory','担当者','notebook-tabs']]:[]]
    const actions=tab==='jobs'&&!personal()?btn('job',staff()?'案件を登録':'仕事を依頼','','primary','plus'):tab==='people'&&staff()?btn('person','人材を登録','','primary','plus'):tab==='directory'?btn('contact','担当者を登録','','primary','plus'):''
    root.innerHTML=`<div class="w-top">${row('<div><a href="#member" class="w-back">マイページ</a><h1>案件・派遣管理</h1></div>',(staff()?'<a class="secondary" href="?tab=orders">不足人材</a>':'')+(personal()?'':staff()?'<a class="secondary" href="#agencyInbox">派遣元の受信箱</a>':'<a class="secondary" href="#publish">派遣先の求人管理</a>')+btn('guide','使い方','','secondary','circle-question-mark')+actions)}</div>
    <div class="w-mode">${I('user-round',19)}<strong>担当を切り替え</strong>${pick('role','担当を切り替え',directory,role)}${w.clients?.length?pick('scope','表示する派遣先',w.clients,w.scope):''}${w.contact?badge(w.contact):''}${repName?badge(repName+'の担当分')+btn('allReps','全担当を表示','','textBtn'):''}<span>本人限定の試作 ｜ 架空のデータでお試しください。外部送信はありません。</span></div>
    ${metrics([[personal()?'案内された案件':'案件数',myJobs().length,'件','briefcase-business','blue','jobs'],['稼働中',active.length,'人','users','green','follow'],['面談予定',meetings.length,'件','calendar-days','violet','follow'],['30日以内に満了',soon.length,'件','clock-alert','orange','renew']])}
    <div class="w-tabs">${tabs.map(([k,t,i])=>`<button data-w="tab" data-id="${k}" ${(tab==='detail'?'jobs':tab)===k?'aria-current="page"':''}>${I(i,17)}${t}</button>`).join('')}</div>
    ${searchView()}<div id="vz-period"></div><div id="w-view" tabindex="-1"></div>`
    updateResults()
    document.querySelector('#live').textContent='案件・派遣管理　'+rolesMap[role]
  }

  const line=(j)=>`<strong>${esc(j.title)}</strong><small>${esc(j.client)} ・ ${esc(j.city)} ${esc(j.site)}</small>`
  const remaining=j=>available(j,w.placements,w.today)
  function jobTable(){
    return table(['案件・勤務地','進捗','募集枠','未充足','開始日','操作'],filtered.results.map(({item:j,links})=>{
      const names=staff()?[...new Set(links.map(l=>l.p?.name).filter(Boolean))]:[]
      const people=names.length?`<small>配属履歴　${esc(names.join('、'))}</small>`:''
      return [line(j)+people,stage(j.end<w.today?'満了':j.stage),j.count+'人',personal()||j.end<w.today?'—':stage(heat(j,w.placements,w.today))+' '+remaining(j)+'人',esc(j.start),btn('detail','詳細',j.id,'textBtn')]
    }))
  }
  function list(){
    const jobs=searchItems()
    const personalList=personal()?w.offers.filter(o=>o.status==='案内中'&&jobs.some(j=>j.id===o.job)):[]
    const todo=personal()?[]:jobs.filter(j=>j.end>=w.today&&((sales()&&j.stage==='依頼中')||((sales()||role==='client')&&j.stage==='提案中')||(sales()&&['受付済','再調整'].includes(j.stage))))
    return panel(head(personal()?'案件の案内':'案件の進捗',personal()?'本人に案内された案件と配属中の案件を確認できます。':'依頼から受注・配属までの進捗を案件ごとに確認できます。')+jobTable())+
      (personal()?'':`<div class="w-split">`)+panel(head('次の対応')+(personal()?personalList.map(o=>row(esc(title(o.job)),btn('respond','意向を回答',o.id))).join(''):todo.map(j=>row(esc(j.title),btn('detail',j.stage==='依頼中'?'依頼を確認':j.stage==='提案中'?'提案を確認':'体制を提案',j.id,'textBtn'))).join(''))+(todo.length+personalList.length?'':none('未対応の依頼はありません')))+
      (personal()?'':`${panel(head('人手不足の目安','募集枠から期間内の配属人数を引いて集計')+jobs.filter(j=>j.end>=w.today).map(j=>`<div class="w-bar"><span>${esc(j.site||j.city)}</span><i><b class="${heat(j,w.placements,w.today)==='緊急'?'hot':'warm'}" style="width:${remaining(j)*100/j.count}%"></b></i><strong>${remaining(j)} / ${j.count}人</strong></div>`).join('')+'<p>未充足が2人以上かつチーム予定人数の30%以上で緊急、15%以上で不足。納期の遅れは別に記録します。</p>')}</div>`)
  }
  const jobPicker=()=>pick('job','照合案件',myJobs().map(j=>[j.id,j.title]),jobId)
  const whoPicker=()=>pick('pid','エンジニア',w.people.map(p=>[p.id,p.name]),pid)
  function detailView(){
    const j=job(jobId)
    if(!j)return none()
    const proc=['依頼中','受付済','提案中','受注']
    const actionBtns=[
      (staff()||j.stage==='依頼中')&&!j.proposal&&!personal()?btn('job','案件を編集',j.id):'',
      sales()&&j.stage==='依頼中'?btn('receive','依頼を受け付ける',j.id,'primary'):'',
      sales()&&['受付済','再調整'].includes(j.stage)?btn('plan','体制を提案',j.id,'primary'):'',
      (sales()||role==='client')&&j.stage==='提案中'?btn('decline','再調整',j.id)+btn('order',sales()?'受注を記録':'発注を確定',j.id,'primary'):'',
      staff()?btn('candidateDate',j.candidateOn?'社内提案日 '+j.candidateOn:'社内提案日を記録',j.id):'',
      staff()?btn('match','スキル照合',j.id,'primary'):''
    ].join('')
    return btn('tab','案件一覧に戻る','jobs','textBtn')+panel(head(j.title,j.client+'　'+j.city+' '+j.site,actionBtns)+
      `<div class="w-track">${proc.map((s,i)=>`<div class="${i<=proc.indexOf(j.stage==='再調整'?'受付済':j.stage)?'on':''}">${s}</div>`).join('')}</div>`+
      row(stage(j.stage)+' '+badge('募集 '+j.count+'人')+' '+(personal()?'':stage(heat(j,w.placements,w.today))),esc(j.start)+' 〜 '+esc(j.end))+
      courseList(j.programs,{sample:j.programSample,label:'派遣先の教育・研修制度（求人添付）'})+locationSummary(j.location)+(j.location?btn('jobTravel','この拠点の通勤試算',j.id):'')+
      (j.proposal?info(`提案体制　${j.proposal.count}人 ／ ${j.proposal.start}から ／ ${j.proposal.plan}${j.reply?'　回答　'+j.reply:''}`):'')+
      (j.stage==='依頼中'?info('派遣元営業に切り替えて、この依頼を受け付けます。'):j.stage==='提案中'?info('派遣先担当者で発注するか、派遣元営業が客先からの回答を記録します。'):'')+
      sub('案件要件',details([['業務内容',j.task],['必須技術',j.skills],['必須ライセンス',j.certs||'指定なし'],['歓迎条件',j.nice],['必要経験（年）',j.years],['営業担当',salesText(j.owner,j.office)],['派遣先担当',j.contact],['業界・部署',[j.industry,j.dept].filter(Boolean).join(' ／ ')],['開発形態',j.mode],['開発環境',j.environment],['勤務帯',j.shift],['勤務場所',j.remote],['転居',j.transfer],['月間残業（時間）',j.ot],...(staff()||personal()?[['想定年収（万円）',j.salary]]:[])]))+
      sub('受入体制・職場環境',details([['在籍人数',j.team],['教育担当（人）',j.mentors],['未経験枠',j.beginners],['研修',j.training],['教育・引き継ぎ',j.support],['現場責任者',j.manager],['職場設備',j.amenities],['交通手段',j.transit],['構内移動（分）',j.walk],['進行状況',j.flag],['納期',j.deadline],['商流・関係会社',j.chain],['指揮命令者',j.command]])))+
      (staff()||personal()?offerList(j.id):'')+panel(head('配属履歴')+assignTable(w.placements.filter(a=>a.job===j.id),'follow'))
  }
  function offerList(jid){
    const offers=w.offers.filter(o=>o.job===jid)
    if(!offers.length)return ''
    return panel(head('本人への案内','派遣先には候補者や回答を表示しません。')+offers.map(o=>row(`<b>${esc(name(o.person))}</b> ${stage(o.status)}<p>${esc(o.date)}　${esc(o.by)}　${esc(o.response)}</p>`,
      ((personal()||sales())?btn('intro','求人紹介履歴・日程',o.id,'textBtn'):'')+(w.clearances?.[o.person]?.blocked?stage('外勤・配属確認が必要'):o.status==='案内中'&&(sales()||personal())?btn('respond',sales()?'本人意向を記録':'意向を回答',o.id):o.status==='希望'&&staff()?btn('assign','配属を確定',o.id,'primary'):''))).join(''))
  }
  function matchView(){
    const j=job(jobId)
    if(!j)return none('担当中の案件がありません。案件一覧から案件を登録できます。')
    const plan=j.end>=w.today&&j.stage==='受注'&&j.proposal.count>w.placements.filter(a=>a.job===j.id&&a.end>=w.today).length
    const candidates=w.people.map(p=>({p,v:assess(w,p,j)})).sort((a,b)=>a.v.rank-b.v.rank)
    return panel(head('スキル照合','派遣元の内部確認用。採用確率は算出しません。',jobPicker())+row(line(j),btn('detail','案件詳細',j.id))+
      info('実務レベル2以上の技術を照合。必須条件外は案内不可、要確認・不足がある場合は解消後に配属できます。'+(plan?'':'本人への案内には受注済みの空き枠が必要です。'))+
      table(['候補者','必須技術','片道','照合結果・理由','操作'],candidates.map(({p,v})=>{
        const offer=w.offers.find(o=>o.person===p.id&&o.job===j.id&&!['辞退'].includes(o.status))
        const a=assigned(w.placements,p.id,w.today)
        const rule=w.clearances?.[p.id]
        const why=[...(rule?[rule.status+' '+rule.condition]:[]),...v.hard,...v.unknown.map(x=>x+'未確認'),...v.study,...v.cert,...v.soft.map(x=>x.endsWith('未確認')?x+'（希望）':x+'（希望外）')]
        return [`<b>${esc(p.name)}</b><small>${esc(a?'配属あり 〜'+a.end:p.status)}</small>`,v.total?v.filled+' / '+v.total:'指定なし',btn('travel',p.travelTimes[j.id]!=null?p.travelTimes[j.id]+'分':'入力',p.id,'textBtn'),stage(v.label)+`<small>${esc(why.join('・'))}</small>${v.suggestions.length?'<small>研修候補　'+esc(v.suggestions[0].name)+(v.suggestions.length>1?' ほか'+(v.suggestions.length-1)+'件':'')+'</small>':v.completed.length?'<small>修了済み　'+esc(v.completed.map(m=>m.name).join('、'))+'（実務確認）</small>':''}`,
          `<div class="w-actions">${btn('personView','経歴',p.id,'textBtn')}${btn('briefing',briefLabel(findBriefing(w,p.id)),p.id,'textBtn')}${btn('dvMatch','研修・履歴',p.id,'textBtn')}${rule?.blocked?stage('外勤要確認'):offer?stage(offer.status):sales()&&plan&&!v.hard.length&&(!a||a.end<j.start)?btn('invite','本人へオファー',p.id,'primary'):''}</div>`]
      })))+offerList(j.id)+panel(head('要求スキルと本人の比較','5段階。未評価は点を表示しません。',whoPicker())+radar(person(pid),j))
  }
  function directoryView(){
    return panel(head('担当者名簿','担当者を登録し、各担当の操作を本人限定の環境で試せます。')+info('登録した名前は記録上の担当者です。外部アカウントへの権限付与や招待は行いません。')+
      table(['担当者','所属','担当区分','操作'],searchItems().map(c=>[esc(c.name),esc([c.company,c.dept,areaText(c)].filter(Boolean).join(' ／ ')),esc(rolesMap[c.role]),btn('contact','編集',c.id,'textBtn')+btn('contactPhoto','顔写真',c.id,'textBtn')+btn('useContact','この担当で試す',c.id)])))+
      panel(head('最近の操作','最新の150件を保存')+table(['記録日','担当','操作','対象'],w.events.map(e=>[esc(e.date),esc(e.name),esc(e.type),esc(e.title)])))
  }

  function peopleView(){
    const p=person(pid),a=assigned(w.placements,p.id,w.today)
    const status=p=>personState(p,w.placements,w.today)
    const statuses=['稼働中','待機中','開始前','研修中','就業相談中']
    let roster=''
    if(staff()){
      const items=searchItems()
      const lines=filtered.results.map(({item:x,links})=>{
        const record=w.register[x.id]||{}
        const sites=[...new Set(links.filter(y=>y.j).map(y=>y.j.client+' ／ '+y.j.city+' '+y.j.site))]
        return [`<strong>${esc(x.name)}</strong><small>${esc(x.role)}</small>`,
          esc(record.gender||'未登録')+' ／ '+(record.age==null?'未登録':record.age+'歳')+
            (record.sample?'<small>サンプル</small>':record.checked?'<small>'+esc(record.checked)+'時点</small>':''),
          sites.length?sites.map(s=>'<small>'+esc(s)+'</small>').join(''):'配属履歴なし',
          stage(status(x))+'<small>参画可能　'+esc(x.available||'要相談')+'</small>',
          btn('selectPerson',x.id===pid?'選択中':'表示',x.id,x.id===pid?'primary':'secondary')+btn('asPerson','本人画面',x.id,'textBtn')]
      })
      roster=panel(head('所属エンジニア','管理用の表示名で検索できます。性別・年齢はスキルシートの編集から任意で登録できます。',btn('import','自分の登録条件から作成'))+
        `<div class="w-actions">${statuses.map(s=>badge(s+' '+items.filter(p=>status(p)===s).length+'人')).join('')}</div>`+
        table(['名前・職種','性別・登録時年齢','派遣先・勤務地（履歴）','稼働状況','操作'],lines))
      if(!items.some(x=>x.id===pid))return roster+info('一覧の「表示」でスキルシートを開けます。')
    }
    return roster+
      (personal()&&!w.hasMine?panel(head('自分のスキルシート','現在はサンプルの本人画面です。登録済みの希望条件を引き継いで、別のシートを作れます。',btn('import','自分のシートを作成','','primary','plus'))):'')+
      panel(head(p.name,p.role,btn('person','スキルシートを編集',p.id,'primary')+btn('personPhoto','顔写真',p.id,'secondary','user-round')+btn('dvFor','研修・受講履歴 '+historyFor(w,p).length+'件',p.id)+btn('analysis','資格・分析',p.id))+
        (staff()?reminder(findBriefing(w,p.id),btn('briefing','初回説明を確認・更新',p.id,'textBtn')):'')+
        row(stage(status(p)),a?btn('follow',title(a.job),a.id,'textBtn'):'')+
        details([['希望地域',p.area],['通勤手段',p.transport],['片道上限（分）',p.max],['日勤のみ',p.day],['転居なし',p.stay],['月間残業上限',p.ot],['希望年収（万円）',p.salary],['希望業界',p.industry],['開発形態',p.mode],['勤務場所',p.remote],['希望職種・目標',p.desired],['学習中・研修希望',p.study],['言語・支援希望',p.language],['業務条件メモ',p.remarks]]))+
      panel(head('保有ライセンス',licenseNote,btn('editLicense','ライセンスを編集',p.id,'textBtn'))+table(licenseTitles,licenseRows(licenseList(p),w.today)))+
      `<div class="w-split">${panel(head('技術別の実務経験','月数と習熟度を個別に記録')+bars(p.skills.map(s=>[s.name,s.months]),Math.max(1,...p.skills.map(s=>s.months)),'か月')+table(['技術','習熟度','最終年','根拠'],p.skills.map(s=>[esc(s.name),s.level+'/5',s.last||'—',esc(s.evidence)])))}
      ${panel(head('能力比較',job(jobId)?.title||'自己評価・確認済み',staff()?btn('verify','確認を記録',pid):'')+radar(p,job(jobId)))}</div>`+
      panel(head('プロジェクト経歴','担当工程・実績を期間ごとに管理',btn('history','経歴を追加','','secondary','plus'))+
        (p.history.length?p.history.slice().sort((a,b)=>b.start.localeCompare(a.start)).map(h=>`<div class="w-timeline">${row(`<b>${esc(h.title)}</b><p>${esc(h.start+' 〜 '+h.end)}　${esc(h.role)}</p>`,btn('history','編集',h.id,'textBtn'))}${details([['業界',h.industry],['チーム規模',h.team],['工程',h.process],['技術',h.tech],['業務',h.tasks],['成果・改善',h.result]])}</div>`).join(''):none()))
  }
  function analysisView(){
    const p=person(pid),tech=p.skills.filter(s=>s.level>=2).map(s=>techKey(s.name))
    const base=filterBase(data,emptyFilters()).filter(j=>(!p.area||split(p.area).some(v=>norm(data.name('pref',j.pref)+data.name('city',j.city)).includes(norm(v))))&&j.skills.some(id=>tech.includes(techKey(data.name('skill',id)))))
    const rows=snapshot(base,endOf(months[0]),{}).map(j=>attributes(data,j)).filter(j=>
      (p.day!=='必須'||j.shift==='日勤')&&(p.stay!=='必須'||j.transfer==='なし')&&(p.years==null||p.years>=j.minYears)&&
      (p.pay!=='必須'||p.salary==null||p.salary<=j.salary)&&(p.overtime!=='必須'||p.ot==null||(j.overtime!=null&&p.ot>=j.overtime)))
    const {pass,extra}=lift(rows.map(j=>j.must.map(k=>credential[k])),currentLicenses(p,w.today))
    const counts=months.slice().reverse().map(m=>[m,snapshot(base,endOf(m),{}).length])
    const candidates=w.jobs.map(j=>({j,v:assess(w,p,j)})).sort((a,b)=>a.v.rank-b.v.rank)
    const good=candidates.filter(c=>!c.v.rank||c.v.rank===1).length
    return panel(head('条件とキャリアの分析',p.name,whoPicker())+
      info('管理中の案件を照合します。技術の不足や未確認項目は別に表示し、採用確率は算出しません。')+
      `<div class="w-fit"><span style="--ratio:${100*good/Math.max(1,candidates.length)}%"><b>${good} / ${candidates.length}</b></span><div><b>必須条件に一致する案件</b><p>資格不足のみ ${candidates.filter(c=>c.v.label==='資格不足').length}件　研修候補あり ${candidates.filter(c=>c.v.suggestions.length).length}件</p></div></div>`+
      table(['案件','照合結果','片道','年収目安','確認・学習項目'],candidates.map(({j,v})=>[btn('detail',j.title,j.id,'textBtn'),stage(v.label),p.travelTimes[j.id]!=null?p.travelTimes[j.id]+'分':'未確認',j.salary!=null?j.salary+'万円':'未確認',esc([...v.study,...v.cert,...v.unknown,...v.hard,...v.soft].join('、')||'—')])))+
      `<div class="w-split">${panel(head('ライセンスを追加した場合','2026年11月のサンプル求人 ／ '+(p.area||'全国'))+`<p>現在の資格条件を満たす求人　<b>${fmt(pass)}件</b></p>`+
      (extra.length?table(['追加するライセンス','追加後','増加'],extra.map(([k,n])=>[esc(k),fmt(pass+n)+'件',badge('＋'+fmt(n)+'件','green')])):none('資格を1つ追加して増える求人はありません'))+
      '<p>記載技術のいずれか・対象地域と、入力した経験年数、必須指定の日勤・転居・残業・年収で絞り、必須ライセンスを1つずつ追加。個別の通勤時間や配属可否は含みません。</p>')}
      ${panel(head('保有技術の求人需要','対象地域で主技術が一致する月末掲載数')+bars(counts,Math.max(...counts.map(v=>v[1])),'件')+
      '<p>習熟度2以上の技術名を照合。資格などの条件は適用前です。</p><a class="textBtn" href="#dashboard">地域別求人マップを開く</a>')}</div>`
  }
  const statusA=a=>placementState(a,w.today)
  function assignTable(rows,t){
    return table(['配属・担当','就業期間','状態','満了まで','操作'],rows.map(a=>[
      `${line(job(a.job))}<small>${esc(name(a.person))} ／ 営業　${esc(a.owner)}</small>`,
      esc(a.start)+' 〜 '+esc(a.end),stage(statusA(a)),diff(a.end,w.today)<0?'満了':badge(diff(a.end,w.today)+'日',diff(a.end,w.today)<=30?'orange':''),
      btn(t,t==='renew'?'更新管理':'面談記録',a.id,'textBtn')]))
  }
  const allMeetings=()=>searchItems().flatMap(a=>a.meetings.map(m=>({...m,a}))).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
  function selectAssignment(type){
    const a=placement(aid)
    const rows=a?[]:searchItems()
    return !a?panel(head(type==='follow'?'配属一覧':'契約満了日順',type==='follow'?'配属先を選んで面談やフォローを記録できます。':'終了予定・満了を含みます。')+assignTable(rows,type)):
      panel(head(title(a.job),job(a.job).client+' ／ '+name(a.person)+' ／ 営業　'+a.owner,
        btn(type,type==='follow'?'配属一覧':'契約一覧')+btn(type==='follow'?'renew':'follow',type==='follow'?'契約更新':'面談記録',a.id))+
        row(stage(statusA(a)),esc(a.start+' 〜 '+a.end)))
  }
  function followView(){
    const a=placement(aid)
    if(!a){
      const list=allMeetings().flatMap(m=>[...(m.status==='予定'?[{...m,due:m.date}]:[]),...(m.next&&m.status!=='中止'?[{...m,due:m.next,follow:true}]:[])]).sort((m,n)=>m.due.localeCompare(n.due))
      return selectAssignment('follow')+panel(head('面談・フォロー予定','日本時間。次回対応日や期限超過も表示します。')+
        table(['日付','対象','予定','操作'],list.map(m=>[badge(m.due,m.due<w.today?'red':''),esc(title(m.a.job)),esc(m.follow?'フォロー　'+(m.tasks||m.agenda):m.time+' '+m.kind+' ／ '+m.agenda),btn('follow','開く',m.a.id,'textBtn')])))
    }
    return selectAssignment('follow')+(staff()?reminder(findBriefing(w,a.person),btn('briefing','初回説明を確認・更新',a.person,'textBtn')):'')+panel(head('面談・フォロー記録','面談相手ごとに共有範囲を分けます。',btn('meeting','面談を追加','','primary','plus'))+
      (a.meetings.length?[...a.meetings].sort((m,n)=>(n.date+n.time).localeCompare(m.date+m.time)).map(m=>`<div class="w-timeline">
       ${row(`<b>${esc(m.date+'　'+m.time+'　'+m.kind)}</b> ${stage(m.status)}`,(staff()||role===m.by?btn('meeting','編集',m.id,'textBtn'):'')+btn('ics','カレンダー保存',m.id,'textBtn'))}
       ${details([['参加者',m.participants],['方法・場所',m.method],['議題',m.agenda],['記録',m.memo],['対応事項',m.tasks],['次回対応日',m.next],...(staff()?[['派遣元だけのメモ',m.privateNote]]:[])])}</div>`).join(''):none('面談はまだありません')))
  }
  function renewView(){
    const a=placement(aid)
    if(!a)return selectAssignment('renew')+info('派遣契約と雇用契約は個別に記録します。この画面で契約の締結や終了通知は行いません。')
    const items=[['engineer','本人'],['client','派遣先']].filter(([k])=>staff()||(personal()?k==='engineer':k==='client'))
    return selectAssignment('renew')+panel(head('派遣契約の更新意向','双方の意向・理由は派遣元で確認します。')+
      (staff()&&!a.closed?row('更新の回答期限　'+esc(a.replyBy||'未設定'),btn('deadline','回答期限を設定')):'')+
      items.map(([key,label])=>{
        const intent=a.intent[key]
        return sub(label,row((intent?stage(intent.decision)+`<p>${esc(intent.date+' ／ '+intent.reason)}</p>`:badge('未確認','orange')),
          !a.closed&&role!=='lead'?btn('intent',label+'の意向を記録',key):''))
      }).join('')+
      (staff()?`<div class="w-actions w-end">${a.closed?badge('終了決定済み'):btn('renewRecord','派遣契約の判断を記録','派遣契約','primary')}${role==='hr'?btn('renewRecord','雇用契約を別途記録','雇用契約'):''}</div>`:'')+
      info('更新なしでも当初の終了日まで配属は残ります。雇用契約は派遣元・人事が別途記録します。'))+
      panel(head('更新履歴')+(a.renewals.map(n=>`<div class="w-timeline">${row(esc(n.date+'　'+n.type),stage(n.decision))}${details([...(n.end?[['更新後の終了日',n.end]]:[]),...(staff()&&n.previousReplyBy?[['回答期限',n.previousReplyBy]]:[]),...(staff()?[['記録者',n.contact],['理由区分',n.category],['判断理由',n.reason],['次の対応',n.follow],...Object.entries(n.intent||{}).map(([k,v])=>[k==='engineer'?'本人':'派遣先',v.decision+' ／ '+v.reason])]:[])])}</div>`).join('')||none('更新の記録はありません')))
  }

  function jobForm(id){
    const j=job(id)||{start:day(w.today,7),end:day(w.today,97),count:1,mode:'客先常駐',client:staff()?'':as?w.scope:company?.organization||w.scope,owner:staff()?actor():'',contact:staff()?'':actor()}
    const f=(k,t,type,required=false)=>field(k,t,j[k],type,required,['certs','nice'].includes(k)?4096:type==='area'?600:type==='number'?9999:120)
    const editor=form(id?'案件の編集':staff()?'案件の登録':'派遣元へ仕事を依頼',
      info('試作内で担当間のやり取りを記録します。実在する個人名・機密情報は入力しないでください。')+
      group('依頼と勤務地',(staff()?f('agency','所属派遣元（空欄は自社）'):'')+f('title','案件名','text',true)+f('client','派遣先企業',!staff()&&(id||as)?[w.scope]:'text',true)+f('city','都道府県・市区町村','text',true)+f('site','工場・拠点')+
      f('industry','業界')+f('dept','部署・職種')+f('contact','派遣先窓口')+f('owner','派遣元営業担当')+f('task','具体的な仕事内容','area',true)+
      f('start','開始日','date',true)+f('end','終了日','date',true)+field('count','募集人数',j.count,'number',true,1000)+f('team','現チーム人数','number'))+
      group('必要な技術・ライセンス（複数は「、」区切り）',f('skills','必須技術')+f('certs','必須ライセンス')+f('nice','歓迎条件')+f('years','最低経験年数','number')+f('environment','開発環境・開発手法')+f('mode','開発形態',['客先常駐','自社サービス','受託開発']))+
      group('勤務条件・受入体制',f('shift','勤務帯',['未確認','日勤','夜勤あり','交替勤務'])+f('transfer','転居',['未確認','なし','あり'])+f('remote','勤務場所',['未確認','出社','一部在宅','完全在宅'])+
      f('ot','月間残業（時間）','number')+(staff()?f('salary','想定年収（万円）','number'):'')+f('chain','商流・関係会社')+f('command','指揮命令者')+f('manager','現場責任者')+f('mentors','教育担当人数','number')+
      f('beginners','未経験受入枠','number')+f('training','研修',['未確認','なし','OJT 1か月','導入研修 2週間','メンター同席 3か月'])+
      f('support','教育内容・初期業務・引き継ぎ','area')+f('amenities','設備・食堂・駐輪場など')+f('transit','交通手段・送迎')+f('walk','構内移動（分）','number')+f('flag','進行状況',['未確認','順調','遅延あり','立て直し中'])+f('deadline','納期','date'))+
      editCourses(j.programs)+group('求める能力（5段階・任意）',rankFields('ax',j.target)),'job',id,id?'変更を保存':staff()?'受付済みで登録':'依頼を登録',(d,f)=>({...d,programs:collectCourses(f),target:ranks(d,'ax')}),()=>go('detail',id||w.jobs[0].id))
    bindCourses(editor)
  }
  function personForm(id,importing){
    const prefs=engineer||{}
    const p=person(id)||(importing?{name:prefs.displayName||account.member.displayName,area:(prefs.pref?data.name('pref',prefs.pref):'')+(prefs.city?data.name('city',prefs.city):''),role:prefs.role,contract:prefs.contract,skills:prefs.skill?[{name:data.name('skill',prefs.skill),level:1}]:[]}:{} )
    const infoRow=w.register?.[p.id]||{}
    const optional=staff()?group('派遣元の名簿情報（任意）',
      field('gender','性別',infoRow.gender||'',[['','未登録'],...genders])+
      field('age','登録時の年齢（歳）',infoRow.age??'','number',false,120)+
      '<p class="w-full">派遣元の記録検索用です。派遣先や本人画面には表示されず、スキル照合・推薦には使用しません。未入力のままでも保存できます。</p>'):''
    const f=(k,t,type,required=false)=>field(k,t,p[k],type,required,type==='area'?600:type==='number'?9999:120)
    form(id?'スキルシートの編集':personal()?'自分のスキルシート':'人材の登録',
      info('管理用の表示名を使い、顧客名や住所、連絡先は記載しないでください。希望条件は「必須」「希望」「指定なし」に分けられます。')+
      group('基本・稼働状況',(staff()?f('agency','所属派遣元（空欄は自社）'):'')+f('name','表示名','text',true)+f('role','職種')+f('years','関連実務経験（年）','number')+f('status','未配属時の状況',['待機中','研修中','就業相談中'])+f('available','就業可能日','date')+f('contract','希望雇用形態')+f('language','業務言語・支援希望'))+optional+licenseEditor(p,w.today)+
      (staff()&&!id?`<details class="bf-signup" open><summary>中途入社・派遣経験者の初回説明（任意）</summary>${briefFields(null,field)}</details>`:'')+
      `<fieldset><legend>技術・実務経験</legend><p>1 学習中 ／ 2 指導下 ／ 3 自立 ／ 4 設計・改善 ／ 5 指導可能</p><div class="w-skill-list">${(p.skills?.length?p.skills:[{}]).map(newSkill).join('')}</div>${btn('addRow','技術を追加','','secondary','plus')}</fieldset>`+
      group('希望条件',f('area','希望地域（「、」区切り）')+f('areaRule','地域の優先度',dayName)+f('station','通勤起点（駅など）')+f('transport','交通手段')+f('max','片道上限（分）','number')+f('commute','通勤時間の優先度',dayName)+f('day','日勤のみ',dayName)+f('stay','転居なし',dayName)+
      f('salary','希望年収（万円）','number')+f('pay','年収の優先度',dayName)+f('ot','残業上限（月間時間）','number')+f('overtime','残業の優先度',dayName)+
      f('mode','開発形態',['','自社サービス','客先常駐','受託開発'])+f('modeRule','開発形態の優先度',dayName)+f('remote','勤務場所',['','出社','一部在宅','完全在宅'])+f('remoteRule','勤務場所の優先度',dayName)+f('preferredHours','始終業・休日')+f('trips','転勤・出張可否')+f('teamStyle','単独・チーム参画の希望')+f('remarks','業務条件メモ','area'))+
      group('キャリア・研修',f('desired','将来の職種・目標')+f('industry','希望業界')+f('study','学習中の技術・研修希望')+f('education','取得予定資格')+f('portfolio','成果物の説明'))+
      group('自己評価（1〜5・空欄は未評価）',rankFields('ax',p.self)),
      personal()&&!id?'mine':'person',id,'スキルシートを保存',(d,f)=>{
        const skills=[...f.querySelectorAll('.w-skill')].map(node=>{
          const key=node.querySelector('input').name.slice(2)
          return {name:d['sk'+key],months:d['mon'+key]||0,level:+d['lv'+key],last:d['last'+key],evidence:d['ev'+key]}
        }).filter(s=>s.name.trim())
        const licenses=readSheetLicenses(f,d)
        return {...d,skills,licenses,self:ranks(d,'ax')}
      },()=>{
        const key=id||w.people[0].id
        if(staff()&&searches.people){
          const check=buildSearch({jobs:myJobs(),people:w.people,placements:myPlacements(),contacts:w.contacts,register:w.register,today:w.today,locate})
          if(!check.search('people',searches.people).results.some(r=>r.item.id===key))delete searches.people
        }
        go('people',key)
      })
  }
  function meetingForm(id){
    const a=placement(aid),m=a.meetings.find(m=>m.id===id)||{date:w.today<a.start?a.start:w.today,time:'14:00',participants:actor()}
    const kinds=staff()?['本人面談','派遣先面談','三者面談','派遣元内部']:id?[m.kind]:[personal()?'本人面談':'派遣先面談','三者面談']
    form('面談・フォローの記録',(staff()?reminder(findBriefing(w,a.person)):'')+info('本人面談は本人と派遣元、派遣先面談は派遣先と派遣元、三者面談は三者の画面に表示します。')+
      group(title(a.job),field('kind','面談相手',m.kind,kinds)+field('status','状態',m.status,['予定','実施済','延期','中止'])+field('date','面談日',m.date,'date',true)+field('time','開始時刻（日本時間）',m.time,'time',true)+
      field('method','方法・場所',m.method)+field('participants','参加者（役割など）',m.participants)+field('agenda','議題',m.agenda,'area',true,350)+field('memo','面談内容・合意事項',m.memo,'area',false,700)+field('tasks','担当者・対応事項',m.tasks,'area',false,700)+field('next','次回対応日',m.next,'date')+
      (staff()?field('privateNote','非共有メモ（派遣元のみ）',m.privateNote,'area',false,700):'')),'meeting',aid,'面談を保存',d=>({...d,key:id}))
  }
  function action(k,id){
    const j=job(id),p=person(pid),a=placement(aid),o=w.offers.find(o=>o.id===id)
    if(k.startsWith('dv'))return dv.action(k,id)
    switch(k){
      case 'candidateDate':return form('候補者の社内提案日',group(j.title,field('candidateOn','最初に社内で候補者を提案した日',j.candidateOn||'','date'))+info('案件単位で日付のみ記録します。候補者の情報は派遣先に共有しません。空欄で保存すると未記録に戻ります。'),'candidateDate',id)
      case 'jobTravel':return commute(modal,j.location)
      case 'clearSearch':return clearSearch()
      case 'tab':return id==='training'?pickTraining(pid,['match','detail','training'].includes(tab)?jobId:''):go(id)
      case 'refresh':return load()
      case 'allReps':repName='';if(!jobId)jobId=w.jobs[0]?.id||'';return go('jobs')
      case 'detail':case 'follow':case 'renew':case 'match':case 'analysis':return go(k,id)
      case 'selectPerson':case 'personView':return go('people',id)
      case 'asPerson':return switchRole('engineer',id)
      case 'contactPhoto':{
        const c=staff()&&w.contacts.find(x=>x.id===id)
        if(c)return openPortrait({desk:'contact',key:c.id,name:c.name},{modal,toast})
        return
      }
      case 'personPhoto':
        if(p&&p.id===id&&(staff()||personal()))return openPortrait({desk:'engineer',key:'e:'+p.id,name:p.name},{modal,toast})
        return
      case 'useContact':return switchRole(w.contacts.find(c=>c.id===id).role,'',id)
      case 'job':return jobForm(id)
      case 'editLicense':{
        personForm(id,false)
        document.querySelector('#dialog [data-license-list]')?.closest('fieldset')?.scrollIntoView({block:'center'})
        return
      }
      case 'person':case 'import':return personForm(id,k==='import')
      case 'meeting':return meetingForm(id)
      case 'guide':return modal('案件・派遣管理の使い方',`<div class="wk w-how">
      ${info('本人限定の試作です。上部の「担当を切り替え」で各担当の業務を体験できます。担当者名簿はログイン権限を発行しません。')}
      <h3>研修・受講履歴</h3><p>スキル照合の「研修・履歴」から不足技術、派遣元と求人に添付された研修、修了後に検討できる案件を確認できます。実務経験と研修修了は別々に記録します。</p>
      <h3>待機管理</h3><p>派遣元の営業と人事で待機開始日・日額・次回配属の第一候補や次回対応日を管理できます。</p>
      <h3>案件・人材の検索</h3><p>キーワードは空白で区切り、企業名・拠点名・技術・資格などを組み合わせられます。名前は表示名で検索できます。派遣先の地域は希望勤務地ではなく、案件と配属記録から照合します。</p>
      <p>派遣元の性別・年齢条件は登録済みの人材や配属履歴の確認用です。年齢は登録した時点の値です。下限・上限に同じ年齢を入れるとその年齢だけを検索できます。条件を指定すると、年齢未登録の人は除外されます。スキル照合の対象や順番には影響しません。</p>
      <h3>まずはサンプルで試す</h3><p>「派遣元営業」で「スキル照合」を開き、「生産管理システムの運用保守」でテスト会員 D に案内してみましょう。本人の意向を記録すると、配属へ進めます。</p>
      <h3>派遣先からの依頼</h3><p>派遣先担当者または現場責任者で「仕事を依頼」。派遣元営業は案件の「詳細」から受け付けます。営業が受けた相談を直接登録することもできます。派遣先画面では上部で対象企業を選択します。名簿から担当を選ぶと所属企業だけを表示します。</p>
      <h3>体制提案・受注</h3><p>営業が人数・開始日・支援体制を提案。派遣先担当者が発注するか、営業が受注の事実を記録します。派遣先に候補者を選ばせる機能はありません。</p>
      <h3>本人への案内・配属</h3><p>「スキル照合」で通勤時間を入力し、営業が「本人へオファー」。本人の画面で希望を回答するか、営業が確認結果を記録します。条件の不足や未確認を解消してから配属します。</p>
      <h3>配属後</h3><p>「配属・面談」で面談記録を選び、予定、実施内容、次回の対応を保存。「契約更新」で双方の意向を記録後、派遣元が判断と理由を保存します。</p>
      <h3>データの扱い</h3><p>初期の企業・案件・人物は架空です。追加データもこのアカウント専用で、外部への送信、契約締結、通知は行いません。求人市場の統計とは分けて管理します。</p></div>`,true)
      case 'contact':{
        const c=w.contacts.find(x=>x.id===id)||(newStaff?{name:'',company:newStaff.company,role:'sales'}:{name:actor(),company:company?.organization,role})
        const contactForm=form('担当者の登録',info('試作用の社内名簿です。担当者本人のログインや招待は発生しません。')+group('担当者情報',field('name','担当者の表示名',c.name,'text',true,50)+field('company','所属企業',c.company,'text',true)+field('dept','部署・拠点',c.dept)+field('role','担当区分',c.role,directory.slice(0,4)))+
          group('営業の所属・担当地区',field('pref','担当都道府県',c.pref,prefOptions)+field('branch','支店・営業所',c.branch,'text',false,60)+field('district','担当地区',c.district,'text',false,100)),'contact',id)
        const office=contactForm.elements.branch.closest('fieldset')
        const sync=()=>{office.hidden=office.disabled=contactForm.elements.role.value!=='sales'}
        contactForm.elements.role.onchange=sync
        sync()
        return
      }
      case 'verify':return form('確認済みの能力を記録',group('評価は1〜5、未確認は空欄',rankFields('lv',p.verified)+field('proof','確認根拠',p.proof,'area',true,300)),'verify',pid,'確認結果を保存',d=>({...d,verified:ranks(d,'lv')}))
      case 'history':{
        const h=p.history.find(h=>h.id===id)||{}
        return form('プロジェクト経歴',group(p.name,field('title','プロジェクト名',h.title,'text',true)+field('industry','業界',h.industry)+field('start','開始日',h.start,'date',true)+field('end','終了日',h.end,'date',true)+field('role','役割',h.role)+field('team','チーム規模',h.team)+field('process','担当工程',h.process)+field('tech','使用技術',h.tech)+field('tasks','担当業務・顧客対応・指導',h.tasks,'area',false,600)+field('result','成果物・改善実績',h.result,'area',false,600)),'history',pid,'経歴を保存',d=>({...d,key:id}))
      }
      case 'receive':return form('依頼受付',group(j.title,field('owner','営業担当',actor(),'text',true)),'receive',id,'受け付ける')
      case 'plan':return form('派遣先に体制を提案',info('氏名・履歴書や候補者リストは含めません。試作内で派遣先画面に反映します。')+group(j.title,field('count','対応人数',j.count,'number',true,j.count)+field('start','開始日',j.start,'date',true)+field('plan','支援体制','',['初月の教育と定期フォローを実施','週次の進捗確認','常駐チームで支援','教育計画を別途相談'])),'plan',id,'提案を登録')
      case 'order':case 'decline':return form(k==='order'?'受発注を記録':'再調整を依頼',group(j.title,field('reply','回答・条件確認メモ',k==='order'?'提案内容で合意':'','area',true,300)),k,id,k==='order'?'合意を記録':'再調整に戻す')
      case 'travel':return form('片道の通勤時間',group(name(id)+' ／ '+title(jobId),field('minutes','片道（構内移動を含む分数）',person(id).travelTimes[jobId],'number',true,1000)),'travel',id,'保存する',d=>({...d,job:jobId}))
      case 'briefing':if(staff())return form('初回説明・引き継ぎ',briefFields(findBriefing(w,id),field),'briefing',id,'記録を保存')
        return
      case 'intro':return openIntroduction(personal()?'engineer':'sales',personal()?'e:'+o.person:w.offerReps[o.job],id)
      case 'invite':{
        const rule=w.clearances?.[id]
        return form('本人へオファー',reminder(findBriefing(w,id))+info(scopeNote)+details([['本人',name(id)],['案件',title(jobId)],['勤務先',job(jobId).client],['外勤条件',rule?.condition||'個別条件なし']])+ackBox(rule)+
          group('オファー内容',field('path','募集区分',paths[0],paths)+pathCheck+field('note','本人へのメッセージ','','area',false,500)),'invite',jobId,'オファーを送る',d=>({...d,person:id}))
      }
      case 'respond':return form('本人の意向',group(title(o.job),field('status','参画意向','',[['','選択してください'],'希望','辞退'],true)+field('response','本人の回答・相談事項','','area',false,300)),'respond',id,'意向を記録')
      case 'assign':{
        const x=job(o.job)
        return form('配属の確定',reminder(findBriefing(w,o.person))+(w.clearances[o.person]?info(w.clearances[o.person].condition)+ackBox(w.clearances[o.person]):'')+group(name(o.person)+' ／ '+x.title,field('start','配属開始日',x.proposal.start<w.today?w.today:x.proposal.start,'date',true)+field('end','終了予定日',x.end,'date',true)+field('replyBy','更新の回答期限（任意）','','date')+field('owner','担当営業',x.owner||actor(),'text',true)),'assign',id,'配属を確定',d=>d,()=>go('follow',w.placements[0].id))
      }
      case 'deadline':return form('更新の回答期限',group(title(a.job),field('replyBy','回答期限（任意）',a.replyBy||'','date'))+info('空欄で保存すると、予定表には満了日から計算した目安が表示されます。'),'deadline',aid)
      case 'intent':{
        const n=a.intent[id]
        return form((id==='client'?'派遣先':'本人')+'の意向',group(title(a.job),field('decision','更新意向',n?.decision||'',[['','選択してください'],'継続希望','終了希望','相談中'],true)+field('reason','理由・希望条件',n?.reason,'area',true,500)),'intent',aid,'意向を保存',d=>({...d,side:id}))
      }
      case 'renewRecord':{
        const isJob=id==='派遣契約'
        form(id+'の判断を記録',info(isJob?'更新には双方の継続希望が必要です。更新なしを決定するとこの配属は終了予定になり、履歴は残ります。':'雇用契約の記録は派遣契約に影響しません。')+
          group(title(a.job),field('decision','判断','保留',['保留','更新','更新なし'])+field('category','理由区分','',[['','選択してください'],'業務継続','業務完了','予算・体制変更','本人希望','就業条件の調整','確認待ち','その他'],true)+
          field('end','更新後の終了日',day(a.end,90),'date')+field('reason','具体的な判断理由','','area',true,600)+field('follow','次の配属・フォロー対応','','area',false,350)),'renew',aid,'判断と理由を保存',d=>({...d,type:id}))
        const formNode=document.querySelector('.w-form'),select=formNode.elements.decision
        select.onchange=()=>{formNode.elements.end.closest('label').hidden=select.value!=='更新';formNode.elements.end.required=select.value==='更新'}
        select.onchange()
        return
      }
      case 'ics':{
        const m=a.meetings.find(m=>m.id===id)
        const when=new Date(m.date+'T'+m.time+':00+09:00')
        const utc=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
        const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//IT Job Analyze//JP','BEGIN:VEVENT','UID:'+m.id+'@itjob.example','DTSTAMP:'+utc(new Date()),'DTSTART:'+utc(when),'DTEND:'+utc(new Date(+when+1800000)),'SUMMARY:'+m.kind,'END:VEVENT','END:VCALENDAR',''].join('\r\n')
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));link.download='meeting-'+m.date+'.ics';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
        return
      }
    }
  }
  function switchRole(r,person='',contact=''){
    const selected=job(jobId)
    clientScope=(!contact&&['client','lead'].includes(r)&&selected&&(!selected.internalOnly||selected.proposal))?selected.client:''
    if(r==='sales')remember(account,'sales','')
    repName=''
    role=r;who=person;as=contact;tab=personal()?'people':'jobs'
    jobId=pid=aid='';searches={};dv.reset()
    window.scrollTo(0,0);load()
  }
  root.onclick=e=>{
    const el=e.target.closest('[data-w]')
    if(!el||busy||roleBusy)return
    action(el.dataset.w,el.dataset.id)
  }
  root.onsubmit=e=>{
    if(e.target.id!=='work-search')return
    e.preventDefault()
    if(!searchIndex||roleBusy||busy)return
    updateResults()
    if(!filtered.err){
      const result=root.querySelector('#w-view')
      result.focus({preventScroll:true})
      root.querySelector('#ws-count').scrollIntoView({block:'nearest'})
      if(result.getBoundingClientRect().top>window.innerHeight-160)result.scrollIntoView({block:'center'})
    }
  }
  root.oninput=e=>{
    if(e.target.form?.id==='work-search'&&!e.isComposing&&e.target.tagName!=='SELECT')updateField(e.target)
  }
  root.oncompositionend=e=>{if(e.target.form?.id==='work-search')updateField(e.target)}
  root.onchange=e=>{
    if(e.target.dataset.vzSelect)return
    const {name,value}=e.target
    if(e.target.form?.id==='work-search'){updateField(e.target);return}
    if(name==='dvSort'||name==='dvFilter')return dv.change(name,value)
    if(name==='role')return switchRole(value)
    if(name==='scope'){clientScope=value;tab='jobs';aid=jobId='';searches={};load();return}
    if(name==='job')jobId=value
    if(name==='pid')pid=value
    render()
  }
  load()
}
