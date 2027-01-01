import {claimFields,claimPayment,bindClaim,openClaim,claimSession} from './expense-entry.js'
import {interviewMinutes} from './expense-model.js'
import {durationText,durationCell,openTravelClock,syncDuration,writeDuration} from './travel-clock.js'
import {editFare,setEndpoint,fillFare,journeyKey,savedFlight} from './fare-form.js'
import {bindStopTransfers,unchangedCopies,sheetPages,sheetEntry,setHomeOrigin,syncHomeOrigin,sheetHeader,sheetActionsHTML,bindTransportSheet,savedSlot,sheetKinds,displayColumns,journeyChoices,stopNameText,syncStopName} from './transport-sheet.js'
import {openStopSearch,endpointValues} from './stop-search.js'
import {portraitCard,bindPortrait} from './career-portrait.js'
import {careerSkillTargets,orderedEnvironment} from './career-skills.js'
import {bindHistoryMonths,graduationMaxYear,graduationParts} from './career-month.js'
import {railChoices} from './calendar-rail.js'
import {drivingChart} from './driving-chart.js'
import {operations,bindOperations,shortcuts} from './vehicle-ops.js'
import {takePhotoChanges} from './vehicle-photos.js'
import {registerCard,drivingCard,bindRegister,bindDriving,clientGenderMatches} from './vehicle-register.js'
import {vehicleCards,vehicleDraft,vehicleValues,bindVehicles,policyCards,policyInput,syncParking} from './vehicles.js'
import {postalControl,postalHint} from './address-postal.js'
import {portraitButtons} from './portraits.js'
import {views} from './portrait-model.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'
import {startOf,byTime,weekday} from './calendar-model.js'
import {states,certificates} from './development-model.js'
import {lookupLicense,licenseId,matching} from './license-catalog.js'
import {licenseFields,bindLicenses,licenseNote} from './license-fields.js'
import {licenseState,norm} from './work-model.js'
import {fields,trainingPeriodError,trainingSchoolFromCourse,careerExample,careerDetails,splitCareer,projectKeys,projectMeta,projectLimit,projectPeriodError,careerProjects,transportOperator,buildingDetails,isHouse,contactFullName,sharedPhones,samePhoneText,addressDigits,addressPartValues,streetFromParts,addressLineLimit,profileSections,overviewFields,birthText,ageOn,totals,legFare,commuteCost,interviewCost,interviewLegForEntry,asCommute,employed,schoolRows,legacyHomeFields,contactRows,skillGroups,licenseGroups,levels,completeness} from './engineer-model.js'

