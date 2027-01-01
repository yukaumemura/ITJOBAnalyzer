import {fields,splitDuration,sheetActions,transportOperator} from './engineer-model.js'
import {icon} from './icons.js'
import {busService} from './transit-directory.js'

// An empty subheading lets the column title span both levels.
const journeyColumns=[
 ['出発地',{from:''}],
 ['行き先交通',{operator:'事業者',line:'路線',to:'到着地'}],
 ['運賃（円）',{trip:'区分',fee:'運賃',amount:'金額'}],
 ['移動',{by:'手段',duration:'時間'}]
]
const layouts={
 stops:[
   ['交通',{type:'機関種別',operator:'事業者'}],
   ['名前',{line:'路線',name:'乗降地'}],['移動手段',{by:''}],['移動時間',{duration:''}]
 ],
 interviewLegs:journeyColumns,
 routes:journeyColumns
}
export const sheetKinds=Object.keys(layouts)
export const sheetPages={stops:'commute',interviewLegs:'interviewExpense',routes:'monthlyCommute'}
export const displayColumns=kind=>layouts[kind].flatMap(([,group])=>Object.keys(group))
// Computed amounts are display-only, including during batch edits.
export const sheetColumns=kind=>displayColumns(kind).flatMap(k=>{
 if(k==='amount')return []
 if(k==='duration')return ['hours','minutes']
 if(kind==='routes'&&k==='fee')return ['fee','pass','km']
 return [k]
})
// Do not create a new section until the picker is applied. Prefer a checked
// row, then a section still missing an endpoint, before replacing any values.
export function journeyChoices(rows,checked,limit){
 const options=rows.map(({from,to,suggestedFrom},i)=>{
   const origin=from||suggestedFrom||''
   return {label:`№${i+1}　${origin||'出発地'} → ${to||'到着地'}`,key:origin&&!to?'to':'from'}
 })
 const missing=rows.findIndex(r=>!(r.from||r.suggestedFrom)||!r.to)
 if(rows.length<limit){
   const origin=rows.at(-1)?.to
   options.push({label:`＋ 新しい区間（№${rows.length+1}）`,key:origin?'to':'from'})
 }
 const index=checked??(missing>=0?missing:Math.min(rows.length,limit-1))
 return {options,index}
}

export function sheetActionsHTML(kind,origin=''){
 const home=kind==='stops'?'':`<label class="eg-btn eg-home-origin" title="選択した行の出発地を自宅にします。行を選んでいない場合は1行目に入ります。"><input type="checkbox" data-home-origin="${kind}"${origin==='自宅'?' checked':''}>自宅</label>`
 const button=(action,title)=>`<button type="button" class="eg-btn" data-eg="${action}" data-id="${kind}" disabled>${title}</button>`
 return `<span data-sheet-selection="${kind}" role="status"></span>`+home+button('changeRows','変更')+button('updateRows','更新')
}
// Keep the previous text with its field, so renumbering cannot restore it
// to a different leg. This temporary state is never part of the saved data.
const priorOrigins=new WeakMap()
function homeOrigins(view,kind){
 const checked=view.querySelectorAll(`[data-pick-row="${kind}"]:checked`)
 if(checked.length)return Array.from(checked,box=>box.closest('tr').querySelector('[name$="-from"]'))
 return [view.querySelector(`[name="${kind}-0-from"]`)].filter(Boolean)
}
export function syncHomeOrigin(view,kind){
 const box=view.querySelector(`[data-home-origin="${kind}"]`)
 if(!box)return
 const inputs=homeOrigins(view,kind)
 for(const el of inputs)if(el.value!=='自宅')priorOrigins.delete(el)
 const n=inputs.filter(el=>el.value==='自宅').length
 box.checked=n>0&&n===inputs.length
 box.indeterminate=n>0&&n<inputs.length
}
export function setHomeOrigin(view,kind,checked,onEdit){
 for(const input of homeOrigins(view,kind)){
   if(checked){
     if(input.value==='自宅')continue
     priorOrigins.set(input,input.value)
     input.value='自宅'
   }else{
     if(input.value!=='自宅')continue
     input.value=priorOrigins.get(input)??''
     priorOrigins.delete(input)
   }
   onEdit(input)
 }
}
export function sheetHeader(kind,label){
 let cols='<colgroup><col class="eg-no"></colgroup>'
 let top=`<th scope="col" rowspan="2"><label class="eg-row-select"><input type="checkbox" data-pick-all="${kind}" aria-label="${label}の全行を選択">№</label></th>`
 let bottom=''
 for(const [title,group] of layouts[kind]){
   const keys=Object.keys(group)
   cols+='<colgroup>'+keys.map(key=>`<col data-col="${key}">`).join('')+'</colgroup>'
   if(keys.length===1&&!group[keys[0]])top+=`<th scope="col" rowspan="2">${title}</th>`
   else{
     top+=`<th scope="colgroup" colspan="${keys.length}">${title}</th>`
     bottom+=Object.values(group).map(label=>`<th scope="col">${label}</th>`).join('')
   }
 }
 return `${cols}<thead><tr>${top}</tr><tr>${bottom}</tr></thead>`
}

