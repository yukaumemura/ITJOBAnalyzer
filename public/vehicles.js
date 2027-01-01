import {operationsFields,forKind,commuteCost,lotFields} from './vehicle-model.js'
import {reviewHistory,periodText} from './vehicle-ops.js'
import {photoCell,bindVehiclePhotos} from './vehicle-photos.js'
import {weekday,dateLabel} from './calendar-model.js'
import {safe as h} from './locations.js'
import {icon} from './icons.js'
import {vehicles,policyKeys,extraKeys,unitList,parkingTargets,decisions,facilityStates,facilityPermits,parkingOptions,availability,insuranceDates,dimensions,meters} from './vehicle-model.js'

const vehicleHead='<th scope="col" class="eg-row-number">№</th><th scope="col">乗り物</th>'
const vehicleRowHead=(index,id,title)=>`<td class="eg-row-number">${index+1}</td><th scope="row"><span class="ve-name"><i>${icon(id,22)}</i>${title}</span></th>`
const badge=value=>`<span class="ve-status" data-value="${value}">${value}</span>`

const detailRows=[
 ['Maker','メーカー名'],['Model','車種・車名'],['Displacement','排気量'],
 ['Plate','ナンバープレート'],['Registration','防犯登録番号'],
 ['Destination','通勤希望先'],['Color','車体の色'],['Parking','駐車場・駐輪場'],...insuranceDates,...dimensions
]
const sizes=new Set(dimensions.map(([key])=>key))
const shared=new Set(['Maker','Model','Color','Parking','Destination'])
function applies(id,key){
 const spec=operationsFields.find(r=>r[0]===key)
 if(spec)return forKind(id,spec[3])
 if(key==='Contract')return true
 if(shared.has(key))return true
 if(sizes.has(key))return true
 return key==='Registration'?id==='bicycle':id!=='bicycle'
}

function detailInput([id,title,model,example],[key,label,hint],record,index=0,contracts=[]){
 const car=id==='car',moped=id==='moped'
 const who=`${title}${index+1}台目`
 const name=(index?index+'.':'')+id+key
 const attr=`name="${name}" aria-label="${who}の${key==='Model'?model:label}"`
 const value=record[id+key]??''
 const wrap=(body,cls='')=>`<div class="eg-line eg-contact-input${cls}">${body}</div>`
 if(key==='Contract')return wrap(`<select ${attr}><option value="">上の通勤先を使用</option>${contracts.map(c=>`<option value="${h(c.id)}"${c.id===value?' selected':''}>${h(c.company)}　${periodText(c.start,c.end)}${c.closed?'（終了）':''}</option>`).join('')}</select>${icon('chevron-down',16)}`)
 if(Array.isArray(hint))return wrap(`<select ${attr}><option value="">${key==='Use'?'通常':'未設定'}</option>${hint.filter(v=>v!=='通常').map(v=>`<option${value===v?' selected':''}>${h(v)}</option>`).join('')}</select>${icon('chevron-down',16)}`)
 if(['limit','integer','decimal'].includes(hint)){
   const limit=hint==='limit',mode=limit?'text':hint==='decimal'?'decimal':'numeric'
   return wrap(`<input type="text" ${attr} inputmode="${mode}" maxlength="12" value="${h(value)}" placeholder="${limit?'例 5000 または 無制限':hint==='decimal'?'例 12.5':'数字で入力'}">`)
 }
 if(key==='Parking')return wrap(`<select ${attr}>${parkingOptions.map(v=>`<option${value===v?' selected':''}>${v}</option>`).join('')}</select>${icon('chevron-down',16)}`)
 if(hint==='date'||insuranceDates.some(([date])=>key===date))return wrap(`
   <input type="date" ${attr} value="${h(value)}" min="1900-01-01" max="2199-12-31">
   <output aria-label="曜日" aria-live="polite">${weekday(value)}</output>`,' sc-date')
 const cc=key==='Displacement'
 if(cc||sizes.has(key)){
   const placeholder=cc?(car?'1500':moped?'50':'250'):car?hint:({LengthMm:'1800',WidthMm:'650',HeightMm:'1100'})[key]
   const input=`<input type="text" ${attr} value="${h(value)}" placeholder="例 ${placeholder}" inputmode="${cc?'decimal':'numeric'}"
     pattern="${cc?'[0-9０-９]{1,6}([.．][0-9０-９]{1,2})?':'[0-9０-９]{1,6}'}" title="${cc?'数字で入力してください':'mm単位の整数で入力してください'}">`
   return `<div class="ve-measure">${wrap(input+'<small>'+(cc?'cc':'mm')+'</small>')}${cc?'':`<output aria-live="polite">${meters(value)}</output>`}</div>`
 }
 const [max,placeholder]={
   Maker:[60,car?'例 トヨタ':id==='bicycle'?'例 ブリヂストン':'例 ホンダ'],Model:[60,car?'例 ヤリス':example],
   Plate:[40,moped?'例 豊田市 あ 1234':car?'例 豊田 300 あ 12-34':'例 三河 あ 12-34'],
   Registration:[60,'例 愛知 A 001234'],Color:[30,'例 白'],Destination:[120,'例 本社・工場・最寄り駅']
 }[key]
 const ref=key==='Model'?`<input type="hidden" name="${index?index+'.':''}${id}Ref" value="${h(record[id+'Ref']||'')}">`:''
 return ref+wrap(`<input type="text" ${attr} value="${h(value)}" maxlength="${max}" placeholder="${placeholder}">`)
}