const day=v=>h(v||'').replaceAll('-','/')
const number=n=>n.toLocaleString('ja-JP',{maximumFractionDigits:2})
const commands=(op,label,id='',style='')=>`<button type="button" class="eg-btn ${style}" data-eg="${op}" data-id="${h(id)}">${label}</button>`
const add=(op,label)=>commands(op,I('plus',16)+label,'','eg-primary')
const jump=(tab,title)=>commands('to',title,tab)
const card=(title,body,tools='',cls='')=>`<section class="eg-card ${cls}"><div class="eg-cap"><h2>${title}</h2>${tools}</div><div class="eg-body">${body}</div></section>`
const blank=msg=>`<p class="eg-empty">${msg}</p>`
const grid=(body,n=2)=>`<div class="eg-grid eg-cols-${n}">${body}</div>`
const fixed=(label,value,attr='')=>`<div class="eg-line"><span>${label}</span><output ${attr}>${h(value||'未登録')}</output></div>`
const badge=(s,cls='')=>`<span class="eg-tag ${cls}">${h(s)}</span>`
const table=(labels,rows,empty)=>rows.length?`<div class="eg-table"><table><thead><tr>${labels.map(x=>'<th scope="col">'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map((val,i)=>`<td data-label="${labels[i]}">${val||'—'}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`:blank(empty)
const listButtons=(type,id)=>`<div class="eg-tools">${commands(type,'編集',id)}${commands(type+'Remove','削除',id,'eg-danger')}</div>`
const caption=(title,note,save=false)=>`<div class="eg-heading"><div><h2>${title}</h2><p>${note}</p></div>${save?'<div class="eg-tools"><small class="eg-dirty" role="status">未保存</small><button type="submit" class="eg-btn eg-primary">変更を保存</button></div>':''}</div>`
const hint=msg=>`<p class="eg-hint">${msg}</p>`
const tiles=values=>`<div class="eg-tiles">${values.map(([label,value,sub,tab])=>{
 const html=`<span>${label}</span><strong>${value}</strong>${sub?'<small>'+sub+'</small>':''}`
 return tab?commands('to',html,tab,'eg-tile'):`<div class="eg-tile">${html}</div>`
}).join('')}</div>`
const links=(groups,op)=>groups.map(([group,items])=>`<div class="eg-group"><h3>${group}</h3><div class="eg-tools">${items.map(label=>commands(op,h(label),label)).join('')}</div></div>`).join('')
const historyMonthButton=(row,label,extra='')=>`<button type="button" class="eg-month-open${extra}" aria-label="${row}の${label}を選択" title="${label}を選択" aria-haspopup="dialog">${I('calendar-days',18)}</button>`
function graduationDate({outYear,outMonth},index,label){
 const year=String(outYear||''),month=outMonth?String(outMonth).padStart(2,'0'):''
 const partial=Boolean(year)!==Boolean(month)
 const date=year||month?year+'-'+month:''
 const attr=partial?`type="text" readonly data-partial="${h(date)}"`:'type="month"'
 const value=partial?`${year||'----'}年${month||'--'}月`:date
 return `<div class="eg-line eg-contact-input input-group"><input ${attr} name="schools-${index}-outDate" value="${h(value)}" class="form-control" aria-label="${label}の卒業年月" min="1900-01" max="${graduationMaxYear}-12">${historyMonthButton(label,'卒業年月')}</div>`
}
const trainingMonth=value=>value?value.replace('-','年')+'月':'----年--月'
const control=(group,values,prefix='',cell=false)=>key=>{
 const [label,type='text',min,max,step=1]=fields[group][key],name=prefix+key
 const isStopName=group==='stops'&&key==='name'
 const legCell=(group==='routes'||group==='interviewLegs')&&cell&&prefix!=='batch-'
 const value=isStopName?stopNameText(values.type,values.name):values[key]??''
 const required=segmentRequired(group,key)&&segmentStarted(values)
 if(type==='checkbox')return `<label class="eg-same"><input type="checkbox" name="${name}" ${value?'checked':''}>${label}</label>`
 const buildingKey=group==='address'&&buildingDetails[key]
 const noFare=values.by==='徒歩'&&(group==='interviewLegs'&&key==='fee'||group==='routes'&&(key==='fee'||key==='pass'))
 const disabled=noFare||buildingKey&&isHouse(values[buildingKey])?' disabled':''
 let input
 if(legCell&&['from','to','operator','line'].includes(key)){
   input=`<textarea name="${name}" class="form-control eg-leg-text" aria-label="${label}" rows="1" maxlength="150"${required?' required':''}>${h(value)}</textarea>`
 }else if(historyKind(group)&&type==='textarea'){
   const rows=key==='detail'?4:key==='environment'?5:2
   const text=key==='environment'?orderedEnvironment(value):value
   input=`<textarea name="${name}" class="form-control" aria-label="${label}" rows="${rows}" maxlength="${max}">${h(text)}</textarea>`
 }else if(type==='addressLine'){
   input=`<textarea name="${name}" aria-label="${label}" rows="1" class="form-control" maxlength="${addressLineLimit}"${disabled}>${h(value)}</textarea>`
 }else if(Array.isArray(type)){
   const choices=(key==='emergencyRelation'||(group==='interviewLegs'||group==='routes')&&key==='by')&&value&&!type.includes(value)?[value,...type]:type
   const options=choices.map((v,i)=>{
     const id=type===levels?String(i+1):v
     // Keep the saved degree values, but leave graduation status to its own row.
     const title=group==='schools'&&key==='degree'?v.replace(/(卒業|修了)$/,''):
       group==='basic'&&key==='scout'?v==='受け付ける'?'許可する':'許可しない':v
     return `<option value="${h(id)}" ${String(value)===id?'selected':''}>${h(title)}</option>`
   }).join('')
   input=`<select name="${name}" class="form-select" aria-label="${label}"${required?' required':''}${disabled}><option value="">${group==='schools'&&key==='degree'?'学校区分':'未設定'}</option>${options}</select>${I('chevron-down',16)}`
 }else{
   const attr=type==='number'?`min="${min}" max="${max}" step="${step}" inputmode="${step===1?'numeric':'decimal'}"`:type==='zip'?'inputmode="numeric" placeholder="例 4710025" maxlength="12"':type==='tel'?'inputmode="tel" maxlength="30" placeholder="例 '+(key.toLowerCase().endsWith('mobile')?'09012345678':'0312345678')+'"':type==='month'?'min="1900-01" max="2099-12"':type==='date'?'min="1900-01-01" max="2199-12-31"':type==='datetime-local'?'min="1900-01-01T00:00" max="2199-12-31T23:59" step="60"':`maxlength="${type==='email'?254:max??150}"`
   const list=group==='stops'&&type==='text'?` list="eg-stop-${key}"`:''
   input=`<input type="${type==='zip'?'text':type}" name="${name}" value="${h(value)}" class="form-control" aria-label="${label}"${list} ${attr} ${required?'required':''}${disabled}>`
 }
 if(group==='careers'&&(key==='phase'||key==='style')){
   input+=`<button type="button" class="cs-row-pick" data-career-picker="${key}" aria-label="${label}を選択" title="${label}を選択" aria-haspopup="dialog">${I('search',17)}<span>選択</span></button>`
 }
 if(historyKind(group)&&type==='month'){
   input+=historyMonthButton(segmentName(group,Number(prefix.split('-')[1])),label)
   if(group==='trainingSchools')input+=`<span class="eg-training-month" aria-hidden="true">${h(trainingMonth(value))}</span>`
 }
 if(legCell&&key==='to'){
   const action=segmentName(group,Number(prefix.split('-')[1]))+'の'+label+'を検索'
   input+=`<button class="eg-endpoint" type="button" data-eg="searchEndpoint" data-id="${key}" aria-label="${action}" title="${label}を検索" aria-haspopup="dialog">${I('search',17)}</button>`
 }
 if(isStopName){
   const station=values.type==='最寄り駅'
   const shortName=station&&value&&value===values.name?' data-original-stem':''
   input+=`<span class="input-group-text" data-stop-unit${shortName}${station?'':' hidden'}>${station?'駅':''}</span>`
 }
 const unit=cell&&group!=='routes'&&group!=='interviewLegs'&&type==='number'?label.match(/（(円|km|日|分)）$/)?.[1]:null
 if(unit)input+=`<span class="input-group-text eg-unit">${unit}</span>`
 if(buildingKey)return `<div class="eg-line eg-contact-input eg-building input-group">${input}<small>一戸建てのため入力不要</small></div>`
 const date=type==='date'&&cell||type==='datetime-local'
 if(date)input+=`<output class="input-group-text" aria-label="曜日" aria-live="polite">${weekday(value.slice(0,10))}</output>`
 if(cell)return `<div class="eg-line eg-contact-input${date?' sc-date':''} input-group">${input}</div>`
 const title=group==='address'&&key.startsWith('home')?label.replace(/^実家の?/,''):label
 return `<label class="eg-line input-group${date?' sc-date':''}"><span class="input-group-text">${title}</span>${input}</label>`
}
const rows=(group,values)=>(keys,n)=>grid(keys.split(' ').map(control(group,values)).join(''),n)
const headingMap={
 basic:['本人基本情報','氏名、顔写真、就業ステータスと公開範囲を管理します。'],
 address:['住所・連絡先','実家・現住所・緊急連絡先者の住所と連絡先を管理します。'],
 vehicles:['乗り物情報','通勤に使いたい乗り物を選んでください。複数選択できます。'],
 vehicleChecks:['乗り物情報','社員の運転免許証と保険の確認状況を管理します。'],
 vehicleRegister:['乗り物情報','自社の営業とエンジニアの車両ごとに、派遣元として通勤と駐輪・駐車の許可を個別に判定します。'],
 vehicleInbox:['通勤許可申請','自社宛ての申請について、派遣先として車両ごとに許可・不許可を判定します。'],
 vehiclePolicy:['乗り物の利用設定','乗り物ごとに通勤の可否を設定します。駐輪場・駐車場が「あり」の場合は、場所の名称と許可申請の要否を設定できます。'],
 commute:['交通費','最寄り交通機関の№を選ぶと、「派遣面接の交通費（1回分）」の経路に反映されます。'],
 interviewExpense:['面接交通費申請','最寄り交通機関で選んだ区間に出発地や運賃を入力し、面接1回分の交通費を申請できます。'],
 monthlyCommute:['通勤費申請','「面接の経路を使う」で、申請者情報・案件先情報・経路を引き継げます。'],
 education:['学歴・職務経歴','学校・職業訓練校・勤務先ごとに追加できます。年月欄を開き、西暦4桁を入力して月を選び、「決定」を押してください。'],
 skills:['ITスキル・開発経験','1行に1つずつ入力してください。保存すると本人のスキルシートにも反映されます。空行は保存されません。'],
 licenses:['ライセンス','資格・免許・検定の取得状況と更新期限を管理します。'],
 courses:['職業訓練・研修','受講した講座と研修の進捗を管理します。'],
 contract:['現在の就業・契約情報','勤務先や契約の更新予定を管理します。'],
 wishes:['希望条件・スカウト','案件探しに必要な条件を設定します。']
}

function birthControl(value){
 const text=birthText(value)
 return `<label class="eg-line eg-birth"><span>生年月日</span><button type="button" data-birth-open aria-haspopup="dialog" aria-label="生年月日を選択" aria-describedby="eg-birth-value"><span id="eg-birth-value" data-birth-value>${h(text||'年月を選択')}</span>${I('calendar-days',19)}</button><input type="hidden" name="birth" aria-label="生年月日" value="${h(value||'')}"></label>`
}
function personalCard(w,draft){
 const {basic:b,contract:c}=w.engineer
 const identity=fixed('会員番号',w.planning.memberNumber)+fixed('会員種別','エンジニア会員（派遣元所属社員）')
 const heading='エンジニアの基本情報'
 const name=[b.family,b.given].filter(Boolean).join(' ')||b.display||w.me.name
 if(!draft){
   const info=grid(identity+fixed('氏名',name)+fixed('職種',b.role??w.person.role)+
     fixed('生年月日',birthText(b.birth))+fixed('所属企業・雇用元',c.employer)+fixed('自社所属部署',c.department)+
     fixed('派遣・常駐先企業',c.host)+fixed('契約終了日',day(c.end)))
   const bottom=`<div class="eg-profile-actions">${commands('editOverview','基本情報を修正','','eg-primary')}</div>`
   return card(heading,info+bottom,commands('editOverview','基本情報を編集'),'eg-personal')
 }
 const basic={...b,...draft},contract={...c,...draft}
 const f=control('basic',basic),work=control('contract',contract)
 const fields=grid(identity+f('family')+f('given')+f('display')+f('role')+birthControl(basic.birth)+
   fixed('現在の年齢',ageText(basic.birth,w.today),'data-age')+overviewFields.contract.map(work).join(''))
 return card(heading,`<form class="eg-edit eg-profile-edit" data-section="home" autocomplete="off">
   ${hint('会員番号と会員種別は変更できません。更新内容は本人のマイページに保存されます。')}
   ${fields}
   <div class="pt-error" role="alert"></div>
   <div class="eg-profile-actions">${commands('cancelOverview','キャンセル')}<button type="submit" class="eg-btn eg-primary">更新する</button></div>
 </form>`, '<span class="eg-tag">編集中</span>','eg-personal')
}
function ageText(value,today){
 const age=ageOn(value,today)
 return age===''?'未登録':age+' 歳'
}
function overview(w,plans,draft){
 const p=w.engineer,b=p.basic
 const data=completeness(p,w.licenses)
 const offers=w.planning.intros||[],pending=offers.filter(plans.needs).length
 const active=w.active+offers.filter(o=>o.status==='希望'&&!o.plan.result).length
 const upcoming=plans.events().filter(e=>e.date>=w.today).sort(byTime)
 const row=(icon,title,sub,action)=>`<div class="eg-item"><i>${I(icon,21)}</i><div><strong>${h(title)}</strong><small>${h(sub)}</small></div>${action}</div>`
 const offerRows=offers.slice(0,3).map(o=>row('file-text',o.details.title,[o.details.client,o.details.city].filter(Boolean).join(' ｜ '),commands('offer',h(plans.statusOf(o)),o.id,plans.needs(o)?'eg-wait':'eg-quiet'))).join('')
 const recent=upcoming.slice(0,3).map(e=>row('calendar-days',e.title,[day(e.date)+' '+(startOf(e)||''),e.meetPlace||e.destination||e.note].filter(Boolean).join(' ｜ '),commands('day','詳細',e.date))).join('')
 const notes=w.messages.filter(m=>m.to===w.me.key).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,3).map(m=>row(m.read?'check':'messages-square',m.title,day(m.at.slice(0,10)),commands('notice',m.read?'詳細':'未読',m.thread,m.read?'':'eg-quiet'))).join('')
 const progress=data.rows.map(([label,percent,key])=>commands('to',`<span>${label}</span><progress max="100" value="${percent}">${percent}%</progress><b>${percent}%</b>`,key,'eg-meter')).join('')
 const name=b.display||w.me.name
 return `<div class="eg-welcome">おかえりなさい、${h(name)} さん</div>
 <section class="eg-status"><div><h2>現在の就業ステータス　${h(b.status||'未設定')}</h2><p>プロフィールと希望条件を更新し、今後の案件探しに備えましょう。</p></div>${jump('contract','就業情報を確認')}</section>
 ${tiles([['未回答オファー',pending,'件・要確認','pending'],['進行中の案件',active,'件','progress'],['今後の予定',upcoming.length,'件','calendar'],['プロフィール充実度',data.percent+'%','入力状況','completion']])}
 <div class="eg-pairs">
  ${card('求人・オファー',offerRows||blank('オファーが届くとここに表示されます。'),jump('offers','すべて見る'))}
  ${card('直近の予定',recent||blank('今後の予定はありません。'),jump('calendar','カレンダー'))}
  ${card('プロフィール登録状況',progress,jump('basic','確認する'),'eg-completion')}
  ${card('お知らせ',notes||blank('お知らせはありません。'),jump('inbox','すべて見る'))}
 </div>${personalCard(w,draft)}`
}
function identityCard(w,kind,details){
 const photo=`<div class="eg-photo" data-eg-photo role="group" aria-label="顔写真登録・変更">${portraitButtons}</div>`
 const note='<p id="eg-photo-note">写真は個別で保存しますが、写真の形態はJPG・PNG・WebPでお願いします。</p>'
 const controls=`<div class="eg-photo-actions">${Object.entries(views).map(([key,title])=>`
   <div class="eg-line" role="group" aria-label="${title}の写真">
     <span>${title}</span>
     <div class="eg-tools">
       <label class="eg-btn eg-choose">ファイルを選択<input type="file" data-picture="${key}" aria-label="${title}のファイルを選択" accept="image/jpeg,image/png,image/webp" aria-describedby="eg-photo-note"></label>
       <button type="button" class="eg-btn" data-eg="photo" data-id="${key}" aria-label="${title}の写真を編集・削除">写真を編集・削除</button>
     </div>
   </div>`).join('')}</div>`
 const body=grid(fixed('会員番号',w.planning.memberNumber)+fixed('会員種別',kind)+details+controls)
 return card('本人基本情報',`<div class="eg-basic">${photo}${body}</div>`,note)
}
function employmentStatus(current){
 const [label,options]=fields.basic.status
 const selected=options.includes(current)?current:''
 const choices=[...options,''].map(value=>`<label>
   <input type="radio" name="status" value="${h(value)}"${value===selected?' checked':''}>
   <span>${h(value||'未設定')}</span>
 </label>`).join('')
 return `<fieldset class="eg-employment"><legend>${label}</legend><div>${choices}</div></fieldset>`
}
function birthAndGender(b,today){
 const [label,options]=fields.basic.gender
 const choices=options.map(value=>`<label><input type="radio" name="gender" value="${value}"${value===b.gender?' checked':''}>${value}</label>`).join('')
 return `<div class="eg-grid eg-bio">
   ${birthControl(b.birth)}
   <div class="eg-line eg-gender" role="radiogroup" aria-labelledby="eg-gender-label">
     <span id="eg-gender-label">${label}</span><div>${choices}</div>
   </div>
   ${fixed('現在の年齢',ageText(b.birth,today),'data-age')}
 </div>`
}
function basic(w){
 const b=w.engineer.basic,f=control('basic',b)
 const details=['family','given','familyKana','givenKana'].map(f).join('')+
   birthAndGender(b,w.today)+f('display')+f('handle')+f('role')+employmentStatus(b.status)
 return identityCard(w,'エンジニア会員',details)+
   card('公開・共有設定',grid(f('scout')+f('sharing'))+hint('スカウト受付は「希望条件・スカウト」と共通です。現在は本人限定の試作版のため、企業への公開や送信は行いません。'))
}
function freelanceBasic(w,draft){
 const f=w.free
 const details=fixed('表示名',f.name)+fixed('専門分野',f.role)+
   birthAndGender(draft??w.freelanceBasic??{},w.today)+
   fixed('稼働可能日数',f.days?'週'+f.days+'日':'')+fixed('勤務場所',f.mode)+
   fixed('希望月額',f.fee?number(f.fee)+' 円':'')+fixed('参画可能日',day(f.start))+
   fixed('対応技術',f.skills)
 return identityCard(w,'エンジニア会員（フリーランス）',details)+
   '<div class="eg-tools"><button type="button" data-pt="profile" class="eg-btn">業務委託プロフィールを編集</button></div>'
}
const numberHead='<th scope="col" class="eg-row-number">№</th><th scope="col">項目</th>'
const rowHead=(i,label)=>`<td class="eg-row-number">${i+1}</td><th scope="row">${label}</th>`
function contacts(p){
 const values=p.address
 const ownName=contactFullName(p.basic)
 const input=control('address',values,'',true)
 const cell=(key,who)=>{
   if(key==='contactName')return `<td data-person="本人"><div class="eg-line eg-contact-input eg-contact-name">
     <input type="text" name="contactName" value="${h(ownName)}" aria-label="本人の名前（自動反映）" readonly placeholder="未登録">
     <small>自動反映</small></div></td>`
   const source=sharedPhones[key]
   let body=key?input(key):'<span class="eg-self">本人</span>'
   if(source)body=`<fieldset class="eg-emergency" aria-label="${fields.address[key][0]}" ${values.emergencySame?'hidden disabled':''}>${body}</fieldset>
     <output class="eg-shared-phone" data-same-phone="${source}" ${values.emergencySame?'':'hidden'}>${h(samePhoneText(values[source]))}</output>`
   return `<td data-person="${who}">${body}</td>`
 }
 return `<div class="eg-contact-box"><table class="eg-contacts" aria-label="本人と緊急連絡先者の連絡先">
   <thead><tr>${numberHead}<th scope="col">本人</th><th scope="col">緊急連絡先者</th></tr></thead>
   <tbody>${contactRows.map(([label,own,other],i)=>`<tr>
     ${rowHead(i,label)}${cell(own,'本人')}${cell(other,'緊急連絡先者')}
   </tr>`).join('')}</tbody>
 </table></div>`
}
function address(p){
 const a={...p.address,...p.address.separateEmergency},field=control('address',a),input=control('address',a,'',true)
 for(const key of Object.values(buildingDetails))if(isHouse(a[key]))a[key]='一戸建て'
 const titles=['実家住所','現住所・転居地住所','緊急連絡先者の住所']
 const currentOnly=a.same?' data-current hidden':' data-current'
 const hiddenColumn=i=>i===1?currentOnly:''
 const currentField=content=>`<fieldset class="eg-current" aria-label="${titles[1]}" ${a.same?'hidden disabled':''}>${content}</fieldset>`
 const postal=(key,i)=>`<div class="eg-postal">
   ${input(key)}
   <button type="button" class="eg-btn" data-eg="postal" data-id="${key}" aria-label="${titles[i]}の自動郵便番号住所検索">${I('search',16)}自動郵便番号住所検索</button>
   <small role="status" data-zip-info></small>
   <label class="eg-line eg-postal-choice" data-zip-choice hidden><select disabled required aria-label="${titles[i]}の候補"></select>${I('chevron-down',16)}</label>
 </div>`
 const lines=[
   ['郵便番号','homeZip','zip','emergencyZip'],
   ['都道府県','homePref','pref','emergencyPref'],
   ['市区町村','homeCity','city','emergencyCity'],
   ['町域・大字名','homeTown','town','emergencyTown'],
   ['小字・通り名等<span class="eg-optional">任意</span>','homeAza','aza','emergencyAza'],
   ['丁目・番地・号','homeStreet','street','emergencyStreet'],
   ['建物種類','homeType','building','emergencyType'],
   ['建物名','homeBuilding','buildingName','emergencyBuilding'],
   ['お部屋番号','homeRoom','room','emergencyRoom']
 ]
 const street=(key,i)=>{
   const values=streetNumbers(a[key]??'')
   const parts=['丁目','番地','号'].map((label,n)=>`<label class="eg-line eg-contact-input">
     <input type="text" inputmode="numeric" maxlength="30" pattern="[0-9０-９]*" aria-label="${titles[i]}の${label}" value="${values?values[n]:''}"${values?'':' disabled'}><span>${label}</span>
   </label>`).join('')
   return `<div data-street>
     <div class="eg-parts">${parts}</div>
     <details${values?'':' open'}><summary>文字を含む番地を入力</summary>${input(key)}
       <small role="status"></small>
     </details>
   </div>`
 }
 const cell=(key,i)=>{
   const content=/zip$/i.test(key)?postal(key,i):/street$/i.test(key)?street(key,i):input(key)
   const body=i===1?currentField(content):content
   return `<td data-person="${titles[i]}"${hiddenColumn(i)}>${body}</td>`
 }
 const moveRow=`<tr${currentOnly}>${rowHead(lines.length,'転居年月日<span class="eg-optional">任意</span>')}
   <td data-person="${titles[0]}"><div class="eg-line eg-unneeded"><small>入力不要</small></div></td>
   <td data-person="${titles[1]}">${currentField(input('moved')+'<small>会社や個人の都合で転居した場合のみ入力してください。</small>')}</td>
 </tr>`
 const matrix=(label,columns,lastRow='')=>`<div class="eg-contact-box"><table class="eg-contacts eg-address-table" aria-label="${label}">
   <thead><tr>${numberHead}${columns.map(i=>`<th scope="col"${hiddenColumn(i)}>${i===2?'入力内容':titles[i]}</th>`).join('')}</tr></thead>
   <tbody>${lines.map(([title,...keys],index)=>`<tr>${rowHead(index,title)}${columns.map(i=>cell(keys[i],i)).join('')}</tr>`).join('')}${lastRow}</tbody>
 </table></div>`
 const emergency=`<fieldset class="eg-emergency" aria-label="${titles[2]}" ${a.emergencySame?'hidden disabled':''}>${matrix(titles[2],[2])}</fieldset>`
 const shared=`<p class="eg-linked" data-emergency-note role="status" ${a.emergencySame?'':'hidden'}>緊急連絡先者には実家住所と本人のその他電話番号・FAX番号を使用します。携帯電話番号は個別に入力してください。</p>`
 const note=`<p class="eg-linked" role="status" ${a.same?'':'hidden'}>実家住所を現住所として使用します。現住所・転居地住所は別に保存されません。</p>`
 return card('住所一覧',note+matrix('住所一覧',[0,1],moveRow),`<div class="eg-tools eg-address-tools"><div class="eg-link-options">${field('same')}</div><small data-zip-hint>ハイフン不要。${postalHint}</small></div>`,'eg-address')+
   card(titles[2],shared+emergency,`<div class="eg-link-options">${field('emergencySame')}</div>`,'eg-address eg-emergency-address')+
   card('連絡先',contacts({...p,address:a}),'<small>電話番号・FAXはハイフンなしで入力できます。全角・半角どちらも使えます。</small>')
}
const entryTables={
 skills:{title:'保有スキル',action:'newSkill',add:'スキル追加',row:'スキル',limit:50,
   note:'経験期間は年と月（0〜11）に分けて入力します。最終使用年は西暦で入力してください。'},
 schools:{title:'学歴',action:'newSchool',add:'学歴を追加',row:'学歴',limit:50},
 trainingSchools:{title:'職業訓練校通学歴',action:'newTrainingSchool',add:'通学歴を追加',row:'職業訓練校',limit:50},
 careers:{title:'職務経歴',action:'newCareer',add:'職務経歴を追加',row:'職務経歴',limit:50,
   note:'在職中の勤務先は退社年月を空欄にしてください。'},
 stops:{title:'最寄り交通機関',action:'newStop',add:'新規交通機関を追加',row:'交通機関',
   note:'乗降地に駅・バス停・空港・港の名前を入力します。№は複数選択できます。'},
 interviewLegs:{title:'派遣面接の交通費（1回分）',action:'newInterviewLeg',add:'面接の区間を追加',row:'面接区間',
   note:'時間と運賃は片道分を入力します。往復は時間・運賃ともに2倍で集計します。徒歩は0円です。'},
 routes:{title:'案件決定後の通勤費（1か月分）',action:'newRoute',add:'経路を追加',row:'区間',
   note:'定期代は1か月分、距離と時間は片道分を入力します。表の金額は1日分、月額は下の比較欄に表示します。'}
}
const segmentRequired=(kind,key)=>kind==='skills'?['name','level'].includes(key):kind==='stops'?key==='name':
 kind==='trainingSchools'?key==='school':kind==='careers'?['from','company','role'].includes(key):['routes','interviewLegs'].includes(kind)&&['from','to'].includes(key)
const entryLimit=kind=>entryTables[kind].limit??30
const segmentStarted=item=>Object.entries(item).some(([key,v])=>key!=='id'&&key!=='suggestedFrom'&&String(v??'').trim()!=='')
const segmentName=(kind,index)=>`${entryTables[kind].row} ${index+1}`
const amountCell=v=>v==null?'—':number(v)
const yen=v=>v==null?'—':number(v)+' 円'
const entryColumns=kind=>sheetKinds.includes(kind)?displayColumns(kind):Object.keys(fields[kind])
// All three histories share the same numbered sheet and editing controls.
const historyKind=kind=>Object.hasOwn(historyTypes,kind)
const historyTypes={
 trainingSchools:{unit:'校',record:'通学歴',place:'訓練校',name:'school',placeholder:'訓練校名未入力',icon:'clipboard-list',date:'入校年月',
   tag:'training',quantity:'training',addOne:'addTrainingSchool',copy:'copyTrainingSchool',remove:'removeTrainingSchool',sort:'sortTrainingSchools'},
 schools:{unit:'校',record:'学歴',place:'学校',name:'school',placeholder:'学校名未入力',icon:'book-open',date:'卒業年月',
   tag:'school',quantity:'school',addOne:'addSchool',copy:'copySchool',remove:'removeSchool',sort:'sortSchools'},
 careers:{unit:'社',record:'職歴',place:'勤務先',name:'company',placeholder:'会社名未入力',icon:'briefcase-business',date:'入社年月',
   tag:'employer',quantity:'career',addOne:'addEmployer',copy:'copyCareer',remove:'removeCareer',sort:'sortCareers'}
}
function historyCount(kind,slots,used){
 const {unit}=historyTypes[kind]
 return `入力欄 ${slots}${unit}分 / 最大${entryLimit(kind)}${unit}　入力済み ${used}${unit}`
}
function historyQuantity(available,unit){
 return Array.from({length:available||1},(_,i)=>`<option value="${available?i+1:0}">${available?i+1:0}${unit}</option>`).join('')
}
function historyBar(kind,item,index,full){
 const {unit,record,name,placeholder,icon,tag,addOne,copy,remove}=historyTypes[kind]
 return `<div class="eg-history-bar">
   <h3>${I(icon,18)}<span data-${tag}-number>${index+1}${unit}目</span><span data-${tag}-name>${h(item[name]?.trim()||placeholder)}</span></h3>
   <div class="eg-history-actions">
     <button type="button" data-eg="${remove}" class="eg-btn eg-danger" aria-label="${index+1}${unit}目の${record}を削除">${I('minus',16)}この${record}を削除</button>
     <button type="button" data-eg="${addOne}" class="eg-btn"${full?' disabled':''}>${I('plus',16)}1${unit}追加</button>
     <button type="button" data-eg="${copy}" class="eg-btn"${full?' disabled':''}>${I('copy',16)}この${record}を複製</button>
   </div>
 </div>`
}
// Each employer keeps one visible editor. Switching assignments only replaces
// the project fields; employer dates, role, ID and selection stay on the sheet.
const projectEditors=new WeakMap()
const projectUsed=p=>Object.values(p).some(value=>String(value??'').trim())
function projectLabel(p,i){
 const name=p.projectName?.trim()||p.clientName?.trim()||'名称未入力'
 const period=p.projectFrom?'　'+p.projectFrom.replace('-','/')+' 〜 '+(p.projectTo||'').replace('-','/'):''
 return (i+1)+'件目　'+name+period
}
function projectPanel(item){
 const projects=careerProjects(item)
 const options=projects.map((p,i)=>`<option value="${i}">${h(projectLabel(p,i))}</option>`).join('')
 const month=(key,title)=>`<div><span>${title}</span>
   <div class="eg-line eg-contact-input input-group"><input type="month" class="form-control" min="1900-01" max="2099-12" aria-label="${title}" data-project-field="${key}" value="${h(item[key])}">${historyMonthButton('担当案件',title,' eg-project-month')}</div></div>`
 return `<section class="eg-projects" aria-label="担当案件" data-projects="${h(JSON.stringify(projects.slice(1)))}">
   <div class="eg-project-head">
     <strong>担当案件 <span data-project-count aria-live="polite">${projects.length}件分の入力欄</span></strong>
     <div class="eg-history-actions">
       <button type="button" class="eg-btn" data-eg="addProject"${projects.length>=projectLimit?' disabled':''}>${I('plus',16)}案件を追加</button>
       <button type="button" class="eg-btn" data-eg="copyProject"${projects.length>=projectLimit?' disabled':''}>${I('copy',16)}案件を複製</button>
       <button type="button" class="eg-btn eg-danger" data-eg="removeProject">案件を削除</button>
     </div>
   </div>
   <label class="eg-project-switch">編集する担当案件
     <select class="form-select" data-project-select aria-label="編集する担当案件">${options}</select>
   </label>
   <div class="eg-project-fields">
     <div><span>派遣先・就業先企業名</span><div class="eg-line"><input type="text" class="form-control" data-project-field="clientName" aria-label="派遣先・就業先企業名" maxlength="150" value="${h(item.clientName)}"></div></div>
     ${month('projectFrom','案件開始年月')}${month('projectTo','案件終了年月')}
   </div>
   <p class="eg-hint">1〜4行目は会社共通、5行目以降は案件ごとに入力します。継続中は終了年月を空欄にしてください。空の案件は保存されません。</p>
   <p class="eg-project-error" role="alert" hidden></p>
 </section>`
}

function historySheet(kind,item,index,full=false){
 const school=kind==='schools',career=kind==='careers',label=segmentName(kind,index)
 if(career)item=splitCareer(item)
 const controlFor=control(kind,item,kind+'-'+index+'-',true)
 const input=key=>controlFor(key).replace('aria-label="',`aria-label="${label}の`)
 const withUnit=(key,unit)=>input(key).replace('</div>',`<span class="input-group-text">${unit}</span></div>`)
 // Old admission dates remain editable without adding a row to the new sheet.
 const admission=school&&(item.inYear||item.inMonth)?`<details class="eg-admission"><summary>登録済みの入学年月</summary><div class="eg-school-date">${withUnit('inYear','年')}${withUnit('inMonth','月')}</div></details>`:''
 const lines=school?[
   ['卒業年月',graduationDate(item,index,label)],
   ['学校/学校区分',`<div class="eg-school-name">${input('school')}${input('degree')}</div>`],
   ...['faculty','department','major','graduation'].map(k=>[fields.schools[k][0],input(k)])
 ]:entryColumns(kind).map(key=>[fields[kind][key][0],input(key),segmentRequired(kind,key)])
 const id=kind==='careers'&&item.id?` data-career-id="${h(item.id)}"`:''
 const columns=school?'<col class="eg-school-group"><col class="eg-school-key">':'<col class="eg-career-group"><col class="eg-career-key">'
 const detailStart=career?lines.length-Object.keys(careerDetails).length:lines.length
 const body=lines.map(([title,field,required],i)=>{
   const heading=career&&i>=detailStart?title.replace('・','・<wbr>'):title
   const group=school&&i===1?'<th rowspan="4" scope="rowgroup">名前</th>':
     career&&i===detailStart?`<th rowspan="${Object.keys(careerDetails).length}" scope="rowgroup"><span class="eg-career-detail-title">担当業務・実績</span></th>`:''
   const span=(school?i===0||i===5:i<detailStart)?' colspan="2"':''
   const mark=required?'<span class="eg-required">必須</span>':''
   return `<tr><td>${i+1}</td>${group}<th scope="row"${span}>${mark}${heading}</th><td>${field}</td></tr>`
 }).join('')
 return `<div data-segment="${kind}"${id}>
   ${historyBar(kind,item,index,full)}
   ${career?projectPanel(item):''}
   <table class="${school?'eg-school-sheet':career?'eg-career-sheet':'eg-training-sheet'}" aria-label="${label}">
     <colgroup><col class="eg-history-no">${columns}<col></colgroup>
     <thead><tr><th scope="col"><label class="eg-row-select"><input type="checkbox" data-pick-row="${kind}" aria-label="${label}を選択"><span>No.</span></label></th><th scope="col" colspan="2">内容</th><th scope="col">記入欄</th></tr></thead>
     <tbody>${body}</tbody>
   </table>${admission}
 </div>`
}
function trainingIntro(courses){
 const note=hint('訓練校やコースごとに入力します。受講中は修了・退校年月を空欄にしてください。訓練内容は実務経験に含めません。')
 if(!courses.length)return note
 const options=courses.map((c,i)=>`<option value="${i}">${h([c.start.slice(0,7),c.org,c.name].filter(Boolean).join('　'))}</option>`).join('')
 return note+`<div class="eg-training-import">
   <label>職業訓練・研修から転記<select class="form-select" data-training-source>
     <option value="">登録済みの講座を選択</option>${options}
   </select></label>
   <button type="button" class="eg-btn" data-eg="importTraining" disabled>通学歴に転記</button>
   <small>転記後に変更しても元の講座は変わりません。</small>
 </div>`
}
function historyList(kind,items,courses=[]){
 const {title,action,add,limit,note}=entryTables[kind]
 const career=kind==='careers',slots=Math.max(1,items.length),used=items.filter(segmentStarted).length
 const {date,sort,quantity,unit,addOne,place}=historyTypes[kind]
 const tools=`<div class="eg-history-order">
     <span role="status" data-trip-count="${kind}">${historyCount(kind,slots,used)}</span>
     <div class="eg-tools eg-history-sort" role="group" aria-label="${date}で並べ替え">
       <button type="button" class="eg-btn" data-eg="${sort}Desc"${slots<2?' disabled':''}>新しい順に並替</button>
       <button type="button" class="eg-btn" data-eg="${sort}Asc"${slots<2?' disabled':''}>古い順に並替</button>
     </div>
   </div>
   <div class="eg-tools" role="group" aria-label="${title}の編集">
     <button type="button" class="eg-btn eg-danger" data-eg="deleteRows" data-id="${kind}" disabled>選択を削除</button>
     <span class="input-group eg-qty-box"><select class="form-select eg-history-quantity" data-${quantity}-quantity aria-label="追加する${unit}数"${slots>=limit?' disabled':''}>${historyQuantity(limit-slots,unit)}</select></span>
     <button type="button" class="eg-btn eg-primary" data-eg="${action}"${slots>=limit?' disabled':''}>${I('plus',16)}${add}</button>
     ${career?`<button type="button" class="eg-btn eg-primary" data-eg="careerSkills" aria-haspopup="dialog">${I('search',16)}開発・運用環境を選択</button>`:''}
   </div>`
 const records=(items.length?items:[{}]).map((item,i)=>historySheet(kind,item,i,slots>=limit)).join('')
 const intro=kind==='trainingSchools'?trainingIntro(courses):career?`<div class="eg-career-example">${hint(note+' 追加する社数を選ぶと、末尾にまとめて追加できます。空欄の職歴は保存されません。')}<label class="cs-destination input-group" hidden><span class="input-group-text">反映先</span><select data-skill-target class="form-select" aria-label="スキルの反映先"></select></label>${commands('careerExample','架空の記入例を入力')}</div>`:hint('卒業年月が未入力の学校は、どちらの順でも最後に並びます。空欄の学歴は保存されません。')
 const more=`<button type="button" class="eg-btn eg-history-more" data-eg="${addOne}">${I('plus',18)}${place}をもう1${unit}追加</button>`
 return card(title,`${intro}<div data-segments="${kind}">${records}</div>${more}`,tools,'eg-history-card eg-history-list')
}
function entryRow(kind,item,index,slot=null){
 if(historyKind(kind))return historySheet(kind,item,index)
 if(sheetKinds.includes(kind))item=sheetEntry(kind,item)
 const label=segmentName(kind,index)
 const input=control(kind,item.suggestedFrom?{...item,from:item.suggestedFrom}:item,kind+'-'+index+'-',true)
 const cell=k=>input(k).replace('aria-label="',`aria-label="${label}の`)
 const tagged=(key,title)=>cell(key).replace('<input ',`<span class="input-group-text eg-sub-label">${title}</span><input `)
 const cells=entryColumns(kind).map(key=>{
   if(key==='amount'){
     const attr=kind==='routes'?'data-route-amount':'data-visit-amount'
     return `<td ${attr} class="eg-leg-amount" aria-live="polite">${segmentStarted(item)?amountCell(legFare(item)):'—'}</td>`
   }
   if(key==='duration'){
     return `<td>${durationCell(kind+'-'+index+'-',label,item)}</td>`
   }
   if(kind==='routes'&&key==='to')return `<td>${cell('to')}${tagged('km','距離 km')}</td>`
   if(kind==='routes'&&key==='fee')return `<td>${tagged('fee','片道')}${tagged('pass','定期代')}</td>`
   return `<td>${cell(key)}</td>`
 }).join('')
 const suggestion=item.suggestedFrom?` data-suggested-from="${h(item.suggestedFrom)}"`:''
 // Retain the old address values on existing rows and their copies.
 const stopData=kind==='stops'?['base','origin','pref'].filter(key=>item[key]).map(key=>` data-stop-${key}="${h(item[key])}"`).join(''):''
 const journey=kind==='interviewLegs'||kind==='routes'
 const legacy=journey&&item.flight?` data-flight="${h(item.flight)}" data-flight-journey="${h(journeyKey(item))}"`:''
 const ticket=journey&&item.roundTripTotal?` data-ticket-total="${h(String(item.fee))}"`:''
 const saved=slot==null?'':` data-saved-slot="${h(String(slot))}"`
 const no=`<label class="eg-row-select"><input type="checkbox" data-pick-row="${kind}"${saved} aria-label="${label}を選択"><span>${index+1}</span></label>`
 return `<tr data-segment="${kind}"${suggestion}${stopData}${legacy}${ticket}><th scope="row">${no}</th>${cells}</tr>`
}
function entryTable(kind,items,before='',after='',reuse='',slots){
 const {title,action,add,note,row}=entryTables[kind],limit=entryLimit(kind)
 const sheet=sheetKinds.includes(kind)
 const header=sheet?sheetHeader(kind,kind==='routes'?'通勤区間':row):`<thead><tr><th scope="col">№</th>${entryColumns(kind).map(key=>{
   const required=segmentRequired(kind,key)
   return `<th scope="col" data-col="${key}">${fields[kind][key][0]}${required?'<span class="eg-required">必須</span>':''}</th>`
 }).join('')}</tr></thead>`
 const drop=`<button type="button" class="eg-btn eg-danger" data-eg="deleteRows" data-id="${kind}" disabled>削除</button>`
 const used=items.filter(segmentStarted)
 const help=sheet?`<p class="eg-hint" data-sheet-help="${kind}">${note}</p>`:hint(note+' 削除する行は№欄で選択します。')
 return card(title,`${before}<div class="eg-trip-note">${help}<span role="status" data-trip-count="${kind}">${used.length} / ${limit} 件</span></div>
   ${['routes','interviewLegs'].includes(kind)?`<div class="eg-quote" role="status" data-fare-status="${kind}" hidden></div>`:''}
   <div class="eg-trip-scroll" tabindex="0" role="region" aria-label="${title}の入力表">
     <table class="eg-trip${kind==='interviewLegs'?' eg-interview':''}" data-entries="${kind}" aria-label="${title}">
       ${header}
       <tbody data-segments="${kind}">${(items.length?items:[{}]).map((item,i)=>entryRow(kind,item,i,slots?.[i])).join('')}</tbody>
       ${['interviewLegs','routes'].includes(kind)?`<tfoot data-totals="${kind}">${amounts(kind,used)}</tfoot>`:''}
     </table>
   </div>
   ${after}`,
   `<div class="eg-tools" role="group" aria-label="${title}の編集">${reuse}${sheet?sheetActionsHTML(kind,items[0]?.from):''}${drop}<button type="button" class="eg-btn eg-primary" data-eg="${action}"${items.length>=limit?' disabled':''}>${I('plus',16)}${add}</button></div>`,'eg-trip-card')
}
function amounts(kind,list,priced=list){
 const interview=kind==='interviewLegs',sum=totals(list)
 const minutes=interview?interviewMinutes(list):sum.minutes
 const time=durationText(Math.floor(minutes/60),minutes%60)
 const total=interviewCost(priced).total
 const raw=list.every(r=>r.by==='徒歩'||r.by==='自転車'||r.fee!=null&&r.fee!=='')
 const detail=interview?'':`<small>1日分 ／ 片道 ${number(sum.km)} km</small>`
 return `<tr><th scope="row" colspan="6">合計${detail}</th>`+
   `<td aria-label="入力運賃の合計">${raw?number(sum.fee):'—'}</td>`+
   `<td aria-label="${interview?'面接1回分':'通勤1日分'}の金額">${amountCell(total)}</td>`+
   `<td>${sum.count} 区間</td><td><time datetime="PT${minutes}M" aria-label="${interview?'合計移動時間':'片道の合計移動時間'} ${minutes}分">${time}</time></td></tr>`
}
function totalLine(label,amount,rows,interview=false){
 // A round-trip ticket may already include the return fare, but times are always entered one way.
 const minutes=interview?interviewMinutes(rows):totals(rows).minutes
 const hours=Math.floor(minutes/60),rest=minutes%60
 const elapsed=`<div class="eg-duration-total"><span>合計移動時間${interview?'':'<small>（片道）</small>'}</span><time datetime="PT${minutes}M" aria-label="${hours}時間${rest}分">${durationText(hours,rest)}</time></div>`
 return `<div class="eg-fare-total"><h3>合計</h3><span>${label}</span>${elapsed}<strong>${yen(amount)}</strong></div>`
}
function interviewOutput(legs){
 const {total}=interviewCost(legs)
 return (total===null?hint('交通区分と運賃を確認してください。無料区間は0円で入力できます。'):'')+totalLine('面接1回分',total,legs,true)
}
function fareOutput(routes,budget){
 const {day,monthly,withPass,reason}=commuteCost(routes,budget)
 const gap=monthly-withPass
 const help=reason||(withPass==null?'定期代が空欄の区間は都度払いで計算します。':
  monthly==null?'入力した定期代を合計しました。都度払いと比較するには交通区分・片道運賃と通勤日数を入力します。':
  gap===0?'都度払いと定期利用は同額です。':`${gap>0?'定期利用':'都度払い'}が月 ${yen(Math.abs(gap))} 安くなります。`)
 const amount=routes.length?withPass??monthly:0
 return {comparison:`<table aria-label="交通費の試算"><thead><tr><th scope="col">1日分</th><th scope="col">都度払い（月額）</th><th scope="col">1か月定期代を適用</th></tr></thead>
  <tbody><tr><td>${yen(day)}</td><td>${yen(monthly)}</td><td>${yen(withPass)}</td></tr><tr><td colspan="3">${help}</td></tr></tbody></table>`,
  total:totalLine('通勤1か月分',amount,routes)}
}
function readGroup(form,group,prefix){
 return Object.fromEntries(Object.keys(fields[group]).map(k=>[k,form.querySelector(`[name="${prefix}-${k}"]`)?.value??'']))
}
function readVisit(form){
 const visit=readGroup(form,'interviewVisit','visit')
 if(!visit.date)visit.date=form.querySelector('[data-visit-day]')?.dataset?.visitDay||''
 return visit
}
const readBudget=form=>readGroup(form,'commuteBudget','budget')
function fareCard(p){
 const budget=p.commuteBudget||{}
 const {comparison,total}=fareOutput(p.routes,budget)
 const controlFor=control('commuteBudget',budget,'budget-',true)
 return `<h3>月額交通費の比較</h3><div class="eg-cost">
  <table aria-label="月額の計算条件"><thead><tr><th scope="col">月の通勤日数（日）</th><th scope="col">1日分の計算</th></tr></thead>
   <tbody><tr><td>${controlFor('days')}</td><td>片道は運賃の1回分、往復は2回分</td></tr></tbody></table>
  ${hint('定期代は1枚につき1回だけ入力し、同じ定期で乗れる他の区間の定期代には0円を入力してください。')}
  <div data-fare-comparison>${comparison}</div>
 </div>
 ${claimPayment(true)}
 <div data-fare-output aria-live="polite">${total}</div>`
}
function stopLists(){
 return ['operator','line','name'].map(k=>`<datalist id="eg-stop-${k}"></datalist>`).join('')
}
// Suggestions come only from this form and the site's existing railway catalog.
export function stopSuggestions(key,stop,other){
 const pick=(rows,key)=>rows.map(r=>r[key]?.trim()).filter(Boolean)
 const unique=rows=>[...new Set(rows)]
 const same=other.filter(r=>r.type===stop.type)
 const rail=stop.type==='最寄り駅'?railChoices([],stop.operator,stop.line):null
 if(key==='operator')return unique([...pick(same,key),...(rail?.companies||[])].map(transportOperator))
 const operator=same.filter(r=>norm(transportOperator(r.operator))===norm(transportOperator(stop.operator)))
 if(key==='line')return unique([...pick(operator,key),...(rail?.lines||[])])
 const route=operator.filter(r=>norm(r.line)===norm(stop.line))
 return unique([...pick(route,'name'),...(rail?.stations||[])])
}
function suggestStop(event){
 const input=event.target
 if(!input.list?.id.startsWith('eg-stop-'))return
 const index=input.closest('tr').sectionRowIndex
 const stops=readSegments(event.currentTarget,'stops',false,true)
 const [current]=stops.splice(index,1)
 const key=input.name.split('-').pop()
 const values=stopSuggestions(key,current,stops)
 input.list.innerHTML=values.map(value=>{
   const text=key==='name'?stopNameText(current.type,value):value
   return `<option value="${h(text)}"${text!==value?` label="${h(value)}"`:''}></option>`
 }).join('')
}
const pageSheet=tab=>sheetKinds.find(kind=>sheetPages[kind]===tab)
const travelPage=tab=>!!pageSheet(tab)
const savedSlots=(p,kind)=>p.rowSlots?.[kind]??(p[kind]||[]).map((_,i)=>i)
function monthlyCommute(p){
 const routes=p.routes||[]
 const reuse='<button type="button" class="eg-btn" data-eg="reuseInterview">面接の経路を使う</button>'
 return entryTable('routes',routes,claimFields(),fareCard({...p,routes:routes.filter(segmentStarted)}),reuse,savedSlots(p,'routes'))
}
function commute(p){
 const feedback=`<div class="eg-copy-result">
  <p class="eg-copy-feedback" data-copy-feedback role="status"></p>
  <button type="button" class="eg-btn" data-eg="viewInterviewRoute" hidden>面接の経路を確認</button>
 </div>`
 return entryTable('stops',p.stops||[],stopLists(),feedback,'',savedSlots(p,'stops'))
}
function interviewExpense(p){
 const details=p.interviewVisit||{}
 const dateOnly=details.date?.length===10?details.date:''
 const visit=control('interviewVisit',dateOnly?{...details,date:''}:details,'visit-')
 const oldDate=dateOnly?`<div class="eg-visit-previous" data-visit-day="${h(dateOnly)}">
   <span>登録済みの面接日　${h(dateOnly.replaceAll('-','/'))}（${weekday(dateOnly)}）　時刻未設定</span>
   <button type="button" data-eg="clearVisitDate">日付をクリア</button></div>`:''
 const legs=(p.interviewLegs||[]).map(interviewLegForEntry)
 const summary=`<div data-visit-output aria-live="polite">${interviewOutput(legs.filter(segmentStarted))}</div>`
 return entryTable('interviewLegs',legs,claimFields(visit)+oldDate,claimPayment()+summary,'',savedSlots(p,'interviewLegs'))
}
function education(p){
 const statusKeys=['judge','employment']
 const statusField=control('education',p.education,'',true)
 const status=`<table class="eg-employment-sheet" aria-label="就業状況">
   <thead><tr>${statusKeys.map(key=>`<th scope="col">${fields.education[key][0]}</th>`).join('')}</tr></thead>
   <tbody><tr>${statusKeys.map(key=>`<td>${statusField(key)}</td>`).join('')}</tr></tbody>
 </table>`
 return card('就業状況',status,'','eg-history-card')+
   portraitCard({schools:schoolRows(p.education),trainingSchools:p.education.trainingSchools,careers:p.careers})+
   historyList('schools',schoolRows(p.education))+
   historyList('trainingSchools',p.education.trainingSchools||[],p.courses)+
   historyList('careers',p.careers)
}
function contract(w){
 const r=rows('contract',w.engineer.contract)
 const assignments=w.assignments.map(a=>[h(a.title),day(a.end),h(a.owner),commands('compose','営業に相談',a.owner)])
 const cases=(w.planning.intros||[]).filter(o=>o.status==='希望'&&!o.plan.result)
 return card('就業・契約情報',r('form employer department mode host hostDept')+'<h3>契約期間・更新</h3>'+r('renewal start end',3)+r('returnPlan returnDate next nextHost nextDate resign')+
 hint('本人の管理用です。入力しても派遣元の契約記録は変更されません。'))+
 card('進行中の案件',table(['配属中の案件','終了日','担当営業','操作'],assignments,'配属中の案件はありません。')+
 cases.map(o=>commands('offer',h(o.details.title)+'　'+h('エントリー済み'),o.id)).join(''),jump('offers','求人紹介履歴'))
}
function wishes(p){
 const r=rows('wishes',p.wishes)
 return card('希望勤務地・働き方',r('pref cities limit shift move remote salary start')+r('duties',1))+
 card('スカウト設定',r('scout outside')+hint('「本人基本情報」のスカウト受付と連動します。希望月給は月額で管理します。'))
}


