import {saveSalesVehicles,saveFreelanceVehicles} from './vehicle-register.mjs'
import {travelRules,readVehicles,vehicleView} from './vehicles.mjs'
import {fields,trainingPeriodError,overviewFields,careerDetails,projectLimit,projectMeta,projectPeriodError,sheetActions,transportOperator,buildingDetails,isHouse,contactFullName,sharedEmergency,addressDigits,addressLineLimit,legacyHomeFields,employed,schoolRows,graduationYearError,splitDuration,interviewLegForEntry,savedCommuteRoutes} from '../public/engineer-model.js'
import {norm} from '../public/work-model.js'

function check(condition,message,code=400){
 if(!condition)throw Object.assign(Error(message),{code})
}
function line(value,max=150,required=false){
 check(typeof value==='string'&&value.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(value),'入力形式と文字数をご確認ください。')
 check(!required||value.trim(),'必須項目を入力してください。')
 return value.trim()
}
function number(value,min,max,precision=1){
 check(typeof value==='number'||typeof value==='string'&&/^\d+(\.\d{1,2})?$/.test(value),'数値を確認してください。')
 const n=Number(value)
 check(Number.isFinite(n)&&n>=min&&n<=max&&Math.abs(n/precision-Math.round(n/precision))<1e-6,'数値が範囲外です。')
 return n
}
function parse(group,input,previous){
 check(input&&typeof input==='object'&&!Array.isArray(input),'項目を確認してください。')
 return Object.fromEntries(Object.entries(fields[group]).map(([k,[label,type,min,max,step]])=>{
   const value=input[k]??''
   if(type==='checkbox')return [k,value===true||value==='on']
   if(type==='number'&&value!=='')return [k,number(value,min,max,step)]
   if(group==='trainingSchools'&&type==='textarea'){
     check(typeof value==='string',label+'を確認してください。')
     const text=value.replace(/\r\n?/g,'\n')
     line(text.replaceAll('\n',' '),max)
     return [k,text.trim()]
   }
   let s=line(value,type==='addressLine'?addressLineLimit:type==='email'?254:150)
   if(type==='zip'||type==='tel')s=s.normalize('NFKC').replace(/[ー−‐‑‒–—]/g,'-').replace(/\s+/g,'')
   if(type==='zip')s=s.replace(/^〒/,'')
   if(group==='address'&&/^(?:street|homeStreet|emergencyStreet|room|homeRoom|emergencyRoom)$/.test(k)&&/^[0-9０-９]+$/.test(s))s=addressDigits(s)
   if(s){
     const error=label+'を確認してください。'
     if(Array.isArray(type)){
       // An existing free-text relationship may be retained, never supplied as a new option.
       const retained=group==='address'&&k==='emergencyRelation'&&s===previous?.emergencyRelation
       check(type.includes(s)||retained,error)
     }
     if(type==='month')check(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(s),error)
     if(group==='basic'&&k==='birth'&&s.length===7){
       check(/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(s),error)
     }else if(type==='date'||type==='datetime-local'){
       // Existing interview dates may have no time. Local times are kept verbatim.
       const day=s.slice(0,10)
       check(/^(19|20|21)\d\d-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day),error)
       check(s===day||type==='datetime-local'&&/^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(s.slice(10)),error)
     }
     if(type==='email')check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s),error)
     if(type==='tel')check(/^[0-9+() -]{6,25}$/.test(s),error)
     if(type==='zip')check(/^\d{3}-?\d{4}$/.test(s),error)
   }
   return [k,s]
 }))
}

