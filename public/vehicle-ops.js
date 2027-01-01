import {safe as h} from './locations.js'
import {dateLabel} from './calendar-model.js'

const date=x=>x?dateLabel(x):'—'
export const periodText=(start,end)=>[date(start),date(end)].join(' ～ ')
const button=(op,label,id='',primary=false,extra='')=>`<button type="button" class="eg-btn${primary?' eg-primary':''}" data-vo="${op}" data-key="${h(id)}" ${extra}>${label}</button>`
const note=text=>`<small>${h(text)}</small>`
const badge=(value,warning=false)=>`<span class="vo-tag${warning?' vo-warn':''}">${h(value)}</span>`
const row=(main,info,tools='')=>`<div class="vo-row"><div><strong>${main}</strong>${info}</div><div class="eg-tools">${tools}</div></div>`
const list=(items,empty='該当する記録はありません。')=>items.length?items.join(''):note(empty)
const group=(title,inside,open=false)=>`<details class="vo-group"${open?' open':''}><summary>${title}</summary>${inside}</details>`
export function reviewHistory(review){
 if(!review?.history?.length)return ''
 return group('申請・判定履歴',review.history.slice().reverse().map(x=>
   `<div>${note(date(x.date))}${{owner:'本人',provider:'派遣元',client:'派遣先'}[x.side]}　${h(x.action)}${x.reason?note(x.reason):''}</div>`).join(''))
}
const limits=l=>[['length','全長'],['width','全幅'],['height','全高']].filter(([k])=>l?.[k]).map(([k,n])=>n+' '+l[k]+' mm').join(' ／ ')
const checkText=x=>x?note(x.by+'　'+date(x.date))+badge(x.state,x.state!=='確認済み'):badge('未確認',true)
function checks(data,hr){
 const state=(m,u)=>checkText(u?u.check:m.check)+(hr?button('verify','確認を記録',m.number,false,`data-unit="${h(u?.unit)}"`):'')
 return list(data.map(m=>{
   const license=m.driving.length?row('運転免許証の原本',m.driving.map(d=>note(d.name+'　'+date(d.until))).join(''),state(m)):''
   const limit=v=>!v?'未登録':v==='無制限'?v:v+' 万円'
   return group(h(m.name)+'　'+h(m.number),license+m.units.map(u=>{
     const detail=u.cycle||u.cycleUntil||u.title.startsWith('自転車')?
       note('自転車保険　'+(u.cycle||'未登録')+'　'+date(u.cycleUntil)):
       note('自賠責　'+date(u.liability)+'　任意　'+date(u.voluntary))+
       note('対人　'+limit(u.bodyLimit)+'　対物　'+limit(u.propertyLimit))+(u.inspection?note('車検　'+date(u.inspection)):'')
     return row(h(u.title)+'の保険加入確認',detail,state(m,u))
   }).join(''))
 }),'社員が運転免許や車両を登録すると、確認対象が表示されます。')
}
function team(data){
 const missing=m=>m.status.some(s=>s.result==='未申請')
 return `<div class="vo-switch"><strong>未申請 ${data.filter(missing).length} 名 ／ 担当 ${data.length} 名</strong>
   <button type="button" class="eg-btn" aria-pressed="false" data-vo="missing">未申請者のみ</button></div>`+
   list(data.map(m=>`<div data-vo-missing="${missing(m)}">${row(h(m.name)+'　'+h(m.number),
     m.status.length?m.status.map(x=>note(x.title+'　'+x.result)).join(''):note('利用希望なし'),
     (m.alerts?badge('期限の確認 '+m.alerts+' 件',true):'')+(m.status.length||m.alerts?button('remind','更新・申請の督促',m.number):''))}</div>`),'担当する稼働中・開始予定の社員はいません。')
}
function passRows(passes,client){
 return list(passes.map(x=>row('入構証 '+h(x.code)+'　'+h(x.title),
   note([x.company,x.lot,x.slot&&'区画 '+x.slot].filter(Boolean).join(' ／ '))+note(periodText(x.start,x.end))+
   (x.closed?note(date(x.closed)+'　'+(x.reason||'許可の変更により停止')):''),
   badge(x.state,!['利用中','予約'].includes(x.state))+
   (client&&['利用中','予約'].includes(x.state)?button('stop','利用停止',x.id):''))))
}
function site(data){
 const lots=list(data.lots.map(l=>row(h(l.place)+'　'+h(l.title),
   note(limits(l)||'寸法上限の設定なし')+note(l.fee==null?'月額料金未設定':'月額 '+l.fee.toLocaleString('ja-JP')+' 円 ／ 会社負担 '+(l.share||0).toLocaleString('ja-JP')+' 円'),
   badge(l.available==null?'使用中 '+l.used+' 台':`空き ${l.available} ／ ${l.capacity} 台`,l.available===0))),'「乗り物の利用設定」で駐車場・駐輪場を「あり」にすると、空き状況を表示します。')
 const options=list(data.eligible.map(x=>{
   const missing=['length','width','height'].some((k,i)=>x.lot?.[k]&&!x.size[i])
   return row(h(x.title),note(x.place||'入構のみ')+(x.through?note(periodText(x.from,x.through)):'')+
     (x.size.some(Boolean)?note('全長 × 全幅 × 全高　'+x.size.map(n=>n||'—').join(' × ')+' mm'):'')+
     (missing?note('未登録の寸法があります。発行前に確認してください。'):''),
     x.issue?badge(x.issue,true):button('issue','入構証を発行',x.application,true))
 }),'通勤許可済みの車両が対象です。')
 return lots+group('発行対象　'+data.eligible.length+' 件',options,!!data.eligible.length)+group('入構証・利用期間　'+data.passes.length+' 件',passRows(data.passes,true),!!data.passes.length)
}
function reportList(data,reviewer){
 return list(data.map(r=>group(h(r.kind)+'　'+date(r.date)+'　'+h(reviewer?r.name:r.title)+'　'+h(r.status),
   row(h(r.title),note(r.time+'　'+r.place)+note(r.details)+(r.response?note('回答　'+date(r.updated)+'　'+r.response):''),
     reviewer?button('respond','対応を記録',r.id):''),reviewer&&r.status!=='対応完了')),'報告はありません。')
}
export function operations(w,card,part){
 const data=w.vehicleOps
 if(!data)return ''
 const cap=(title,body,tools='')=>card(title,body,tools,'vo-card '+(title.startsWith('交通事故')?'vo-reports':title.startsWith('担当社員')?'vo-team':title.startsWith('人事')?'vo-checks':title.startsWith('入構証')||title.startsWith('駐車場')?'vo-passes':''))
 const desk=w.me.desk
 if(part==='before'){
   const notices=data.alerts?.length?cap('更新のお知らせ',data.alerts.map(x=>row(h(x.title),note(date(x.date)),badge(x.status,x.remaining<=30))).join(''),note('90・60・30日前から表示')):''
   const contracts=data.contracts?cap('契約企業と通勤期間',
     note('車両ごとに契約先を選択できます。終了日の翌日から許可は無効になります。派遣先画面には登録企業名と一致する申請だけを表示します。')+
     data.contracts.map(c=>row(h(c.company),note(periodText(c.start,c.end)),c.closed||c.end<w.today?badge('終了'):button('end','契約を終了',c.id))).join(''),button('contract','契約を追加')):''
   return notices+contracts
 }
 if(part==='hr')return cap('免許証原本・保険加入の確認',note('原本や加入内容を確認して結果を記録します。登録内容が変わると再確認が必要です。')+checks(data.checks,true))
 const reviewer=['boss','client'].includes(desk)
 const reports=cap('交通事故・交通違反の報告',
   (!reviewer&&!data.units?.length?note('車両を保存すると報告できます。'):'')+reportList(data.reports,reviewer),
   !reviewer&&data.units?.length?button('report','報告を作成','',true):'')
 if(desk==='boss')return cap('人事の確認状況',checks(data.checks,false))+reports
 if(desk==='client')return cap('駐車場・駐輪場と入構証',site(data),note('本日の空き状況'))+reports
 return (data.team?cap('担当社員の申請状況',team(data.team)):'')+
   (data.passes?.length?cap('入構証と駐車区画',passRows(data.passes,false)):'')+reports
}