const aliases={'情報処理安全確保支援士':'情報処理安全確保支援士試験','Oracle認定 Javaプログラマ Silver':'Oracle Certified Java Programmer Silver SE 17','普通自動車第一種運転免許':'普通自動車第一種免許','MOS Excel':'MOS Excel 365'}
function skills(p){
 // Saved experience is in total months. Drafts already contain separate fields.
 const items=p.skills.map(s=>Object.hasOwn(s,'years')?s:{
   ...s,years:Math.floor(s.months/12),months:s.months%12
 })
 return entryTable('skills',items)+card('技術分野',
   hint('スキル名を選ぶと表の空欄に入ります。入力済みの場合は該当する行に移動します。')+links(skillGroups,'pickSkill'))
}
function licenses(w){
 const held=w.licenses.map((l,i)=>{
   const cert=lookupLicense(l.name),state=licenseState(l,w.today)
   const warn=l.until&&state!=='有効'
   return [h(cert?.full||l.name),h(cert?.grade||'—'),day(l.earned),day(l.until)||(l.term==='無期限'?'なし':h(l.term)),badge(state,warn?'eg-wait':''),listButtons('license',i)]
 })
 return card('保有ライセンス',table(['名称','等級・区分','取得日','有効期限','状態','操作'],held,'保有ライセンスは未登録です。')+hint(licenseNote),
   `<div class="eg-tools">${commands('license',I('plus',16)+'ライセンスを追加')}<button type="button" data-eg="qualifications" aria-haspopup="dialog" class="eg-btn eg-primary">${I('search',16)}保有資格を選択</button></div>`)+
 card('資格・免許検索',`<label class="eg-query">${I('search',18)}<input type="search" data-license-query placeholder="資格名・免許名・分野で検索" aria-label="資格・免許検索"></label><div data-license-groups>${links(licenseGroups,'pickLicense')}</div>`,commands('custom','一覧にない資格を登録'))
}
function courses(p){
 return card('職業訓練・研修',table(['研修・講座名','実施機関','期間・進捗','操作'],p.courses.map(x=>[h(x.name),h(x.org),day(x.start)+' ～ '+day(x.end)+'　'+badge(x.status),listButtons('course',x.id)]),'受講履歴は未登録です。'),add('course','新規登録'))
}
function sectionValues(form,tab,draft=false){
 if(tab==='home')return Object.fromEntries(Array.from(form.querySelectorAll('[data-overview-change]'),el=>[el.name,el.value]))
 if(tab==='skills')return {skills:readSegments(form,'skills',false,draft)}
 if(tab==='education')return {
   judge:form.elements.namedItem('judge').value,employment:form.elements.namedItem('employment').value,
   schools:readSegments(form,'schools',false,draft),trainingSchools:readSegments(form,'trainingSchools',false,draft),
   careers:readSegments(form,'careers',false,draft)
 }
 if(travelPage(tab)){
   const kind=pageSheet(tab)
   const values={[kind]:readSegments(form,kind,false,draft)}
   if(kind==='routes')values.commuteBudget=readBudget(form)
   if(kind==='interviewLegs')values.interviewVisit=readVisit(form)
   if(draft)values.rowSlots={[kind]:Array.from(form.querySelectorAll(`[data-pick-row="${kind}"]`),savedSlot)}
   else values.scope={routes:'monthly',interviewLegs:'interview',stops:'stops'}[kind]
   return values
 }
 const values=Object.fromEntries(new FormData(form))
 if(tab==='vehiclePolicy'&&draft){
   for(const el of form.querySelectorAll('.ve-lot-name,[data-lot-extra] input,[data-lot-permit] :checked'))values[el.name]=el.value
 }
 if(tab==='vehicles')return draft?vehicleDraft(form,values):vehicleValues(values)
 if(tab==='address'){
   delete values.contactName
   // Wrapped address lines are submitted as a single line, including pasted text.
   for(const [name,value] of Object.entries(values)){
     if(fields.address[name]?.[1]==='addressLine')values[name]=value.replace(/[\r\n\t]+/g,' ')
   }
   values.same=form.elements.namedItem('same').checked
   values.emergencySame=form.elements.namedItem('emergencySame').checked
   // Restore temporarily disabled entries when switching tabs before saving.
   if(draft)for(const key of Object.keys(buildingDetails)){
     const el=form.elements.namedItem(key)
     if(el.disabled)values[key]=el.value
   }
   if(draft&&values.emergencySame)for(const el of form.querySelectorAll('.eg-emergency [name]'))values[el.name]=el.value
   // Keep the separate residence in the unsaved draft only, so unchecking restores it.
   if(draft&&values.same)for(const el of form.querySelectorAll('.eg-current [name]'))values[el.name]=el.value
 }
 return values
}
export function captureDraft(root,drafts){
 const form=root.querySelector('.eg-edit')
 if(!form)return
 const tab=form.dataset.section
 if(tab==='interviewExpense'){
   const targets=Array.from(form.querySelectorAll('[data-pick-row="interviewLegs"]:checked'),el=>el.closest('tr').sectionRowIndex)
   drafts.set('interviewTargets',targets)
 }
 if(!form.dataset.dirty)return
 const draft=sectionValues(form,tab,true)
 if(tab==='interviewExpense')draft.stopCopies=unchangedCopies(draft,drafts.get(tab)?.stopCopies)
 drafts.set(tab,draft)
}
export function engineerPage(tab,w,plans,draft){
 const desk=w.me.desk
 if(tab==='home'&&desk==='engineer')return `<div class="eg">${overview(w,plans,draft)}</div>`
 if(!profileSections(desk).some(([key])=>key===(travelPage(tab)?'commute':tab)))return ''
 const freeBasic=desk==='freelance'&&tab==='basic'
 const heading=freeBasic?['本人基本情報','顔写真、生年月日と性別を管理します。']:headingMap[tab]
 if(draft&&!freeBasic&&!['address','vehiclePolicy','vehicles','vehicleRegister'].includes(tab)){
   const edits=travelPage(tab)||tab==='skills'?draft:tab==='education'?{education:draft,careers:draft.careers}:{[tab]:draft}
   w={...w,engineer:{...w.engineer,...edits}}
 }
 const p=w.engineer??w.salesVehicle??w.freelanceVehicle,editable=tab==='vehiclePolicy'?w.vehiclePolicy.companies.length>0:['basic','education','skills','contract','wishes','address','vehicles','commute','interviewExpense','monthlyCommute'].includes(tab)
 const body={basic:()=>freeBasic?freelanceBasic(w,draft):basic(w),address:()=>address({
   basic:desk==='engineer'?p.basic:{display:w.me.name},
   address:draft??(desk==='engineer'?p.address:w.memberAddress)??{}
 }),vehicles:()=>operations(w,card,'before')+vehicleCards(p,draft??p.vehicles,card,w)+drivingCard(w,draft??p.vehicles,card)+operations(w,card),
   vehicleChecks:()=>operations(w,card,'hr'),
   vehicleRegister:()=>registerCard(w,card)+drivingChart(w.drivingStats)+operations(w,card),vehicleInbox:()=>registerCard(w,card)+operations(w,card),vehiclePolicy:()=>policyCards(w.vehiclePolicy,draft,card),commute:()=>commute(p),interviewExpense:()=>interviewExpense(p),monthlyCommute:()=>monthlyCommute(p),education:()=>education(p),skills:()=>skills(p),
   licenses:()=>licenses(w),courses:()=>courses(p),contract:()=>contract(w),wishes:()=>wishes(p)}[tab]()
 const tag=editable?'form':'div'
 return `<${tag} data-section="${tab}" ${draft?'data-dirty="yes"':''} class="eg${editable?' eg-edit':''}" autocomplete="off">${caption(...heading,editable)}${['vehicles','vehicleRegister','vehicleInbox'].includes(tab)?shortcuts(w):''}${body}
 ${editable?'<div class="eg-foot"><div role="alert" class="pt-error"></div><button type="submit" class="eg-btn eg-primary">変更を保存</button></div>':''}</${tag}>`
}
const segmentInputs=row=>Array.from(row.querySelectorAll('input[name],select[name],textarea[name]'))
const inputKey=el=>el.name.split('-').pop()
function inputValues(kind,controls){
 const item=Object.fromEntries(controls.map(el=>[inputKey(el),el.value]))
 if(kind==='schools'){
   Object.assign(item,graduationParts(controls.find(el=>inputKey(el)==='outDate')))
   delete item.outDate
 }
 return item
}
function projectEditor(row){
 if(projectEditors.has(row))return projectEditors.get(row)
 const box=row.querySelector('[data-projects]')
 if(!box?.dataset?.projects)return null
 const extra=JSON.parse(box.dataset.projects)
 const editor={
   box,select:box.querySelector('[data-project-select]'),index:0,
   meta:Array.from(box.querySelectorAll('[data-project-field]')),
   items:[{},...extra.map(p=>({...p,environment:orderedEnvironment(p.environment||'')}))]
 }
 projectEditors.set(row,editor)
 // After initialization keep one copy of the draft, attached to the employer.
 box.dataset.projects=''
 return editor
}
function snapshotProject(editor,values){
 const {index,items,select,meta}=editor
 const current=Object.fromEntries(projectKeys.map(key=>[key,values[key]??'']))
 for(const el of meta)current[el.dataset.projectField]=el.value
 items[index]=current
 const option=select.options[index],label=projectLabel(current,index)
 if(option.textContent!==label)option.textContent=label
 return current
}
function projectIssue(editor,career){
 for(const [i,p] of editor.items.entries()){
   const message=projectPeriodError(p,career)
   if(message)return {index:i,message:(i+1)+'件目　'+message}
 }
}
function readProjects(row,values,keepBlanks,refresh){
 const editor=projectEditor(row)
 if(!editor)return values
 snapshotProject(editor,values)
 if(refresh){
   const error=editor.box.querySelector('.eg-project-error')
   const issue=projectIssue(editor,values)
   error.hidden=!issue
   if(error.textContent!==(issue?.message||''))error.textContent=issue?.message||''
   editor.box.querySelector('[data-eg="removeProject"]').disabled=editor.items.length===1&&!projectUsed(editor.items[0])
 }
 // Skip unused slots on save, including a blank first slot. Retain them in drafts.
 const projects=keepBlanks?editor.items:editor.items.filter(projectUsed)
 const first=projects[0]||{}
 for(const key of [...projectKeys,...projectMeta])values[key]=first[key]??''
 values.additionalProjects=projects.slice(1)
 return values
}
function showProject(row,editor,index){
 const {items,meta,select,box}=editor
 editor.index=index
 select.selectedIndex=index
 for(const el of segmentInputs(row)){
   const key=inputKey(el)
   if(projectKeys.includes(key))el.value=items[index][key]??''
 }
 for(const el of meta)el.value=items[index][el.dataset.projectField]??''
 box.querySelector('[data-project-count]').textContent=items.length+'件分の入力欄'
 for(const button of box.querySelectorAll('[data-eg="addProject"],[data-eg="copyProject"]'))button.disabled=items.length>=projectLimit
}
function projectHasEdits(row){
 const editor=projectEditor(row)
 return editor&&(editor.items.length>1||editor.meta.some(el=>el.value||el.validity.badInput))
}

