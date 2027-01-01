import {accounts,methods,fileKeys,fromLeg,applicantInfo,interviewInfo,routeInfo,expenseInfo,fileInfo,routeCost,yen,commuteInfo,monthlyQuote,isCommute} from './expense-model.js'
import {expenseCall,localTrial,fileLimit} from './expense-store.js'
import {btn,main,box,tag,description,fileLabel,sampleDocument,taskbar} from './expenses.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'

// The application has its own validation. An unfinished claim must never
// prevent the member from saving the nearest stops or monthly commute.
const field=(name,label,type='text',required=true,attrs='')=>box(name,label,'',type,required,'form="" '+attrs)
const contacts=['applicantName','staffingCompanyName','email','phoneNumber']
const claimKeys=monthly=>[...contacts,...(monthly?['targetMonth','client','branch','workplace','sales']:['jobTitle','interviewLocation','interviewerName']),'paymentMethod','bankAccount','note','requestedAmount']
const claimKey=monthly=>monthly?'monthlyClaim':'claim'
const claimAmount=(monthly,rows,days)=>monthly?monthlyQuote(rows,days).amount:routeCost(rows)
const historyLink=()=>btn('history',I('file-text',16)+'申請履歴を開く','','ex-text')
export function claimFields(visit){
 const monthly=!visit
 const companies=monthly?'ex-month-companies':'ex-companies'
 const intro=`<div class="ex-app ex-inline" data-claim-fields>
  ${monthly?'<div data-interview-source hidden></div>':''}
  <div class="ex-between"><h3>申請者情報</h3>${btn('sample','架空の入力例を使う','','ex-text')}</div>
  <p class="ex-hint"><b class="ex-star">＊</b> は申請時に必須です。入力途中の申請は「下書き保存」で残せます。試作版では架空の情報をお使いください。</p>
  <div class="ex-grid">
   ${field('applicantName','氏名','text',true,'maxlength="80"')}
   ${field('staffingCompanyName','派遣会社名','text',true,'list="'+companies+'" maxlength="120"')}
   ${field('email','メールアドレス','email',true,'maxlength="180"')}
   ${field('phoneNumber','電話番号','tel',true,'maxlength="32"')}
  </div><datalist id="${companies}"></datalist>`
 if(monthly)return intro+`
  <h3 class="ex-divider">通勤情報</h3>
  <div class="ex-grid">
    ${field('targetMonth','通勤対象月','month')}
    ${field('client','案件先企業名')}
    ${field('branch','支店名／工場名','text',false)}
    ${field('workplace','勤務地','text',false)}
    ${field('sales','案件担当営業名','text',false)}
  </div>
  <h3 class="ex-divider">通勤経路</h3>
 </div>`
 return intro+`
  <h3 class="ex-divider">面接情報</h3>
  ${field('jobTitle','応募求人名')}
 </div>
 <div class="eg-grid eg-visit">${visit('client')}${visit('branch')}${visit('date')}${visit('sales')}</div>
 <div class="ex-app ex-inline" data-claim-fields>
  <div class="ex-grid">${field('interviewLocation','面接会場')}${field('interviewerName','面接担当者名')}</div>
  <h3 class="ex-divider">交通経路</h3>
 </div>`
}
export function claimPayment(monthly=false){
 return `<div class="ex-app ex-inline" data-claim-fields data-claim-payment="${monthly?'commute':'interview'}">
   <details class="ex-extras"><summary>乗車区間・往路経路・復路経路を補足する</summary>
    <p class="ex-hint">空欄には経路表の内容を自動で反映します。${monthly?'':'往復割引がある場合は、往復の実額を入力できます。'}</p>
    <div data-claim-routes></div>
   </details>
   <div class="ex-between ex-divider"><h3>${monthly?'通勤費申請':'交通費申請'}</h3>${historyLink()}</div>
   <div class="ex-between ex-id" data-claim-id></div>
   <div class="ex-grid">
     ${field('requestedAmount','申請金額（円）','number')}
     ${field('paymentMethod','支給方法',methods)}
     ${field('bankAccount','振込先情報',['',...accounts])}
   </div>
   <p class="ex-hint" data-payment-hint></p>
   <div class="ex-between"><h3>添付ファイル</h3>${btn('sampleFiles','テスト資料を添付','','ex-text')}</div>
   <p class="ex-hint">任意。PDF・JPEG・PNGを各1点、${fileLimit/1024} KBまで添付できます。</p>
   <div class="ex-grid">${fileKeys.map(k=>`<div><label class="ex-field input-group"><span class="input-group-text">${fileLabel[k]}</span>
   <input type="file" form="" name="${k}" accept=".pdf,.jpg,.jpeg,.png" aria-label="${fileLabel[k]}"></label><div class="ex-files" data-attachment="${k}"></div></div>`).join('')}</div>
   ${field('note','備考','area',false,'maxlength="800"')}
   <p class="ex-hint">${localTrial?'申請と添付資料はこのブラウザーに保存します。':'申請と添付資料は本人の試作環境に保存します。'}実際の勤務先への送信や送金はありません。</p>
   <p hidden role="alert"></p><p class="ex-ok" role="status" data-claim-notice hidden></p>
   <div data-claim-buttons></div>
   <div role="region" aria-label="申請内容の確認" data-claim-check tabindex="-1" hidden></div>
 </div>`
}