function columnHeading({vehicle:[id,title],index,count}){
 const label=count>1?`${title}（${index+1}台目）`:title
 if(count===1)return `<th scope="col">${title}</th>`
 return `<th scope="col"><div class="ve-unit-head">${label}
   <details class="ve-delete"><summary aria-label="${label}を削除">削除</summary>
     <div class="eg-tools"><small>${label}を削除しますか？</small>
       <button type="button" class="eg-btn" data-keep-unit>キャンセル</button>
       <button type="button" class="eg-btn eg-danger" data-drop-unit="${id}" data-index="${index}">削除する</button>
     </div>
   </details></div></th>`
}

function applyCell({record,vehicle:[id,title],index},w,host,parking=false,lots=null){
 if(parking&&!lots)return '<td><span class="ve-na">対象外</span></td>'
 const free=w.me?.desk==='freelance'
 const savedHost=(w.engineer??w.salesVehicle??w.freelanceVehicle)?.travelRules?.host||''
 const savedUnits=unitList((w.engineer??w.salesVehicle??w.freelanceVehicle)?.vehicles||{},id)
 const prior=savedUnits.find(x=>x[id+'Ref']===record[id+'Ref'])
 const same=prior&&['Contract','Use','From','Through'].every(k=>(prior[id+k]||'')===(record[id+k]||''))
 const saved=same&&(host===savedHost||record[id+'Contract'])?w.vehiclePermits?.find(r=>r.unit===record[id+'Ref']):null
 const row=parking?saved?.parking:saved
 const result=row?.result||'未申請'
 const submitted=!!row?.application
 const label=`${title}${index+1}台目`
 const side=(name,key)=>{
   const required=parking?lots[key+'Lot']:key==='provider'?!free:host
   const status=required?row?.[key]||'未申請':'対象外'
   return `<div class="ve-side"><span>${name}</span>${badge(status==='未確認'?'未申請':status)}</div>
     ${parking&&required?`<small class="ve-lot-target">${h(required)}</small>`:''}
     ${row?.[key+'Date']?`<small>${dateLabel(row[key+'Date'])}</small>`:''}`
 }
 let action=''
 if(free&&!host)action='<small>通勤先を選ぶと申請できます。</small>'
 else if(w.canApplyVehicle===false)action='<small>所属・在籍情報を確認してください。</small>'
 else if(saved?.expired)action='<small>利用期間が終了しました。</small>'
 else if(!submitted||['不許可','差し戻し','取消'].includes(result)){
   const text=parking?(submitted?'駐輪・駐車許可を再申請':'駐輪・駐車許可申請'):record[id+'Use']==='代車'?(submitted?'代車を再申請':'代車申請'):(submitted?'通勤許可を再申請':'通勤許可申請')
   action=`<button class="eg-btn eg-primary" type="submit" data-apply-${parking?'parking':'vehicle'}="${id}" data-index="${index}" aria-label="${label}の${text}">${text}</button>`
 }
 return `<td><div class="ve-approval" data-unit="${h(record[id+'Ref']||'')}">
   ${free?'':side('派遣元','provider')}${side(free?'通勤先':'派遣先','client')}
   ${submitted?`<div class="ve-side ve-final"><b>総合</b>${badge(result)}</div><small>申請日 ${dateLabel(row.applied)}</small>`:row?.updated?'<small>以前の確認記録・未申請</small>':''}
   ${row?.through?`<small>${periodText(row.from,row.through)}</small>`:''}
   ${reviewHistory(row)}${action}
 </div></td>`
}