// Blank input rows are UI only. Preserve 0 yen and keep validation on partially filled rows.
function readSegments(form,kind,refresh=false,keepBlanks=false){
 const items=[]
 const names=refresh&&kind==='skills'?new Set():null
 const selector=kind==='routes'?'[data-route-amount]':kind==='interviewLegs'?'[data-visit-amount]':null
 const amounts=refresh&&selector?form.querySelectorAll(selector):null
 const rows=form.querySelectorAll(`[data-segment="${kind}"]`)
 rows.forEach((row,i)=>{
   const controls=segmentInputs(row)
   const key=inputKey
   const item=inputValues(kind,controls)
   if(kind==='careers')readProjects(row,item,keepBlanks,refresh)
   if(refresh&&kind==='trainingSchools'){
     controls.find(el=>key(el)==='to').setCustomValidity(trainingPeriodError(item))
     for(const el of controls)if(el.type==='month'){
       const text=el.parentElement.querySelector('.eg-training-month')
       if(text.textContent!==trainingMonth(el.value))text.textContent=trainingMonth(el.value)
     }
   }
   if(refresh&&sheetKinds.includes(kind))syncDuration(row,item,segmentName(kind,i))
   if(kind==='interviewLegs'||kind==='routes'){
     const walk=item.by==='徒歩'
     for(const el of controls){
       const k=key(el)
       if(k==='fee'||k==='pass'){
         if(walk)item[k]=el.value=''
         if(refresh&&el.disabled!==walk)el.disabled=walk
       }
     }
   }
   if(row.dataset?.flight)item.flight=savedFlight(row,item)
   if(row.dataset?.ticketTotal!=null){
     if(item.trip==='往復'&&item.fee===row.dataset.ticketTotal)item.roundTripTotal=true
     else delete row.dataset.ticketTotal
   }
   if(kind==='stops'){
     const name=controls.find(el=>key(el)==='name')
     if(refresh)syncStopName(name,item.type)
     const text=stopNameText(item.type,name?.value)
     // Keep an existing suffix-free name unchanged when editing a different field.
     const original=name?.nextElementSibling?.hasAttribute('data-original-stem')&&name.defaultValue===text
     item.name=item.type==='最寄り駅'&&text.trim()&&!original&&text.length<150?text.trimEnd()+'駅':text
   }
   const suggested=row.dataset?.suggestedFrom
   const used=segmentStarted(suggested&&suggested===item.from?{...item,from:''}:item)
   if(kind==='stops'){
     item.base=row.dataset?.stopBase||''
     item.origin=row.dataset?.stopOrigin||''
     if(used&&row.dataset?.stopPref)item.pref=Number(row.dataset.stopPref)
   }
   if(refresh){
     if(historyKind(kind)){
       const {tag,placeholder,name,remove}=historyTypes[kind]
       const label=row.querySelector(`[data-${tag}-name]`),text=item[name].trim()||placeholder
       if(label.textContent!==text)label.textContent=text
       row.querySelector(`[data-eg="${remove}"]`).disabled=rows.length===1&&!used&&!row.dataset.careerId
     }
     for(const el of controls)if(segmentRequired(kind,key(el)))el.required=used
     if(names){
       const name=controls.find(el=>key(el)==='name'),id=norm(item.name)
       name.setCustomValidity(!id&&used?'スキル名を入力してください。':id&&names.has(id)?'同じスキル名がすでに入力されています。':'')
       if(id)names.add(id)
       const months=controls.find(el=>key(el)==='months')
       months.setCustomValidity(Number(item.years)===75&&Number(item.months)>0?'経験期間は75年までです。':'')
     }
     if(amounts?.[i])amounts[i].textContent=used?amountCell(kind==='interviewLegs'?interviewCost([item]).total:legFare(item)):'—'
   }
   if(kind==='careers'&&row.dataset?.careerId)item.id=row.dataset.careerId
   if(keepBlanks&&!used&&suggested&&item.from===suggested){
     item.suggestedFrom=suggested
     item.from=''
   }
   if(used||keepBlanks)items.push(item)
 })
 if(refresh){
   const counter=form.querySelector(`[data-trip-count="${kind}"]`)
   const count=historyKind(kind)?historyCount(kind,rows.length,items.length):items.length+' / '+entryLimit(kind)+' 件'
   if(counter&&counter.textContent!==count)counter.textContent=count
 }
 return items
}
function streetNumbers(text){
 const values=addressPartValues(text)
 return values&&values.every(x=>x.length<=30)?values:null
}
function bindStreet(box){
 const field=box.querySelector('textarea'),panel=box.querySelector('.eg-parts')
 const parts=[...panel.querySelectorAll('input')],note=box.querySelector('small')
 const details=box.querySelector('details'),summary=box.querySelector('summary')
 function sync(){
   const values=streetNumbers(field.value)
   for(const [i,part] of parts.entries()){
     part.disabled=!values
     part.value=values?values[i]:''
   }
   // A legacy or non-numeric address must stay visible until it can be split.
   if(!values)details.open=true
   summary.hidden=!values
   note.textContent=values?'':'数字の3欄を使うには、この欄を空にしてください。'
 }
 field.addEventListener('input',sync)
 function apply(e){
   if(e.isComposing)return
   const part=e.target
   part.value=addressDigits(part.value).replace(/\D/g,'')
   field.value=streetFromParts(parts.map(el=>el.value))
 }
 panel.oninput=panel.oncompositionend=apply
 sync()
 return sync
}
function setupForm(form,tab,w,save,drafts,syncClaim,toast){
 const updatePortrait=tab==='education'?bindPortrait(form,toast):null
 const field=k=>form.elements.namedItem(k)
 const val=k=>field(k).value
 let postal
 const streetEditors=tab==='address'?Array.from(form.querySelectorAll('[data-street]'),bindStreet):[]
 const refreshStreets=()=>streetEditors.forEach(refresh=>refresh())
 function sync(){
   if(tab==='basic'){
     form.querySelector('[data-age]').textContent=ageText(val('birth'),w.today)
   }
   if(tab==='address'){
     const same=field('same').checked,current=form.querySelector('.eg-current')
     // When the only address is the original residence, keep it on first linking.
     if(same&&!current.hidden&&!Object.keys(legacyHomeFields).some(k=>val(k).trim())){
       for(const [home,key] of Object.entries(legacyHomeFields))field(home).value=val(key)
       refreshStreets()
     }
     for(const [key,type] of Object.entries(buildingDetails)){
       field(key).disabled=isHouse(val(type))
     }
     if(same&&!current.hidden)postal?.zip.reset()
     for(const node of form.querySelectorAll('[data-current]'))node.hidden=same
     for(const group of form.querySelectorAll('.eg-current'))group.hidden=group.disabled=same
     form.querySelector('.eg-linked').hidden=!same
     const shared=field('emergencySame').checked
     if(shared&&!form.querySelector('.eg-emergency').hidden)postal?.emergencyZip.reset()
     for(const group of form.querySelectorAll('.eg-emergency'))group.hidden=group.disabled=shared
     for(const note of form.querySelectorAll('[data-emergency-note]'))note.hidden=!shared
     for(const out of form.querySelectorAll('[data-same-phone]')){
       out.hidden=!shared
       if(shared)out.textContent=samePhoneText(val(out.dataset.samePhone))
     }
   }
   if(tab==='commute')readSegments(form,'stops',true)
   if(tab==='interviewExpense'){
     const oldDate=form.querySelector('[data-visit-day]')
     if(oldDate?.dataset?.visitDay)oldDate.hidden=!!field('visit-date').value
     const legs=readSegments(form,'interviewLegs',true)
     syncHomeOrigin(form,'interviewLegs')
     const priced=syncClaim?.()||legs
     form.querySelector('[data-visit-output]').innerHTML=interviewOutput(priced)
     form.querySelector('[data-totals="interviewLegs"]').innerHTML=amounts('interviewLegs',legs,priced)
   }
   if(tab==='monthlyCommute'){
     const routes=readSegments(form,'routes',true)
     syncHomeOrigin(form,'routes')
     syncClaim?.()
     form.querySelector('[data-totals="routes"]').innerHTML=amounts('routes',routes)
     const output=fareOutput(routes,readBudget(form))
     form.querySelector('[data-fare-comparison]').innerHTML=output.comparison
     form.querySelector('[data-fare-output]').innerHTML=output.total
   }
   if(tab==='skills')readSegments(form,'skills',true)
   if(tab==='education'){
     const schools=readSegments(form,'schools',true),careers=readSegments(form,'careers',true)
     const trainingSchools=readSegments(form,'trainingSchools',true)
     updatePortrait?.({schools,trainingSchools,careers})
     const auto=val('judge')!=='手動設定'
     field('employment').disabled=auto
     if(auto)field('employment').value=employed({...w.engineer,education:{judge:'自動判定',schools},careers},w.today)
   }
 }
 sync()
 const dirty=()=>{form.dataset.dirty='yes';sync()}
 dirty.refresh=sync
 if(tab==='address'){
   const postalChanged=()=>{refreshStreets();dirty()}
   postal=Object.fromEntries(['homeZip','zip','emergencyZip'].map(k=>[k,postalControl(form,k,postalChanged)]))
   form.onchange=e=>{
     const el=e.target
     if(el.type==='tel'||(/^(?:street|homeStreet|emergencyStreet|room|homeRoom|emergencyRoom)$/.test(el.name)&&/^[0-9０-９]+$/.test(el.value)))el.value=addressDigits(el.value)
     dirty()
   }
 }
 form.oninput=e=>{
   if(tab==='education'&&e.target.hasAttribute?.('data-training-source')){
     form.querySelector('[data-eg="importTraining"]').disabled=e.target.value===''
     return
   }
   if(tab==='education'&&(e.target.hasAttribute?.('data-project-select')||e.target.hasAttribute?.('data-skill-target')||e.target.hasAttribute?.('data-career-quantity')||e.target.hasAttribute?.('data-school-quantity')||e.target.hasAttribute?.('data-training-quantity')))return
   if(travelPage(tab)&&e.target.closest?.('[data-claim-fields]'))return
   if(travelPage(tab)&&e.target.hasAttribute?.('data-duration')){
     if(!e.target.validity.badInput)writeDuration(e.target.closest('tr'),e.target.value,editFare)
     return dirty()
   }
   if(travelPage(tab)&&e.target.dataset?.homeOrigin){
     if(e.type==='input'){
       setHomeOrigin(form,e.target.dataset.homeOrigin,e.target.checked,target=>editFare({target}))
       dirty()
     }
     return
   }
   if(travelPage(tab)&&e.type==='change'&&e.target.name?.endsWith('-operator')){
     e.target.value=transportOperator(e.target.value)
   }
   if(tab==='commute'&&e.isComposing&&e.target.name?.startsWith('stops-'))return
   // Let long transport names wrap visually while retaining single-line
   // values for validation, reuse and the existing profile API.
   if(travelPage(tab)&&e.target.classList?.contains('eg-leg-text')&&!e.isComposing){
     const text=e.target.value.replace(/[\r\n\t]+/g,' ')
     if(text!==e.target.value)e.target.value=text
   }
   if(e.target.dataset?.pickAll||sheetKinds.includes(e.target.dataset?.pickRow))return
   const kind=e.target.dataset?.pickRow
   if(kind){
     form.querySelector(`[data-eg="deleteRows"][data-id="${kind}"]`).disabled=!form.querySelector(`[data-pick-row="${kind}"]:checked`)
   }else if(e.target.type!=='file')dirty()
 }
 if(tab!=='address')form.onchange=form.oninput
 if(travelPage(tab)||tab==='education')form.addEventListener?.('compositionend',form.oninput)
 form.onsubmit=async e=>{
   e.preventDefault()
   if(postal&&Object.values(postal).some(control=>control.pending())){
     const error=form.querySelector('.pt-error')
     error.textContent='住所の検索後にもう一度保存してください。'
     error.scrollIntoView({block:'nearest'})
     return
   }
   if(form.dataset.photoBusy)return
   const data=sectionValues(form,tab)
   if(tab==='education'){
     for(const row of form.querySelectorAll('[data-segment="careers"]')){
       const editor=projectEditor(row)
       if(!editor)continue
       const issue=projectIssue(editor,inputValues('careers',segmentInputs(row)))
       if(!issue)continue
       editor.select.selectedIndex=issue.index
       editor.select.dispatchEvent(new Event('change',{bubbles:true}))
       editor.select.focus()
       editor.box.scrollIntoView({block:'center'})
       return
     }
   }
   const parking=tab==='vehicles'&&e.submitter?.dataset.applyParking
   const apply=tab==='vehicles'&&(parking||e.submitter?.dataset.applyVehicle)
   const change=apply?{action:parking?'parkingApply':'vehicleApply',data:{kind:apply,index:Number(e.submitter.dataset.index),vehicles:data}}:
     tab==='vehiclePolicy'?{action:'vehiclePolicy',data:policyInput(w.vehiclePolicy,data)}:
     travelPage(tab)?{action:'engineerCommute',data}:
     {action:'engineerSection',id:tab,data}
   if(tab==='vehicles'){
     const photos=takePhotoChanges(data)
     if(photos.length)change.vehiclePhotos=photos
   }
   form.querySelector('.pt-error').textContent=''
   await save(change,()=>{
     delete form.dataset.dirty
     drafts.delete(tab)
     const home=drafts.get('home')
     if(home&&overviewFields[tab]){
       for(const key of overviewFields[tab])if(data[key]!==w.engineer[tab][key])delete home[key]
       if(!Object.keys(home).length)drafts.delete('home')
     }
     for(const key of ['basic','wishes'])if('scout' in data&&drafts.has(key))drafts.get(key).scout=data.scout||'受け付けない'
   },form)
   if(form.isConnected)form.querySelector('.pt-error').scrollIntoView({block:'nearest'})
 }
 return dirty
}
function bindOverview(view,w,save,drafts){
 const form=view.querySelector('.eg-profile-edit')
 if(!form)return
 // Only send values changed here. The full profile and contract forms
 // can each hold an independent, unsaved draft.
 function sync(){
   let dirty=false
   for(const [section,keys] of Object.entries(overviewFields)){
     for(const key of keys){
       const field=form.elements.namedItem(key)
       const changed=field.value!==(w.engineer[section][key]??'')
       field.toggleAttribute('data-overview-change',changed)
       if(changed)dirty=true
     }
   }
   form.querySelector('[data-age]').textContent=ageText(form.elements.namedItem('birth').value,w.today)
   form.toggleAttribute('data-dirty',dirty)
   if(!dirty)drafts.delete('home')
 }
 form.oninput=form.onchange=sync
 sync()
 form.onsubmit=async e=>{
   e.preventDefault()
   sync()
   const data=sectionValues(form,'home')
   const cancel=form.querySelector('[data-eg="cancelOverview"]')
   cancel.disabled=true
   try{
     await save({action:'engineerSection',id:'overview',data},()=>{
       form.removeAttribute('data-dirty')
       drafts.delete('home')
       for(const [section,keys] of Object.entries(overviewFields)){
         const draft=drafts.get(section)
         if(draft)for(const key of keys)if(key in data)draft[key]=data[key].trim()
       }
     },form)
   }finally{cancel.disabled=false}
 }
}
export function bindEngineer({root,w,account,tab,plans,staff,field,nav,save,modal,editForm,toast,openMessage,compose,portrait,drafts=new Map()}){
 const view=root.querySelector('#pt-view>.eg')
 if(!view)return
 const p=w.engineer??w.salesVehicle??w.freelanceVehicle
 let claim
 const monthly=tab==='monthlyCommute'
 const dirty=view.matches('form')?setupForm(view,tab,w,save,drafts,()=>claim?.sync(),toast):null
 if(['vehicles','vehicleRegister','vehicleInbox','vehicleChecks'].includes(tab))bindOperations(view,w,field,editForm)
 if(tab==='vehicleChecks')return
 if(tab==='vehicleRegister'||tab==='vehicleInbox'){
   const lookup=tab==='vehicleInbox'?gender=>clientGenderMatches(w.me.key,gender):null
   return bindRegister(view,save,root.querySelector('[data-vr-rail]'),lookup,editForm)
 }
 if(tab==='vehicles'){
   bindDriving(view,dirty,w,editForm,staff)
   return bindVehicles(view,dirty,drafts.get(tab)??p.vehicles,p.travelRules,w)
 }
 if(tab==='vehiclePolicy'){
   view.addEventListener('change',e=>{
     if(e.target.closest('[data-lot-state]'))syncParking(e.target.closest('[data-lot-row]'))
   })
   return
 }
 if(tab==='address')return
 if(['education','basic','home'].includes(tab))bindHistoryMonths(view,w.today)
 if(tab==='home')bindOverview(view,w,save,drafts)
 const careerPicker=tab==='education'?careerSkillTargets(view):null
 const sheets={}
 let releaseTransfers
 if(travelPage(tab)){
   view.addEventListener?.('input',editFare,true)
   view.addEventListener?.('focusin',suggestStop)
   const kind=pageSheet(tab)
   sheets[kind]=bindTransportSheet({
     view,p,save,dirty,toast,drafts,editForm,control,kind,config:entryTables[kind],limit:entryLimit(kind),
     read:()=>sectionValues(view,tab,true),makeRow:(value,i)=>entryRow(kind,value,i)
   })
   if(kind==='interviewLegs'){
     const rows=view.querySelectorAll('[data-segment="interviewLegs"]')
     for(const copy of drafts.get(tab)?.stopCopies||[])rows[copy.index]?.setAttribute('data-stop-copy','')
   }
   if(kind==='stops')releaseTransfers=bindStopTransfers({
     view,drafts,limit:entryLimit('interviewLegs'),refresh:()=>sheets.stops.sync(),
     readStops:()=>readSegments(view,'stops',false,true),readLegs:()=>travelRows('interviewLegs')
   })
 }
 if(tab==='basic'){
   portrait.repaint()
   for(const input of view.querySelectorAll('[data-picture]')){
     input.onchange=()=>{
       const file=input.files[0]
       input.value=''
       if(file)portrait.open(input.dataset.picture,file)
     }
   }
   view.onclick=e=>{
     const target=e.target.closest('[data-eg="photo"]')
     if(target)portrait.open(target.dataset.id)
   }
   return
 }
 if(tab==='licenses'){
   view.querySelector('[data-license-query]').oninput=e=>{
     const q=e.target.value.trim(),target=view.querySelector('[data-license-groups]')
     if(!q){target.innerHTML=links(licenseGroups,'pickLicense');return}
     const names=new Set(matching('',q).map(x=>x.name))
     for(const name of licenseGroups.flatMap(g=>g[1]))if(name.toLowerCase().includes(q.toLowerCase()))names.add(name)
     target.innerHTML=names.size?links([['検索結果　'+names.size+'件',[...names]]],'pickLicense'):blank('一致する資格がありません。一覧にない資格も登録できます。')
   }
 }
 function syncHistoryTools(kind){
   const box=view.querySelector(`[data-segments="${kind}"]`)
   if(!box)return
   const {unit,quantity,addOne,copy,sort}=historyTypes[kind]
   const slots=box.childElementCount,available=entryLimit(kind)-slots
   const select=view.querySelector(`[data-${quantity}-quantity]`)
   select.innerHTML=historyQuantity(available,unit)
   select.disabled=!available
   for(const button of view.querySelectorAll(`[data-eg="${addOne}"],[data-eg="${entryTables[kind].action}"],[data-eg="${copy}"]`))button.disabled=!available
   for(const button of view.querySelectorAll(`[data-eg="${sort}Desc"],[data-eg="${sort}Asc"]`))button.disabled=slots<2
 }
 if(tab==='education'){
   syncHistoryTools('schools')
   syncHistoryTools('trainingSchools')
   syncHistoryTools('careers')
 }
 function removeHistory(kind,targets){
   if(!targets.length)return
   const apply=()=>segment(kind,targets)
   const filled=targets.some(row=>row.dataset.careerId||(kind==='careers'&&projectHasEdits(row))||segmentInputs(row).some(el=>el.value||!el.validity.valid))
   if(!filled)return apply()
   const {tag,unit,record}=historyTypes[kind]
   const labels=targets.map(row=>`<li>${h(row.querySelector(`[data-${tag}-number]`).textContent)}　${h(row.querySelector(`[data-${tag}-name]`).textContent)}</li>`).join('')
   const confirm=editForm(entryTables[kind].title+'を削除',`<p>次の${targets.length}${unit}分の${record}を削除しますか？</p><ul class="eg-removal-list">${labels}</ul><p>「変更を保存」を押すと、削除が確定します。</p>`,kind==='schools'?'removeSchools':kind==='trainingSchools'?'removeTrainingSchools':'removeEmployers','','削除する')
   confirm.onsubmit=e=>{
     e.preventDefault()
     confirm.closest('dialog').close()
     apply()
   }
 }
 function renumberSegments(kind,rows,index=0){
   for(let i=index;i<rows.length;i++){
     const row=rows[i],label=segmentName(kind,i)
     if(historyKind(kind))row.querySelector('table').setAttribute('aria-label',label)
     else row.querySelector('.eg-row-select span').textContent=i+1
     row.querySelector('[data-pick-row]').setAttribute('aria-label',label+'を選択')
     if(historyKind(kind)){
       const {tag,unit,record,remove}=historyTypes[kind]
       row.querySelector(`[data-${tag}-number]`).textContent=(i+1)+unit+'目'
       row.querySelector(`[data-eg="${remove}"]`).setAttribute('aria-label',(i+1)+unit+'目の'+record+'を削除')
     }
     for(const el of segmentInputs(row)){
       const key=inputKey(el)
       el.name=`${kind}-${i}-${key}`
       const title=kind==='schools'&&key==='outDate'?'卒業年月':fields[kind][key][0]
       el.setAttribute('aria-label',label+'の'+title)
       if(historyKind(kind)&&el.nextElementSibling?.matches('.eg-month-open'))el.nextElementSibling.setAttribute('aria-label',label+'の'+title+'を選択')
       if((kind==='interviewLegs'||kind==='routes')&&key==='to'){
         row.querySelector(`[data-eg="searchEndpoint"][data-id="${key}"]`).setAttribute('aria-label',label+'の'+fields[kind][key][0]+'を検索')
       }
     }
   }
 }
 function editProject(op,row){
   const editor=projectEditor(row)
   const {box,select,index,items,meta}=editor
   const invalid=meta.find(el=>el.validity.badInput)
   if(invalid){
     select.selectedIndex=index
     invalid.reportValidity()
     return
   }
   const current=snapshotProject(editor,inputValues('careers',segmentInputs(row)))
   if(op==='selectProject'){
     showProject(row,editor,select.selectedIndex)
     dirty.refresh()
     careerPicker.refresh(row)
     return
   }
   function apply(next,message){
     select.replaceChildren(...items.map((p,i)=>new Option(projectLabel(p,i),String(i))))
     showProject(row,editor,next)
     dirty()
     careerPicker.refresh(row)
     select.focus({preventScroll:true})
     box.scrollIntoView({block:'nearest',inline:'nearest'})
     toast(message)
   }
   if(op==='removeProject'){
     const remove=()=>{
       items.splice(index,1)
       if(!items.length)items.push({})
       apply(Math.min(index,items.length-1),'担当案件を削除しました。')
     }
     if(!projectUsed(current))return remove()
     const confirm=editForm('担当案件を削除',`<p>${h(projectLabel(current,index))} を削除しますか？</p><p>勤務先とほかの案件は残ります。「変更を保存」で確定します。</p>`,'removeProject','','削除する')
     confirm.onsubmit=e=>{
       e.preventDefault()
       confirm.closest('dialog').close()
       remove()
     }
     return
   }
   if(items.length>=projectLimit)return toast('1社につき案件は'+projectLimit+'件までです。')
   const copy=op==='copyProject'
   items.push(copy?{...current}:{})
   apply(items.length-1,copy?'担当案件を複製しました。':'担当案件を追加しました。')
 }
 if(tab==='education')view.addEventListener('change',event=>{
   if(event.target.matches('[data-project-select]'))editProject('selectProject',event.target.closest('[data-segment]'))
 })
 function copyHistory(kind,row){
   // Only copy editable values. The sheet's identity and deletion checkbox stay behind.
   const values=inputValues(kind,segmentInputs(row))
   if(kind==='careers')readProjects(row,values,true,false)
   segment(kind,null,[values])
 }
 function sortHistory(kind,descending){
   const box=view.querySelector(`[data-segments="${kind}"]`)
   // Reuse sheets to retain checkboxes, incomplete input and the active skill target.
   const entries=readSegments(view,kind,false,true).map((item,i)=>{
     const [year,month]=kind==='schools'?[item.outYear,item.outMonth]:item.from.split('-')
     return {year:Number(year),month:Number(month),row:box.children[i]}
   })
   const direction=descending?-1:1
   entries.sort((a,b)=>{
     // Old profiles can have just a year or just a month. Never guess missing dates.
     if(!a.year||!b.year)return Number(!a.year)-Number(!b.year)
     if(a.year!==b.year)return (a.year-b.year)*direction
     if(!a.month||!b.month)return Number(!a.month)-Number(!b.month)
     return (a.month-b.month)*direction
   })
   box.replaceChildren(...entries.map(entry=>entry.row))
   renumberSegments(kind,box.children)
   if(kind==='careers'||kind==='trainingSchools')careerPicker.refresh()
   dirty()
   toast(`${historyTypes[kind].date}（${descending?'新しい順':'古い順'}）に並び替えました。`)
 }
 function segment(kind,removed,copied,amount=1,notice=''){
   const box=view.querySelector(`[data-segments="${kind}"]`)
   const {action}=entryTables[kind],limit=entryLimit(kind)
   const button=view.querySelector(`[data-eg="${action}"]`)
   const rows=box.rows??box.children
   const replaceRoute=kind==='routes'&&copied
   let focus
   if(removed){
     const targets=Array.isArray(removed)?removed:[removed]
     if(!targets.length)return
     const notice=view.querySelector(`[data-fare-status="${kind}"]`)
     if(notice)notice.hidden=true
     const index=targets[0].sectionRowIndex??Array.from(rows).indexOf(targets[0])
     if(kind==='stops')releaseTransfers(targets)
     for(const row of targets)row.remove()
     renumberSegments(kind,rows,index)
     view.querySelector(`[data-eg="deleteRows"][data-id="${kind}"]`).disabled=!historyKind(kind)||!box.querySelector('[data-pick-row]:checked')
     if(!rows.length){
       box.insertAdjacentHTML('beforeend',entryRow(kind,{},0))
       focus=box.lastElementChild.querySelector('input[name],select[name],textarea[name]')
     }else focus=rows[Math.min(index,rows.length-1)].querySelector('[data-pick-row]')
   }else{
     // An existing route is replaced only after confirmation.
     if(replaceRoute)box.replaceChildren()
     if(rows.length>=limit)return toast('登録できるのは'+limit+'件までです。')
     const start=rows.length
     const last=['routes','interviewLegs'].includes(kind)&&box.lastElementChild?.querySelector('[name$="-to"]')?.value
     const additions=copied||Array.from({length:Math.min(limit-start,Math.max(1,amount))},()=>({}))
     box.insertAdjacentHTML('beforeend',additions.map((r,i)=>entryRow(kind,r,start+i,replaceRoute&&i<(p[kind]?.length||0)?i:null)).join(''))
     if(last){
       box.lastElementChild.dataset.suggestedFrom=last
       box.lastElementChild.querySelector('[name$="-from"]').value=last
     }
     if(kind==='careers'&&copied){
       // Keep free text exactly as typed, including unsaved environment edits.
       for(const el of segmentInputs(rows[start]))el.value=copied[0][inputKey(el)]
     }
     if(!replaceRoute)focus=rows[start].querySelector(last?'[name$="-to"]':'input[name],select[name],textarea[name]')
   }
   button.disabled=rows.length>=limit
   if(historyKind(kind))syncHistoryTools(kind)
   if(kind==='careers'||kind==='trainingSchools')careerPicker.refresh()
   sheets[kind]?.sync()
   dirty()
   if(replaceRoute)return
   focus.focus({preventScroll:true})
   if(historyKind(kind)){
     const {unit}=historyTypes[kind],{title}=entryTables[kind]
     focus.closest('[data-segment]').scrollIntoView({block:'start',inline:'nearest'})
     if(copied)toast(notice||`${title}を1${unit}複製しました。`)
     else if(!removed)toast(`${title}を${amount}${unit}分追加しました。`)
   }else focus.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function importTraining(){
   const source=view.querySelector('[data-training-source]')
   if(source.value==='')return
   const value=trainingSchoolFromCourse(p.courses[Number(source.value)])
   const rows=[...view.querySelectorAll('[data-segment="trainingSchools"]')]
   let blank
   for(const row of rows){
     const controls=segmentInputs(row)
     const item=inputValues('trainingSchools',controls)
     if(item.from===value.from&&item.course===value.course&&item.school===value.school){
       row.scrollIntoView({block:'center'})
       return toast('同じ訓練校・コース・入校年月の通学歴があります。')
     }
     if(!blank&&!row.querySelector('[data-pick-row]').checked&&controls.every(el=>!el.value&&el.validity.valid))blank=row
   }
   if(!blank&&rows.length>=entryLimit('trainingSchools'))return toast('通学歴は50校まで登録できます。')
   source.value=''
   view.querySelector('[data-eg="importTraining"]').disabled=true
   const notice='講座を転記しました。内容を確認し「変更を保存」を押してください。'
   if(!blank)return segment('trainingSchools',null,[value],1,notice)
   for(const el of segmentInputs(blank))el.value=value[inputKey(el)]
   careerPicker.refresh()
   dirty()
   blank.querySelector('[name$="-school"]').focus({preventScroll:true})
   blank.scrollIntoView({block:'start'})
   toast(notice)
 }
 function insertCareerExample(){
   const box=view.querySelector('[data-segments="careers"]')
   const rows=Array.from(box.children)
   const current=rows.find(row=>row.querySelector('[name$="-company"]').value===careerExample.company)
   if(current){
     current.scrollIntoView({block:'center'})
     return toast('記入例はすでにあります。入力済みの内容を残しました。')
   }
   // Do not reuse stored rows, partial month inputs, or rows marked for deletion.
   let row=rows.find(row=>!row.dataset.careerId&&!projectHasEdits(row)&&!row.querySelector('[data-pick-row]').checked&&
     segmentInputs(row).every(el=>!el.value&&el.validity.valid))
   if(!row){
     if(rows.length>=entryLimit('careers'))return toast('職務経歴は50件まで登録できます。')
     segment('careers')
     row=box.lastElementChild
   }
   const example=splitCareer(careerExample)
   example.environment=orderedEnvironment(example.environment)
   for(const el of segmentInputs(row))el.value=example[inputKey(el)]
   careerPicker.refresh()
   dirty()
   row.querySelector('[name$="-company"]').focus({preventScroll:true})
   row.scrollIntoView({block:'center'})
   toast('架空の職務経歴を1件入力しました。まだ保存されていません。')
 }
 function addRow(kind){
   const selected=sheets[kind].selected()
   if(kind==='stops'&&selected.length)releaseTransfers(selected)
   return selected.length?sheets[kind].duplicate():segment(kind)
 }
 // Keep the recent area on the current row only. Registration does not
 // require adding the selected stop to the employee's nearest-stops table.
 const recentAreas=new WeakMap()
 // Read the other page from this member's unsaved draft before the saved profile.
 function travelRows(kind){
   if(sheets[kind])return readSegments(view,kind,false,true)
   const page=sheetPages[kind]
   const list=drafts?.get(page)?.[kind]??p[kind]??[]
   return list.map(row=>sheetEntry(kind,kind==='interviewLegs'?interviewLegForEntry(row):row))
 }
 function routeTarget(kind,index,key){
   if(!sheets[kind]){
     const page=sheetPages[kind]
     const {operator,line,by}=travelRows(kind)[index]||{}
     return {endpoint:{label:fields[kind][key][0],title:segmentName(kind,index),operator,line,by},
       add:items=>nav(page).routeTarget(kind,index,key).add(items)}
   }
   const box=view.querySelector(`[data-segments="${kind}"]`)
   const existing=box.rows[index]
   const label=fields[kind][key][0]
   const current=Object.fromEntries(['operator','line','by'].map(k=>[k,existing?.querySelector(`[name$="-${k}"]`).value||'']))
   const endpoint={label,title:segmentName(kind,index),...current,pref:recentAreas.get(existing)}
   return {endpoint,add([item]){
     if(!view.isConnected||view.inert)return
     if(!existing&&index===box.rows.length&&index<entryLimit(kind))segment(kind)
     const row=box.rows[index]
     if(!row||(existing&&existing!==row))return toast('区間を選び直してください。')
     const field=k=>row.querySelector(`[name$="-${k}"]`)
     const values=endpointValues(item,current)
     setEndpoint(row,key,item.name,values)
     recentAreas.set(row,item.pref)
     if(key==='from')delete row.dataset.suggestedFrom
     dirty()
     fillFare(row,p,dirty)
     const next=field(key==='from'?'to':'from')
     const focus=next.value?field(key):next
     focus.focus({preventScroll:true})
     focus.scrollIntoView({block:'nearest',inline:'nearest'})
     toast(label+'に「'+item.name+'」を設定しました。')
   }}
 }
 function searchEndpoint(button,key){
   const row=button.closest('tr')
   openStopSearch({modal,rows:travelRows('stops'),address:p.address,capacity:1,
     ...routeTarget(row.dataset.segment,row.sectionRowIndex,key)})
 }
 function focusStop(i,key='name'){
   if(!sheets.stops)return nav('commute').focusStop(i,key)
   const el=view.querySelector('[data-segments="stops"]').rows[i].querySelector(`[name$="-${key}"]`)
   el.focus({preventScroll:true})
   el.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function addStops(items,available){
   if(!sheets.stops)return nav('commute').addStops(items,available)
   const box=view.querySelector('[data-segments="stops"]')
   items.forEach((item,n)=>{
     const i=available[n]
     if(!box.rows[i])box.insertAdjacentHTML('beforeend',entryRow('stops',{},i))
     if(item.type!=='最寄り駅'&&item.pref)box.rows[i].dataset.stopPref=String(item.pref)
     else delete box.rows[i].dataset.stopPref
     for(const key of ['type','operator','line','name']){
       box.rows[i].querySelector(`[name$="-${key}"]`).value=item[key]
     }
   })
   dirty()
   sheets.stops.sync()
   focusStop(available[0],'by')
   toast(`${items.length}件を表に追加しました。「変更を保存」で確定します。`)
 }
 function searchTransport(){
   const destinations={stops:{title:entryTables.stops.title}}
   for(const kind of ['interviewLegs','routes']){
     const checked=sheets[kind]?.selected()[0]?.sectionRowIndex
     const rows=travelRows(kind)
     destinations[kind]={title:entryTables[kind].title,
       ...journeyChoices(rows.length?rows:[{}],checked,entryLimit(kind))}
   }
   const rows=travelRows('stops')
   const available=Array.from({length:entryLimit('stops')},(_,i)=>i).filter(i=>!rows[i]||!segmentStarted(rows[i]))
   openStopSearch({modal,rows,address:p.address,destinations,routeTarget,capacity:available.length,
     initialDestination:tab==='commute'?null:pageSheet(tab),focusRow:focusStop,add:items=>addStops(items,available)})
 }
 function currentInterview(){
   const visit=drafts.get('interviewExpense')?.interviewVisit??p.interviewVisit
   const legs=travelRows('interviewLegs').filter(segmentStarted)
   return {visit,legs}
 }
 function reuseInterview(){
   const source=claim?.transferSource()??currentInterview()
   if(source.pending)return
   const {visit,legs,applicant}=source
   const transfer=claim?.prepareTransfer(visit,legs.length>0,applicant)
   if(!legs.length&&!transfer?.available)return toast('「派遣面接の交通費（1回分）」で面接の情報を入力してから、もう一度お試しください。')
   if(legs.some(r=>!r.from?.trim()||!r.to?.trim()))return toast('面接の経路に出発地または到着地が未入力の区間があります。')
   const replaceRoute=legs.length>0&&readSegments(view,'routes').length>0
   const apply=()=>{
     transfer?.apply()
     if(legs.length){
       segment('routes',null,asCommute(legs))
       for(const row of view.querySelectorAll('[data-segments="routes"] tr'))fillFare(row,p,dirty)
     }
     toast?.(legs.length?'面接の入力情報と経路を反映しました。':'面接の入力情報を反映しました。面接経路は未入力です。')
   }
   if(!replaceRoute&&!transfer?.overwrite)return apply()
   const message=replaceRoute?'現在の通勤経路を定期代・距離も含めて置き換えます。':'現在の通勤経路はそのまま残ります。'
   const form=editForm('面接の入力内容を反映',`<p>${message}申請者情報と案件先情報は、面接側に入力のある項目を上書きします。</p>`,'reuseInterview','','反映する')
   form.onsubmit=e=>{
     e.preventDefault()
     form.closest('dialog').close()
     apply()
   }
 }
 function editLicense(label){
   const key=Object.hasOwn(aliases,label)?aliases[label]:label
   const name=lookupLicense(key)?.name||key
   const i=w.licenses.findIndex(x=>licenseId(x.name)===licenseId(name))
   if(i>=0)return staff.action('sf-license',String(i))
   const form=editForm('ライセンスの登録',licenseFields({name},w.today),'license','','登録する')
   bindLicenses(form,w.today,w.licenses.map(x=>x.name))
 }
 const text=(k,title,val,required=false,max=150)=>field(k,title,val||'','text',required?'required':'',max)
 const date=(k,title,val,required=false)=>field(k,title,val||'','date','min="2000-01-01" max="2099-12-31"'+(required?' required':''))
 const remove=(title,label,action,id,hidden='')=>editForm(title+'を削除',`<p>「${h(label)}」を削除します。よろしいですか。</p>${hidden}`,action,id,'削除する')
 function pickSkill(name){
   const inputs=Array.from(view.querySelectorAll('[data-segment="skills"] input[name$="-name"]'))
   const existing=inputs.find(input=>norm(input.value)===norm(name))
   let target=existing||inputs.find(input=>!input.value.trim())
   if(!target){
     if(inputs.length>=entryLimit('skills'))return toast('スキルは50件まで登録できます。')
     segment('skills')
     target=view.querySelector('[data-segments="skills"] tr:last-child input[name$="-name"]')
   }
   if(!existing){
     target.value=name
     dirty()
   }
   const level=target.closest('tr').querySelector('select')
   level.focus({preventScroll:true})
   level.scrollIntoView({block:'center',inline:'nearest'})
 }
 function course(id,drop){
   const c=p.courses.find(x=>x.id===id)||{}
   const key=`<input type="hidden" name="key" value="${h(id)}">`
   if(drop)return remove('研修・講座',c.name,'removeTraining','',key)
   editForm(id?'職業訓練・研修を編集':'職業訓練・研修の新規登録',key+
     text('name','研修・講座名',c.name,true,120)+text('org','実施機関',c.org)+
     date('start','開始日',c.start||w.today,true)+date('end','終了日・修了日',c.end)+field('status','進捗',c.status||states[0],states)+
     field('certificate','修了証',c.certificate||certificates[0],certificates)+text('skills','習得スキル',c.skills,false,240)+text('result','受講結果',c.result)+
     text('reference','証明書番号',c.reference)+text('url','参考URL',c.url,false,600)+field('note','備考',c.note||'','area','',500),
     'training','',id?'更新する':'登録する')
 }
 view.onclick=e=>{
   const target=e.target.closest('[data-eg]')
   if(!target)return
   const {eg:op,id}=target.dataset
   switch(op){
    case 'editOverview':
    case 'cancelOverview':{
     const editing=op==='editOverview'
     drafts.delete('home')
     target.closest('.eg-personal').outerHTML=personalCard(w,editing?{}:null)
     if(editing)bindOverview(view,w,save,drafts)
     const panel=view.querySelector('.eg-personal')
     const focus=panel.querySelector(editing?'h2':'[data-eg="editOverview"]')
     if(editing)focus.tabIndex=-1
     focus.focus({preventScroll:true})
     panel.scrollIntoView({block:'start'})
     return
    }
    case 'to':
     if(id==='completion')return view.querySelector('.eg-completion').scrollIntoView({block:'center'})
     if(id==='pending')return plans.action('pl-todo','')
     if(id==='offers')return plans.action('pl-open','')
     return nav(id==='progress'?'contract':id)
    case 'offer':return plans.action('pl-open',id)
    case 'notice':return openMessage(id)
    case 'day':plans.schedule.selectDay(id);return nav('calendar')
    case 'compose':return compose(w.contacts.find(x=>x.name===id&&x.desk==='sales')?.key||'')
    case 'travelClock':return openTravelClock(target,modal,(row,value)=>{
      row.querySelector('[data-duration]').value=''
      writeDuration(row,value,editFare)
      dirty()
    })
    case 'searchEndpoint':return searchEndpoint(target,id)
    case 'viewInterviewRoute':{
     nav('interviewExpense')
     const table=root.querySelector('[data-entries="interviewLegs"]')
     table?.closest('.eg-trip-scroll').focus({preventScroll:true})
     const copied=table?.querySelector('[data-stop-copy]')
     const targetRow=copied&&table.getBoundingClientRect().height>window.innerHeight*0.65?copied:table
     targetRow?.scrollIntoView({block:'center'})
     return
    }
    case 'newStop':return addRow('stops')
    case 'changeRows':return sheets[id].edit()
    case 'updateRows':return sheets[id].update()
    case 'clearVisitDate':
     target.closest('[data-visit-day]').remove()
     dirty()
     view.elements.namedItem('visit-date').focus()
     return
    case 'newInterviewLeg':return addRow('interviewLegs')
    case 'reuseInterview':return reuseInterview()
    case 'newRoute':return addRow('routes')
    case 'dropSegment':return segment(id,target.closest('[data-segment]'))
    case 'importTraining':return importTraining()
    case 'newTrainingSchool':return segment('trainingSchools',null,null,Number(view.querySelector('[data-training-quantity]').value))
    case 'addTrainingSchool':return segment('trainingSchools')
    case 'copyTrainingSchool':return copyHistory('trainingSchools',target.closest('[data-segment]'))
    case 'sortTrainingSchoolsDesc':return sortHistory('trainingSchools',true)
    case 'sortTrainingSchoolsAsc':return sortHistory('trainingSchools',false)
    case 'removeTrainingSchool':return removeHistory('trainingSchools',[target.closest('[data-segment]')])
    case 'newSchool':return segment('schools',null,null,Number(view.querySelector('[data-school-quantity]').value))
    case 'newCareer':return segment('careers',null,null,Number(view.querySelector('[data-career-quantity]').value))
    case 'addSchool':return segment('schools')
    case 'addEmployer':return segment('careers')
    case 'addProject':case 'copyProject':case 'removeProject':return editProject(op,target.closest('[data-segment]'))
    case 'copySchool':return copyHistory('schools',target.closest('[data-segment]'))
    case 'copyCareer':return copyHistory('careers',target.closest('[data-segment]'))
    case 'sortSchoolsDesc':return sortHistory('schools',true)
    case 'sortSchoolsAsc':return sortHistory('schools',false)
    case 'sortCareersDesc':return sortHistory('careers',true)
    case 'sortCareersAsc':return sortHistory('careers',false)
    case 'removeSchool':return removeHistory('schools',[target.closest('[data-segment]')])
    case 'removeCareer':return removeHistory('careers',[target.closest('[data-segment]')])
    case 'careerExample':return insertCareerExample()
    case 'careerSkills':return careerPicker.open()
    case 'deleteRows':
      if(sheets[id]){
        segment(id,sheets[id].selected())
        view.querySelector(`[data-sheet-help="${id}"]`).textContent='「変更を保存」を押すと削除が確定します。'
        return
      }
      const selected=Array.from(view.querySelectorAll(`[data-pick-row="${id}"]:checked`),el=>el.closest('[data-segment]'))
      return historyKind(id)?removeHistory(id,selected):segment(id,selected)
    case 'course':case 'courseRemove':return course(id,op.endsWith('Remove'))
    case 'newSkill':return segment('skills')
    case 'pickSkill':return pickSkill(id)
    case 'qualifications':return staff.action('sf-qualifications','')
    case 'license':return staff.action('sf-license',id)
    case 'licenseRemove':return staff.action('sf-remove',id)
    case 'pickLicense':return editLicense(id)
    case 'custom':return editLicense('')
   }
 }
 if((tab==='interviewExpense'||monthly)&&w.me){
   const name=[p.basic?.family,p.basic?.given].filter(Boolean).join(' ')
   const contact={applicantName:name||p.basic?.display||account?.member?.displayName||w.me.name,
     email:p.address?.email||'',phoneNumber:p.address?.mobile||p.address?.phone||'',
     staffingCompanyName:p.contract?.employer||w.organization?.name||''}
   const request=claimSession(w.me)
   const group=monthly?'routes':'interviewLegs'
   claim=bindClaim({view,me:w.me,drafts,contact,nav,monthly,request,recalculate:dirty.refresh,currentInterview,
       beginAnother:()=>{
         captureDraft(root,drafts)
         delete view.dataset.dirty
         openClaim({drafts,profile:p,nav,monthly})
       },
       readVisit:()=>monthly?readBudget(view):readVisit(view),readRows:()=>readSegments(view,group,false,true),
       makeRow:(item,i)=>entryRow(group,item,i),refresh:()=>sheets[group].sync()})
   dirty.refresh()
 }
 if(travelPage(tab))return {searchTransport,routeTarget,addStops,focusStop}
}

