import {reviewHistory,periodText} from './vehicle-ops.js'
import {safe as h} from './locations.js'
import {icon} from './icons.js'
import {dateLabel,weekday} from './calendar-model.js'
import {licenseState,norm} from './work-model.js'
import {genders,unrecorded} from './work-search.js'
import {driveTypes,isDrivingLicense,vehicles} from './vehicle-model.js'

const date=value=>value?h(dateLabel(value)):'—'
const small=value=>`<small>${h(value||'')}</small>`
function licenseInfo(list,today){
 return list.length?list.map(item=>{
   const state=licenseState(item,today)
   return `<div class="vr-license"><strong>${h(item.name)}</strong>
     <small class="${item.until&&state!=='有効'?'vr-warn':''}">${item.until?date(item.until)+'　':''}${h(state)}</small></div>`
 }).join(''):'<span class="vr-muted">未登録</span>'
}

function driveRow(i,value={}){
 return `<div class="vr-drive-row">
   <label class="eg-line"><span>免許の種類</span>
     <select required name="drive.${i}.name"><option value="">選択してください</option>${driveTypes.map(name=>`<option${name===value.name?' selected':''}>${name}</option>`).join('')}</select>${icon('chevron-down',16)}</label>
   <div class="eg-line sc-date"><span>有効期限</span>
     <input type="date" aria-label="運転免許${i+1}の有効期限" name="drive.${i}.until" value="${h(value.until||'')}" min="1900-01-01" max="2199-12-31">
     <output aria-label="曜日" aria-live="polite">${weekday(value.until||'')}</output>
   </div>
   <button type="button" class="eg-btn eg-danger" data-drive-delete>削除</button>
 </div>`
}
export function drivingCard(w,values,card){
 if(['engineer','freelance'].includes(w.me.desk)){
   const rows=(w.licenses||[]).flatMap((item,i)=>isDrivingLicense(item.name)?[`<div class="vr-held">
     ${licenseInfo([item],w.today)}
     <div class="eg-tools"><button class="eg-btn" type="button" data-drive-edit="${i}">編集</button>
     <button class="eg-btn eg-danger" type="button" data-drive-remove="${i}">削除</button></div>
   </div>`]:[])
   return card('運転免許',(rows.join('')||'<span class="vr-muted">運転免許は未登録です。</span>')+
     '<small>変更はライセンスにも反映されます。免許証の写真は不要です。</small>',
     `<button class="eg-btn eg-primary" type="button" data-drive-new>${icon('plus',16)}免許を追加</button>`,'vr-drive')
 }
 return card('運転免許',`<div data-drive-list>${(values.driving||[]).map((x,i)=>driveRow(i,x)).join('')}</div>`,
   `<button class="eg-btn" type="button" data-drive-add>${icon('plus',16)}免許を追加</button>`,'vr-drive')
}

export function bindDriving(form,dirty,w,editForm,staff){
 const list=form.querySelector('[data-drive-list]')
 if(!list){
   const open=(item={})=>{
     const names=item.name&&!driveTypes.includes(item.name)?[item.name,...driveTypes]:driveTypes
     const dateField=(key,label,max)=>`<label class="sf-field"><span>${label}</span>
       <input type="date" name="${key}" value="${h(item[key])}" min="1900-01-01" max="${max}"></label>`
     const content=`<label class="sf-field"><span>免許の種類</span><select name="name" required>
       <option value="">選択してください</option>${names.map(n=>`<option${item.name===n?' selected':''}>${h(n)}</option>`).join('')}
       </select></label>
       ${dateField('earned','取得日',w.today)}${dateField('renewed','最終更新日',w.today)}
       ${dateField('until','有効期限','2199-12-31')}
       <input type="hidden" name="term" value="${item.until?'期限あり':item.term==='無期限'?'無期限':'未確認'}">
       <p>免許の情報だけを保存します。車両や写真の変更は「変更を保存」で確定してください。</p>`
     const editor=editForm(item.name?'運転免許を編集':'運転免許を追加',content,'license',item.name||'','免許を保存')
     const until=editor.elements.namedItem('until')
     until.oninput=until.onchange=()=>{editor.elements.namedItem('term').value=until.value?'期限あり':'未確認'}
   }
   form.querySelector('[data-drive-new]').onclick=()=>open()
   for(const el of form.querySelectorAll('[data-drive-edit]'))el.onclick=()=>open(w.licenses[Number(el.dataset.driveEdit)])
   for(const el of form.querySelectorAll('[data-drive-remove]'))el.onclick=()=>staff.action('sf-remove',el.dataset.driveRemove)
   return
 }
 let index=list.children.length
 form.querySelector('[data-drive-add]').onclick=()=>{
   list.insertAdjacentHTML('beforeend',driveRow(index++))
   list.lastElementChild.querySelector('select').focus()
   dirty()
 }
 list.onclick=e=>{
   const del=e.target.closest('[data-drive-delete]')
   if(!del)return
   del.closest('.vr-drive-row').remove()
   dirty()
 }
}