function estimate(id,record,lot){
 const {km,fuel,toll,other,parking,total}=commuteCost(record,id,lot)
 const num=n=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('ja-JP')
 const needs=record[id+'Parking']==='必要'
 return `<div class="vo-estimate"><strong>${total==null||!Number.isFinite(total)?'計算待ち':num(total)+' 円／月'}</strong>
   <small>往復合計 ${num(km)} km${id==='bicycle'?'':' ・ 燃料費 '+num(fuel)+' 円'}</small>
   <small>${toll?'有料道路 '+num(toll)+' 円 ・ ':''}その他 ${num(other)} 円</small>
   ${needs?`<small>${parking==null?'駐車料金は未設定のため除外':'駐車自己負担 '+num(parking)+' 円'}</small>`:''}</div>`
}
function selectedDestination(rules,host,{record,vehicle:[id]}){
 const contract=rules.contracts?.find(c=>c.id===record[id+'Contract'])
 const target=contract?contract.company:host
 const client=contract?contract.rules:target?clientRules(rules,target):null
 const lot=(target?client:rules.provider)?.parking?.[id]
 return {host:target,lot,lots:parkingTargets(id,rules.provider,client)}
}
function detailTable(values,w={}){
 const chosen=vehicles.filter(([id])=>values[id+'Work'])
 if(!chosen.length)return ''
 const columns=chosen.flatMap(vehicle=>unitList(values,vehicle[0]).map((record,index,list)=>
   ({record,index,vehicle,count:list.length})))
 const rules=(w.engineer??w.salesVehicle??w.freelanceVehicle)?.travelRules||{provider:{},client:{}}
 const host=values.salesHost??rules.host??''
 const sites=columns.map(col=>selectedDestination(rules,host,col))
 const lots=sites.map(s=>s.lots)
 const parkingRow=lots.some(Boolean)?`<tr class="ve-apply-row ve-parking-row"><td class="eg-row-number"></td><th scope="row">駐輪・駐車許可</th>${columns.map((col,i)=>applyCell(col,w,sites[i].host,true,lots[i])).join('')}</tr>`:''
 const substitute=columns.some(({vehicle:[id],record})=>record[id+'Use']==='代車')
 const extra=operationsFields.filter(([key])=>!['From','Through'].includes(key)||substitute)
 const rows=[...rules.contracts?.length?[['Contract','契約先・期間']]:[],...extra.slice(0,substitute?3:1),...detailRows,...extra.slice(substitute?3:1)].filter(([key])=>chosen.some(([id])=>applies(id,key)))
 if(!values.carWork)for(const i of rows.keys())if(sizes.has(rows[i][0])){
   rows[i]=[rows[i][0],rows[i][1].split('（')[0],rows[i][2]]
 }
 const cell=({vehicle,record,index},row)=>{
   const [id]=vehicle
   const content=applies(id,row[0])&&(!['From','Through'].includes(row[0])||record[id+'Use']==='代車')?detailInput(vehicle,row,record,index,rules.contracts):'<span class="ve-na" aria-label="対象外">—</span>'
   return `<td data-vehicle="${id}">${content}</td>`
 }
 const buttons=chosen.map(([id,title])=>`<button class="eg-btn" type="button" data-add-unit="${id}">${icon('plus',16)}${title}を追加</button>`).join('')
 return `<div class="eg-cap"><h2>乗り物の詳細情報 <small>任意</small></h2><div class="eg-tools">${buttons}</div></div>
   <div class="eg-body">
     <small>申請時にこのページの変更を保存し、選んだ車両の申請だけを送ります。${parkingRow?'駐輪・駐車許可は、申請を必要とする会社にのみ申請します。':''}</small>
     <small>車体写真はJPG・PNG・WebP（1枚15MBまで）を選び、「変更を保存」で登録します。申請先には共有されません。車両を削除するか希望を外して保存すると、写真も削除されます。</small>
     <div class="eg-contact-box ve-scroll"  tabindex="0" role="region" aria-label="車両別の入力表">
       <table class="eg-contacts ve-details" aria-label="乗り物の詳細情報" style="--ve-count:${columns.length}">
         <thead><tr><th scope="col" class="eg-row-number">№</th><th scope="col">項目</th>${columns.map(columnHeading).join('')}</tr></thead>
         <tbody><tr class="ve-apply-row"><td class="eg-row-number"></td><th scope="row">通勤許可</th>${columns.map((col,i)=>applyCell(col,w,sites[i].host)).join('')}</tr>
         ${parkingRow}
         <tr><td class="eg-row-number"></td><th scope="row">車体写真<small>任意・本人用</small></th>${columns.map(col=>photoCell(col,w.me)).join('')}</tr>
         ${rows.map((row,i)=>`<tr><td class="eg-row-number">${i+1}</td><th scope="row">${row[1]}</th>${columns.map(col=>cell(col,row)).join('')}</tr>`).join('')}
         <tr class="vo-total"><td></td><th scope="row">月間交通費の目安</th>${columns.map(({record,vehicle:[id],index},i)=>`<td data-estimate="${id}" data-index="${index}">${estimate(id,record,sites[i].lot)}</td>`).join('')}</tr></tbody>
       </table>
     </div>
     <small>月間距離は片道距離 × 2 × 通勤日数です。燃料費は月間距離 ÷ 燃費 × ガソリン単価で、円単位に丸めます。往復の有料道路代とその他の交通費、駐車希望が「必要」の場合は通勤先の月額料金から会社負担額を引いた金額を加算します。自転車は燃料費・有料道路代を含みません。</small>
     ${values.carWork?'<small>屋内駐車場の確認用に車体の寸法をmmで入力すると、mに換算して表示します。乗り降りやドアの開閉に必要なスペースは含みません。</small>':''}
   </div>`
}

