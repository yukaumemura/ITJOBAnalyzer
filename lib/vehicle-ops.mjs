import {vehicleRegister,clientMatches,sizeIssue} from './vehicle-register.mjs'
import {orgInfo} from './business.mjs'
import {lotLabel,vehicles} from '../public/vehicle-model.js'
import {day,diff,norm} from '../public/work-model.js'
import {dateLabel} from '../public/calendar-model.js'

const personal=me=>['sales','engineer','freelance'].includes(me.desk)
function warnings(m,today){
 const items=[]
 function watch(key,title,date){
   if(!date)return
   const remaining=diff(date,today)
   const stage=remaining<0?-1:[0,30,60,90].find(limit=>remaining<=limit)
   if(stage===undefined)return
   const status=stage<0?'期限切れ':stage===0?'本日まで':'残り'+remaining+'日'
   items.push({key:key+'-'+date+'-'+stage,title,date,status,stage,remaining})
 }
 m.driving.forEach((l,i)=>watch('d'+i,l.name,l.until))
 for(const r of m.requests){
   for(const [field,title] of [['inspection','車検'],['liability','自賠責保険'],['voluntary','任意保険'],['cycleUntil','自転車保険'],['through','利用期間']])
     watch(r.unit+field,r.title+' '+title,r[field])
 }
 return items.sort((a,b)=>a.remaining-b.remaining)
}
// The current band is derived at read time. An acknowledgement never hides the next band.
export function vehicleMail(w,all,me,today){
 if(!personal(me))return []
 const [m]=vehicleRegister(w,all,today,me.key)
 if(!m)return []
 const reads=w.portal.vehicleReads?.[me.key]||[]
 return warnings(m,today).map(x=>{
   const id='ve-'+me.key+'-'+x.key
   return {id,thread:id,from:'system',to:me.key,at:day(x.date,-x.stage)+' 00:00',read:reads.includes(id),
     title:x.title+'　'+x.status,body:'有効期限　'+dateLabel(x.date)+'。乗り物情報で登録内容を確認してください。',link:{tab:'vehicles'}}
 })
}
function assigned(w,all,me,today){
 const ids=new Set(w.placements.filter(a=>!a.closed&&a.end>=today&&a.owner===me.name).map(a=>'e:'+a.person))
 return vehicleRegister(w,all,today).filter(m=>ids.has(m.owner))
}
function verification(m,r){
 if(r)return JSON.stringify([r.liability,r.voluntary,r.cycle,r.cycleUntil,r.bodyLimit,r.propertyLimit])
 return JSON.stringify(m.driving)
}
const verified=(p,m,r)=>{
 const record=p.vehicleChecks?.[r?r.ref:m.owner]
 return record?.snapshot===verification(m,r)?{state:record.state,date:record.date,by:record.by}:null
}
function checksFor(p,m){
 return {number:m.number,name:m.name,driving:m.driving,check:verified(p,m),
   units:m.requests.map(r=>({title:r.title,unit:r.unit,inspection:r.inspection,
     liability:r.liability,voluntary:r.voluntary,cycle:r.cycle,cycleUntil:r.cycleUntil,bodyLimit:r.bodyLimit,propertyLimit:r.propertyLimit,check:verified(p,m,r)}))}
}
const entries=members=>members.flatMap(m=>m.requests.map(r=>({m,r})))
const label=r=>[r.title,r.model,r.number].filter(Boolean).join(' ／ ')
const company=w=>orgInfo(w.portal,'client').name
function reports(w,all,me,today){
 const p=w.portal
 const keys=me.desk==='boss'?new Set(vehicleRegister(w,all,today).map(m=>m.owner)):null
 return (p.vehicleReports||[]).filter(r=>me.key===r.owner||
  (me.desk==='boss'&&keys.has(r.owner)&&norm(r.company)===norm(orgInfo(p,'provider').name))||
  (me.desk==='client'&&r.owner==='freelance'&&company(w)&&norm(r.company)===norm(company(w))))
}

