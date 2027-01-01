import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {newProtection} from '../lib/member-access.mjs'
import {expenseRequest,expenseReads} from '../lib/expenses.mjs'
import {blankState,fromLeg,change,project,cleanup,routeCost,routeMinutes,fileInfo,accounts,states,titles} from '../public/expense-model.js'

const applicant={desk:'engineer',key:'e:E01',name:'申請者例'}
const reviewer={desk:'hr',key:'hr',name:'審査担当例'}
const profile={applicantName:'試験 花子',staffingCompanyName:'架空テスト派遣',email:'demo@example.invalid',phoneNumber:'000-0000-0000'}
const pdf={name:'test.pdf',data:Buffer.from('%PDF-1.3 dummy content').toString('base64')}
const rows=[fromLeg({from:'自宅',to:'駅前',by:'徒歩',trip:'片道',minutes:10}),fromLeg({from:'駅前',to:'テスト会場',by:'バス',trip:'往復',line:'テスト線',fee:220,minutes:45})]
const data={client:'テスト社',jobTitle:'システム開発',interviewerName:'人事',interviewLocation:'試験室',interviewDate:'2027-01-02',interviewStartTime:'09:11',routes:rows,paymentMethod:'現金',requestedAmount:440,files:{receiptFile:pdf,routeFile:pdf}}
function sandbox(){
 const sql=new DatabaseSync(':memory:'),key=randomBytes(32).toString('base64')
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'))
 sql.exec("INSERT INTO site_memberships (owner_id,display_name,version) VALUES ('a','A','1'),('b','B','1'),('outsider','C','1')")
 const db={
  prepare(text){
   const st=sql.prepare(text)
   return {bind:(...args)=>({
    first:()=>st.get(...args),
    exec:()=>st.columns().length?{results:st.all(...args)}:{meta:st.run(...args)}
   })}
  },
  batch:async stmts=>stmts.map(s=>s.exec())
 }
 const files=new Map(),bucket={async put(k,v){files.set(k,v)},async get(k){return files.has(k)?{text:()=>files.get(k)}:null},async delete(ks){for(const k of ks)files.delete(k)}}
 const cookies={}
 for(const owner of ['a','b']){
  const result=newProtection(crypto.randomUUID())
  sql.prepare('INSERT INTO site_admin_access VALUES(?,?,?)').run(owner,'test',JSON.stringify(result.lock))
  cookies[owner]='__Host-itja-admin='+result.token
 }
 let revision=''
 async function send(me,action,data={},id='',status=200,owner='a',expected=revision){
  const req=new Request('https://test/api/expenses',{method:'POST',headers:{cookie:cookies[owner]||'','x-itja-request':'expenses','content-type':'application/json','oai-authenticated-user-id':owner,'oai-authenticated-user-email':owner==='outsider'?'other@example.invalid':'admin@example.invalid'},body:JSON.stringify({desk:me.desk,actor:me.key,action,revision:expected,data,id})})
  const response=await expenseRequest(req,db,bucket,key,false,"admin@example.invalid")
  const out=await response.json()
  assert.equal(response.status,status,action+' '+(out.message||''))
  if(owner==='a'&&out.revision)revision=out.revision
  return out
 }
 return {sql,send,files,cookies}
}