export function vehicleValues(values){
 const extras=Object.fromEntries(Object.values(extraKeys).map(key=>[key,[]]))
 const driving=[]
 for(const [name,value] of Object.entries(values)){
   const license=name.match(/^drive\.(\d+)\.(name|until)$/)
   if(license){
     const item=driving[Number(license[1])]??={}
     item[license[2]]=value
     delete values[name]
     continue
   }
   const match=name.match(/^(\d+)\.(car|bicycle|motorcycle|moped)([A-Z]\w*)$/)
   if(!match)continue
   const record=extras[extraKeys[match[2]]][Number(match[1])-1]??={}
   record[match[2]+match[3]]=value
   delete values[name]
 }
 const result={...values,...extras}
 if('salesHost' in values)result.driving=driving.filter(Boolean).map(x=>({...x,term:x.until?'期限あり':'未確認'}))
 return result
}

// A hidden column stays in this form's draft only. Native form submission
// and validation see exactly the controls in the currently displayed table.
const vehicleDrafts=new WeakMap()
export function vehicleDraft(form,values){
 const prior=vehicleDrafts.get(form)||{}
 const current=vehicleValues(values)
 for(const [id,key] of Object.entries(extraKeys))if(!(id+'Model' in current))current[key]=prior[key]||[]
 const draft={...prior,...current}
 for(const key of policyKeys)draft[key]=!!current[key]
 return draft
}