const present=x=>x!=null&&x!==''
export function toClaimRoute(leg,overrides={},monthly=false){
 const r=fromLeg(leg)
 r.operator=leg.operator||'';r.line=leg.line||''
 if(!leg.trip)r.tripUnset=true
 if(monthly){
  r.pass=leg.by==='徒歩'?'':leg.pass??''
  r.km=leg.km??''
  if(leg.roundTripTotal)r.roundTripTotal=true
 }
 r.boardingSection=overrides.boardingSection||r.boardingSection
 r.outboundRoute=overrides.outboundRoute||r.outboundRoute
 if(r.trip==='往復'){
  r.returnRoute=overrides.returnRoute||r.outboundRoute
  if(!monthly&&leg.by!=='徒歩'&&present(overrides.roundTripFare))r.roundTripFare=overrides.roundTripFare
 }
 return r
}
export function restoreClaim(saved){
 const monthly=isCommute(saved)
 const overrides=[]
 const legs=saved.routes.map(r=>{
  const [hours='',minutes='']=(r.travelTime||'').split(':')
  const leg={from:r.departurePoint,to:r.arrivalPoint,operator:r.operator||'',
    line:r.line??(r.outboundRoute===r.transportationType||r.outboundRoute?.length>150?'':r.outboundRoute),
    fee:r.transportationType==='徒歩'?'':r.oneWayFare,by:r.transportationType,trip:r.tripUnset?'':r.trip,hours,minutes}
  if(monthly){
   leg.km=r.km??'';leg.pass=r.pass??''
   if(r.roundTripTotal){leg.roundTripTotal=true;leg.fee=r.roundTripFare}
  }
  const base=fromLeg(leg),extra={}
  for(const k of ['boardingSection','outboundRoute','returnRoute','roundTripFare']){
   if(present(r[k])&&String(r[k])!==String(base[k]))extra[k]=r[k]
  }
  overrides.push(extra)
  return leg
 })
 if(monthly)return {commuteBudget:{days:saved.days},routes:legs,overrides}
 const interviewVisit={client:saved.client,branch:saved.branch,sales:saved.sales,
   date:saved.interviewDate+(saved.interviewStartTime?'T'+saved.interviewStartTime:'')}
 return {interviewVisit,interviewLegs:legs,overrides}
}
export function openClaim({saved,drafts,profile,nav,monthly=!!saved&&isCommute(saved)}){
 const key=claimKey(monthly),page=monthly?'monthlyCommute':'interviewExpense'
 const prior=drafts.get(key)
 const copied=!monthly&&drafts.get(page)?.stopCopies?.length
 const same=saved&&saved.applicationId===prior?.record?.applicationId
 if(same&&(prior.changed||copied)&&prior.record.updatedAt===saved.updatedAt){prior.focus=true;nav(page);return}
 const state={record:saved,values:{},uploads:{},focus:true}
 if(saved||prior?.record||prior?.changed||copied){
  const group=monthly?'routes':'interviewLegs'
  const {overrides=[],...fields}=saved?restoreClaim(saved):monthly?{commuteBudget:{},routes:[]}:{interviewVisit:{},interviewLegs:[]}
  state.overrides=overrides
  if(!monthly)drafts.delete('interviewTargets')
  drafts.set(page,{...fields,rowSlots:{[group]:fields[group].map(()=>null)}})
 }
 if(saved){
  for(const k of claimKeys(monthly))state.values[k]=saved[k]??''
  state.manual=present(saved.requestedAmount)&&Number(saved.requestedAmount)!==claimAmount(monthly,saved.routes,saved.days)
 }
 drafts.set(key,state)
 nav(page)
}