test('16 screens and eight states, charges and elapsed time use separate measures',()=>{
 assert.equal(Object.keys(titles).length,16)
 assert.equal(Object.keys(states).length,8)
 assert.equal(routeMinutes(rows),100)
 assert.equal(routeCost(rows),440)
 assert.equal(rows[0].outboundRoute,'徒歩')
 const ticket=fromLeg({trip:'往復合計',fee:255,hours:13,minutes:45})
 assert.equal(routeCost([ticket]),255)
 assert.equal(routeMinutes([ticket]),1650)
})
test('Expense API migration, encrypted uploads, review, correction, approval and payment',async()=>{
 const {sql,send,files}=sandbox(),a=applicant,h=reviewer
 await send(a,'login',{},'',401,'')
 await send(a,'login',{},'',403,'unknown')
 await send(a,'login')
 await send(a,'profile',profile)
 const {id,items,revision}=await send(a,'draft',data)
 assert.match(id,/^TR-/)
 assert.equal(items[0].status,'draft')
 assert.equal(items[0].files.length,2)
 const ref=items[0].files[0].ref
 assert.ok(!items[0].files[0].data)
 assert.equal((await send(h,'login')).items.length,0)
 await send(h,'readFile',{ref},id,403)
 await send(a,'submit',data,id,409,'a',revision)
 const sent=await send(a,'submit',{...data,files:{}},id)
 assert.equal(sent.items[0].status,'submitted')
 assert.equal(sent.items[0].files[0].ref,ref)
 assert.equal(files.size,2)
 assert.ok(![...files.values()].join('').includes(pdf.data))
 for(const table of ['expense_applications','applicants','routes','attachments']){
  assert.doesNotMatch(sql.prepare('SELECT payload FROM '+table).get().payload,/試験|テスト|@|徒歩|test\.pdf/)
 }
 const other=await send(h,'login',{},'',200,'b')
 assert.deepEqual(other.items,[])
 await send(h,'readFile',{ref},id,403,'b',other.revision)
 assert.equal((await send(h,'readFile',{ref},id)).file.data,pdf.data)
 await send(a,'review',{status:'approved',approvedAmount:440},id,403)
 await send(h,'paid',{},id,403)
 await send(h,'review',{status:'under_review'},id)
 await send(h,'review',{status:'returned'},id,400)
 const ret=await send(h,'review',{status:'returned',comment:'明細確認'},id)
 assert.equal(ret.items[0].status,'returned')
 await send(a,'draft',{...data,files:{routeFile:null}},id)
 assert.equal((await send(h,'login')).items.length,0)
 assert.equal(files.size,1)
 await send(a,'submit',{...data,files:{},note:'確認済み',paymentMethod:'振込',bankAccount:accounts[1]},id)
 await send(h,'review',{status:'approved',approvedAmount:500},id,400)
 const ok=await send(h,'review',{status:'approved',approvedAmount:400},id)
 assert.ok(ok.items[0].approverName&&ok.items[0].approvedAt)
 await send(a,'paid',{},id,403)
 await send(h,'paid',{},id)
 await send(h,'paid',{},id,403)
 const done=await send(a,'login')
 assert.equal(done.items[0].payment.amount,400)
 assert.equal(done.items[0].payment.method,'振込')
 assert.equal(done.notifications[0].label,'支給済み')
 assert.deepEqual(done.items[0].history.map(x=>x.status),['submitted','under_review','returned','submitted','approved','paid'])
 assert.equal((await send(h,'login')).logs.some(x=>x.action==='添付ファイル確認'),true)
})
test('Cancellation, rejection and management actions respect roles and validation',async()=>{
 const {send}=sandbox(),a=applicant,h=reviewer
 await send(a,'profile',profile)
 await send(a,'master',{name:'追加'},'',403)
 const m=await send(h,'master',{name:'架空の派遣会社',kind:'company'})
 assert.ok(m.companies.includes('架空の派遣会社'))
 await send(h,'toggle',{actor:a.key})
 await send(a,'submit',data,'',403)
 await send(h,'toggle',{actor:a.key})
 await send(a,'submit',{...data,requestedAmount:441},'',400)
 await send(a,'submit',{...data,paymentMethod:'振込',bankAccount:'12345'},'',400)
 const {id}=await send(a,'submit',data)
 await send(h,'review',{status:'rejected',comment:'対象外'},id)
 await send(a,'cancel',{},id,403)
 const {id:second}=await send(a,'submit',data)
 await send(a,'cancel',{},second)
 await send(h,'review',{status:'approved',approvedAmount:1},second,403)
 const out=await send(a,'login')
 assert.deepEqual(out.items.map(x=>x.status).sort(),['cancelled','rejected'])
 assert.throws(()=>fileInfo({name:'x.jpg',data:pdf.data},1000))
 assert.throws(()=>fileInfo(pdf,2))
})
test('Simulation separates applicants and purges old applications, attachments and logs',()=>{
 const s=blankState(),now=Date.now()
 change(s,applicant,{action:'profile',revision:s.revision,data:profile},now)
 change(s,applicant,{action:'submit',revision:s.revision,data},now)
 const other={...applicant,key:'e:E02'}
 assert.equal(project(s,other).items.length,0)
 assert.throws(()=>change(s,other,{action:'cancel',id:s.expense_applications[0].applicationId,revision:s.revision}))
 cleanup(s,now+31*86400000)
 for(const k of ['expense_applications','audit_logs','routes','applicants','attachments','notifications'])assert.equal(s[k].length,0)
})