export function bindVehicles(form,dirty,initial,rules,w){
 vehicleDrafts.set(form,initial)
 const panel=form.querySelector('#ve-details')
 function refresh(id,index){
   const values=vehicleDraft(form,Object.fromEntries(new FormData(form)))
   let focus
   if(id){
     const key=extraKeys[id]
     const units=unitList(values,id)
     if(index===undefined)units.push({})
     else units.splice(index,1)
     if(index===0)Object.assign(values,units[0])
     values[key]=units.slice(1)
     const target=Math.min(index??units.length-1,units.length-1)
     focus=(target?target+'.':'')+id+'Model'
     dirty()
   }
   vehicleDrafts.set(form,values)
   panel.innerHTML=detailTable(values,w)
   panel.hidden=!panel.innerHTML
   if(focus)form.elements.namedItem(focus)?.focus()
 }
 form.addEventListener('change',e=>{
   if(e.target.name==='salesHost'){
     const client=clientRules(rules,e.target.value)
     for(const key of policyKeys){
       const input=form.elements.namedItem(key)
       const cells=input.closest('tr').cells
       const state=availability(rules.provider[key],client[key])
       cells[3].innerHTML=companyCondition(client,key.slice(0,-4))
       cells[4].innerHTML=badge(state)
       input.disabled=state==='利用不可'&&!rules.contracts?.length
       if(input.disabled)input.checked=false
     }
     refresh()
   }else if(policyKeys.includes(e.target.name)||/(Use|Contract)$/.test(e.target.name)){
     const name=e.target.name
     refresh()
     if(!policyKeys.includes(name))form.elements.namedItem(name)?.focus({preventScroll:true})
   }
 })
 panel.oninput=e=>{
   const output=e.target.closest('.ve-measure')?.querySelector('output')
   if(output)output.textContent=meters(e.target.value)
   if(!/(Distance|Days|Mileage|FuelPrice|Toll|OtherCost|Parking)$/.test(e.target.name))return
   const values=vehicleDraft(form,Object.fromEntries(new FormData(form)))
   for(const cell of panel.querySelectorAll('[data-estimate]')){
     const id=cell.dataset.estimate,record=unitList(values,id)[Number(cell.dataset.index)]
     const site=selectedDestination(rules,values.salesHost??rules.host,{record,vehicle:[id]})
     cell.innerHTML=estimate(id,record,site.lot)
   }
 }
 const photoAction=bindVehiclePhotos(panel,form,w?.me,dirty)
 panel.onclick=e=>{
   if(photoAction(e.target))return
   const add=e.target.closest('[data-add-unit]')
   if(add)return refresh(add.dataset.addUnit)
   if(e.target.closest('[data-keep-unit]')){
     const details=e.target.closest('details')
     details.open=false
     details.querySelector('summary').focus()
     return
   }
   const button=e.target.closest('[data-drop-unit]')
   if(button)refresh(button.dataset.dropUnit,Number(button.dataset.index))
 }
}