function passState(x,r,today){
 if(x.closed)return '停止済み'
 if(x.end<today||r?.expired)return '期限終了'
 if(!r||r.result!=='許可済み'||(x.lot&&(norm(lotLabel(r.clientFacility,r.id))!==norm(x.lot)||
    (r.parking?.clientLot&&r.parking.result!=='許可済み')||x.parking&&x.parking!==r.parking?.application||
    sizeIssue(r,r.clientFacility))))return '無効'
 return x.start>today?'予約':'利用中'
}
function siteData(w,all,today){
 const name=company(w)
 const rows=entries(vehicleRegister(w,all,today,'',true)).filter(({r})=>clientMatches(w,r)&&r.application)
 const approvals=new Map(rows.map(({r})=>[r.application,r]))
 const passes=(w.portal.vehiclePasses||[]).filter(x=>name&&norm(x.company)===norm(name)).map(x=>({...x,state:passState(x,approvals.get(x.application),today)}))
 const lots=[]
 const policy=w.portal.vehicleRules?.clients?.find(c=>norm(c.company)===norm(name))?.rules
 for(const [id,title] of vehicles){
   const lot=policy?.parking?.[id],place=lotLabel(lot,id)
   if(!place)continue
   const used=passes.filter(x=>x.state==='利用中'&&norm(x.lot)===norm(place)).length
   lots.push({...lot,title,place,used,available:lot.capacity?Math.max(0,lot.capacity-used):null})
 }
 const eligible=rows.filter(({r})=>r.result==='許可済み').map(({m,r})=>{
   const lot=r.clientFacility,place=lotLabel(lot,r.id)
   const issue=place&&sizeIssue(r,lot)?'寸法超過':r.parking?.clientLot&&r.parking.result!=='許可済み'?'駐車許可待ち':''
   return {application:r.application,title:m.name+' ／ '+label(r),from:r.from,through:r.through,
     place,issue,size:r.size,lot}
 })
 return {rows,passes,lots,eligible}
}
export function vehicleOffice(w,all,me,today){
 const p=w.portal,desk=me.desk
 const view={reports:reports(w,all,me,today)}
 if(personal(me)){
   const [member]=vehicleRegister(w,all,today,me.key)
   if(member){
     view.alerts=warnings(member,today)
     view.units=member.requests.map(r=>({unit:r.unit,title:label(r),host:r.host}))
     view.passes=(p.vehiclePasses||[]).filter(x=>x.owner===me.key).map(x=>({...x,state:passState(x,member.requests.find(r=>r.application===x.application),today)}))
   }
   if(desk==='sales')view.team=assigned(w,all,me,today).map(m=>({
     name:m.name,number:m.number,alerts:warnings(m,today).length,
     status:m.requests.flatMap(r=>[r,...r.parking?[r.parking]:[]].map(x=>({title:r.title+(x===r?' 通勤':' 駐輪・駐車'),result:x.result})))
   }))
   if(desk==='freelance')view.contracts=p.vehicleContracts||[]
 }
 if(['hr','boss'].includes(desk))view.checks=vehicleRegister(w,all,today).filter(m=>m.driving.length||m.requests.length).map(m=>checksFor(p,m))
 if(desk==='client'){
   const {passes,lots,eligible}=siteData(w,all,today)
   view.lots=lots
   view.eligible=eligible
   view.passes=passes.map(({owner,...x})=>x)
 }
 return view
}