// The company register groups applications by vehicle. Client results are
// already restricted to submitted requests addressed to this company.
export function registerRows(member){
 return member.requests.flatMap(row=>row.parking?
   [row,{...row,...row.parking,category:'parking'}]:[row])
}

function permit(m,row,side,reviewer){
 const label=side==='provider'?'派遣元':'派遣先'
 if(side==='client'&&!row.hasClient)return '対象外'
 const parking=row.category==='parking'
 const value=row[side],policy=parking?'':row[side+'Policy']
 const category=parking?'駐輪・駐車':'通勤'
 const choices=value==='申請中'?['許可','不許可','差し戻し']:value==='許可済み'?['取消','利用停止']:value==='利用停止'?['停止解除']:[]
 const canDecide=side===reviewer&&row.application&&choices.length
 const buttons=canDecide?`<div class="vr-actions">${choices.map(decision=>
   `<button type="button" class="eg-btn ${decision==='許可'?'eg-primary':'eg-danger'}" data-decision="${decision}" data-review="${parking?'parking':'vehicle'}" data-application="${h(row.application)}" aria-label="${h(m.name+' '+row.title+' '+category+' '+label+'の判定 '+decision)}">${decision}</button>`).join('')}</div>`:''
 return `<span class="ve-status" data-value="${h(value)}">${h(value==='未確認'?'未申請':value)}</span>${buttons}
   ${row[side+'Date']?small(date(row[side+'Date'])):''}
   ${parking&&row[side+'Lot']?small(row[side+'Lot']):''}
   ${policy?`<small class="${policy==='不可'?'vr-warn':''}">会社の設定　${h(policy)}</small>`:''}`
}


const memberCode=value=>norm(value).replace(/[-‐‑‒–—―ー]/g,'')
const unique=values=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ja'))
// Keep direct contracts distinct from an employee whose company is not registered.
function providerKey(member){
 const name=norm(member.providerName)
 return member.freelance?'freelance':name?'company:'+name:'unknown'
}
function hostKey(member){
 const name=norm(member.host)
 if(member.ownOffice||name==='自社'||name==='自社拠点'||(name&&name===norm(member.providerName)))return 'own'
 return name?'company:'+name:'unknown'
}
function companyOptions(members,client){
 const companies=new Map()
 let unknown=false
 for(const member of members){
   const key=client?providerKey(member):hostKey(member)
   if(key==='unknown')unknown=true
   if(key.startsWith('company:')&&!companies.has(key))companies.set(key,client?member.providerName:member.host)
 }
 const options=[...companies].sort((a,b)=>a[1].localeCompare(b[1],'ja'))
 options.push(client?['freelance','フリーランス']:['own','自社'])
 if(unknown)options.push(['unknown',client?'未登録':'未設定'])
 return options
}
const categoryFilter=`<select data-vr-category aria-label="申請種別で絞り込み"><option value="">すべての申請種別</option><option value="vehicle">通勤許可</option><option value="parking">駐輪・駐車許可</option></select>`
function permitFilter(client){
 const statuses=['自社の判定待ち','申請中','許可済み','不許可','差し戻し','取消','利用停止','期限終了',...client?[]:['未申請','希望なし']]
 return `<select data-vr-permit aria-label="許可状況で絞り込み"><option value="">すべての許可状況</option>${statuses.map(x=>`<option>${x}</option>`).join('')}</select>`
}

function filterRail(client,fields){
 return `<div class="vr-rail" data-vr-rail role="search" aria-label="${client?'通勤・駐輪・駐車許可申請':'乗り物情報'}の絞り込み">
   <div class="vr-label"><strong>${client?'申請を絞り込む':'該当者を絞り込む'}</strong><button type="button" data-vr-reset>条件をクリア</button></div>
   ${fields}
   <label>許可状況${permitFilter(client)}</label>
   <label>申請種別${categoryFilter}</label>
   <button type="button" class="vr-show">該当する一覧を見る <span data-vr-total></span></button>
 </div>`
}