export function shortcuts(w){
 const ops=w.vehicleOps
 if(!ops)return ''
 const personal=['engineer','freelance','sales'].includes(w.me.desk)
 const actions=[...(personal?[['免許','.vr-drive']]:[]),...(ops.team?[['担当社員','.vo-team']]:[]),
   ...(ops.checks?[['人事の確認','.vo-checks']]:[]),
   ...(ops.passes?.length||ops.lots?[[ops.lots?'駐車場・入構証':'入構証','.vo-passes']]:[]),
   ['事故・違反報告'+(ops.reports?.filter(r=>r.status!=='対応完了').length?'（未完了あり）':''),'.vo-reports']]
 return `<nav class="vo-quick" aria-label="乗り物情報のページ内移動">${actions.map(([title,id])=>button('jump',title,id)).join('')}</nav>`
}
export function bindOperations(view,w,field,editForm){
 const data=w.vehicleOps
 if(!data)return
 view.addEventListener('click',event=>{
   const btn=event.target.closest('[data-vo]')
   if(!btn)return
   const {vo,key,unit}=btn.dataset
   const modal=(title,body,action,submit)=>editForm(title,body,action,key||'',submit)
   const when=(name,label,value='',min='',max='')=>field(name,label,value,'date',`required min="${min||'2000-01-01'}" max="${max||'2099-12-31'}"`)
   const reason=()=>field('reason','理由','','text','required',240)
   if(vo==='jump'){
     const target=view.querySelector(key)?.querySelector('h2')
     if(target){
       target.tabIndex=-1
       target.focus({preventScroll:true})
       target.scrollIntoView({block:'center'})
     }
   }
   if(vo==='missing'){
     const only=btn.getAttribute('aria-pressed')!=='true'
     btn.setAttribute('aria-pressed',String(only))
     btn.textContent=only?'担当全員を表示':'未申請者のみ'
     for(const el of view.querySelectorAll('[data-vo-missing]'))el.hidden=only&&el.dataset.voMissing!=='true'
   }
   if(vo==='contract')modal('通勤申請の契約を追加',field('company','契約企業名','','text','required',120)+when('start','契約開始日')+when('end','契約終了日','',w.today),'veContract','追加する')
   if(vo==='end')modal('契約を終了',`<p>${h(data.contracts.find(c=>c.id===key).company)} の契約を終了し、この契約に結び付いた通勤・駐車許可と入構証を無効にします。</p>`,'veContract','契約を終了する')
   if(vo==='verify'){
     const m=data.checks.find(m=>m.number===key)
     modal(unit?'保険加入を確認':'免許証原本を確認',`<p>${h(m.name)}　${h(m.units.find(x=>x.unit===unit)?.title)}　${date(w.today)}</p>
       <input type="hidden" name="unit" value="${h(unit)}">`+field('state','確認結果','未確認',['未確認','確認済み','要再確認']),'veCheck','確認結果を記録')
   }
   if(vo==='remind'){
     const m=data.team.find(m=>m.number===key)
     modal('サイト内で督促',`<p>宛先　${h(m.name)}</p>`+field('kind','内容',m.alerts?'有効期限の更新':'通勤・駐車申請',['通勤・駐車申請','有効期限の更新'])+
       field('note','本文','乗り物情報で申請状況と有効期限を確認し、必要な更新をお願いします。','area','required',400),'veRemind','お知らせを送る')
   }
   if(vo==='report'){
     const free=w.me.desk==='freelance'
     modal('交通事故・交通違反の報告',`<p>${free?'保存済みの車両に設定した契約企業':'派遣元責任者'}へのサイト内報告です。第三者の氏名や連絡先は記入しないでください。</p>`+
       field('unit','車両',data.units[0].unit,data.units.map(u=>[u.unit,u.title+(free?' ／ '+(u.host||'契約先未設定'):'')]))+
       field('kind','種別','交通事故',['交通事故','交通違反'])+when('date','発生日',w.today,'',w.today)+field('time','発生時刻','','time','required')+
       field('place','発生場所','','text','required',120)+field('details','状況・対応内容','','area','required',1200),'veReport','報告を提出')
   }
   if(vo==='respond'){
     const r=data.reports.find(r=>r.id===key)
     modal('報告への対応',`<p>${h(r.name)}　${h(r.kind)}　${date(r.date)}</p>`+field('status','対応状況',r.status,['対応中','対応完了'])+field('response','本人への回答',r.response||'','area','required',600),'veResponse','回答を記録')
   }
   if(vo==='issue'){
     const x=data.eligible.find(x=>x.application===key),start=x.from>w.today?x.from:w.today
     modal('入構証を発行',`<p>${h(x.title)}　${h(x.place||'入構のみ')}<br>サイト内の管理用です。</p>`+
       field('code','入構証番号','','text','required',50)+(x.place?field('slot','区画番号','','text','required',50):'')+
       when('start','利用開始日',start,start,x.through)+when('end','利用終了日',x.through,start,x.through),'veIssue','発行する')
   }
   if(vo==='stop')modal('入構証の利用停止',`<p>入構証 ${h(data.passes.find(x=>x.id===key).code)} を停止し、割り当てた区画を解放します。</p>`+reason(),'veStop','停止する')
 })
}