export function changeVehicleOffice(w,all,me,{action,id,data:d={}},today,{check,allowed,str,validDate,message,uid}){
 const p=w.portal,desk=me.desk
 const period=()=>{
   const start=validDate(d.start),end=validDate(d.end)
   check(end>=start&&end>=today,'利用期間を確認してください。')
   return {start,end}
 }
 if(action==='veContract'){
   allowed(desk==='freelance')
   const list=p.vehicleContracts??=[]
   if(id){
     const c=list.find(x=>x.id===id)
     allowed(c&&!c.closed)
     c.closed=today
     return
   }
   const {start,end}=period(),company=str(d.company,120)
   check(!list.some(x=>!x.closed&&norm(x.company)===norm(company)&&x.end>=start&&x.start<=end),'同じ企業の契約期間が重なっています。')
   list.unshift({id:uid(),company,start,end})
   return
 }
 if(action==='veRemind'){
   allowed(desk==='sales')
   const m=assigned(w,all,me,today).find(x=>x.number===id)
   allowed(m)
   check(['通勤・駐車申請','有効期限の更新'].includes(d.kind))
   message(p,me.key,m.owner,'乗り物情報 ／ '+d.kind+'のお願い',str(d.note,400),{link:{tab:'vehicles'}})
   return
 }
 if(action==='veCheck'){
   allowed(desk==='hr')
   const m=vehicleRegister(w,all,today).find(m=>m.number===id)
   allowed(m)
   const unit=d.unit&&m.requests.find(r=>r.unit===d.unit)
   allowed(d.unit?unit:m.driving.length)
   check(['確認済み','要再確認','未確認'].includes(d.state))
   const store=p.vehicleChecks??={}
   store[unit?unit.ref:m.owner]={state:d.state,date:today,by:me.name,snapshot:verification(m,unit)}
   return
 }
 if(action==='veReport'){
   allowed(personal(me))
   const [m]=vehicleRegister(w,all,today,me.key)
   const r=m?.requests.find(r=>r.unit===d.unit)
   allowed(r)
   check(['交通事故','交通違反'].includes(d.kind)&&validDate(d.date)<=today&&/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time),'発生日と時刻を確認してください。')
   if(m.freelance)check(r.host,'報告先の契約企業を選択して保存してください。')
   const report={id:uid(),owner:m.owner,name:m.name,title:label(r),company:m.freelance?r.host:orgInfo(p,'provider').name,
     date:d.date,time:d.time,kind:d.kind,place:str(d.place,120),details:str(d.details,1200),status:'報告済み',submitted:today}
   ;(p.vehicleReports??=[]).unshift(report)
   if(!m.freelance)message(p,'system','boss',d.kind+'の報告','乗り物情報で報告を確認してください。',{link:{tab:'vehicleRegister'}})
   return
 }
 if(action==='veResponse'){
   allowed(['boss','client'].includes(desk))
   const report=reports(w,all,me,today).find(x=>x.id===id)
   allowed(report)
   check(['対応中','対応完了'].includes(d.status))
   Object.assign(report,{status:d.status,response:str(d.response,600),updated:today})
   message(p,'system',report.owner,report.kind+' ／ '+d.status,'乗り物情報で回答を確認してください。',{link:{tab:'vehicles'}})
   return
 }
 allowed(desk==='client'&&company(w))
 if(action==='veStop'){
   const pass=p.vehiclePasses?.find(x=>x.id===id&&norm(x.company)===norm(company(w)))
   allowed(pass&&!pass.closed)
   pass.closed=today
   pass.reason=str(d.reason,240)
   return
 }
 check(action==='veIssue')
 const {passes,rows,eligible}=siteData(w,all,today)
 const choice=eligible.find(x=>x.application===id)
 allowed(choice)
 const {m,r}=rows.find(({r})=>r.application===id)
 const {start,end}=period(),code=str(d.code,50),slot=str(d.slot??'',50,false)
 check(start>=today&&start>=r.from&&(!r.through||end<=r.through),'通勤許可の期間内で本日以降を指定してください。')
 check(!choice.place||!choice.issue,choice.issue+'のため発行できません。')
 check(choice.place?!!slot:!slot,'区画番号を確認してください。')
 const lot=choice.place
 const overlap=passes.filter(x=>['利用中','予約'].includes(x.state)&&x.end>=start&&x.start<=end)
 check(!overlap.some(x=>x.application===id||norm(x.code)===norm(code)),'同じ申請または入構証番号で利用期間が重なっています。')
 if(lot){
   const same=overlap.filter(x=>norm(x.lot)===norm(lot))
   check(!same.some(x=>norm(x.slot)===norm(slot)),'指定期間にこの区画は使用中です。')
   const capacity=r.clientFacility.capacity
   if(capacity)for(const date of new Set([start,...same.map(x=>x.start).filter(x=>x>=start)])){
     check(same.filter(x=>x.start<=date&&x.end>=date).length<capacity,'指定期間に空きがありません。')
   }
 }
 ;(p.vehiclePasses??=[]).unshift({id:uid(),owner:m.owner,title:choice.title,company:company(w),application:id,
   parking:r.parking?.clientLot?r.parking.application:'',lot,slot,code,start,end,issued:today})
 message(p,'system',m.owner,'入構証が発行されました',company(w)+' ／ '+dateLabel(start)+' ～ '+dateLabel(end),{link:{tab:'vehicles'}})
}