test('D1 requests use one SELECT per table, opening does not write or invalidate a draft',async()=>{
 const {sql,send}=sandbox()
 assert.ok(expenseReads.length>5)
 for(const read of expenseReads)assert.doesNotMatch(read,/\bUNION\b/i)
 const empty=await send(applicant,'open')
 assert.deepEqual(empty.items,[])
 assert.equal(sql.prepare('SELECT count(*) AS n FROM users').get().n,0)
 await send(applicant,'profile',profile)
 const saved=await send(applicant,'draft',data)
 const opened=await send(applicant,'open')
 assert.equal(opened.items[0].applicationId,saved.id)
 assert.equal(opened.revision,saved.revision)
 assert.equal((await send(reviewer,'open')).revision,saved.revision)
 assert.equal((await send(applicant,'submit',data,saved.id,200,'a',saved.revision)).items[0].status,'submitted')
})
test('Membership and a simulated desk alone never grant site admin access',async()=>{
 const {send,cookies,sql}=sandbox()
 await send(applicant,'open',{},'',200,'outsider')
 const admin=cookies.a,member=newProtection(crypto.randomUUID())
 sql.prepare('UPDATE site_memberships SET page_access=? WHERE owner_id=?').run(JSON.stringify(member.lock),'a')
 cookies.a='__Host-itja-unlock='+member.token
 await send(applicant,'open')
 await send(reviewer,'open',{},'',403)
 cookies.a=admin
 await send(reviewer,'open')
 await send(applicant,'open',{},'',423)
 sql.exec("DELETE FROM site_memberships WHERE owner_id='a'")
 await send(reviewer,'open')
 await send(applicant,'open',{},'',403)
 for(const me of [reviewer,{desk:'boss',key:'boss'}])for(const op of ['open','login','review','toggle','paid','readFile','master'])
  await send(me,op,{siteAdmin:true},'',403,'outsider')
})

