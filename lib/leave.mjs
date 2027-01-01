import {dateLabel} from '../public/calendar-model.js'
import {activeLeave,conflict,leaveKinds,leaveUnits,punchLabel} from '../public/leave-model.js'
import {norm} from '../public/work-model.js'
import {organizationScope} from './business.mjs'
import {members} from './staff.mjs'

// Each owner has an isolated workspace. Derive actor, review rights and holiday
// audience from the current desk. Never trust identity or state from FormData.
function permissions(w,me,all){
  const {desk,key}=me
  const reviewer=desk==='boss'||desk==='hr'
  const member=['engineer','sales'].includes(desk)&&members(w,all).some(x=>x.key===key&&!x.inactive)
  const apply=member||reviewer
  const ownOnly=['freelance','client'].includes(desk)
  return {...organizationScope(w,desk),apply,ownOnly,reviewer,member}
}
const overlaps=(a,b)=>a.start<=b.end&&a.end>=b.start
function visibleDays(w,me,rights){
  const {key,desk}=me
  const id=key.slice(2)
  const contracts=desk==='engineer'&&rights.member?w.placements.filter(x=>x.person===id).map(x=>({
    host:w.jobs.find(j=>j.id===x.job)?.client,start:x.start,end:x.end
  })):[]
  const profile=w.portal.engineerProfiles?.[id]?.contract
  if(desk==='engineer'&&rights.member&&profile?.host)contracts.push({host:profile.host,start:profile.start||'2000-01-01',end:profile.end||'2099-12-31'})
  const rows=[]
  for(const x of w.portal.daysOff||[]){
    if(x.personal){
      if(x.personal===key)rows.push({...x,editable:true})
      continue
    }
    if(rights.scope===x.scope){
      if(x.scope==='client'&&rights.company&&norm(x.company)!==norm(rights.company))continue
      rows.push({...x,editable:true})
    }else if(x.scope==='provider'&&rights.member)rows.push(x)
    else if(x.scope==='client'&&desk==='engineer'){
      // Only show dates that are covered by the user's assignment.
      const seen=new Set()
      for(const c of contracts){
        if(!c.host||norm(c.host)!==norm(x.company)||!overlaps(x,c))continue
        const start=c.start>x.start?c.start:x.start,end=c.end<x.end?c.end:x.end
        if(!seen.has(start+end))rows.push({...x,start,end})
        seen.add(start+end)
      }
    }
  }
  return rows
}
export function leaveView(w,me,all){
  const rights=permissions(w,me,all)
  const requests=w.portal.leaveRequests||[]
  const own=requests.filter(x=>x.actor===me.key)
  const inbox=rights.reviewer?requests.filter(x=>x.actor!==me.key&&!x.private):[]
  return {...rights,own,inbox,days:visibleDays(w,me,rights)}
}
export function leaveChange(w,me,all,b,ctx){
  const {check,allowed,str,stamp,uid,validDate,message}=ctx
  const {action,id,data:d={}}=b,p=w.portal,key=me.key
  const rights=permissions(w,me,all)
  const at=stamp()
  const range=()=>{
    const start=validDate(d.start),end=validDate(d.end||d.start)
    check(start<=end,'終了日は開始日以降にしてください。')
    return {start,end}
  }
  if(action==='dayOffSave'||action==='dayOffDelete'){
    const list=p.daysOff??=[]
    const old=list.find(x=>x.id===id)
    if(id||action==='dayOffDelete')allowed(old&&visibleDays(w,me,rights).some(x=>x.id===id&&x.editable))
    if(action==='dayOffDelete'){list.splice(list.indexOf(old),1);return}
    const personal=old?!!old.personal:!rights.scope
    if(personal)allowed(rights.member||rights.ownOnly)
    const scope=personal?d.scope:rights.scope
    check(scope==='client'||scope==='provider','指定元を選んでください。')
    if(!personal&&d.scope)allowed(scope===d.scope)
    const company=personal?'':rights.company||(scope==='client'?str(d.company,180):'')
    if(!personal&&scope==='client'&&!rights.company)allowed(rights.targets.includes(company))
    const record={...range(),scope,company,label:str(d.label,50),personal:personal?key:'',at}
    check(!list.some(x=>x!==old&&x.scope===scope&&x.personal===record.personal&&
      (scope==='provider'||norm(x.company)===norm(company))&&overlaps(x,record)),'同じ指定元の休日が重なっています。登録済みの期間を確認してください。')
    if(old)Object.assign(old,record)
    else list.unshift({id:uid(),...record})
    return
  }
  const requests=p.leaveRequests??=[]
  const old=requests.find(x=>x.id===id)
  const own=old&&old.actor===key
  const period=r=>dateLabel(r.start)+(r.start===r.end?'':' 〜 '+dateLabel(r.end))
  const notify=(title,request)=>{
    for(const actor of ['hr','boss'])if(actor!==key)
      message(p,key,actor,title,me.name+' さん　'+period(request)+' の申請です。カレンダーで最新の状況を確認できます。',{leaveId:request.id})
  }
  const type=old?.kind==='出張'||action==='travelSubmit'?'出張許可申請':'勤怠申請'
  if(action==='leaveReview'){
    allowed(rights.reviewer&&old&&!own&&!old.private)
    check(old.status==='申請中','この申請はすでに処理されています。')
    check(['承認済み','差し戻し'].includes(d.decision),'判断を選択してください。')
    const result=str(d.result||'',300,d.decision==='差し戻し')
    Object.assign(old,{status:d.decision,result,reviewer:me.name,reviewedAt:at})
    message(p,key,old.actor,type+'の結果',period(old)+' の申請は「'+old.status+'」です。カレンダーで最新の状況を確認できます。',{leaveId:old.id})
    return
  }
  if(action==='leaveWithdraw'){
    allowed(own)
    if(old.private){requests.splice(requests.indexOf(old),1);return}
    check(old.status==='申請中','申請中のものだけ取り下げられます。')
    Object.assign(old,{status:'取下げ済み',withdrawnAt:at})
    notify(type+'の取り下げ',old)
    return
  }
  const travel=action==='travelSubmit'
  check(travel||action==='leaveSubmit')
  allowed(rights.apply||rights.ownOnly)
  if(id){
    allowed(own)
    check((old.kind==='出張')===travel,'申請の種類は変更できません。')
    check(['申請中','差し戻し','本人記録'].includes(old.status),'この申請は変更できません。')
  }
  const {start,end}=range()
  const kind=travel?'出張':d.kind
  const punch=punchLabel(kind)
  let unit=punch?'':d.unit
  let trip
  if(travel){
    unit=d.time||d.until?'時間指定':'終日'
    const cost=d.cost
    check(cost==null||Number.isSafeInteger(cost)&&cost>=0&&cost<=999999999,'概算費用は0〜999,999,999円の整数で入力してください。')
    trip={destination:str(d.destination,150),purpose:str(d.purpose,300),
      transport:str(d.transport??'',100,false),lodging:str(d.lodging??'',150,false),cost:cost??null}
  }else{
    check(leaveKinds.includes(kind),'勤怠区分を選んでください。')
    check(punch||leaveUnits.includes(unit),'取得単位を選んでください。')
    check(unit==='終日'||start===end,'複数日の申請は終日のみ指定できます。')
  }
  const time=v=>{
    check(typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'時刻を正しく入力してください。')
    return v
  }
  const timed=unit==='時間指定'
  const from=punch||timed?time(d.time):'',until=timed?time(d.until):''
  check(!timed||start<end||from<until,travel?'帰着は出発より後にしてください。':'終了時刻は開始時刻より後にしてください。')
  check(kind!=='遅刻'||from!=='00:00','出勤予定時刻は0時より後にしてください。')
  const record={id:old?.id||uid(),actor:key,name:me.name,number:p.memberNumbers[key],kind,start,end,unit,time:from,until,...trip,
    note:str(d.note??'',300,false),at,status:rights.apply?'申請中':'本人記録',private:!rights.apply}
  check(!requests.some(x=>x!==old&&x.actor===key&&activeLeave(x)&&conflict(x,record)),
    '同じ日時に申請または記録があります。期間と時刻をご確認ください。')
  if(old)requests.splice(requests.indexOf(old),1)
  requests.unshift(record)
  if(rights.apply)notify(old?type+'の更新':'新しい'+type,record)
}