export function registerFilters(members=[],client=false){
 const jobs=unique(members.map(m=>m.occupation)).filter(job=>!['エンジニア','営業'].includes(job))
 const makers=unique(members.flatMap(m=>m.requests.map(row=>row.maker)))
 const select=(key,label,options)=>`<label>${label}
   <select data-vr-key="${key}"><option value="">すべて</option>${options.map(v=>{
     const [value,title]=Array.isArray(v)?v:[v,v]
     return `<option value="${h(value)}">${h(title)}</option>`
   }).join('')}</select></label>`
 return filterRail(client,`
   ${select(client?'provider':'host',client?'派遣元企業名':'派遣先企業名',companyOptions(members,client))}
   <label>会員番号<input type="search" data-vr-key="member" placeholder="例 ENG-000001" autocomplete="off"></label>
   <label>氏名<input type="search" data-vr-key="name" placeholder="氏名の一部でも検索" autocomplete="off"></label>
   <div class="vr-pair">${select('gender','性別',[...genders,unrecorded])}${select('job','職種',['営業','エンジニア',...jobs])}</div>
   <label>乗り物メーカー<input type="search" data-vr-key="maker" list="vr-makers" placeholder="入力または候補から選択" autocomplete="off"></label>
   <datalist id="vr-makers">${makers.map(v=>`<option value="${h(v)}"></option>`).join('')}</datalist>
   ${select('kind','乗り物種類',client?vehicles:[...vehicles,['none','希望なし']])}
 `)
}

// A maker and kind must match the same vehicle, even for owners with several units.
export function matchesVehicle(row,f){
 return (!f.provider||row.provider===f.provider)&&
   (!f.host||row.host===f.host)&&
   (!f.member||memberCode(row.member).includes(memberCode(f.member)))&&
   (!f.name||norm(row.name).includes(norm(f.name)))&&
   (!f.gender||row.gender===f.gender)&&
   (!f.job||row.role===f.job||row.job===f.job)&&
   (!f.maker||norm(row.maker).includes(norm(f.maker)))&&
   (!f.kind||row.kind===f.kind)
}

export function registerCard(w,card){
 const client=w.me.desk==='client'
 const members=client?w.vehicleInbox:w.vehicleRegister
 if(client&&!w.organization.name)return card('派遣先の企業情報',`<p>申請先を照合するため、「企業情報を編集」で派遣先の会社名を登録してください。</p>
   <div><button class="eg-btn eg-primary" type="button" data-pt="biz-edit">企業情報を編集</button></div>`)
 const reviewer=client?'client':'provider'
 const lines=[]
 for(const m of members){
   const job=[...new Set([m.role,m.occupation,m.department].filter(Boolean))].join(' / ')
   const summary=`<strong>${h(m.name)}</strong>${small(job)}${client?small(m.number):small([m.number,m.gender||'性別未登録'].filter(Boolean).join(' ・ '))}`
   const company=client?`<td class="vr-company">${h(m.freelance?'なし（フリーランス）':m.providerName||'未登録')}</td>`:''
   const driver=client?'':licenseInfo(m.driving,w.today)
   for(const row of m.requests.length?registerRows(m):[null]){
     const parking=row?.category==='parking'
     const category=parking?'駐輪・駐車許可':'通勤許可'
     const result=row?.result||'希望なし'
     const body=row?`<td><span class="vr-category${parking?' vr-parking':''}">${category}</span><strong>${h(row.title)}</strong>${small(row.model)}${small(row.number)}${row.substitute?'<b>代車</b>':''}${row.through?small(periodText(row.from,row.through)):''}${row.size?.some(Boolean)?small('全長 × 全幅 × 全高（mm） '+row.size.map(n=>n||'—').join(' × ')):''}</td>
       <td>${h(row.location)}${small(row.destination)}</td>
       <td>${permit(m,row,'provider',reviewer)}</td>
       <td>${permit(m,row,'client',reviewer)}</td>
       <td><span class="ve-status" data-value="${result}">${result}</span>${row.applied?small('申請 '+date(row.applied)):row.updated?small('以前の記録 '+date(row.updated)):''}${reviewHistory(row)}</td>
       ${client?'':`<td>${driver}</td>
       <td>${row.id==='bicycle'?small((row.cycle||'未登録')+' '+date(row.cycleUntil)):`${row.inspection?small('車検　'+date(row.inspection)):''}<small>自賠責　${date(row.liability)}</small><small>任意　${date(row.voluntary)}</small>`}</td>`}`:
       `<td>希望なし</td><td>—</td><td>—</td><td>—</td><td>—</td><td>${driver}</td><td>—</td>`
     const identity=client?`data-request="${h(row?.application)}" data-provider="${h(providerKey(m))}"`:`data-gender="${h(m.gender||unrecorded)}" data-host="${h(hostKey(m))}"`
     const fields=`${identity} data-member="${h(m.number)}" data-name="${h(m.name)}" data-job="${h(m.occupation)}" data-maker="${h(row?.maker)}" data-kind="${row?.id||'none'}"`
     lines.push(`<tr data-role="${m.role}" ${fields} data-category="${parking?'parking':row?'vehicle':''}" data-result="${result}" data-pending="${!!(row?.application&&row[reviewer]==='申請中')}"><td>${lines.length+1}</td>${company}<th scope="row">${summary}</th>${body}</tr>`)
   }
 }
 const filters=`<div class="vr-filters">
   <output aria-live="polite" data-vr-count>${lines.length} 件</output>
 </div>`
 const heads=['№',...client?['派遣元企業名']:[],'氏名・所属','申請種別・乗り物','通勤先・希望先','派遣元の許可','派遣先の許可','総合判定',...client?[]:['運転免許・有効期限','保険の有効期限']]
 return card(client?'自社宛ての通勤・駐輪・駐車許可申請':'乗り物・運転免許 一元管理票',filters+`<div tabindex="0" class="vr-scroll" role="region" aria-label="通勤希望と許可状況">
   <table><thead><tr>${heads.map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
   <tbody>${lines.join('')}</tbody></table></div>
   <p class="eg-empty" data-vr-empty${lines.length?' hidden':''}>${client?'該当する申請はありません。':'該当する社員はいません。'}</p>
   <small>${client?'判定は本人の乗り物情報に反映されます。派遣元がある場合は一元管理票にも反映されます。':'派遣元の判定を選ぶと、本人の乗り物情報と一元管理票に反映されます。駐輪・駐車は申請を必要とする会社だけが判定します。'}</small>`,
   `<small>${client?'':h(w.organization?.name||'自社')+'　'}${members.length} 名</small>`,client?'vr-sheet vr-client':'vr-sheet')
}

