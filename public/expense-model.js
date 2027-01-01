import {commuteCost} from './engineer-model.js'
// Each signed-in workspace owns a separate set of test applicants and reviewers.
export const states={draft:'下書き',submitted:'申請済み',under_review:'確認中',approved:'承認',returned:'差し戻し',rejected:'却下',paid:'支給済み',cancelled:'取消'}
export const titles={LoginPage:'申請者ログイン',ApplicantRegistrationPage:'申請者登録',InterviewInfoPage:'面接情報',RouteInputPage:'交通経路',ExpenseApplicationPage:'交通費申請',ApplicationConfirmPage:'申請内容確認',ApplicationCompletePage:'申請完了',ApplicationStatusPage:'面接交通費申請履歴',
 AdminLoginPage:'管理者ログイン',ApplicationListPage:'申請一覧',ApplicationDetailPage:'申請詳細',ApplicationReviewPage:'申請審査',PaymentManagementPage:'支給管理',ApplicantManagementPage:'申請者管理',MasterManagementPage:'マスタ管理',ReportPage:'集計・出力'}
export const methods=['振込','現金']
export const accounts=['試作銀行 本店 普通 •••1234','試作銀行 駅前支店 普通 •••5678']
export const fileKeys=['receiptFile','routeFile']
export const daysToKeep=30
export const collections=['applicants','interviews','expense_applications','routes','transportation_expenses','attachments','application_reviews','payments','staffing_companies','notifications','audit_logs','transportation_types']
export const blankState=()=>({...Object.fromEntries(collections.map(k=>[k,[]])),revision:'',transportation_types:['徒歩','バス','電車','地下鉄','新幹線','自転車','自動車','飛行機','船','タクシー','その他']})
export const isAdmin=me=>['hr','boss'].includes(me.desk)
export const isRound=r=>['往復','片道×2','往復合計'].includes(r.trip)
export const interviewMinutes=rows=>rows.reduce((n,r)=>n+((Number(r.hours)||0)*60+(Number(r.minutes)||0))*(isRound(r)?2:1),0)
const pad=n=>String(n).padStart(2,'0')
export const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60)
export const minutes=s=>s?Number(s.split(':')[0])*60+Number(s.split(':')[1]):0
export const yen=n=>n===''||n==null?'—':Number(n).toLocaleString('ja-JP')+' 円'
export const formatDate=v=>v?new Date(v).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'—'
export function demand(ok,msg='入力内容を確認してください。',status=400){
 if(!ok)throw Object.assign(new Error(msg),{status})
}
function clean(v,max=150,required=false){
 const s=String(v??'').trim()
 demand(s.length<=max&&!/[\u0000-\u0008\u000b-\u001f]/.test(s)&&(!required||s),'未入力の項目または文字数を確認してください。')
 return s
}
const cash=(v,required=false)=>{
 if(!required&&(v==null||v===''))return ''
 demand(/^\d{1,10}$/.test(String(v))&&+v<=9999999999,'金額は0以上の整数で入力してください。')
 return Number(v)
}
export function fromLeg(r={}){
 const trip=isRound(r)?'往復':'片道'
 const free=r.by==='徒歩'||(r.by==='自転車'&&!r.fee)
 const fare=free?0:r.fee??''
 const ticket=r.roundTripTotal||r.trip==='往復合計'
 const line=[r.operator,r.line].filter(Boolean).join(' ')||r.by||''
 return {departurePoint:r.from||'',arrivalPoint:r.to||'',transportationType:r.by||'',trip,
  oneWayFare:ticket&&fare!==''?Math.floor(+fare/2):fare,roundTripFare:fare===''?'':+fare*(ticket?1:2),
  boardingSection:[r.from,r.to].filter(Boolean).join(' → '),outboundRoute:line,returnRoute:trip==='往復'?line:'',
  travelTime:[r.hours,r.minutes].some(x=>x!=null&&x!=='')?clock((+r.hours||0)*60+(+r.minutes||0)):''}
}
export const legTotal=r=>r.transportationType==='徒歩'?0:Number(r.trip==='往復'?r.roundTripFare:r.oneWayFare)||0
export const routeCost=rows=>rows.reduce((n,r)=>n+legTotal(r),0)
export const routeMinutes=rows=>rows.reduce((n,r)=>n+minutes(r.travelTime)*(r.trip==='往復'?2:1),0)
export function applicantInfo(data,required=true){
 if(!required)return {applicantName:clean(data.applicantName,80),staffingCompanyName:clean(data.staffingCompanyName,120),
  email:clean(data.email,180),phoneNumber:clean(data.phoneNumber,32)}
 const applicantName=clean(data.applicantName,80,true),staffingCompanyName=clean(data.staffingCompanyName,120,true)
 const email=clean(data.email,180,true),phoneNumber=clean(data.phoneNumber,32,true)
 demand(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'メールアドレスを確認してください。')
 demand(/^[+\d() －ー-]+$/.test(phoneNumber)&&phoneNumber.replace(/\D/g,'').length>=8,'電話番号を確認してください。')
 return {applicantName,staffingCompanyName,email,phoneNumber}
}
export function interviewInfo(d,required){
 const out={}
 for(const k of ['jobTitle','interviewDate','interviewStartTime','interviewLocation','interviewerName','client','branch','sales']){
  out[k]=clean(d[k],150,required&&!['branch','sales'].includes(k))
 }
 const date=out.interviewDate
 demand(!date||(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date),'面接日を確認してください。')
 demand(!out.interviewStartTime||/^([01]\d|2[0-3]):[0-5]\d$/.test(out.interviewStartTime),'面接開始時刻を確認してください。')
 return out
}
// Older applications have no kind and remain interview expenses.
export const isCommute=a=>a.kind==='commute'
export const expenseLabel=a=>isCommute(a)?'通勤費':'面接交通費'
export function commuteInfo(d,required){
 const targetMonth=String(d.targetMonth??'').trim()
 demand(!targetMonth&&!required||/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(targetMonth),'通勤対象月を選んでください。')
 const days=String(d.days??'').trim()
 demand(!days||/^\d{1,2}$/.test(days)&&Number(days)<=31,'月の通勤日数は0〜31日で入力してください。')
 const client=clean(d.client)
 demand(!required||client,'案件先企業名を入力してください。')
 return {kind:'commute',targetMonth,days:days===''?'':Number(days),client,
   branch:clean(d.branch),workplace:clean(d.workplace),sales:clean(d.sales)}
}
const filled=v=>v!==''&&v!=null
// Convert the stored journey snapshot to the exact columns used by the monthly calculator.
export function monthlyQuote(rows,days){
 const legs=rows.map(r=>({by:r.transportationType,trip:r.tripUnset?'':r.trip,pass:r.pass,
   fee:r.roundTripTotal?r.roundTripFare:r.oneWayFare,roundTripTotal:r.roundTripTotal}))
 const quote=commuteCost(legs,{days})
 return {...quote,amount:quote.withPass??quote.monthly}
}
export function claimMinutes(a){
 return isCommute(a)?a.routes.reduce((n,r)=>n+minutes(r.travelTime),0):routeMinutes(a.routes)
}
export function routeInfo(rows,required,monthly=false){
 demand(Array.isArray(rows)&&rows.length>0&&rows.length<=30,'経路は1〜30区間で入力してください。')
 return rows.map((r,i)=>{
  const v={}
  for(const k of ['departurePoint','arrivalPoint','transportationType','boardingSection','outboundRoute','returnRoute','travelTime']){
   v[k]=clean(r[k],k.endsWith('Route')||k==='boardingSection'?360:200,required&&k!=='returnRoute')
  }
  demand(['片道','往復'].includes(r.trip))
  v.trip=r.trip
  // Preserve the two spreadsheet columns separately from the editable route description.
  if(Object.hasOwn(r,'operator')||Object.hasOwn(r,'line')){
   v.operator=clean(r.operator);v.line=clean(r.line)
  }
  if((monthly||!required)&&r.tripUnset===true)v.tripUnset=true
  if(monthly){
   v.pass=v.transportationType==='徒歩'?'':cash(r.pass)
   demand(v.pass<=10000000,'1か月定期代を確認してください。')
   v.km=clean(r.km,12)
   demand(!v.km||/^\d+(?:\.\d{1,2})?$/.test(v.km)&&Number(v.km)<=50000,'片道距離は0〜50,000 kmの範囲で小数第2位まで入力してください。')
   if(r.roundTripTotal&&v.trip==='往復'&&v.transportationType!=='徒歩')v.roundTripTotal=true
  }
  if(required&&v.trip==='往復')demand(v.returnRoute,'区間'+(i+1)+'の復路経路を入力してください。')
  demand(!v.travelTime||(/^\d{1,3}:[0-5]\d$/.test(v.travelTime)&&minutes(v.travelTime)<=10080),'片道所要時間は168時間以内で入力してください。')
  const needsFare=required&&!(monthly&&filled(v.pass))
  v.oneWayFare=v.transportationType==='徒歩'?0:cash(r.oneWayFare,needsFare)
  const doubled=v.oneWayFare===''?'':v.oneWayFare*2
  v.roundTripFare=v.transportationType==='徒歩'?0:monthly&&!v.roundTripTotal?doubled:cash(r.roundTripFare??doubled,needsFare&&v.trip==='往復')
  if(monthly&&v.roundTripTotal)demand(filled(v.roundTripFare)&&v.roundTripFare<=10000000&&Math.floor(v.roundTripFare/2)===v.oneWayFare,'往復運賃を確認してください。')
  demand(!(v.oneWayFare>10000000||v.roundTripFare>20000000),'区間の金額が上限を超えています。')
  return v
 })
}
export function expenseInfo(d,routes,required){
 const requestedAmount=cash(d.requestedAmount,required),note=clean(d.note,800)
 demand(methods.includes(d.paymentMethod),'支給方法を選んでください。')
 const bankAccount=d.paymentMethod==='振込'?clean(d.bankAccount):''
 demand(!bankAccount||accounts.includes(bankAccount),'試作用の振込先を選んでください。')
 demand(!required||d.paymentMethod!=='振込'||bankAccount,'振込先を選んでください。')
 if(required){
  const quote=isCommute(d)?monthlyQuote(routes,d.days):{amount:routeCost(routes)}
  demand(quote.amount!=null,quote.reason)
  demand(requestedAmount<=quote.amount,isCommute(d)?'申請金額は通勤1か月分の合計金額以内で入力してください。':'申請金額は経路の合計金額以内で入力してください。')
 }
 return {requestedAmount,note,paymentMethod:d.paymentMethod,bankAccount}
}
export function fileInfo(f,limit){
 const name=clean(f.name,128,true),data=f.data
 demand(typeof data==='string'&&data.length<=Math.ceil(limit/3)*4&&/^[a-zA-Z0-9+/]+={0,2}$/.test(data),'資料のサイズと形式を確認してください。')
 let raw=''
 try{raw=atob(data)}catch{}
 const type=raw.startsWith('%PDF-')?'application/pdf':raw.startsWith('\x89PNG\r\n\x1a\n')?'image/png':raw.startsWith('\xff\xd8\xff')?'image/jpeg':''
 demand(type&&raw.length<=limit&&!/[\\/:]/.test(name)&&(/\.(pdf|jpe?g|png)$/i.test(name)),'PDF・JPEG・PNGを選んでください。')
 demand(type==='application/pdf'?/\.pdf$/i.test(name):type==='image/png'?/\.png$/i.test(name):/\.jpe?g$/i.test(name),'ファイルの拡張子と内容が一致しません。')
 return {name,data,type,size:raw.length}
}
const byId=(s,id)=>s.expense_applications.find(x=>x.applicationId===id)
export function detail(s,id){
 const own=x=>x.applicationId===id
 return {...byId(s,id),...s.interviews.find(own),routes:s.routes.filter(own).map(r=>({...r,...s.transportation_expenses.find(t=>own(t)&&t.idx===r.idx)})),files:s.attachments.filter(own),history:s.application_reviews.filter(own),payment:s.payments.find(own)}
}
export function cleanup(s,now=Date.now()){
 const cutoff=now-daysToKeep*86400000
 const before=s.applicants.length+s.audit_logs.length
 const expired=new Set(s.expense_applications.filter(r=>r.updatedAt<cutoff).map(r=>r.applicationId))
 for(const k of collections)if(!['staffing_companies','transportation_types'].includes(k))s[k]=s[k].filter(r=>
  k==='applicants'?r.updatedAt>=cutoff||s.expense_applications.some(a=>a.actor===r.actor&&!expired.has(a.applicationId)):
  k==='audit_logs'?r.at>=cutoff:!expired.has(r.applicationId))
 return expired.size>0||before!==s.applicants.length+s.audit_logs.length
}
export function project(s,me){
 const admin=isAdmin(me)
 const applicants=s.applicants.filter(p=>admin||p.actor===me.key)
 const items=s.expense_applications.filter(a=>admin?a.appliedAt:a.actor===me.key).map(a=>detail(s,a.applicationId)).sort((a,b)=>b.updatedAt-a.updatedAt)
 const accessible=new Set(items.map(r=>r.applicationId))
 return {revision:s.revision,applicants,items,companies:s.staffing_companies,types:s.transportation_types,notifications:s.notifications.filter(n=>accessible.has(n.applicationId)&&n.admin===admin),logs:admin?s.audit_logs.slice(0,100):[],me}
}
export function change(s,me,b,now=Date.now(),maxSize=1024*1024){
 const admin=isAdmin(me),actor=me.key,op=b.action,d=b.data||{}
 demand(admin||me.desk==='engineer','この会員では操作できません。',403)
 demand(op==='login'||b.revision===s.revision,'別の画面で更新されました。一覧から開き直してください。',409)
 const allow=ok=>demand(ok,'この操作は許可されていません。',403)
 demand(b.id==null||typeof b.id==='string'&&b.id.length<=40)
 let id=b.id||'',a=byId(s,id)
 const profile=s.applicants.find(r=>r.actor===actor)
 const log=(label)=>s.audit_logs.unshift({at:now,actor,name:me.name,action:label,applicationId:id})
 const notice=(admin,label)=>s.notifications.unshift({at:now,admin,label,applicationId:id})
 const history=(status,comment='')=>{
  a.status=status;a.updatedAt=now
  s.application_reviews.push({applicationId:id,at:now,status,by:me.name,comment,amount:a.approvedAmount??null})
  log(states[status]);notice(!admin,states[status])
 }
 if(op==='login'){id='';log(admin?'管理者ログイン':'申請者ログイン')}
 else if(op==='profile'){
  allow(!admin&&!profile?.suspended)
  const info=applicantInfo(d)
  s.applicants=[...s.applicants.filter(p=>p.actor!==actor),{actor,...info,updatedAt:now}]
  id='';log('申請者登録・更新')
 }else if(op==='master'){
  allow(admin)
  const key=d.kind==='company'?'staffing_companies':'transportation_types'
  const set=new Set(s[key]),name=clean(d.name,80,true)
  if(d.remove)set.delete(name)
  else{demand(!set.has(name),'登録済みです。');set.add(name)}
  demand(set.size<=150&&(key!=='transportation_types'||set.size>0),'交通機関は1件以上、各マスタは150件以内です。')
  s[key]=[...set];id='';log((d.remove?'削除　':'追加　')+name)
 }else if(op==='toggle'){
  allow(admin)
  const p=s.applicants.find(x=>x.actor===d.actor)
  demand(p,'申請者が見つかりません。')
  p.suspended=!p.suspended;p.updatedAt=now;id=''
  log((p.suspended?'受付停止　':'受付再開　')+p.applicantName)
 }else if(op==='draft'||op==='submit'){
  allow(!admin&&!profile?.suspended&&(profile||d.applicant))
  const send=op==='submit'
  const person=applicantInfo(d.applicant||profile,send||!d.applicant)
  const monthly=isCommute(d)
  demand(d.kind==null||monthly||d.kind==='interview','申請の種類を確認してください。')
  if(id)allow(a&&a.actor===actor&&isCommute(a)===monthly&&['draft','returned'].includes(a.status))
  else{
   demand(s.expense_applications.length<60,'試作版の保存上限は60件です。')
   id=(monthly?'CM-':'TR-')+new Date(now+32400000).toISOString().slice(0,10).replaceAll('-','')+'-'+crypto.randomUUID().slice(0,8).toUpperCase()
   a={applicationId:id,actor,createdAt:now,status:'draft'}
   s.expense_applications.push(a)
  }
  const rows=routeInfo(d.routes,send,monthly)
  const visit=monthly?commuteInfo(d,send):interviewInfo(d,send)
  const info=expenseInfo({...d,...visit},rows,send)
  // A draft may be incomplete. Only a valid submission updates the shared applicant.
  if(send&&d.applicant){
   s.applicants=[...s.applicants.filter(p=>p.actor!==actor),{actor,...person,updatedAt:now}]
   log('申請者登録・更新')
  }
  Object.assign(a,person,info,{updatedAt:now})
  for(const k of ['interviews','routes','transportation_expenses'])s[k]=s[k].filter(r=>r.applicationId!==id)
  if(monthly)Object.assign(a,visit)
  else s.interviews.push({applicationId:id,...visit})
  rows.forEach(({oneWayFare,roundTripFare,...r},idx)=>{
   s.routes.push({applicationId:id,idx,...r})
   s.transportation_expenses.push({applicationId:id,idx,oneWayFare,roundTripFare})
  })
  for(const key of fileKeys){
   const f=d.files?.[key]
   if(f===undefined)continue
   s.attachments=s.attachments.filter(x=>x.applicationId!==id||x.key!==key)
   if(f)s.attachments.push({...fileInfo(f,maxSize),key,applicationId:id,ref:crypto.randomUUID()})
  }
  if(send){a.appliedAt=now;history('submitted')}
  else{a.status='draft';a.appliedAt=null;log('下書き保存')}
 }else if(op==='cancel'){
  allow(!admin&&a&&a.actor===actor&&['draft','returned','submitted','under_review'].includes(a.status))
  history('cancelled')
 }else if(op==='review'){
  allow(admin&&a&&['submitted','under_review'].includes(a.status))
  const comment=clean(d.comment,500)
  demand(['under_review','approved','returned','rejected'].includes(d.status))
  demand(d.status!==a.status,'現在の審査状況を確認してください。')
  if(d.status==='approved'){
   const amount=cash(d.approvedAmount,true)
   demand(amount<=a.requestedAmount,'支給予定額が申請額を超えています。')
   a.approvedAmount=amount;a.approverName=me.name;a.approvedAt=now
  }
  if(['returned','rejected'].includes(d.status))demand(comment,'理由をコメントに入力してください。')
  a.adminComment=comment;history(d.status,comment)
 }else if(op==='paid'){
  allow(admin&&a?.status==='approved')
  s.payments.push({applicationId:id,at:now,by:me.name,amount:a.approvedAmount,method:a.paymentMethod})
  history('paid')
 }else if(op==='readFile'){
  allow(a&&(admin?!!a.appliedAt:a.actor===actor)&&s.attachments.some(f=>f.applicationId===id&&f.ref===d.ref))
  log('添付ファイル確認')
 }else demand(false,'操作を確認してください。')
 s.audit_logs=s.audit_logs.slice(0,500);s.notifications=s.notifications.slice(0,300)
 s.revision=crypto.randomUUID()
 return id
}
