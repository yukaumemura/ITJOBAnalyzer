import {lotFields,operationsFields,forKind,lotLabel} from '../public/vehicle-model.js'
import {weekday} from '../public/calendar-model.js'
import {vehicles,vehicleAngles,extraKeys,unitList,policyKeys,decisions,parkingPlace,facilityStates,facilityPermits,parkingOptions,availability,insuranceDates,dimensions,measurement} from '../public/vehicle-model.js'
import {norm} from '../public/work-model.js'
import {orgInfo,organizationScope} from './business.mjs'

// Older records may still include school preferences. Never infer a work request
// or a moped permission from those values or from the motorcycle policy.
const workRules=(rules={})=>Object.fromEntries([...policyKeys,'parking'].filter(k=>rules[k]).map(k=>[k,rules[k]]))

// Parking is a site condition, independent of the decision on a person's commute.
function readParking(input,check){
 const parking={}
 check(input&&typeof input==='object'&&!Array.isArray(input),'駐輪場・駐車場の設定を確認してください。')
 for(const [id,place] of Object.entries(input)){
   check(vehicles.some(([key])=>key===id)&&place&&facilityStates.includes(place.state),'駐輪場・駐車場の有無を確認してください。')
   if(place.state==='未設定')continue
   if(place.state==='なし'){
     parking[id]={state:'なし'}
     continue
   }
   const name=place.name??'',permit=place.permit??'未設定'
   check(typeof name==='string'&&name.length<=120&&!/[\u0000-\u001f\u007f]/.test(name),'駐輪場・駐車場名は120文字以内で入力してください。')
   check(facilityPermits.includes(permit),'駐輪・駐車の許可申請の要否を確認してください。')
   const lot=parking[id]={state:'あり',name:name.trim(),permit}
   for(const [field,label] of lotFields){
     const raw=place[field]
     if(raw==null||raw==='')continue
     const value=String(raw).normalize('NFKC')
     check(['string','number'].includes(typeof raw)&&/^\d{1,8}$/.test(value)&&(+value>0||['fee','share'].includes(field)),label+'を整数で入力してください。')
     lot[field]=+value
   }
   check((lot.share||0)<=(lot.fee||0),'会社負担額は月額料金以内で入力してください。')
   for(const [other,entry] of Object.entries(parking))if(norm(lotLabel(lot,id))===norm(lotLabel(entry,other)))
     check(lot.capacity===entry.capacity,'同じ駐車場・駐輪場の収容台数を統一してください。')
 }
 return parking
}
export function vehicleView(saved={}){
 const view={...saved}
 for(const [id] of vehicles){
   delete view[id+'School']
   if(!view[id+'Work'])continue
   const ref=id+'Ref',extra=extraKeys[id]
   view[ref]??='legacy-'+id+'-0'
   if(view[extra])view[extra]=view[extra].map((v,i)=>({...v,[ref]:v[ref]||'legacy-'+id+'-'+(i+1)}))
 }
 return view
}
const companyRules=(p,host)=>host&&p.vehicleRules?.clients?.find(c=>norm(c.company)===norm(host))?.rules||{}

export function policyView(w,desk){
 const {scope,company,targets}=organizationScope(w,desk)
 if(!scope)return
 const names=scope==='provider'||company?[company]:targets
 return {scope,companies:names.map(name=>({
   company:name,rules:workRules(scope==='provider'?w.portal.vehicleRules?.provider:companyRules(w.portal,name))
 }))}
}