import {toClaimRoute,restoreClaim,openClaim,interviewFields,interviewOptions} from '../public/expense-entry.js'
import {engineerPage} from '../public/engineer.js'
test('交通費の面接欄に申請項目を一度だけ表示し、面接日時と経路を共用する',()=>{
 const member={me:{desk:'engineer'},engineer:{}}
 const nearest=engineerPage('commute',member)
 assert.match(nearest,/data-entries="stops"/)
 assert.doesNotMatch(nearest,/data-entries="(?:interviewLegs|routes)"|data-claim-payment|name="visit-date"/)
 const html=engineerPage('interviewExpense',member)
 assert.match(html,/data-section="interviewExpense"/)
 assert.doesNotMatch(html,/data-entries="stops"/)
 assert.doesNotMatch(html,/data-entries="routes"|data-claim-payment="commute"/)
 const part=html.slice(html.indexOf('<h2>派遣面接の交通費'))
 for(const k of [...Object.keys(profile),'visit-client','visit-branch','visit-date','visit-sales','jobTitle','interviewLocation','interviewerName','requestedAmount','paymentMethod','bankAccount','receiptFile','routeFile','note']){
  assert.equal(part.split('name="'+k+'"').length,2,k)
 }
 assert.doesNotMatch(html,/data-eg="expense"|<dialog|name="(?:interviewStartTime|interviewDate|departurePoint|arrivalPoint)"/)
 assert.ok(part.indexOf('data-entries="interviewLegs"')<part.indexOf('data-claim-payment'))
 assert.ok(part.indexOf('data-claim-payment')<part.indexOf('data-visit-output'))
 assert.equal(titles.ApplicationStatusPage,'面接交通費申請履歴')
})
test('申請者の単独登録なしで途中保存し、同じ申請番号で送信・差し戻し・再申請できる',async()=>{
 const {send}=sandbox()
 const incomplete={applicant:{applicantName:'テスト'},paymentMethod:'振込',routes:[toClaimRoute({from:'自宅'})],files:{receiptFile:pdf}}
 const draft=await send(applicant,'draft',incomplete)
 assert.equal(draft.items[0].status,'draft')
 assert.equal(draft.items[0].routes[0].tripUnset,true)
 assert.equal(draft.applicants.length,0)
 assert.equal((await send(reviewer,'open')).items.length,0)
 await send(applicant,'submit',incomplete,draft.id,400)
 const saved=(await send(applicant,'open')).items[0]
 assert.equal(saved.files.length,1)
 assert.equal(restoreClaim(saved).interviewLegs[0].trip,'')
 const newRow=toClaimRoute({from:'駅前',to:'会場',operator:'試作バス',line:'直行線',fee:250,trip:'往復',minutes:35,by:'バス'},
  {boardingSection:'試験駅から会場前',outboundRoute:'直行便',returnRoute:'各停便',roundTripFare:440})
 const payload={...data,applicant:profile,files:{},routes:[rows[0],newRow]}
 const res=await send(applicant,'submit',payload,draft.id)
 assert.equal(res.items.length,1)
 assert.equal(res.items[0].status,'submitted')
 assert.equal(res.applicants[0].applicantName,profile.applicantName)
 assert.equal(res.items[0].files.length,1)
 assert.equal(routeMinutes(res.items[0].routes),80)
 const returned=await send(reviewer,'review',{status:'returned',comment:'再確認'},draft.id)
 const item=returned.items[0]
 const {interviewLegs,interviewVisit,overrides}=restoreClaim(item)
 assert.equal(interviewVisit.date,'2027-01-02T09:11')
 assert.equal(interviewLegs[1].operator,'試作バス')
 assert.equal(interviewLegs[1].line,'直行線')
 assert.equal(interviewLegs[1].fee,250)
 assert.deepEqual(overrides[1],{boardingSection:'試験駅から会場前',outboundRoute:'直行便',returnRoute:'各停便',roundTripFare:440})
 const next=interviewLegs.map((r,i)=>toClaimRoute(r,overrides[i]))
 assert.equal(routeCost(next),440)
 const drafts=new Map([['commute',{stops:[{name:'駅前'}]}],['monthlyCommute',{routes:[{from:'家',to:'会社'}],commuteBudget:{days:18}}]])
 openClaim({saved:item,drafts,profile:{},nav:tab=>assert.equal(tab,'interviewExpense')})
 assert.equal(drafts.get('monthlyCommute').commuteBudget.days,18)
 assert.equal(drafts.get('monthlyCommute').routes[0].to,'会社')
 assert.deepEqual(drafts.get('commute'),{stops:[{name:'駅前'}]})
 assert.deepEqual(drafts.get('interviewExpense').rowSlots.interviewLegs,[null,null])
 const back=await send(applicant,'submit',{...payload,routes:next},draft.id)
 assert.equal(back.items[0].applicationId,draft.id)
 assert.deepEqual(back.items[0].history.map(r=>r.status),['submitted','returned','submitted'])
 await send(applicant,'submit',payload,draft.id,403)
 await send(reviewer,'toggle',{actor:applicant.key})
 await send(applicant,'draft',incomplete,'',403)
 await send(applicant,'submit',payload,'',403)
})

import {monthlyQuote,claimMinutes,commuteInfo,expenseInfo,routeInfo} from '../public/expense-model.js'
import {description,historyFor} from '../public/expenses.js'
const monthlyLegs=[
 {from:'自宅',to:'駅前',by:'徒歩',trip:'往復',minutes:5,km:0.4},
 {from:'駅前',to:'中央駅',by:'電車',operator:'試作鉄道',line:'中央線',trip:'往復',minutes:25,fee:300,pass:9800,km:13},
 {from:'中央駅',to:'工場前',by:'バス',operator:'試作バス',line:'工場線',trip:'往復',minutes:10,fee:200,km:3}
]
const monthlyData={kind:'commute',targetMonth:'2027-01',days:20,applicant:profile,client:'サンプル工業',branch:'工場',workplace:'豊田市',sales:'営業 B',
  paymentMethod:'現金',files:{routeFile:pdf},requestedAmount:17800,routes:monthlyLegs.map(r=>toClaimRoute(r,{},true))}
