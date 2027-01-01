import {unrecorded} from '../public/work-search.js'
import {members,readLicenses,staffRegister} from './staff.mjs'
import {vehicleView,travelRules,salesRules,freelanceRules,readVehicles} from './vehicles.mjs'
import {licenseList,norm} from '../public/work-model.js'
import {orgInfo} from './business.mjs'
import {vehicles,unitList,isDrivingLicense,permitResult,parkingTargets} from '../public/vehicle-model.js'

export function salesVehicleView(w,me){
 const saved=w.portal.salesVehicles?.[me.key]||{}
 return {vehicles:vehicleView(saved),travelRules:salesRules(w,me,saved.salesHost)}
}
export function saveSalesVehicles(w,me,input,today,check,line){
 const store=w.portal.salesVehicles??={}
 const host=line(input.salesHost??'',120)
 const rules=salesRules(w,me,host)
 check(rules.host===host,'担当する通勤先を選択してください。')
 const driving=input.driving??store[me.key]?.driving??[]
 check(Array.isArray(driving)&&driving.every(x=>x&&typeof x.name==='string'&&isDrivingLicense(x.name)),'運転免許の種類を選択してください。')
 const {licenses}=readLicenses(driving,today)
 store[me.key]={...readVehicles(input,rules,check,line,store[me.key]),salesHost:host,driving:licenses}
}

export function freelanceVehicleView(w,me){
 const saved=w.portal.freelanceVehicles?.[me.key]||{}
 const travelRules=freelanceRules(w,saved.salesHost)
 return {vehicles:{...vehicleView(saved),salesHost:travelRules.host},travelRules}
}
export function saveFreelanceVehicles(w,me,input,check,line){
 const store=w.portal.freelanceVehicles??={}
 const host=line(input.salesHost??'',120)
 const rules=freelanceRules(w,host)
 check(rules.host===host,'登録されている通勤先を選択してください。')
 const previous=store[me.key]
 // A new destination must not inherit decisions, even if the user later switches back.
 const sameHost=previous?.salesHost===host
 store[me.key]={...readVehicles(input,rules,check,line,previous,!sameHost),salesHost:host}
}

function permitView(previous,scope,provider,client,expired){
 const review=previous?.scope===scope?previous:{}
 const item={application:review.application||'',applied:review.applied||'',updated:review.updated||''}
 for(const [side,required] of [['provider',provider],['client',client]]){
   item[side]=required?review[side]||'未確認':'対象外'
   item[side+'Date']=required?review[side+'Date']||'':''
 }
 if(item.application&&expired)for(const side of ['provider','client'])if(item[side]!=='対象外')item[side]='期限終了'
 return {...item,result:permitResult(item),history:review.history||[]}
}

