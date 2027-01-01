import {supplies,priorities,orderProblem,meetingKinds,meetingStates,attendanceMethods,meetingPlatforms} from '../public/calendar-model.js'
import {officeFor,orgInfo} from './business.mjs'
import {standbyInfo} from '../public/development-model.js'
import {available,compare} from '../public/work-model.js'

const checks=['外勤可能','条件付き外勤','外勤要審査','外勤一時保留','社内業務推奨']
export const paths=['通常派遣','紹介予定派遣','派遣元の自社採用']
export function clearance(w,id,t){
  const review=w.portal?.reviews?.[id]?.[0]
  if(!review)return null
  const expired=review.until<t
  const open=review.state==='承認'&&!expired
  return {status:open?review.status:'外勤要審査',state:expired?'再確認期限超過':review.state,until:review.until,
    condition:open?review.condition:'',blocked:!open||!checks.slice(0,2).includes(review.status)}
}
export function checkAssignment(w,id,t,d,ensure){
  const rule=clearance(w,id,t)
  ensure(!rule?.blocked,'外勤・配属について人事と責任者の確認が必要です。')
  if(rule?.status==='条件付き外勤')ensure(d.ack==='yes','本人と勤務条件を確認してから操作してください。')
}
function jobSummary(j){
  const {id,title,city,site,client,task,skills,certs,training,remote,salary,ot,shift,transfer,mode,start,end,owner,transit,dept,nice,years,support}=j
  return {id,title,city,site,client,task,skills,certs,training,remote,salary,ot,shift,transfer,mode,start:j.proposal?.start||start,end,owner,transit,dept,nice,years,support}
}
// Keep staff-only waiting costs and private notes out of all calendar responses.
export function freeFarmList(w,me,t){
  const own=me.desk==='engineer'
  if(!own&&!['sales','hr'].includes(me.desk))return
  const list=[],ctx={...w,today:t}
  for(const person of w.people){
    if(own&&me.key!=='e:'+person.id)continue
    const state=standbyInfo(ctx,person)
    if(!state?.freeFarm)continue
    list.push({id:person.id,name:person.name,role:person.role||'',agency:person.agency||orgInfo(w.portal,'provider').name||'自社（派遣元）',
      number:w.portal.memberNumbers?.['e:'+person.id]||'',previousEnd:state.previousEnd,sample:!!person.demo})
  }
  return list.sort((a,b)=>a.previousEnd.localeCompare(b.previousEnd)||a.name.localeCompare(b.name,'ja'))
}
export function plannerView(w,me,t,rep){
  const p=w.portal,{desk,key}=me
  const result={memberNumber:p.memberNumbers?.[key],calendar:(p.calendar||[]).filter(e=>e.actor===key)}
  const sales=desk==='sales',eng=desk==='engineer',admin=desk==='hr'||desk==='boss'
  if(!sales&&!eng&&!admin)return result
  const candidates=freeFarmList(w,me,t)
  if(candidates)result.freeFarm=candidates
  const people=w.people.filter(x=>!eng||'e:'+x.id===key)
  result.members=people.map(({id,name})=>({id,name,rule:clearance(w,id,t),
    reviews:admin?p.reviews?.[id]||[]:undefined,
    own:eng?p.reviews?.[id]?.map(({status,state,until,condition,support,release,opinions,at})=>({status,state,until,condition,support,release,opinions,at})):undefined}))
  if(!eng&&!sales)return result
  const jobs=w.jobs.filter(x=>!sales||rep(p,x.owner)===key)
  if(sales)result.orders=jobs.filter(j=>j.stage==='受注'&&j.end>=t&&available({...j,count:j.proposal.count},w.placements,t)>0)
    .map(j=>({...jobSummary(j),conflicts:people.filter(x=>compare(x,j,x.travelTimes[j.id]).hard.length).map(x=>x.id)}))
  result.intros=[]
  for(const o of w.offers){
    if(eng&&'e:'+o.person!==key)continue
    const j=jobs.find(x=>x.id===o.job)
    if(!j)continue
    result.intros.push({path:paths[0],...o,details:{...jobSummary(j),office:officeFor(p,j.owner)},plan:p.plans?.[o.id]||{history:[]}})
  }
  return result
}
export function plannerChange(w,me,b,t,ctx){
  const {message,rep,stamp,uid,check,allowed,str,validDate}=ctx
  const p=w.portal,{action,id,data:d={}}=b,{desk,key}=me
  const text=(k,n=180,must=false)=>str(d[k]??'',n,must)
  const required=(k,n=180)=>text(k,n,true)
  const at=stamp(),now=at.replace(' ','T')
  const time=v=>{check(typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'時刻を確認してください。');return v}
  const slot=v=>{
    check(typeof v==='string'&&v.length===16&&v[10]==='T'&&v>now,'未来の日時を指定してください。')
    validDate(v.slice(0,10));time(v.slice(11))
    return v
  }
  if(['calendarSave','calendarDelete','calendarPriority'].includes(action)){
    const list=p.calendar??=[]
    const old=list.find(e=>e.id===id&&e.actor===key)
    if(id||action!=='calendarSave')allowed(old)
    if(action==='calendarDelete'){list.splice(list.indexOf(old),1);return true}
    const priority=d.priority??old?.priority??'normal'
    check(typeof priority==='string'&&Object.hasOwn(priorities,priority),'優先順位を選択してください。')
    if(action==='calendarPriority'){
      check(d.priority===priority,'優先順位を選択してください。')
      Object.assign(old,{priority,updatedAt:at})
      return true
    }
    const optionalTime=k=>d[k]==null||d[k]===''?'':time(d[k])
    const e={actor:key,date:validDate(d.date),title:required('title',80),time:optionalTime('time'),
      meetTime:optionalTime('meetTime'),endTime:optionalTime('endTime'),priority,
      meetPlace:text('meetPlace'),railCompany:text('railCompany',100),railLine:text('railLine',100),railStation:text('railStation',100),
      companion:text('companion'),destination:text('destination'),contactName:text('contactName'),
      otherSupply:text('otherSupply',120),resultPlan:text('resultPlan',120),note:text('note',500),updatedAt:at}
    const category=d.category??old?.category??'normal'
    check(['normal','dispatch'].includes(category)&&(!old||category===(old.category||'normal')),'予定の区分を確認してください。')
    if(category==='dispatch'){
      const meetingKind=required('meetingKind',32),meetingState=required('meetingState',16)
      check(meetingKinds.includes(meetingKind)&&meetingStates.includes(meetingState),'面談の種類と状況を選択してください。')
      const linkedOffer=text('linkedOffer',100)
      if(linkedOffer&&linkedOffer!==old?.linkedOffer){
        allowed(plannerView(w,me,t,rep).intros?.some(o=>o.id===linkedOffer))
      }
      const attendance=text('attendance',24)||'未定'
      check(attendanceMethods.includes(attendance),'参加方法を確認してください。')
      const visitCompany=attendance==='企業先訪問'?required('visitCompany'):''
      const platform=attendance==='オンライン'?required('platform',48):''
      if(platform)check(meetingPlatforms.includes(platform),'オンラインの利用ツールを選択してください。')
      const platformOther=platform==='その他'?required('platformOther',80):''
      const freeFarmId=text('freeFarmId',100)
      let engineerName=text('engineerName')
      if(freeFarmId){
        // Old appointments keep the name recorded at the time, including after reassignment.
        if(freeFarmId===old?.freeFarmId)engineerName=old.engineerName
        else{
          const candidate=freeFarmList(w,me,t)?.find(x=>x.id===freeFarmId)
          allowed(candidate)
          engineerName=candidate.name
        }
        if(linkedOffer&&(linkedOffer!==old?.linkedOffer||freeFarmId!==old?.freeFarmId)){
          check(w.offers.some(o=>o.id===linkedOffer&&o.person===freeFarmId),'関連オファーとエンジニアが一致しません。')
        }
      }
      Object.assign(e,{category,meetingKind,meetingState,linkedOffer,project:text('project'),venue:text('venue'),
        attendance,visitCompany,platform,platformOther,freeFarmId,engineerName,salesRep:text('salesRep')})
    }
    const problem=orderProblem(e)
    check(!problem,problem)
    const selected=d.supplies??[]
    check(Array.isArray(selected)&&selected.length<=supplies.length&&selected.every(x=>supplies.includes(x)),'持ち物を確認してください。')
    e.supplies=supplies.filter(x=>selected.includes(x))
    if(old)Object.assign(old,e)
    else list.push({id:uid(),createdAt:at,...e})
    return true
  }
  if(['reviewRequest','reviewJudge','reviewOpinion'].includes(action)){
    const person=w.people.find(e=>e.id===id)
    allowed(person)
    const records=(p.reviews??={})[id]??=[]
    const item=records[0],to='e:'+id
    const alert=(recipient,title)=>message(p,'system',recipient,title,person.name+'　外勤・配属確認をご確認ください。',{reviewId:id})
    if(action==='reviewRequest'){
      allowed(desk==='hr'&&item?.state!=='承認待ち')
      check(checks.includes(d.status)&&validDate(d.until)>t&&validDate(d.observed)<=t,'確認日は本日以前、再確認期限は明日以降を指定してください。')
      records.unshift({at,state:'承認待ち',status:d.status,author:key,observed:d.observed,until:d.until,
        fact:required('fact',400),impact:required('impact',300),support:required('support',300),
        opinion:required('opinion',300),release:required('release',300),condition:required('condition',200),opinions:[]})
      alert('boss','配属条件の承認依頼')
      alert(to,'勤務条件の確認依頼')
    }else if(action==='reviewJudge'){
      allowed(desk==='boss'&&item?.state==='承認待ち')
      check(['承認','差し戻し'].includes(d.state)&&(d.state!=='承認'||item.until>t),'期限切れの場合は差し戻してください。')
      Object.assign(item,{state:d.state,judge:key,decided:at,reason:required('reason',300)})
      alert('hr','配属条件を'+d.state+'しました')
      alert(to,'勤務条件の確認状況が更新されました')
    }else{
      allowed(to===key&&item)
      item.opinions.unshift({at,note:required('note',500)})
      alert('hr','本人から確認・訂正の申し出')
      alert('boss','本人から確認・訂正の申し出')
    }
    return true
  }
  if(!['visitRequest','planDetails','planRequest','planAnswer','planResult'].includes(action))return false
  const o=w.offers.find(x=>x.id===id)
  allowed(o?.status==='希望')
  const j=w.jobs.find(x=>x.id===o.job)
  const sales=rep(p,j.owner),engineer='e:'+o.person,isSales=desk==='sales'&&sales===key
  allowed(isSales||key===engineer)
  const visit=!o.path||o.path===paths[0],label=visit?'職場見学':'面接'
  const plan=(p.plans??={})[id]??={history:[]}
  const log=(title,body='')=>{
    plan.history.unshift({at,by:me.name,title,body})
    message(p,'system',isSales?engineer:sales,title,j.title+' ／ '+me.name+'　'+body,{offerId:id})
  }
  allowed(!plan.result&&plan.state!=='中止')
  if(action==='visitRequest'){
    allowed(visit&&!isSales&&!plan.consent)
    plan.consent=at
    log('本人が職場見学を希望しました')
    return true
  }
  allowed(!visit||plan.consent)
  if(action==='planDetails'){
    allowed(isSales)
    const guide={meet:required('meet'),minutes:d.minutes,station:required('station'),stop:required('stop'),
      venue:required('venue'),agenda:required('agenda',600),contact:required('contact'),note:text('note',500)}
    check(Number.isInteger(d.minutes)&&d.minutes>=0&&d.minutes<=240,'集合時間は開始の0〜240分前で指定してください。')
    if(!visit){
      check(['あり','なし','未定'].includes(d.exam)&&Number.isInteger(d.count)&&d.count>=1&&d.count<=50,'面接官の人数と筆記試験の有無を確認してください。')
      Object.assign(guide,{exam:d.exam,examDetail:d.exam==='なし'?'':text('examDetail',400,d.exam==='あり'),count:d.count,
        roles:required('roles',300),questions:required('questions',600),method:required('method'),due:d.due?validDate(d.due):''})
      check(!guide.due||!plan.fixed||guide.due>=plan.fixed.slice(0,10),'合否発表予定日は面接日以降にしてください。')
    }
    plan.guide=guide
    log(label+'の詳細を更新しました',guide.meet)
  }else if(action==='planRequest'){
    const kind=d.kind
    check(['日時提案','延期','中止'].includes(kind),'調整内容を選択してください。')
    allowed(plan.pending?.by!==key)
    check(kind!=='延期'||plan.fixed||plan.pending,'延期する日時がありません。')
    const slots=kind==='日時提案'?[d.slot1,d.slot2,d.slot3,d.slot4].filter(Boolean).map(slot):[]
    check(kind!=='日時提案'||slots.length>0&&new Set(slots).size===slots.length,'異なる候補日時を1〜4件入力してください。')
    const note=text('note',400,kind!=='日時提案')
    plan.pending={by:key,kind,slots,note,at}
    log(label+'の'+kind+'を依頼しました',[...slots,note].filter(Boolean).map(s=>s.replace(/^(20\d\d-\d\d-\d\d)T/,'$1 ')).join(' ／ '))
  }else if(action==='planAnswer'){
    const req=plan.pending
    allowed(req&&['承諾','見送り','取り下げ'].includes(d.answer)&&(req.by===key)===(d.answer==='取り下げ'))
    let chosen=''
    if(d.answer==='承諾'){
      if(req.kind==='日時提案'){
        check(req.slots.includes(d.choice),'候補から日時を選択してください。')
        chosen=slot(d.choice)
        plan.fixed=chosen
        plan.state='確定'
        if(plan.guide?.due&&plan.guide.due<chosen.slice(0,10))plan.guide.due=''
      }else{
        plan.state=req.kind
        plan.fixed=''
        if(plan.guide)plan.guide.due=''
      }
    }
    delete plan.pending
    log(label+'の'+req.kind+'を'+d.answer+'しました',[chosen.replace('T',' '),text('note',400)].filter(Boolean).join('　'))
  }else{
    allowed(isSales&&!visit&&plan.fixed&&plan.fixed<=now&&!plan.pending&&plan.guide)
    check(['合格','不合格'].includes(d.verdict)&&d.confirm==='yes','面接実施と正式な選考結果を確認してください。')
    plan.result={at,verdict:d.verdict,body:required('body',500)}
    log('選考結果のお知らせ','求人紹介履歴から確認してください。')
  }
  return true
}