test('通勤費は既存の表に申請項目を一度だけ表示し、面接の項目は含めない',()=>{
 const html=engineerPage('monthlyCommute',{me:{desk:'engineer'},engineer:{}})
 assert.match(html,/data-section="monthlyCommute"/)
 assert.doesNotMatch(html,/data-entries="(?:stops|interviewLegs)"|data-claim-payment="interview"/)
 const part=html.slice(html.indexOf('<h2>案件決定後の通勤費'))
 for(const k of [...Object.keys(profile),'targetMonth','client','branch','workplace','sales','budget-days','requestedAmount','paymentMethod','bankAccount','receiptFile','routeFile','note']){
  assert.equal(part.split('name="'+k+'"').length,2,k)
 }
 assert.doesNotMatch(part,/name="(?:visit-date|interviewLocation|jobTitle|interviewerName)"/)
 assert.ok(part.indexOf('data-entries="routes"')<part.indexOf('data-claim-payment="commute"'))
 assert.ok(part.indexOf('data-claim-payment="commute"')<part.indexOf('data-fare-output'))
 assert.match(part,/通勤費申請/)
})
test('通勤対象月・日数の検証、定期代と都度払いの混在、片道時間、徒歩と定期だけの申請',()=>{
 const {routes}=monthlyData
 assert.equal(claimMinutes(monthlyData),40)
 assert.equal(monthlyQuote(routes,20).amount,17800)
 assert.equal(monthlyQuote(routes,18).amount,17000)
 assert.equal(monthlyQuote(routes,'').amount,null)
 assert.equal(monthlyQuote([routes[0]],'').amount,0)
 assert.equal(monthlyQuote([routes[2]],15).amount,6000)
 assert.equal(monthlyQuote([{...routes[2],trip:'片道'}],15).amount,3000)
 const ticket=routeInfo([toClaimRoute({...monthlyLegs[1],fee:'',trip:''},{},true)],true,true)
 assert.equal(monthlyQuote(ticket,'').amount,9800)
 assert.equal(expenseInfo({...monthlyData,days:'',requestedAmount:9800},ticket,true).requestedAmount,9800)
 assert.throws(()=>expenseInfo({...monthlyData,requestedAmount:17801},routes,true),/合計金額/)
 assert.throws(()=>commuteInfo({...monthlyData,days:32},true),/通勤日数/)
 for(const targetMonth of ['','2027-00','2026-13','2027-01-01'])assert.throws(()=>commuteInfo({...monthlyData,targetMonth},true),/対象月/)
 assert.throws(()=>routeInfo([{...routes[1],pass:-1}],true,true))
 assert.throws(()=>routeInfo([{...routes[1],km:'50000.1'}],true,true))
 assert.equal(routeInfo([{...routes[2],roundTripFare:99999}],true,true)[0].roundTripFare,400)
})
test('通勤費と面接交通費の同時編集・下書き・添付・審査・再申請・支給と履歴の分離',async()=>{
 const {send}=sandbox()
 const interview=await send(applicant,'submit',{...data,applicant:profile})
 const draft=await send(applicant,'draft',{kind:'commute',applicant:{},routes:[toClaimRoute({from:'自宅'},{},true)],paymentMethod:'振込',files:monthlyData.files})
 assert.match(draft.id,/^CM-/)
 assert.equal(historyFor(draft,true).items[0].applicationId,draft.id)
 assert.equal(historyFor(draft,false).items[0].applicationId,interview.id)
 assert.equal((await send(reviewer,'open')).items.length,1)
 await send(applicant,'draft',data,draft.id,403)
 await send(applicant,'submit',{...monthlyData,days:''},draft.id,400)
 await send(applicant,'submit',{...monthlyData,requestedAmount:17801},draft.id,400)
 const sent=await send(applicant,'submit',{...monthlyData,files:{}},draft.id)
 const a=historyFor(sent,true).items[0]
 assert.equal(a.status,'submitted')
 assert.equal(a.files.length,1)
 assert.equal(a.requestedAmount,17800)
 assert.equal(a.interviewDate,undefined)
 assert.match(description(a),/月額 17,800 円/)
 assert.doesNotMatch(description(a),/面接日時|面接先|応募求人/)
 assert.equal((await send(reviewer,'open')).items.length,2)
 await send(reviewer,'review',{status:'returned',comment:'日数確認'},draft.id)
 const state=await send(applicant,'open')
 assert.equal(historyFor(state,true).notifications.length,1)
 assert.equal(historyFor(state,false).notifications.length,0)
 const current=historyFor(state,true).items[0]
 const drafts=new Map([['commute',{stops:[{name:'駅前'}]}],['interviewExpense',{interviewLegs:[{from:'面接用の出発地'}],interviewVisit:{client:'面接先'}}],['claim',{values:{jobTitle:'面接の編集中データ'}}]])
 openClaim({saved:current,drafts,profile:{},nav:t=>assert.equal(t,'monthlyCommute')})
 assert.equal(drafts.get('monthlyCommute').commuteBudget.days,20)
 assert.equal(drafts.get('monthlyCommute').routes[1].pass,9800)
 assert.equal(drafts.get('monthlyCommute').routes[1].operator,'試作鉄道')
 assert.equal(drafts.get('monthlyCommute').routes[0].km,'0.4')
 assert.equal(drafts.get('interviewExpense').interviewLegs[0].from,'面接用の出発地')
 assert.equal(drafts.get('interviewExpense').interviewVisit.client,'面接先')
 assert.equal(drafts.get('claim').values.jobTitle,'面接の編集中データ')
 assert.equal(drafts.get('monthlyClaim').values.targetMonth,'2027-01')
 await send(applicant,'submit',{...monthlyData,days:18,requestedAmount:17000},draft.id)
 await send(reviewer,'review',{status:'approved',approvedAmount:17000},draft.id)
 await send(reviewer,'paid',{},draft.id)
 const after=await send(applicant,'open')
 assert.equal(historyFor(after,true).items[0].payment.amount,17000)
 assert.equal(historyFor(after,false).items[0].status,'submitted')
 const other=await send(applicant,'draft',monthlyData)
 const cancelled=await send(applicant,'cancel',{},other.id)
 assert.equal(cancelled.items.find(a=>a.applicationId===other.id).status,'cancelled')
})