// Keep the station unit outside the editable text. Bus stop names can end in 駅 too.
export function stopNameText(type,name=''){
 return type==='最寄り駅'?name.replace(/駅+\s*$/u,''):name
}
export function syncStopName(input,type){
 const unit=input?.nextElementSibling
 if(!unit?.hasAttribute('data-stop-unit'))return
 const station=type==='最寄り駅'
 const value=stopNameText(type,input.value)
 if(value!==input.value)input.value=value
 if(unit.hidden===station){
   unit.textContent=station?'駅':''
   unit.hidden=!station
 }
}
// Use the same display values for the editable row and partial-save comparisons.
export function sheetEntry(kind,item){
 if(kind==='routes'||kind==='stops')item=splitDuration(item)
 if(item.operator)item={...item,operator:transportOperator(item.operator)}
 if(kind==='routes'&&item.by==='徒歩')item={...item,pass:'',fee:'',roundTripTotal:false}
 if(kind==='stops'?item.type==='最寄りバス停':item.by==='バス'){
   const {operator,line}=busService(item.operator,item.line)
   return {...item,operator,line}
 }
 return item
}
// Use the visible location (including the separate station suffix), rather
// than inferring a means of travel from the transport type.
export function interviewStopValues(stop){
 const {type,name='',operator='',line='',by='',hours='',minutes=''}=splitDuration(stop)
 const stem=stopNameText(type,name.trim())
 if(!stem)return null
 return {operator:transportOperator(operator),line,to:stem+(type==='最寄り駅'?'駅':''),by,hours:String(hours),minutes:String(minutes)}
}

// Transfers live in the interview draft. Only the source table is mounted here.
// A saved or edited leg is never reverted when a stop is deselected.
export function unchangedCopies(draft,copies=[]){
 return copies.filter(({index,after})=>draft.interviewLegs[index]&&equal('interviewLegs',after,draft.interviewLegs[index]))
}
export function bindStopTransfers({view,readStops,readLegs,drafts,refresh,limit}){
 const page=sheetPages.interviewLegs
 const original=drafts.get(page)
 const legs=readLegs()
 const slots=original?.rowSlots?.interviewLegs?.slice()??legs.map((_,i)=>i)
 const feedback=view.querySelector('[data-copy-feedback]')
 const link=view.querySelector('[data-eg="viewInterviewRoute"]')
 const copies=new Map(),created=new Set()
 const sources=()=>Array.from(view.querySelectorAll('[data-segment="stops"]'))
 const preferred=drafts.get('interviewTargets')||[]
 const ready=(v)=>v!==''&&v!=null
 function status(text){
   feedback.textContent=text
   link.hidden=!copies.size
 }
 function commit(){
   const stopCopies=Array.from(copies,([row,copy])=>({...copy,source:row.sectionRowIndex}))
   if(!copies.size&&!original&&legs.length===slots.length&&slots.every((slot,i)=>slot===i)){
     drafts.delete(page)
     return
   }
   drafts.set(page,{...original,interviewLegs:legs.slice(),rowSlots:{interviewLegs:slots.slice()},stopCopies})
 }
 if(original?.stopCopies?.length){
   const rows=sources(),stops=readStops()
   for(const copy of unchangedCopies(original,original.stopCopies)){
     const row=rows[copy.source]
     if(!row||!stops[copy.source]||JSON.stringify(interviewStopValues(stops[copy.source]))!==copy.signature)continue
     copies.set(row,copy)
     row.querySelector('[data-pick-row]').checked=true
     if(copy.before===null)created.add(copy.index)
   }
   refresh()
   status(copies.size?`面接の交通経路に ${copies.size} 件反映しています。未編集の区間はチェックを外すと取り消せます。`:'')
 }
 function release(rows){
   let undone=0
   for(const row of rows){
     const copy=copies.get(row)
     if(!copy)continue
     copies.delete(row)
     legs[copy.index]=copy.before??{}
     undone++
   }
   if(undone){
     while(created.has(legs.length-1)&&!Object.keys(legs.at(-1)).length){
       created.delete(legs.length-1)
       legs.pop()
       slots.pop()
     }
     commit()
   }
   status(undone?`未編集の面接区間 ${undone} 件のコピーを取り消しました。`:'')
 }
 function transfer(rows){
   const stops=readStops(),destinations=[],messages=[]
   let missing=0,full=0
   for(const source of rows){
     if(copies.has(source))continue
     const values=interviewStopValues(stops[source.sectionRowIndex])
     if(!values){missing++;continue}
     const available=leg=>Object.entries(values).every(([k,v])=>!ready(leg[k])||k!=='to'&&String(leg[k])===v)&&
       !(values.by==='徒歩'&&ready(leg.fee))
     let index=preferred.find(i=>legs[i]&&available(legs[i]))??legs.findIndex(available)
     if(index<0){
       if(legs.length>=limit){full++;continue}
       index=legs.length
       created.add(index)
       slots.push(null)
     }
     const leg=legs[index]||{}
     const after={...leg,...values}
     if(after.suggestedFrom){after.from=after.from||after.suggestedFrom;delete after.suggestedFrom}
     legs[index]=after
     copies.set(source,{index,signature:JSON.stringify(values),before:created.has(index)?null:leg,after})
     destinations.push(index+1)
   }
   if(destinations.length){
     commit()
     const target=destinations.length<5?'面接区間 №'+destinations.join('、')+' に':'面接区間に '+destinations.length+' 件'
     messages.push(target+'反映しました。未編集の区間はチェックを外すと取り消せます。')
   }
   if(missing)messages.push(`乗降地が空欄の ${missing} 件はコピーしていません。`)
   if(full)messages.push(`面接区間は最大 ${limit} 行です。空きがないため ${full} 件はコピーしていません。`)
   status(messages.join(' '))
 }
 view.addEventListener?.('change',({target})=>{
   const all=target.dataset.pickAll==='stops'
   if(!all&&target.dataset.pickRow!=='stops')return
   const rows=all?sources():[target.closest('tr')]
   if(target.checked)transfer(rows)
   else release(rows)
 })
 return release
}