// The old residence kept the entire building/room in 'room'. Never split a
// building name on trailing digits (e.g. 第2ビル202). Keep ambiguous text intact.
function residenceFields(data){
 if(Object.hasOwn(data,'buildingName')||typeof data.room!=='string')return data
 const text=data.room.trim()
 if(/^[0-9０-９]+(?:号室)?$/.test(text))return {...data,buildingName:''}
 const explicit=text.match(/^(.+?)\s+([0-9０-９]+号室)$/u)
 if(explicit)return {...data,buildingName:explicit[1],room:explicit[2]}
 return {...data,buildingName:data.room,room:''}
}
// Older versions called a detached home 一軒家. Ignore any stale apartment
// details, including fields an old client sent or a compatibility path restored.
function normalizeBuildingDetails(data){
 for(const [key,type] of Object.entries(buildingDetails)){
   if(isHouse(data[type])){
     data[type]='一戸建て'
     data[key]=''
   }
 }
}
function parseAddress(input,previous){
 if(!input||typeof input!=='object'||Array.isArray(input))return parse('address',input)
 const data={...residenceFields(input)}
 // An older tab cannot edit the separate building field. Keep the saved name.
 if(previous&&Object.hasOwn(previous,'buildingName')&&!Object.hasOwn(input,'buildingName')){
   if(!data.buildingName||data.buildingName!==previous.buildingName){
     data.buildingName=previous.buildingName
     data.room=input.room??previous.room
   }
 }
 const linked=data.same===true||data.same==='on'
 const legacy=!Object.keys(legacyHomeFields).some(key=>Object.hasOwn(data,key))
 // Older forms left out the family fields when linked, and had no emergency column.
 if(legacy&&linked){
   for(const [home,current] of Object.entries(legacyHomeFields))data[home]=data[current]
 }
 if(previous){
   for(const key of Object.keys(fields.address)){
     if((key.startsWith('emergency')||key==='homeType'||key==='homeAza'||key==='aza')&&!Object.hasOwn(data,key))data[key]=previous[key]
   }
 }
 // Disabled inputs never override an independent entry. Keep the last saved
 // values so the owner can unlink after reloading without re-entering them.
 if(data.emergencySame===true||data.emergencySame==='on'){
   for(const key of Object.keys(sharedEmergency))data[key]=previous?.[key]??''
 }
 const currentOnly=[...Object.values(legacyHomeFields),'moved']
 if(linked)for(const key of currentOnly)delete data[key]
 normalizeBuildingDetails(data)
 const item=parse('address',data,previous)
 // Keep pre-existing dates in storage only. Never copy or update them from this form.
 for(const key of ['homeMoved','emergencyMoved']){
   if(previous&&Object.hasOwn(previous,key))item[key]=previous[key]
 }
 if(!item.emergencySame)delete item.emergencySame
 if(linked)for(const key of currentOnly)delete item[key]
 return item
}

// Keep addresses out of public work profiles, rosters, team totals and staff files.
// The sales key is a stable representative ID, independent of name and branch.
const separateAddress=desk=>desk==='freelance'||desk==='sales'
function addressFields(data,name){
 const result=Object.fromEntries(Object.entries(residenceFields(data||{})).filter(([key])=>Object.hasOwn(fields.address,key)))
 normalizeBuildingDetails(result)
 if(name)result.contactName=name
 if(result.emergencySame){
   const separate={}
   for(const [key,source] of Object.entries(sharedEmergency)){
     separate[key]=result[key]??''
     result[key]=result[source]??''
   }
   result.separateEmergency=separate
 }
 return result
}
export function memberAddressView(portal,me){
 if(separateAddress(me.desk))return addressFields(portal.memberAddresses?.[me.key],me.name)
}