test('面接から通勤へは申請者4項目と案件先3項目を引き継ぎ、空欄と支給関連の情報は転記しない',()=>{
 const visit={client:'工業',branch:'東工場',sales:'営業 A',date:'2027-01-03T09:00'}
 const values={...profile,requestedAmount:999,paymentMethod:'振込',bankAccount:'口座',note:'面接用',jobTitle:'職種'}
 const source={values,contactDefaults:{applicantName:'旧氏名'}}
 assert.deepEqual(interviewFields(visit,source),{...profile,client:'工業',branch:'東工場',sales:'営業 A'})
 assert.deepEqual(interviewFields({sales:'   '},{values:{email:'a@b.test',phoneNumber:''},contactDefaults:{applicantName:'氏名'}}),
  {applicantName:'氏名',email:'a@b.test'})
})

test('面接入力が空のときだけ本人の保存済み経路を選択でき、通勤や他会員・取消分は候補にしない',()=>{
 const item={actor:'A',status:'submitted',routes:[{departurePoint:'自宅',arrivalPoint:'駅'}]}
 const list=[item,{...item,actor:'B'},{...item,kind:'commute'},{...item,status:'cancelled'},{...item,routes:[]}]
 assert.deepEqual(interviewOptions(list,'A',{},[],{}),[item])
 for(const [visit,legs,state] of [[{client:'入力中'},[],{}],[{},[{}],{}],[{},[],{changed:true}]]){
  assert.deepEqual(interviewOptions(list,'A',visit,legs,state),[])
 }
})

import {expenseSummary,rankClients} from '../public/expense-summary.js'
import {rankingHTML} from '../public/expense-ranking.js'