export async function clientGenderMatches(actor,gender){
 const query=new URLSearchParams({desk:'client',actor,vehicleGender:gender})
 const response=await fetch('/api/work?'+query,{cache:'no-store'})
 if(!response.ok)throw Error('検索できませんでした。')
 const {applications}=await response.json()
 if(!Array.isArray(applications))throw Error('検索結果を確認できません。')
 return new Set(applications)
}

export function bindRegister(form,save,rail,lookupGender,editForm){
 if(!rail)return
 const status=rail.querySelector('[data-vr-permit]'),category=rail.querySelector('[data-vr-category]')
 const fields=Array.from(rail.querySelectorAll('[data-vr-key]'))
 const rows=form.querySelectorAll('tr[data-role]')
 const countText=form.querySelector('[data-vr-count]'),totalText=rail.querySelector('[data-vr-total]')
 const empty=form.querySelector('[data-vr-empty]')
 let current=null
 function filter(){
   const people=new Set()
   const filters=Object.fromEntries(fields.map(el=>[el.dataset.vrKey,el.value]))
   // Keep the other conditions local. Discard late matches after a reset or change.
   if(lookupGender&&filters.gender){
     const gender=filters.gender
     delete filters.gender
     if(current?.gender!==gender){
       const pending=current={gender}
       lookupGender(gender).then(matches=>{
         if(current!==pending)return
         pending.matches=matches
         filter()
       }).catch(()=>{
         if(current!==pending)return
         current=null
         countText.textContent=totalText.textContent='性別の検索に失敗しました。再選択してください。'
       })
     }
     if(!current.matches){
       for(const tr of rows)tr.hidden=true
       countText.textContent=totalText.textContent='検索中…'
       empty.hidden=true
       return
     }
   }else current=null
   let count=0
   for(const tr of rows){
     const row=tr.dataset
     const match=status.value==='自社の判定待ち'?row.pending==='true':!status.value||status.value===row.result
     tr.hidden=!!((category.value&&row.category!==category.value)||(current&&!current.matches.has(row.request))||!match||!matchesVehicle(row,filters))
     if(!tr.hidden){
       count++
       if(row.member)people.add(row.member)
     }
   }
   const total=people.size+' 名'
   countText.textContent=total+' / '+count+' 件'
   totalText.textContent=total
   empty.hidden=count!==0
 }
 status.onchange=category.onchange=filter
 for(const el of fields)el.oninput=el.onchange=filter
 rail.querySelector('[data-vr-reset]').onclick=()=>{
   for(const el of [...fields,status,category])el.value=''
   filter()
 }
 filter()
 form.onclick=e=>{
   const button=e.target.closest('[data-decision]')
   if(!button)return
   const {application,decision}=button.dataset
   const action=button.dataset.review==='parking'?'parkingDecide':'vehicleDecide'
   if(!['許可','不許可'].includes(decision)){
     return editForm(decision,`<p>${h(button.getAttribute('aria-label'))}</p>
       <input type="hidden" name="application" value="${h(application)}"><input type="hidden" name="decision" value="${h(decision)}">
       <label class="pt-field"><span>理由（本人に表示）</span><input required maxlength="240" name="reason"></label>`,action,'',decision+'を確定')
   }
   save({action,data:{application,decision}})
 }
}