// Only project the selected employee's private sections. These never enter the staff directory.
export function engineerView(w,person,today){
 const data=w.portal.engineerProfiles?.[person.id]||{}
 const current=w.placements.find(p=>p.person===person.id&&!p.closed&&p.start<=today&&p.end>=today)
 const job=current&&w.jobs.find(j=>j.id===current.job)
 const scout=data.scout||'受け付けない'
 const basic={display:person.name,role:person.role||'',status:current?'就業中':fields.basic.status[1].includes(person.status)?person.status:'',sharing:'非公開',...data.basic,scout}
 const result={
   basic,
   address:addressFields(data.address,contactFullName(basic)),
   vehicles:vehicleView(data.vehicles),travelRules:travelRules(w,person,today),
   interviewVisit:data.interviewVisit||{},interviewLegs:(data.interviewLegs||[]).map(interviewLegForEntry),
   stops:data.stops||[],routes:savedCommuteRoutes(data),commuteBudget:{days:data.commuteBudget?.days??''},
   education:{judge:'自動判定',...schoolRows(data.education)[0],...data.education},careers:data.careers||[],
   contract:data.contract||{employer:person.agency||'',host:job?.client||'',start:current?.start||'',end:current?.end||'',mode:current?'労働派遣':''},
   wishes:{pref:person.area||'',limit:person.max??'',duties:person.desired||'',...data.wishes,scout},
   skills:person.skills,courses:(w.trainingLog||[]).filter(x=>x.person===person.id)
 }
 result.education.employment=employed(result,today)
 return result
}
function skillRow(d){
 check(d&&typeof d==='object'&&!Array.isArray(d),'スキルの内容を確認してください。')
 const name=line(d.name,60,true)
 const years=number(d.years===''?0:d.years??0,0,75)
 const months=years*12+number(d.months===''?0:d.months??0,0,11)
 check(months<=900,'経験年数は75年までです。')
 return {name,months,level:number(d.level,1,5),last:d.last?number(d.last,1970,2099):null,evidence:line(d.evidence||'')}
}
function careerRow(d,id,previous){
 const from=line(d.from,7,true),to=line(d.to||'',7)
 const valid=s=>/^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(s)
 check(valid(from)&&(!to||valid(to)&&to>=from),'在籍期間を確認してください。')
 const row={id:id||crypto.randomUUID(),from,to,company:line(d.company,150,true),role:line(d.role,150,true)}
 // An earlier client may edit an employer without knowing the project fields.
 const extra=Object.hasOwn(d,'additionalProjects')?d.additionalProjects:previous?.additionalProjects??[]
 check(Array.isArray(extra)&&extra.length<projectLimit,'1社につき案件は'+projectLimit+'件まで登録できます。')
 const first={...d}
 for(const key of projectMeta)if(!Object.hasOwn(first,key)&&previous?.[key])first[key]=previous[key]
 Object.assign(row,projectRow(first,row,0))
 const projects=extra.map((item,i)=>projectRow(item,row,i+1)).filter(item=>Object.values(item).some(Boolean))
 if(projects.length)row.additionalProjects=projects
 return row
}
function projectRow(d,career,index){
 check(d&&typeof d==='object'&&!Array.isArray(d),'担当案件を確認してください。')
 const row={}
 for(const key of projectMeta)if(Object.hasOwn(d,key))row[key]=line(d[key],key==='clientName'?150:7)
 const error=projectPeriodError(row,career)
 check(!error,(index+1)+'件目の案件の入力に誤りがあります。'+error)
 for(const key of ['industry','projectName']){
   if(Object.hasOwn(d,key))row[key]=line(d[key])
 }
 if(Object.hasOwn(d,'workMode')){
   const mode=line(d.workMode)
   check(!mode||fields.careers.workMode[1].includes(mode),'勤務形態を確認してください。')
   row.workMode=mode
 }
 for(const [key,[label,,,max]] of Object.entries(careerDetails)){
   // Older clients only provided detail. Preserve that shape for old records.
   if(key!=='detail'&&!Object.hasOwn(d,key))continue
   const value=d[key]??''
   check(typeof value==='string',label+'を確認してください。')
   const text=value.replace(/\r\n?/g,'\n')
   line(text.replaceAll('\n',' '),max)
   row[key]=text.trim()
 }
 return row
}
function saveHistory(saved,d){
 const settings=parse('education',d)
 if(settings.judge!=='手動設定')settings.employment=''
 // Older single-school forms only edit the first entry.
 const schools=d.schools===undefined?[d,...schoolRows(saved.education).slice(1)]:d.schools
 check(Array.isArray(schools)&&schools.length<=50,'学歴は50件まで登録できます。')
 settings.schools=schools.map((value,i)=>{
   const error=graduationYearError(value?.outYear)
   check(!error,error)
   const item=parse('schools',value)
   check(!item.inYear||!item.outYear||item.inYear*12+(item.inMonth||1)<=item.outYear*12+(item.outMonth||12),
     '学歴の'+(i+1)+'行目の卒業年月は入学年月以降にしてください。')
   return item
 }).filter(item=>Object.values(item).some(Boolean))
 // Old clients do not send trainingSchools. Only an explicit empty list clears it.
 const training=d.trainingSchools===undefined?saved.education?.trainingSchools||[]:d.trainingSchools
 check(Array.isArray(training)&&training.length<=50,'職業訓練校通学歴は50校まで登録できます。')
 settings.trainingSchools=training.map((value,i)=>{
   const item=parse('trainingSchools',value)
   if(!Object.values(item).some(Boolean))return null
   const prefix='職業訓練校通学歴の'+(i+1)+'校目の'
   check(item.school,prefix+'職業訓練校名を入力してください。')
   const error=trainingPeriodError(item)
   check(!error,prefix+error)
   return item
 }).filter(Boolean)
 if(d.careers!==undefined){
   check(Array.isArray(d.careers)&&d.careers.length<=50,'職務経歴は50件まで登録できます。')
   const existing=new Map((saved.careers||[]).map(c=>[c.id,c]))
   saved.careers=d.careers.map(value=>{
     check(value&&typeof value==='object'&&!Array.isArray(value),'職務経歴を確認してください。')
     const previous=existing.get(value.id)
     check(!value.id||existing.delete(value.id),'職務経歴を再読み込みしてください。')
     return careerRow(value,value.id,previous)
   })
 }
 saved.education=settings
}
function parseTimedRow(kind,value){
 check(value&&typeof value==='object'&&!Array.isArray(value),'交通機関を確認してください。')
 if(!Object.hasOwn(value,'hours')&&value.minutes!=null&&value.minutes!=='')number(value.minutes,0,10080)
 const {hours,minutes,...item}=parse(kind,splitDuration(value))
 if(kind==='stops'&&value.pref!=null)item.pref=number(value.pref,1,47)
 const total=hours===''&&minutes===''?'':Number(hours)*60+Number(minutes)
 check(total<=10080,'片道の所要時間は168時間以内にしてください。')
 return {...item,minutes:total}
}
function checkBasic(item,today){
 check(!item.birth||item.birth<=today,'生年月日は本日以前を指定してください。')
 check(item.display||item.family||item.given,'表示名または氏名を入力してください。')
 if(!item.display)item.display=[item.family,item.given].filter(Boolean).join(' ')
}
function checkContract(item){
 check(!item.start||!item.end||item.start<=item.end,'契約終了日は開始日以降にしてください。')
}
// Validate both sections before writing either. Preserve private fields and
// leave the staffing register and company-managed contract untouched.
function updateOverview(saved,current,patch,today){
 const keys=Object.keys(patch??{})
 check(patch&&typeof patch==='object'&&!Array.isArray(patch)&&keys.every(k=>Object.values(overviewFields).some(list=>list.includes(k))),'基本情報の項目を確認してください。')
 const updates={}
 for(const [section,allowed] of Object.entries(overviewFields)){
   const changes=keys.filter(k=>allowed.includes(k))
   if(!changes.length)continue
   const item=parse(section,{...current[section],...Object.fromEntries(changes.map(k=>[k,patch[k]]))})
   if(section==='basic'){
     checkBasic(item,today)
     // Keep defaults dynamic for fields the member has not touched.
     updates.basic={...saved.basic,...Object.fromEntries(changes.map(k=>[k,item[k]]))}
   }else{
     checkContract(item)
     updates.contract=item
   }
 }
 Object.assign(saved,updates)
}
export function changeEngineer(w,me,action,id,d,today){
 // Self-reported fields are private. Do not populate or overwrite the staffing register.
 if(action==='engineerSection'&&id==='basic'&&me.desk==='freelance'){
   check(d&&Object.keys(d).every(key=>['birth','gender'].includes(key)),'本人基本情報の項目を確認してください。',403)
   const {birth,gender}=parse('basic',{...w.portal.freelanceBasic,...d})
   check(!birth||birth<=today,'生年月日は本日以前を指定してください。')
   w.portal.freelanceBasic={birth,gender}
   return
 }
 if(action==='engineerSection'&&id==='vehicles'&&me.desk==='freelance')return saveFreelanceVehicles(w,me,d,check,line)
 if(action==='engineerSection'&&id==='vehicles'&&me.desk==='sales')return saveSalesVehicles(w,me,d,today,check,line)
 if(action==='engineerSection'&&id==='address'&&separateAddress(me.desk)){
   const addresses=w.portal.memberAddresses??={}
   addresses[me.key]=parseAddress(d,addresses[me.key])
   return
 }
 check(me.desk==='engineer','派遣元所属社員の専用項目です。',403)
 const person=w.people.find(p=>'e:'+p.id===me.key)
 check(person,'対象の社員が見つかりません。',403)
 if(action==='engineerSection'&&id==='skills'){
   check(Array.isArray(d?.skills)&&d.skills.length<=50,'スキルは50件まで登録できます。')
   const names=new Set()
   // Validate the entire table before replacing the employee's shared skill sheet.
   person.skills=d.skills.map(value=>{
     const row=skillRow(value),key=norm(row.name)
     check(!names.has(key),'同じスキル名が複数あります。入力内容を確認してください。')
     names.add(key)
     return row
   })
   return
 }
 const profiles=w.portal.engineerProfiles??={}
 const saved=profiles[person.id]??={}
 if(action==='engineerSection'&&id==='vehicles'){
   saved.vehicles=readVehicles(d,travelRules(w,person,today),check,line,saved.vehicles)
   return
 }
 if(action==='engineerSection'){
   if(id==='overview')return updateOverview(saved,engineerView(w,person,today),d,today)
   check(['address','education','basic','contract','wishes'].includes(id),'対象画面を確認してください。')
   if(id==='education')return saveHistory(saved,d)
   const item=id==='address'?parseAddress(d,saved.address):parse(id,d)
   if(id==='basic'){
     if(!Object.hasOwn(d,'gender'))item.gender=saved.basic?.gender||''
     if(!Object.hasOwn(d,'role'))item.role=saved.basic?.role??person.role??''
     checkBasic(item,today)
   }
   if(id==='contract')checkContract(item)
   if(id==='wishes'||id==='basic'){
     saved.scout=item.scout||'受け付けない'
     delete item.scout
   }
   saved[id]=item
   return
 }
 if(action==='engineerCommute'){
   const rows=kind=>{
     check(Array.isArray(d[kind])&&d[kind].length<=30,'各30件まで登録できます。')
     return d[kind].map(value=>{
       const input=kind==='interviewLegs'?interviewLegForEntry(value):value
       const row=kind==='interviewLegs'?parse(kind,input):parseTimedRow(kind,input)
       row.operator=transportOperator(row.operator)
       if(kind==='routes'&&row.by==='徒歩')row.pass=row.fee=''
       if(kind==='interviewLegs'){
         check(row.hours*60+Number(row.minutes)<=10080,'移動時間は168時間以内で入力してください。')
         if(row.by==='徒歩')row.fee=''
       }
       if((kind==='interviewLegs'||kind==='routes')&&row.trip==='往復'&&row.fee!==''&&input.roundTripTotal===true)row.roundTripTotal=true
       check(kind==='stops'?row.name:row.from&&row.to,kind==='stops'?'駅・バス停・空港・港の名称を入力してください。':'出発地と到着地を入力してください。')
       return row
     })
   }
   // Slot numbers refer to the saved list at the request revision, not the current display order.
   const kind=Object.keys(sheetActions).find(key=>sheetActions[key]===id)
   if(kind){
     const previous=kind==='routes'?savedCommuteRoutes(saved):saved[kind]||[]
     const next=previous.slice(),seen=new Set()
     const updates=rows(kind)
     check(updates.length>0,'更新する行を選択してください。')
     updates.forEach((row,i)=>{
       const slot=d[kind][i].slot
       if(slot===null)next.push(row)
       else{
         check(Number.isInteger(slot)&&slot>=0&&slot<previous.length&&!seen.has(slot),'選択した行を確認してください。')
         seen.add(slot)
         next[slot]=row
       }
     })
     check(next.length<=30,'30件を超えます。行を削除した場合は「変更を保存」で全体を保存してください。')
     saved[kind]=next
     if(kind==='routes')saved.commuteTripVersion=2
     return
   }
   // Only replace the page being saved. Older clients still send the combined form.
   if(d.scope==='monthly'){
     Object.assign(saved,{routes:rows('routes'),commuteTripVersion:2,commuteBudget:parse('commuteBudget',d.commuteBudget)})
     return
   }
   if(d.scope==='stops'){
     saved.stops=rows('stops')
     return
   }
   if(d.scope==='interview'){
     // Previously the interview form also owned the nearest stops.
     Object.assign(saved,{...(d.stops!==undefined&&{stops:rows('stops')}),interviewLegs:rows('interviewLegs'),interviewVisit:parse('interviewVisit',d.interviewVisit)})
     return
   }
   const stops=rows('stops'),routes=rows('routes')
   const commuteBudget=d.commuteBudget===undefined?saved.commuteBudget:parse('commuteBudget',d.commuteBudget)
   const interviewVisit=d.interviewVisit===undefined?saved.interviewVisit:parse('interviewVisit',d.interviewVisit)
   const interviewLegs=d.interviewLegs===undefined?saved.interviewLegs:rows('interviewLegs')
   Object.assign(saved,{stops,routes,commuteTripVersion:2,commuteBudget,interviewVisit,interviewLegs})
   return
 }
 const skill=['engineerSkill','engineerSkillRemove'].includes(action)
 check(skill||['engineerCareer','engineerCareerRemove'].includes(action),'対象の操作を確認してください。')
 const list=skill?person.skills:(saved.careers??=[])
 const index=id?list.findIndex(v=>(skill?v.name:v.id)===id):-1
 check(!id||index>=0,'対象が見つかりません。',404)
 if(action.endsWith('Remove')){
   check(index>=0,'削除する項目を選んでください。')
   list.splice(index,1)
   return
 }
 check(index>=0||list.length<50,'50件まで登録できます。')
 let row
 if(skill){
   row=skillRow(d)
   check(!list.some((s,i)=>i!==index&&norm(s.name)===norm(row.name)),'すでに登録済みのスキルです。')
 }else{
   row=careerRow(d,id,list[index])
 }
 if(index>=0)list[index]=row
 else list.unshift(row)
}