export const savedSlot=el=>el.dataset.savedSlot==null?null:Number(el.dataset.savedSlot)
const equal=(group,a,b)=>!!a?.roundTripTotal===!!b?.roundTripTotal&&
 Object.keys(fields[group]).every(k=>String(a?.[k]??'')===String(b?.[k]??''))

// A saved slot follows its row through renumbering. Never promote an unselected
// edit, a pending deletion or a different table's draft during a partial save.
export function hasOtherEdits(draft,previous,kind,selected){
 for(const group of ['commuteBudget','interviewVisit'])if(group in draft&&!equal(group,draft[group],previous[group]))return true
 for(const group of sheetKinds){
   if(!(group in draft))continue
   const saved=previous[group]||[],rows=draft[group],slots=draft.rowSlots[group]
   if(slots.filter(slot=>slot!==null).length!==saved.length)return true
   for(const [i,row] of rows.entries()){
     if(group===kind&&selected.has(i))continue
     const slot=slots[i]
     if(slot===null){
       // A single empty placeholder is rendered even without a draft.
       if(rows.length>1||!equal(group,row,{}))return true
     }else if(!equal(group,row,sheetEntry(group,saved[slot])))return true
   }
 }
 return false
}

export function bindTransportSheet({kind,config,view,p,save,dirty,toast,drafts,editForm,control,limit,read,makeRow}){
 const {action,add:addLabel,note:help}=config
 const keys=sheetColumns(kind)
 const required=kind==='stops'?['name']:['from','to']
 const all=view.querySelector(`[data-pick-all="${kind}"]`)
 const picks=()=>Array.from(view.querySelectorAll(`[data-pick-row="${kind}"]`))
 const selected=()=>picks().filter(el=>el.checked).map(el=>el.closest('tr'))
 const box=view.querySelector(`[data-segments="${kind}"]`)
 const add=view.querySelector(`[data-eg="${action}"]`)
 const note=view.querySelector(`[data-sheet-help="${kind}"]`)
 function sync(){
   const list=picks(),n=list.filter(el=>el.checked).length
   if(kind!=='stops')syncHomeOrigin(view,kind)
   all.checked=n>0&&n===list.length
   all.indeterminate=n>0&&n<list.length
   view.querySelector(`[data-sheet-selection="${kind}"]`).textContent=n?n+' 行選択中':''
   for(const op of ['deleteRows','changeRows','updateRows'])view.querySelector(`[data-eg="${op}"][data-id="${kind}"]`).disabled=!n
   const overflow=list.length+(n||1)>limit
   add.disabled=overflow
   add.innerHTML=icon('plus',16)+(n?'選択行を複製して追加':addLabel)
   note.textContent=n?'「変更」で一括編集、「更新」で選択行だけを保存します。削除は「変更を保存」で確定します。':help
   if(overflow&&n)note.textContent+=' 複製すると'+limit+'行を超えます。'
 }
 view.addEventListener?.('change',e=>{
   if(e.target===all)for(const el of picks())el.checked=all.checked
   if(e.target===all||e.target.dataset.pickRow===kind)sync()
 })
 sync()
 function duplicate(){
   const source=selected(),start=box.rows.length
   if(!source.length||start+source.length>limit)return
   const entries=read()[kind]
   box.insertAdjacentHTML('beforeend',source.map((row,i)=>makeRow(entries[row.sectionRowIndex],start+i)).join(''))
   picks().forEach((el,i)=>el.checked=i>=start)
   dirty()
   sync()
   box.rows[start].querySelector('input[name],select[name],textarea[name]').focus({preventScroll:true})
   box.rows[start].scrollIntoView({block:'nearest'})
 }
 function edit(){
   const rows=selected()
   if(!rows.length)return
   const cell=(row,k)=>row.querySelector('[name$="-'+k+'"]')
   const common={}
   for(const k of keys){
     const value=cell(rows[0],k).value
     if(rows.every(row=>cell(row,k).value===value))common[k]=value
   }
   const input=control(kind,common,'batch-',true)
   const body='<p>チェックした項目だけを選択行に反映します。表で確認後、「更新」を押してください。</p>'+
     '<div class="eg-batch">'+keys.map(k=>'<div><label><input type="checkbox" data-apply="'+k+'">'+fields[kind][k][0]+'</label>'+
       input(k).replace(' required','').replace(/ list="[^"]+"/,'')+'</div>').join('')+'</div>'
   const form=editForm('選択した'+rows.length+'行を変更',body,'changeRows','','表に反映')
   const check=k=>form.querySelector('[data-apply="'+k+'"]')
   const field=k=>form.elements.namedItem('batch-'+k)
   function refresh(){
     if(kind==='stops')syncStopName(field('name'),check('type').checked?field('type').value:common.type)
     if(kind==='interviewLegs'||kind==='routes'){
       const walk=(check('by').checked?field('by').value:common.by)==='徒歩'
       for(const k of kind==='routes'?['fee','pass']:['fee']){
         check(k).disabled=field(k).disabled=walk
         if(walk)check(k).checked=false
       }
     }
     for(const k of keys)field(k).required=required.includes(k)&&check(k).checked
     form.querySelector('[type="submit"]').disabled=!keys.some(k=>check(k).checked)
   }
   form.oninput=form.onchange=e=>{
     if(e.isComposing)return
     if(e.target.name.startsWith('batch-'))check(e.target.name.slice(6)).checked=true
     refresh()
   }
   if(kind==='stops')form.addEventListener('compositionend',form.oninput)
   refresh()
   form.onsubmit=e=>{
     e.preventDefault()
     const changed=keys.filter(k=>check(k).checked)
     if(!changed.length)return
     if(changed.includes('hours')||changed.includes('minutes')){
       const next=(row,k)=>Number(changed.includes(k)?field(k).value:cell(row,k).value)
       const over=rows.find(row=>next(row,'hours')*60+next(row,'minutes')>168*60)
       if(over)return toast('№'+(over.sectionRowIndex+1)+'の移動時間は168時間以内で入力してください。')
       for(const row of rows)row.querySelector('[data-duration]').value=''
     }
     for(const row of rows)for(const k of changed)cell(row,k).value=k==='operator'?transportOperator(field(k).value):field(k).value
     dirty()
     form.closest('dialog').close()
     note.textContent=rows.length+'行に反映しました。「更新」で選択行だけを保存できます。'
   }
 }
 async function update(){
   const rows=selected()
   if(!rows.length)return
   for(const row of rows){
     for(const key of required){
       const input=row.querySelector('[name$="-'+key+'"]')
       if(!input.value.trim()){
         input.focus()
         return toast('№'+(row.sectionRowIndex+1)+'の'+fields[kind][key][0]+'を入力してください。')
       }
     }
     for(const input of row.querySelectorAll('[name],[data-duration]'))if(!input.reportValidity())return
   }
   const draft=read(),indices=rows.map(r=>r.sectionRowIndex)
   const slots=draft.rowSlots[kind]
   const changes=indices.map(i=>({...draft[kind][i],slot:slots[i]}))
   const keep=hasOtherEdits(draft,p,kind,new Set(indices))
   view.querySelector('.pt-error').textContent=''
   view.inert=true
   try{
     await save({action:'engineerCommute',id:sheetActions[kind],data:{[kind]:changes}},()=>{
       delete view.dataset.dirty
       const page=sheetPages[kind]
       drafts.delete(page)
       if(keep){
         let next=p[kind].length
         for(const i of indices)if(slots[i]===null)slots[i]=next++
         drafts.set(page,draft)
       }
     },view)
   }finally{view.inert=false}
 }
 return {sync,selected,duplicate,edit,update}
}