// Reuse the staff directory's company and membership checks for reads and writes.
export function vehicleRegister(w,all,today,owner='',includeFreelance=false){
 const p=w.portal,people=new Map(w.people.map(x=>['e:'+x.id,x]))
 const registry=staffRegister(w)
 const actors=new Map(all.map(x=>[x.key,x]))
 const list=members(w,all)
 const free=all.find(a=>a.desk==='freelance')
 if(free&&(includeFreelance||owner===free.key))list.push(free)
 return list.filter(m=>!m.inactive&&(!owner||m.key===owner)).map(m=>{
   const person=people.get(m.key),freelance=m.desk==='freelance'
   const {vehicles:values,travelRules:rules}=person?
     {vehicles:vehicleView(p.engineerProfiles?.[person.id]?.vehicles),travelRules:travelRules(w,person,today)}:
     freelance?freelanceVehicleView(w,m):salesVehicleView(w,actors.get(m.key))
   const driving=(person?licenseList(person):freelance?licenseList(p.free):values.driving||[]).filter(l=>isDrivingLicense(l.name))
     .map(({name,term,until})=>({name,term,until}))
   const requests=[]
   for(const [id,title] of vehicles){
     const key=id+'Work'
     if(!values[key])continue
     const units=unitList(values,id)
     units.forEach((v,i)=>{
       const ref=m.key+'/'+v[id+'Ref']
       const selected=freelance&&rules.contracts?.find(c=>c.id===v[id+'Contract'])
       const sameCompany=freelance&&rules.host?rules.contracts.filter(c=>norm(c.company)===norm(rules.host)):[]
       const contract=selected||sameCompany.find(c=>!c.closed&&c.start<=today&&today<=c.end)||sameCompany[0]
       const host=contract?contract.company:rules.host
       const target=contract?contract.rules:rules.client
       const substitute=v[id+'Use']==='代車'
       const from=[v[id+'From'],contract?.start].filter(Boolean).sort().pop()||''
       const through=[v[id+'Through'],contract?.end].filter(Boolean).sort()[0]||''
       const expired=!!(contract?.closed||through&&through<today)
       const location=[host||rules.employer||(freelance?'通勤先未選択':'所属企業'),rules.site].filter(Boolean).join(' / ')
       const destination=v[id+'Destination']||''
       const scope=JSON.stringify([rules.employer,host,rules.site,destination,...contract?[contract.id]:[]])
       const hasClient=!!host
       const approval=permitView(p.vehicleReviews?.[ref],scope,!freelance,hasClient,expired)
       const lots=parkingTargets(id,rules.provider,hasClient?target:null)
       const parking=lots&&{...lots,...permitView(p.parkingReviews?.[ref],scope,lots.providerLot,lots.clientLot,expired)}
       requests.push({ref,scope,unit:v[id+'Ref'],index:i,host,substitute,from,through,expired,
         size:['LengthMm','WidthMm','HeightMm'].map(k=>v[id+k]||null),
         providerFacility:rules.provider.parking?.[id],clientFacility:target.parking?.[id],
         inspection:v[id+'InspectionUntil']||'',cycle:id==='bicycle'?v.bicycleCycleInsurance||'':'',
         cycleUntil:id==='bicycle'?v.bicycleCycleUntil||'':'',bodyLimit:v[id+'BodyLimit']||'',propertyLimit:v[id+'PropertyLimit']||'',
         ...approval,parking,title:title+(units.length>1?' '+(i+1)+'台目':''),id,
         maker:v[id+'Maker']||'',model:[v[id+'Maker'],v[id+'Model']].filter(Boolean).join(' '),
         number:(id==='bicycle'?v.bicycleRegistration:v[id+'Plate'])||'',
         liability:v[id+'LiabilityUntil']||'',voluntary:v[id+'VoluntaryUntil']||'',
         location,destination,hasClient,
         providerPolicy:rules.provider[key]||'未設定',clientPolicy:hasClient?target[key]||'未設定':'対象外'})
     })
   }
   const providerName=freelance?'':orgInfo(p,'provider').name||(rules.employer==='自社'?'':rules.employer)
   // Keep the assignment for people without vehicle requests. An empty host alone
   // does not mean an employee has selected their own office.
   const ownOffice=person?rules.ownOffice:m.desk==='sales'&&values.salesHost===''
   return {owner:m.key,name:m.name,number:p.memberNumbers[m.key],providerName,freelance,host:rules.host,ownOffice,
     role:person||freelance?'エンジニア':'営業',
     gender:person?registry[person.id]?.gender||'':p.staffFiles?.[m.key]?.gender||'',
     occupation:freelance?p.free.role:person?.role||'',
     department:m.department||m.branch||'',driving,requests}
 })
}

// The assigned company, owner and vehicle are resolved from the current
// register on every request. Client desks only see applications sent to them.
export const clientMatches=(w,row)=>{
 const company=norm(orgInfo(w.portal,'client').name)
 return !!company&&row.hasClient&&norm(row.host)===company
}
// Count people, not vehicles or licenses. The analysis view receives counts only.
export function drivingStats(members,company,today){
 const counts={valid:0,unknown:0,expired:0,missing:0}
 const types={car:0,motorcycle:0,moped:0,other:0}
 for(const {driving} of members){
   const valid=driving.filter(x=>x.until?x.until>=today:x.term==='無期限')
   const state=valid.length?'valid':!driving.length?'missing':driving.some(x=>!x.until)?'unknown':'expired'
   counts[state]++
   const seen=new Set()
   for(const {name} of valid){
     const text=norm(name)
     seen.add(/原動機付自転車|原付/.test(text)?'moped':/二輪|自動バイク/.test(text)?'motorcycle':
       /特殊|けん引|牽引/.test(text)?'other':/自動車|普通免許|普通一種|普通二種|中型|大型/.test(text)?'car':'other')
   }
   for(const type of seen)types[type]++
 }
 return {company,today,total:members.length,counts,types}
}
export function vehiclePermissions(w,all,me,today,gender=''){
 if(me.desk==='boss'){
   const rows=vehicleRegister(w,all,today)
   return {vehicleRegister:rows,drivingStats:drivingStats(rows,orgInfo(w.portal,'provider').name,today)}
 }
 if(me.desk==='client'){
   const inbox=[]
   for(const member of vehicleRegister(w,all,today,'',true)){
     if(gender&&(member.gender||unrecorded)!==gender)continue
     const requests=[]
     for(const row of member.requests){
       if(!clientMatches(w,row))continue
       const {id,title,maker,model,number,location,destination}=row
       const vehicle={id,title,maker,model,number,location,destination,hasClient:true,
         from:row.from,through:row.through,substitute:row.substitute,size:row.size}
       for(const review of [row,row.parking]){
         if(!review?.application||review.client==='対象外')continue
         const {application,client,clientDate,provider,providerDate,applied,result}=review
         const detail=review===row?{clientPolicy:row.clientPolicy}:{category:'parking',clientLot:review.clientLot}
         requests.push({...vehicle,...detail,history:review.history.filter(x=>x.side!=='provider'),application,client,clientDate,provider,providerDate,applied,result})
       }
     }
     if(requests.length){
       const {number,name,role,occupation,providerName,freelance}=member
       inbox.push({number,name,role,occupation,providerName,freelance,requests})
     }
   }
   return {vehicleInbox:inbox}
 }
 if(!['engineer','sales','freelance'].includes(me.desk))return {}
 const [member]=vehicleRegister(w,all,today,me.key)
 const permits=(member?.requests||[]).map(r=>{
   const {unit,provider,client,providerDate,clientDate,applied,result,updated,application}=r
   return {unit,provider,client,providerDate,clientDate,applied,result,updated,application,history:r.history,from:r.from,through:r.through,expired:r.expired,parking:r.parking}
 })
 return {vehiclePermits:permits,canApplyVehicle:!!member}
}