export function savePolicy(w,me,data,{allowed,check}){
 const policy=policyView(w,me.desk)
 allowed(policy&&data.scope===policy.scope)
 const rows=data.companies
 check(Array.isArray(rows)&&rows.length>0&&rows.length<=policy.companies.length)
 const seen=new Set()
 const updates=rows.map(row=>{
   allowed(row&&policy.companies.some(c=>c.company===row.company))
   check(!seen.has(row.company))
   seen.add(row.company)
   const rules={}
   for(const key of policyKeys){
     const value=row.rules?.[key]
     check(decisions.includes(value),'すべての乗り物の利用条件を確認してください。')
     rules[key]=value
   }
   // Keep existing parking data when an older form only submits commuting rules.
   const previous=policy.companies.find(c=>c.company===row.company).rules
   const parking=row.rules.parking===undefined?previous.parking:readParking(row.rules.parking,check)
   if(parking&&Object.keys(parking).length)rules.parking=parking
   return {company:row.company,rules}
 })
 // A changed facility or set of reviewers needs a new parking application.
 // Do not let an old decision reappear when the setting is changed back.
 for(const update of updates){
   const old=policy.companies.find(c=>c.company===update.company).rules
   for(const [ref,review] of Object.entries(w.portal.parkingReviews||{})){
     if(policy.scope==='provider'&&review.clientOnly)continue
     if(policy.scope==='client'&&norm(review.host)!==norm(update.company))continue
     if(parkingPlace(old,review.kind)!==parkingPlace(update.rules,review.kind))delete w.portal.parkingReviews[ref]
   }
 }
 const store=w.portal.vehicleRules??={}
 if(policy.scope==='provider')store.provider=updates[0].rules
 else{
   const other=(store.clients||[]).filter(c=>!updates.some(u=>norm(u.company)===norm(c.company)))
   store.clients=[...other,...updates]
 }
}

// The active assignment takes precedence over self-entered contract information.
export function travelRules(w,person,today){
 const p=w.portal,contract=p.engineerProfiles?.[person.id]?.contract
 const placement=w.placements.find(x=>x.person===person.id&&!x.closed&&x.start<=today&&x.end>=today)
 const active=contract&&(!contract.start||contract.start<=today)&&(!contract.end||contract.end>=today)
 const job=placement&&w.jobs.find(j=>j.id===placement.job)
 const host=placement?job?.client:active?contract.host:''
 const ownOffice=!!(!placement&&active&&contract.mode==='自社勤務'&&!host)
 return {employer:orgInfo(p,'provider').name||contract?.employer||person.agency||'',host:host||'',site:job?.site||'',ownOffice,
   provider:workRules(p.vehicleRules?.provider),client:workRules(companyRules(p,host))}
}

export function salesRules(w,rep,host=''){
 const p=w.portal,company=orgInfo(p,'provider').name
 const employer=rep.office?.company||company
 const own=!employer||employer==='自社'||norm(employer)===norm(company)
 const clients=own?[...new Set(w.jobs.filter(j=>j.owner===rep.name&&j.client).map(j=>j.client))]:[]
 const choices=clients.map(name=>({name,rules:workRules(companyRules(p,name))}))
 const target=choices.find(x=>x.name===host)
 return {employer,site:target?'':rep.office?.branch||'',host:target?.name||'',choices,
   provider:own?workRules(p.vehicleRules?.provider):{},client:target?.rules||Object.fromEntries(policyKeys.map(key=>[key,'対象外']))}
}

// Direct contracts have no agency. Only the registered client can receive an application.
export function freelanceRules(w,host=''){
 const p=w.portal,name=orgInfo(p,'client').name
 const choices=name?[{name,rules:workRules(companyRules(p,name))}]:[]
 const target=choices.find(x=>x.name===host)
 const excluded=Object.fromEntries(policyKeys.map(key=>[key,'対象外']))
 const contracts=(p.vehicleContracts||[]).map(c=>({...c,rules:workRules(companyRules(p,c.company))}))
 return {employer:'',site:'',host:target?.name||'',choices,contracts,provider:excluded,client:target?.rules||excluded}
}