test('派遣元の派遣先別集計では本人の申請と面接先・通勤先を結合し、匿名の件数だけを返す',async()=>{
 const {send,sql,cookies}=sandbox()
 const provider={desk:'sales',key:'s:0'}
 const register=(owner,department='派遣元営業',organization=profile.staffingCompanyName)=>sql.prepare("INSERT OR REPLACE INTO member_accounts (owner_id,active,company,revision) VALUES (?,'company',?,'1')").run(owner,JSON.stringify({organization,department}))
 await send(applicant,'submit',{...data,applicant:profile})
 const second=await send(applicant,'submit',monthlyData)
 await send(applicant,'submit',{...data,client:'集計外',applicant:{...profile,staffingCompanyName:'別の派遣元'}})
 await send(provider,'clientStats',{},'',403)
 register('a','派遣先担当者')
 await send(provider,'clientStats',{},'',403)
 register('a')
 register('b')
 delete cookies.a
 await send(applicant,'clientStats',{},'',403)
 await send(reviewer,'open',{},'',403)
 const stats=await send(provider,'clientStats',{provider:'別の派遣元'})
 assert.deepEqual(stats,{provider:profile.staffingCompanyName,clients:stats.clients})
 assert.deepEqual(rankClients(stats.clients).rows.map(x=>[x.name,x.interview,x.commute]).sort(),[['テスト社',1,0],['サンプル工業',0,1]].sort())
 assert.doesNotMatch(JSON.stringify(stats),/集計外|@|applicationId|actor|試験 花子|bankAccount|requestedAmount|routeFile|電話/)
 assert.deepEqual((await send(provider,'clientStats',{},'',200,'b')).clients,[])
 await send(applicant,'cancel',{},second.id)
 assert.equal((await send(reviewer,'clientStats')).clients.length,1)
 sql.prepare("UPDATE site_memberships SET page_access=? WHERE owner_id='a'").run(JSON.stringify(newProtection(crypto.randomUUID()).lock))
 await send(provider,'clientStats',{},'',423)
})
test('派遣先別は支店、経路、再申請を重複計上せず、企業の表記ゆれ、同順位、分母、保存期限に対応',()=>{
 const s=blankState(),now=Date.now()
 function add(id,client,props={}){
   s.expense_applications.push({applicationId:id,appliedAt:now,updatedAt:now,staffingCompanyName:'（株）派遣元',status:'submitted',...props})
   if(props.kind==='commute')s.expense_applications.at(-1).client=client
   else s.interviews.push({applicationId:id,client})
 }
 add('a','ＡＢＣ㈱',{status:'paid'})
 add('b','abc 株式会社',{kind:'commute',status:'under_review'})
 add('b','abc 株式会社',{kind:'commute'})
 add('c','会社B',{status:'approved'})
 add('d','会社C',{status:'returned'})
 add('e','会社D',{status:'rejected'})
 add('f','下書き',{status:'draft'})
 add('g','取消',{status:'cancelled'})
 add('h','期限切れ',{updatedAt:now-31*86400000})
 add('i','未提出',{appliedAt:null})
 add('j','別会社',{staffingCompanyName:'派遣元株式会社'})
 const summary=expenseSummary(s,'株式会社派遣元',now)
 const {total,rows}=rankClients(summary.clients)
 assert.equal(total,5)
 assert.deepEqual(rows.map(r=>r.rank),[1,2,2,2])
 assert.deepEqual(rows.map(r=>r.share),[.4,.2,.2,.2])
 assert.equal(rankClients(summary.clients,'commute').total,1)
 assert.equal(rankClients(summary.clients,'interview').total,4)
 assert.match(rankingHTML(summary),/40\.0%/)
 assert.match(rankingHTML(summary,'commute'),/100\.0%/)
 assert.equal(rankClients([]).total,0)
 const empty=rankingHTML({provider:'<b>試作</b>',clients:[]})
 assert.doesNotMatch(empty,/NaN|Infinity|<b>試作|三河モビリティ/)
 assert.match(empty,/サンプルで見る/)
 const many=rankingHTML({provider:'試作',clients:Array.from({length:8},(_,i)=>({name:'<script>'+i,interview:i+1,commute:0}))})
 assert.equal(many.match(/<circle /g).length,6)
 assert.match(many,/残り3社/)
 assert.doesNotMatch(many,/<script>/)
})