export function applyVehicle(w,me,all,data,today,{allowed,check},parking=false){
 allowed(['engineer','sales','freelance'].includes(me.desk))
 const [member]=vehicleRegister(w,all,today,me.key)
 allowed(member)
 const row=member.requests.find(r=>r.id===data.kind&&r.index===data.index)
 check(row,'通勤を希望する車両を選んでください。')
 if(member.freelance)check(row.hasClient,'通勤先を選択してください。')
 check(!row.expired,'利用期間が終了しました。契約先または代車の期間を確認してください。')
 check(!row.through||row.from<=row.through,'契約期間内の利用日を指定してください。')
 const current=parking?row.parking:row
 check(current,'この車両は駐輪・駐車許可申請の対象ではありません。')
 const retry=!!current.application
 check(!retry||['不許可','差し戻し','取消'].includes(current.result),'この車両は申請済みです。',409)
 const history=[...current.history,{side:'owner',date:today,action:retry?'再申請':'申請'}].slice(-50)
 const state={scope:row.scope,application:crypto.randomUUID(),applied:today,updated:today,history}
 for(const side of ['provider','client']){
   const keep=retry&&current[side]==='許可済み'
   state[side]=current[side]==='対象外'?'対象外':keep?'許可済み':'申請中'
   state[side+'Date']=keep?current[side+'Date']:''
 }
 if(parking){
   const store=w.portal.parkingReviews??={}
   store[row.ref]={...state,kind:row.id,host:row.host,clientOnly:member.freelance}
 }else{
   const store=w.portal.vehicleReviews??={}
   store[row.ref]=state
 }
}

export function decideVehicle(w,me,all,data,today,{allowed,check},parking=false){
 const side=me.desk==='boss'?'provider':me.desk==='client'?'client':''
 allowed(side&&Object.keys(data).every(key=>['application','decision','reason'].includes(key)))
 check(typeof data.application==='string'&&!!data.application&&['許可','不許可','差し戻し','取消','利用停止','停止解除'].includes(data.decision),'申請と判定を確認してください。')
 const current=r=>parking?r.parking:r
 const row=vehicleRegister(w,all,today,'',side==='client').flatMap(m=>m.requests).find(r=>current(r)?.application===data.application)
 allowed(row&&(side==='provider'||clientMatches(w,row))&&current(row)[side]!=='対象外')
 const decision=data.decision,reason=data.reason??''
 const before=decision==='停止解除'?'利用停止':['取消','利用停止'].includes(decision)?'許可済み':'申請中'
 check(current(row)[side]===before,'申請の状態が変わりました。最新の内容を確認してください。',409)
 check(typeof reason==='string'&&reason.length<=240&&!/[\u0000-\u001f]/.test(reason)&&(['許可','不許可'].includes(decision)||reason.trim()),'理由を240文字以内で入力してください。')
 if(parking&&['許可','停止解除'].includes(decision))check(!sizeIssue(row,row[side+'Facility']),'車両寸法を確認してください。駐車場の上限を超えています。')
 const review=(parking?w.portal.parkingReviews:w.portal.vehicleReviews)[row.ref]
 review[side]=['許可','停止解除'].includes(decision)?'許可済み':decision
 review.history=[...(review.history||[]),{side,date:today,action:decision,reason:reason.trim()}].slice(-50)
 if(['利用停止','取消'].includes(decision))for(const pass of w.portal.vehiclePasses||[]){
   if(pass.application===row.application||pass.parking===row.parking?.application&&pass.parking)pass.closed=today
 }
 review[side+'Date']=today
 review.updated=today
}

export function sizeIssue(row,lot){
 return ['length','width','height'].some((k,i)=>lot?.[k]&&row.size[i]>lot[k])
}