function details(id,input,check,line){
 const result={}
 for(const [key,label,type,scope,max] of operationsFields){
   if(!forKind(id,scope))continue
   const raw=input[id+key]
   if(raw==null||raw==='')continue
   check(['string','number'].includes(typeof raw))
   const value=String(raw).normalize('NFKC').trim()
   if(Array.isArray(type))check(type.includes(value),label+'を選択してください。')
   else if(type==='date')check(/^(19|20|21)\d\d-\d\d-\d\d$/.test(value)&&weekday(value),label+'を確認してください。')
   else if(type==='limit')check(value==='無制限'||/^\d{1,9}$/.test(value),label+'は数字または無制限で入力してください。')
   else check((type==='decimal'?/^\d+(\.\d{1,2})?$/:/^\d+$/).test(value)&&+value<=max&&(+value>0||['OtherCost','Toll'].includes(key)),label+'の範囲を確認してください。上限は'+max+'です。')
   result[id+key]=['integer','decimal'].includes(type)?+value:value
 }
 if(result[id+'Use']==='代車'){
   check(result[id+'From']&&result[id+'Through']>=result[id+'From'],'代車の利用開始日と終了日を確認してください。')
 }else{
   delete result[id+'From']
   delete result[id+'Through']
   delete result[id+'Use']
 }
 result[id+'Destination']=line(input[id+'Destination']??'',120)
 result[id+'Model']=line(input[id+'Model']??'',60)
 result[id+'Color']=line(input[id+'Color']??'',30)
 const parking=input[id+'Parking']??'未定'
 check(parkingOptions.includes(parking),'駐車場・駐輪場の希望を確認してください。')
 result[id+'Parking']=parking
 result[id+'Maker']=line(input[id+'Maker']??'',60)
 const readNumber=(key,label,cc=false)=>{
   const value=input[id+key]??''
   const n=['string','number'].includes(typeof value)?measurement(value,cc):null
   check(n!==null,label+(cc?'はcc単位で入力してください。':'はmm単位の正の整数で入力してください。'))
   result[id+key]=n
 }
 for(const [key,label] of dimensions)if(id==='car'||input[id+key]!=null)readNumber(key,label)
 if(id==='bicycle'){
   result.bicycleRegistration=line(input.bicycleRegistration??'',60)
   return result
 }
 result[id+'Plate']=line(input[id+'Plate']??'',40)
 readNumber('Displacement','排気量',true)
 for(const [key,label] of insuranceDates){
   const value=line(input[id+key]??'',10)
   check(!value||(/^(19|20|21)\d\d-\d\d-\d\d$/.test(value)&&weekday(value)),label+'を確認してください。')
   result[id+key]=value
 }
 return result
}

export function readVehicles(input,rules,check,line,previous={},resetPermits=false){
 previous=vehicleView(previous)
 const result={}
 for(const [id] of vehicles){
   const key=id+'Work'
   check(!input[id+'School'],'乗り物情報が更新されました。ページを再読み込みしてください。')
   check([undefined,false,true,'on'].includes(input[key]),'利用希望を確認してください。')
   const requested=input[key]===true||input[key]==='on'
   check(!requested||rules.contracts?.length||availability(rules.provider[key],rules.client[key])!=='利用不可','利用できない乗り物が選択されています。利用条件を確認してください。')
   result[key]=requested
   // Keep details from a school-only registration until the owner opts in.
   if(!requested&&(previous[key]||previous[id+'Model']===undefined))continue
   const source=requested?input:previous
   const extra=source[extraKeys[id]]??[]
   check(Array.isArray(extra),'乗り物の登録内容を確認してください。')
   const previousUnits=unitList(previous,id)
   const seen=new Set(),usedPhotos=new Set()
   const records=[source,...extra].map((unit,index)=>{
     check(unit&&typeof unit==='object'&&!Array.isArray(unit),'乗り物の登録内容を確認してください。')
     const record=details(id,unit,check,line)
     if(unit[id+'Contract']){
       const contract=rules.contracts?.find(c=>c.id===unit[id+'Contract'])
       check(contract,'契約先を確認してください。')
       check(contract.rules[key]!=='不可','この契約先では選んだ乗り物を利用できません。')
       record[id+'Contract']=contract.id
     }else if(requested&&rules.contracts?.length){
       check(availability(rules.provider[key],rules.client[key])!=='利用不可','選択中の通勤先では利用できません。車両別の契約先を指定してください。')
     }
     const ref=id+'Ref'
     // Keep a permit on its original vehicle across column deletions.
     const old=unit[ref]?previousUnits.find(v=>v[ref]===unit[ref]):unit[ref]===''?undefined:previousUnits[index]
     if(old&&!usedPhotos.has(old)){
       for(const angle of Object.keys(vehicleAngles)){
         const field=id+'Photo'+angle
         if(old[field])record[field]=old[field]
       }
       usedPhotos.add(old)
     }
     const same=(!resetPermits||record[id+'Contract'])&&old&&['Model','Maker','Plate','Registration','Displacement','Destination','Use','From','Through','Contract'].every(k=>
       String(record[id+k]??'')===String(old[id+k]??''))
     record[ref]=same&&old[ref]&&!seen.has(old[ref])?old[ref]:crypto.randomUUID()
     seen.add(record[ref])
     return record
   })
   Object.assign(result,records[0])
   result[extraKeys[id]]=records.slice(1)
 }
 return result
}