const supplementFields=(index,monthly)=>`<div class="ex-extra-row"><b>区間 ${index+1}</b><div class="ex-grid">
 ${field('boardingSection','乗車区間','text',false,'maxlength="360"')}${field('outboundRoute','往路経路','text',false,'maxlength="360"')}
 ${field('returnRoute','復路経路','text',false,'maxlength="360"')}${monthly?'':field('roundTripFare','往復金額（円）','number',false,'max="20000000"')}
 </div></div>`
// Each mounted application editor keeps its own request revision.
export function claimSession(me){
 let loading,revision
 return async(action,data,id)=>{
  if(action==='open'&&loading)return loading
  const request=expenseCall({desk:'engineer',actor:me.key,operatorName:me.name,action,revision,id,data})
  if(action==='open')loading=request
  try{const result=await request;revision=result.revision;return result}
  finally{if(action==='open')loading=null}
 }
}
export function bindClaim({view,me,drafts,contact,nav,readVisit,readRows,makeRow,refresh,beginAnother,recalculate,monthly=false,request,currentInterview}){
 const kind=monthly?'commute':'interview',group=monthly?'routes':'interviewLegs',key=claimKey(monthly)
 const keys=claimKeys(monthly)
 const editor=view.querySelector('[data-claim-payment="'+kind+'"]')
 const card=editor.closest('.eg-trip-card')
 const find=q=>card.querySelector(q)
 const input=k=>find('[name="'+k+'"]')
 const error=find('[role=alert]'),notice=find('[data-claim-notice]'),check=find('[data-claim-check]')
 const buttons=find('[data-claim-buttons]'),supplements=find('[data-claim-routes]')
 const state=drafts.get(key)||{values:{},uploads:{}}
 drafts.set(key,state)
 state.contactDefaults={...contact}
 const live=()=>view.isConnected&&drafts.get(key)===state
 const done=()=>state.record?.status==='submitted'
 const apply=(k,v)=>{state.values[k]=input(k).value=v??''}
 const choices=new WeakMap()
 let session,busy=false,reading=0,preview,rows=[],previous='',loadError=false
 const call=(action,data={})=>request(action,data,action==='open'?'':state.record?.applicationId||'')
 const amount=()=>claimAmount(monthly,rows,readVisit().days)
 const files=()=>fileKeys.map(k=>state.uploads[k]===undefined?state.record?.files?.find(f=>f.key===k):state.uploads[k]&&{key:k,...state.uploads[k]}).filter(Boolean)
 function inform(msg,fail=false){
  const el=fail?error:notice
  error.hidden=notice.hidden=true
  if(!msg)return
  el.textContent=msg;el.hidden=false
  if(fail)el.scrollIntoView({block:'nearest'})
 }
 function actions(){
  const a=state.record
  find('[data-claim-id]').innerHTML=a?'<span>申請番号　'+h(a.applicationId)+'</span>'+tag(a.status):
    '<span>申請番号は保存時に発行、申請日は送信時に記録します。</span>'
  if(a?.status==='returned'&&a.adminComment)find('[data-claim-id]').innerHTML+='<span>差し戻し理由　'+h(a.adminComment)+'</span>'
  const suspended=session?.applicants.find(x=>x.actor===me.key)?.suspended
  buttons.innerHTML=done()?taskbar(btn('another','新規申請'),main('history','申請履歴を見る')):
    suspended?'<p role="alert">申請の受付が停止されています。管理者にご確認ください。</p>':
    loadError?taskbar(btn('retry','申請情報を再読込')):
    !session?'<p role="status">申請情報を読み込んでいます…</p>':
    taskbar(btn('draft','下書き保存'),main('confirm','申請内容を確認'))
  buttons.hidden=!!preview
 }
 function attachments(){
  for(const k of fileKeys){
   const f=files().find(f=>f.key===k)
   find('[data-attachment="'+k+'"]').innerHTML=f?h(f.name)+btn('removeFile','外す',k,'ex-text'):''
  }
  find('[data-action="sampleFiles"]').hidden=files().length===fileKeys.length
 }
 function payment(){
  const transfer=input('paymentMethod').value==='振込',bank=input('bankAccount')
  bank.disabled=!transfer;bank.closest('label').hidden=!transfer
  find('[data-payment-hint]').textContent=(monthly?'申請金額は1か月定期代と都度払い分（1日分の運賃 × 通勤日数）の合計です。':'申請金額には経路の合計を反映します。')+'必要に応じて減額できます。'+(transfer?' 振込先は試作用の口座から選択してください。':'')
 }
 function invalidate(){
  if(preview){preview=null;check.hidden=true;check.replaceChildren();buttons.hidden=false}
  if(done()){
   // Submitted records stay immutable. Further edits start a separate claim.
   state.record=null
   attachments();actions()
   inform('新しい申請として編集中です。送信済みの申請は履歴に残ります。')
  }else inform('')
  state.changed=true
 }
 const initializedTypes=new WeakSet()
 function updateTypes(){
  if(!session)return
  for(const el of card.querySelectorAll('select[name$="-by"]')){
   if(initializedTypes.has(el))continue
   initializedTypes.add(el)
   const labels=new Set(Array.from(el.options,o=>o.value))
   for(const type of session.types)if(!labels.has(type))el.add(new Option(type,type))
  }
 }
 function sync(){
  updateTypes()
  const list=readRows(),nodes=Array.from(card.querySelectorAll('[data-segment="'+group+'"]'))
  const first=!previous
  const signature=JSON.stringify([readVisit(),list])
  if(previous&&previous!==signature)invalidate()
  previous=signature
  const overrides=[]
  const entries=[]
  nodes.forEach((row,i)=>{
   const leg=list[i]
   const extra=choices.get(row)||(first&&state.overrides?.[i])||{}
   choices.set(row,extra);overrides.push(extra)
   if(Object.entries(leg).some(([k,v])=>k!=='suggestedFrom'&&present(v)))entries.push({leg,i,extra})
  })
  state.overrides=overrides
  rows=entries.map(({leg,extra})=>toClaimRoute(leg,extra,monthly))
  const order=entries.map(x=>x.i).join(',')
  if(supplements.dataset.order!==order){
   supplements.dataset.order=order
   supplements.innerHTML=entries.map(({i})=>supplementFields(i,monthly)).join('')||'<p class="ex-hint">上の表に経路を入力すると、区間ごとに補足できます。</p>'
  }
  entries.forEach(({leg,i,extra},idx)=>{
   const r=fromLeg(leg)
   for(const el of supplements.children[idx].querySelectorAll('input')){
    el.dataset.row=i
    const back=['returnRoute','roundTripFare'].includes(el.name)
    el.disabled=back&&(r.trip!=='往復'||el.name==='roundTripFare'&&leg.by==='徒歩')
    el.closest('label').hidden=el.disabled
    el.placeholder=String(el.name==='returnRoute'?extra.outboundRoute||r.returnRoute:r[el.name]??'')
    if(el!==document.activeElement)el.value=el.disabled?'':(extra[el.name]??'')
   }
  })
  const sum=amount()
  input('requestedAmount').max=sum??''
  const incomplete=monthly?sum==null:rows.some(r=>!present(r.oneWayFare)||r.tripUnset&&!['徒歩','自転車'].includes(r.transportationType))
  if(!state.manual&&document.activeElement!==input('requestedAmount'))apply('requestedAmount',rows.length&&!incomplete?sum:'')
  if(monthly)return
  return entries.map(({leg,extra,i})=>{
   if(leg.trip!=='往復'||leg.by==='徒歩'||!present(extra.roundTripFare))return leg
   const price=Number(extra.roundTripFare)
   nodes[i].querySelector('[data-visit-amount]').textContent=price.toLocaleString('ja-JP')
   return {...leg,fee:price,roundTripTotal:true}
  })
 }
 function collect(required){
  const visit=readVisit()
  const values=Object.fromEntries(keys.map(k=>[k,input(k).value.trim()]))
  const [interviewDate,interviewStartTime='']=(visit.date||'').split('T')
  const info=monthly?{...values,kind,days:visit.days}:{...values,client:visit.client,branch:visit.branch,sales:visit.sales,interviewDate,interviewStartTime}
  const routes=rows.length?rows:[toClaimRoute({},{},monthly)]
  if(required){
   for(const el of card.querySelectorAll('input,select,textarea')){
    if(el.disabled)continue
    if(['visit-client','visit-date'].includes(el.name)&&!el.value.trim()){
     el.focus();throw Error(el.getAttribute('aria-label')+'を入力してください。')
    }
    if(el.name==='requestedAmount'&&!el.value)continue
    if(!el.validity.valid){el.closest('details')?.setAttribute('open','');el.focus();el.reportValidity();return}
   }
   if(!rows.length)throw Error(monthly?'通勤経路を1区間以上入力してください。':'面接の交通経路を1区間以上入力してください。')
   for(const [i,r] of rows.entries()){
    const pass=monthly&&present(r.pass)
    const missing=[['出発地',r.departurePoint],['到着地',r.arrivalPoint],['移動手段',r.transportationType],['移動時間',r.travelTime],
     ['区分',pass||!r.tripUnset||r.transportationType==='徒歩'||r.transportationType==='自転車'],[monthly?'1か月定期代または片道運賃':'運賃',pass||present(r.oneWayFare)]].find(([,ok])=>!ok)
    if(missing)throw Error((monthly?'通勤区間 ':'面接区間 ')+(i+1)+' の'+missing[0]+'を入力してください。')
   }
  }
  const details=monthly?commuteInfo(info,required):interviewInfo(info,required)
  const checked=routeInfo(routes,required,monthly)
  if(required&&monthly){
   const quote=monthlyQuote(checked,details.days)
   if(quote.amount==null)throw Error(quote.reason)
  }
  return {...details,...expenseInfo(info,checked,required),
   applicant:applicantInfo(values,required),routes:checked,files:state.uploads}
 }

 function sample(){
  const example={applicantName:'試作 太郎',staffingCompanyName:'テスト派遣株式会社',email:'demo@example.invalid',phoneNumber:'000-0000-0000',
    jobTitle:'システム運用サポート',interviewLocation:'本館 会議室',interviewerName:'採用担当 A',bankAccount:accounts[0]}
  if(monthly)Object.assign(example,{targetMonth:new Date(Date.now()+32400000).toISOString().slice(0,7),
   client:'サンプル工業',branch:'豊田工場',workplace:'愛知県豊田市',sales:'営業 B'})
  for(const [key,v] of Object.entries(example).filter(([key])=>keys.includes(key)))if(!input(key).value||!state.changed&&contacts.includes(key))apply(key,v)
  if(monthly){
   if(!input('budget-days').value)input('budget-days').value='20'
   if(!rows.length){
    find('[data-segments="routes"]').innerHTML=[
     {from:'自宅',to:'駅前',by:'徒歩',trip:'往復',minutes:5,km:0.4},
     {from:'駅前',to:'中央駅',by:'電車',operator:'試作鉄道',line:'中央線',trip:'往復',minutes:25,fee:300,pass:9800,km:13},
     {from:'中央駅',to:'工場前',by:'バス',operator:'試作バス',line:'工場線',trip:'往復',minutes:10,fee:200,km:3}
    ].map(makeRow).join('')
    refresh()
   }
   input('budget-days').dispatchEvent(new Event('input',{bubbles:true}))
   return
  }
  const visit={client:'サンプル工業',branch:'豊田工場',date:new Date(Date.now()+86400000).toISOString().slice(0,10)+'T10:00',sales:'営業 B'}
  for(const [k,v] of Object.entries(visit)){
   const el=input('visit-'+k)
   if(!el.value)el.value=v
  }
  if(!rows.length){
   find('[data-segments="interviewLegs"]').innerHTML=[
    {from:'自宅',to:'駅前',by:'徒歩',trip:'往復',minutes:5},
    {from:'駅前',to:'工場前',by:'バス',operator:'試作バス',line:'工場線',trip:'往復',minutes:20,fee:250}
   ].map(makeRow).join('')
   refresh()
  }
  input('visit-date').dispatchEvent(new Event('input',{bubbles:true}))
 }
 async function load(){
  loadError=false;actions()
  try{
   const res=await call('open')
   if(!live())return
   const saved=state.record
   if(saved&&!done()){
    const latest=res.items.find(a=>a.applicationId===saved.applicationId)
    if(!latest||latest.updatedAt!==saved.updatedAt||latest.status!==saved.status)throw Error('この申請は更新されています。申請履歴から開き直してください。')
   }
   session=res
   if(monthly)showSavedInterviews()
   const profile=session.applicants.find(x=>x.actor===me.key)
   for(const k of contacts){
    state.contactDefaults[k]=profile?.[k]||contact[k]||''
    if(!Object.hasOwn(state.values,k))input(k).value=state.contactDefaults[k]
   }
   find('datalist').innerHTML=session.companies.map(v=>'<option value="'+h(v)+'"></option>').join('')
   updateTypes()
   if(!state.changed)inform(done()?(monthly?'通勤費':'交通費')+'を申請しました。申請履歴から状況を確認できます。':'')
  }catch(err){
   if(!live())return
   loadError=true
   error.hidden=false;error.textContent=err.message||'申請情報を読み込めませんでした。'
  }
  actions()
 }
 async function attach(el){
  const file=el.files[0]
  if(!file)return
  reading++;el.disabled=true
  try{
   if(file.size>fileLimit)throw Error('ファイルは'+(fileLimit/1024)+' KB以内にしてください。')
   const bytes=new Uint8Array(await file.arrayBuffer())
   let raw=''
   for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
   state.uploads[el.name]=fileInfo({data:btoa(raw),name:file.name},fileLimit)
   invalidate();attachments()
  }catch(err){inform(err.message,true)}
  finally{el.value='';reading--;el.disabled=false}
 }
 function update(e){
  const el=e.target
  if(!el.closest('[data-claim-fields]')||!el.name)return
  if(el.type==='file'){if(e.type==='change')attach(el);return}
  invalidate()
  if(el.dataset.row!=null){
   state.overrides[Number(el.dataset.row)][el.name]=el.value
   recalculate()
  }else{
   state.values[el.name]=el.value
   if(el.name==='paymentMethod')payment()
   if(el.name==='requestedAmount')state.manual=el.value!==''&&Number(el.value)!==amount()
  }
 }
 async function act(k,id){
  if(k==='history')return nav(monthly?'commuteHistory':'expenseHistory')
  if(k==='another')return beginAnother()
  if(k==='retry')return load()
  if(k==='sample'){sample();invalidate();return}
  if(k==='sampleFiles'||k==='removeFile'){
   invalidate()
   if(k==='removeFile')state.uploads[id]=null
   else for(const key of fileKeys)if(!files().some(f=>f.key===key))state.uploads[key]=sampleDocument(key,rows,monthly,readVisit().days)
   attachments();return
  }
  if(k==='edit'){
   invalidate()
   card.scrollIntoView({block:'start'});input('applicantName').focus({preventScroll:true});return
  }
  if(!session||done()||session.applicants.some(x=>x.actor===me.key&&x.suspended))return
  if(k==='confirm'){
   sync()
   const data=collect(true)
   if(!data)return
   preview=data
   const display={...data,...data.applicant,applicationId:state.record?.applicationId,files:files()}
   check.innerHTML='<h3>申請内容の確認</h3>'+description(display,true)+
    taskbar(btn('edit','修正する'),main('submit','申請を送信'))
   buttons.hidden=true;check.hidden=false
   check.focus({preventScroll:true});check.scrollIntoView({block:'start'})
   return
  }
  if(k==='draft'||k==='submit'){
   sync()
   const sending=k==='submit'
   if(sending&&!preview)throw Error('入力が変更されました。内容をもう一度確認してください。')
   const data=sending?preview:collect(false)
   view.inert=true
   try{
    const result=await call(k,data)
    state.record=result.items.find(a=>a.applicationId===result.id)
    for(const k of keys)state.values[k]=state.record[k]??''
    state.uploads={};state.changed=false
    if(!live())return
    if(!monthly&&drafts.has('interviewExpense'))delete drafts.get('interviewExpense').stopCopies
    session=result;preview=null;check.hidden=true;check.replaceChildren()
    attachments();actions()
    inform(sending?(monthly?'通勤費':'交通費')+'を申請しました。申請番号　'+result.id+'　'+yen(state.record.requestedAmount):
     '下書きを保存しました。申請履歴から編集を再開できます。')
    notice.scrollIntoView({block:'center'})
   }finally{view.inert=false}
  }
 }
 card.addEventListener('input',update)
 card.addEventListener('change',update)
 card.addEventListener('click',async e=>{
  const b=e.target.closest('[data-claim-fields] [data-action]')
  if(!b||busy)return
  if(reading)return inform('資料の読み込みが終わるまでお待ちください。',true)
  busy=true
  try{inform('');await act(b.dataset.action,b.dataset.id)}
  catch(err){
   if(err.status===409){preview=null;check.hidden=true;session=null;loadError=true;actions()}
   inform(err.message||'処理を完了できませんでした。',true)
  }finally{busy=false}
 })
 for(const k of keys)input(k).value=state.values[k]??contact[k]??(k==='paymentMethod'?'振込':'')
 // Changing a submitted route starts a fresh application, just like typing in the sheet.
 if(!monthly&&drafts.get('interviewExpense')?.stopCopies?.length)invalidate()
 payment();attachments();load()
 if(state.focus){state.focus=false;requestAnimationFrame(()=>{if(live())card.scrollIntoView({block:'start'})})}
 // Offer this member's saved interviews only when there is no current
 // interview. Never infer which assignment to use from the latest timestamp.
 function showSavedInterviews(){
  const {visit,legs}=currentInterview()
  const records=interviewOptions(session.items,me.key,visit,legs,drafts.get('claim'))
  if(!records.length)return
  const box=find('[data-interview-source]')
  box.innerHTML=`<label class="ex-field input-group"><span class="input-group-text">引き継ぐ面接</span>
   <select class="form-select" aria-label="引き継ぐ面接">
   ${records.length>1?'<option value="">面接を選択してください</option>':''}
   ${records.map(r=>`<option value="${h(r.applicationId)}">${h([r.interviewDate,r.client,r.branch,r.applicationId].filter(Boolean).join('　'))}</option>`).join('')}
   </select></label>`
  box.hidden=false
 }
 function transferSource(){
  const select=find('[data-interview-source] select')
  if(!select)return currentInterview()
  if(!select.value){select.focus();select.setCustomValidity('引き継ぐ面接を選択してください。');select.reportValidity();select.setCustomValidity('');return {pending:true}}
  const saved=session.items.find(a=>a.applicationId===select.value&&a.actor===me.key&&!isCommute(a))
  if(!saved)return currentInterview()
  const {interviewVisit:visit,interviewLegs:legs}=restoreClaim(saved)
  return {visit,legs,applicant:{values:saved}}
 }
 function prepareTransfer(visit,hasLegs,source=drafts.get('claim')){
  const values=interviewFields(visit,source)
  const entries=Object.entries(values)
  const overwrite=entries.some(([k,v])=>input(k).value.trim()&&input(k).value!==v&&Object.hasOwn(state.values,k))
  return {
   available:hasLegs||entries.some(([k])=>!contacts.includes(k)||Object.hasOwn(source?.values||{},k)),
   overwrite,
   apply(){
    invalidate()
    for(const [k,v] of entries)apply(k,v)
    if(hasLegs)state.manual=false
    recalculate()
   }
  }
 }
 return {sync,prepareTransfer,transferSource}
}

// Use the member's current interview, including unsaved edits. Never carry over
// interview-only or payment fields, or clear an existing value with a blank.
export function interviewFields(visit={},source={}){
 const values={...source.contactDefaults,...source.values}
 const input=Object.fromEntries(contacts.map(k=>[k,values[k]]))
 for(const k of ['client','branch','sales'])input[k]=visit[k]
 return Object.fromEntries(Object.entries(input).filter(([,value])=>String(value??'').trim()))
}

export function interviewOptions(items,actor,visit,legs,claim){
 if(legs.length||claim?.changed||claim?.record||Object.values(visit||{}).some(v=>String(v??'').trim()))return []
 return items.filter(a=>a.actor===actor&&!isCommute(a)&&!['cancelled','rejected'].includes(a.status)&&a.routes.length&&
  a.routes.every(r=>r.departurePoint&&r.arrivalPoint))
}