function clientRules(rules,host){
 if(!rules.choices)return rules.client
 return rules.choices.find(c=>c.name===host)?.rules||Object.fromEntries(policyKeys.map(k=>[k,'対象外']))
}
function companyCondition(rules,id){
 const status=badge(rules[id+'Work']||'未設定')
 const lot=rules.parking?.[id]
 if(!lot)return status
 const kind=id==='car'?'駐車場':id==='bicycle'?'駐輪場':'二輪置き場'
 const place=lot.state==='なし'?kind+'なし':lot.name||kind+'あり'
 const permit=lot.state==='あり'?`<small>駐輪・駐車申請　${h(lot.permit)}</small>`:''
 const fee=lot.fee==null?'':`<small>月額 ${lot.fee.toLocaleString('ja-JP')} 円 ／ 会社負担 ${(lot.share||0).toLocaleString('ja-JP')} 円</small>`
 const limits=['length','width','height'].map((k,i)=>lot[k]?['長さ','幅','高さ'][i]+lot[k]+' mm':'').filter(Boolean).join(' ・ ')
 return `${status}<small class="ve-lot-summary">${h(place)}</small>${permit}${fee}${limits?`<small>上限　${limits}</small>`:''}`
}
export function vehicleCards(p,values,card,w){
 const {employer,host,provider,choices,site}=p.travelRules
 const free=w?.me?.desk==='freelance'
 const selectedHost=values.salesHost??host
 const client=clientRules(p.travelRules,selectedHost)
 const destination=choices?`<label><strong>通勤先</strong><select name="salesHost" aria-label="通勤先">
   <option value="">${free?'申請先未選択':'自社拠点'}</option>${choices.map(c=>`<option${c.name===selectedHost?' selected':''}>${h(c.name)}</option>`).join('')}</select></label>`:
   `<div><strong>派遣先</strong>${h([host,site].filter(Boolean).join(' / ')||'配属先未設定')}</div>`
 const intro=free?`<div class="ve-conditions">
   ${destination}
   <small>通勤先を選ばずに車両を保存できます。${p.travelRules.contracts?.length?'契約先・期間を車両別に指定できます。企業別に申請する場合は同じ乗り物でも列を追加してください。':choices.length?'申請した車両の情報と会員番号・氏名・職種を選択した通勤先に表示します。派遣元の判定は対象外です。':'申請先の企業が未登録です。'}</small>
 </div>`:`<div class="ve-conditions">
   <div><strong>派遣元</strong>${h(employer||'所属企業')}</div>
   ${destination}
   <small>利用条件が未確認でも希望を保存できます。派遣元責任者は車両・免許情報を確認できます。派遣先がある場合、申請した車両の情報と会員番号・氏名・職種・通勤先をその派遣先にも表示します。派遣先は性別で申請を絞り込めます。</small>
 </div>`
 const rows=[],active={...values}
 for(const [index,[id,title]] of vehicles.entries()){
   const key=id+'Work',state=availability(provider[key],client[key])
   const blocked=state==='利用不可'&&!p.travelRules.contracts?.length,selected=values[key]&&!blocked
   active[key]=selected
   rows.push(`<tr>
     ${vehicleRowHead(index,id,title)}
     <td>${companyCondition(provider,id)}</td><td>${companyCondition(client,id)}</td>
     <td>${badge(state)}</td>
     <td><label class="ve-wish"><input type="checkbox" name="${key}" aria-label="${title}での通勤を希望する" aria-controls="ve-details"${selected?' checked':''}${blocked?' disabled':''}>希望する</label></td>
   </tr>`)
 }
 const table=`<div class="eg-contact-box"><table class="ve-table" aria-label="通勤に使う乗り物の利用条件と希望">
   <thead><tr>${vehicleHead}<th scope="col">派遣元</th><th scope="col">${free?'通勤先':'派遣先'}</th><th scope="col">利用可否</th><th scope="col">本人の希望</th></tr></thead>
   <tbody>${rows.join('')}</tbody>
 </table></div>`
 const details=detailTable(active,w)
 return intro+card('通勤に使う乗り物',table,'','ve-card')+
   `<section class="eg-card ve-panel" id="ve-details"${details?'':' hidden'}>${details}</section>`
}

function radioGroup(label,name,options,value,extra=''){
 return `<fieldset class="ve-options" aria-label="${h(label)}" ${extra}>${options.map(v=>
   `<label><input type="radio" name="${name}" value="${v}"${v===value?' checked':''}>${v}</label>`
 ).join('')}</fieldset>`
}

