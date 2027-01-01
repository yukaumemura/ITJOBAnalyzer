import {routeFare} from './route-fares.js'

const labels={fee:'片道運賃',pass:'1か月定期代',km:'片道距離',minutes:'所要時間'}
const path=['from','to','operator','line','by']
const field=(row,k)=>row.querySelector('[name$="-'+k+'"]')
const fields=row=>Object.fromEntries(path.map(k=>[k,field(row,k).value.trim()]))
// Keep a previously saved service number only for its original journey.
export const journeyKey=item=>JSON.stringify(path.map(k=>(item[k]??'').trim()))
export const savedFlight=(row,item)=>row.dataset?.flight&&row.dataset.flightJourney===journeyKey(item)?row.dataset.flight:''
const mark=row=>journeyKey(fields(row))
const complete=v=>!!(v.from&&v.to)
const applied=new WeakMap()
const pending=new WeakMap()
const last=new WeakMap()
function status(row,message,info=false){
 const box=row.closest('.eg-trip-card').querySelector('[data-fare-status]')
 if(!box)return
 if(!message&&last.get(box)!==row)return
 last.set(box,row)
 box.hidden=!message
 box.textContent=message?'№'+(row.sectionRowIndex+1)+'　'+message:''
 if(info){
   const link=document.createElement('a')
   link.textContent='収録範囲・出典'
   link.href='/transit/credits.html#fare'
   link.target='_blank'
   link.rel='noopener'
   box.append('　',link)
 }
}
export function editFare(event){
 const name=event.target.name||''
 const key=name.match(/^(?:routes|interviewLegs)-\d+-(\w+)$/)?.[1]
 if(!key)return
 const row=event.target.closest('tr')
 const assigned=applied.get(row)
 if(path.includes(key)){
   pending.delete(row)
   if(assigned){
     const walking=key==='by'&&event.target.value==='徒歩'
     for(const [k,v] of Object.entries(assigned)){
       if(walking&&k==='trip')continue
       if(field(row,k).value===v)field(row,k).value=''
     }
   }
   applied.delete(row)
   status(row,'')
 }else{
   const changed=pending.get(row)?.changed
   changed?.add(key)
   if(key==='trip')changed?.add('fee')
   if(key==='fee')changed?.add('trip')
   if(assigned)delete assigned[key]
   if(!changed)status(row,'')
 }
}
export function setEndpoint(row,key,name,service){
 const before=fields(row)
 field(row,key).value=name
 for(const k of ['operator','line'])field(row,k).value=service[k]
 // A stop can be the end of a walk. Keep the leg's walking
 // time and trip selection even when the user replaces an existing stop.
 if(before.by==='徒歩'&&(row.dataset.segment==='interviewLegs'||service.by==='バス')){
   field(row,'fee').value=''
   if(row.dataset.segment==='routes')field(row,'pass').value=''
   applied.delete(row)
   return
 }
 field(row,'by').value=service.by
 if(complete(before)&&journeyKey(before)!==mark(row)){
   // Amounts on the previous journey must not be counted on a different one.
   for(const k of [...Object.keys(labels),'hours','trip']){
     const el=field(row,k)
     if(el)el.value=''
   }
   applied.delete(row)
 }
}
export async function fillFare(row,profile,dirty){
 const journey=fields(row)
 const interview=row.dataset.segment==='interviewLegs'
 const keys=interview?['fee']:['fee','pass','km']
 const task={key:mark(row),changed:new Set()}
 pending.set(row,task)
 if(!complete(journey)||journey.by==='徒歩'){
   pending.delete(row)
   status(row,'')
   return
 }
 status(row,'区間の運賃を確認中…')
 const quote=await routeFare({...journey,flight:savedFlight(row,journey)},profile)
 if(!row.isConnected||pending.get(row)!==task||mark(row)!==task.key)return
 pending.delete(row)
 const entered=[],missing=[],automatic=applied.get(row)||{}
 const put=(k,v)=>{
   field(row,k).value=v
   automatic[k]=field(row,k).value
 }
 for(const k of keys){
   if(task.changed.has(k)||field(row,k).value!=='')continue
   if(quote[k]==null){missing.push(labels[k]);continue}
   if(k==='fee'){
     const trip=field(row,'trip').value
     if(!trip)put('trip','往復')
   }
   put(k,quote[k])
   entered.push(labels[k])
 }
 if(!task.changed.has('hours')&&!task.changed.has('minutes')&&
   field(row,'hours')?.value===''&&field(row,'minutes').value===''){
   if(quote.minutes!=null){
     put('hours',Math.floor(quote.minutes/60))
     put('minutes',quote.minutes%60)
     entered.push('移動時間')
   }else missing.push('移動時間')
 }
 applied.set(row,automatic)
 if(entered.length)dirty()
 const notes=[]
 if(entered.length){
   const source=[quote.source,quote.saved?'保存済みの同一区間':''].filter(Boolean).join('・')
   notes.push(entered.join('・')+'を反映しました。')
   if(source)notes.push(source+'。')
   if(quote.detail&&(!interview||entered.includes('移動時間')))notes.push(quote.detail+'。')
 }
 if(missing.length){
   if(journey.by==='飛行機')notes.push('航空券は搭乗便の金額をご確認ください。')
   else if(quote.detail&&!quote.source)notes.push(quote.detail+'。')
   notes.push(missing.join('・')+'は必要に応じて手入力してください。')
 }
 if(!notes.length)notes.push('入力済みの値を保持しました。')
 status(row,notes.join(''),true)
}
