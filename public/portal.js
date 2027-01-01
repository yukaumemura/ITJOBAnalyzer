import {registerFilters,registerRows} from './vehicle-register.js'
import {withWeekdays} from './weekday-view.js'
import {dateLabel as fullDay} from './calendar-model.js'
import {profileSections,sheetActions} from './engineer-model.js'
import {mountExpenseRanking} from './expense-ranking.js'
import {openExpenses} from './expenses.js'
import {openClaim} from './expense-entry.js'
import {engineerPage,bindEngineer,captureDraft} from './engineer.js'
import {pickerLink} from './language-ui.js'
import {boardFocus} from './urgent.js'
import {readSheetLicenses} from './license-fields.js'
import {staffPanel} from './staff.js'
import {businessPanel,selectedCompany} from './business.js'
import {officeText,salesText} from './business-model.js'
import {attachPortraits} from './portraits.js'
import {affiliation,memberLayout,bindMemberRail} from './member-rail.js'
import {memberActions,officePicker} from './member-nav.js'
import {typeForDesk,typeName,groupForDesk} from './member-types.js'
import {briefFields,briefPage,findBriefing} from './briefing.js'
import {staffDesks} from './briefing-model.js'
import {planning} from './planning.js'
import {calendarPages} from './calendar-model.js'
import {stageChart,staffed,bindMatch,completion,mountPromo} from './operations-viz.js'
import {collectCourses} from './education.js'
import {companyView} from './company.js'
import {icon as I} from './icons.js'
import {startService} from './service.js'
import {getIntroduction,desks,routeNames,monthShift,total,unit,bell,categoryIcon,preference,remember,openWork,registerStaff} from './portal-model.js'
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=x=>x.toLocaleString('ja-JP',{maximumFractionDigits:2})
const btn=(key,title,id='',cls='pt-text',icon='')=>`<button type="button" class="${cls}" data-pt="${key}" data-id="${esc(id)}">${icon?I(icon,17):''}${esc(title)}</button>`
const opt=(values,chosen)=>values.map(v=>{const [key,name]=Array.isArray(v)?v:[v,v];return `<option value="${esc(key)}" ${chosen===key?'selected':''}>${esc(name)}</option>`}).join('')
const pick=(key,label,values,selected)=>`<label class="pt-pick"><select name="${key}" aria-label="${label}">${opt(values,selected)}</select>${I('chevron-down',16)}</label>`
const tag=(v,cls='')=>`<span class="pt-tag ${cls}">${esc(v)}</span>`
const row=(a,b='')=>`<div class="pt-row"><div>${a}</div><div class="pt-actions">${b}</div></div>`
const panel=(title,body,buttons='',cls='')=>`<section class="card pt-panel ${cls}">${row('<h2>'+title+'</h2>',buttons)}${body}</section>`
const empty=t=>`<div class="pt-empty">${esc(t)}</div>`
const table=(labels,rows)=>rows.length?`<div class="pt-table"><table><thead><tr>${labels.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map((c,i)=>`<td data-label="${labels[i]}">${c}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`:empty('該当する記録はありません。')
const monthName=m=>m.slice(0,4)+'年'+Number(m.slice(5))+'月'
const dateText=d=>fullDay(d.slice(0,10)).slice(5)
const badge=n=>n?`<span class="pt-count">${n}</span>`:''
const field=(k,t,v='',type='text',attrs='',limit=100)=>`<label class="pt-field"><span>${t}</span>${Array.isArray(type)?pick(k,t,type,v):type==='area'?`<textarea name="${k}" aria-label="${t}" maxlength="${limit}" ${attrs}>${esc(v)}</textarea>`:`<input type="${type}" aria-label="${t}" name="${k}" value="${esc(v)}" maxlength="${limit}" ${attrs}>`}${k==='skills'?pickerLink():''}</label>`
const historyLabels=['実績日','項目','実績・内容','数量','記録元','操作']
export function startPortal(root,account,{page,modal,fresh,toast,refreshBell,notices,companies,careerPage}){
  let view=preference(account,page==='promo'?'agency':routeNames.includes(page)?page:'')
  if(page==='licenses'&&!['engineer','freelance'].includes(view.desk))view=preference(account,account?.profiles?.engineer?.pageType==='freelance'?'freelance':'engineer')
  if(page==='voice'&&view.desk==='client')view=preference(account,'sales')
  const jump=getIntroduction()
  if(page==='offers'&&jump)view=jump
  if(page==='offers'&&!['engineer','sales'].includes(view.desk))view=preference(account,'sales')
  if(page==='review'&&!['engineer','sales','hr','boss'].includes(view.desk))view=preference(account,'hr')
  const desk=view.desk,config=desks[desk],metrics=config.metrics
  const type=typeForDesk(desk),provider=type==='provider'
  const client=desk==='client',free=desk==='freelance',team=desk==='agency',hr=desk==='hr',eng=desk==='engineer',sales=desk==='sales'
  const profileTabs=profileSections(desk)
  const hasBasic=profileTabs.some(([id])=>id==='basic')
  let registerEvent=page==='calendarNew'
  const scheduleTab=()=>Object.hasOwn(calendarPages,tab)
  let actor=view.actor,w,busy=false,tab=registerEvent?'calendar':['promo','voice','inbox',...Object.keys(calendarPages),'offers','review','briefing','licenses'].includes(page)?page:'home',month='',kind=metrics[0],filter='',period='month',thread='',mode='',query='',limit=30
  if(eng&&page==='engineer'){
    const section=history.state?.engineerSection??new URLSearchParams(location.search).get('section')
    if(['commute','interviewExpense','expenseHistory','monthlyCommute','commuteHistory','education','skills','wishes'].includes(section))tab=section
  }
  if(client&&tab!=='inbox'&&!scheduleTab())tab='home'
  if(tab==='briefing'&&!staffDesks.includes(desk))tab='home'
  let briefPerson=''
  let samples=true,original,portraitOwner,rail,portrait,transportSearch
  const drafts=new Map()
  function openMessage(id){
    const show=()=>{thread=id;tab='inbox';focusTop()}
    if(w.messages.some(m=>m.thread===id&&m.to===self()&&!m.read))return save({action:'read',id},show)
    show()
    render()
  }
  const staff=staffPanel({state:()=>w,btn,esc,field,table,panel,pick,modal,toast,editForm,render,root})
  const business=businessPanel({root,desk,companies,state:()=>w,modal,toast,account,editForm,field})
  const company=companyView({state:()=>w,account,esc,btn,field,pick,tag,row,panel,editForm,save,render,nav,modal,root})
  const applyScope=()=>{
    w=samples?original:{...original,entries:original.entries.filter(e=>e.source!=='サンプル'),goals:original.goals.filter(g=>!g.sample)}
  }
  const self=()=>w.me.key
  const name=key=>key==='system'?'システム通知':key===self()?w.me.name:w.contacts.find(x=>x.key===key)?.name||w.team?.find(x=>x.key===key)?.name||'担当者'
  const monthNow=()=>w.today.slice(0,7)
  const selectedRows=()=>w.entries.filter(x=>period==='all'||x.date.startsWith(month))
  const work=(tab,id)=>openWork(eng?'engineer':hr?'hr':'sales',tab,id,eng?w.person.id:'',sales?w.me.name:'')
  const workBtn=(title,tab,id='')=>btn('work',title,tab+'|'+id)
  const plans=planning({state:()=>w,desk,modal,btn,esc,field,tag,row,panel,empty,editForm,save,nav,render:(next,options)=>next&&next!==tab?nav(next):options?.keepMenu&&scheduleTab()?renderSchedule(true):render(),workBtn,initial:jump?.id})
  async function request(change){
    const q=new URLSearchParams({desk,actor})
    const r=await fetch('/api/work?'+q,{cache:'no-store',...change?{method:'POST',headers:{'x-itja-request':'work','Content-Type':'application/json',...change.vehiclePhotos?{'x-vehicle-photos':'1'}:{}},body:JSON.stringify({...change,revision:w.revision})}:{}})
    if(!r.headers.get('content-type')?.includes('application/json'))throw Error('ログインし直してください。')
    const data=await r.json()
    if(!r.ok)throw Object.assign(Error(data.message),{code:r.status})
    return data
  }
  function update(data){
    original=data
    applyScope()
    actor=self()
    month||=monthNow()
    remember(account,desk,actor)
    refreshBell(w.unread)
  }
  async function load(){
    busy=true
    root.innerHTML='<p class="loading">マイページを読み込んでいます…</p>'
    try{
      const data=await request()
      if(!root.isConnected)return
      update(data)
      render()
      if(registerEvent){registerEvent=false;newEvent()}
    }catch(e){
      if(e.code===403&&actor){actor='';return load()}
      root.innerHTML=empty(e.message)+btn('reload','再読み込み')
    }finally{busy=false}
  }
  function newEvent(){
    history.replaceState(null,'',location.pathname+'#calendar')
    plans.schedule.editor()
  }
  const focusTop=()=>window.scrollTo(0,0)
  function nav(next){
    if(Object.hasOwn(calendarPages,next)){location.hash=next;return}
    if(['promo','voice','inbox',...Object.keys(calendarPages),'offers','review','briefing','licenses'].includes(location.hash.slice(1))){
      history.replaceState(null,'',location.pathname+'#'+desk)
      if(scheduleTab()){
        document.querySelectorAll('#calendar-toggle,#calendar-links').forEach(el=>el.remove())
        refreshBell(w.unread)
      }
    }
    if(eng&&location.hash==='#engineer')history.replaceState(['commute','interviewExpense','expenseHistory','monthlyCommute','commuteHistory','education','skills','wishes'].includes(next)?{engineerSection:next}:null,'',location.href)
    tab=next;thread='';filter='';query='';limit=30;mode='';period='month';render();focusTop()
    return transportSearch
  }
  function renderSchedule(keepMenu=false){
    root.querySelector('[data-vr-rail]')?.remove()
    root.style.setProperty('--tone','#087b76')
    const menu=root.querySelector('[data-calendar-menu]')
    const content=root.querySelector('#pt-view')
    const entering=menu.dataset.view!==tab
    const open=menu.querySelector('details')?.open
    const branches=root.querySelector('[data-client-panel]')
    if(branches)branches.hidden=true
    content.innerHTML=plans.calendarPage(tab)
    if(entering||!keepMenu){
      menu.innerHTML=plans.schedule.menu()
      menu.dataset.view=tab
      if(open!==undefined)menu.querySelector('details').open=open
    }
    rail.calendar(calendarPages[tab],tab!=='calendar',entering)
    plans.schedule.mount(root,rail)
    document.title=calendarPages[tab]+' | ITジョブアナライズ'
    document.querySelector('#live').textContent=calendarPages[tab]
  }
  function render(){
    if(profileTabs.length)captureDraft(root,drafts)
    if(location.hash==='#inbox'&&tab!=='inbox')history.replaceState(null,'',location.pathname+'#'+desk)
    const chooser=w.roster.length>1?pick('actor',eng?'本人の切り替え':'営業担当の切り替え',w.roster.map(x=>[x.key,!eng&&w.roster.some(y=>y!==x&&y.name===x.name)?salesText(x.name,x.office):x.name]),self()):''
    const inCalendar=scheduleTab()
    // Keep the same member rail, its controls and scroll position while this actor is active.
    if(inCalendar&&portraitOwner===w.me&&root.querySelector('.es-sidebar'))return renderSchedule()
    const section=(k,t,i,count=0)=>`<button data-pt="tab" data-id="${k}" ${tab===k?'aria-current="page"':''}${k==='interviewExpense'||k==='monthlyCommute'?` aria-label="${esc(t)}"`:''}>${i}<span class="es-label">${k==='interviewExpense'||k==='monthlyCommute'?t.replace('（','<wbr>（'):t}</span>${badge(count)}</button>`
    root.style.setProperty('--tone',config.accent)
    const saved=fresh?`<div class="mb-saved">会員登録が完了しました。プロフィールは「${hasBasic?'本人基本情報':'プロフィール登録'}」から設定できます。</div>`:''
    const tabs=[
      section('home',client?'支店・工場情報':'概要',I(client?'building-2':'layout-dashboard',17)),
      profileTabs.map(([id,label,icon])=>{
        const pending=['vehicleRegister','vehicleInbox'].includes(id)?
          (w.vehicleRegister||w.vehicleInbox||[]).flatMap(registerRows).filter(r=>r.application&&r[client?'client':'provider']==='申請中').length:0
        const filters=tab!==id?'':desk==='boss'&&id==='vehicleRegister'?registerFilters(w.vehicleRegister):
          client&&id==='vehicleInbox'&&w.organization?.name?registerFilters(w.vehicleInbox,true):''
        const search=id==='commute'?`<button type="button" data-pt="searchStops" aria-haspopup="dialog" aria-controls="dialog">${I('search',17)}<span class="es-label">最寄り交通機関を検索</span></button>`:''
        const claims=eng&&id==='commute'?section('interviewExpense','派遣面接の交通費（1回分）',I('map',17))+
          section('expenseHistory','面接交通費申請履歴',I('file-text',17))+
          section('monthlyCommute','案件決定後の通勤費（1か月分）',I('map',17))+
          section('commuteHistory','通勤費申請履歴',I('file-text',17)):''
        return section(id,label,I(icon,17),id==='licenses'?staff.alertCount():id==='vehicles'?w.vehicleOps?.alerts?.length||0:pending)+filters+search+claims
      }).join(''),
      account?.siteAdmin&&(hr||desk==='boss')&&btn('expenseAdmin','面接交通費・通勤費の審査','','','file-text'),
      eng&&'<div class="es-heading">業務・連絡</div>',
      w.careerStats&&section('companySkills','自社ステータス',I('chart-column',17)),
      (eng||free)&&`<button type="button" data-pt="matchTalent">${I('users',17)}<span class="es-label">人材マッチング</span></button>`,
      w.careerStats&&section('recommendations','レコメンド',I('layers',17)),
      eng&&section('metrics','実績集計',I('chart-bar',17)),
      !client&&w.directory&&section('staff','所属社員一覧',I('users',17)),
      !client&&!eng&&w.licenses&&section('licenses','ライセンス',I('badge-check',17),staff.alertCount()),
      !client&&section('history','成績・実績履歴',I('chart-column',17)),
      section('inbox','お知らせ',bell(),w.unread),
      !client&&section('promo',free?'企業の採用情報を見る':'会社紹介・採用プロモ',I('building-2',17)),
      !client&&section('voice','相談・改善投稿',I('file-text',17),w.voices.filter(v=>!v.mine&&v.status==='受付').length),
      plans.tabs(section),
      w.briefings&&section('briefing','初回説明',I('messages-square',17))
    ].filter(Boolean).join('')
    const branchesHtml=client?`<div data-client-panel ${tab==='home'?'':'hidden'}><div id="pt-branches" class="wk sv"><p class="loading">拠点を読み込んでいます…</p></div></div>`:''
    const monthly=tab==='commuteHistory'
    const historyTitle=monthly?'通勤費申請履歴':tab==='expenseHistory'?'面接交通費申請履歴':''
    const engineerContent=eng&&historyTitle?`<section class="eg eg-card ex-app ex-history" data-section="${tab}" aria-label="${historyTitle}"></section>`:
      profileTabs.length&&!inCalendar?engineerPage(tab,w,plans,drafts.get(tab)):''
    const insights=w.careerStats&&['companySkills','recommendations'].includes(tab)?
      (provider&&tab==='companySkills'?'<section class="er-panel" data-er-self aria-label="派遣先別の交通費申請"></section>':'')+
      careerPage(w.careerStats,tab==='recommendations'?'recommend':'self'):''
    const contentHtml=`<div id="pt-view">${insights?insights:inCalendar||client&&tab==='home'?'':engineerContent?engineerContent:tab==='staff'&&w.directory?staff.directory():tab==='licenses'&&w.licenses?staff.licenses():tab==='briefing'?briefPage(w,briefPerson,{btn,panel,pick}):['offers','review'].includes(tab)?plans.view(tab):tab==='promo'?business.promo()+company.promo():tab==='voice'?company.voice():tab==='inbox'?inbox():summary()}</div>`
    // Preserve the photo editor only for rerenders of this exact actor snapshot.
    const person=portraitOwner===w.me&&root.querySelector('.es-person')
    const scrollTop=root.querySelector('.es-sidebar')?.scrollTop||0
    const oldForm=root.querySelector('#pt-view>[data-section]')
    const oldTable=oldForm?.dataset.section===tab&&oldForm.querySelector('.vr-scroll,.ve-scroll')
    const offset=oldTable&&[oldTable.scrollLeft,oldTable.scrollTop]
    const filterControls='[data-vr-rail] :is(input,select)'
    const filters=oldTable?Array.from(root.querySelectorAll(filterControls),el=>el.value):[]
    root.innerHTML=memberLayout({
      brand:affiliation(w),
      desk,name:eng?w.engineer.basic.display||w.me.name:w.me.name,memberNumber:w.planning.memberNumber,
      chooser:w.roster.length>1?chooser:'',office:officePicker(desk,pick),tabs,
      actions:memberActions(desk,{btn,attendance:staff.attendanceButton(),active:account.active}),
      companyMenu:provider||client?business.menu():'',
      content:saved+contentHtml+branchesHtml
    })
    if(person)root.querySelector('.es-person').replaceWith(person)
    rail=bindMemberRail(root,scrollTop)
    if(provider&&tab==='companySkills')mountExpenseRanking(root.querySelector('[data-er-self]'),desk)
    business.mount()
    if(tab==='staff')staff.mount()
    if(!person){
      portrait=attachPortraits(root.querySelector('[data-portraits]'),w.me,{modal,toast,avatar:root.querySelector('.es-avatar'),profile:hasBasic?()=>root.querySelector('[data-eg-photo]'):null})
    }
    transportSearch=null
    if(eng&&historyTitle){
      const editorKey=monthly?'monthlyClaim':'claim'
      openExpenses({me:w.me,monthly,mount:root.querySelector('.ex-history'),canReview:account?.siteAdmin,
        replaceWarning:saved=>{
          const prior=drafts.get(editorKey)
          const copied=!monthly&&drafts.get('interviewExpense')?.stopCopies?.length
          return (prior?.changed||!!copied)&&(!saved||saved.applicationId!==prior?.record?.applicationId||saved.updatedAt!==prior?.record?.updatedAt)
        },
        onEdit:saved=>openClaim({saved,drafts,profile:w.engineer,nav,monthly}),
        onCancel:id=>{if(drafts.get(editorKey)?.record?.applicationId===id)drafts.delete(editorKey)}})
    }else if(engineerContent){
      const actions=bindEngineer({root,w,account,tab,plans,staff,field,nav,save,modal,editForm,toast,openMessage,compose,portrait,drafts})
      transportSearch=actions?.searchTransport?actions:null
      if(oldTable){
        const target=root.querySelector('#pt-view .vr-scroll,#pt-view .ve-scroll')
        root.querySelectorAll(filterControls).forEach((el,i)=>{el.value=filters[i]||''})
        root.querySelector('[data-vr-permit]')?.onchange?.()
        if(target){target.scrollLeft=offset[0];target.scrollTop=offset[1]}
      }
    }
    portraitOwner=w.me
    const content=root.querySelector('#pt-view')
    if(tab==='home'&&!client&&!eng||eng&&tab==='metrics'){
      const box=document.createElement('div')
      content.append(box)
      if(team||sales){
        const stages=(w.stages||[]).filter(s=>samples||!s.demo)
        const draw=(val,step)=>{box.innerHTML=stageChart(stages,val,step)}
        box.onchange=e=>{
          draw(box.querySelector('[data-vz-select="month"]').value,box.querySelector('[data-vz-select="step"]')?.value)
          box.querySelector('[data-vz-select="'+e.target.dataset.vzSelect+'"]')?.focus({preventScroll:true})
        }
        draw(stages.some(x=>x.month===month)?month:'')
      }
      if(hr||desk==='boss')box.innerHTML=staffed((w.staffing||[]).filter(s=>samples||!s.demo))
      if(eng||free)bindMatch(box,w.personalOffers,w.free)
    }
    if(tab==='inbox')content.insertAdjacentHTML('beforeend',completion(account,w))
    if(tab==='promo')mountPromo(content)
    const branches=root.querySelector('#pt-branches')
    if(branches)startService(branches,account,{page:'branches',modal,toast,notices,branchMenu:root.querySelector('[data-branch-menu]'),onUpdate:data=>{w.revision=data.revision}})
    if(inCalendar){renderSchedule();fresh=false;return}
    document.title=groupForDesk(desk).name+'（'+typeName(desk)+'） ｜ '+(insights?(tab==='recommendations'?'レコメンド':'自社ステータス'):historyTitle||(tab==='interviewExpense'?'派遣面接の交通費（1回分）':tab==='monthlyCommute'?'案件決定後の通勤費（1か月分）':tab==='inbox'?'お知らせ':tab==='briefing'?'初回説明・引き継ぎ':'マイページ'))+' | ITジョブアナライズ'
    document.querySelector('#live').textContent=typeName(desk)+'　未読'+w.unread+'件'
    const stream=root.querySelector('.pt-stream')
    if(stream)stream.scrollTop=stream.scrollHeight
    fresh=false
  }
  function summary(){
    const dateBar=`<div class="pt-period">${btn('prev','前月','','pt-cycle','chevron-left')}<label class="pt-month"><span>${monthName(month)}${I('calendar-days',15)}</span><input type="month" aria-label="集計月" min="2000-01" max="${monthNow()}" name="month" value="${month}"></label><button class="pt-cycle" data-pt="next" ${month>=monthNow()?'disabled':''} aria-label="翌月">${I('chevron-right',16)}</button></div>`
    const toolbar=row('<div class="pt-actions">'+dateBar+pick('samples','実績の集計対象',[['all','サンプル含む'],['saved','登録実績のみ']],samples?'all':'saved')+'</div>',btn('goal','目標設定','','secondary','circle-dot')+btn('add','実績を記録','','primary','plus'))
    const cards=metrics.slice(0,4).map(k=>{
      const n=total(w.entries,month,k),prev=total(w.entries,monthShift(month,-1),k),delta=n-prev
      const have=w.entries.some(x=>x.date.startsWith(month)&&x.kind===k)
      const last=w.entries.some(x=>x.date.startsWith(monthShift(month,-1))&&x.kind===k)
      const goal=w.goals.find(x=>x.month===month&&k===x.kind)
      if(free){
        const money=v=>num(v)+unit(k)
        return `<tr class="${k===kind?'is-selected':''}"><th scope="row"><button type="button" data-pt="metric" data-id="${k}" aria-pressed="${k===kind}">${I(categoryIcon(k),16)}${k}</button></th>
          <td><strong>${have?money(n):'—'}</strong></td><td>${last?money(prev):'—'}</td>
          <td class="${have&&last&&delta?(delta>0?'gain':'loss'):''}">${have&&last?(delta>0?'＋':'')+money(delta):'—'}</td>
          <td>${goal?money(goal.value):'未設定'}</td><td>${goal?.value&&have?num(Math.round(n/goal.value*1000)/10)+'%':'—'}</td></tr>`
      }
      return `<button data-pt="metric" data-id="${k}" class="card pt-stat" aria-pressed="${k===kind}">
      <span>${I(categoryIcon(k),18)}${k}</span><strong>${num(n)}<small>${unit(k)}</small></strong>
      <small>${have&&last?'前月比 '+(delta>0?'＋':'')+num(delta)+unit(k):have?'前月の記録なし':'記録なし'}${goal?'<span class="pt-quota">目標 '+num(goal.value)+unit(k)+'</span>':''}</small></button>`
    }).join('')
    const chartPanel=panel('月別の成績',chart(),pick('metric','成績の項目',metrics,kind))
    const due=w.tasks.filter(x=>x.tab==='renew')
    const alerts=tab==='home'&&due.length?`<details class="pt-due"><summary>契約更新アラート　${due.length}件 ・ ${esc(due[0].title.replace('契約満了まで','最短'))}</summary>${due.map(t=>row(esc(t.date+'　'+t.note+'　'+t.title),workBtn('更新を確認',t.tab,t.id))).join('')}</details>`:''
    const result=free?`<section class="card pt-ledger"><div tabindex="0" role="region" aria-label="フリーランスの月間実績">
      <table><caption class="sr">${monthName(month)} フリーランスの月間実績</caption>
      <thead><tr>${['項目','当月実績','前月実績','前月比（差額・差分）','月間目標','達成率'].map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead>
      <tbody>${cards}</tbody></table></div><p>項目名を選ぶと下のグラフが切り替わります。「—」は記録なし、または比較できない項目です。</p></section>`:`<div class="pt-stats">${cards}</div>`
    return alerts+`<div class="pt-toolbar">${toolbar}</div>`+result+
      (tab==='home'?`<div class="pt-pair">${chartPanel}${panel('お知らせ '+badge(w.unread),threadList(true),btn('tab','すべて見る','inbox'))}</div>${specific()}`:
      `<div class="pt-pair">${chartPanel}${goals()}</div>`)+historyTable()
  }
  function chart(){
    const months=Array.from({length:6},(_,i)=>monthShift(month,i-5))
    const values=months.map(m=>total(w.entries,m,kind))
    const n=values[5],goal=w.goals.find(x=>x.month===month&&x.kind===kind)
    const max=Math.max(...values,goal?.value||0,1)
    const bars=values.map((v,i)=>`<button data-pt="month" data-id="${months[i]}" aria-label="${monthName(months[i])} ${num(v)}${unit(kind)}"><b>${v?num(v):'—'}</b><i style="height:${v/max*102}px"></i><span>${+months[i].slice(5)}月</span></button>`).join('')
    return `<div class="pt-chart">${bars}</div><div class="pt-goal">${row(`<strong>${+month.slice(5)}月の${kind}　${num(n)}${unit(kind)}</strong>`,goal?`目標 ${num(goal.value)}${unit(kind)}　<strong>${Math.round(n*100/goal.value)}%</strong>`:btn('goal','目標を設定'))}
      ${goal?`<div class="pt-meter"><i style="width:${Math.min(100,n*100/goal.value)}%"></i></div>`:''}</div>`
  }
  function goals(){
    return panel('目標と実績',`<div class="pt-goals">${metrics.map(k=>{
      const g=w.goals.find(x=>x.month===month&&x.kind===k),value=total(w.entries,month,k)
      return row(`<b>${k}</b>`,num(value)+' / '+(g?num(g.value)+unit(k):'未設定')+btn('goal','設定',k))
    }).join('')}</div>`,tag(monthName(month)))
  }
  function specific(){
    if(desk==='boss')return panel('派遣元の管理',row('<b>窓口で受けた相談</b>　'+w.voices.filter(x=>!x.mine&&x.status!=='解決').length+'件が未解決',btn('tab','相談を確認','voice'))+row('<b>自社の採用プロモ</b>　'+(w.promo?'掲載中':'未掲載'),btn('tab','紹介ページを開く','promo'))+row('受注枠と所属者の経験を照合','<a class="pt-text" href="?tab=orders">不足人材を見る</a>'))
    if(free){
      const f=w.free
      return `<div class="pt-pair">${panel('業務委託の希望条件',`<div class="pt-profile"><h3>${esc(f.role)}</h3><p>${esc(f.skills)}</p><div>${[f.mode,'週'+f.days+'日','希望月額 '+num(f.fee)+'円',f.start+'から'].map(t=>tag(t)).join('')}</div><p>${esc(f.note)}</p></div>`,btn('profile','編集'))}
      ${panel('受注・納品・入金',`<div class="pt-tasks">${['受注','納品','入金'].map(k=>row(`<strong>${k}</strong>　${num(total(w.entries,month,k))}${unit(k)}`,btn('add','記録',k))).join('')}</div>`,btn('compose','営業を選んで相談'))}</div>`
    }
    let main
    if(team){
      main=panel('営業担当別の実績',table(['担当','体制提案','受注','現在稼働','連絡'],w.team.map(r=>{
        const entries=w.entries.filter(x=>x.actor===r.key)
        return [esc(r.name)+'<p>'+esc(officeText(r.office))+'</p>',total(entries,month,'体制提案')+'件',total(entries,month,'受注')+'件',r.active+'人',btn('compose','連絡',r.key)]
      }))+`<p>${monthName(month)}の個人実績を集計。チームで直接記録した分は担当別集計から除きます。</p>`,workBtn('担当者名簿','directory'))
    }else if(eng){
      const p=w.person
      const assignment=a=>{
        const reps=w.contacts.filter(x=>x.name===a.owner&&x.desk==='sales')
        const contact=reps.length===1?reps[0]:null
        return row(`<b>${esc(a.title)}</b><p>担当　${esc(salesText(a.owner,contact?.office))} ／ ${a.end}まで</p>`,
          btn('compose',contact?'営業に相談':'営業を選んで相談',contact?.key||''))
      }
      main=panel('就業先とスキル',`<div class="pt-profile"><h3>${esc(p.role||'職種未設定')}</h3><div>${p.skills.map(s=>tag(s)).join('')}</div>${w.assignments.length?w.assignments.map(assignment).join(''):row('現在の配属はありません',btn('compose','営業を選んで相談'))}</div>`,workBtn('案内された案件','jobs'))
    }else{
      main=panel(hr?'所属エンジニアの状況':'担当案件と稼働状況',`<div class="pt-tasks">
      ${hr?row('所属エンジニア　<b>'+w.people+' 人</b>',workBtn('人材・経歴','people')):row('受注前の案件　<b>'+w.open+' 件</b>',workBtn('案件一覧','jobs'))}
      ${row('稼働中　<b>'+w.active+' 人</b>',workBtn('配属・面談','follow'))}
      ${row('45日以内に満了　<b>'+w.tasks.filter(x=>x.tab==='renew').length+' 件</b>',workBtn('契約更新','renew'))}</div><p>現在の状況を表示しています。</p>`,hr?btn('compose','営業に連絡','s:0'):workBtn('スキル照合','match'))
    }
    const tasks=panel('対応予定',w.tasks.length?`<div class="pt-tasks">${w.tasks.map(x=>row(`<b>${esc(x.title)}</b><p>${esc(x.note)}</p>`,btn('work',dateText(x.date),x.tab+'|'+x.id))).join('')}</div>`:empty('予定はありません。'),workBtn('面談一覧','follow'))
    return `<div class="pt-pair">${main}${tasks}</div>`
  }
  function historyTable(){
    const all=selectedRows().filter(x=>!filter||x.kind===filter)
    const rows=all.slice(0,tab==='home'?5:limit).map(x=>[esc(x.date),tag(x.kind),`<b>${esc(x.title)}</b><p>${team?esc(name(x.actor))+'　':''}${esc(x.note)}</p>`,num(x.value)+unit(x.kind),esc(x.source),x.source==='手入力'&&x.actor===self()?btn('edit','編集',x.id):'—'])
    const controls=tab==='home'?btn('tab','履歴を開く','history'):pick('period','表示期間',[['month','選択月'],['all','全期間']],period)+pick('filter','実績の絞り込み',[['','全項目'],...metrics],filter)
    return panel('実績履歴',table(historyLabels,rows)+(tab==='history'&&limit<all.length?btn('more','さらに表示'):'')+`<p>${free?'入金は受け取った金額を記録します。':'案件管理と連携した実績は、元の案件・面談で管理します。'}　${samples?'サンプルと登録分を合算しています。':'手入力と案件連携の記録を集計しています。'}重複入力にご注意ください。</p>`,controls)
  }

  function threads(){
    const map=new Map()
    for(const m of w.messages){
      if(!map.has(m.thread))map.set(m.thread,{...m,count:0,sent:false,received:false,search:''})
      const item=map.get(m.thread)
      const rep=business.representative(m)
      if(rep)item.search+=' '+salesText(rep.name,rep.office)
      item.search+=' '+m.title+' '+m.body+' '+name(m.from)+' '+name(m.to)
      if(m.to===self()){item.received=true;if(!m.read)item.count++}
      else item.sent=true
    }
    return [...map.values()].sort((a,b)=>Number(!!b.bulletin)-Number(!!a.bulletin)||b.at.localeCompare(a.at))
  }
  function threadList(short=false){
    const list=threads().filter(m=>short?m.received:(!mode||mode==='unread'&&m.count||mode==='system'&&m.from==='system'||mode==='sent'&&m.sent||mode==='direct'&&m.from!=='system')&&m.search.toLowerCase().includes(query.toLowerCase()))
    if(!list.length)return empty('該当するお知らせはありません。')+(short?btn('compose','新規メッセージ'):'')
    return `<div class="pt-threads">${list.slice(0,short?3:list.length).map(m=>{
      const sender=m.from===self()?'宛先　'+name(m.to):name(m.from)
      const auto=m.from==='system',rep=business.representative(m)
      const extra=rep&&(auto?salesText(rep.name,rep.office):sales?'':officeText(rep.office))
      return `<button class="pt-thread ${m.count?'unread':''} ${m.thread===thread?'picked':''}" data-pt="open" data-id="${m.thread}"><span class="pt-symbol">${auto?bell(18):I('user-round',18)}</span><span><small>${esc(sender)}${m.sample?' ・例':''}${badge(m.count)}</small>${extra?`<span class="biz-from">${esc(extra)}</span>`:''}<strong>${esc(m.title)}</strong></span><time datetime="${esc(m.at.replace(' ','T'))}" title="${esc(withWeekdays(m.at))}">${dateText(m.at)}${m.at.slice(0,10)===w.today?'<span class="pt-thread-hour">'+esc(m.at.slice(11))+'</span>':''}</time></button>`
    }).join('')}</div>`
  }
  function conversation(){
    const list=w.messages.filter(x=>x.thread===thread).reverse()
    if(!list.length)return empty('お知らせを選ぶと、本文や営業とのやり取りが表示されます。')
    const m=list[0],vehicleTab=['vehicles','vehicleRegister','vehicleInbox'].includes(m.link?.tab)&&profileTabs.some(([key])=>key===m.link.tab)
    const auto=m.from==='system',other=m.from===self()?m.to:m.from
    return `<div class="pt-convo">${row(`<h2>${esc(m.title)}</h2><p>${esc(name(other))}</p>`,btn('back','一覧に戻る'))}
      ${business.badge(business.representative(m))}
      <div class="pt-stream">${list.map(x=>`<div class="pt-message ${x.from===self()?'mine':''}"><small>${esc(x.from===self()?'自分':name(x.from))}　${esc(withWeekdays(x.at))}${x.from===self()?x.read?'　既読':'　未読':''}</small><div>${esc(x.body)}</div></div>`).join('')}</div>
      ${vehicleTab?btn('tab','乗り物情報を開く',m.link.tab,'secondary','car'):''}
      ${m.leaveId?btn('show-request','カレンダーで申請を確認',m.leaveId,'secondary','calendar-days'):''}
      ${auto?m.bulletin?btn('publication','求人詳細を開く',m.bulletin,'primary'):m.offerId?btn('pl-open','求人詳細・日程を確認',m.offerId,'primary'):m.reviewId?btn('pl-member','外勤・配属確認を開く',m.reviewId):m.voice?btn('co-link','投稿と対応履歴を見る',m.voice):m.link&&!vehicleTab?workBtn('関連する記録を開く',m.link.tab,m.link.id):'':`<form id="pt-reply">${field('body','返信','','area','required placeholder="返信内容を入力" ',1500)}<div class="pt-error" role="alert"></div><button type="submit" class="primary">返信を送る</button></form>`}</div>`
  }
  function inbox(){
    return `<div class="pt-inbox ${thread?'reading':''}">${panel('お知らせ '+badge(w.unread),`<div class="pt-search"><input type="search" name="query" aria-label="お知らせを検索" value="${esc(query)}" placeholder="件名・相手・支店・地区を検索">${pick('mode','絞り込み',[['','すべて'],['unread','未読'],['direct','メッセージ'],['system','案件通知'],['sent','送信済み']],mode)}</div>
      ${row(`<p>本人限定の試作内でやり取りできます。</p>`,w.unread?btn('readAll','すべて既読'):'')}<div id="pt-list">${threadList()}</div>`,btn('compose','新規メッセージ','','primary','plus'),'pt-inbox-list')}
      <section class="card pt-panel pt-chat">${conversation()}</section></div>`
  }
  async function save(change,after,form){
    if(busy)return
    busy=true
    const submits=form?.querySelectorAll('button[type=submit]')||[]
    for(const submit of submits)submit.disabled=true
    try{
      let data
      try{data=await request(change)}
      catch(error){
        // Allow concurrent decisions only for this same pending application.
        if(error.code!==409||!['vehicleDecide','parkingDecide'].includes(change.action))throw error
        const fresh=await request()
        const records=fresh.vehicleRegister||fresh.vehicleInbox||[]
        const side=desk==='boss'?'provider':'client'
        if(!records.flatMap(registerRows).some(r=>r.application===change.data.application&&r[side]==='申請中'))throw error
        update(fresh)
        data=await request(change)
      }
      if(!root.isConnected)return
      update(data)
      after?.()
      if(form?.closest('dialog'))form.closest('dialog').close()
      render()
      if(change.action==='veRemind')toast('担当社員のお知らせに届けました。')
      else if(change.action==='veReport')toast('サイト内で報告を提出しました。')
      else if(change.action==='veIssue')toast('入構証を発行し、本人の乗り物情報に反映しました。')
      else if(change.action==='vehicleApply')toast('選択した車両の通勤許可を申請しました。')
      else if(change.action==='parkingApply')toast('選択した車両の駐輪・駐車許可を申請しました。')
      else if(change.action==='parkingDecide')toast(client?'駐輪・駐車の判定を本人の乗り物情報に反映しました。':'駐輪・駐車の判定を本人の乗り物情報と一元管理票に反映しました。')
      else if(change.action==='vehicleDecide')toast(client?'判定を本人の乗り物情報に反映しました。':'判定を本人の乗り物情報と一元管理票に反映しました。')
      else if(change.action==='travelSubmit')toast(w.planning.leave.ownOnly?'出張を記録しました。':'サイト内で出張許可を申請しました。')
      else if(change.action==='leaveSubmit')toast(w.planning.leave.ownOnly?'勤怠を記録しました。':'サイト内で勤怠を申請しました。')
      else if(change.action==='leaveWithdraw')toast(w.planning.leave.ownOnly?'記録を削除しました。':'申請を取り下げました。')
      else if(change.action==='leaveReview')toast('申請結果を本人のお知らせに届けました。')
      else if(change.action==='dayOffDelete')toast('指定休を削除しました。')
      else if(change.action==='dayOffSave')toast('指定休を保存しました。')
      else if(change.action==='calendarDelete')toast('予定を削除しました。')
      else if(change.action==='calendarPriority')toast('優先順位を変更しました。')
      else if(change.action==='calendarSave')toast(change.id?'予定を更新しました。':'予定を登録しました。')
      else if(change.action==='engineerCommute'&&change.id){
        const key=Object.keys(sheetActions).find(k=>sheetActions[k]===change.id)
        toast('選択した'+change.data[key].length+'行を更新しました。')
      }
      else if(change.action.startsWith('engineer')||['training','removeTraining','license','removeLicense'].includes(change.action))toast(change.action.endsWith('Remove')||change.action.startsWith('remove')?'削除しました。':'変更を保存しました。')
      else if(change.action==='send')toast('試作内で送信しました。')
      else if(change.action!=='read')toast('保存しました。')
    }catch(e){
      const error=form?.querySelector('.pt-error')
      if(error){error.textContent=e.message;error.scrollIntoView({block:'nearest'})}
      else toast(e.message)
      if(e.code===409){
        if(!form)await load()
        else if(change.action==='send'){
          try{update(await request());error.textContent='新しい情報を受信しました。送信内容をご確認のうえ、もう一度送信してください。'}catch{}
        }
      }
    }finally{busy=false;for(const submit of submits)submit.disabled=false}
  }
  function editForm(title,content,action,id,submit,after){
    modal(title,`<form class="pt pt-form">${content}<div role="alert" class="pt-error"></div><div class="pt-actions"><button class="secondary" type="button" data-act="close">キャンセル</button><button type="submit" class="primary">${submit}</button></div></form>`,action==='promo'||action==='license'||action==='calendarSave')
    const dlg=document.querySelector('#dialog'),form=dlg.querySelector('form')
    dlg.scrollTop=0
    form.onsubmit=e=>{
      e.preventDefault()
      const data=action==='companyInfo'?selectedCompany(form):Object.fromEntries(new FormData(form))
      if(action==='license'&&form.querySelector('[data-license-list]'))data.items=readSheetLicenses(form,data)
      if(action==='calendarSave')data.supplies=new FormData(form).getAll('supplies')
      if(action==='promo')data.programs=collectCourses(form)
      form.querySelectorAll('input[type=number]').forEach(el=>data[el.name]=el.valueAsNumber)
      save({action,id:action==='invite'?data.job:id,data},()=>after?.(data),form)
    }
    return form
  }
  function record(key,id){
    const goal=key==='goal',item=key==='edit'?w.entries.find(x=>x.id===id):null
    const k=item?.kind||id||kind
    const date=month===monthNow()?w.today:month+'-01'
    const value=item?.value??(goal?w.goals.find(x=>x.kind===k&&x.month===month)?.value??'':'')
    const form=editForm(goal?'月間目標の設定':item?'実績の編集':'実績を記録',
      (goal?`<p>${monthName(month)}の目標</p><input type="hidden" name="month" value="${month}">`:field('date','実績日',item?.date||date,'date',`required min="2000-01-01" max="${w.today}"`))+
      field('kind','項目',k,metrics)+field('value','数量',value,'number','required min="1"')+
      (goal?'':field('title','案件名・実績の内容',item?.title,'text','required')+field('note','補足・成果（任意）',item?.note,'area','',600))+
      '<p>試作用に架空の内容を入力してください。</p>',goal?'goal':'result',item?.id||'','保存する',d=>{
        kind=d.kind;filter='';if(d.date)month=d.date.slice(0,7)
      })
    const sync=()=>{
      const k=form.elements.kind.value,u=unit(k),inp=form.elements.value
      const label=(goal?'目標':'実績')+'（'+u+'）'
      inp.closest('label').querySelector('span').textContent=label
      inp.setAttribute('aria-label',label)
      inp.min=inp.step=u==='時間'?'0.25':'1'
      if(goal)inp.value=w.goals.find(x=>x.kind===k&&x.month===month)?.value??''
    }
    form.elements.kind.onchange=sync;sync()
  }
  function compose(id){
    const options=w.contacts.map(x=>[x.key,x.desk==='sales'?'営業 ／ '+salesText(x.name,x.office):desks[x.desk].name===x.name?x.name:desks[x.desk].name+' ／ '+x.name])
    const f=editForm('新規メッセージ',field('to','宛先',id,[['','相手を選択'],...options])+field('title','件名','','text','required',90)+field('body','本文','','area','required',1500)+
      '<p>このアカウント内の選んだ担当画面に届きます。外部へ送信されません。</p>','send','','送信する',()=>{
        tab='inbox';mode=query='';thread=w.messages.find(m=>!m.bulletin).thread;focusTop()
      })
    f.elements.to.required=true
    business.formAddress(f)
  }
  function freeProfile(){
    const p=w.free
    editForm('業務委託プロフィール',field('name','表示名',p.name,'text','required',40)+field('role','専門分野',p.role,'text','required',60)+
      field('skills','対応技術',p.skills,'text','',240)+field('days','稼働可能日数（週）',p.days,'number','min="1" max="7" required')+
      field('fee','希望月額（円）',p.fee,'number','min="1" required')+field('mode','勤務場所',p.mode,['出社','一部在宅','完全在宅','応相談'])+
      field('start','参画可能日',p.start,'date','required')+field('note','対応業務・希望条件',p.note,'area','',500),'free','','保存する')
  }
  root.onclick=e=>{
    const el=e.target.closest('[data-pt]')
    if(!el)return
    if(busy){e.preventDefault();return}
    const {pt:k,id=''}=el.dataset
    if(k==='bf-edit'&&w.briefings){
      const x=findBriefing(w,id)
      if(x)return editForm('初回説明・引き継ぎ',briefFields(x,field),'briefing',id,'記録を保存')
    }
    if(k==='matchTalent'){location.hash='talent';return}
    if(k==='sf-refresh')return load()
    if(k==='sf-register'&&w.directory?.admin)return registerStaff(hr?'hr':'sales',id==='people'?'people':'directory',w.organization.name)
    if(k.startsWith('sf-'))return staff.action(k,id)
    if(k.startsWith('pl-'))return plans.action(k,id)
    if(k.startsWith('biz-'))return business.action(k)
    if(k.startsWith('co-'))return company.action(k,id)
    if(k==='expenseAdmin'&&account?.siteAdmin&&(hr||desk==='boss')){
      return openExpenses({me:w.me,admin:true})
    }
    if(k==='searchStops'&&eng){
      if(!['commute','interviewExpense','monthlyCommute'].includes(tab)){plans.clear('commute');nav('commute')}
      return transportSearch?.searchTransport()
    }
    if(k==='tab'){plans.clear(id);return nav(id)}
    if(k==='manage'){
      e.preventDefault()
      return client?openWork('client'):work(eng?'people':'jobs','')
    }
    if(k==='work')return work(...id.split('|'))
    if(k==='reload')return load()
    if(['goal','add','edit'].includes(k))return record(k,id)
    if(k==='compose')return compose(id)
    if(k==='profile')return freeProfile()
    if(k==='readAll')return save({action:'readAll'})
    if(k==='open')return openMessage(id)
    if(k==='show-request'){
      if(!plans.schedule.openRequest(id))return toast('この会員の申請一覧に対象の申請がありません。')
      return nav('calendar')
    }
    if(k==='publication'){boardFocus.post=id;location.hash='jobs';return}
    if(k==='back')thread=''
    if(k==='prev'&&month>'2000-01')month=monthShift(month,-1)
    if(k==='next'&&month<monthNow())month=monthShift(month,1)
    if(k==='more')limit+=30
    if(k==='month')month=id
    if(k==='metric')kind=id
    const scroll=free&&k==='metric'?root.querySelector('.pt-ledger>div')?.scrollLeft:null
    render()
    if(scroll!=null){
      root.querySelector('.pt-ledger>div').scrollLeft=scroll
      root.querySelector('.pt-ledger [aria-pressed=true]')?.focus({preventScroll:true})
    }
  }
  root.onsubmit=e=>{
    if(e.target.id!=='pt-reply')return
    e.preventDefault()
    save({action:'send',id:thread,data:{body:e.target.elements.body.value}},()=>{mode=query=''},e.target)
  }
  root.oninput=e=>{
    if(e.target.name==='staffQuery')return staff.change('staffQuery',e.target.value)
    if(e.target.name!=='query')return
    query=e.target.value
    root.querySelector('#pt-list').innerHTML=threadList()
  }
  root.onchange=e=>{
    if(busy||e.target.closest('.eg-edit,.ex-history'))return
    const {name:n,value:v}=e.target
    if(n.startsWith('staff')&&n!=='staffQuery')return staff.change(n,v)
    if(n==='officeRole'||n==='memberDesk'){location.hash=v;return}
    if(n==='briefPerson'){briefPerson=v;render();root.querySelector('[name=briefPerson]')?.focus({preventScroll:true});return}
    if(n.startsWith('co-'))return company.change(n,v)
    if(n==='actor'){drafts.clear();plans.reset();actor=v;thread=query=mode='';return load()}
    if(n==='month'&&v&&e.target.validity.valid)month=v
    if(n==='samples'){samples=v==='all';applyScope()}
    if(n==='metric')kind=v
    if(n==='filter')filter=v
    if(n==='period')period=v
    if(n==='mode'){mode=v;thread=''}
    if(!['samples','month','metric','filter','period','mode'].includes(n))return
    limit=30;render()
  }
  // A tab returning from another view can refresh without discarding a draft.
  const onFocus=async()=>{
    if(!root.isConnected){window.removeEventListener('focus',onFocus);return}
    if(!w||busy||document.querySelector('dialog[open]'))return
    const rev=w.revision,who=actor
    try{
      const data=await request()
      if(!root.isConnected||busy||rev!==w.revision||actor!==who||(data.revision===rev&&data.today===w.today)||document.querySelector('dialog[open]'))return
      const editing=root.querySelector('.eg-edit[data-dirty]')
      if(root.querySelector('#pt-reply textarea')?.value||editing){
        const unchanged=tab==='vehicles'&&editing?.dataset.section==='vehicles'&&
          JSON.stringify([data.engineer?.vehicles,data.engineer?.travelRules,data.salesVehicle,data.freelanceVehicle])===JSON.stringify([w.engineer?.vehicles,w.engineer?.travelRules,w.salesVehicle,w.freelanceVehicle])
        if(!unchanged){refreshBell(data.unread);return}
      }
      update(data);render()
    }catch{}
  }
  // Keep the vehicle tables current across role windows without dropping drafts.
  clearInterval(window.itjaVehicleCheck)
  const vehicleCheck=window.itjaVehicleCheck=setInterval(()=>{
    if(!root.isConnected){clearInterval(vehicleCheck);return}
    if(!document.hidden&&['vehicles','vehicleRegister','vehicleInbox','vehicleChecks'].includes(tab)&&
       !root.querySelector('.vr-rail :focus,.eg-edit :focus'))onFocus()
  },10000)
  // Refresh the date at midnight in Japan even when this page stays open.
  clearInterval(window.itjaDayCheck)
  const dayCheck=window.itjaDayCheck=setInterval(()=>{
    if(!root.isConnected){clearInterval(dayCheck);return}
    if(w&&w.today!==new Date(Date.now()+32400000).toISOString().slice(0,10))onFocus()
  },30000)
  const old=window.itjaPortalFocus
  if(old)window.removeEventListener('focus',old)
  window.itjaPortalFocus=onFocus
  window.addEventListener('focus',onFocus)
  load()
  return next=>{
    if(!root.isConnected||!w||busy||!Object.hasOwn(calendarPages,next)||!root.querySelector('.es-shell'))return false
    tab=next==='calendarNew'?'calendar':next
    render()
    focusTop()
    if(next==='calendarNew')newEvent()
    const target=root.querySelector('[data-lv-focus]')
    if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'center'})}
    return true
  }
}
