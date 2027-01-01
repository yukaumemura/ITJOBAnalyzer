import {careerProfile,compareCareers} from '../public/career-matching.js'
import {careerProjects} from '../public/engineer-model.js'
import {vehicleMail,vehicleOffice,changeVehicleOffice} from './vehicle-ops.mjs'
import {salesVehicleView,freelanceVehicleView,vehiclePermissions,applyVehicle,decideVehicle} from './vehicle-register.mjs'
import {policyView,savePolicy} from './vehicles.mjs'
import {leaveView,leaveChange} from './leave.mjs'
import {changeEngineer,engineerView,memberAddressView} from './engineer.mjs'
import {urgentMail} from './alerts.mjs'
import {changeLicense,staffView,updateStaff} from './staff.mjs'
import {licenseList} from '../public/work-model.js'
import {bindContacts,orgInfo,readCompany,salesOffice,saveOffice} from './business.mjs'
import {briefingView,saveBriefing} from './briefing.mjs'
import {plannerChange,plannerView} from './planning.mjs'
import {requestStages,staffingRows} from '../public/operations-model.js'
import {validatePrograms} from './education.mjs'
import {desks,monthShift} from '../public/portal-model.js'
import {day,current,diff} from '../public/work-model.js'
const uid=()=>crypto.randomUUID()
export const stamp=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,16).replace('T',' ')
function check(ok,message='入力内容を確認してください。',code=400){
  if(!ok)throw Object.assign(new Error(message),{code})
}
const allowed=x=>check(x,'このマイページでは操作できません。',403)
function str(s,n,required=true){
  check(typeof s==='string'&&s.trim().length<=n&&(!required||s.trim())&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s),'必須項目と文字数を確認してください。')
  return s.trim()
}
function secureLink(raw){
  const s=str(raw??'',1200,false)
  if(!s)return ''
  let u
  try{u=new URL(s)}catch{}
  check(u?.protocol==='https:'&&u.hostname&&!u.username&&!u.password&&/^https:\/\//i.test(s)&&!/\s/.test(s),'動画・採用ページは https:// で始まるURLを入力してください。')
  return u.href
}
function validDate(v){
  check(typeof v==='string'&&/^20\d\d-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&day(v,0)===v,'日付を確認してください。')
  return v
}
function quantity(v,k){
  const hours=['稼働','研修'].includes(k)
  check(Number.isFinite(v)&&v>0&&v<=(k==='入金'?100000000:hours?744:10000)&&Number.isInteger(v*(hours?4:1)),'正の数を入力してください。時間は0.25時間単位、ほかは整数です。')
  return v
}
const who=id=>'e:'+id
const rep=(p,name)=>p.reps.find(x=>x.name===name)?.key||'s:0'
const personKey=(w)=>who((w.people.find(x=>x.mine)||w.people[0]).id)
function message(p,from,to,title,body,opt={}){
  const id=uid()
  p.messages.unshift({id,thread:id,from,to,title,body,at:stamp(),read:false,...opt})
}
function createPortal(w,t){
  const p={version:1,reps:[],entries:[],goals:[],messages:[],free:{name:'テスト会員 F',role:'Webアプリ開発',skills:'TypeScript、React、Python',days:4,fee:600000,start:day(t,14),mode:'一部在宅',note:'業務システムの改修、API設計を希望',sample:true}}
  const m=t.slice(0,7)
  const samples=[
    ['s:0','受注',[2,3,1,3,2,1],3,'業務システムの運用支援'],
    ['s:0','体制提案',[4,5,3,5,6,3],6,'製造業向けチーム提案'],
    ['s:1','受注',[1,1,2,1,3,2],3,'検証業務の受注'],
    ['s:1','体制提案',[3,3,4,3,5,4],5,'テスト体制の提案'],
    ['hr','採用',[2,3,2,4,3,2],4,'キャリア採用'],
    ['hr','入社',[1,2,2,3,3,1],3,'入社手続き完了'],
    ['hr','研修実施',[2,1,3,1,2,1],2,'入社時の安全研修'],
    ['freelance','入金',[410000,480000,390000,550000,500000,280000],550000,'開発支援費の入金'],
    ['freelance','納品',[2,3,1,4,2,1],3,'業務アプリの画面改修'],
    ['freelance','受注',[2,2,1,3,2,1],2,'在庫管理システム改修'],
    ['freelance','稼働',[128,130,115,132,122,58],128,'開発・レビュー'],
    ...w.people.filter(x=>x.demo&&x.id!=='E04').flatMap((x,i)=>[
      [who(x.id),'稼働',[0,0,0,88,151,64+i*4],160,'業務対応・定例会'],
      [who(x.id),'作業完了',[0,0,0,4,8,4+i],8,'担当作業の完了'],
      [who(x.id),'改善提案',[0,0,0,1,2,1],2,'作業手順の見直し']])
  ]
  let n=0
  for(const [actor,kind,values,target,title] of samples){
    values.forEach((value,i)=>{
      const month=monthShift(m,i-5)
      if(value)p.entries.push({id:'ex'+n++,actor,kind,value,title,date:month+'-'+(i===5?'01':'25'),note:'月次集計例',source:'サンプル'})
    })
    p.goals.push({actor,month:m,kind,value:target,sample:true})
  }
  p.goals.push({actor:'agency',month:m,kind:'受注',value:6,sample:true})
  const demo=(id,from,to,title,body,days=1)=>message(p,from,to,title,body,{id,thread:id,at:day(t,-days)+' 09:30',sample:true})
  demo('msg01','s:0','freelance','開発案件の稼働条件について','来月から週4日の開発案件があります。希望する曜日と作業場所を教えてください。')
  demo('msg02','s:0','hr','入社研修の日程相談','新しく配属されるメンバーの研修日を調整したいです。候補日を教えてください。')
  demo('msg03','s:1','agency','提案の確認依頼','検証チームの増員について、提案内容の確認をお願いします。')
  demo('msg04','agency','s:1','来月の営業計画','来月の商談予定を共有してください。')
  demo('msg05','hr','s:0','研修の受け入れについて','現場配属前の研修枠を確認しました。日程を相談しましょう。',2)
  demo('msg06','s:0','e:E01','次回の面談について','次回の面談では、現場での業務量と今後の希望を確認します。事前に相談したいことはありますか？')
  demo('msg07','e:E01','s:0','手順書の更新について','作業手順の見直しが完了しました。次回の面談で内容を共有したいです。')
  return p
}
export function preparePortal(w,t){
  const p=w.portal??=createPortal(w,t)
  p.voices??=[]
  const add=name=>{
    if(name&&!p.reps.some(x=>x.name===name))p.reps.push({key:'s:'+p.reps.length,name})
  }
  add('営業A')
  add('営業B')
  bindContacts(p,w.contacts)
  for(const j of [...w.jobs,...w.placements])add(j.owner)
  // Display numbers belong to this private workspace, not to an authentication credential.
  const numbers=p.memberNumbers??={}
  const prefix={engineer:'ENG',freelance:'FRE',sales:'SAL',agency:'AGY',boss:'MGR',hr:'HRS',client:'CLI'}
  const next={}
  for(const number of Object.values(numbers)){
    const [type,serial]=number.split('-')
    next[type]=Math.max(next[type]||0,Number(serial))
  }
  for(const actor of directory(w,p)){
    if(Object.hasOwn(numbers,actor.key))continue
    const type=prefix[actor.desk]
    next[type]=(next[type]||0)+1
    numbers[actor.key]=type+'-'+String(next[type]).padStart(6,'0')
  }
  return p
}
function directory(w,p){
  return [
    ...p.reps.map(x=>({key:x.key,name:x.name,desk:'sales',office:salesOffice(p,x)})),
    ...w.people.map(x=>({key:who(x.id),name:x.name,desk:'engineer'})),
    {key:'freelance',name:p.free.name,desk:'freelance'},
    {key:'boss',name:'派遣元責任者',desk:'boss'},
    {key:'client',name:'派遣先担当者',desk:'client'},
    {key:'agency',name:'派遣元営業（チーム）',desk:'agency'},
    {key:'hr',name:'派遣元・人事',desk:'hr'}]
}
function peers(all,me){
  if(me.desk==='client')return all.filter(x=>['sales','agency'].includes(x.desk))
  return all.filter(x=>x.desk==='client'?['sales','agency'].includes(me.desk):x.key!==me.key&&(
    me.desk==='boss'||x.desk==='boss'||me.desk==='sales'||x.desk==='sales'||
    (me.desk==='hr'&&['agency','engineer'].includes(x.desk))||
    (x.desk==='hr'&&['agency','engineer'].includes(me.desk))))
}
export function deskActor(w,desk,actor){
  allowed(Object.hasOwn(desks,desk))
  const key=actor||(desk==='sales'?'s:0':desk==='engineer'?personKey(w):desk)
  const me=directory(w,w.portal).find(x=>x.key===key&&x.desk===desk)
  allowed(me)
  return me
}
export function changePortal(w,me,b,t){
  const p=w.portal,{action,id,data:d={}}=b,actor=me.key
  check(d&&typeof d==='object'&&!Array.isArray(d))
  if(typeof action==='string'&&action.startsWith('engineer'))return changeEngineer(w,me,action,id,d,t)
  if(action==='license'||action==='removeLicense')return changeLicense(w,me,action,id,d,t)
  if(action==='staffFile'||action==='attendance')return updateStaff(w,directory(w,p),me,action,id,d,t,stamp())
  if(action==='briefing')return saveBriefing(w,me,id,d,stamp(),check)
  if(['dayOffSave','dayOffDelete','leaveSubmit','travelSubmit','leaveReview','leaveWithdraw'].includes(action))
    return leaveChange(w,me,directory(w,p),b,{message,stamp,uid,check,allowed,str,validDate})
  if(plannerChange(w,me,b,t,{message,rep,stamp,uid,check,allowed,str,validDate}))return
  if(['veContract','veRemind','veCheck','veReport','veResponse','veStop','veIssue'].includes(action))
    return changeVehicleOffice(w,directory(w,p),me,b,t,{check,allowed,str,validDate,message,uid})
  if(action==='vehicleApply'||action==='parkingApply'){
    allowed(['engineer','sales','freelance'].includes(me.desk))
    check(d.vehicles&&typeof d.vehicles==='object'&&!Array.isArray(d.vehicles))
    // Save the form and submit only the selected column in one workspace revision.
    changeEngineer(w,me,'engineerSection','vehicles',d.vehicles,t)
    return applyVehicle(w,me,directory(w,p),d,t,{allowed,check},action==='parkingApply')
  }
  if(action==='vehicleDecide'||action==='parkingDecide')return decideVehicle(w,me,directory(w,p),d,t,{allowed,check},action==='parkingDecide')
  if(action==='vehicleReview')allowed(false)
  if(action==='vehiclePolicy')return savePolicy(w,me,d,{allowed,check})
  if(action==='companyInfo'){
    allowed(['sales','agency','hr','boss','client'].includes(me.desk))
    const type=me.desk==='client'?'client':'provider'
    p.organizations??={}
    p.organizations[type]=readCompany(d)
    return
  }
  if(action==='salesOffice'){
    allowed(me.desk==='sales')
    return saveOffice(w,me,d)
  }
  if(me.desk==='client')allowed(['send','read','readAll'].includes(action))
  const mine=m=>m.to===actor||m.from===actor
  if(action==='promo'){
    allowed(['hr','boss','agency'].includes(me.desk))
    const copy={
      company:str(d.company,80),headline:str(d.headline,65),intro:str(d.intro,500),
      positions:str(d.positions,120),area:str(d.area,100),support:str(d.support,400),
      programs:validatePrograms(d.programs??[],t),video:secureLink(d.video),apply:secureLink(d.apply),updated:stamp()
    }
    check(['掲載','下書き'].includes(d.mode))
    if(d.mode==='掲載'){p.promo=copy;p.draft=null}
    else p.draft=copy
  }else if(action==='unlist'){
    allowed(['hr','boss','agency'].includes(me.desk))
    check(p.promo,'掲載中のプロモがありません。')
    p.draft??=p.promo;p.promo=null
  }else if(action==='voice'){
    check(['派遣元','派遣先'].includes(d.target)&&['困りごと・不満','改善提案','相談'].includes(d.type))
    check(['業務内容','労働時間・負担','給与・契約','職場環境','教育・支援','営業対応','その他'].includes(d.category))
    allowed(['hr','boss','agency'].includes(d.to)&&actor!==d.to)
    const item={id:uid(),from:actor,who:me.desk,to:d.to,at:stamp(),status:'受付',type:d.type,category:d.category,
      target:d.target,org:str(d.org,120),title:str(d.title,80),body:str(d.body,1200),idea:str(d.idea||'',800,false),logs:[]}
    p.voices.unshift(item)
    message(p,'system',d.to,'新しい相談・改善投稿','相談窓口に投稿が届きました。',{voice:item.id})
  }else if(action==='voiceReply'){
    const item=p.voices.find(x=>x.id===id)
    allowed(item&&(item.from===actor||item.to===actor))
    const receiving=item.to===actor
    const status=receiving?d.status:item.status
    check(['受付','対応中','解決','保留'].includes(status))
    item.logs.push({at:stamp(),receiving,status,body:str(d.body,1000)})
    if(receiving&&status==='解決'&&!item.resolved){
      if(me.desk==='boss')p.entries.unshift({id:uid(),actor,kind:'改善対応',value:1,title:'改善対応の完了',note:'',date:t,source:'相談窓口'})
      item.resolved=true
    }
    item.status=status
    message(p,'system',receiving?item.from:item.to,'相談・改善投稿の更新','新しいコメントが届きました。',{voice:item.id})
  }else if(action==='send'){
    const prev=id?p.messages.find(x=>x.thread===id&&mine(x)):null
    if(id)allowed(prev&&prev.from!=='system')
    const to=prev?(prev.from===actor?prev.to:prev.from):d.to
    allowed(peers(directory(w,p),me).some(x=>x.key===to))
    message(p,actor,to,prev?.title||str(d.title,90),str(d.body,1500),prev?{thread:prev.thread}:{})
    if(prev)for(const m of p.messages)if(m.to===actor&&m.thread===id)m.read=true
  }else if(action==='read'||action==='readAll'){
    const notices=urgentMail(w,me,t)
    const alerts=vehicleMail(w,directory(w,p),me,t)
    if(alerts.length){
      const reads=p.vehicleReads??={}
      reads[actor]=alerts.filter(x=>x.read||action==='readAll'||x.thread===id).map(x=>x.thread)
    }
    if(action==='read')allowed(p.messages.some(m=>m.thread===id&&mine(m))||notices.some(m=>m.notice.thread===id)||alerts.some(x=>x.thread===id))
    for(const {post,notice} of notices)if(!notice.read&&(action==='readAll'||notice.thread===id))(post.alertReads??=[]).push(actor)
    for(const m of p.messages)if(m.to===actor&&(action==='readAll'||m.thread===id))m.read=true
  }else if(action==='result'||action==='goal'){
    allowed(desks[me.desk].metrics.includes(d.kind))
    const value=quantity(d.value,d.kind)
    if(action==='goal'){
      validDate(d.month+'-01')
      const prev=p.goals.find(x=>x.actor===actor&&x.month===d.month&&x.kind===d.kind)
      if(prev)Object.assign(prev,{value,sample:false})
      else p.goals.push({actor,kind:d.kind,value,month:d.month})
    }else{
      const date=validDate(d.date)
      check(date<=t,'実績日は本日以前を選択してください。')
      const item={actor,kind:d.kind,value,date,title:str(d.title,100),note:str(d.note||'',600,false),source:'手入力'}
      if(id){
        const prev=p.entries.find(x=>x.id===id&&x.actor===actor)
        allowed(prev?.source==='手入力')
        Object.assign(prev,item)
      }else p.entries.unshift({...item,id:uid()})
    }
  }else if(action==='free'){
    allowed(actor==='freelance')
    check(['出社','一部在宅','完全在宅','応相談'].includes(d.mode)&&Number.isInteger(d.days)&&d.days>=1&&d.days<=7)
    p.free={...p.free,name:str(d.name,40),role:str(d.role,60),skills:str(d.skills||'',240,false),days:d.days,fee:quantity(d.fee,'入金'),start:validDate(d.start),mode:d.mode,note:str(d.note||'',500,false)}
  }else check(false)
}


// Keep work updates, their timeline and notices in the same revision.
export function afterWork(w,b,t,role){
  const p=preparePortal(w,t),{action,id,data:d={}}=b
  const a=action==='assign'?w.placements[0]:w.placements.find(x=>x.id===id)
  const o=action==='invite'?w.offers[0]:w.offers.find(x=>x.id===id)
  const j=action==='job'&&!id?w.jobs[0]:w.jobs.find(x=>x.id===(a?.job||o?.job||id))
  if(!j)return
  const sales=rep(p,a?.owner||j.owner),person=who(a?.person||o?.person)
  const log=(actors,kind,note='')=>{
    for(const actor of actors)p.entries.unshift({id:uid(),actor,kind,value:1,title:j.title,note,date:t,source:'案件連携'})
  }
  const tell=(targets,title,body,tab='detail')=>{
    for(const target of new Set(targets))message(p,'system',target,title,j.title+'　'+body,{link:{tab,id:a?.id||j.id},offerId:['invite','respond'].includes(action)?o?.id:undefined})
  }
  if(action==='job'&&!id&&j.stage==='依頼中')tell(['agency',sales],'案件の依頼が届きました',j.client)
  if(action==='receive')tell(['agency'],'営業が案件を受け付けました',j.owner)
  if(action==='plan')log([sales],'体制提案',j.client)
  if(action==='order'){
    log([sales],'受注',j.client)
    tell([sales,'agency'],'受注が確定しました',j.proposal.count+'人の体制で合意')
  }
  if(action==='decline')tell([sales,'agency'],'提案の再調整が必要です','案件の条件を確認してください。')
  if(action==='invite')tell([person],'営業から新しい案件の案内','求人紹介履歴から内容を確認してエントリーできます。')
  if(action==='respond')tell([sales],'案件への回答が届きました','本人の意向を確認してください。')
  if(action==='assign'){
    log([sales,'hr',person],'配属',a.start+' 〜 '+a.end)
    tell([sales,'hr',person],'配属が決まりました',a.start+' 〜 '+a.end,'follow')
  }
  if(action==='meeting'){
    const m=d.key?a.meetings.find(x=>x.id===d.key):a.meetings.at(-1)
    m.changed=true
    const targets=[sales,'hr']
    if(['三者面談','本人面談'].includes(m.kind))targets.push(person)
    tell(targets,m.kind+'・'+m.status,m.date+' '+m.time,'follow')
  }
  if(action==='intent')tell([sales,'hr'],'更新意向の記録',d.side==='client'?'派遣先の意向を確認しました。':'本人の意向を確認しました。','renew')
  if(action==='renew'){
    const isJob=d.type==='派遣契約'
    if(d.decision==='更新')log(isJob?[sales,person]:['hr'],isJob?'契約更新':'雇用更新',d.end+'まで')
    tell(isJob?[sales,'hr',person]:['hr'],d.type+'・'+d.decision,d.decision==='更新'?d.end+'まで':'判断を記録しました。','renew')
  }
}
// The client can filter its own applications without receiving the staff register.
export function matchingApplications(w,me,t,gender){
  allowed(me?.desk==='client')
  const {vehicleInbox}=vehiclePermissions(w,directory(w,w.portal),me,t,gender)
  return vehicleInbox.flatMap(m=>m.requests.map(r=>r.application))
}

export function providerDrivingStats(w,today,profile){
  preparePortal(w,today)
  if(profile?.organization)Object.defineProperty(w.portal,'profileNames',{value:{provider:profile.organization}})
  const {drivingStats}=vehiclePermissions(w,directory(w,w.portal),{desk:'boss'},today)
  return drivingStats
}

export function deskData(w,me,t){
  const {desk,key}=me,p=w.portal,all=directory(w,p),team=desk==='agency',hr=desk==='hr',eng=desk==='engineer',free=desk==='freelance'
  const mine=k=>k===key||(team&&k.startsWith('s:'))
  const roster=all.filter(x=>x.desk===desk)
  const messages=[...urgentMail(w,me,t).map(m=>m.notice),...vehicleMail(w,all,me,t),...p.messages.filter(m=>m.from===key||m.to===key)]
  const planning=plannerView(w,me,t,rep)
  planning.leave=leaveView(w,me,all)
  const organization=orgInfo(p,desk==='client'?'client':'provider')
  const vehiclePolicy=policyView(w,desk),vehicleOps=vehicleOffice(w,all,me,t)
  if(desk==='client')return {me,roster,organization,vehiclePolicy,vehicleOps,...vehiclePermissions(w,all,me,t),planning,messages,contacts:peers(all,me),unread:messages.filter(m=>m.to===key&&!m.read).length,
    entries:[],goals:[],voices:[],tasks:[]}
  const entries=p.entries.filter(x=>mine(x.actor))
  const place=w.placements.filter(a=>!free&&(hr||team||desk==='boss'||(eng?who(a.person)===key:rep(p,a.owner)===key)))
  const jobs=w.jobs.filter(j=>!free&&(team||hr||desk==='boss'||(eng?
    place.some(a=>a.job===j.id)||w.offers.some(o=>o.job===j.id&&who(o.person)===key):
    rep(p,j.owner)===key)))
  const tasks=[]
  const task=(date,title,note,tab,id)=>tasks.push({date,title,note,tab,id})
  for(const a of place){
    const job=w.jobs.find(j=>j.id===a.job)
    for(const m of a.meetings){
      if(eng&&!['本人面談','三者面談'].includes(m.kind))continue
      if(m.status==='実施済')entries.push({id:'meeting-'+m.id,actor:hr||eng?key:rep(p,a.owner),date:m.date,kind:'面談',value:1,title:job.title,note:m.kind,source:['M01','M02'].includes(m.id)&&!m.changed?'サンプル':'案件連携'})
      if(m.status==='予定')task(m.date,m.kind+' '+m.time,job.title,'follow',a.id)
      if(m.next&&m.status!=='中止')task(m.next,'面談のフォロー',job.title,'follow',a.id)
    }
    if(!a.closed&&a.end>=t&&diff(a.end,t)<=45)task(a.end,'契約満了まで'+diff(a.end,t)+'日',job.title,'renew',a.id)
    if(a.start>t)task(a.start,'就業開始',job.title,'follow',a.id)
  }
  for(const j of jobs){
    if(eng){
      if(w.offers.some(o=>o.job===j.id&&who(o.person)===key&&o.status==='案内中'))task(t,'案内への回答',j.title,'detail',j.id)
    }else if(!hr&&j.stage!=='受注'&&j.end>=t)task(j.start,'案件・'+j.stage,j.title,'detail',j.id)
  }
  entries.sort((a,b)=>b.date.localeCompare(a.date))
  const active=place.filter(a=>current(a,t))
  const person=eng?w.people.find(x=>who(x.id)===key):null
  const editor=['agency','hr','boss'].includes(desk)
  const voices=p.voices.filter(v=>v.to===key||v.from===key).map(({from,...v})=>({...v,mine:from===key}))
  const staff=staffView(w,all,me,t)
  let careerStats
  if(person||staff.directory){
    const keys=person?[person.id]:staff.directory.staff
      .filter(x=>x.desk==='engineer'&&!x.inactive).map(x=>x.key.slice(2))
    const scope=person?'本人':'自社の所属社員'
    const inputs=keys.map(id=>(p.engineerProfiles?.[id]?.careers||[]).flatMap(careerProjects).map(row=>row.environment))
    const profile=careerProfile(inputs,scope)
    // Reuse the existing job visibility rules, including the sales owner constraint.
    // The skills match is advisory only and does not change contract or offer records.
    const cases=compareCareers(profile,jobs.filter(j=>j.end>=t))
    careerStats={profile,cases:{total:cases.total,matched:cases.matched,top:cases.top.map(({job,names})=>({title:job.title,names}))}}
  }
  return {me,roster,organization,vehiclePolicy,vehicleOps,planning,careerStats,briefings:briefingView(w,desk),
    ...vehiclePermissions(w,all,me,t),
    freelanceBasic:free?p.freelanceBasic:undefined,
    freelanceVehicle:free?freelanceVehicleView(w,me):undefined,
    salesVehicle:desk==='sales'?salesVehicleView(w,me):undefined,
    ...staff,licenses:eng||free?licenseList(eng?person:p.free):undefined,
    stages:team||desk==='sales'?requestStages(jobs,place,t):undefined,
    staffing:hr||desk==='boss'?staffingRows(jobs,place,t):undefined,
    ...(person?{engineer:engineerView(w,person,t)}:{memberAddress:memberAddressView(p,me)}),
    personalOffers:person?{max:person.max,ot:person.ot,salary:person.salary,
       items:jobs.map(j=>({title:j.title,salary:j.salary,ot:j.ot,travel:person.travelTimes?.[j.id]}))}:undefined,
    promo:p.promo,draft:editor?p.draft:undefined,editor,voices,clients:[...new Set(jobs.map(j=>j.client))],desks:Object.keys(desks),entries,goals:p.goals.filter(x=>x.actor===key),messages,
    contacts:peers(all,me),unread:messages.filter(m=>m.to===key&&!m.read).length,
    tasks:tasks.sort((a,b)=>a.date.localeCompare(b.date)),free:free?p.free:undefined,
    person:person?{id:person.id,role:person.role,skills:person.skills.map(s=>s.name),certs:person.certs,area:person.area}:undefined,
    active:active.length,people:hr?w.people.length:undefined,
    assignments:active.map(a=>({id:a.id,title:w.jobs.find(j=>j.id===a.job).title,end:a.end,owner:a.owner})),
    jobs:jobs.length,open:jobs.filter(j=>j.stage!=='受注'&&j.end>=t).length,
    team:team?p.reps.map(x=>({key:x.key,name:x.name,office:salesOffice(p,x),jobs:jobs.filter(j=>rep(p,j.owner)===x.key).length,active:active.filter(a=>rep(p,a.owner)===x.key).length})):undefined}
}