export function policyCards(policy,draft,card){
 const type=policy.scope==='provider'?'派遣元':'派遣先'
 if(!policy.companies.length)return card(type,'<p>会社情報で会社名を登録すると、利用条件を設定できます。</p>')
 return policy.companies.map(({company,rules},i)=>{
   const rows=vehicles.map(([id,title],index)=>{
     const key=id+'Work',prefix=i+'-'+id,subject=(company||type)+'の'+title
     const lot=rules.parking?.[id]||{}
     const value=(field,saved)=>draft?.[prefix+field]??saved??'未設定'
     const state=value('Lot',lot.state),available=state==='あり'
     const example=id==='car'?'例 第1駐車場':id==='bicycle'?'例 正門横の駐輪場':'例 北門の二輪車区画'
     return `<tr data-lot-row>${vehicleRowHead(index,id,title)}
       <td data-label="通勤の可否">${radioGroup(subject+'での通勤',prefix+'Work',decisions,value('Work',rules[key]))}</td>
       <td data-label="利用できる駐輪場・駐車場">
         ${radioGroup(subject+'の駐輪場・駐車場の有無',prefix+'Lot',facilityStates,state,'data-lot-state')}
         <input class="ve-lot-name" name="${prefix}LotName" aria-label="${h(subject)}の駐輪場・駐車場名（任意）" maxlength="120" placeholder="${example}（任意）" value="${h(value('LotName',lot.name||''))}"${available?'':' hidden disabled'}>
         <details class="vo-lot" data-lot-extra${available?'':' hidden'}><summary>収容台数・寸法・料金</summary>
           ${lotFields.map(([field,label])=>`<label>${label}<input name="${prefix}Lot_${field}" inputmode="numeric" maxlength="8" value="${h(value('Lot_'+field,lot[field]??''))}" placeholder="未設定"${available?'':' disabled'}></label>`).join('')}
         </details>
       </td>
       <td data-label="駐輪・駐車の許可申請">
         ${radioGroup(subject+'の駐輪・駐車の許可申請',prefix+'LotPermit',facilityPermits,value('LotPermit',lot.permit),available?'data-lot-permit':'data-lot-permit hidden disabled')}
         <span data-lot-hint${available?' hidden':''}>${state==='なし'?'対象外':'場所の有無を選択してください'}</span>
       </td></tr>`
   }).join('')
   return card(h(company||type+'企業'),`<div class="eg-contact-box"><table class="ve-table ve-policy">
    <thead><tr>${vehicleHead}<th scope="col">通勤の可否</th><th scope="col">利用できる駐輪場・駐車場</th><th scope="col">駐輪・駐車の許可申請</th></tr></thead><tbody>${rows}</tbody>
   </table></div>`,`<small>${type}</small>`,'ve-card')
 }).join('')
}

export function syncParking(row){
 const state=row.querySelector('[data-lot-state] :checked').value
 for(const el of row.querySelectorAll('.ve-lot-name,[data-lot-permit],[data-lot-extra],[data-lot-extra] input'))el.hidden=el.disabled=state!=='あり'
 const hint=row.querySelector('[data-lot-hint]')
 hint.hidden=state==='あり'
 hint.textContent=state==='なし'?'対象外':'場所の有無を選択してください'
}

export function policyInput(policy,values){
 return {scope:policy.scope,companies:policy.companies.map(({company},i)=>{
   const rules=Object.fromEntries(policyKeys.map(key=>[key,values[i+'-'+key]]))
   const parking={}
   for(const [id] of vehicles){
     const prefix=i+'-'+id+'Lot',state=values[prefix]
     if(!state)continue
     parking[id]=state==='あり'?{state,name:values[prefix+'Name']??'',permit:values[prefix+'Permit']??'未設定'}:{state}
     if(state==='あり')for(const [field] of lotFields)if(values[prefix+'_'+field])parking[id][field]=values[prefix+'_'+field]
   }
   if(Object.keys(parking).length)rules.parking=parking
   return {company,rules}
 })}
}
