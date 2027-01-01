import {registerFilters,registerRows,bindRegister,matchesVehicle} from '../public/vehicle-register.js'
import {total,monthShift} from "../public/portal-model.js"
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {day,available,compare,lift,tokyo} from '../public/work-model.js'
import {workRequest,seed} from '../lib/work.mjs'
const today=tokyo(), end=day(today,45)
const job={title:'基盤運用',client:'試験商事（架空）',city:'愛知県豊田市',site:'試験工場',task:'システムの運用',start:today,end,skills:'Linux、AWS',target:Array(10).fill(null),count:1,shift:'日勤',transfer:'なし',remote:'出社',ot:10,years:1,team:2}
const renew={type:'派遣契約',decision:'更新',category:'業務継続',reason:'運用を継続',end:day(today,100)}
const meeting={kind:'三者面談',date:today,time:'10:30',agenda:'確認',status:'実施済',memo:'三者で共有',privateNote:'営業の内部メモ'}
function trial(t,company){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+f,'utf8'))
  db.exec("INSERT INTO site_memberships(owner_id,display_name,version) VALUES ('a','a','1'),('b','b','1')")
  if(company)db.prepare("INSERT INTO member_accounts(owner_id,company,active,revision) VALUES('a',?,'company','1')").run(JSON.stringify(company))
  const d1={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args)})})}
  let revision=null
  return async(role,action,id='',data={},status=200,owner='a',extra={})=>{
    const body=action?JSON.stringify({action,id,data,revision,...extra}):undefined
    const req=new Request('https://unit.test/api/work?role='+role,{headers:{'oai-authenticated-user-id':owner,'content-type':'application/json','x-itja-request':'work'},method:body?'POST':'GET',body})
    const res=await workRequest(req,d1),x=await res.json()
    assert.equal(res.status,status,x.message||role+' '+action)
    if(status===200&&owner==='a')revision=x.revision
    return x
  }
}
test('依頼、受注、本人案内、配属、三者面談、双方の更新意向と更新履歴',async t=>{
  const call=trial(t)
  let w=await call('client','job','',job),id=w.jobs[0].id
  assert.equal(w.scope,job.client)
  assert.equal(w.jobs[0].stage,'依頼中')
  await call('sales','receive',id,{owner:'担当'})
  await call('sales','candidateDate',id,{candidateOn:end},400)
  assert.equal((await call('sales','candidateDate',id,{candidateOn:today})).jobs[0].candidateOn,today)
  assert.equal((await call('client')).jobs[0].candidateOn,undefined)
  await call('sales','plan',id,{count:1,start:today,plan:'週次の進捗確認'})
  await call('lead','order',id,{reply:'合意'},403)
  await call('client','order',id,{reply:'合意'})
  await call('sales','travel','E04',{job:id,minutes:50})
  w=await call('sales','invite',id,{person:'E04'})
  const offer=w.offers[0].id
  assert.equal((await call('client')).offers.length,0)
  await call('engineer&who=E01','respond',offer,{status:'希望'},403)
  await call('engineer&who=E04','respond',offer,{status:'希望'})
  w=await call('sales','assign',offer,{start:today,end,owner:'担当',replyBy:day(today,15)})
  assert.equal(w.placements[0].replyBy,day(today,15))
  const a=w.placements[0].id
  await call('engineer&who=E04','deadline',a,{replyBy:today},403)
  await call('sales','deadline',a,{replyBy:day(end,1)},400)
  await call('sales','deadline',a,{replyBy:'2026-02-30'},400)
  await call('hr','deadline',a,{replyBy:day(today,20)})
  assert.equal((await call('sales')).placements[0].replyBy,day(today,20))
  await call('sales','meeting',a,meeting)
  w=await call('client')
  assert.equal(w.placements[0].meetings[0].memo,meeting.memo)
  assert.equal(w.placements[0].meetings[0].privateNote,undefined)
  assert.equal(w.people.length,0)
  await call('sales','renew',a,renew,400)
  await call('engineer&who=E04','intent',a,{side:'engineer',decision:'継続希望',reason:'担当を継続'})
  w=await call('client','intent',a,{side:'client',decision:'継続希望',reason:'次期体制'})
  assert.equal(w.placements[0].intent.engineer,undefined)
  w=await call('sales','renew',a,renew)
  assert.equal(w.placements[0].end,renew.end)
  assert.equal(w.placements[0].replyBy,'')
  assert.equal(w.placements[0].renewals[0].previousReplyBy,day(today,20))
  assert.equal(w.placements[0].renewals[0].intent.engineer.reason,'担当を継続')
  assert.deepEqual(w.placements[0].intent,{})
  assert.equal((await call('client')).placements[0].renewals[0].reason,undefined)
})
test('更新なしでも当初の終了日まで有効。雇用の判断は人事のみ。空白理由は不可',async t=>{
  const call=trial(t)
  await call('sales','renew','A01',{...renew,decision:'保留',reason:' '},400)
  const w=await call('sales','renew','A01',{...renew,decision:'更新なし'})
  assert.equal(w.placements[0].end,day(today,21))
  assert.equal(w.placements[0].closed,true)
  assert.equal(available(w.jobs[0],w.placements,today),1)
  assert.equal(w.placements[0].renewals.length,1)
  await call('sales','renew','A01',{...renew,type:'雇用契約'},403)
  const hr=await call('hr','renew','A01',{...renew,type:'雇用契約'})
  assert.equal(hr.placements[0].renewals[0].type,'雇用契約')
  assert.equal((await call('client')).placements[0].renewals.length,1)
})
test('別の所属先・担当では閲覧・操作が制限され、営業の未提案案件を非表示にする',async t=>{
  const call=trial(t)
  let w=await call('hr','contact','',{name:'担当B',role:'client',company:'東海デバイス（架空）'})
  const client='client&as='+w.contacts[0].id
  await call('sales','job','',job)
  w=await call(client)
  assert.deepEqual(w.jobs.map(j=>j.id),['J02'])
  assert.deepEqual(w.placements.map(a=>a.id),['A02'])
  assert.ok(!(await call('client')).clients.includes(job.client))
  await call(client,'meeting','A01',meeting,403)
  await call(client,'meeting','A02',{...meeting,kind:'本人面談'},403)
  await call('engineer&who=E03','meeting','A01',meeting,403)
  await call('lead','person','E01',{},403)
  await call('sales','meeting','A01',{...meeting,kind:'派遣元内部'})
  assert.equal((await call('client')).placements[0].meetings.length,0)
})
test('会員登録、所有者の分離、古いリビジョンでの上書き防止',async t=>{
  const call=trial(t)
  await call('sales',null,'',{},401,'')
  await call('sales',null,'',{},403,'unknown-account')
  await call('sales','meeting','A03',meeting)
  await call('sales','meeting','A03',meeting,409,'a',{revision:null})
  const other=await call('sales',null,'',{},200,'b')
  assert.equal(other.placements[2].meetings.length,0)
  assert.equal((await call('sales')).placements[2].meetings.length,1)
})
test('本人のシートを別途作成し、プロジェクト経歴を登録できる',async t=>{
  const call=trial(t),profile={name:'自分用',self:Array(10).fill(null)}
  const w=await call('engineer','mine','',profile)
  assert.equal(w.people[0].name,'自分用')
  assert.equal(w.jobs.length,0)
  await call('engineer','mine','',profile,403)
  const m=await call('engineer','history',w.people[0].id,{start:day(today,-90),end:today,title:'基盤構築'})
  assert.equal(m.people[0].history[0].title,'基盤構築')
})
test('同一期間の重複配属を防ぎ、空き枠のある案件では条件一致の人を配属できる',async t=>{
  const call=trial(t)
  for(const person of ['E01','E04']){
    const w=await call('sales','invite','J01',{person})
    const o=w.offers[0].id
    await call('sales','respond',o,{status:'希望'})
    const result=await call('sales','assign',o,{start:today,end:day(today,10),owner:'営業A'},person==='E01'?400:200)
    if(person==='E01')assert.match(result.message,/重複/)
    else assert.equal(available(result.jobs[0],result.placements,today),0)
  }
})
test('通勤の未確認と上限超過を区別し、資格を一つ追加した効果のみを算出',()=>{
  const {jobs,people}=seed(today),p=people[3]
  assert.equal(compare(p,jobs[0],60).label,'条件一致')
  assert.equal(compare(p,jobs[0],61).label,'必須条件外')
  assert.equal(compare(p,jobs[0]).label,'要確認')
  assert.deepEqual(lift([[],['B'],['A','B'],['B','C']],'A'),{pass:1,extra:[['B',2]]})
})

const desk=(name,actor='')=>'sales&desk='+name+'&actor='+encodeURIComponent(actor)
const posted={to:'s:0',title:'条件確認',body:'新しい稼働条件についてご相談です。'}
test('本人から営業へ送信、他の担当には非表示。既読・返信・一括既読の状態が残る',async t=>{
  const call=trial(t)
  const personal=desk('engineer','e:E01'),sales=desk('sales')
  const initial=await call(sales)
  const record=await call(personal,'send','',posted)
  const id=record.messages[0].thread
  assert.equal(record.messages[0].from,'e:E01')
  assert.equal((await call(sales)).unread,initial.unread+1)
  for(const other of [desk('hr'),desk('agency'),desk('sales','s:1'),desk('engineer','e:E02'),desk('freelance')]){
    assert.ok(!(await call(other)).messages.some(m=>m.thread===id))
    await call(other,'read',id,{},403)
    await call(other,'send',id,posted,403)
  }
  await call(desk('hr','s:0'),null,'',{},403)
  const read=await call(sales,'read',id)
  assert.equal(read.unread,initial.unread)
  assert.equal((await call(personal)).messages[0].read,true)
  await call(sales,'send',id,{body:'確認しました',to:'e:E02'})
  const replies=(await call(personal)).messages.filter(m=>m.thread===id)
  assert.equal(replies.length,2)
  assert.equal(replies[0].body,'確認しました')
  assert.equal((await call(personal,'readAll')).unread,0)
  assert.equal((await call(personal)).unread,0)
  assert.equal((await call(sales)).unread,initial.unread)
  assert.equal((await call('sales')).portal,undefined)
  assert.equal((await call('client')).portal,undefined)
  assert.ok(!(await call(personal,null,'',{},200,'b')).messages.some(m=>m.thread===id))
})
test('新規受注は担当実績と営業チームに一度ずつ反映。他の営業・派遣元人事には加算しない',async t=>{
  const call=trial(t)
  const j=(await call('sales','job','',{...job,owner:'営業B'})).jobs[0]
  await call('sales','plan',j.id,{count:1,start:today,plan:'週次の進捗確認'})
  await call('sales','order',j.id,{reply:'合意'})
  for(const scope of [desk('sales','s:1'),desk('agency')]){
    const w=await call(scope)
    const rows=w.entries.filter(x=>x.source==='案件連携'&&x.title===job.title)
    assert.equal(total(rows,today.slice(0,7),'受注'),1)
    assert.equal(total(rows,today.slice(0,7),'体制提案'),1)
    assert.equal(w.messages[0].link.id,j.id)
    await call(scope,'send',w.messages[0].thread,posted,403)
  }
  for(const scope of [desk('sales'),desk('hr')]){
    const w=await call(scope)
    assert.ok(!w.entries.some(x=>x.title===job.title))
    assert.ok(!w.messages.some(x=>x.link?.id===j.id))
  }
})
test('フリーランスの目標と入金履歴を追加・修正し、月別に集計。入金は営業・人事の実績と分離',async t=>{
  const call=trial(t),scope=desk('freelance'),month=today.slice(0,7)
  const record={title:'テスト案件',kind:'入金',value:123456,date:today}
  await call(scope,'goal','',{month,kind:'入金',value:600000})
  const w=await call(scope,'result','',record)
  assert.equal(w.goals.find(x=>x.kind==='入金'&&x.month===month).value,600000)
  const entry=w.entries.find(x=>x.title==='テスト案件')
  assert.equal(entry.source,'手入力')
  const x=await call(scope,'result',entry.id,{...record,value:200000})
  assert.equal(total(x.entries.filter(v=>v.source==='手入力'),month,'入金'),200000)
  assert.equal(total(x.entries.filter(v=>v.source==='手入力'),monthShift(month,-1),'入金'),0)
  await call(scope,'result','',{...record,date:day(today,1)},400)
  await call(scope,'result','',{...record,value:-10},400)
  await call(desk('hr'),'result','',record,403)
  await call(desk('sales'),'result',entry.id,{...record,kind:'受注',value:1},403)
  assert.ok(!(await call(desk('agency'))).entries.some(x=>x.title===record.title))
  const profile={name:'技術者X',role:'設計',mode:'完全在宅',fee:620000,days:4,start:today}
  const data=await call(scope,'free','',profile)
  assert.equal(data.free.name,'技術者X')
  assert.equal((await call(desk('sales'))).free,undefined)
  await call(desk('hr'),'free','',profile,403)
})
test('面談連携は再編集しても二重計上せず、内部メモと内部面談を本人に通知しない',async t=>{
  const call=trial(t),scope=desk('engineer','e:E03')
  const a=await call('sales','meeting','A03',meeting)
  const key=a.placements.find(x=>x.id==='A03').meetings[0].id
  const u=await call(scope)
  assert.equal(u.messages[0].link.tab,'follow')
  assert.equal(u.messages[0].link.id,'A03')
  await call('sales','meeting','A03',{...meeting,key,memo:'修正'})
  await call('sales','meeting','A03',{...meeting,kind:'派遣元内部'})
  const v=await call(scope)
  assert.equal(v.entries.filter(x=>x.kind==='面談').length,1)
  assert.ok(!JSON.stringify(v).includes(meeting.privateNote))
  assert.ok(!JSON.stringify(v).includes('派遣元内部'))
  assert.equal(v.unread,u.unread+1)
  await call('hr','renew','A03',{...renew,type:'雇用契約'})
  assert.equal((await call(scope)).unread,v.unread)
  assert.equal((await call(desk('hr'))).messages[0].title,'雇用契約・更新')
})
test('派遣先依頼と案内・回答・更新はそれぞれ該当担当に通知される',async t=>{
  const call=trial(t)
  const sales=desk('sales'),engineer=desk('engineer','e:E04')
  await call('client','job','',job)
  assert.match((await call(sales)).messages[0].title,/依頼/)
  const o=(await call('sales','invite','J01',{person:'E04'})).offers[0]
  assert.match((await call(engineer)).messages[0].title,/案内/)
  await call('engineer&who=E04','respond',o.id,{status:'希望'})
  assert.match((await call(sales)).messages[0].title,/回答/)
  const a=(await call('sales','assign',o.id,{owner:'営業A',start:today,end:day(today,12)})).placements[0]
  assert.equal((await call(engineer)).messages[0].link.id,a.id)
  for(const side of ['client','engineer'])await call('sales','intent',a.id,{side,decision:'継続希望',reason:'非公開の希望条件'})
  await call('sales','renew',a.id,renew)
  const r=await call(engineer)
  assert.equal(r.messages[0].link.tab,'renew')
  assert.ok(!JSON.stringify(r).includes('非公開の希望条件'))
  assert.equal(r.entries.filter(x=>x.kind==='契約更新').length,1)
  const first=await call(sales+'&summary=1')
  assert.deepEqual(Object.keys(first).sort(),['revision','unread'])
})
test('改善投稿を担当別に保存し、相手と投稿者の画面だけで状況更新・返信・通知を確認',async t=>{
 const call=trial(t)
 const item={target:'派遣先',org:'試作工場',type:'困りごと・不満',category:'教育・支援',to:'hr',body:'相談受付テスト用の非公開内容',idea:'研修を実施',title:'研修の相談'}
 for(const name of ['engineer','agency','sales','boss','hr','freelance']){
  const sender=desk(name),to=name==='hr'?'boss':'hr'
  const w=await call(sender,'voice','',{...item,to})
  const id=w.voices[0].id
  assert.ok(w.voices[0].mine)
  const receive=await call(desk(to))
  assert.equal(receive.messages[0].voice,id)
  assert.equal(receive.voices[0].from,undefined)
  assert.ok(!receive.voices[0].mine)
  assert.equal(receive.voices[0].who,name)
  await call(desk('sales','s:1'),'voiceReply',id,{status:'解決',body:'対象外'},403)
  for(const scope of [desk('sales','s:1'),desk('engineer','e:E02'),'client','hr','engineer','hr&analysis=1']){
    const other=await call(scope,null,'',{},200)
    assert.ok(!JSON.stringify(other).includes(item.body))
  }
  await call(desk(to))
  await call(desk(to),'voiceReply',id,{status:'対応中',body:'日程調整中'})
  const a=await call(sender,'voiceReply',id,{status:'解決',body:'ありがとうございます'})
  assert.equal(a.voices[0].status,'対応中')
  assert.equal(a.messages[0].voice,id)
  await call(desk(to),'voiceReply',id,{status:'解決',body:'完了'})
  assert.equal((await call(sender)).voices[0].logs.length,3)
 }
 assert.equal((await call(desk('hr'),null,'',{},200,'b')).voices.length,0)
 await call(desk('hr'),'voice','',item,403)
 await call(desk('engineer'),'voice','',{...item,to:'client'},403)
})
test('採用プロモの下書き・掲載・取り下げ、動画URL検証、所有者と編集者を分離',async t=>{
 const call=trial(t)
 const d={company:'試作の会社',intro:'紹介文',headline:'見出し',positions:'開発',area:'愛知',support:'研修',video:'https://example.com/watch',apply:'https://example.com/jobs',mode:'下書き'}
 await call(desk('engineer'),'promo','',d,403)
 for(const video of ['http://example.org','javascript:alert(1)','https://a:b@example.org','file:///tmp/d'])await call(desk('boss'),'promo','',{...d,video},400)
 await call(desk('agency'),'promo','',d)
 assert.equal((await call(desk('engineer'))).draft,undefined)
 assert.equal((await call(desk('boss'))).draft.video,d.video)
 await call(desk('hr'),'promo','',{...d,mode:'掲載'})
 await call(desk('boss'),'promo','',{...d,headline:'下書き見出し'})
 const a=await call(desk('engineer'))
 assert.equal(a.promo.headline,d.headline)
 assert.equal(a.promo.apply,d.apply)
 assert.equal((await call(desk('hr'),null,'',{},200,'b')).promo,undefined)
 await call(desk('boss'),'unlist')
 assert.ok(!(await call(desk('sales'))).promo)
})
test('分析用の応答には職歴と所属を返し、本人メモや面談記録を返さない',async t=>{
 const call=trial(t)
 await call('hr','person','',{name:'訓練用',agency:'試作社',self:Array(10).fill(null),remarks:'秘密',skills:[]})
 const w=await call('hr&analysis=1')
 assert.equal(w.people[0].agency,'試作社')
 assert.equal(w.people[0].remarks,undefined)
 assert.equal(w.placements[0].meetings,undefined)
 assert.equal(w.people[1].history[0].tasks,undefined)
 await call('client&analysis=1',null,'',{},403)
 assert.equal((await call('hr&analysis=1',null,'',{},200,'unregistered')).registered,false)
})
test('営業の二重表示を廃止し、個人とチームの履歴・派遣先との受信を分ける',async t=>{
 const {homeFor}=await import('../public/portal-model.js')
 const {memberGroups}=await import('../public/member-types.js')
 assert.deepEqual(memberGroups.map(g=>[g.name,...g.types.map(t=>t.name)]),[['エンジニア','フリーランス','派遣元所属社員'],['企業','派遣元','派遣先']])
 for(const department of ['派遣先・人事','派遣先担当者','派遣先・現場責任者'])assert.equal(homeFor({active:'company',profiles:{company:{department}}}),'client')
 const call=trial(t),client=desk('client')
 const w=await call(client)
 assert.ok(!w.people&&!w.person&&!w.assignments&&!w.promo&&!w.team)
 assert.ok(w.contacts.every(c=>['sales','agency'].includes(c.desk)))
 await call(client,'send','',{to:'hr',title:'非対応',body:'試験'},403)
 await call(client,'result','',{kind:'商談'},403)
 const title='拠点の確認'
 await call(client,'send','',{to:'s:0',title,body:'通勤条件を確認しました。'})
 const personal=await call(desk('sales')),team=await call(desk('agency'))
 assert.equal(personal.messages[0].title,title)
 assert.ok(!team.messages.some(m=>m.title===title))
 assert.ok(team.entries.length>personal.entries.length)
 await call(desk('sales'),'send',personal.messages[0].thread,{body:'了解しました。'})
 assert.equal((await call(client)).unread,1)
})
test('性別・年齢は派遣元だけで登録し本人・派遣先・分析・ポータルには渡さない',async t=>{
  const call=trial(t)
  const old=await call('sales')
  const employee=old.people.find(x=>x.id==='E01')
  const p={...employee,gender:'その他',age:47}
  for(const bad of [{age:-1},{age:38.5},{age:121},{gender:'無効'}])await call('hr','person',employee.id,{...p,...bad},400)
  const saved=await call('hr','person',employee.id,p)
  assert.equal(saved.register.E01.gender,'その他')
  assert.equal(saved.register.E01.age,47)
  assert.equal(saved.register.E01.checked,today)
  assert.equal(saved.people.find(x=>x.id==='E01').gender,undefined)
  for(const view of ['client','lead','engineer&who=E01','sales&analysis=1',desk('engineer','e:E01'),desk('sales'),'client&board=client']){
    const data=await call(view)
    assert.ok(!data.register)
    assert.doesNotMatch(JSON.stringify(data),/"(?:gender|age)":/)
  }
  await call('engineer&who=E01','person','E01',{...p,gender:'女性',age:21})
  assert.equal((await call('sales')).register.E01.age,47)
  const blank=await call('sales','person','E01',{...p,gender:'',age:null})
  assert.equal(blank.register.E01.age,null)
  assert.equal((await call('hr')).register.E01.gender,'')
  assert.equal((await call('sales',null,'',{},200,'b')).register.E01.age,34)
})

test('派遣元の研修情報は下書きを非表示にして掲載後に共有する',async t=>{
 const call=trial(t)
 const d={company:'試作の会社',intro:'紹介文',headline:'見出し',positions:'開発',area:'愛知',support:'研修',programs:[{name:'設計',subsidy:'年1回まで'}],mode:'下書き'}
 await call(desk('agency'),'promo','',d)
 assert.deepEqual((await call(desk('hr'))).draft.programs,d.programs)
 assert.ok(!JSON.stringify(await call(desk('engineer'))).includes('年1回まで'))
 await call(desk('boss'),'promo','',{...d,mode:'掲載'})
 await call(desk('hr'),'promo','',{...d,programs:[{name:'別制度'}]})
 assert.deepEqual((await call(desk('engineer'))).promo.programs,d.programs)
 await call(desk('hr'),'promo','',{...d,programs:[{name:''}]},400)
})

import {assess,covers,opportunities,afterTraining,standbyInfo} from '../public/development-model.js'
const lesson={name:'Java入門',org:'架空研修所',status:'修了',start:day(today,-3),end:today,skills:'Java',result:'合格',certificate:'取得済み',reference:'SAMPLE-17',url:'https://example.org/17'}
const waiting={since:day(today,-7),daily:12500,extra:3000,candidate:'J01',step:'本人に相談',note:'社内専用メモ',follow:today}
test('対象スキルと説明の照合、派遣社員対象外、受講中、修了、実務の違いを区別する',async t=>{
 const call=trial(t)
 assert.equal(covers({name:'JavaScript'},'Java'),false)
 assert.equal(covers({content:'ＪａｖａとC#の演習'},'java'),true)
 assert.equal(covers({content:'ＪａｖａとC#の演習'},'C#'),true)
 assert.equal(covers({skills:'SQL',content:'Java'},'Java'),false)
 const programs=[{name:'対象外コース',skills:'Java',dispatch:'対象外'},{name:'Java入門',skills:'Java',dispatch:'条件付き',cost:'教材は自費',duration:'5日'}]
 let w=await call('sales','job','',{...job,programs,skills:'Java、AWS'})
 const j=w.jobs[0],p=w.people.find(x=>x.id==='E04')
 assert.deepEqual(assess(w,p,j).suggestions.map(l=>l.name),['Java入門'])
 assert.equal(assess(w,p,j).filled,1)
 w=await call('engineer&who=E04','training','E04',{...lesson,status:'受講中',certificate:'未確認'})
 const saved=w.trainingLog[0]
 w=await call('sales')
 assert.equal(assess(w,p,j).underway.length,1)
 assert.equal(assess(w,p,j).suggestions.length,0)
 w=await call('hr','training','E04',{...lesson,key:saved.id})
 const check=assess(w,p,j)
 assert.equal(check.completed.length,1)
 assert.equal(check.filled,1)
 assert.deepEqual(check.study,['Java'])
 assert.equal(afterTraining(opportunities(w,p),lesson).some(row=>row.j.id===j.id),true)
 assert.equal(w.trainingLog.filter(l=>l.id===saved.id).length,1)
 assert.equal((await call('engineer&who=E04')).trainingLog[0].reference,'SAMPLE-17')
 for(const role of ['client','lead','engineer&who=E01','hr&analysis=1','sales&desk=hr']){
   assert.equal(JSON.stringify(await call(role)).includes('SAMPLE-17'),false)
 }
 await call('engineer&who=E01','removeTraining','E04',{key:saved.id},403)
 await call('engineer&who=E01','removeTraining','E01',{key:saved.id},404)
 w=await call('hr','removeTraining','E04',{key:saved.id})
 assert.ok(!w.trainingLog.some(l=>l.id===saved.id))
})
test('研修の未入力、修了日、リンク、重複、競合と会員の分離',async t=>{
 const call=trial(t)
 for(const change of [{name:' '},{end:''},{end:day(today,1)},{end:day(today,-5)},{status:'受講中'},{url:'javascript:void(0)'},{url:'https://test@test.invalid'},{skills:'a'.repeat(241)}])
   await call('hr','training','E04',{...lesson,...change},400)
 await call('client','training','E04',lesson,403)
 await call('hr','training','E04',lesson)
 await call('hr','training','E04',lesson,400)
 await call('hr','training','E04',lesson,409,'a',{revision:null})
 assert.equal(JSON.stringify(await call('sales',null,'',{},200,'b')).includes('SAMPLE-17'),false)
})
test('待機日数の両端、ゼロと未確認、配属中・配属決定・配属終了後、候補と内部費用の分離',async t=>{
 const call=trial(t)
 await call('engineer&who=E04','standby','E04',waiting,403)
 await call('hr','standby','E01',waiting,400)
 for(const change of [{candidate:'J02'},{candidate:'J03'},{candidate:'gone'},{since:day(today,1)},{extra:-3},{daily:4.5}])
   await call('sales','standby','E04',{...waiting,...change},400)
 const w=await call('sales','standby','E04',waiting)
 const p=w.people.find(x=>x.id==='E04')
 const row=standbyInfo(w,p)
 assert.equal(row.days,8)
 assert.equal(row.cost,103000)
 assert.equal(standbyInfo(w,w.people[0]),null)
 assert.equal(opportunities(w,p)[0].j.id,'J01')
 assert.equal(opportunities({...w,offers:[{person:p.id,job:'J01',status:'辞退'}]},p).some(r=>r.j.id==='J01'),false)
 for(const r of ['client','lead','engineer&who=E04','hr&analysis=1','sales&desk=hr']){
   assert.equal(JSON.stringify(await call(r)).includes('社内専用メモ'),false)
 }
 const next={person:'E04',start:day(today,1),end}
 const future={...w,placements:[next]}
 assert.equal(standbyInfo(future,p).state,'配属決定')
 assert.equal(standbyInfo({...future,today:end},p),null)
 const fresh=standbyInfo({...future,today:day(end,1)},p)
 assert.equal(fresh.days,1)
 assert.equal(fresh.cost,null)
 assert.equal(fresh.entry.note,undefined)
 const zero=await call('hr','standby','E04',{...waiting,daily:0,extra:0,since:today})
 assert.equal(standbyInfo(zero,p).cost,0)
 assert.equal(standbyInfo(await call('hr','standby','E04',{...waiting,daily:null}),p).cost,null)
})

const repA=desk('sales','s:0'),userD=desk('engineer','e:E04'),otherUser=desk('engineer','e:E01')
const interview={meet:'改札前',minutes:30,station:'三河豊田駅',stop:'駅前バス停',contact:'営業A',venue:'会議室',agenda:'仕事内容と質疑',count:2,roles:'人事課長と開発リーダー',questions:'担当工程は？',exam:'あり',examDetail:'基礎知識30分',due:day(today,12),method:'お知らせ'}
const slot1=day(today,4)+'T13:00',slot2=day(today,5)+'T14:30'
const slotData={kind:'日時提案',slot1,slot2,slot3:day(today,6)+'T14:30',slot4:day(today,7)+'T16:00'}
const inviteD={person:'E04',verifiedPath:'yes',path:'紹介予定派遣',note:'紹介メモ'}
async function offerCase(call,data=inviteD){
  await call(repA)
  const o=(await call(repA,'invite','J01',data)).planning.intros[0]
  await call(userD,'respond',o.id,{status:'希望'})
  return o.id
}
test('個人カレンダーは担当別に追加・編集・削除し、別担当の予定を操作できない',async t=>{
  const call=trial(t),event={date:today,time:'11:45',title:'個人の予定',note:'確認'}
  await call(userD)
  await call(userD,'calendarSave','',{...event,time:'24:99'},400)
  const x=(await call(userD,'calendarSave','',event)).planning.calendar[0]
  assert.equal(x.note,event.note)
  for(const k of [repA,desk('client'),otherUser,desk('boss')]){
    assert.equal((await call(k)).planning.calendar.length,0)
    await call(k,'calendarDelete',x.id,{},403)
  }
  assert.equal((await call(userD,'calendarSave',x.id,{...event,time:''})).planning.calendar[0].time,'')
  assert.equal((await call(userD,'calendarDelete',x.id)).planning.calendar.length,0)
})
test('紹介の宛先、お知らせ、面接情報、対案と承諾、延期・中止後の状態を確認',async t=>{
  const call=trial(t)
  await call(repA)
  await call(repA,'invite','J01',{...inviteD,verifiedPath:''},400)
  const id=await offerCase(call)
  const o=(await call(userD))
  assert.ok(o.messages.some(m=>m.offerId===id))
  assert.equal(o.planning.intros[0].note,'紹介メモ')
  assert.ok((await call(repA)).messages.some(m=>m.offerId===id))
  for(const k of [otherUser,desk('sales','s:1'),desk('client')]){
    assert.ok(!(await call(k)).planning.intros?.length)
    await call(k,'planRequest',id,slotData,403)
  }
  await call(repA,'planDetails',id,{...interview,examDetail:''},400)
  await call(repA,'planDetails',id,interview)
  await call(userD,'planDetails',id,interview,403)
  assert.deepEqual((await call(userD)).planning.intros[0].plan.guide,{...interview,note:''})
  await call(repA,'planRequest',id,{...slotData,slot2:slot1},400)
  await call(repA,'planRequest',id,slotData)
  await call(repA,'planAnswer',id,{answer:'承諾',choice:slot1},403)
  await call(userD,'planAnswer',id,{answer:'承諾',choice:slot1.slice(0,-2)+'55'},400)
  await call(userD,'planRequest',id,{...slotData,slot1:day(today,2)+'T09:30'})
  const get=async(...args)=>(await call(...args)).planning.intros[0].plan
  assert.equal((await get(repA,'planAnswer',id,{answer:'承諾',choice:slot2})).fixed,slot2)
  await call(repA,'planResult',id,{verdict:'合格',body:'次の手続き',confirm:'yes'},403)
  assert.equal((await get(userD,'planRequest',id,{kind:'延期',note:'別日に変更希望'})).fixed,slot2)
  assert.equal((await get(repA,'planAnswer',id,{answer:'見送り'})).fixed,slot2)
  await call(repA,'planRequest',id,{kind:'延期',note:'調整'})
  assert.equal((await get(userD,'planAnswer',id,{answer:'承諾'})).fixed,'')
  await call(userD,'planRequest',id,slotData)
  await call(userD,'planAnswer',id,{answer:'取り下げ'})
  await call(repA,'planRequest',id,{kind:'中止',note:'案件終了'})
  const plan=await get(userD,'planAnswer',id,{answer:'承諾'})
  assert.equal(plan.state,'中止');assert.equal(plan.guide.due,'')
  assert.ok(plan.history.length>=10)
  await call(repA,'planRequest',id,slotData,403)
})
test('通常派遣では本人希望の見学のみ。筆記・選考は登録不可',async t=>{
  const call=trial(t),id=await offerCase(call,{person:'E04'})
  await call(repA,'planRequest',id,slotData,403)
  await call(repA,'visitRequest',id,{},403)
  await call(userD,'visitRequest',id)
  const g=(await call(repA,'planDetails',id,interview)).planning.intros[0].plan.guide
  assert.equal(g.venue,interview.venue)
  assert.ok(!g.exam&&!g.roles&&!g.due)
  await call(userD,'planRequest',id,slotData)
  await call(repA,'planAnswer',id,{answer:'承諾',choice:slot2})
  await call(repA,'planResult',id,{verdict:'合格',confirm:'yes',body:'選考'},403)
})
test('面接実施後の明示的な結果通知は一度だけ。ほかの担当・本人は通知不可',async t=>{
  const call=trial(t),id=await offerCase(call)
  await call(repA,'planDetails',id,interview)
  await call(repA,'planRequest',id,slotData)
  await call(userD,'planAnswer',id,{answer:'承諾',choice:slot1})
  const result={verdict:'合格',body:'ご連絡',confirm:'yes'}
  t.mock.method(Date,'now',()=>Date.parse(slot1+':00+09:00')+3600000)
  await call(userD,'planResult',id,result,403)
  await call(repA,'planResult',id,{...result,confirm:''},400)
  await call(repA,'planResult',id,result)
  assert.equal((await call(userD)).planning.intros[0].plan.result.verdict,'合格')
  await call(repA,'planResult',id,result,403)
  assert.ok(!JSON.stringify(await call(desk('client'))).includes('ご連絡'))
})
test('配属確認の申請、差戻し・承認、本人訂正、営業表示の最小化、期限・配属時の再確認',async t=>{
  const call=trial(t),hr=desk('hr'),boss=desk('boss'),person='E04'
  const d={observed:today,until:day(today,3),fact:'非公開の確認根拠',impact:'再研修が必要',support:'社内研修',opinion:'面談済み',release:'実習完了',condition:'初日は同行',status:'外勤一時保留'}
  await call(hr)
  await call(repA,'reviewRequest',person,d,403)
  await call(hr,'reviewRequest',person,d)
  const judge={state:'承認',reason:'記録確認済み'}
  await call(hr,'reviewJudge',person,judge,403)
  await call('sales','invite','J01',{person},400)
  await call(boss,'reviewJudge',person,{...judge,state:'差し戻し'})
  await call(hr,'reviewRequest',person,d)
  await call(boss,'reviewJudge',person,judge)
  for(const role of ['sales',repA,userD,otherUser,desk('client'),'client']){
    assert.ok(!JSON.stringify(await call(role)).includes(d.fact))
  }
  await call(userD,'reviewOpinion',person,{note:'再確認希望'})
  await call(repA,'invite','J01',{person,ack:'yes'},400)
  await call(hr,'reviewRequest',person,{...d,status:'条件付き外勤'})
  await call(boss,'reviewJudge',person,judge)
  await call(repA,'invite','J01',{person},400)
  const id=await offerCase(call,{person,ack:'yes'})
  const a=await call('hr','assign',id,{},400)
  assert.match(a.message,/本人と勤務条件/)
  t.mock.method(Date,'now',()=>Date.parse(day(today,4)+'T10:00:00+09:00'))
  assert.equal((await call('sales')).clearances[person].blocked,true)
  assert.match((await call('hr','assign',id,{ack:'yes'},400)).message,/責任者/)
})

import {reminder,briefLabel,findBriefing} from '../public/briefing.js'
const firstBrief={
  briefContext:'中途入社・派遣経験あり',brief_process:'説明・確認済み',
  brief_location:'本人が再説明を希望',brief_clothes:'本人が説明不要と回答',brief_experience:'未確認'
}
test('初回説明は派遣元だけで引き継ぐ。記録を本人や派遣先、分析、別会員へ渡さない',async t=>{
  const call=trial(t),hr=desk('hr')
  await call(hr)
  const w=await call(hr,'briefing','E04',{...firstBrief,by:'偽の記録者',other:'保存しない項目'})
  const item=findBriefing(w,'E04')
  assert.equal(item.record.first.by,'派遣元・人事')
  assert.equal(briefLabel(item),'再説明の希望あり')
  const guide=reminder(item)
  assert.ok(guide.includes('説明・確認済み</b>　面接・職場見学の進め方</p>'))
  assert.ok(guide.includes('本人が説明不要と回答</b>　服装・身だしなみ</p>'))
  assert.ok(guide.includes('本人が再説明を希望</b>　仕事内容・勤務地の希望</p>'))
  assert.ok(!JSON.stringify(item).includes('保存しない項目'))
  assert.ok(!JSON.stringify(item).includes('偽の記録者'))
  assert.equal(findBriefing(w,'E01').record,null)
  for(const role of [repA,desk('sales','s:1'),desk('agency'),desk('boss'),'sales','hr']){
    assert.deepEqual(findBriefing(await call(role),'E04'),item)
  }
  for(const role of [userD,otherUser,desk('freelance'),desk('client'),'lead','client','engineer&who=E04','sales&analysis=1']){
    const other=await call(role)
    assert.equal(other.briefings,undefined)
    assert.ok(!JSON.stringify(other).includes(firstBrief.briefContext))
  }
  // The analysis response has no workspace revision. Reload the desk before writes.
  await call(userD)
  for(const role of [userD,desk('freelance'),desk('client'),'engineer&who=E04']){
    await call(role,'briefing','E04',firstBrief,403)
  }
  await call(hr,'briefing','unknown',firstBrief,404)
  await call(hr,'briefing','E04',{...firstBrief,brief_process:'不適切な入力'},400)
  assert.equal(findBriefing(await call(hr,null,'',{},200,'b'),'E04').record,null)
})
test('引き継ぎは更新項目だけ記録者を変え、求人照合・配属確認・本人への案内に干渉しない',async t=>{
  const call=trial(t)
  const base=await call(repA)
  const saved=await call(repA,'briefing','E04',firstBrief)
  assert.deepEqual(saved.planning.orders,base.planning.orders)
  assert.deepEqual(saved.planning.members,base.planning.members)
  assert.deepEqual(saved.messages,base.messages)
  const next=await call(desk('boss'),'briefing','E04',{...firstBrief,brief_location:'説明・確認済み'})
  const {record}=findBriefing(next,'E04')
  assert.equal(record.first.by,'営業A')
  assert.equal(record.items.process.by,'営業A')
  assert.equal(record.items.location.by,'派遣元責任者')
  assert.equal(record.items.experience,undefined)
  assert.equal(briefLabel(findBriefing(next,'E04')),'初回確認 3 / 4')
  const s=await call('sales','invite','J01',{person:'E04',note:'業務内容を確認してください。'})
  assert.equal(s.clearances.E04,null)
  const personal=await call(userD)
  assert.equal(personal.planning.intros[0].note,'業務内容を確認してください。')
  assert.ok(!JSON.stringify(personal).includes(firstBrief.brief_clothes))
  assert.ok(!JSON.stringify(personal).includes('トヨタ関連企業'))
  assert.equal(reminder(findBriefing(personal,'E04')),'')
  const text=reminder({...findBriefing(s,'E04'),name:'<x>'})
  assert.ok(text.includes('トヨタ関連企業')&&text.includes('入社承諾後の辞退')&&text.includes('容姿')&&text.includes('希望外'))
  assert.ok(text.includes('&lt;x&gt;')&&!text.includes('<x>'))
})
test('人材登録時に任意で記録し、説明状況を訂正・解除できる',async t=>{
  const call=trial(t)
  const d={name:'新規テスト',self:Array(10).fill(null),skills:[]}
  const w=await call('hr','person','',{...d,...firstBrief})
  const id=w.people[0].id
  assert.equal(findBriefing(w,id).record.context,firstBrief.briefContext)
  const after=await call('hr','person',id,d)
  assert.deepEqual(findBriefing(after,id).record,findBriefing(w,id).record)
  const cleared=await call('sales','briefing',id,Object.fromEntries(Object.keys(firstBrief).map(k=>[k,'未確認'])))
  assert.equal(findBriefing(cleared,id).record,null)
  assert.ok(!JSON.stringify((await call('engineer&who='+id)).people).includes('briefContext'))
})

import {sectors,services,labels,salesText,prefectures} from '../public/business-model.js'
import {sectorGuide} from '../public/business.js'
const profile32={name:'三河情報サービス（架空）',sectors:['sier','infra','saas'],services:['ses','dispatch']}
const region32={pref:'愛知県',branch:'豊田支店',district:'西三河地区'}
test('IT企業の分類と形態を分け、派遣元・派遣先・他アカウントの情報を分離する',async t=>{
  const call=trial(t)
  assert.equal(new Set(prefectures).size,47)
  const guide=sectorGuide()
  for(const x of [...sectors,...services])assert.ok(guide.includes(x.name))
  assert.deepEqual(labels(sectors,profile32.sectors),['SIer系','インフラ系','パッケージ・SaaS系'])
  await call(repA,'companyInfo','',profile32)
  for(const k of [desk('hr'),desk('boss'),desk('agency'),userD,desk('freelance')]){
    assert.deepEqual((await call(k)).organization,profile32)
  }
  const client={name:'受入企業',sectors:['embedded','web'],services:[]}
  assert.deepEqual((await call(desk('client'),'companyInfo','',client)).organization,client)
  assert.deepEqual((await call(repA)).organization,profile32)
  assert.equal((await call(repA,null,'',{},200,'b')).organization.name,'')
  await call(userD,'companyInfo','',profile32,403)
  await call(repA,'companyInfo','',{...profile32,sectors:['ses']},400)
  await call(repA,'companyInfo','',{...profile32,services:['web']},400)
  await call(repA,'companyInfo','',{...profile32,name:' '},400)
})
test('担当営業の所属を宛先・会話・求人詳細で共用し、別の営業や別の所有者に混ぜない',async t=>{
  const call=trial(t)
  await call(repA,'companyInfo','',profile32)
  const data=await call(repA,'salesOffice','',region32)
  assert.deepEqual(data.me.office,{company:profile32.name,...region32})
  await call(repA,'send','',{to:'e:E04',title:'日程',body:'ご確認ください'})
  await call(repA,'invite','J01',inviteD)
  const member=await call(userD)
  const contact=member.contacts.find(x=>x.key==='s:0')
  assert.deepEqual(member.planning.intros[0].details.office,contact.office)
  assert.equal(salesText(contact.name,contact.office),'営業A ／ 三河情報サービス（架空） ／ 愛知県 ／ 豊田支店 ／ 担当地区　西三河地区')
  assert.equal(member.contacts.find(x=>x.key==='s:1').office.pref,'')
  assert.equal((await call('engineer&who=E04')).jobs.find(x=>x.id==='J01').office.branch,region32.branch)
  assert.equal((await call(repA,null,'',{},200,'b')).me.office.branch,'')
  for(const k of [userD,desk('client'),desk('agency'),desk('boss')])await call(k,'salesOffice','',region32,403)
  await call(repA,'salesOffice','',{...region32,pref:'愛知'},400)
  await call(repA,'salesOffice','',{...region32,branch:'長'.repeat(61)},400)
  await call(repA,'salesOffice','',{...region32,key:'s:1'},400)
  await call(repA,'salesOffice','',{...region32,branch:'刈谷支店'})
  assert.equal((await call(userD)).planning.intros[0].details.office.branch,'刈谷支店')
  await call(repA,'salesOffice','',{})
  assert.equal((await call(userD)).contacts.find(x=>x.key==='s:0').office.branch,'')
})
test('担当者名簿と担当営業で同じIDの支店だけを更新し、同姓同名の2人を区別する',async t=>{
  const call=trial(t)
  const sales={name:'サンプル営業',role:'sales',company:'架空の会社',...region32}
  await call('sales','contact','',sales)
  await call('sales','contact','',{...sales,branch:'岡崎支店'})
  const agents=(await call(userD)).contacts.filter(c=>c.name===sales.name)
  assert.equal(agents.length,2)
  assert.deepEqual(agents.map(x=>x.office.branch),['豊田支店','岡崎支店'])
  await call(desk('sales',agents[0].key),'salesOffice','',{...region32,branch:'名古屋支店'})
  const roster=(await call('hr')).contacts
  assert.deepEqual(roster.map(x=>x.branch),['名古屋支店','岡崎支店'])
  await call('hr','contact',roster[1].id,{...sales,branch:'三河支店'})
  assert.equal((await call(desk('sales',agents[1].key))).me.office.branch,'三河支店')
  await call('hr','contact',roster[1].id,{...sales,name:'別名の営業',branch:'三河支店'})
  const updated=(await call(userD)).contacts.filter(x=>x.name==='別名の営業')
  assert.deepEqual(updated.map(x=>x.key),[agents[1].key])
})
test('表示名だけの案件で営業が同名の場合は別支店を自動で表示しない',async t=>{
  const call=trial(t)
  await call(repA,'salesOffice','',region32)
  await call('sales','contact','',{name:'営業A',role:'sales',company:'別の会社',...region32,branch:'岡崎支店'})
  const member=await call(desk('engineer','e:E01'))
  assert.deepEqual(member.contacts.filter(x=>x.name==='営業A').map(x=>x.office.branch),['豊田支店','岡崎支店'])
  const work=await call('engineer&who=E01')
  assert.equal(work.jobs.find(x=>x.id==='J01').office,undefined)
})

import {licenseState,currentLicenses} from '../public/work-model.js'
import {deskData,deskActor,preparePortal,changePortal} from '../lib/portal.mjs'

test('旧資格を保持し、期限当日・満了後・更新後をスキル照合にも反映する',async t=>{
 const call=trial(t),key=desk('engineer','e:E01')
 const first=(await call(key)).licenses[0]
 assert.equal(first.name,'基本情報技術者')
 assert.equal(first.term,'未確認')
 const item={name:'普通自動車第一種免許',earned:'1998-01-01',renewed:day(today,-1),term:'期限あり',until:today}
 const saved=await call(key,'license','',item)
 assert.equal(saved.licenses.length,2)
 assert.equal(licenseState(item,today),'本日まで')
 assert.equal(licenseState(item,day(today,1)),'期限切れ')
 assert.equal(licenseState(item,day(today,-30)),'あと30日')
 const sheet=(await call('engineer&who=E01')).people[0]
 assert.deepEqual(sheet.licenses,saved.licenses)
 assert.ok(currentLicenses(sheet,today).includes(item.name))
 assert.ok(!currentLicenses(sheet,day(today,1)).includes(item.name))
 assert.deepEqual(compare(sheet,{...job,certs:item.name},20,day(today,1)).cert,[item.name])
 await call(key,'license',item.name,{...item,until:day(today,-1)})
 assert.ok(!(await call('sales&analysis=1')).people[0].certs.includes(item.name))
 await call(key)
 const renewed=await call(key,'license',item.name,{...item,renewed:today,until:day(today,365)})
 assert.equal(licenseState(renewed.licenses[1],today),'有効')
 assert.ok((await call('sales&analysis=1')).people[0].certs.includes(item.name))
 await call(key)
 const edited=await call('engineer&who=E01','person','E01',{...sheet,licenses:renewed.licenses})
 assert.deepEqual(edited.people[0].licenses,renewed.licenses)
 assert.deepEqual((await call(key,'removeLicense',item.name)).licenses,[first])
})
test('資格は個人ごとに分離し、重複や矛盾した日付を拒否する',async t=>{
 const call=trial(t),free=desk('freelance')
 const item={name:'資格A',term:'期限あり',earned:day(today,-10),until:day(today,28)}
 for(const patch of [{until:''},{until:'2001-02-29'},{until:day(today,-11)},{renewed:day(today,3)},{term:'無期限'}]){
   await call(free,'license','',{...item,...patch},400)
 }
 const info=await call(free,'license','',item)
 await call(free,'license','',item,400)
 await call(desk('client'),'license','',item,403)
 await call(desk('sales'),'license','',item,403)
 assert.equal((await call(free,'free','',info.free)).licenses[0].name,item.name)
 assert.equal((await call(desk('engineer','e:E04'))).licenses.length,0)
 assert.deepEqual((await call(free,undefined,'',{},200,'b')).licenses,[])
})
test('派遣元の社員名簿は他社、本人、派遣先、別アカウントと分離し、在籍終了を復元できる',async t=>{
 const call=trial(t),hr=desk('hr'),boss=desk('boss')
 const id='e:E01'
 const record={fullName:'試験用氏名',department:'技術一課',phone:'000-0000-0000',address:'テスト勤務先',privateAddress:'テスト自宅',privatePhone:'000-5555-0000',membership:'在籍'}
 await call(hr,'companyInfo','',{name:'テスト自社',sectors:[],services:[]})
 await call('sales','contact','',{name:'営業C',role:'sales',dept:'営業一課',company:'テスト自社'})
 await call('sales','contact','',{name:'外部営業',role:'sales',company:'外部会社'})
 const outside=(await call('hr')).people[3]
 await call('hr','person',outside.id,{...outside,agency:'外部会社'})
 const staff=(await call(hr,'staffFile',id,record)).directory.staff
 assert.equal(staff.filter(x=>x.desk==='engineer').length,3)
 assert.ok(!staff.some(x=>x.name==='外部営業'))
 assert.equal(staff.find(x=>x.name==='営業C').department,'営業一課')
 const find=x=>x.directory.staff.find(a=>a.key===id)
 assert.equal(find(await call(boss)).privateAddress,'テスト自宅')
 for(const role of [desk('sales'),desk('agency')]){
   const view=await call(role)
   assert.equal(find(view).phone,record.phone)
   assert.ok(!JSON.stringify(view).includes('テスト自宅'))
   await call(role,'staffFile',id,record,403)
 }
 for(const role of ['client','sales','hr','sales&analysis=1',desk('engineer'),desk('client'),desk('freelance')]){
   const view=await call(role)
   assert.equal(view.directory,undefined)
   assert.ok(!JSON.stringify(view).includes('テスト自宅'))
 }
 assert.ok(!JSON.stringify(await call(hr,undefined,'',{},200,'b')).includes('テスト自宅'))
 await call(hr,'staffFile',id,{...record,membership:'在籍終了'})
 assert.equal(find(await call(desk('sales'))),undefined)
 assert.equal(find(await call(hr)).inactive,true)
 assert.equal(find(await call(boss,'staffFile',id,record)).inactive,false)
})
test('出勤は本人と人事・責任者が更新し、日本時間の日替わりで未入力に戻る',async t=>{
 const call=trial(t),actor='e:E01',data={date:today,status:'在宅勤務'}
 await call(desk('engineer','e:E02'),'attendance',actor,data,403)
 await call(desk('sales'),'attendance',actor,data,403)
 await call(desk('hr'),'attendance',actor,{...data,date:day(today,-1)},409)
 await call(desk('engineer',actor),'attendance',actor,data)
 const a=await call(desk('sales'),'attendance','s:0',{date:today,status:'出勤'})
 assert.equal(a.myAttendance.status,'出勤')
 assert.equal(a.directory.staff.find(x=>x.key===actor).status,'在宅勤務')
 const w=seed(today)
 preparePortal(w,today)
 const hr=deskActor(w,'hr')
 changePortal(w,hr,{action:'attendance',id:actor,data},today)
 const status=t=>deskData(w,hr,t).directory.staff.find(x=>x.key===actor).status
 assert.equal(status(today),'在宅勤務')
 assert.equal(status(day(today,1)),'未入力')
})

test('ライセンスの一括登録は全件を検証し、重複・日付不正・他ロールでは保存しない',async t=>{
 const call=trial(t)
 const items=[{name:'Javaプログラミング能力認定試験 2級',term:'無期限'},{name:'普通自動車第一種免許',term:'期限あり',earned:day(today,-7),until:day(today,30)}]
 for(const role of [desk('freelance'),desk('engineer','e:E01')]){
   const before=await call(role)
   for(const bad of [[],[...items,items[0]],[items[0],{...items[1],until:''}],Array(81).fill(items[0])]){
     await call(role,'license','',{items:bad},400)
     assert.deepEqual((await call(role)).licenses,before.licenses)
   }
   const saved=await call(role,'license','',{items})
   assert.equal(saved.licenses.length,before.licenses.length+2)
   assert.deepEqual((await call(role)).licenses.slice(-2).map(x=>x.name),items.map(x=>x.name))
   assert.equal(saved.licenses.at(-1).until,items[1].until)
   await call(role,'license','',{items},400)
 }
 await call(desk('client'),'license','',{items},403)
 await call(desk('sales'),'license','',{items},403)
})

test('上場市場の保存・解除・権限・登録企業ごとの分離',async t=>{
  const call=trial(t),search='sales&board=markets'
  const info={...profile32,reading:'みかわ',markets:['東証プライム','名証']}
  await call(repA,'companyInfo','',info)
  const other={...profile32,name:'株式会社ABC',reading:'',markets:['福証']}
  await call(desk('client'),'companyInfo','',other)
  const list=(await call(search)).items
  assert.deepEqual(list.map(x=>x.markets),[info.markets,other.markets])
  assert.deepEqual(Object.keys(list[0]).sort(),['markets','name','reading','type'])
  assert.deepEqual((await call(search,null,'',{},200,'b')).items,[])
  await call(userD,'companyInfo','',info,403)
  await call(search,'companyInfo','',info,403)
  for(const markets of [['上場'],['東証グロース','東証プライム'],['福証','非上場'],['名証','名証'],null,'東証プライム'])
    await call(repA,'companyInfo','',{...info,markets},400)
  assert.deepEqual((await call(repA)).organization,info)
  await call(repA,'companyInfo','',{...info,markets:[]})
  assert.deepEqual((await call(search)).items.map(x=>x.markets),[[],other.markets])
})
test('7種類の会員画面で予定を登録し、担当別の保護と優先順位、変更、削除を確認',async t=>{
 const call=trial(t)
 const records=[]
 const details={title:'案件打合せ',date:'2026-12-23',meetTime:'15:15',time:'16:00',endTime:'16:45',
   meetPlace:'駅前',companion:'営業担当',destination:'テスト本社',contactName:'先方担当',note:'2階受付',supplies:['印鑑','ノート'],otherSupply:'名刺',resultPlan:'翌営業日',priority:'high'}
 for(const d of [userD,repA,desk('agency'),desk('boss'),desk('hr'),desk('freelance'),desk('client')]){
   const before=await call(d)
   assert.equal(before.planning.calendar.length,0)
   const created=(await call(d,'calendarSave','',details)).planning.calendar[0]
   for(const [key,value] of Object.entries(details))assert.deepEqual(created[key],value)
   records.push([d,created.id])
 }
 assert.equal(new Set(records.map(([d,id])=>id)).size,records.length)
 await call(otherUser,'calendarPriority',records[0][1],{priority:'low'},403)
 await call(repA,'calendarSave',records[0][1],details,403)
 for(const [d,id] of records){
   let x=(await call(d,'calendarPriority',id,{priority:'low'})).planning.calendar[0]
   assert.equal(x.priority,'low')
   assert.deepEqual(x.supplies,details.supplies)
   assert.equal(x.title,details.title)
   x=(await call(d,'calendarSave',id,{...details,date:'2027-01-13',time:'17:15',endTime:'18:00',title:'修正',supplies:[],note:''})).planning.calendar[0]
   assert.equal(x.id,id)
   assert.equal(x.date,'2027-01-13')
   assert.equal(x.title,'修正')
   assert.deepEqual(x.supplies,[])
   assert.equal((await call(d,'calendarDelete',id)).planning.calendar.length,0)
 }
})
test('予定の日時・持ち物・優先順位をサーバーで検証する',async t=>{
 const call=trial(t)
 await call(userD)
 const event={date:today,title:'テスト',time:'12:00'}
 for(const invalid of [{title:' '},{date:'2026-02-29'},{meetTime:'12:01'},{endTime:'12:00'},{endTime:'24:00'},{time:'',endTime:'13:00'},
   {priority:'urgent'},{supplies:['財布']},{supplies:'ノート'},{otherSupply:'a'.repeat(121)}]){
   await call(userD,'calendarSave','',{...event,...invalid},400)
 }
 const v=(await call(userD,'calendarSave','',event)).planning.calendar[0]
 assert.equal(v.priority,'normal')
 await call(userD,'calendarPriority',v.id,{priority:'1'},400)
 assert.equal((await call(userD)).planning.calendar[0].priority,'normal')
})

test('派遣面談の会員別保存・担当オファーとの関連付け・実施状況変更・削除',async t=>{
 const call=trial(t),id=await offerCase(call)
 const data={category:'dispatch',date:today,title:'面談記録',linkedOffer:id,meetingKind:'派遣面談',meetingState:'確定',project:'販売管理',engineerName:'テストD',salesRep:'営業A',venue:'会議室'}
 const original=(await call(userD)).planning
 const result=(await call(userD,'calendarSave','',data)).planning
 const e=result.calendar[0]
 assert.deepEqual(result.intros,original.intros)
 for(const [key,value] of Object.entries(data))assert.equal(e[key],value)
 await call(otherUser,'calendarSave','',data,403)
 await call(desk('client'),'calendarSave','',data,403)
 await call(userD,'calendarSave',e.id,{...data,category:'normal'},400)
 await call(userD,'calendarSave',e.id,{...data,meetingState:'未定義'},400)
 await call(userD,'calendarSave',e.id,{...data,meetingKind:'不正値'},400)
 assert.equal((await call(repA)).planning.calendar.length,0)
 assert.equal((await call(userD,'calendarPriority',e.id,{priority:'high'})).planning.calendar[0].linkedOffer,id)
 const edited=(await call(userD,'calendarSave',e.id,{...data,meetingState:'実施済み'})).planning.calendar[0]
 assert.equal(edited.meetingState,'実施済み')
 assert.equal((await call(userD,'calendarDelete',e.id)).planning.calendar.length,0)
})
test('7種類の会員と担当別の会員番号は重複せず、再読込と予定の変更後も変わらない',async t=>{
 const call=trial(t),seen=new Set()
 for(const d of [userD,otherUser,repA,desk('agency'),desk('boss'),desk('client'),desk('hr'),desk('freelance')]){
   const v=(await call(d)).planning.memberNumber
   assert.match(v,/^[A-Z]{3}-\d{6}$/)
   assert.ok(!seen.has(v))
   seen.add(v)
   const save=await call(d,'calendarSave','',{date:today,title:'テスト',category:'dispatch',meetingKind:'三者面談',meetingState:'調整中'})
   assert.equal(save.planning.memberNumber,v)
   assert.equal((await call(d)).planning.memberNumber,v)
 }
})
test('初回の変更が社員追加でも既存の会員番号を保つ',async t=>{
 const call=trial(t)
 const number=(await call(userD)).planning.memberNumber
 await call('hr','person','',{name:'追加会員',agency:'架空派遣会社',self:Array(10).fill(null),remarks:'',skills:[]})
 assert.equal((await call(userD)).planning.memberNumber,number)
})

import {freeFarmList} from '../lib/planning.mjs'
const visitForm={category:'dispatch',meetingKind:'職場見学',meetingState:'確定',title:'現場確認',date:today,attendance:'企業先訪問',visitCompany:'架空の製造会社',venue:'第3会議室'}
test('参加方法ごとの必須項目・媒体・会場を検証し、切替前の入力を残さない',async t=>{
 const call=trial(t)
 await call(repA)
 for(const patch of [{visitCompany:' '},{attendance:'訪問しない'},{attendance:'オンライン'},{attendance:'オンライン',platform:'不正値'},{attendance:'オンライン',platform:'その他'}]){
  await call(repA,'calendarSave','',{...visitForm,...patch},400)
 }
 const save=async (id,d)=>(await call(repA,'calendarSave',id,{...visitForm,...d})).planning.calendar[0]
 const v=await save('',{platform:'Google Meet'})
 assert.deepEqual([v.visitCompany,v.platform,v.venue],['架空の製造会社','','第3会議室'])
 const z=await save(v.id,{attendance:'オンライン',platform:'Zoom（ズーム）'})
 assert.deepEqual([z.visitCompany,z.platform],['','Zoom（ズーム）'])
 assert.equal((await save(v.id,{attendance:'オンライン',platform:'その他',platformOther:'架空ビデオ'})).platformOther,'架空ビデオ')
 assert.equal((await save(v.id,{attendance:'自社で実施'})).platformOther,'')
})
test('フリーファームは終了日の翌日以降、本人希望が確認済み、次の配属がない人だけ',()=>{
 const p={id:'one',name:'候補A',agency:'架空派遣元',role:'QA'}
 const placement={person:p.id,start:day(today,-60),end:day(today,-3)}
 const record={redeploy:'希望する',since:day(today,-2)}
 const list=(placements,entry)=>freeFarmList({people:[p],placements,standby:{one:entry},portal:{}},{desk:'sales'},today)
 assert.equal(list([placement],record)[0].previousEnd,placement.end)
 assert.equal(list([placement],{...record,redeploy:'未確認'}).length,0)
 assert.equal(list([placement],{...record,redeploy:'希望しない'}).length,0)
 assert.equal(list([],record).length,0)
 assert.equal(list([placement],{...record,since:day(today,-10)}).length,0)
 for(const end of [today,day(today,2)])assert.equal(list([{...placement,end,closed:true}],record).length,0)
 assert.equal(list([placement,{person:p.id,start:day(today,3),end:day(today,8)}],record).length,0)
})
test('待機情報と候補者リストの連動、権限、本人名の取得、希望撤回後の履歴保持',async t=>{
 const call=trial(t)
 const candidates=async role=>(await call(role)).planning.freeFarm
 const sample=await candidates(repA)
 assert.deepEqual(sample.map(p=>p.id),['E04'])
 assert.equal(sample[0].sample,true)
 assert.ok(sample[0].number.startsWith('ENG-'))
 assert.deepEqual(await candidates(desk('hr')),sample)
 assert.deepEqual(await candidates(userD),sample)
 assert.deepEqual(await candidates(otherUser),[])
 for(const role of ['client','agency','freelance'])assert.equal(await candidates(desk(role)),undefined)
 for(const role of [desk('client'),otherUser])await call(role,'calendarSave','',{...visitForm,freeFarmId:'E04'},403)
 const confirm={...waiting,redeploy:'希望する',previousEnd:day(today,-8)}
 await call('sales','standby','E04',{...confirm,previousEnd:''},400)
 await call('sales','standby','E04',{...confirm,previousEnd:today},400)
 await call('sales','standby','E04',{...confirm,redeploy:'不明'},400)
 await call('hr','standby','E04',confirm)
 const candidate=(await candidates(repA))[0]
 assert.equal(candidate.previousEnd,confirm.previousEnd)
 assert.equal(candidate.note,undefined)
 assert.equal(candidate.daily,undefined)
 const details={...visitForm,freeFarmId:'E04',engineerName:'別人'}
 const {id,engineerName}=(await call(repA,'calendarSave','',details)).planning.calendar[0]
 assert.equal(engineerName,candidate.name)
 await call('hr','standby','E04',{...confirm,redeploy:'希望しない'})
 assert.deepEqual(await candidates(repA),[])
 await call(repA,'calendarSave','',details,403)
 const old=(await call(repA,'calendarSave',id,{...details,title:'再確認'})).planning.calendar[0]
 assert.equal(old.engineerName,candidate.name)
})

test('通常予定・面談で鉄道会社と路線が保存、変更、消去でき他会員の候補に漏れない',async t=>{
 const call=trial(t)
 await call(repA)
 for(const d of [{title:'通常',date:today},visitForm]){
   const save=async (id,company,line,station='')=>(await call(repA,'calendarSave',id,{...d,railCompany:company,railLine:line,railStation:station})).planning.calendar.find(x=>x.title===d.title)
   const first=await save('',' 名古屋鉄道 ','三河線',' 豊田市駅 ')
   assert.equal(first.railStation,'豊田市駅')
   assert.equal(first.railCompany,'名古屋鉄道')
   assert.equal(first.railLine,'三河線')
   assert.ok(!(await call(otherUser)).planning.calendar.some(e=>e.id===first.id))
   const updated=await save(first.id,'架空鉄道','未登録線','仮駅')
   assert.equal(updated.railStation,'仮駅')
   assert.equal(updated.railLine,'未登録線')
   const empty=await save(first.id,'','')
   assert.equal(empty.railCompany+empty.railLine+empty.railStation,'')
   await call(repA,'calendarSave',first.id,{...d,railStation:'あ'.repeat(101)},400)
   await call(repA,'calendarSave',first.id,{...d,railCompany:'長'.repeat(101)},400)
   await call(repA,'calendarSave',first.id,{...d,railLine:[]},400)
 }
})

import {skillMaster} from '../public/career-skills-master.js'
import {skillDraft,orderedEnvironment} from '../public/career-skills.js'
import {fields as profileFields,careerExample,careerDetails,splitCareer,engineerMenu,ageOn,totals,completeness,employed} from '../public/engineer-model.js'
import {historyMonthValue,graduationParts,graduationMaxYear} from '../public/career-month.js'
import {engineerPage,bindEngineer} from '../public/engineer.js'
const ownDesk='sales&desk=engineer&actor=e:E01'
test('派遣元所属社員の個人情報は会員・担当画面単位で分離し、公開希望を選んでも別の画面には返さない',async t=>{
 const call=trial(t)
 const profile={family:'検証',given:'太郎',display:'<確認用>',birth:'1989-04-12',status:'待機中',scout:'受け付ける',sharing:'承認済みの企業のみ'}
 const result=await call(ownDesk,'engineerSection','basic',profile)
 assert.equal(result.engineer.basic.display,profile.display)
 assert.equal(result.engineer.wishes.scout,profile.scout)
 assert.equal(ageOn(profile.birth,'2026-04-11'),36)
 assert.equal(ageOn(profile.birth,'2026-04-12'),37)
 await call(ownDesk,'engineerSection','basic',{...profile,birth:'2000-02-30'},400)
 await call(ownDesk,'engineerSection','basic',{...profile,birth:day(today,1)},400)
 const addr={city:'豊田市',zip:'471-0025',same:true,street:'個別に登録する試験住所',mobile:'090-0000-0000',email:'private@example.test'}
 await call(ownDesk,'engineerSection','address',addr)
 const mine=await call(ownDesk)
 assert.equal(mine.engineer.address.homeStreet,addr.street)
 assert.equal(mine.engineer.address.homeCity,addr.city)
 for(const area of ['sales','hr','client','sales&desk=client','sales&desk=sales','sales&desk=freelance','sales&desk=engineer&actor=e:E02']){
   const other=await call(area)
   assert.doesNotMatch(JSON.stringify(other),/個別に登録する試験住所|private@example.test|<確認用>/)
 }
 assert.doesNotMatch(JSON.stringify(await call(ownDesk,null,'',{},200,'b')),/private@example.test/)
 await call('sales&desk=freelance','engineerSection','basic',profile,403)
 await call('sales&desk=sales','engineerSection','wishes',{},403)
 await call(ownDesk,'engineerSection','wishes',{salary:'350000',limit:'60',scout:'受け付けない'})
 const updated=await call(ownDesk)
 assert.equal(updated.engineer.basic.scout,'受け付けない')
 assert.equal(updated.engineer.wishes.salary,350000)
 for(const [tab] of [['home'],...engineerMenu]){
   const html=engineerPage(tab,updated,{needs:()=>true,events:()=>[],statusOf:()=>''})
   assert.ok(html.length>200,tab)
   assert.doesNotMatch(html,/<確認用>|undefined|NaN/)
   if(tab==='home')assert.match(html,/プロフィール登録状況[\s\S]*エンジニアの基本情報/)
 }
})
test('最寄り交通機関30件まで、区間は往復を二重にせず合算して保存・削除できる',async t=>{
 const call=trial(t)
 const stops=Array.from({length:30},(_,i)=>({base:'実家住所',type:'最寄り駅',name:i+'駅',minutes:15}))
 const routes=[{from:'自宅',to:'バス停',trip:'片道',km:0.8,fee:0,minutes:12},{from:'バス停',to:'駅',km:12,fee:400,minutes:35},{from:'駅',to:'派遣元事業所',trip:'往復',km:15,fee:450,minutes:25}]
 const {engineer:p}=await call(ownDesk,'engineerCommute','',{stops,routes})
 assert.deepEqual(totals(p.routes),{km:27.8,fee:850,minutes:72,count:3})
 assert.equal(p.stops.length,30)
 await call(ownDesk,'engineerCommute','',{stops:[...stops,stops[0]],routes},400)
 await call(ownDesk,'engineerCommute','',{stops:[],routes:[{from:'A',to:'B',km:-1}]},400)
 const {engineer:x}=await call(ownDesk,'engineerCommute','',{stops:[],routes:[]})
 assert.equal(x.routes.length+x.stops.length,0)
})
test('学歴・職務経歴・契約・スキル・研修の登録と更新、削除、日付検証',async t=>{
 const call=trial(t)
 const old=await call(ownDesk)
 await call(ownDesk,'engineerSection','education',{inYear:2024,outYear:2020},400)
 await call(ownDesk,'engineerSection','education',{inYear:2005,outYear:2010,judge:'手動設定',employment:'休職中'})
 await call(ownDesk,'engineerSection','contract',{start:'2026-10-01',end:'2026-01-31'},400)
 await call(ownDesk,'engineerSection','contract',{employer:'テスト雇用元',returnPlan:'未定',next:'探索中'})
 const c={company:'テスト会社',role:'開発',from:'2022-04',to:'2025-03',detail:'テスト設計'}
 let a=await call(ownDesk,'engineerCareer','',c)
 assert.equal(employed(a.engineer,today),'休職中')
 const id=a.engineer.careers[0].id
 a=await call(ownDesk,'engineerCareer',id,{...c,role:'運用'})
 assert.equal(a.engineer.careers[0].role,'運用')
 assert.ok(completeness(a.engineer,a.licenses).percent>completeness(old.engineer,old.licenses).percent)
 await call(ownDesk,'engineerCareerRemove',id)
 const s={name:'検証用技術',years:1,months:5,level:'2'}
 a=await call(ownDesk,'engineerSkill','',s)
 assert.equal(a.engineer.skills[0].months,17)
 assert.ok(a.person.skills.includes(s.name))
 await call(ownDesk,'engineerSkill','',s,400)
 a=await call(ownDesk,'engineerSkill',s.name,{...s,years:0,months:6})
 assert.equal(a.engineer.skills[0].months,6)
 await call(ownDesk,'engineerSkillRemove',s.name)
 const course={name:'検証用研修',org:'職業訓練校',start:today,end:today,status:'修了'}
 a=await call(ownDesk,'training','E02',course)
 const key=a.engineer.courses[0].id
 assert.equal(a.engineer.courses[0].person,'E01')
 await call('sales&desk=engineer&actor=e:E02','removeTraining','',{key},404)
 a=await call(ownDesk,'training','',{...course,key,name:'講座名変更'})
 assert.equal(a.engineer.courses[0].name,'講座名変更')
 const final=await call(ownDesk,'removeTraining','',{key})
 assert.equal(final.engineer.courses.length,old.engineer.courses.length)
 assert.equal(final.engineer.careers.length,0)
 assert.equal(final.engineer.skills.length,old.engineer.skills.length)
})

test('本人基本情報の現在の就業ステータスは未設定も含めた単一選択で、保存後と下書きの値を反映する',async t=>{
 const call=trial(t)
 const values=[...profileFields.basic.status[1],'']
 const checkRadios=(data,status,draft)=>{
   const html=engineerPage('basic',data,null,draft)
   assert.doesNotMatch(html,/<select name="status"/)
   assert.match(html,/<legend>現在の就業ステータス<\/legend>/)
   assert.match(html,/<select name="scout"/)
   const radios=[...html.matchAll(/<input type="radio" name="status" value="([^"]*)"( checked)?>/g)]
   assert.deepEqual(radios.map(m=>m[1]),values)
   assert.deepEqual(radios.filter(m=>m[2]).map(m=>m[1]),[status])
 }
 const original=await call(ownDesk)
 checkRadios(original,original.engineer.basic.status)
 for(const status of values){
   const basic={...original.engineer.basic,status}
   checkRadios(original,status,basic)
   await call(ownDesk,'engineerSection','basic',basic)
   const saved=await call(ownDesk)
   assert.equal(saved.engineer.basic.status,status)
   checkRadios(saved,status)
 }
 await call(ownDesk,'engineerSection','basic',{...original.engineer.basic,status:'別の状態'},400)
})

test('カレンダー｜派遣元指定休・派遣先指定休・本人の控えは別、配属先と期間で絞り込む',async t=>{
  const call=trial(t),hr=desk('hr'),boss=desk('boss'),client=desk('client')
  const start=day(today,1),end=day(today,30),data={start,end,label:'年末年始休業'}
  let l=(await call(hr,'dayOffSave','',data)).planning.leave
  const p=l.days[0]
  assert.equal(p.scope,'provider')
  assert.equal(l.days[0].editable,true)
  await call(hr,'dayOffSave','',data,400)
  await call(client,'dayOffDelete',p.id,{},403)
  await call(client,'dayOffSave','',{...data,scope:'provider'},403)
  await call(client,'dayOffSave','',{...data,company:'存在しない派遣先'},403)
  const company=(await call(client)).planning.leave.targets[0]
  l=(await call(client,'dayOffSave','',{...data,company,label:'工場休業'})).planning.leave
  assert.equal(l.days.length,1)
  const c=l.days[0]
  assert.equal(c.scope,'client')
  l=(await call(otherUser)).planning.leave
  assert.equal(l.days.length,2)
  assert.equal(l.days.find(x=>x.id===c.id).end,day(today,21))
  assert.equal(l.days.some(x=>x.editable),false)
  assert.equal((await call(desk('engineer','e:E02'))).planning.leave.days.length,1)
  await call(otherUser,'dayOffDelete',p.id,{},403)
  await call(otherUser,'dayOffSave',c.id,data,403)
  await call(hr,'dayOffSave',c.id,data,403)
  const own=(await call(userD,'dayOffSave','',{...data,scope:'client'})).planning.leave.days.find(x=>x.personal)
  assert.equal(own.personal,'e:E04')
  assert.equal((await call(otherUser)).planning.leave.days.length,2)
  await call(hr,'dayOffDelete',own.id,{},403)
  await call(userD,'dayOffDelete',own.id)
  await call(boss,'dayOffSave',p.id,{start,label:'創立記念日'})
  assert.equal((await call(otherUser)).planning.leave.days.find(x=>x.id===p.id).end,start)
  await call(boss,'dayOffDelete',p.id)
  await call(client,'dayOffDelete',c.id)
  assert.deepEqual((await call(otherUser)).planning.leave.days,[])
  await call(hr,'dayOffSave','',{start:'2026-02-29',label:'存在しない日'},400)
  await call(hr,'dayOffSave','',{start:end,end:start,label:'不正な期間'},400)
})
test('カレンダー｜勤怠申請・差し戻し・再申請・承認、代理操作不可、理由の閲覧を制限',async t=>{
  const call=trial(t),hr=desk('hr'),boss=desk('boss'),client=desk('client')
  const d={kind:'病気欠勤',start:'2026-12-31',end:'2027-01-02',unit:'終日',note:'申請者から人事宛の連絡事項',actor:'e:E04',status:'承認済み'}
  let w=await call(otherUser,'leaveSubmit','',d)
  const x=w.planning.leave.own[0]
  assert.equal(x.actor,'e:E01')
  assert.equal(x.status,'申請中')
  assert.equal(w.planning.calendar.length,0)
  const approval={decision:'承認済み',result:'確認しました'}
  for(const role of [repA,userD,client,desk('agency'),desk('freelance'),'sales','engineer&who=E04']){
    const v=await call(role)
    assert.ok(!JSON.stringify(v).includes(d.note))
    await call(role,'leaveReview',x.id,approval,role.includes('desk=')?403:400)
    await call(role,'leaveWithdraw',x.id,{},role.includes('desk=')?403:400)
  }
  await call(userD,'leaveSubmit',x.id,d,403)
  assert.equal((await call(hr)).planning.leave.inbox[0].note,d.note)
  assert.ok((await call(boss)).messages.some(m=>m.title==='新しい勤怠申請'&&!m.body.includes(d.note)))
  await call(boss,'leaveReview',x.id,{decision:'差し戻し'},400)
  await call(hr,'leaveReview',x.id,{decision:'差し戻し',result:'期間を確認してください。'})
  assert.equal((await call(otherUser)).planning.leave.own[0].result,'期間を確認してください。')
  await call(boss,'leaveReview',x.id,approval,400)
  w=await call(otherUser,'leaveSubmit',x.id,{...d,end:d.start})
  assert.equal(w.planning.leave.own[0].status,'申請中')
  assert.equal(w.planning.leave.own[0].result,undefined)
  assert.equal((await call(boss,'leaveReview',x.id,approval)).planning.leave.inbox[0].status,'承認済み')
  assert.equal((await call(otherUser)).planning.leave.own[0].result,approval.result)
  await call(otherUser,'leaveWithdraw',x.id,{},400)
  await call(otherUser,'leaveSubmit',x.id,d,400)
  await call(otherUser,'leaveSubmit','',d,400)
  await call(hr,'leaveReview',x.id,approval,400)
  assert.equal((await call(hr,null,'',{},200,'b')).planning.leave.inbox.length,0)
})
test('カレンダー｜時間休・半休・遅刻と早退、重複と時刻不正、取下げ、代理承認を検査',async t=>{
  const call=trial(t),hr=desk('hr'),boss=desk('boss')
  const d={kind:'有給休暇',unit:'午前',start:today}
  const submit=(data,code=200)=>call(userD,'leaveSubmit','',{...d,...data},code)
  for(const data of [{kind:'無断'},{unit:'3日'},{start:'2026-02-30'},{end:day(today,1)},{kind:'遅刻'},{kind:'早退',time:'24:01'},{unit:'時間指定',time:'15:30',until:'14:30'},{note:'あ'.repeat(301)}])await submit(data,400)
  const x=(await submit({})).planning.leave.own[0]
  await submit({unit:'午後',kind:'忌引き'})
  await submit({unit:'時間指定',time:'11:00',until:'12:00'},400)
  await submit({kind:'その他欠勤',unit:'終日'},400)
  await call(userD,'leaveWithdraw',x.id)
  await call(hr,'leaveReview',x.id,{decision:'承認済み'},400)
  await submit({kind:'遅刻',time:'09:30'})
  await submit({unit:'時間指定',time:'09:30',until:'10:00'})
  await submit({kind:'早退',time:'15:30',start:day(today,1)})
  const v=await submit({kind:'その他欠勤',unit:'終日',start:day(today,2)})
  assert.equal(v.planning.leave.own.length,6)
  const admin=(await call(hr,'leaveSubmit','',d)).planning.leave.own[0]
  await call(hr,'leaveReview',admin.id,{decision:'承認済み'},403)
  await call(boss,'leaveReview',admin.id,{decision:'承認済み'})
  const f=desk('freelance'),personal=(await call(f,'leaveSubmit','',d)).planning.leave.own[0]
  assert.equal(personal.status,'本人記録')
  assert.ok(!(await call(hr)).planning.leave.inbox.some(a=>a.id===personal.id))
  await call(boss,'leaveReview',personal.id,{decision:'承認済み'},403)
  assert.equal((await call(f,'leaveWithdraw',personal.id)).planning.leave.own.length,0)
})

test('出張許可｜本人から人事に申請、差し戻し・変更・責任者の承認・通知と会員の分離',async t=>{
 const call=trial(t),hr=desk('hr'),boss=desk('boss'),client=desk('client')
 const data={start:'2026-12-30',time:'13:30',end:'2027-01-02',until:'11:30',destination:'名古屋駅前 研修室',purpose:'来期の設計協議',transport:'名鉄',lodging:'宿泊施設Ａ',cost:32000,note:'照合用の連絡',actor:'e:E04',status:'承認済み'}
 const req=(role,id,d,code=200)=>call(role,'travelSubmit',id,d,code)
 const w=await req(otherUser,'',data)
 const x=w.planning.leave.own[0]
 assert.equal(x.kind,'出張')
 assert.equal(x.actor,'e:E01')
 assert.equal(x.status,'申請中')
 for(const k of ['start','time','end','until','purpose','transport','lodging','destination','cost','note'])assert.equal(x[k],data[k])
 assert.equal((await call(hr)).planning.leave.inbox[0].id,x.id)
 assert.ok((await call(boss)).messages.some(x=>x.title==='新しい出張許可申請'))
 for(const role of [client,userD,repA,desk('freelance')]){
   const page=await call(role)
   assert.ok(!JSON.stringify(page).includes(data.destination))
   await call(role,'leaveReview',x.id,{decision:'承認済み'},403)
   await req(role,x.id,data,403)
 }
 await call(otherUser,'leaveSubmit',x.id,{kind:'有給休暇',start:today,unit:'終日'},400)
 await call(otherUser,'leaveReview',x.id,{decision:'承認済み'},403)
 await call(hr,'leaveReview',x.id,{decision:'差し戻し',result:'費用を更新してください。'})
 assert.equal((await call(otherUser)).planning.leave.own[0].status,'差し戻し')
 const amended=await req(otherUser,x.id,{...data,cost:30000})
 assert.equal(amended.planning.leave.own[0].status,'申請中')
 assert.equal(amended.planning.leave.own[0].cost,30000)
 await call(boss,'leaveReview',x.id,{decision:'承認済み',result:'確認しました'})
 const after=await call(otherUser)
 assert.equal(after.planning.leave.own[0].status,'承認済み')
 assert.ok(after.messages.some(x=>x.title==='出張許可申請の結果'))
 await req(otherUser,x.id,data,400)
 await call(otherUser,'leaveWithdraw',x.id,{},400)
 assert.equal((await call(hr,null,'',{},200,'b')).planning.leave.inbox.length,0)
})
test('出張許可｜日帰り・宿泊・時間休の前後、時刻・費用検証、取下げと個人記録',async t=>{
 const call=trial(t)
 const data={start:today,destination:'本社',purpose:'レビュー'}
 const submit=(props,code=200)=>call(userD,'travelSubmit','',{...data,...props},code)
 for(const bad of [{purpose:' '},{destination:''},{time:'09:00'},{until:'17:00'},{time:'20:00',until:'10:00'},{end:day(today,-1)},{cost:-1},{cost:0.2},{cost:'500'},{cost:1000000000},{start:'2026-04-31'}])await submit(bad,400)
 const trip=(await submit({cost:0})).planning.leave.own[0]
 assert.equal(trip.end,today)
 assert.equal(trip.unit,'終日')
 await submit({},400)
 await call(userD,'leaveWithdraw',trip.id)
 const next=day(today,1)
 await submit({time:'13:00',end:next,until:'10:30'})
 const paid={kind:'有給休暇',start:today,unit:'午前'}
 await call(userD,'leaveSubmit','',paid)
 await call(userD,'leaveSubmit','',{...paid,start:next,unit:'午後'})
 await call(userD,'leaveSubmit','',{...paid,start:next,unit:'時間指定',time:'10:00',until:'11:00'},400)
 await submit({start:next,time:'10:30',until:'12:00'})
 const free=(await call(desk('freelance'),'travelSubmit','',data)).planning.leave.own[0]
 assert.equal(free.status,'本人記録')
 assert.ok(!(await call(desk('hr'))).planning.leave.inbox.some(x=>x.id===free.id))
 await call(desk('agency'),'travelSubmit','',data,403)
})

test('出張と休暇のお知らせに曜日と同じ申請への参照を残し、機微な入力内容は転記しない',async t=>{
 const call=trial(t),hr=desk('hr')
 const dates={start:'2026-12-31',end:'2027-01-02'}
 const trip={...dates,destination:'テスト施設',purpose:'面談',note:'本人だけの連絡'}
 const req=(await call(otherUser,'travelSubmit','',trip)).planning.leave.own[0]
 const find=async(role,id)=>(await call(role)).messages.find(m=>m.leaveId===id)
 const message=await find(hr,req.id)
 assert.match(message.body,/2026\/12\/31（木） 〜 2027\/01\/02（土）/)
 assert.doesNotMatch(message.body,/テスト施設|本人だけの連絡/)
 assert.equal(await find(userD,req.id),undefined)
 await call(hr,'leaveReview',req.id,{decision:'差し戻し',result:'日程を確認してください。'})
 assert.ok((await find(otherUser,req.id)).body.includes('2027/01/02（土）'))
 const absence=(await call(otherUser,'leaveSubmit','',{...dates,unit:'終日',kind:'病気欠勤',note:'病名は記載しない'})).planning.leave.own[0]
 const notice=await find(hr,absence.id)
 assert.ok(notice.body.includes('2026/12/31（木）'))
 assert.doesNotMatch(notice.body,/病気欠勤|病名/)
})

test('住所一覧だけに任意の転居年月日を設け、下の緊急連絡先者の住所は9項目で終える',async t=>{
 const w=await trial(t)(ownDesk)
 const html=engineerPage('address',w)
 const headings=Array.from(html.matchAll(/<h2>(.*?)<\/h2>/g),m=>m[1])
 assert.deepEqual(headings,['住所・連絡先','住所一覧','緊急連絡先者の住所','連絡先'])
 const [addresses,emergency,contacts]=html.split('</table>')
 const columns=section=>Array.from(section.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g),m=>m[1])
 assert.deepEqual(columns(addresses),['№','項目','実家住所','現住所・転居地住所'])
 assert.deepEqual(columns(emergency),['№','項目','入力内容'])
 assert.match(emergency,/<table [^>]*aria-label="緊急連絡先者の住所">/)
 assert.doesNotMatch(addresses,/name="emergency(?:Zip|Pref|City|Town|Aza|Street|Type|Building|Room|Moved)"/)
 assert.equal((addresses.match(/<td data-person=/g)||[]).length,20)
 assert.equal((emergency.match(/<td data-person=/g)||[]).length,9)
 const rows=section=>Array.from(section.matchAll(/<td class="eg-row-number">(\d+)<\/td><th scope="row">([^<]+)(?:<span class="eg-optional">任意<\/span>)?<\/th>(.*?)<\/tr>/gs))
 const labels=['1郵便番号','2都道府県','3市区町村','4町域・大字名','5小字・通り名等','6丁目・番地・号','7建物種類','8建物名','9お部屋番号','10転居年月日']
 for(const [section,expected] of [[addresses,labels],[emergency,labels.slice(0,9)]]){
   assert.deepEqual(rows(section).map(([,i,title])=>i+title),expected)
   assert.match(section,/<th scope="row">小字・通り名等<span class="eg-optional">任意<\/span><\/th>/)
   assert.doesNotMatch(rows(section)[4][3],/\brequired\b/)
 }
 const names=row=>Array.from(row[3].matchAll(/name="([^"]+)"/g),m=>m[1])
 assert.deepEqual(rows(addresses).map(names),[
   ['homeZip','zip'],['homePref','pref'],['homeCity','city'],['homeTown','town'],['homeAza','aza'],
   ['homeStreet','street'],['homeType','building'],['homeBuilding','buildingName'],['homeRoom','room'],['moved']
 ])
 const emergencyKeys=['Zip','Pref','City','Town','Aza','Street','Type','Building','Room']
 assert.deepEqual(rows(emergency).map(names),emergencyKeys.map(k=>['emergency'+k]))
 assert.doesNotMatch(emergency,/転居年月日|type="date"|<tr data-current/)
 assert.match(addresses,/<tr data-current><td class="eg-row-number">10<\/td><th scope="row">転居年月日<span class="eg-optional">任意<\/span>/)
 assert.match(rows(addresses)[9][3],/<small>入力不要<\/small>/)
 assert.match(rows(addresses)[9][3],/会社や個人の都合で転居した場合のみ入力してください。/)
 assert.doesNotMatch(rows(addresses)[9][3],/\brequired\b/)
 assert.doesNotMatch(html,/name="(?:homeMoved|emergencyMoved)"/)
 assert.match(rows(addresses)[9][3],/data-person="現住所・転居地住所"[^]*type="date" name="moved"/)
 assert.equal((addresses.match(/<textarea [^>]+maxlength="300"/g)||[]).length,10)
 assert.equal((emergency.match(/<textarea [^>]+maxlength="300"/g)||[]).length,5)
 assert.ok(addresses.includes('7桁の郵便番号で町域・大字名まで自動入力します。'))
 for(const [zip,pref,city] of [['homeZip','homePref','homeCity'],['zip','pref','city'],['emergencyZip','emergencyPref','emergencyCity']]){
   const button=html.indexOf('data-eg="postal" data-id="'+zip+'"')
   const code=html.indexOf('name="'+zip+'"'),region=html.indexOf('name="'+pref+'"'),town=html.indexOf('name="'+city+'"')
   const row=html.lastIndexOf('<div class="eg-postal">',code)
   const result=html.indexOf('data-zip-info',row)
   assert.ok(row>0&&row<code&&code<button&&button<result&&result<region&&region<town,zip)
   assert.match(html.slice(button,result),/自動郵便番号住所検索<\/button>/)
 }
 assert.deepEqual(Array.from(contacts.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g),m=>m[1]),['№','項目','本人','緊急連絡先者'])
 assert.deepEqual(Array.from(contacts.matchAll(/<td class="eg-row-number">(\d)<\/td><th scope="row">([^<]+)<\/th>/g),m=>m[1]+m[2]),
   ['1名前','2メールアドレス','3携帯電話番号','4その他電話番号','5FAX','6希望連絡方法','7続柄'])
 assert.doesNotMatch(html,/homePhone|homeFax|実家電話番号|実家FAX番号/)
 for(const name of ['phone','fax','emergencyPhone','emergencyFax'])assert.ok(html.includes('name="'+name+'"'))
 assert.match(html,/name="contactName" value="[^"]+"/)
 assert.match(html,/class="eg-self">本人</)
 assert.equal((html.match(/data-person="緊急連絡先者"/g)||[]).length,7)
 for(const key of Object.keys(profileFields.address))assert.equal(html.split('name="'+key+'"').length,2,key)
})
test('同居なら実家住所だけで登録率を計算し、現住所の残存値を保存しない。別居に戻すと両住所は独立',async t=>{
 const call=trial(t)
 const family={homeZip:'471-0025',homePref:'愛知県',homeCity:'豊田市',homeTown:'西町',homeAza:'字西',homeStreet:'実家番地',homeBuilding:'実家棟',homeRoom:'101',homeType:'マンション'}
 const residence={zip:'460-0001',pref:'愛知県',city:'名古屋市中区',town:'三の丸',aza:'本町通',street:'試験番地',building:'マンション',buildingName:'試験棟',room:'202',moved:'2026-12-26'}
 const self={contactName:'主 連絡者',mobile:'090-0000-2000',phone:'000-0000-2001',fax:'000-0000-2002',email:'owner@example.test',contact:'メール'}
 const other={emergencyZip:'100-0001',emergencyPref:'東京都',emergencyCity:'千代田区',emergencyTown:'千代田',emergencyAza:'緊急連絡先の字名',emergencyStreet:'連絡先専用番地',emergencyType:'マンション',emergencyBuilding:'試験建物',emergencyRoom:'301',emergencyName:'<緊急連絡用の名前>',emergencyMobile:'080-0000-3000',emergencyPhone:'000-0000-3001',emergencyFax:'000-0000-3002',emergencyEmail:'urgent@example.test',emergencyContact:'携帯電話',emergencyRelation:'母'}
 const data={...family,...self,...other}
 await call(ownDesk,'engineerSection','address',{...data,...residence,same:false})
 await call(ownDesk,'engineerSection','address',{...data,...residence,same:true,homePhone:'000-0000-1001',homeFax:'000-0000-1002',zip:'無効な隠し入力',homeZip:'４７１－００２５'})
 const w=await call(ownDesk)
 assert.deepEqual(w.engineer.address,{...data,same:true,contactName:w.me.name})
 assert.equal(completeness(w.engineer,[]).rows.find(row=>row[2]==='address')[1],100)
 const html=engineerPage('address',w)
 assert.match(html,/name="same" checked/)
 assert.match(html,/<fieldset class="eg-current" [^>]*hidden disabled>/)
 assert.match(html,/&lt;緊急連絡用の名前&gt;/)
 assert.doesNotMatch(html,/<緊急連絡用の名前>|試験番地/)
 for(const who of ['sales','hr','sales&desk=client','sales&desk=freelance','sales&desk=engineer&actor=e:E02']){
   assert.doesNotMatch(JSON.stringify(await call(who)),/urgent@example.test|緊急連絡用の名前|連絡先専用番地|実家番地|000-0000-3002/)
 }
 assert.doesNotMatch(JSON.stringify(await call(ownDesk,null,'',{},200,'b')),/urgent@example.test|緊急連絡用の名前/)
 const separate={...data,...residence,same:false}
 await call(ownDesk,'engineerSection','address',separate)
 const restored=await call(ownDesk)
 assert.deepEqual(restored.engineer.address,{...separate,contactName:restored.me.name})
 assert.doesNotMatch(engineerPage('address',restored),/<fieldset class="eg-current" [^>]*hidden/)
})
test('緊急連絡先の形式を検証し、旧画面の保存で緊急連絡先を消さない',async t=>{
 const call=trial(t)
 const data={same:true,homeZip:'471-0025',emergencyName:'試験用連絡者',emergencyContact:'SMS',emergencyRelation:'知人'}
 await call(ownDesk,'engineerSection','address',data)
 for(const bad of [{emergencyEmail:'invalid'},{emergencyMobile:'tel'},{emergencyFax:'123'},{emergencyContact:'未定義'},{homeZip:'abc'}])
   await call(ownDesk,'engineerSection','address',{...data,...bad},400)
 await call(ownDesk,'engineerSection','address',{same:true,city:'豊田市',zip:'471-0025',mobile:'０９０－００００－００００'})
 const a=(await call(ownDesk)).engineer.address
 assert.equal(a.homeCity,'豊田市')
 assert.equal(a.mobile,'090-0000-0000')
 assert.equal(a.emergencyName,data.emergencyName)
 assert.equal(a.emergencyRelation,'知人')
})

test('フリーランスと各営業の住所・緊急連絡先は担当者ごとに保存し、社員、チーム、名簿、別会員には返さない',async t=>{
 const call=trial(t)
 const freelance=desk('freelance'),repB=desk('sales','s:1')
 const actors=[freelance,repA,repB]
 const home={homeZip:'４７１－００２５',homePref:'愛知県',homeCity:'豊田市',homeTown:'西町',homeAza:'字西',homeStreet:'１丁目',homeBuilding:'試験棟',homeRoom:'202',homeType:'アパート'}
 const current={zip:'460-0008',pref:'愛知県',city:'名古屋市中区',town:'栄',aza:'久屋大通',street:'試験番地',building:'マンション',buildingName:'営業棟',room:'302',moved:'2026-12-26'}
 const personal={mobile:'090-0000-1111',phone:'000-0000-2222',fax:'000-0000-3333',contact:'メール'}
 const emergency={emergencyZip:'100-0001',emergencyPref:'東京都',emergencyCity:'千代田区',emergencyTown:'千代田',emergencyAza:'緊急連絡先の字名',emergencyStreet:'連絡先専用番地',emergencyType:'マンション',emergencyBuilding:'試験建物',emergencyRoom:'301',emergencyMobile:'080-0000-1111',emergencyPhone:'000-0000-4444',emergencyFax:'000-0000-5555',emergencyContact:'携帯電話',emergencyRelation:'兄'}
 for(const [i,role] of actors.entries()){
   const initial=await call(role)
   assert.deepEqual(initial.memberAddress,{contactName:initial.me.name})
   const value={...home,...current,...personal,...emergency,same:false,contactName:'本人専用'+i,email:'self'+i+'@example.test',emergencyName:'連絡者専用'+i,emergencyEmail:'contact'+i+'@example.test'}
   await call(role,'engineerSection','address',{...value,actor:'s:0',key:'freelance'})
   const saved=await call(role)
   assert.deepEqual(saved.memberAddress,{...value,homeZip:'471-0025',contactName:saved.me.name})
   assert.equal(saved.engineer,undefined)
   const {memberAddress,...other}=saved
   assert.doesNotMatch(JSON.stringify(other),/本人専用|連絡者専用|連絡先専用番地|試験番地/)
   for(const invalid of [{emergencyEmail:'invalid'},{zip:'--'},{homeZip:'100'},{emergencyContact:'無効'}])
     await call(role,'engineerSection','address',{...value,...invalid},400)
   await call(role,'engineerSection','basic',{display:'不可'},403)
   await call(role,'engineerSection','contract',{},403)
   await call(role,'engineerCommute','',{stops:[],routes:[]},403)
 }
 for(const [i,role] of actors.entries()){
   const saved=await call(role)
   assert.equal(saved.memberAddress.emergencyName,'連絡者専用'+i)
   assert.doesNotMatch(JSON.stringify(await call(role,null,'',{},200,'b')),/本人専用|連絡者専用|連絡先専用番地|試験番地/)
   await call(role,'engineerSection','address',{...saved.memberAddress,same:true})
   const linked=(await call(role)).memberAddress
   assert.equal(linked.same,true)
   assert.equal(linked.homeTown,'西町')
   assert.equal(linked.emergencyStreet,'連絡先専用番地')
   assert.equal(linked.emergencyName,'連絡者専用'+i)
   for(const k of Object.keys(current))assert.ok(!(k in linked))
 }
 for(const role of [ownDesk,desk('agency'),desk('boss'),desk('hr'),desk('client'),'sales','hr','client']){
   const other=await call(role)
   assert.equal(other.memberAddress,undefined)
   assert.doesNotMatch(JSON.stringify(other),/本人専用|連絡者専用|contact[012]@example.test|試験番地/)
 }
 for(const team of ['agency','boss','hr','client'])await call(desk(team),'engineerSection','address',home,403)
})

test('3住所の長い町域・建物名と部屋番号を別々に保持し、旧形式の入力も失わない',async t=>{
 const call=trial(t)
 const town='京都通り上る東入る'.repeat(20)
 const values={same:false,town,homeTown:town,emergencyTown:town,buildingName:'本館'+town,room:'101号室',homeBuilding:'実家'+town,homeRoom:'２階東',emergencyBuilding:'別館'+town,emergencyRoom:'B-301'}
 for(const role of [ownDesk,desk('freelance'),repA]){
   const read=async()=>{const w=await call(role);return w.memberAddress??w.engineer.address}
   await call(role,'engineerSection','address',{room:'京の館 七条通り 第203棟'})
   const old=await read()
   assert.equal(old.buildingName,'京の館 七条通り 第203棟')
   assert.equal(old.room,'')
   await call(role,'engineerSection','address',values)
   const saved=await read()
   for(const [k,v] of Object.entries(values))assert.equal(saved[k],v)
   await call(role,'engineerSection','address',{...values,homeBuilding:'字'.repeat(301)},400)
   await call(role,'engineerSection','address',{...saved,room:''})
   const cleared=await read()
   assert.equal(cleared.buildingName,values.buildingName)
   assert.equal(cleared.room,'')
   assert.equal(cleared.emergencyRoom,'B-301')
 }
})

test('以前の現住所は、部屋番号だけの場合と明示された号室を分け、曖昧な末尾の数字を切り取らない',async()=>{
 const {memberAddressView}=await import('../lib/engineer.mjs')
 const legacy=room=>memberAddressView({memberAddresses:{representative:{room}}},{desk:'sales',key:'representative'})
 assert.deepEqual(legacy('２０２'),{buildingName:'',room:'２０２'})
 assert.deepEqual(legacy('２１０号室'),{buildingName:'',room:'２１０号室'})
 assert.deepEqual(legacy('京都ハイツ第2棟　３０５号室'),{buildingName:'京都ハイツ第2棟',room:'３０５号室'})
 assert.deepEqual(legacy('京都ハイツ202'),{buildingName:'京都ハイツ202',room:''})
})

test('3種類の会員が数字だけで登録でき、現住所・転居地住所の転居年月日だけに曜日を表示する',async t=>{
 const call=trial(t)
 const input={homeZip:'００１００１０',zip:'4710025',emergencyZip:'１０００００１',
   homeStreet:'００１２',street:'1234',emergencyStreet:'１１丁目２番地',room:'０３０２',
   mobile:'０９０１２３４５６７８',phone:'０３１２３４５６７８',fax:'0312345678',
   emergencyMobile:'08012345678',emergencyPhone:'０５６５１２３４５６',emergencyFax:'０５６５６５４３２１',
   moved:'2026-12-26'}
 for(const role of [ownDesk,desk('freelance'),repA]){
   await call(role,'engineerSection','address',input)
   const w=await call(role)
   const saved=w.memberAddress??w.engineer.address
   for(const [key,value] of Object.entries(input))assert.equal(saved[key],key==='emergencyStreet'?value:value.normalize('NFKC'),key)
   const page=engineerPage('address',w)
   assert.equal((page.match(/inputmode="tel"/g)||[]).length,6)
   const groups=Array.from(page.matchAll(/<div class="eg-parts">([\s\S]*?)<\/div>\s*<details>/g),m=>m[1])
   assert.equal(groups.length,3)
   for(const [i,title] of ['実家住所','現住所・転居地住所','緊急連絡先者の住所'].entries()){
     const controls=Array.from(groups[i].matchAll(/<input type="text" inputmode="numeric" [^>]*aria-label="([^"]+)" value="(\d*)"><span>([^<]+)<\/span>/g),m=>m.slice(1))
     const numbers=[['','0012',''],['','1234',''],['11','2','']][i]
     assert.deepEqual(controls,['丁目','番地','号'].map((label,n)=>[title+'の'+label,numbers[n],label]))
   }
   const dates=Array.from(page.matchAll(/<output class="input-group-text" aria-label="曜日" aria-live="polite">([^<]*)<\/output>/g),m=>m[1])
   assert.deepEqual(dates,['土曜日'])
   assert.equal((page.match(/type="date"/g)||[]).length,1)
   await call(role,'engineerSection','address',{...input,moved:'2025-02-29'},400)
   for(const [moved,weekday] of [['2024-02-29','木曜日'],['2027-01-03','日曜日'],['','']]){
     await call(role,'engineerSection','address',{...input,moved,homeMoved:'2025-06-01',emergencyMoved:'2023-07-15'})
     const after=await call(role)
     const addr=after.memberAddress??after.engineer.address
     assert.equal(addr.moved,moved)
     assert.ok(!('homeMoved' in addr)&&!('emergencyMoved' in addr))
     assert.ok(engineerPage('address',after).includes('aria-label="曜日" aria-live="polite">'+weekday+'</output>'))
   }
   await call(role,'engineerSection','address',{...input,same:true})
   const linked=await call(role)
   const two=linked.memberAddress??linked.engineer.address
   assert.ok(!('homeMoved' in two)&&!('emergencyMoved' in two))
   assert.ok(!Object.hasOwn(two,'moved'))
   const shared=engineerPage('address',linked)
   assert.match(shared,/<tr data-current hidden><td class="eg-row-number">10<\/td><th scope="row">転居年月日/)
   assert.match(shared,/<fieldset class="eg-current" [^>]*hidden disabled><div class="eg-line eg-contact-input sc-date input-group">/)
   assert.equal((shared.match(/data-current hidden/g)||[]).length,11)
 }
})

test('社員・フリーランス・営業とも同居時にその他電話とFAXのみ連動し、携帯と解除時の入力値を保つ',async t=>{
 const call=trial(t)
 for(const role of [ownDesk,desk('freelance'),repA]){
   const read=w=>w.memberAddress??w.engineer.address
   const save=async data=>{await call(role,'engineerSection','address',data);return await call(role)}
   const home={homeZip:'4710025',homePref:'愛知県',homeCity:'豊田市',homeTown:'西町',homeAza:'字西',homeStreet:'1丁目',
     homeBuilding:'自宅の棟',homeRoom:'102',homeType:'マンション',
     zip:'1000001',city:'千代田区',mobile:'09012340000',phone:'0312345678',fax:'0312346666'}
   const personal={emergencyName:'別人の氏名',emergencyRelation:'親',emergencyEmail:'family@example.test',emergencyMobile:'08000001111',emergencyContact:'メール'}
   const independent={emergencyCity:'保存済みの市',emergencyZip:'4600001',emergencyPhone:'0300000123',emergencyFax:'05012345678',emergencyAza:'緊急先の通り名'}
   const before=await save({...home,...personal,...independent})
   const page=engineerPage('address',before)
   const headerFor=title=>page.split('<h2>'+title+'</h2>')[1].split('<div class="eg-body">')[0]
   assert.match(headerFor('住所一覧'),/name="same"/)
   assert.doesNotMatch(headerFor('住所一覧'),/name="emergencySame"/)
   assert.match(headerFor('緊急連絡先者の住所'),/name="emergencySame"[^>]*>実家住所と緊急連絡先者の住所と連絡先は一緒/)
   assert.doesNotMatch(headerFor('緊急連絡先者の住所'),/name="same"/)
   assert.equal((page.match(/name="emergencySame"/g)||[]).length,1)
   for(const key of ['homeTown','town','emergencyTown'])assert.ok(page.includes('name="'+key+'" aria-label="'+profileFields.address[key][0]+'"')&&profileFields.address[key][0].endsWith('町域・大字名'))
   const checked=await save({...home,...personal,emergencySame:true,emergencyZip:'hidden stale',emergencyPhone:'hidden stale',emergencyFax:'hidden stale'})
   const a=read(checked)
   assert.equal(a.emergencySame,true)
   for(const part of ['Zip','Pref','City','Town','Aza','Street','Building','Room','Type'])assert.equal(a['emergency'+part],home['home'+part])
   assert.equal(a.emergencyMobile,personal.emergencyMobile)
   assert.equal(a.emergencyFax,home.fax)
   assert.ok(!Object.hasOwn(a.separateEmergency,'emergencyMobile'))
   assert.equal(a.emergencyPhone,home.phone)
   assert.equal(a.city,home.city)
   assert.equal(a.emergencyMoved,undefined)
   for(const key in personal)assert.equal(a[key],personal[key])
   for(const key in independent)assert.equal(a.separateEmergency[key],independent[key])
   const html=engineerPage('address',checked)
   assert.match(html,/name="emergencySame" checked/)
   assert.match(html,/<fieldset class="eg-emergency" aria-label="緊急連絡先者の住所" hidden disabled>/)
   assert.match(html,/data-emergency-note role="status" >緊急連絡先者には実家住所/)
   assert.equal((html.match(/class="eg-emergency" [^>]*hidden disabled/g)||[]).length,3)
   assert.match(html,/本人と同じ（0312345678）/)
   assert.match(html,/本人と同じ（0312346666）/)
   assert.doesNotMatch(html,/data-same-phone="mobile"|本人と同じ（09012340000）/)
   const mobileRow=html.split('<th scope="row">携帯電話番号</th>')[1].split('</tr>')[0]
   assert.match(mobileRow,/name="emergencyMobile" value="08000001111"/)
   assert.doesNotMatch(mobileRow,/hidden|disabled|eg-emergency/)
   assert.ok(!html.includes('data-current hidden'))
   const both=await save({...home,...personal,homeCity:'更新した実家',homeAza:'新しい通り名',mobile:'07000003333',fax:'0312342222',emergencyMobile:'09000005555',emergencySame:true,same:true})
   assert.equal(read(both).emergencyCity,'更新した実家')
   assert.equal(read(both).emergencyMobile,'09000005555')
   assert.equal(read(both).mobile,'07000003333')
   assert.equal(read(both).emergencyAza,'新しい通り名')
   assert.equal(read(both).emergencyFax,'0312342222')
   const sharedPage=engineerPage('address',both)
   assert.equal((sharedPage.match(/data-current hidden/g)||[]).length,11)
   assert.match(sharedPage,/<fieldset class="eg-emergency" aria-label="緊急連絡先者の住所" hidden disabled>/)
   const off=read(await save({...home,...personal,emergencyMobile:'09000005555',emergencySame:false,same:true}))
   assert.equal(off.emergencyMobile,'09000005555')
   assert.equal(off.separateEmergency,undefined)
   for(const key in independent)assert.equal(off[key],independent[key])
   assert.equal(off.city,undefined)
 }
})

test('本人名は住所の保存内容や編集中の下書きによらず本人基本情報の姓と名から反映する',async t=>{
 const call=trial(t)
 const profile={family:' 山田 ',given:' 太郎 ',display:'会員テスト'}
 await call(ownDesk,'engineerSection','basic',profile)
 await call(ownDesk,'engineerSection','address',{contactName:'旧名',emergencyName:'緊急用の人',emergencyRelation:'祖母'})
 const w=await call(ownDesk)
 assert.equal(w.engineer.address.contactName,'山田 太郎')
 const first=engineerPage('address',w)
 assert.match(first,/name="contactName" value="山田 太郎"[^>]*readonly/)
 assert.match(first,/<select name="emergencyRelation"[^>]*>[^]*?<option value="祖母" selected>祖母<\/option>/)
 await call(ownDesk,'engineerSection','basic',{...profile,family:'鈴木',given:'花子'})
 const after=await call(ownDesk)
 assert.equal(after.engineer.address.contactName,'鈴木 花子')
 const html=engineerPage('address',after,null,{...w.engineer.address,contactName:'旧下書き'})
 assert.match(html,/name="contactName" value="鈴木 花子"[^>]*readonly/)
 assert.doesNotMatch(html,/旧下書き|山田 太郎/)
 assert.equal(after.engineer.address.emergencyName,'緊急用の人')
 await call(ownDesk,'engineerSection','address',{emergencyRelation:'未登録の選択肢'},400)
 await call(ownDesk,'engineerSection','address',{emergencyRelation:''})
 assert.equal((await call(ownDesk)).engineer.address.emergencyRelation,'')
})
test('既存の自由記入の続柄は安全に選択・再保存でき、変更後は標準選択肢だけに戻る',async()=>{
 const {memberAddressView,changeEngineer}=await import('../lib/engineer.mjs')
 const old='親戚（保護者）<試験>'
 const me={desk:'sales',key:'s:0',name:'営業 担当者'}
 const portal={memberAddresses:{'s:0':{contactName:'旧連絡先名',emergencyRelation:old}}}
 const page=()=>engineerPage('address',{me,memberAddress:memberAddressView(portal,me)})
 assert.match(page(),/value="親戚（保護者）&lt;試験&gt;" selected/)
 assert.doesNotMatch(page(),/旧連絡先名|<試験>/)
 const save=emergencyRelation=>changeEngineer({portal},me,'engineerSection','address',{emergencyRelation,contactName:'改ざん'},'2026-12-26')
 save(old)
 assert.equal(memberAddressView(portal,me).emergencyRelation,old)
 assert.ok(!Object.hasOwn(portal.memberAddresses[me.key],'contactName'))
 save('母')
 assert.doesNotMatch(page(),/親戚（保護者）/)
 assert.throws(()=>save(old))
})

test('小字・通り名等は3会員区分の両表で任意と表示し、空欄での保存と入力後の消去に対応する',async t=>{
 const call=trial(t)
 for(const role of [ownDesk,desk('freelance'),repA]){
   const save=async d=>{await call(role,'engineerSection','address',d);return call(role)}
   const original={homeTown:'北一条西',town:'大字藤江',emergencyTown:'西町',homeStreet:'1丁目',street:'22',emergencyStreet:'3番地'}
   const empty={homeAza:'',aza:'',emergencyAza:''}
   const first=await save({...original,...empty})
   const page=engineerPage('address',first)
   assert.equal((page.match(/小字・通り名等<span class="eg-optional">任意<\/span>/g)||[]).length,2)
   for(const key of Object.keys(empty)){
     assert.match(page,new RegExp('<textarea name="'+key+'" aria-label="[^"]*小字・通り名等（任意）"'))
   }
   const filled={homeAza:'北通',aza:'字西山',emergencyAza:'南通'}
   const edited=await save({...original,...filled})
   const cleared=await save({...original,...empty})
   for(const [w,values] of [[first,empty],[edited,filled],[cleared,empty]]){
     const a=w.memberAddress??w.engineer.address
     for(const [key,value] of Object.entries({...original,...values}))assert.equal(a[key],value)
   }
 }
})

test('一戸建ては3住所別に建物名とお部屋番号を保存せず、旧一軒家・同居・別居・再編集に対応する',async t=>{
 const call=trial(t)
 for(const role of [ownDesk,desk('freelance'),repA]){
   const save=async d=>{
     await call(role,'engineerSection','address',d)
     const w=await call(role)
     return [w.memberAddress??w.engineer.address,engineerPage('address',w)]
   }
   const flat={homeType:'マンション',homeBuilding:'東館',homeRoom:'102',building:'アパート',buildingName:'南館',room:'202',emergencyType:'社宅・寮',emergencyBuilding:'西館',emergencyRoom:'302'}
   await save(flat)
   const [mixed,page]=await save({...flat,homeType:'一軒家',building:'一戸建て'})
   assert.equal(mixed.homeType,'一戸建て')
   assert.equal(mixed.building,'一戸建て')
   assert.doesNotMatch(page,/一軒家/)
   assert.equal((page.match(/<option value="一戸建て" selected>/g)||[]).length,2)
   for(const key of ['homeBuilding','homeRoom','buildingName','room']){
     assert.equal(mixed[key],'')
     assert.match(page,new RegExp('name="'+key+'"[^>]* disabled>'))
   }
   assert.equal(mixed.emergencyBuilding,'西館')
   assert.equal(mixed.emergencyRoom,'302')
   const [linked]=await save({homeType:'一戸建て',emergencySame:true,same:true})
   assert.equal(linked.emergencyBuilding,'')
   assert.equal(linked.emergencyRoom,'')
   assert.equal(linked.separateEmergency.emergencyBuilding,'西館')
   assert.equal(linked.separateEmergency.emergencyRoom,'302')
   const [other,second]=await save({...flat,same:false,emergencySame:false,emergencyType:'一戸建て'})
   assert.equal(other.emergencyBuilding,'')
   assert.equal(other.emergencyRoom,'')
   assert.equal(other.buildingName,'南館')
   assert.equal(other.homeRoom,'102')
   assert.match(second,/name="emergencyBuilding"[^>]* disabled>/)
   assert.match(second,/name="emergencyRoom"[^>]* disabled>/)
   const [back]=await save(flat)
   for(const [k,v] of Object.entries(flat))assert.equal(back[k],v)
 }
})

test('実家・緊急連絡先の旧転居日は画面にも共有先にも出さず、旧画面からの再送でも上書きしない',async()=>{
 const {memberAddressView,changeEngineer}=await import('../lib/engineer.mjs')
 const me={desk:'sales',key:'a'}
 const original={homeMoved:'2011-04-01',emergencyMoved:'2012-05-01'}
 const portal={memberAddresses:{a:{...original}}}
 for(const emergencySame of [false,true]){
   changeEngineer({portal},me,'engineerSection','address',{moved:'2026-12-26',homeMoved:'2019-01-01',emergencyMoved:'2020-02-02',emergencySame},'2026-12-26')
   const a=memberAddressView(portal,me)
   assert.equal(a.moved,'2026-12-26')
   assert.doesNotMatch(JSON.stringify(a),/homeMoved|emergencyMoved/)
   for(const [k,v] of Object.entries(original))assert.equal(portal.memberAddresses.a[k],v)
 }
})

test('乗り物情報は通勤ルートの直前。派遣元・配属先の利用可否と本人の希望を分離し、本人だけが複数の乗り物を保存できる',async t=>{
 const {profileSections}=await import('../public/engineer-model.js')
 const {availability}=await import('../public/vehicle-model.js')
 const {policyInput}=await import('../public/vehicles.js')
 const menu=profileSections('engineer').map(([key])=>key)
 assert.equal(menu[menu.indexOf('commute')-1],'vehicles')
 const call=trial(t),hr=desk('hr'),agency=desk('agency'),client=desk('client')
 const initial=await call(ownDesk)
 const rules={carWork:'可',bicycleWork:'可',motorcycleWork:'可',mopedWork:'不可'}
 const provider=(await call(hr)).vehiclePolicy
 const providerData=policyInput(provider,Object.fromEntries(Object.entries(rules).map(([key,v])=>['0-'+key,v])))
 await call(hr,'vehiclePolicy','',providerData)
 assert.deepEqual((await call(agency)).vehiclePolicy.companies[0].rules,rules)
 const company=initial.engineer.travelRules.host
 assert.ok(company)
 const clientRules={...rules,bicycleWork:'不可',mopedWork:'可'}
 const clientData={scope:'client',companies:[{company,rules:clientRules}]}
 await call(client,'vehiclePolicy','',clientData)
 const ready=await call(ownDesk)
 assert.deepEqual(ready.engineer.travelRules.provider,rules)
 assert.deepEqual(ready.engineer.travelRules.client,clientRules)
 assert.deepEqual((await call(desk('engineer','e:E02'))).engineer.travelRules.client,{})
 assert.equal(availability('可','可'),'利用可')
 assert.equal(availability('未設定','可'),'未確認')
 assert.equal(availability('不可','未設定'),'利用不可')
 const page=engineerPage('vehicles',ready)
 assert.match(page,/name="bicycleWork"[^>]* disabled/)
 assert.match(page,/name="mopedWork"[^>]* disabled/)
 assert.doesNotMatch(page,/name="motorcycleWork"[^>]* disabled/)
 assert.equal((page.match(/type="checkbox"/g)||[]).length,4)
 for(const view of [page,engineerPage('vehiclePolicy',await call(hr)),engineerPage('vehiclePolicy',await call(client))]){
   assert.doesNotMatch(view,/通学|School|用途/)
   const tables=view.match(/<table[^>]*class="ve-table[^"]*"[^>]*>[\s\S]*?<\/table>/g)
   assert.ok(tables?.length)
   if(view===page)assert.equal(tables.length,1)
   for(const table of tables){
     assert.equal((table.match(/scope="row"/g)||[]).length,4)
     assert.match(table,/<thead><tr><th scope="col" class="eg-row-number">№<\/th><th scope="col">乗り物<\/th>/)
     const numbered=[...table.matchAll(/<td class="eg-row-number">(\d+)<\/td><th scope="row">.*?<\/i>([^<]+)<\/span><\/th>/g)]
     assert.deepEqual(numbered.map(m=>m.slice(1)),[['1','車'],['2','自転車'],['3','バイク'],['4','原付']])
   }
 }
 const values={carWork:'on',carModel:'本人専用車<試験>',carParking:'必要',motorcycleWork:true,motorcycleColor:'紺',bicycleColor:'選択なし'}
 await call(ownDesk,'engineerSection','vehicles',values)
 const result=await call(ownDesk)
 assert.equal(result.engineer.vehicles.carModel,values.carModel)
 assert.equal(result.engineer.vehicles.motorcycleColor,'紺')
 assert.equal(result.engineer.vehicles.bicycleColor,undefined)
 assert.deepEqual(result.engineer.routes,initial.engineer.routes)
 const edited=engineerPage('vehicles',result)
 assert.match(edited,/本人専用車&lt;試験&gt;/)
 assert.match(edited,/data-vehicle="car">/)
 assert.doesNotMatch(edited,/data-vehicle="bicycle"|name="bicycleRegistration"/)
 for(const who of [hr,client,agency,desk('sales'),desk('freelance'),desk('engineer','e:E02')]){
   assert.doesNotMatch(JSON.stringify(await call(who)),/本人専用車/)
 }
 await call(ownDesk,'engineerSection','vehicles',{carSchool:true},400)
 await call(ownDesk,'engineerSection','vehicles',{mopedWork:true},400)
 await call(ownDesk,'engineerSection','vehicles',{bicycleWork:true},400)
 await call(ownDesk,'engineerSection','vehicles',{carWork:true,carParking:'不明'},400)
 await call(ownDesk,'engineerSection','vehicles',{carWork:true,carModel:'a'.repeat(61)},400)
 await call(ownDesk,'vehiclePolicy','',clientData,403)
 await call(client,'vehiclePolicy','',providerData,403)
 await call(agency,'vehiclePolicy','',clientData,403)
 await call(client,'vehiclePolicy','',{scope:'client',companies:[{company:'対象外企業',rules}]},403)
 await call(agency,'vehiclePolicy','',{scope:'provider',companies:[{company:'',rules:{...rules,carWork:'不明'}}]},400)
 await call(client,'engineerSection','vehicles',values,403)
 await call(ownDesk,'engineerSection','vehicles',{})
 assert.equal((await call(ownDesk)).engineer.vehicles.carModel,undefined)
 assert.deepEqual((await call(ownDesk,null,'',{},200,'b')).engineer.travelRules.provider,{})
})

test('乗り物情報は車ごとに寸法と保険期限を保存し、バイク・原付と自転車の登録番号も保持する',async t=>{
 const {vehicleValues}=await import('../public/vehicles.js')
 const call=trial(t)
 const save=(input,code=200)=>call(ownDesk,'engineerSection','vehicles',input,code)
 const input=vehicleValues({
   carWork:'on',carMaker:'メーカーA',carModel:'車種A',carPlate:'豊田 300 あ 00-01',carDisplacement:'１４９６',
   carLengthMm:'４５００',carWidthMm:'1750',carHeightMm:'1550',carLiabilityUntil:'2024-02-29',carVoluntaryUntil:'2026-12-26',
   '1.carMaker':'メーカーB','1.carModel':'車種B','1.carLengthMm':'3395','1.carWidthMm':'1475','1.carHeightMm':'1720',
   '1.carPlate':'豊田 580 か 00-02','1.carLiabilityUntil':'2027-02-25','1.carVoluntaryUntil':'2027-12-13',
   motorcycleWork:true,motorcycleMaker:'メーカーC',motorcycleModel:'バイクC',motorcyclePlate:'三河 あ 0013',
   motorcycleDisplacement:'２４９',motorcycleLiabilityUntil:'2027-01-03',motorcycleVoluntaryUntil:'2028-04-10',
   mopedWork:'on',mopedMaker:'メーカーD',mopedModel:'原付D',mopedPlate:'豊田市 あ 0012',mopedDisplacement:'４９．５',
   mopedLiabilityUntil:'2027-05-01',mopedVoluntaryUntil:'2028-06-02',mopedParking:'必要',
   bicycleWork:true,bicycleRegistration:'0012ABC'
 })
 await save(input)
 const w=await call(ownDesk),v=w.engineer.vehicles
 for(const key of ['carMaker','carModel','carPlate','carLiabilityUntil','carVoluntaryUntil','motorcycleMaker','motorcycleModel','motorcyclePlate','motorcycleLiabilityUntil','motorcycleVoluntaryUntil','bicycleRegistration'])assert.equal(v[key],input[key])
 for(const key of ['mopedMaker','mopedModel','mopedPlate','mopedLiabilityUntil','mopedVoluntaryUntil','mopedParking'])assert.equal(v[key],input[key])
 assert.deepEqual([v.carDisplacement,v.motorcycleDisplacement,v.mopedDisplacement],[1496,249,49.5])
 const dims=c=>[c.carLengthMm,c.carWidthMm,c.carHeightMm]
 assert.deepEqual(dims(v),[4500,1750,1550])
 assert.equal(v.extraCars.length,1)
 const b=v.extraCars[0]
 assert.deepEqual(dims(b),[3395,1475,1720])
 assert.equal(b.carPlate,'豊田 580 か 00-02')
 assert.equal(b.carVoluntaryUntil,'2027-12-13')
 const page=engineerPage('vehicles',w)
 assert.equal((page.match(/type="date"/g)||[]).length,12)
 assert.equal((page.match(/name="[^"]*InspectionUntil"/g)||[]).length,3)
 assert.match(page,/name="bicycleCycleUntil"/)
 assert.match(page,/data-vehicle="moped">/)
 for(const value of ['4.500 m','1.475 m','1.720 m','木曜日','土曜日','日曜日','車を追加','防犯登録番号'])assert.ok(page.includes(value),value)
 for(const who of [desk('hr'),desk('client'),desk('engineer','e:E02')])assert.doesNotMatch(JSON.stringify(await call(who)),/0012ABC|豊田 580 か 00-02|豊田市 あ 0012|三河 あ 0013/)
 for(const bad of [{carHeightMm:'0'},{carWidthMm:'1.75'},{extraCars:[{carLengthMm:'-1'}]},{motorcycleDisplacement:'50cc'},{mopedDisplacement:'-50'},{mopedVoluntaryUntil:'2027-02-29'},{carLiabilityUntil:'2027-02-29'},{motorcycleVoluntaryUntil:'2027-11-31'}])await save({...input,...bad},400)
 assert.deepEqual((await call(ownDesk)).engineer.vehicles,v)
 await save({...input,motorcycleWork:false})
 const only=(await call(ownDesk)).engineer.vehicles
 assert.equal(only.mopedPlate,'豊田市 あ 0012')
 assert.equal(only.motorcyclePlate,undefined)
 await save({carWork:true,...b})
 const after=(await call(ownDesk)).engineer.vehicles
 assert.deepEqual(dims(after),dims(b))
 assert.equal(after.carPlate,b.carPlate)
 assert.deepEqual(after.extraCars,[])
 assert.equal(after.bicycleRegistration,undefined)
})

test('乗り物情報の旧通学希望を通勤や原付の許可に転用せず、車両の詳細を保持する',async t=>{
 const {changeEngineer,engineerView}=await import('../lib/engineer.mjs')
 const w=seed(today),person=w.people.find(p=>p.id==='E01'),me={desk:'engineer',key:'e:E01'}
 w.portal={...w.portal,vehicleRules:{provider:{carSchool:'可',motorcycleWork:'可'}},
   engineerProfiles:{E01:{vehicles:{carSchool:true,carWork:false,carModel:'旧車両',carWidthMm:1650,extraCars:[{carModel:'予備車'}]}}}}
 const read=()=>engineerView(w,person,today)
 const save=data=>changeEngineer(w,me,'engineerSection','vehicles',data,today)
 assert.deepEqual(read().travelRules.provider,{motorcycleWork:'可'})
 assert.equal(read().vehicles.carSchool,undefined)
 save({mopedWork:true,mopedPlate:'豊田市 0123'})
 save({mopedWork:true,mopedPlate:'豊田市 0123'})
 const v=read().vehicles
 assert.equal(v.carWork,false)
 assert.equal(v.carWidthMm,1650)
 assert.equal(v.extraCars[0].carModel,'予備車')
 save({...v,carWork:true})
 assert.equal(read().vehicles.carModel,'旧車両')
 save({})
 assert.equal(read().vehicles.carModel,undefined)
 const call=trial(t)
 const result=await call(ownDesk,'engineerCommute','',{stops:[{name:'最寄駅',by:'原付'}],routes:[{from:'自宅',to:'駅',by:'原付'}]})
 assert.equal(result.engineer.stops[0].by,'原付')
 assert.equal(result.engineer.routes[0].by,'原付')
})

test('乗り物の詳細情報は希望した列だけを固定順で一覧化し、対象のある項目に連番を振る',async t=>{
 const call=trial(t),w=await call(ownDesk)
 const names=['車','自転車','バイク','原付'],ids=['car','bicycle','motorcycle','moped']
 for(let mask=0;mask<16;mask++){
   const selected=ids.filter((id,i)=>mask&(1<<i))
   const draft=Object.fromEntries(selected.slice().reverse().map(id=>[id+'Work','on']))
   const html=engineerPage('vehicles',w,[],draft)
   const tables=html.match(/<table class="eg-contacts ve-details"[\s\S]*?<\/table>/g)||[]
   assert.equal(tables.length,mask?1:0)
   if(!mask){assert.match(html,/id="ve-details" hidden/);continue}
   const [table]=tables
   const headers=Array.from(table.matchAll(/<th scope="col"[^>]*>([^<]+)<\/th>/g),m=>m[1])
   assert.deepEqual(headers,['№','項目',...selected.map(id=>names[ids.indexOf(id)])])
   const rows=Array.from(table.matchAll(/<tr><td class="eg-row-number">(\d+)<\/td><th scope="row">([^<]+)<\/th>(.*?)<\/tr>/gs))
   assert.ok(rows.length>=4)
   for(const [i,row] of rows.entries()){
     assert.equal(+row[1],i+1)
     assert.deepEqual(Array.from(row[3].matchAll(/data-vehicle="(\w+)"/g),m=>m[1]),selected)
     assert.match(row[3],/<input|<select/)
   }
   assert.equal(table.includes('防犯登録番号'),selected.includes('bicycle'))
   assert.equal(table.includes('全高（高さ）'),selected.includes('car'))
   assert.equal(table.includes('自賠責保険の有効期限'),mask!==2)
   assert.equal(html.includes('data-add-unit="car"'),selected.includes('car'))
 }
 w.engineer.travelRules.client.carWork='不可'
 assert.doesNotMatch(engineerPage('vehicles',w,[],{carWork:true,mopedWork:true}),/data-vehicle="car"|name="carMaker"/)
})

test('乗り物の列を外して再選択すると下書きが復元され、車を追加・削除しても他の乗り物を保つ',async t=>{
 const {bindVehicles,vehicleDraft}=await import('../public/vehicles.js')
 let inputs={},onChange,dirty=0
 t.mock.method(globalThis,'FormData',class {constructor(){return Object.entries(inputs)}})
 const panel={}
 const form={querySelector:()=>panel,addEventListener:(name,fn)=>{if(name==='change')onChange=fn},elements:{namedItem:()=>({focus(){}})}}
 const change=()=>onChange({target:{name:'carWork'}})
 bindVehicles(form,()=>dirty++,{carModel:'保存済み'})
 inputs={carWork:'on'}
 change()
 assert.match(panel.innerHTML,/保存済み/)
 inputs={carWork:'on',carModel:'入力中',mopedWork:'on',mopedPlate:'試験 0123'}
 panel.onclick({target:{closest:q=>q==='[data-add-unit]'?{dataset:{addUnit:'car'}}:null}})
 assert.match(panel.innerHTML,/name="1.carModel"/)
 inputs={...inputs,'1.carModel':'予備車','1.carLengthMm':'3395'}
 delete inputs.carWork
 change()
 assert.doesNotMatch(panel.innerHTML,/name="carModel"|予備車/)
 inputs={mopedWork:'on',mopedPlate:'試験 0123'}
 const draft=vehicleDraft(form,{...inputs})
 assert.equal(draft.extraCars[0].carModel,'予備車')
 assert.equal(draft.carWork,false)
 inputs.carWork='on'
 change()
 assert.match(panel.innerHTML,/入力中/)
 assert.match(panel.innerHTML,/予備車/)
 assert.match(panel.innerHTML,/3.395 m/)
 inputs={...inputs,carModel:'入力中','1.carModel':'予備車','1.carLengthMm':'3395'}
 panel.onclick({target:{closest:q=>q==='[data-drop-unit]'?{dataset:{dropUnit:'car',index:'0'}}:null}})
 assert.match(panel.innerHTML,/name="carModel"[^>]*value="予備車"/)
 assert.doesNotMatch(panel.innerHTML,/入力中|name="1.carModel"/)
 assert.match(panel.innerHTML,/試験 0123/)
 assert.equal(dirty,2)
 inputs={carModel:'予備車',mopedPlate:'試験 0123'}
 change()
 assert.equal(panel.hidden,true)
})

test('乗り物は全種類で隣に2・3台目を表示し、営業とエンジニアの各車両・免許を分離する',async t=>{
 const {vehicleValues}=await import('../public/vehicles.js')
 const call=trial(t),sales=desk('sales','s:0')
 const rows=['car','bicycle','motorcycle','moped']
 const data={salesHost:'','drive.0.name':'大型自動二輪免許','drive.0.until':'2028-01-10'}
 for(const id of rows){
   data[id+'Work']='on'
   for(let i=0;i<3;i++){
     const key=(i?i+'.':'')+id
     data[key+'Model']=id+'車種'+i
     data[key+'Destination']='入構口'+i
     data[key+(id==='bicycle'?'Registration':'Plate')]='00'+i
   }
 }
 const input=vehicleValues(data)
 for(const role of [sales,ownDesk,desk('freelance')]){
   const w=await call(role,'engineerSection','vehicles',input)
   const saved=(w.salesVehicle||w.engineer||w.freelanceVehicle).vehicles
   assert.equal(saved.extraBicycles[1].bicycleRegistration,'002')
   assert.equal(saved.extraMotorcycles[0].motorcycleDestination,'入構口1')
   assert.equal(saved.extraMopeds[1].mopedPlate,'002')
   const html=engineerPage('vehicles',w)
   assert.equal((html.match(/data-add-unit=/g)||[]).length,4)
   const columns=[...html.matchAll(/class="ve-unit-head">([^<\n]+)/g)].map(m=>m[1])
   assert.deepEqual(columns,['車','自転車','バイク','原付'].flatMap(name=>[1,2,3].map(n=>name+'（'+n+'台目）')))
   assert.match(html,/name="2.mopedPlate"[^>]+value="002"/)
   assert.equal(new Set([...html.matchAll(/name="([\w.]+Ref)" value="([^"]+)"/g)].map(m=>m[2])).size,12)
   if(role===sales)assert.match(html,/大型自動二輪免許<\/option>/)
   else assert.equal(saved.driving,undefined)
   await call(role,'engineerSection','vehicles',{...input,extraMotorcycles:[{motorcycleDisplacement:'-1'}]},400)
 }
 assert.deepEqual((await call(desk('sales','s:1'))).salesVehicle.vehicles,{})
 await call(sales,'engineerSection','vehicles',{salesHost:'未担当テスト'},400)
 await call(sales,'engineerSection','vehicles',{driving:[{name:'基本情報技術者',term:'未確認'}]},400)
 for(const role of [desk('boss'),desk('agency'),desk('hr'),desk('client')])await call(role,'engineerSection','vehicles',input,403)
})

test('乗り物一元管理票は自社在籍者だけを表示し、責任者が勤務先ごとの確認結果を車両別に記録する',async t=>{
 const call=trial(t),boss=desk('boss'),sales=desk('sales'),hr=desk('hr')
 await call(hr,'companyInfo','',{name:'自社テスト',sectors:[],services:[]})
 await call('sales','contact','',{name:'管理対象外営業',role:'sales',company:'別会社'})
 const outside=(await call('hr')).people[3]
 await call('hr','person',outside.id,{...outside,agency:'別会社'})
 await call(ownDesk,'license','',{name:'普通自動車第一種運転免許',term:'期限あり',until:'2030-03-14'})
 await call(ownDesk,'engineerSection','vehicles',{bicycleWork:true,bicycleRegistration:'A01',extraBicycles:[{bicycleRegistration:'A02',bicycleDestination:'南門'}]})
 await call(sales,'engineerSection','vehicles',{mopedWork:true,mopedPlate:'営業専用',driving:[{name:'原動機付自転車免許',term:'未確認'}]})
 const w=await call(boss)
 const find=(data,number)=>data.vehicleRegister.flatMap(x=>x.requests).find(r=>r.number===number)
 assert.equal(w.vehicleRegister.filter(x=>x.role==='エンジニア').length,3)
 assert.doesNotMatch(JSON.stringify(w.vehicleRegister),/管理対象外営業|基本情報技術者/)
 const html=engineerPage('vehicleRegister',w)
 for(const word of ['営業専用','原動機付自転車免許','普通自動車第一種運転免許','2030/03/14（木）','南門','派遣元の許可','派遣先の許可'])assert.ok(html.includes(word),word)
 const a=find(w,'A02'),s=find(w,'営業専用')
 assert.equal(a.client,'未確認')
 assert.equal(s.client,'対象外')
 const client=desk('client')
 const apply={kind:'bicycle',index:1,vehicles:(await call(ownDesk)).engineer.vehicles}
 assert.equal((engineerPage('vehicles',await call(ownDesk)).match(/data-apply-vehicle=/g)||[]).length,2)
 const result=await call(ownDesk,'vehicleApply','',apply)
 const application=result.vehiclePermits[1].application
 assert.ok(application)
 assert.equal(result.vehiclePermits[0].result,'未申請')
 assert.equal(result.vehiclePermits[1].result,'申請中')
 await call(ownDesk,'vehicleApply','',apply,409)
 const salesApp=await call(sales,'vehicleApply','',{kind:'moped',index:0,vehicles:(await call(sales)).salesVehicle.vehicles})
 const salesId=salesApp.vehiclePermits[0].application
 assert.equal(salesApp.vehiclePermits[0].client,'対象外')
 assert.deepEqual((await call(client)).vehicleInbox,[])
 const decision={application,decision:'許可'}
 for(const role of [hr,desk('agency'),sales,client,ownDesk,desk('freelance')]){
   const other=await call(role)
   assert.equal(other.vehicleRegister,undefined)
   await call(role,'vehicleDecide','',decision,403)
 }
 await call(boss,'vehicleReview','',{changes:[]},403)
 await call(boss,'vehicleDecide','',{...decision,side:'client'},403)
 await call(boss,'vehicleDecide','',{...decision,decision:'無効'},400)
 await call(boss,'vehicleDecide','',{...decision,application:'他社'},403)
 const saved=await call(boss,'vehicleDecide','',decision)
 assert.equal(find(saved,'A01').provider,'未確認')
 assert.equal(find(saved,'A02').client,'申請中')
 assert.equal(find(saved,'A02').result,'申請中')
 await call(boss,'vehicleDecide','',decision,409)
 const single=await call(boss,'vehicleDecide','',{application:salesId,decision:'不許可'})
 assert.equal(find(single,'営業専用').result,'不許可')
 assert.equal((await call(sales)).vehiclePermits[0].result,'不許可')
 await call(client,'companyInfo','',{name:'他社',sectors:[],services:[]})
 await call(client,'vehicleDecide','',decision,403)
 const inbox=await call(client,'companyInfo','',{name:a.host,sectors:[],services:[]})
 assert.equal(inbox.vehicleInbox.length,1)
 assert.doesNotMatch(JSON.stringify(inbox.vehicleInbox),/A01|営業専用|運転免許|driving|liability|voluntary/)
 const clientPage=engineerPage('vehicleInbox',inbox)
 assert.equal(inbox.vehicleInbox[0].providerName,'自社テスト')
 assert.match(clientPage,/<th scope="col">№<\/th><th scope="col">派遣元企業名<\/th><th scope="col">氏名・所属<\/th>/)
 assert.match(clientPage,/<td>1<\/td><td class="vr-company">自社テスト<\/td><th scope="row">/)
 assert.doesNotMatch(html,/派遣元企業名/)
 assert.match(clientPage,/data-decision="許可"/)
 assert.match(clientPage,/data-decision="不許可"/)
 assert.match(clientPage,/A02/)
 await call(client,'vehicleDecide','',{...decision,application:salesId},403)
 await call(client,'vehicleDecide','',{...decision,decision:'不許可'})
 const refused=await call(ownDesk)
 assert.equal(refused.vehiclePermits[1].result,'不許可')
 assert.match(engineerPage('vehicles',refused),/通勤許可を再申請/)
 const retry=await call(ownDesk,'vehicleApply','',apply)
 assert.equal(retry.vehiclePermits[1].provider,'許可済み')
 await call(client,'vehicleDecide','',decision,403)
 await call(client,'vehicleDecide','',{...decision,application:retry.vehiclePermits[1].application})
 assert.equal(find(await call(boss),'A02').result,'許可済み')
 assert.equal((await call(ownDesk)).vehiclePermits[1].result,'許可済み')
 const bike=(await call(ownDesk)).engineer.vehicles.extraBicycles[0]
 await call(ownDesk,'engineerSection','vehicles',{bicycleWork:true,...bike})
 assert.equal(find(await call(boss),'A02').provider,'許可済み')
 await call(ownDesk,'engineerSection','vehicles',{bicycleWork:true,...bike,bicycleDestination:'北門'})
 assert.equal(find(await call(boss),'A02').provider,'未確認')
 await call(hr,'staffFile','e:E01',{fullName:'退職者',membership:'在籍終了'})
 assert.equal(find(await call(boss),'A02'),undefined)
 assert.equal(find(await call(boss,null,'',{},200,'b'),'営業専用'),undefined)
})

test('乗り物の通勤許可は営業の担当先から先に判定しても両社の記録を維持し、自社拠点は派遣元のみ',async t=>{
 const call=trial(t),sales=desk('sales'),client=desk('client'),boss=desk('boss')
 const host=(await call(sales)).salesVehicle.travelRules.choices[0].name
 await call(client,'companyInfo','',{name:host,sectors:[],services:[]})
 const vehicles={salesHost:host,carWork:true,carPlate:'営業車1',extraCars:[{carPlate:'営業車2'}]}
 for(const role of [boss,client,desk('hr')])await call(role,'vehicleApply','',{vehicles,kind:'car',index:0},403)
 await call(sales,'vehicleApply','',{vehicles,kind:'car',index:2},400)
 assert.deepEqual((await call(sales)).salesVehicle.vehicles,{})
 const result=await call(sales,'vehicleApply','',{vehicles,kind:'car',index:1})
 const application=result.vehiclePermits[1].application
 const decision={application,decision:'許可'}
 const first=await call(client,'vehicleDecide','',decision)
 assert.equal(first.vehicleInbox[0].requests[0].provider,'申請中')
 assert.equal(first.vehicleInbox[0].requests[0].result,'申請中')
 await call(boss,'vehicleDecide','',decision)
 const own=await call(sales)
 assert.equal(own.vehiclePermits[1].result,'許可済み')
 assert.equal(own.vehiclePermits[0].result,'未申請')
 assert.equal((await call(desk('sales','s:1'))).vehiclePermits.length,0)
 const local=await call(sales,'vehicleApply','',{vehicles:{mopedWork:true},kind:'moped',index:0})
 await call(boss,'vehicleDecide','',{application:local.vehiclePermits[0].application,decision:'許可'})
 assert.equal((await call(sales)).vehiclePermits[0].result,'許可済み')
 assert.deepEqual((await call(client)).vehicleInbox,[])
})

test('乗り物情報の左メニューの9条件は自社の会員と各車両を検索し、派遣先は自社宛ての申請を照合し名簿や性別そのものを返さない',async t=>{
 const call=trial(t),boss=desk('boss')
 const engineer=(await call('hr')).people.find(p=>p.id==='E01')
 await call('hr','person',engineer.id,{...engineer,gender:'その他'})
 const salesFile={fullName:'営業 花子',membership:'在籍'}
 await call(boss,'staffFile','s:0',{...salesFile,gender:'無効'},400)
 await call(boss,'staffFile','s:0',{...salesFile,gender:'回答しない'})
 await call(boss,'staffFile','s:0',salesFile)
 const input={carWork:true,carMaker:'TOYOTA',bicycleWork:true,bicycleMaker:'メーカーＡ',
   extraBicycles:[{bicycleMaker:'自転車工業',bicycleRegistration:'B02'}]}
 await call(ownDesk,'engineerSection','vehicles',input)
 const own=await call(ownDesk)
 assert.match(engineerPage('vehicles',own),/name="1.bicycleMaker"/)
 await call(ownDesk,'vehicleApply','',{kind:'bicycle',index:1,vehicles:own.engineer.vehicles})
 await call(repA,'engineerSection','vehicles',{mopedWork:true,mopedMaker:'試験"社<原付>'})
 const view=await call(boss)
 const people=view.vehicleRegister
 const engineerRow=people.find(x=>x.requests.some(r=>r.number==='B02'))
 assert.equal(engineerRow.gender,'その他')
 assert.equal(engineerRow.occupation,engineer.role)
 assert.ok(engineerRow.number)
 assert.deepEqual(engineerRow.requests.map(r=>r.maker),['TOYOTA','メーカーＡ','自転車工業'])
 assert.equal(people.find(x=>x.name==='営業 花子').gender,'回答しない')
 const rail=registerFilters(people)
 assert.deepEqual([...rail.matchAll(/data-vr-key="(\w+)"/g)].map(m=>m[1]),['host','member','name','gender','job','maker','kind'])
 for(const k of ['会員番号','氏名','性別','職種','乗り物メーカー','乗り物種類','営業','エンジニア',engineer.role,'車','自転車','バイク','原付','未登録','回答しない','希望なし','自転車工業','試験&quot;社&lt;原付&gt;'])assert.ok(rail.includes(k),k)
 const html=engineerPage('vehicleRegister',view)
 assert.match(html,/data-maker="自転車工業" data-kind="bicycle"/)
 assert.match(html,/data-gender="回答しない"/)
 assert.doesNotMatch(html,/data-vr-role|data-vr-search|data-vr-permit|氏名・車種・通勤先|<原付>/)
 assert.doesNotMatch(html,/data-vr-category|すべての申請種別/)
 assert.match(rail,/data-vr-permit[\s\S]*?<\/select><\/label>\s*<label>申請種別<select data-vr-category/)
 assert.equal(rail.match(/data-vr-category/g).length,1)
 assert.match(rail,/すべての申請種別[\s\S]*?通勤許可[\s\S]*?駐輪・駐車許可/)
 assert.match(rail,/data-vr-key="kind"[\s\S]*?<\/select><\/label>\s*<label>許可状況<select data-vr-permit/)
 assert.equal(rail.match(/data-vr-permit/g).length,1)
 for(const name of ['すべての許可状況','自社の判定待ち','申請中','許可済み','不許可','未申請','希望なし'])assert.ok(rail.includes(name),name)
 const sales=await call(repA)
 assert.ok(sales.directory.staff.every(x=>!('gender' in x)))
 const host=engineerRow.requests.find(r=>r.number==='B02').host
 const client=await call(desk('client'),'companyInfo','',{name:host,sectors:[],services:[]})
 assert.ok(client.vehicleInbox.length)
 assert.doesNotMatch(JSON.stringify(client.vehicleInbox),/"gender"|"age"|TOYOTA|メーカーＡ|営業 花子|privatePhone|driving|liability/)
 assert.equal(client.vehicleInbox[0].occupation,engineer.role)
 assert.equal(client.vehicleInbox[0].number,engineerRow.number)
 assert.equal(client.vehicleInbox[0].requests[0].maker,'自転車工業')
 const inbox=engineerPage('vehicleInbox',client)
 assert.doesNotMatch(inbox,/data-vr-(role|search|permit|category)/)
 assert.match(inbox,/data-vr-count/)
 const left=registerFilters(client.vehicleInbox,true)
 const order=html=>[...html.matchAll(/<label>([^<\n]+)/g)].map(x=>x[1])
 assert.deepEqual(order(left),['派遣元企業名','会員番号','氏名','性別','職種','乗り物メーカー','乗り物種類','許可状況','申請種別'])
 assert.deepEqual(order(rail),['派遣先企業名',...order(left).slice(1)])
 assert.doesNotMatch(left,/data-vr-key="host"/)
 assert.doesNotMatch(rail,/data-vr-key="provider"/)
 assert.doesNotMatch(left,/キーワード|data-vr-search|未申請|希望なし|TOYOTA|メーカーＡ/)
 assert.match(left,/自転車工業/)
 assert.match(inbox,/data-maker="自転車工業" data-kind="bicycle"/)
 assert.ok(inbox.includes('data-member="'+engineerRow.number+'"'))
 assert.doesNotMatch(inbox,/data-gender|性別未登録/)
 const byGender=(gender,code=200,role=desk('client'))=>call(role+'&vehicleGender='+encodeURIComponent(gender),null,'',{},code)
 assert.deepEqual((await byGender('その他')).applications,[client.vehicleInbox[0].requests[0].application])
 assert.deepEqual((await byGender('未登録')).applications,[])
 await byGender('不明',400)
 await byGender('その他',403,desk('boss'))
 await call('hr','person',engineer.id,{...engineer,gender:''})
 assert.deepEqual((await byGender('未登録')).applications,[client.vehicleInbox[0].requests[0].application])
 await call(desk('client'),'companyInfo','',{name:'他社',sectors:[],services:[]})
 assert.deepEqual((await byGender('未登録')).applications,[])
})

test('派遣元責任者の派遣先企業名は自社勤務・営業の自社拠点・未設定を識別し、配属先を優先する',async t=>{
 const call=trial(t),boss=desk('boss'),rep=desk('sales','s:0'),unassigned=desk('engineer','e:E04')
 const options=members=>registerFilters(members).match(/<label>派遣先企業名\s*<select data-vr-key="host">([^]*?)<\/select><\/label>\s*<label>会員番号/)[1]
 assert.equal(options([]),'<option value="">すべて</option><option value="own">自社</option>')
 await call(desk('hr'),'companyInfo','',{name:'本社テスト',sectors:[],services:[]})
 const first=await call(boss)
 const choices=options(first.vehicleRegister)
 assert.equal(choices.split('>三河モビリティ（架空）</option>').length,2)
 assert.match(choices,/東海デバイス/)
 assert.match(choices,/>未設定<\/option>/)
 assert.doesNotMatch(choices,/中部リンク|西三河精機|フリーランス/)
 assert.doesNotMatch(engineerPage('vehicleRegister',first),/data-host="own"/)
 await call(ownDesk,'engineerSection','contract',{mode:'自社勤務'})
 await call(unassigned,'engineerSection','contract',{mode:'自社勤務'})
 await call(rep,'engineerSection','vehicles',{salesHost:'',carWork:true,extraCars:[{carModel:'2台目'}]})
 const manager=await call(boss)
 const html=engineerPage('vehicleRegister',manager)
 assert.equal((html.match(/data-host="own"/g)||[]).length,3)
 assert.equal((html.match(/data-host="company:三河モビリティ\(架空\)"/g)||[]).length,2)
 assert.doesNotMatch(html,/data-vr-key="host"/)
 assert.match(html,/data-host="own"[^>]+data-name="テスト会員 D"[^>]+data-kind="none"/)
 await call(unassigned,'engineerSection','contract',{mode:'自社勤務',end:day(today,-1)})
 const name=(await call(rep)).salesVehicle.travelRules.choices[0].name
 await call(rep,'engineerSection','vehicles',{salesHost:name,carWork:true})
 const changed=engineerPage('vehicleRegister',await call(boss))
 assert.doesNotMatch(changed,/data-host="own"/)
 assert.match(changed,/data-host="unknown"[^>]+data-name="テスト会員 D"/)
 await call(unassigned,'engineerSection','contract',{mode:'客先常駐',host:'試験"先<甲>'})
 const list=options((await call(boss)).vehicleRegister)
 assert.match(list,/試験&quot;先&lt;甲&gt;/)
 assert.doesNotMatch(list,/<甲>/)
})

test('乗り物情報は同一車両の部分一致・複合検索、人数と件数、判定待ち、全解除に対応',()=>{
 const member={host:'company:テスト工業',member:'ENG-000001',name:'テスト　会員 A',role:'エンジニア',job:'社内SE',gender:'女性',search:'豊田'}
 const rows=[
   {...member,category:'parking',kind:'bicycle',maker:'自転車工業',pending:'true',result:'申請中'},
   {...member,category:'vehicle',kind:'car',maker:'HONDA',pending:'false',result:'許可済み'},
   {host:'own',member:'S-02',name:'営業 花子',role:'営業',gender:'未登録',kind:'none',search:'営業',result:'希望なし'}
 ].map(dataset=>({dataset}))
 const query={host:'company:テスト工業',member:'ＥＮＧ００００',name:'ト会員ａ',gender:'女性',job:'社内SE',maker:'ｈｏｎ',kind:'car'}
 assert.ok(matchesVehicle(rows[1].dataset,query))
 assert.ok(matchesVehicle(rows[1].dataset,{job:'エンジニア'}))
 assert.ok(matchesVehicle(rows[2].dataset,{gender:'未登録',kind:'none'}))
 for(const key of Object.keys(query))assert.equal(matchesVehicle(rows[1].dataset,{...query,[key]:'不一致'}),false,key)
 const fields=Object.keys(query).map(vrKey=>({dataset:{vrKey},value:''}))
 const nodes=Object.fromEntries(['search','permit','category','empty','count','total','reset'].map(k=>['[data-vr-'+k+']',{value:''}]))
 const form={querySelector:k=>['[data-vr-permit]','[data-vr-category]','[data-vr-search]'].includes(k)?null:nodes[k],querySelectorAll:()=>rows}
 const rail={querySelector:k=>k==='[data-vr-search]'?null:nodes[k],querySelectorAll:()=>fields}
 bindRegister(form,()=>assert.fail('検索で判定を保存しない'),rail)
 const count=nodes['[data-vr-count]']
 assert.equal(count.textContent,'2 名 / 3 件')
 const host=fields.find(el=>el.dataset.vrKey==='host')
 host.value='own'
 host.onchange()
 assert.equal(count.textContent,'1 名 / 1 件')
 assert.deepEqual(rows.map(x=>x.hidden),[true,true,false])
 nodes['[data-vr-reset]'].onclick()
 assert.equal(host.value,'')
 assert.equal(count.textContent,'2 名 / 3 件')
 for(const field of fields)field.value=query[field.dataset.vrKey]
 fields[0].oninput()
 assert.deepEqual(rows.map(x=>x.hidden),[true,false,true])
 assert.equal(count.textContent,'1 名 / 1 件')
 nodes['[data-vr-permit]'].value='自社の判定待ち'
 nodes['[data-vr-permit]'].onchange()
 assert.equal(nodes['[data-vr-empty]'].hidden,false)
 nodes['[data-vr-reset]'].onclick()
 assert.equal(count.textContent,'2 名 / 3 件')
 fields.find(el=>el.dataset.vrKey==='maker').value='honda'
 fields.find(el=>el.dataset.vrKey==='kind').value='bicycle'
 fields[0].onchange()
 assert.equal(count.textContent,'0 名 / 0 件')
 nodes['[data-vr-reset]'].onclick()
 assert.equal(nodes['[data-vr-permit]'].value,'')
 nodes['[data-vr-permit]'].value='許可済み'
 nodes['[data-vr-permit]'].onchange()
 assert.equal(count.textContent,'1 名 / 1 件')
 nodes['[data-vr-reset]'].onclick()
 const category=nodes['[data-vr-category]']
 category.value='parking'
 category.onchange()
 assert.deepEqual(rows.map(x=>x.hidden),[false,true,true])
 nodes['[data-vr-permit]'].value='許可済み'
 nodes['[data-vr-permit]'].onchange()
 assert.equal(count.textContent,'0 名 / 0 件')
 category.value='vehicle'
 category.onchange()
 assert.equal(count.textContent,'1 名 / 1 件')
 nodes['[data-vr-reset]'].onclick()
 assert.equal(category.value,'')
 assert.equal(count.textContent,'2 名 / 3 件')
})

test('派遣先の派遣元企業名は会員番号の上に1つだけ表示し、社名をまとめてフリーランスと未登録を区別する',()=>{
 const options=people=>registerFilters(people,true).match(/<label>派遣元企業名\s*<select data-vr-key="provider">([^]*?)<\/select><\/label>\s*<label>会員番号/)[1]
 assert.equal(options([]),'<option value="">すべて</option><option value="freelance">フリーランス</option>')
 const people=['会社Ｂ','会社Ａ','会社Ａ','会社 A','',null,'試験"社<支店>'].map((providerName,i)=>({
   providerName,freelance:providerName===null,role:'エンジニア',number:'会員'+i,name:'テスト'+i,
   requests:[{application:'ID'+i,title:'車',id:'car',result:'申請中',client:'申請中',provider:'対象外',hasClient:true}]
 }))
 const list=options(people)
 assert.equal(list.match(/<option /g).length,6)
 assert.equal(registerFilters(people,true).match(/data-vr-key="provider"/g).length,1)
 assert.doesNotMatch(registerFilters(people,false),/data-vr-key="provider"/)
 assert.match(list,/試験&quot;社&lt;支店&gt;/)
 assert.match(list,/<option value="freelance">フリーランス<\/option><option value="unknown">未登録<\/option>/)
 const html=engineerPage('vehicleInbox',{me:{desk:'client'},organization:{name:'通勤先'},vehicleInbox:people})
 assert.doesNotMatch(html,/data-vr-key="provider"/)
 const keys=[...html.matchAll(/data-provider="([^"]*)"/g)].map(m=>m[1])
 assert.deepEqual(keys.slice(0,6),['company:会社b','company:会社a','company:会社a','company:会社a','unknown','freelance'])
 for(const key of keys)assert.ok(list.includes('value="'+key+'"'))
 assert.ok(matchesVehicle({provider:keys[5]},{provider:'freelance'}))
 assert.ok(!matchesVehicle({provider:keys[4]},{provider:'freelance'}))
 assert.ok(!matchesVehicle({provider:keys[0]},{provider:keys[1]}))
})

test('派遣先担当者の9条件を組み合わせて解除でき、遅い検索応答で上書きしない',async()=>{
 const nodes=Object.fromEntries(['permit','category','total','reset'].map(k=>['[data-vr-'+k+']',{value:''}]))
 const count={},empty={}
 const base={provider:'company:会社a',member:'ENG-000001',name:'清水 太郎',role:'エンジニア',job:'社内SE',kind:'car',maker:'TOYOTA',pending:'true',result:'申請中',category:'parking'}
 const rows=[{}, {category:'vehicle'}, {kind:'moped'}, {result:'許可済み',pending:'false'}, {maker:'HONDA'}, {name:'加藤'}, {member:'ENG-000002'}, {job:'開発'}, {}, {provider:'company:会社b'}, {provider:'freelance',member:'FRE-000001'}]
    .map((changes,i)=>({dataset:{...base,...changes,request:String(i)}}))
 const form={querySelector:k=>({'[data-vr-count]':count,'[data-vr-empty]':empty})[k],querySelectorAll:()=>rows}
 const q={provider:'company:会社a',member:'ＥＮＧ０００００１',name:'清水太',job:'社内SE',maker:'ｔｏｙ',kind:'car',gender:'回答しない'}
 const fields=Object.keys(q).map(vrKey=>({dataset:{vrKey},value:''}))
 const rail={querySelector:k=>nodes[k],querySelectorAll:()=>fields}
 let resolve
 const lookup=gender=>new Promise(done=>{resolve=done})
 bindRegister(form,()=>assert.fail('検索では判定しない'),rail,lookup)
 assert.equal(count.textContent,'3 名 / 11 件')
 const provider=fields.find(el=>el.dataset.vrKey==='provider')
 provider.value='freelance'
 provider.onchange()
 assert.deepEqual(rows.filter(r=>!r.hidden).map(r=>r.dataset.request),['10'])
 assert.equal(count.textContent,'1 名 / 1 件')
 nodes['[data-vr-category]'].value='vehicle'
 nodes['[data-vr-category]'].onchange()
 assert.equal(count.textContent,'0 名 / 0 件')
 nodes['[data-vr-reset]'].onclick()
 assert.equal(provider.value,'')
 assert.equal(count.textContent,'3 名 / 11 件')
 for(const el of fields)el.value=q[el.dataset.vrKey]
 nodes['[data-vr-permit]'].value='自社の判定待ち'
 nodes['[data-vr-category]'].value='parking'
 fields[0].oninput()
 assert.equal(count.textContent,'検索中…')
 resolve(new Set(['0','1','2','3','4','5','6','7','9','10']))
 await Promise.resolve()
 assert.deepEqual(rows.filter(r=>!r.hidden).map(r=>r.dataset.request),['0'])
 assert.equal(count.textContent,'1 名 / 1 件')
 fields.at(-1).value='女性'
 fields.at(-1).onchange()
 nodes['[data-vr-reset]'].onclick()
 resolve(new Set())
 await Promise.resolve()
 assert.equal(count.textContent,'3 名 / 11 件')
 assert.ok(fields.every(n=>!n.value))
 assert.ok(Object.values(nodes).every(n=>!n.value))
})

test('乗り物の利用設定で各社・各種類の駐輪駐車場所と申請要否を分け、本人に反映する',async t=>{
 const {policyInput}=await import('../public/vehicles.js')
 const call=trial(t),boss=desk('boss'),client=desk('client')
 const w=await call(boss),before=engineerPage('vehiclePolicy',w)
 assert.match(before,/通勤の可否<\/th><th scope="col">利用できる駐輪場・駐車場<\/th><th scope="col">駐輪・駐車の許可申請/)
 assert.equal((before.match(/data-lot-permit hidden disabled/g)||[]).length,4)
 const controls={'0-carWork':'可','0-bicycleWork':'可','0-motorcycleWork':'未設定','0-mopedWork':'不可',
   '0-carLot':'あり','0-carLotName':' 第1駐車場<東> ','0-carLotPermit':'必要',
   '0-bicycleLot':'あり','0-bicycleLotName':'南門','0-bicycleLotPermit':'不要',
   '0-motorcycleLot':'なし','0-motorcycleLotName':'削除予定','0-motorcycleLotPermit':'必要',
   '0-mopedLot':'未設定'}
 const data=policyInput(w.vehiclePolicy,controls)
 await call(boss,'vehiclePolicy','',data)
 const provider=await call(desk('agency'))
 const html=engineerPage('vehiclePolicy',provider)
 assert.match(html,/第1駐車場&lt;東&gt;/)
 assert.doesNotMatch(html,/削除予定|<東>/)
 assert.match(html,/name="0-carLotPermit" value="必要" checked/)
 assert.match(html,/name="0-bicycleLotPermit" value="不要" checked/)
 assert.match(html,/data-lot-hint>対象外/)
 const host=(await call(ownDesk)).engineer.travelRules.host
 const ready=await call(client,'companyInfo','',{name:host,sectors:[],services:[]})
 const clientData=policyInput(ready.vehiclePolicy,{...controls,'0-carLotName':'南駐車場','0-carLotPermit':'不要','0-bicycleLot':'なし'})
 await call(client,'vehiclePolicy','',clientData)
 const e=await call(ownDesk),rules=e.engineer.travelRules
 assert.deepEqual(rules.provider.parking,{car:{state:'あり',name:'第1駐車場<東>',permit:'必要'},bicycle:{state:'あり',name:'南門',permit:'不要'},motorcycle:{state:'なし'}})
 assert.deepEqual(rules.client.parking.car,{state:'あり',name:'南駐車場',permit:'不要'})
 assert.equal(rules.client.bicycleWork,'可')
 assert.deepEqual(rules.client.parking.bicycle,{state:'なし'})
 const page=engineerPage('vehicles',e)
 for(const word of ['第1駐車場&lt;東&gt;','南駐車場','駐輪・駐車申請　必要','駐輪・駐車申請　不要','駐輪場なし'])assert.ok(page.includes(word),word)
 assert.doesNotMatch(engineerPage('vehicles',await call(desk('engineer','e:E02'))),/南駐車場/)
 assert.match(engineerPage('vehicles',await call(repA)),/第1駐車場&lt;東&gt;/)
 const legacy=structuredClone(data)
 delete legacy.companies[0].rules.parking
 assert.deepEqual((await call(boss,'vehiclePolicy','',legacy)).vehiclePolicy.companies[0].rules.parking,rules.provider.parking)
 for(const car of [{state:'不明'},{state:'あり',name:'a'.repeat(121)},{state:'あり',permit:'許可済み'}]){
   const invalid=structuredClone(data)
   invalid.companies[0].rules.parking.car=car
   await call(boss,'vehiclePolicy','',invalid,400)
 }
 await call(ownDesk,'vehiclePolicy','',data,403)
 await call(client,'vehiclePolicy','',data,403)
 const cleared=policyInput(w.vehiclePolicy,{...controls,'0-carLot':'なし','0-bicycleLot':'未設定'})
 const after=await call(boss,'vehiclePolicy','',cleared)
 assert.deepEqual(after.vehiclePolicy.companies[0].rules.parking,{car:{state:'なし'},motorcycle:{state:'なし'}})
 assert.equal((await call(ownDesk)).engineer.travelRules.client.parking.car.name,'南駐車場')
})

test('駐輪・駐車の場所の切替で入力欄と許可申請を連動する',async()=>{
 const {syncParking}=await import('../public/vehicles.js')
 const controls=[{},{}],choice={},hint={}
 const row={querySelector:q=>q==='[data-lot-hint]'?hint:choice,querySelectorAll:()=>controls}
 for(const state of ['未設定','あり','なし','あり']){
   choice.value=state
   syncParking(row)
   assert.equal(hint.hidden,state==='あり')
   if(state==='なし')assert.equal(hint.textContent,'対象外')
   for(const el of controls)assert.deepEqual(el,{hidden:state!=='あり',disabled:state!=='あり'})
 }
})

const lotRequired=name=>({state:'あり',name,permit:'必要'})
async function setLots(call,role,parking){
 const {scope,companies}= (await call(role)).vehiclePolicy
 const rules={carWork:'可',bicycleWork:'可',motorcycleWork:'可',mopedWork:'可',parking}
 return call(role,'vehiclePolicy','',{scope,companies:[{company:companies[0].company,rules}]})
}
test('駐輪許可は車両・申請種別・判定者別に保存し、両社の判定と再申請を本人と管理票に反映する',async t=>{
 const call=trial(t),client=desk('client'),boss=desk('boss')
 const host=(await call(ownDesk)).engineer.travelRules.host
 await call(client,'companyInfo','',{name:host,sectors:[],services:[]})
 await setLots(call,boss,{bicycle:lotRequired('本社西口')})
 await setLots(call,client,{bicycle:lotRequired('工場<北>')})
 const vehicles={carWork:true,bicycleWork:true,bicycleRegistration:'車両1',extraBicycles:[{bicycleRegistration:'車両2'}]}
 const apply={kind:'bicycle',index:1,vehicles}
 await call(ownDesk,'engineerSection','vehicles',vehicles)
 const html=engineerPage('vehicles',await call(ownDesk))
 assert.equal((html.match(/data-apply-parking=/g)||[]).length,2)
 assert.equal((html.match(/data-apply-vehicle=/g)||[]).length,3)
 assert.match(html,/data-apply-parking="bicycle" data-index="1"/)
 assert.match(html,/駐輪・駐車許可申請/)
 assert.match(html,/工場&lt;北&gt;/)
 const first=await call(ownDesk,'parkingApply','',apply)
 const parking=first.vehiclePermits[2].parking
 assert.equal(first.vehiclePermits[0].parking,null)
 assert.equal(first.vehiclePermits[1].parking.result,'未申請')
 assert.equal(first.vehiclePermits[2].result,'未申請')
 assert.equal(parking.provider,'申請中')
 assert.equal(parking.client,'申請中')
 assert.equal(parking.applied,today)
 await call(ownDesk,'parkingApply','',apply,409)
 const inbox=(await call(client)).vehicleInbox
 assert.equal(inbox[0].requests.length,1)
 assert.equal(inbox[0].requests[0].category,'parking')
 assert.doesNotMatch(JSON.stringify(inbox),/本社西口|車両1|driving|gender|liability|voluntary/)
 const both=await call(ownDesk,'vehicleApply','',apply)
 const commute=both.vehiclePermits[2].application
 assert.notEqual(commute,parking.application)
 assert.deepEqual(both.vehiclePermits[2].parking,parking)
 const approve={application:parking.application,decision:'許可'}
 const manager=await call(boss)
 const rows=manager.vehicleRegister.flatMap(registerRows).filter(r=>r.number==='車両2')
 assert.equal(rows.length,2)
 assert.equal(rows[1].category,'parking')
 assert.equal(rows[1].providerLot,'本社西口')
 for(const page of [engineerPage('vehicleRegister',manager),engineerPage('vehicleInbox',await call(client))]){
   assert.match(page,/data-category="parking"/)
   assert.ok(page.includes('data-review="parking" data-application="'+parking.application+'"'))
   assert.ok(page.includes('data-review="vehicle" data-application="'+commute+'"'))
   assert.match(page,/data-decision="不許可" data-review="parking"/)
 }
 for(const role of [desk('agency'),desk('hr'),ownDesk,repA,desk('freelance')])await call(role,'parkingDecide','',approve,403)
 await call(boss,'parkingDecide','',{...approve,side:'client'},403)
 await call(boss,'parkingDecide','',{...approve,application:commute},403)
 await call(boss,'vehicleDecide','',approve,403)
 await call(client,'companyInfo','',{name:'無関係企業',sectors:[],services:[]})
 assert.deepEqual((await call(client)).vehicleInbox,[])
 await call(client,'parkingDecide','',approve,403)
 await call(client,'companyInfo','',{name:host,sectors:[],services:[]})
 await call(client,'parkingDecide','',approve)
 await call(client,'parkingDecide','',approve,409)
 const middle=(await call(ownDesk)).vehiclePermits[2]
 assert.equal(middle.parking.result,'申請中')
 assert.equal(middle.parking.clientDate,today)
 assert.equal(middle.client,'申請中')
 await call(boss,'parkingDecide','',{...approve,decision:'不許可'})
 const refused=await call(ownDesk)
 assert.equal(refused.vehiclePermits[2].parking.result,'不許可')
 assert.match(engineerPage('vehicles',refused),/駐輪・駐車許可を再申請/)
 const retry=(await call(ownDesk,'parkingApply','',apply)).vehiclePermits[2].parking
 assert.equal(retry.client,'許可済み')
 assert.equal(retry.provider,'申請中')
 await call(boss,'parkingDecide','',approve,403)
 const done=await call(boss,'parkingDecide','',{...approve,application:retry.application})
 const saved=done.vehicleRegister.flatMap(m=>m.requests).find(r=>r.number==='車両2')
 assert.equal(saved.parking.result,'許可済み')
 assert.equal(saved.result,'申請中')
 await call(client,'vehicleDecide','',{application:commute,decision:'不許可'})
 const final=(await call(ownDesk)).vehiclePermits[2]
 assert.equal(final.result,'不許可')
 assert.equal(final.parking.result,'許可済み')
 const bike=(await call(ownDesk)).engineer.vehicles.extraBicycles[0]
 await call(ownDesk,'engineerSection','vehicles',{bicycleWork:true,...bike})
 assert.equal((await call(ownDesk)).vehiclePermits[0].parking.result,'許可済み')
 await call(ownDesk,'engineerSection','vehicles',{bicycleWork:true,...bike,bicycleRegistration:'買い替え'})
 assert.equal((await call(ownDesk)).vehiclePermits[0].parking.result,'未申請')
})

test('営業の駐車許可は申請を必要とする会社に限り、自社・派遣先・対象外を区別する',async t=>{
 const call=trial(t),client=desk('client'),boss=desk('boss')
 const host=(await call(repA)).salesVehicle.travelRules.choices[0].name
 await call(client,'companyInfo','',{name:host,sectors:[],services:[]})
 await setLots(call,client,{car:lotRequired('南駐車場')})
 await setLots(call,boss,{moped:lotRequired('本社二輪区画'),motorcycle:{state:'あり',permit:'不要'}})
 const vehicles={salesHost:host,carWork:true,carPlate:'営業車1',mopedWork:true,motorcycleWork:true}
 const apply={vehicles,kind:'car',index:0}
 for(const role of [client,boss,desk('hr')])await call(role,'parkingApply','',apply,403)
 await call(repA,'parkingApply','',{...apply,kind:'motorcycle'},400)
 await call(repA,'parkingApply','',{...apply,index:2},400)
 assert.deepEqual((await call(repA)).salesVehicle.vehicles,{})
 const w=await call(repA,'parkingApply','',apply)
 assert.equal(w.vehiclePermits[0].parking.provider,'対象外')
 assert.equal(w.vehiclePermits[0].parking.client,'申請中')
 const html=engineerPage('vehicles',w)
 assert.match(html,/data-apply-parking="moped"/)
 assert.doesNotMatch(html,/data-apply-parking="motorcycle"/)
 const decision={application:w.vehiclePermits[0].parking.application,decision:'許可'}
 await call(boss,'parkingDecide','',decision,403)
 await call(client,'parkingDecide','',decision)
 assert.equal((await call(repA)).vehiclePermits[0].parking.result,'許可済み')
 const moped=await call(repA,'parkingApply','',{...apply,kind:'moped'})
 const local={application:moped.vehiclePermits[2].parking.application,decision:'許可'}
 assert.equal(moped.vehiclePermits[2].parking.client,'対象外')
 assert.equal((await call(client)).vehicleInbox[0].requests.length,1)
 await call(client,'parkingDecide','',local,403)
 await call(boss,'parkingDecide','',local)
 assert.equal((await call(repA)).vehiclePermits[2].parking.result,'許可済み')
 const branch=await call(repA,'engineerSection','vehicles',{...vehicles,salesHost:''})
 assert.equal(branch.salesVehicle.travelRules.host,'')
 assert.equal(branch.vehiclePermits[0].parking,null)
 assert.equal(branch.vehiclePermits[2].parking.result,'未申請')
 assert.deepEqual((await call(client)).vehicleInbox,[])
 const self=await call(repA,'parkingApply','',{vehicles:{mopedWork:true},kind:'moped',index:0})
 await call(boss,'parkingDecide','',{application:self.vehiclePermits[0].parking.application,decision:'不許可'})
 assert.equal((await call(repA)).vehiclePermits[0].parking.result,'不許可')
})

test('駐車場変更で旧判定を解除し、通勤許可と他の駐車場は維持する',async t=>{
 const call=trial(t),boss=desk('boss')
 const rules={car:lotRequired('第1駐車場'),motorcycle:lotRequired('東門')}
 const vehicles={carWork:true,motorcycleWork:true}
 const apply={vehicles,kind:'car',index:0}
 await setLots(call,boss,rules)
 const own=await call(repA,'parkingApply','',apply)
 const old=own.vehiclePermits[0].parking.application
 const motor=(await call(repA,'parkingApply','',{...apply,kind:'motorcycle'})).vehiclePermits[1].parking.application
 const commute=(await call(repA,'vehicleApply','',apply)).vehiclePermits[0].application
 await call(boss,'vehicleDecide','',{application:commute,decision:'許可'})
 await setLots(call,boss,{...rules,car:lotRequired('第2駐車場')})
 await call(boss,'parkingDecide','',{application:old,decision:'許可'},403)
 await setLots(call,boss,rules)
 const after=await call(repA)
 assert.equal(after.vehiclePermits[0].parking.result,'未申請')
 assert.equal(after.vehiclePermits[1].parking.application,motor)
 assert.equal(after.vehiclePermits[0].result,'許可済み')
 await setLots(call,boss,{})
 assert.doesNotMatch(engineerPage('vehicles',await call(repA)),/data-apply-parking/)
 await call(repA,'parkingApply','',apply,400)
})

test('フリーランスは車両を本人用に保存し、通勤先へ申請した車両だけを開示する',async t=>{
 const call=trial(t),free=desk('freelance'),boss=desk('boss'),client=desk('client')
 const company=name=>call(client,'companyInfo','',{name,sectors:[],services:[]})
 const vehicles={carWork:true,carPlate:'個人専用',extraCars:[{carPlate:'通勤用',carMaker:'試験車',carLengthMm:4400}]}
 const send=(action,values,code=200)=>call(free,action,'',{kind:'car',index:1,vehicles:values},code)
 await company('契約先Ａ')
 await setLots(call,boss,{car:lotRequired('対象外駐車場')})
 await setLots(call,client,{car:lotRequired('客先駐車場')})
 await call(free,'license','',{name:'普通自動車第一種運転免許',term:'期限あり',until:'2030-03-14'})
 const mine=await call(free,'engineerSection','vehicles',vehicles)
 const view=engineerPage('vehicles',mine)
 assert.match(view,/2030\/03\/14（木）/)
 assert.match(view,/申請先未選択/)
 assert.doesNotMatch(view,/data-apply-vehicle|対象外駐車場|自社拠点/)
 assert.equal(mine.freelanceVehicle.vehicles.extraCars[0].carLengthMm,4400)
 await send('vehicleApply',vehicles,400)
 await send('vehicleApply',{...vehicles,salesHost:'別会社'},400)
 const selected={...vehicles,salesHost:'契約先Ａ'}
 const saved=await call(free,'engineerSection','vehicles',selected)
 assert.deepEqual((await call(client)).vehicleInbox,[])
 const form=engineerPage('vehicles',saved)
 assert.match(form,/data-apply-vehicle="car" data-index="1"/)
 assert.match(form,/data-apply-parking="car" data-index="1"/)
 assert.match(form,/客先駐車場/)
 assert.match(form,/利用可</)
 assert.doesNotMatch(form,/対象外駐車場/)
 const applied=await send('vehicleApply',selected)
 const commute=applied.vehiclePermits[1]
 assert.equal(commute.provider,'対象外')
 assert.equal(commute.client,'申請中')
 assert.equal(applied.vehiclePermits[0].result,'未申請')
 const parked=await send('parkingApply',applied.freelanceVehicle.vehicles)
 const lot=parked.vehiclePermits[1].parking
 assert.equal(lot.provider,'対象外')
 assert.equal(lot.client,'申請中')
 assert.notEqual(lot.application,commute.application)
 const inbox=await call(client)
 assert.equal(inbox.vehicleInbox.length,1)
 const [member]=inbox.vehicleInbox
 assert.equal(member.requests.length,2)
 assert.equal(member.providerName,'')
 assert.ok(member.freelance)
 assert.doesNotMatch(JSON.stringify(member),/個人専用|普通自動車|2030-03-14|gender/)
 assert.equal(engineerPage('vehicleInbox',inbox).split('なし（フリーランス）').length,3)
 const manager=await call(boss)
 assert.doesNotMatch(JSON.stringify(manager.vehicleRegister),/個人専用|通勤用|試験車|FRE-/)
 assert.equal(manager.freelanceVehicle,undefined)
 for(const [action,review,decision] of [['vehicleDecide',commute,'許可'],['parkingDecide',lot,'不許可']]){
   const data={application:review.application,decision}
   await call(boss,action,'',data,403)
   await call(client,action,'',data)
 }
 await setLots(call,boss,{car:lotRequired('本社新設駐車場')})
 const reviewed=(await call(free)).vehiclePermits[1]
 assert.equal(reviewed.result,'許可済み')
 assert.equal(reviewed.parking.result,'不許可')
 assert.deepEqual((await company('契約先Ｂ')).vehicleInbox,[])
 await call(client,'vehicleDecide','',{application:commute.application,decision:'許可'},403)
 const last=await call(free)
 assert.equal(last.freelanceVehicle.vehicles.salesHost,'')
 assert.equal(last.vehiclePermits[1].result,'未申請')
})

test('本人基本情報の生年月日の直下で性別を選択・保存し、本人以外の名簿や申請情報には転記しない',async t=>{
 const call=trial(t),free=desk('freelance')
 const original=(await call('hr')).register.E01
 const values=['男性','女性','否回答']
 const checked=html=>[...html.matchAll(/name="gender" value="([^"]+)" checked/g)].map(m=>m[1])
 for(const role of [ownDesk,free]){
   const basic=data=>role===free?data.freelanceBasic:data.engineer.basic
   const start=await call(role)
   const html=engineerPage('basic',start)
   assert.match(html,/name="birth"[^>]*><\/label>\s*<div class="eg-line eg-gender" role="radiogroup"/)
   assert.deepEqual([...html.matchAll(/type="radio" name="gender" value="([^"]+)"/g)].map(m=>m[1]),values)
   assert.deepEqual(checked(html),[])
   const profile={...basic(start),birth:'1991-09-03'}
   for(const gender of values){
     const draft={...profile,gender}
     assert.deepEqual(checked(engineerPage('basic',start,null,draft)),[gender])
     await call(role,'engineerSection','basic',draft)
     const data=await call(role)
     assert.equal(basic(data).gender,gender)
     assert.equal(basic(data).birth,profile.birth)
     assert.deepEqual(checked(engineerPage('basic',data)),[gender])
   }
   await call(role,'engineerSection','basic',{...profile,gender:'不正な選択肢'},400)
   await call(role,'engineerSection','basic',{...profile,birth:'2000-02-30'},400)
   await call(role,'engineerSection','basic',{...profile,birth:day(today,1)},400)
 }
 assert.deepEqual((await call('hr')).register.E01,original)
 for(const role of [desk('boss'),desk('sales'),desk('client'),desk('engineer','e:E02')]){
   assert.doesNotMatch(JSON.stringify(await call(role)),/1991-09-03|否回答/)
 }
})

test('車両の追加情報と月間交通費を検算し、空欄と補償内容を区別する',async t=>{
 const {commuteCost}=await import('../public/vehicle-model.js')
 const call=trial(t),v={carWork:true,carDistance:'１２．５',carDays:'20',carFuelPrice:'180',carMileage:15,
   carToll:150,carOtherCost:700,carParking:'必要',carDashcam:'あり',carOwner:'父母',carEtc:'なし',
   carBodyLimit:'無制限',carPropertyLimit:'5000',carInspectionUntil:end,bicycleWork:true,bicycleCycleInsurance:'加入済み',bicycleCycleUntil:today}
 const s=await call(ownDesk,'engineerSection','vehicles',v)
 const saved=s.engineer.vehicles
 assert.equal(saved.carDistance,12.5)
 assert.equal(saved.carBodyLimit,'無制限')
 assert.equal(saved.bicycleCycleInsurance,'加入済み')
 assert.deepEqual(commuteCost(saved,'car',{state:'あり',fee:6800,share:3000}),{km:500,fuel:6000,toll:6000,parking:3800,other:700,total:16500})
 assert.equal(commuteCost({...saved,carMileage:''},'car').total,null)
 assert.equal(commuteCost({bicycleDistance:'3',bicycleDays:10},'bicycle').km,60)
 for(const bad of [{carDays:32},{carFuelPrice:-1},{carMileage:0},{carUse:'代車'},{carInspectionUntil:'2027-02-29'},{carBodyLimit:'不明'},{bicycleCycleInsurance:'該当なし'}])
   await call(ownDesk,'engineerSection','vehicles',{...v,...bad},400)
 assert.match(engineerPage('vehicles',s),/name="carOwner"/)
})

test('更新のお知らせは90・60・30日、当日、期限切れで変化し、本人が既読にできる',async t=>{
 const call=trial(t)
 const v={carWork:true,carInspectionUntil:day(today,90),carLiabilityUntil:day(today,60),carVoluntaryUntil:day(today,30),bicycleWork:true,bicycleCycleUntil:today}
 await call(ownDesk,'license','',{name:'普通自動車第一種運転免許',term:'期限あり',until:day(today,-1)})
 const s=await call(ownDesk,'engineerSection','vehicles',v)
 assert.deepEqual(s.vehicleOps.alerts.map(a=>a.stage),[-1,0,30,60,90])
 const mail=s.messages.find(x=>x.title.includes('車検'))
 assert.ok(!mail.read)
 assert.ok((await call(ownDesk,'read',mail.thread)).messages.find(x=>x.id===mail.id).read)
 assert.equal((await call(userD)).messages.some(x=>x.id===mail.id),false)
 const renewed=await call(ownDesk,'engineerSection','vehicles',{...v,carInspectionUntil:day(today,120)})
 assert.equal(renewed.messages.some(x=>x.title.includes('車検')),false)
})

test('代車は期間を指定して申請し、差し戻し・再申請・取消と停止解除を記録する',async t=>{
 const call=trial(t),boss=desk('boss'),client=desk('client')
 await call(client,'companyInfo','',{name:(await call(ownDesk)).engineer.travelRules.host,sectors:[],services:[]})
 const v={carWork:true,carUse:'代車',carFrom:today,carThrough:end,carModel:'代車試験'}
 const submit=(vehicles,code=200)=>call(ownDesk,'vehicleApply','',{vehicles,kind:'car',index:0},code)
 await submit({...v,carFrom:day(today,-2),carThrough:day(today,-1)},400)
 const sent=await submit(v)
 assert.match(engineerPage('vehicleRegister',await call(boss)),/代車試験/)
 const old=sent.vehiclePermits[0].application
 await call(boss,'vehicleDecide','',{application:old,decision:'差し戻し'},400)
 await call(boss,'vehicleDecide','',{application:old,decision:'差し戻し',reason:'期間の再確認'})
 assert.match(engineerPage('vehicles',await call(ownDesk)),/期間の再確認/)
 const retry=await submit(v),app=retry.vehiclePermits[0].application
 const decide=(role,decision,reason='')=>call(role,'vehicleDecide','',{application:app,decision,reason})
 assert.notEqual(app,old)
 await decide(boss,'許可')
 await decide(client,'許可')
 await decide(client,'利用停止','整備中')
 await submit(v,409)
 await decide(client,'停止解除','完了')
 assert.equal((await call(ownDesk)).vehiclePermits[0].result,'許可済み')
 await decide(boss,'取消','返却')
 const final=(await call(ownDesk)).vehiclePermits[0]
 assert.equal(final.result,'取消')
 assert.deepEqual(final.history.map(x=>x.action),['申請','差し戻し','再申請','許可','許可','利用停止','停止解除','取消'])
})

test('フリーランスの複数契約は車両単位で照合し、終了した契約だけ解除する',async t=>{
 const call=trial(t),free=desk('freelance'),client=desk('client')
 await call(client,'companyInfo','',{name:'契約先Ａ',services:[],sectors:[]})
 const add=company=>call(free,'veContract','',{company,start:today,end})
 const a=(await add('契約先Ａ')).vehicleOps.contracts[0],b=(await add('契約先Ｂ')).vehicleOps.contracts[0]
 const v={carWork:true,carModel:'Ａ用',carContract:a.id,extraCars:[{carModel:'Ｂ用',carContract:b.id}]}
 const send=index=>call(free,'vehicleApply','',{vehicles:v,kind:'car',index})
 const application=(await send(0)).vehiclePermits[0].application
 await send(1)
 const inbox=await call(client,'vehicleDecide','',{application,decision:'許可'})
 assert.equal(inbox.vehicleInbox[0].requests.length,1)
 assert.doesNotMatch(JSON.stringify(inbox),/Ｂ用/)
 await call(ownDesk,'veContract',a.id,{},403)
 const s=await call(free,'veContract',a.id)
 assert.deepEqual(s.vehiclePermits.map(x=>x.result),['期限終了','申請中'])
 await call(free,'vehicleApply','',{vehicles:v,kind:'car',index:0},400)
 assert.match(engineerPage('vehicles',s),/契約先・期間/)
})

test('人事の原本と保険確認、営業の担当者限定督促、事故・違反の受付と回答',async t=>{
 const call=trial(t),boss=desk('boss'),hr=desk('hr'),client=desk('client')
 await call(ownDesk,'license','',{name:'普通自動車第一種運転免許',term:'期限あり',until:end})
 const v={carWork:true,carLiabilityUntil:end,carPlate:'社内非表示'}
 const own=await call(ownDesk,'engineerSection','vehicles',v)
 const hrdata=await call(hr),m=hrdata.vehicleOps.checks[0]
 const unit=m.units[0].unit
 assert.doesNotMatch(JSON.stringify(hrdata),/社内非表示/)
 assert.match(engineerPage('vehicleChecks',hrdata),/原本/)
 await call(boss,'veCheck',m.number,{unit,state:'確認済み'},403)
 await call(hr,'veCheck',m.number,{state:'確認済み'})
 await call(hr,'veCheck',m.number,{unit,state:'確認済み'})
 assert.equal((await call(boss)).vehicleOps.checks[0].units[0].check.state,'確認済み')
 await call(ownDesk,'engineerSection','vehicles',{...v,carLiabilityUntil:day(today,200)})
 const fresh=(await call(hr)).vehicleOps.checks[0]
 assert.equal(fresh.units[0].check,null)
 assert.equal(fresh.check.state,'確認済み')
 const sales=await call(repA)
 assert.ok(sales.vehicleOps.team.some(x=>x.number===m.number))
 assert.match(engineerPage('vehicles',sales),/未申請者のみ/)
 const reminder={kind:'通勤・駐車申請',note:'通勤希望を確認'}
 await call(desk('sales','s:1'),'veRemind',m.number,reminder,403)
 await call(repA,'veRemind',m.number,reminder)
 assert.ok((await call(ownDesk)).messages.some(x=>x.body===reminder.note))
 const report={unit,kind:'交通事故',date:today,time:'08:30',place:'正門',details:'操作報告テスト'}
 assert.equal(unit,own.vehiclePermits[0].unit)
 await call(userD,'veReport','',report,403)
 await call(ownDesk,'veReport','',report)
 await call(ownDesk,'veReport','',{...report,kind:'交通違反'})
 assert.doesNotMatch(JSON.stringify(await call(hr)),/操作報告テスト/)
 assert.doesNotMatch(JSON.stringify(await call(client)),/操作報告テスト/)
 const reports=(await call(boss)).vehicleOps.reports
 assert.equal(reports.length,2)
 await call(boss,'veResponse',reports[0].id,{status:'対応中',response:'確認します'})
 assert.match(engineerPage('vehicles',await call(ownDesk)),/確認します/)
})

test('駐車場の上限、空き台数、期間重複、区画番号と入構証の停止を検証する',async t=>{
 const call=trial(t),client=desk('client'),boss=desk('boss')
 const host=(await call(ownDesk)).engineer.travelRules.host
 await call(client,'companyInfo','',{name:host,sectors:[],services:[]})
 const lot={...lotRequired('正門前'),length:4900,width:2000,height:1750,capacity:1,fee:'５０００',share:3000}
 const policy=await setLots(call,client,{car:lot})
 assert.equal(policy.vehiclePolicy.companies[0].rules.parking.car.fee,5000)
 const rules=policy.vehiclePolicy.companies[0].rules
 for(const patch of [{fee:2500},{capacity:0},{height:-1}])
   await call(client,'vehiclePolicy','',{scope:'client',companies:[{company:host,rules:{...rules,parking:{car:{...lot,...patch}}}}]},400)
 let vehicles={carWork:true,carModel:'試験車',carHeightMm:1600,carLengthMm:4600,carWidthMm:1730,
   extraCars:[{carModel:'試験車２',carHeightMm:1550},{carModel:'試験車３',carHeightMm:1900}]}
 const send=async(action,index)=>{
   const saved=await call(ownDesk,action,'',{kind:'car',vehicles,index})
   vehicles=saved.engineer.vehicles
   const v=saved.vehiclePermits[index]
   return (action==='vehicleApply'?v:v.parking).application
 }
 const approve=async index=>{
   const application=await send('vehicleApply',index)
   await call(boss,'vehicleDecide','',{application,decision:'許可'})
   await call(client,'vehicleDecide','',{application,decision:'許可'})
   return application
 }
 const pass={code:'A-1',slot:'P-1',start:today,end}
 const a=await approve(0),b=await approve(1)
 await call(client,'veIssue',a,pass,400)
 for(let i=0;i<3;i++){
   const application=await send('parkingApply',i)
   await call(client,'parkingDecide','',{application,decision:'許可'},i===2?400:200)
 }
 await call(boss,'veIssue',a,pass,403)
 const issued=await call(client,'veIssue',a,pass)
 assert.equal(issued.vehicleOps.lots[0].available,0)
 assert.equal(issued.vehicleOps.passes[0].state,'利用中')
 assert.match(engineerPage('vehicleInbox',issued),/空き 0 ／ 1 台/)
 assert.equal((await call(ownDesk)).vehicleOps.passes[0].slot,'P-1')
 await call(client,'veIssue',b,{...pass,code:'A-2'},400)
 await call(client,'veIssue',b,{...pass,code:'A-2',slot:'P-2'},400)
 const next=await call(client,'veIssue',b,{...pass,start:day(end,1),end:day(end,14)})
 assert.equal(next.vehicleOps.passes[0].state,'予約')
 const stopped=await call(client,'veStop',issued.vehicleOps.passes[0].id,{reason:'一時閉鎖'})
 assert.equal(stopped.vehicleOps.lots[0].available,1)
 const reissued=await call(client,'veIssue',a,pass)
 assert.equal(reissued.vehicleOps.lots[0].available,0)
 await call(boss,'vehicleDecide','',{application:a,decision:'取消',reason:'返却'})
 assert.equal((await call(client)).vehicleOps.lots[0].available,1)
})

const travelPages=(...args)=>engineerPage('commute',...args)+engineerPage('interviewExpense',...args)+engineerPage('monthlyCommute',...args)

test('交通費の各表は未登録でも空の1行を表示し、複数行・料金合計と30行の上限を維持する',async t=>{
 const call=trial(t)
 const {profileSections}=await import('../public/engineer-model.js')
 assert.equal(profileSections('engineer').find(x=>x[0]==='commute')[1],'交通費')
 const page=travelPages(await call(ownDesk))
 assert.match(page,/<h2>交通費<\/h2>/)
 assert.equal((page.match(/<table class="eg-trip"/g)||[]).length,2)
 for(const kind of ['stops','interviewLegs','routes']){
   const tbody=page.split(`<tbody data-segments="${kind}">`)[1].split('</tbody>')[0]
   assert.equal((tbody.match(/<tr /g)||[]).length,1)
   assert.ok(tbody.includes(`name="${kind}-0-`))
   assert.doesNotMatch(tbody,/<input[^>]+ required|<option[^>]+ selected/)
   assert.ok(page.includes(`data-trip-count="${kind}">0 / 30 件`))
 }
 assert.equal((page.match(/<strong>0 円<\/strong>/g)||[]).length,2)
 assert.doesNotMatch(page,/data-trip-empty/)
 assert.doesNotMatch(page,/eg-segment|交通機関・通勤ルート/)
 const stops=Array.from({length:30},(_,i)=>({type:'最寄り駅',name:'<駅>'+i,minutes:15}))
 const routes=[{from:'自宅',to:'駅',km:1,fee:0,minutes:10},{from:'駅',to:'会社',trip:'往復',km:13.6,fee:1100,minutes:48}]
 const full=travelPages(await call(ownDesk,'engineerCommute','',{stops,routes}))
 assert.equal((full.match(/<tr data-segment="stops">/g)||[]).length,30)
 assert.equal((full.match(/<tr data-segment="routes">/g)||[]).length,2)
 assert.match(full,/data-eg="newStop" disabled/)
 assert.match(full,/name="stops-29-name" value="&lt;駅&gt;29"/)
 const foot=full.split('<tfoot data-totals="routes">')[1].split('</tfoot>')[0]
 assert.match(foot,/colspan="6">合計.*14.6 km.*>1,100<\/td>.*>2 区間<\/td>.*>00:58<\/time>/)
 assert.match(full,/aria-label="区間 2を選択"/)
 assert.match(full,/data-eg="deleteRows" data-id="routes"/)
 assert.doesNotMatch(full,/aria-label="区間 2を削除"/)
})

test('運転免許は所属の営業・技術者を1人ずつ集計し、企業画面は自社の集計だけを使う',async t=>{
 const {firmDrivingChart}=await import('../public/driving-chart.js')
 const call=trial(t,{department:'派遣元責任者',organization:'自社テスト'})
 await call(ownDesk,'license','',{name:'普通自動車第一種運転免許',term:'期限あり',until:today})
 await call(ownDesk,'license','',{name:'普通自動二輪免許',term:'期限あり',until:end})
 await call(repA,'engineerSection','vehicles',{driving:[{name:'原動機付自転車免許',term:'未確認'}]})
 await call(userD,'license','',{name:'普通自動車第一種運転免許',term:'期限あり',until:day(today,-1)})
 await call(desk('freelance'),'license','',{name:'普通自動車第一種運転免許',term:'期限あり',until:end})
 const w=await call(desk('boss')),stats=w.drivingStats
 assert.equal(stats.total,w.vehicleRegister.length)
 assert.deepEqual(stats.counts,{valid:1,unknown:1,expired:1,missing:stats.total-3})
 assert.deepEqual(stats.types,{car:1,motorcycle:1,moped:0,other:0})
 assert.match(engineerPage('vehicleRegister',w),/自社社員の運転免許所持割合/)
 const feed='client&board=bulletins&drivingStats=1'
 assert.deepEqual((await call(feed)).drivingStats,stats)
 assert.equal((await call('client&board=bulletins')).drivingStats,undefined)
 assert.equal((await call(feed,undefined,'',{},200,'b')).drivingStats,undefined)
 assert.equal(firmDrivingChart(stats,{name:'他社'}),'')
 const chart=firmDrivingChart(stats,{name:'自社テスト'})
 assert.match(chart,/有効な免許の種類別割合/)
 assert.doesNotMatch(chart,/テスト会員|ENG-|NaN/)
})

test('新規交通機関を押すたびに末尾に1行追加し、途中の行を削除すると入力を保持して詰める',()=>{
 const rows=[],controls={},focus=[]
 const box={rows,get lastElementChild(){return rows.at(-1)},insertAdjacentHTML(where,html){
   assert.equal(where,'beforeend')
   const n=rows.length
   assert.equal((html.match(/<tr /g)||[]).length,1)
   assert.match(html,new RegExp('name="stops-'+n+'-name"'))
   const input={name:'stops-'+n+'-name',value:'',focus:()=>focus.push(n),scrollIntoView(){},setAttribute(){}}
   const row={cells:[{textContent:n+1}],input,get sectionRowIndex(){return rows.indexOf(this)},
     remove(){rows.splice(this.sectionRowIndex,1)},querySelector:q=>q==='[data-duration]'?null:input,querySelectorAll:()=>[input]}
   rows.push(row)
 }}
 const view={matches:()=>true,dataset:{},querySelectorAll:q=>q==='[data-segment="stops"]'?rows:[],querySelector:q=>q==='[data-segments="stops"]'?box:controls[q]??={}}
 bindEngineer({root:{querySelector:()=>view},w:{engineer:{}},tab:'commute'})
 const click=(eg,row)=>view.onclick({target:{closest:()=>({dataset:{eg,id:'stops'},closest:()=>row})}})
 click('newStop')
 rows[0].input.value='梅坪駅'
 click('newStop')
 click('newStop')
 rows[2].input.value='豊田市駅'
 view.oninput({target:rows[2].input})
 assert.deepEqual(focus,[0,1,2])
 assert.equal(controls['[data-trip-count="stops"]'].textContent,'2 / 30 件')
 click('dropSegment',rows[1])
 assert.deepEqual(rows.map(r=>r.input.value),['梅坪駅','豊田市駅'])
 assert.equal(rows[1].input.name,'stops-1-name')
 assert.equal(view.dataset.dirty,'yes')
 click('dropSegment',rows[0])
 click('dropSegment',rows[0])
 assert.equal(rows.length,1)
 assert.equal(rows[0].input.value,'')
 assert.equal(rows[0].input.required,false)
 assert.equal(controls['[data-trip-count="stops"]'].textContent,'0 / 30 件')
})

test('交通費は片道と往復の混在、定期対象外の区間、0円、日数、保存と復元を区別',async t=>{
 const {commuteCost}=await import('../public/engineer-model.js')
 const routes=[{from:'自宅',to:'バス停',by:'徒歩',trip:'片道'},{from:'バス停',to:'駅',trip:'往復',fee:240},{from:'駅',to:'職場',trip:'片道',fee:600,pass:8500}]
 const budget={days:20}
 assert.deepEqual(commuteCost(routes,budget),{day:1080,monthly:21600,withPass:18100,reason:''})
 assert.equal(commuteCost(routes.map(r=>({...r,trip:'片道'})),budget).monthly,16800)
 assert.equal(commuteCost(routes,{days:0}).monthly,0)
 assert.equal(commuteCost(routes,{days:''}).monthly,null)
 assert.equal(commuteCost([{trip:'片道',fee:''}],budget).monthly,null)
 assert.equal(commuteCost([{trip:'往復',fee:0}],budget).monthly,0)
 assert.equal(commuteCost([{trip:'往復',fee:500,pass:9800},{trip:'片道',fee:100,pass:0}],budget).withPass,9800)
 const call=trial(t)
 const payload={stops:[],routes,commuteBudget:budget}
 await call(ownDesk,'engineerCommute','',payload)
 const saved=await call(ownDesk)
 assert.deepEqual(saved.engineer.commuteBudget,budget)
 assert.equal(saved.engineer.routes[2].pass,8500)
 const html=engineerPage('monthlyCommute',saved)
 assert.match(html,/21,600 円.*18,100 円/)
 assert.match(html,/定期利用が月 3,500 円 安くなります/)
 assert.match(html,/name="budget-days" value="20"/)
 assert.match(html,/name="routes-2-pass" value="8500"/)
 await call(ownDesk,'engineerCommute','',{...payload,commuteBudget:{days:32}},400)
 await call(ownDesk,'engineerCommute','',{...payload,routes:[{...routes[2],pass:-1}]},400)
 assert.deepEqual((await call(ownDesk)).engineer.commuteBudget,budget)
})

test('面接の交通費は1回分、通勤は1か月分として別々に計算・保存する',async t=>{
 const {interviewCost,commuteCost,asCommute}=await import('../public/engineer-model.js')
 const legs=[
   {from:'自宅',to:'駅',by:'バス',trip:'片道×2',fee:240},
   {from:'駅',to:'空港',by:'普通電車',trip:'片道×2',fee:340},
   {from:'空港',to:'空港B',by:'飛行機',trip:'往復合計',fee:20000},
   {from:'駅B',to:'駅C',by:'新幹線',trip:'片道のみ',fee:4000},
   {from:'駅C',to:'駅B',by:'新幹線',trip:'片道のみ',fee:5000}
 ]
 assert.deepEqual(interviewCost(legs),{amounts:[480,680,20000,4000,5000],total:30160})
 assert.equal(interviewCost([...legs,{by:'バス',trip:'片道×2',fee:''}]).total,null)
 assert.equal(interviewCost([{trip:'片道のみ',fee:0}]).total,0)
 assert.equal(interviewCost([]).total,0)
 const routes=asCommute(legs)
 assert.equal(commuteCost(routes,{days:1}).monthly,30160)
 const passes=[8000,10000,20000,30000,0]
 routes.forEach((r,i)=>{r.pass=passes[i];r.fee=''})
 assert.deepEqual(commuteCost(routes),{monthly:null,day:null,withPass:68000,reason:''})
 const mixed=[routes[0],{...routes[1],pass:'',fee:300}]
 assert.equal(commuteCost(mixed).withPass,null)
 assert.equal(commuteCost(mixed,{days:20}).withPass,20000)
 assert.equal(commuteCost([...routes,{by:'徒歩'}]).withPass,68000)
 const call=trial(t)
 const visit={client:'<案件先>',branch:'豊田工場',date:'2026-12-28T15:30',sales:'営業 太郎'}
 const data={stops:[],routes,interviewLegs:legs,interviewVisit:visit}
 await call(ownDesk,'engineerCommute','',data)
 const saved=await call(ownDesk)
 const html=travelPages(saved)
 assert.deepEqual(saved.engineer.interviewVisit,visit)
 assert.equal(saved.engineer.interviewLegs.length,5)
 assert.match(html,/<label class="eg-line input-group"><span class="input-group-text">案件先企業名<\/span><input type="text" name="visit-client" value="&lt;案件先&gt;" class="form-control"/)
 assert.match(html,/<label class="eg-line input-group sc-date"><span class="input-group-text">面接日時<\/span><input type="datetime-local" name="visit-date"/)
 assert.doesNotMatch(html,/name="(?:interviewLegs|routes)-\d+-(?:fee|km|minutes|pass)"[^>]*><span class="input-group-text eg-unit">/)
 assert.match(html,/name="visit-date"[^>]*value="2026-12-28T15:30".{1,310}月曜日/)
 assert.match(html,/<h3>合計<\/h3><span>面接1回分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>30,160 円/)
 assert.match(html,/<h3>合計<\/h3><span>通勤1か月分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>68,000 円/)
 assert.match(html,/data-eg="reuseInterview">/)
 for(const invalid of [{interviewLegs:Array(31).fill(legs[0])},{interviewLegs:[{...legs[0],fee:-1}]},{interviewLegs:[{...legs[0],trip:'不明'}]},{interviewVisit:{date:'2026-02-30'}}]){
   await call(ownDesk,'engineerCommute','',{...data,...invalid},400)
 }
 const old=await call(ownDesk,'engineerCommute','',{stops:[],routes:[]})
 assert.deepEqual(old.engineer.interviewLegs,saved.engineer.interviewLegs)
 assert.match(engineerPage('monthlyCommute',old),/data-eg="reuseInterview">/)
 const cleared=await call(ownDesk,'engineerCommute','',{...data,interviewLegs:[]})
 assert.deepEqual(cleared.engineer.interviewLegs,[])
 assert.equal(cleared.engineer.routes[1].pass,10000)
})

test('面接の交通区分を表示・保存し、往復券の旧総額を再保存しても二重にしない',async t=>{
 const call=trial(t)
 const leg={from:'自宅',to:'面接会場',by:'バス',fee:215}
 const data={stops:[],routes:[],interviewLegs:['片道','往復','往復合計'].map(trip=>({...leg,trip}))}
 const saved=await call(ownDesk,'engineerCommute','',data)
 const html=engineerPage('interviewExpense',saved)
 const table=html.split('data-entries="interviewLegs"')[1].split('</table>')[0]
 assert.doesNotMatch(table,/入力方法|片道×2|片道のみ|往復合計/)
 assert.match(table,/>区分<\/th>/)
 const select=table.split('name="interviewLegs-0-trip"')[1].split('</select>')[0]
 assert.deepEqual([...select.matchAll(/<option [^>]*>([^<]*)<\/option>/g)].map(m=>m[1]),['未設定','片道','往復'])
 assert.match(table,/data-ticket-total="215"/)
 assert.match(html,/面接1回分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>860 円/)
 const patch=await call(ownDesk,'engineerCommute','selectedInterviewLegs',{interviewLegs:[{...saved.engineer.interviewLegs[2],slot:2}]})
 assert.equal(patch.engineer.interviewLegs[2].trip,'往復')
 assert.equal(patch.engineer.interviewLegs[2].roundTripTotal,true)
 assert.match(engineerPage('interviewExpense',patch),/面接1回分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>860 円/)
})

test('通勤の交通区分を3択で表示し、行の更新・保存後も選択区分と月額を維持する',async t=>{
 const call=trial(t)
 const routes=['片道','往復'].map(trip=>({from:'駅',to:'会社',trip,fee:250}))
 const data={stops:[],routes,commuteBudget:{days:20}}
 const current=await call(ownDesk,'engineerCommute','',data)
 const html=engineerPage('monthlyCommute',current)
 const table=html.split('data-entries="routes"')[1].split('</table>')[0]
 assert.match(table,/>区分<\/th>/)
 assert.doesNotMatch(html,/片道のみ|片道区間の計算|往復分に換算/)
 assert.deepEqual([...table.matchAll(/<td data-route-amount[^>]*>([^<]+)<\/td>/g)].map(m=>m[1]),['250','500'])
 assert.doesNotMatch(table,/name="routes-\d+-amount"/)
 const choices=table.split('name="routes-0-trip"')[1].split('</select>')[0]
 assert.deepEqual([...choices.matchAll(/<option [^>]*>([^<]*)<\/option>/g)].map(x=>x[1]),['未設定','片道','往復'])
 assert.match(html,/通勤1か月分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>15,000 円/)
 await call(ownDesk,'engineerCommute','selectedRoutes',{routes:[{...routes[1],slot:0}]})
 const saved=await call(ownDesk)
 assert.deepEqual(saved.engineer.routes.map(r=>r.trip),['往復','往復'])
 assert.match(engineerPage('monthlyCommute',saved),/通勤1か月分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>20,000 円/)
 await call(ownDesk,'engineerCommute','',{...data,routes:[{...routes[0],trip:'片道のみ'}]},400)
})

test('通勤の金額欄は1日分を表示し、編集・未設定・無料・旧往復券を月額と別に扱う',async()=>{
 const controls={},rows={},amounts=[{},{},{}]
 const data=[{from:'駅',to:'会社',pass:'9800',fee:'750',trip:'往復'},{from:'A',to:'B',fee:'225',trip:'往復'},{}]
 rows['[data-segment="routes"]']=data.map((item,i)=>({
   dataset:i===1?{ticketTotal:'225'}:{},
   querySelectorAll:()=>Object.entries(item).map(([k,value])=>({name:'routes-'+i+'-'+k,value}))
 }))
 rows['[data-route-amount]']=amounts
 const form={matches:()=>true,dataset:{},querySelectorAll:q=>rows[q]||[],querySelector:q=>controls[q]??={}}
 bindEngineer({root:{querySelector:()=>form},w:{engineer:{}},tab:'monthlyCommute'})
 assert.deepEqual(amounts.map(a=>a.textContent),['1,500','225','—'])
 for(const [trip,fee,expected] of [['片道','750','750'],['','750','—'],['往復','0','0'],['片道','','—']]){
   Object.assign(data[0],{trip,fee})
   form.oninput({target:{type:'number'}})
   assert.equal(amounts[0].textContent,expected)
 }
})

test('到着地と旧便名を分離し、金額だけの変更では旧便名を残し、別区間には引き継がない',async()=>{
 const {journeyKey}=await import('../public/fare-form.js')
 const controls={},rows={}
 const leg={from:'師崎港',by:'船',operator:'名鉄海上観光船',line:'師崎～篠島',to:'篠島港',trip:'往復',fee:'500'}
 for(const kind of ['interviewLegs','routes']){
   rows['[data-segment="'+kind+'"]']=[{
     dataset:{flight:'第3便',flightJourney:journeyKey(leg)},
     querySelectorAll:()=>Object.entries(leg).map(([k,value])=>({name:kind+'-0-'+k,value}))
   }]
 }
 const form={matches:()=>true,dataset:{},querySelectorAll:q=>rows[q]||[],querySelector:q=>controls[q]??={}}
 const saved={}
 async function savePages(){
   for(const tab of ['interviewExpense','monthlyCommute']){
     bindEngineer({root:{querySelector:()=>form},w:{engineer:{}},tab,save:async change=>Object.assign(saved,change.data)})
     await form.onsubmit({preventDefault(){}})
   }
 }
 leg.fee='550'
 await savePages()
 for(const kind of ['interviewLegs','routes']){
   assert.equal(saved[kind][0].flight,'第3便')
   assert.equal(saved[kind][0].to,'篠島港')
 }
 leg.to='日間賀島西港'
 await savePages()
 for(const kind of ['interviewLegs','routes']){
   assert.equal(saved[kind][0].flight,'')
   assert.equal(saved[kind][0].to,leg.to)
 }
})

test('合計移動時間は金額のすぐ左。未入力、時間の繰り上がり、徒歩、未確定運賃、24時間超を扱う',async t=>{
 const call=trial(t)
 const summary=html=>[...html.matchAll(/<div class="eg-fare-total"><h3>合計<\/h3><span>([^<]+)<\/span><div class="eg-duration-total"><span>合計移動時間(?:<small>（片道）<\/small>)?<\/span><time datetime="PT(\d+)M"[^>]*>([^<]+)<\/time><\/div><strong>([^<]+)<\/strong>/g)].map(m=>m.slice(1))
 const empty=travelPages(await call(ownDesk))
 assert.deepEqual(summary(empty),[['面接1回分','0','00:00','0 円'],['通勤1か月分','0','00:00','0 円']])
 const walk={from:'家',to:'駅',by:'徒歩',hours:0,minutes:25,trip:'往復'}
 const bus={from:'駅',to:'会場',by:'バス',hours:0,minutes:50,trip:'往復',fee:220}
 const data={stops:[{name:'別の駅',minutes:19}],interviewLegs:[walk,bus],routes:[walk,{...bus,hours:1,pass:7500}],commuteBudget:{days:20}}
 const saved=await call(ownDesk,'engineerCommute','',data)
 assert.deepEqual(summary(travelPages(saved)),[['面接1回分','150','02:30','440 円'],['通勤1か月分','135','02:15','7,500 円']])
 const draft={...data,interviewLegs:[{...bus,fee:''},{}],routes:[{...walk,hours:'23',minutes:'55'},{...bus,hours:0,minutes:10,fee:''}]}
 assert.deepEqual(summary(travelPages(saved,null,draft)),[['面接1回分','100','01:40','—'],['通勤1か月分','1445','24:05','—']])
})

test('面接の交通費の編集中に各区間と合計を更新し、通勤費と分けて送信する',async()=>{
 const controls={},rows={},amounts=[{},{}]
 const row=(kind,values)=>({querySelectorAll:()=>Object.entries(values).map(([k,value])=>({name:kind+'-0-'+k,value}))})
 const a={from:'自宅',to:'駅',trip:'片道×2',by:'バス',fee:'210',hours:'0',minutes:'58'}
 rows['[data-segment="interviewLegs"]']=[row('interviewLegs',a),row('interviewLegs',{from:'駅',to:'会社',trip:'往復合計',fee:'800'})]
 rows['[data-segment="routes"]']=[row('routes',{from:'駅',to:'勤務先',pass:'12800'})]
 rows['[data-visit-amount]']=amounts
 controls['[name="visit-client"]']={value:'案件A'}
 const view={matches:()=>true,dataset:{},querySelectorAll:q=>rows[q]||[],querySelector:q=>controls[q]??={}}
 let saved
 bindEngineer({root:{querySelector:()=>view},w:{engineer:{}},tab:'interviewExpense',save:async change=>{saved=change}})
 assert.equal(amounts[0].textContent,'420')
 assert.match(controls['[data-visit-output]'].innerHTML,/1,220 円/)
 assert.ok(controls['[data-visit-output]'].innerHTML.includes('01:56</time>'))
 a.fee='310'
 a.hours='1'
 a.minutes='17'
 view.oninput({target:{type:'number'}})
 assert.ok(controls['[data-visit-output]'].innerHTML.includes('02:34</time>'))
 assert.match(controls['[data-visit-output]'].innerHTML,/1,420 円/)
 await view.onsubmit({preventDefault(){}})
 assert.equal(saved.action,'engineerCommute')
 assert.equal(saved.data.interviewVisit.client,'案件A')
 assert.equal(saved.data.interviewLegs[0].fee,'310')
 assert.equal(saved.data.scope,'interview')
 assert.equal(saved.data.routes,undefined)
 bindEngineer({root:{querySelector:()=>view},w:{engineer:{}},tab:'monthlyCommute',save:async change=>{saved=change}})
 assert.match(controls['[data-fare-output]'].innerHTML,/通勤1か月分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>12,800 円/)
 await view.onsubmit({preventDefault(){}})
 assert.equal(saved.data.scope,'monthly')
 assert.equal(saved.data.interviewVisit,undefined)
 assert.equal(saved.data.routes[0].pass,'12800')
})


test('交通費の入力なしの行は保存・計算から除き、面接経路をコピーすると空行を置換する',async()=>{
 const controls={},rows={},amounts=[{},{}]
 const row=(kind,values)=>{
   const inputs=Object.entries(values).map(([key,value])=>({name:kind+'-0-'+key,value,focus(){},scrollIntoView(){}}))
   return {inputs,querySelectorAll:()=>inputs,querySelector:s=>s==='[data-duration]'?null:inputs[0]}
 }
 const blank=row('interviewLegs',{from:' ',to:'',fee:''})
 const leg=row('interviewLegs',{from:'自宅',to:'駅',by:'バス',trip:'片道×2',fee:'250'})
 rows['[data-segment="interviewLegs"]']=[blank,leg]
 rows['[data-segment="stops"]']=[row('stops',{name:'',line:''})]
 const routes=rows['[data-segment="routes"]']=[row('routes',{from:'',to:'',pass:''})]
 rows['[data-visit-amount]']=amounts
 controls['[data-segments="routes"]']={rows:routes,replaceChildren(){routes.length=0},insertAdjacentHTML(pos,html){
   assert.equal(routes.length,0)
   assert.match(html,/<textarea name="routes-0-to"[^>]*>駅<\/textarea>/)
   routes.push(row('routes',{from:'自宅',to:'駅',trip:'往復',fee:'250'}))
 }}
 const form={matches:()=>true,dataset:{},querySelectorAll:q=>rows[q]||[],querySelector:q=>controls[q]??={}}
 let saved
 bindEngineer({root:{querySelector:()=>form},w:{engineer:{}},tab:'interviewExpense',save:async change=>{saved=change.data}})
 assert.equal(blank.inputs[0].required,false)
 assert.equal(amounts[0].textContent,'—')
 assert.equal(amounts[1].textContent,'500')
 await form.onsubmit({preventDefault(){}})
 assert.equal(saved.routes,undefined)
 assert.equal(saved.stops,undefined)
 assert.equal(saved.interviewLegs.length,1)
 blank.inputs[2].value='0'
 form.oninput({target:blank.inputs[2]})
 assert.equal(blank.inputs[0].required,true)
 blank.inputs[2].value=''
 form.oninput({target:blank.inputs[2]})
 assert.equal(blank.inputs[0].required,false)
 const drafts=new Map([['interviewExpense',{interviewLegs:saved.interviewLegs}]])
 bindEngineer({root:{querySelector:()=>form},w:{engineer:{}},tab:'monthlyCommute',drafts})
 assert.match(controls['[data-fare-output]'].innerHTML,/通勤1か月分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>0 円/)
 form.onclick({target:{closest:()=>({dataset:{eg:'reuseInterview'}})}})
 assert.equal(routes.length,1)
 assert.equal(form.dataset.dirty,'yes')
})

test('最寄り交通機関は7列。移動時間は時計1つで合計分を表示し、未入力と0分を区別する',async t=>{
 const call=trial(t)
 const save=(stops,expected)=>call(ownDesk,'engineerCommute','',{stops,routes:[]},expected)
 const old=await save([{name:'試験駅',minutes:75}])
 const first=engineerPage('commute',old).split('</table>')[0]
 assert.deepEqual([...first.matchAll(/data-col="(\w+)"/g)].map(m=>m[1]),['type','operator','line','name','by','duration'])
 assert.match(first,/data-eg="deleteRows".+削除.+data-eg="newStop"/)
 assert.doesNotMatch(first,/操作|dropSegment/)
 const cells=first.split('<tbody data-segments="stops">')[1].split('</tr>')[0].split('<td>')
 assert.equal(cells.length,7)
 assert.match(cells[5],/name="stops-0-by"/)
 assert.match(cells[6],/input type="time".*data-duration.*value="01:15"/)
 assert.match(cells[6],/data-eg="travelClock".*交通機関 1の移動時間を選択/)
 assert.doesNotMatch(cells[6],/type="number"/)
 assert.match(first,/name="stops-0-hours" value="1"/)
 assert.match(first,/name="stops-0-minutes" value="15"/)
 const stop={name:'試験駅',origin:'テスト宅',operator:'試験鉄道',line:'試験線'}
 const result=await save([{...stop,hours:1,minutes:'15'},{...stop,hours:0,minutes:''},{...stop,hours:'',minutes:''}])
 assert.deepEqual(result.engineer.stops.map(row=>row.minutes),[75,0,''])
 const table=engineerPage('commute',result).split('</table>')[0]
 assert.deepEqual([...table.matchAll(/<time data-elapsed[^>]*>(.*?)<\/time>/g)].map(m=>m[1]),['01:15','00:00','--:--'])
 assert.equal(table.match(/data-eg="travelClock"/g).length,3)
 assert.equal(result.engineer.stops[0].origin,'テスト宅')
 await save([{...stop,hours:1,minutes:60}],400)
 await save([{...stop,hours:168,minutes:1}],400)
 await save([{...stop,minutes:-1}],400)
})

test('学歴・職務経歴の先頭に就業状況を置き、設定と現在の状況を1つの表に表示する',async t=>{
 const call=trial(t)
 await call(ownDesk,'engineerSection','education',{schools:[],careers:[],judge:'手動設定',employment:'休職中'})
 const html=engineerPage('education',await call(ownDesk))
 const tables=[...html.matchAll(/<table class="(eg-(?:employment|school|career)-sheet)"[^>]*>([\s\S]*?)<\/table>/g)]
 assert.deepEqual(tables.map(t=>t[1]),['eg-employment-sheet','eg-school-sheet','eg-career-sheet'])
 const status=tables[0][2]
 assert.match(status,/<th scope="col">就業ステータス設定<\/th><th scope="col">現在の就業状況<\/th>/)
 assert.deepEqual([...html.matchAll(/<select name="(judge|employment)"/g)].map(m=>m[1]),['judge','employment'])
 assert.match(status,/<select name="judge"[^>]*aria-label="就業ステータス設定"[^>]*>.*<option value="手動設定" selected>/)
 assert.match(status,/<select name="employment"[^>]*aria-label="現在の就業状況"[^>]*>.*<option value="休職中" selected>/)
})

test('学歴は6行、職務経歴は勤務先ごとに14行の記入表を表示し、旧データと勤務先IDを維持する',async t=>{
 const call=trial(t)
 const save=(data,expected)=>call(ownDesk,'engineerSection','education',data,expected)
 const checkEmpty=w=>{
   const page=engineerPage('education',w)
   const school=page.split('<table class="eg-school-sheet"')[1].split('</table>')[0]
   assert.equal((page.match(/data-segment="schools"/g)||[]).length,1)
   assert.match(school,/No\.<\/span>.*colspan="2">内容<\/th>.*>記入欄<\/th>/)
   const rows=school.split('<tbody>')[1].split('</tbody>')[0]
   assert.deepEqual([...rows.matchAll(/<tr><td>(\d)<\/td>/g)].map(m=>m[1]),['1','2','3','4','5','6'])
   assert.match(rows,/rowspan="4" scope="rowgroup">名前<\/th>/)
   assert.deepEqual([...rows.matchAll(/<th scope="row"[^>]*>([^<]+)<\/th>/g)].map(m=>m[1]),['卒業年月','学校/学校区分','学部','学科','選考','卒業区分'])
   assert.deepEqual([...rows.matchAll(/name="schools-0-(\w+)"/g)].map(m=>m[1]),['outDate','school','degree','faculty','department','major','graduation'])
   const careers=page.split('<table class="eg-career-sheet"')[1].split('</table>')[0].replaceAll('<wbr>','')
   assert.equal((page.match(/data-segment="careers"/g)||[]).length,1)
   assert.match(careers,/No\.<\/span>.*<th scope="col" colspan="2">内容<\/th><th scope="col">記入欄<\/th>/)
   assert.match(careers,/rowspan="7" scope="rowgroup"><span class="eg-career-detail-title">担当業務・実績<\/span><\/th>/)
   assert.deepEqual([...careers.matchAll(/<tr><td>(\d+)<\/td>/g)].map(m=>Number(m[1])),[1,2,3,4,5,6,7,8,9,10,11,12,13,14])
   const mark='<span class="eg-required">必須</span>'
   assert.deepEqual([...careers.matchAll(/<th scope="row" colspan="2">(.+?)<\/th>/g)].map(m=>m[1]),
     [mark+'入社年月','退社年月',mark+'会社名',mark+'職種・業務','該当業界','担当案件名','勤務形態'])
   assert.match(careers,/<tr><td>8<\/td><th rowspan="7"/)
   assert.deepEqual([...careers.replaceAll(mark,'').matchAll(/<th scope="row"[^>]*>([^<]+)/g)].map(m=>m[1]),
     ['入社年月','退社年月','会社名','職種・業務','該当業界','担当案件名','勤務形態','雇用形態・就業先','システム・案件概要','担当工程','開発・運用環境','開発手法・案件スタイル','業務内容・工夫した点','自己研鑽・技術経験'])
   assert.deepEqual([...careers.matchAll(/name="careers-0-(\w+)"/g)].map(m=>m[1]),['from','to','company','role','industry','projectName','workMode',...Object.keys(careerDetails)])
   assert.doesNotMatch(careers,/data-eg="careerSkills"/)
   assert.match(page,/data-eg="newCareer"[^]*?<\/button>\s*<button[^>]+data-eg="careerSkills"[^>]+aria-haspopup="dialog"/)
   assert.equal((careers.match(/type="month"/g)||[]).length,2)
   assert.match(careers,/<textarea name="careers-0-detail"[^>]+maxlength="500"/)
   assert.doesNotMatch(school+careers,/<input[^>]+ required|<option[^>]+ selected/)
   assert.match(page,/学歴を追加/)
   assert.match(page,/職務経歴を追加/)
 }
 const start=await call(ownDesk)
 checkEmpty(start)
 const legacy={school:'旧学校',inYear:2005,inMonth:4,outYear:2008,department:'工学部 情報学科'}
 assert.match(engineerPage('education',{...start,engineer:{...start.engineer,education:legacy}}),/name="schools-0-school" value="旧学校"/)
 await save(legacy)
 const c={company:'旧勤務先',role:'開発',from:'2008-04',to:'2012-03',detail:'検証'}
 const before=await call(ownDesk,'engineerCareer','',c)
 const id=before.engineer.careers[0].id
 const schools=[legacy,{school:'大学',degree:'大学卒業',faculty:'理学部',department:'数学科',major:'数理専攻',graduation:'在学中',outYear:2028,outMonth:3}]
 const careers=[{...c,id},{company:'次の勤務先',role:'設計',from:'2014-03',detail:'画面設計\r\n<開発> & テスト'}]
 const data={schools,careers,judge:'手動設定',employment:'休職中'}
 await save(data)
 const result=await call(ownDesk)
 const page=engineerPage('education',result)
 assert.match(page,/name="schools-1-school" value="大学"/)
 assert.equal((page.match(/class="eg-school-sheet"/g)||[]).length,2)
 assert.match(page,/name="schools-0-inYear" value="2005"/)
 assert.match(page,/name="schools-0-inMonth" value="4"/)
 assert.match(page,/name="schools-0-department" value="工学部 情報学科"/)
 assert.match(page,/<option value="大学卒業" selected>大学<\/option>/)
 assert.match(page,/name="schools-1-outDate" value="2028-03"/)
 assert.match(page,/data-partial="2008-" name="schools-0-outDate" value="2008年--月"/)
 assert.equal(result.engineer.education.schools[1].outMonth,3)
 for(const key of ['faculty','department','major']){
   assert.equal(result.engineer.education.schools[1][key],schools[1][key])
   assert.ok(page.includes(`name="schools-1-${key}" value="${schools[1][key]}"`))
 }
 assert.equal((page.match(/class="eg-career-sheet"/g)||[]).length,2)
 assert.ok(page.includes(`data-segment="careers" data-career-id="${id}"`))
 assert.match(page,/name="careers-0-to" value="2012-03"/)
 assert.match(page,/name="careers-1-company" value="次の勤務先"/)
 assert.match(page,/name="careers-1-detail"[^>]+>画面設計\n&lt;開発&gt; &amp; テスト<\/textarea>/)
 assert.deepEqual([...page.matchAll(/name="careers-1-(\w+)"[^>]+ required/g)].map(m=>m[1]),['from','company','role'])
 assert.equal(result.engineer.careers[1].detail,'画面設計\n<開発> & テスト')
 assert.equal(result.engineer.education.employment,'休職中')
 assert.equal(result.engineer.careers[0].id,id)
 const second=result.engineer.careers[1]
 assert.ok(second.id&&second.id!==id)
 await save({...data,schools:[legacy,{inYear:2025,outYear:2020}]},400)
 await save({...data,careers:[{...c,id:'nonexistent'}]},400)
 await save({...data,careers:[{...c,id},{...c,id}]},400)
 await save({...data,careers:[{...c,to:'2000-01'}]},400)
 await save({...data,careers:[{...c,role:''}]},400)
 await save({...data,careers:[{...c,role:'開発\n運用'}]},400)
 await save({...data,careers:[{...c,detail:'実'.repeat(501)}]},400)
 await save({...data,careers:[{...c,detail:'不可\u0000'}]},400)
 assert.deepEqual((await call(ownDesk)).engineer.careers,result.engineer.careers)
 const prior=await save({...legacy,school:'学校名変更'})
 assert.equal(prior.engineer.education.schools[1].school,'大学')
 assert.deepEqual(prior.engineer.careers,result.engineer.careers)
 const removed=await save({schools:[schools[1]],careers:[second]})
 assert.equal(removed.engineer.careers[0].id,second.id)
 const updated=engineerPage('education',removed)
 assert.match(updated,/name="careers-0-company" value="次の勤務先"/)
 assert.doesNotMatch(updated,/name="careers-1-/)
 assert.equal(removed.engineer.education.schools.length,1)
 assert.equal(removed.engineer.education.employment,'就業中')
 assert.equal(employed({education:removed.engineer.education,careers:[],contract:{},basic:{}},removed.today),'在学中')
 assert.match(engineerPage('education',removed),/name="schools-0-major" value="数理専攻"/)
 checkEmpty(await save({schools:[],careers:[]}))
})

test('職務経歴の年月選択は各勤務先の入退社に対応し、西暦4桁と月を保存形式へ変換する',async t=>{
 for(let m=1;m<=12;m++)assert.equal(historyMonthValue('２００８',m),'2008-'+String(m).padStart(2,'0'))
 assert.equal(historyMonthValue('1900',1),'1900-01')
 assert.equal(historyMonthValue('2099',12),'2099-12')
 for(const y of ['','202','20000','1899','2100','令和06'])assert.equal(historyMonthValue(y,4),'')
 for(const m of [0,13,1.5,NaN])assert.equal(historyMonthValue('2025',m),'')
 const call=trial(t)
 const careers=[{company:'勤務先甲',role:'開発',from:historyMonthValue('２００８',4),to:historyMonthValue('2012',3)},
   {company:'勤務先乙',role:'設計',from:historyMonthValue('2014',10),to:''}]
 await call(ownDesk,'engineerSection','education',{schools:[],careers})
 const w=await call(ownDesk)
 const html=engineerPage('education',w).split('<table class="eg-career-sheet"').slice(1).join('')
 assert.equal((html.match(/class="eg-month-open"/g)||[]).length,4)
 assert.equal((html.match(/class="eg-month-open"[^>]*><svg[^>]*><path/g)||[]).length,4)
 for(const [i,c] of careers.entries()){
   for(const [key,label] of [['from','入社年月'],['to','退社年月']]){
     assert.ok(html.includes(`name="careers-${i}-${key}" value="${c[key]}"`))
     assert.ok(html.includes(`aria-label="職務経歴 ${i+1}の${label}を選択"`))
   }
 }
})

test('職務経歴の架空の記入例は初期値にせず、業界と担当案件名を含めて保存・再表示できる',async t=>{
 const call=trial(t)
 const blank=engineerPage('education',await call(ownDesk))
 assert.match(blank,/data-eg="careerExample"[^>]*>架空の記入例を入力/)
 assert.ok(!blank.includes(careerExample.company))
 assert.deepEqual(Object.keys(careerExample),['from','to','company','role','industry','projectName','workMode','detail'])
 assert.ok(careerExample.company.includes('架空'))
 assert.ok(careerExample.detail.length<=500)
 assert.equal(careerExample.detail.match(/^【/gm).length,7)
 const saved=await call(ownDesk,'engineerSection','education',{schools:[],careers:[careerExample]})
 const {id,...career}=saved.engineer.careers[0]
 assert.ok(id)
 assert.deepEqual(career,careerExample)
 const html=engineerPage('education',saved)
 const split=splitCareer(career)
 for(const k of Object.keys(careerDetails)){
   assert.ok(split[k].length>0)
   assert.ok(html.includes(k==='environment'?orderedEnvironment(split[k]):split[k]))
 }
 assert.ok(!html.includes('【使用した開発・運用環境（'))
 assert.deepEqual([...skillDraft(split.environment).selected.values()].map(v=>v.name),
   ['Windows 11','Microsoft 365','Teams','Excel','PowerShell','Active Directory','VPN','ServiceNow'])
})

test('職務経歴の7欄は職歴ごとに保存し、旧形式・部分入力・改行を保持する',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const save=(careers,code)=>call(ownDesk,'engineerSection','education',{schools:[],careers},code)
 const a={...splitCareer(careerExample),environment:'【OS】Linux\n【言語・スクリプト】Python\n【クラウド・仮想化】AWS'}
 const b={...a,company:'次の会社',environment:'【開発・管理ツール】独自ツール <試作>',detail:'【担当工程】\n本文を保持'}
 const result=await save([a,b])
 const page=engineerPage('education',result)
 assert.ok(page.includes('独自ツール &lt;試作&gt;'))
 assert.equal((page.match(/data-eg="careerSkills"/g)||[]).length,1)
 assert.match(page,/data-skill-target/)
 assert.match(page,/name="careers-1-environment"/)
 assert.deepEqual((await call(ownDesk)).engineer.careers.map(({id,...v})=>splitCareer(v)),[a,b])
 const mixed=splitCareer({detail:'旧メモ\n【担当工程】運用\n【開発・運用環境】\nExcel\n【業務内容・工夫した点】\n照合'})
 assert.equal(mixed.phase,'運用')
 assert.equal(mixed.environment,'Excel')
 assert.equal(mixed.detail,'旧メモ\n照合')
 for(const [k,[,,,max]] of Object.entries(careerDetails)){
   await save([{...a,[k]:'x'.repeat(max+1)}],400)
   await save([{...a,[k]:{}}],400)
 }
 assert.deepEqual((await call(ownDesk)).engineer.careers,result.engineer.careers)
})

test('職務経歴の16分類の候補・選択済みタグ・反映結果を英字順にし、検索・追加・再表示でも順序を保つ',()=>{
 const master=structuredClone(skillMaster)
 const draft=skillDraft('【言語・スクリプト】Java、Bash')
 const starts=['AIX','ABAP','Angular','Amazon Aurora','Alibaba Cloud','Active Directory','Android Studio','Excel','Arduino','Aruba','Chef','Adobe XD','Box','CICS','Apache Spark','3ds Max']
 for(const [index,group] of master.entries()){
   const [view]=draft.results(group.id,'')
   assert.equal(view.skills[0],starts[index])
   assert.deepEqual([...view.skills].sort(),[...group.skills].sort())
   const names=view.skills.map(s=>s.replace(/^[.]/,'').toUpperCase()[0]).filter(s=>/[A-Z]/.test(s))
   assert.equal(new Set(view.skills).size,view.skills.length)
   assert.deepEqual(names,[...names].sort())
 }
 assert.deepEqual(draft.results('language','')[0].skills.slice(0,6),['ABAP','Apex (Salesforce)','Bash','C','C#','C++'])
 assert.deepEqual(draft.results('os','windows').find(g=>g.id==='os').skills,['Windows','Windows 10','Windows 11','Windows Server'])
 assert.equal(draft.add('language','aAda'),'')
 assert.equal(draft.add('language','Zoom 10'),'')
 assert.equal(draft.add('language','Zoom 2'),'')
 const saved=draft.format()
 assert.equal(saved,'【言語・スクリプト】aAda、Bash、Java、Zoom 2、Zoom 10')
 for(const current of [draft,skillDraft(saved)]){
   const list=current.results('language','')[0].skills
   assert.equal(list[0],'aAda')
   assert.deepEqual(list.slice(-5),['Zoom 2','Zoom 10','アセンブリ言語','バッチファイル','ラダー言語 (PLC)'])
   assert.deepEqual(current.results('os','zoom')[0].skills,['Zoom 2','Zoom 10'])
   assert.equal(current.format(),saved)
 }
 assert.deepEqual(skillMaster,master)
})

test('職務経歴の旧分類と新分類の同じ候補を一本化し、既存の環境欄・メモを保護する',()=>{
 const d=skillDraft()
 assert.deepEqual(d.groups.map(g=>g.skills.length),[25,50,30,20,31,12,39,20,42,40,28,21,28,14,16,13])
 assert.deepEqual(d.results('os','vlan').map(g=>g.id),['security'])
 for(const [group,name] of [['design','Jira'],['design','Figma'],['security','VLAN'],['network','VLAN'],['os','Windows'],['os','Linux']])d.toggle(group,name,true)
 assert.deepEqual(d.selectedGroups().map(({group,names})=>[group.id,names]),[['os',['Linux','Windows']],['security',['VLAN']],['design',['Figma','Jira']]])
 const restored=skillDraft(d.format())
 restored.toggle('network','VLAN',false)
 assert.doesNotMatch(restored.format(),/VLAN/)
 restored.toggle('security','VLAN',true)
 assert.equal(restored.format(),'【OS】Linux、Windows\n【ネットワーク・セキュリティ機器】VLAN\n【設計・テスト・UI/UX】Figma、Jira')
 assert.equal(orderedEnvironment('・Windows 11、Microsoft 365、Teams、Excel、PowerShell、Active Directory、VPN、ServiceNow'),
   '【OS】Windows 11\n【言語・スクリプト】PowerShell\n【ミドルウェア・NW】Active Directory\n【開発・管理ツール】Teams\n【業務・オフィス】Excel、Microsoft 365\n【ネットワーク・セキュリティ機器】VPN\n【監視・運用・ジョブ管理】ServiceNow')
 assert.equal(orderedEnvironment('手書き\n【OS】Windows、Linux\n追記'),'手書き\n【OS】Linux、Windows\n追記')
 assert.equal(orderedEnvironment('・業務を効率化、手順を更新'),'・業務を効率化、手順を更新')
})

test('職務経歴のスキル選択は16分類の横断検索、カスタム追加、再表示、選択解除に対応する',()=>{
 const draft=skillDraft()
 assert.equal(skillMaster.length,16)
 assert.deepEqual(draft.results('os',' ＰＹｔｈｏｎ ').map(g=>g.skills),[['Python']])
 assert.deepEqual(draft.results('language','').map(g=>g.label),['言語・スクリプト'])
 assert.deepEqual(draft.results('os','visual studio code').map(g=>g.skills),[['VS Code']])
 assert.ok(draft.results('os','aws').some(g=>g.id==='cloud'))
 assert.equal(draft.results('os','zzz-nothing-zzz').length,0)
 draft.toggle('language','Python',true)
 draft.toggle('os','Linux',true)
 assert.equal(draft.add('tools','社内ツール A'),'')
 assert.ok(draft.add('office','社内ツール Ａ'))
 assert.ok(draft.add('tools',''))
 assert.ok(draft.add('tools','複数、区切り'))
 assert.equal(draft.format(),'【OS】Linux\n【言語・スクリプト】Python\n【開発・管理ツール】社内ツール A')
 const reopened=skillDraft(draft.format())
 assert.equal(reopened.selected.size,3)
 reopened.toggle('os','Linux',false)
 assert.ok(!reopened.format().includes('Linux'))
 reopened.selected.clear()
 assert.equal(reopened.format(),'')
 assert.equal(draft.selected.size,3)
 assert.equal(skillDraft().results('os','社内ツール').length,0)
 const memo=skillDraft('独自の運用メモ\n・Excel、Teams')
 assert.equal(memo.selected.size,2)
 memo.selected.clear()
 assert.equal(memo.format(),'独自の運用メモ')
 const all=skillDraft()
 for(const g of skillMaster)for(const name of g.skills)all.toggle(g.id,name,true)
 assert.equal(all.selected.size,skillMaster.reduce((n,g)=>n+g.skills.length,0))
 assert.ok(all.format().length<=careerDetails.environment[3])
 assert.equal(skillDraft(all.format()).format(),all.format())
})

test('卒業年月のカレンダーは西暦4桁と月を1つの欄に表示し、空欄・旧データ・複数校を保持する',async t=>{
 const call=trial(t)
 const save=(schools,status)=>call(ownDesk,'engineerSection','education',{schools},status)
 const blank=engineerPage('education',await call(ownDesk))
 assert.match(blank,/<input type="month" name="schools-0-outDate" value=""[^>]*aria-label="学歴 1の卒業年月" min="1900-01" max="2100-12"/)
 assert.match(blank,/class="eg-month-open" aria-label="学歴 1の卒業年月を選択"[^>]*aria-haspopup="dialog"/)
 assert.doesNotMatch(blank,/name="schools-0-out(?:Year|Month)"/)
 for(let m=1;m<=12;m++){
   const value=historyMonthValue('２１００',m,graduationMaxYear)
   assert.deepEqual(graduationParts({value,dataset:{}}),{outYear:'2100',outMonth:String(m)})
 }
 assert.equal(historyMonthValue('2101',2,graduationMaxYear),'')
 assert.deepEqual(graduationParts({value:'',dataset:{}}),{outYear:'',outMonth:''})
 assert.deepEqual(graduationParts({dataset:{partial:'2008-'}}),{outYear:'2008',outMonth:''})
 assert.deepEqual(graduationParts({dataset:{partial:'-03'}}),{outYear:'',outMonth:'3'})
 const partial=engineerPage('education',await save([{outMonth:3},{outYear:2008}]))
 assert.match(partial,/data-partial="-03" name="schools-0-outDate" value="----年03月"/)
 assert.match(partial,/data-partial="2008-" name="schools-1-outDate" value="2008年--月"/)
 const schools=[{school:'学校A',outYear:'1900',outMonth:'1'},{school:'学校B',outYear:'2100',outMonth:'12'},{school:'学校C',outYear:'',outMonth:''}]
 const w=await save(schools)
 assert.deepEqual(w.engineer.education.schools.map(s=>[s.outYear,s.outMonth]),[[1900,1],[2100,12],['','']])
 const check=page=>{
   const dates=[...page.matchAll(/name="schools-\d+-outDate" value="([^"]*)"/g)]
   assert.deepEqual(dates.map(m=>m[1]),['1900-01','2100-12',''])
   for(let i=1;i<=3;i++)assert.ok(page.includes(`aria-label="学歴 ${i}の卒業年月を選択"`))
 }
 check(engineerPage('education',await call(ownDesk)))
 check(engineerPage('education',w,null,{schools,careers:[]}))
 for(const outYear of ['123','02025','2000.0',1899,2101])await save([{outYear}],400)
 for(const outMonth of ['0',13,'3月','2026-03',1.5])await save([{outMonth}],400)
 check(engineerPage('education',await call(ownDesk)))
})

test('学歴と職務経歴をそれぞれ上限まで保存でき、上限超過は拒否する',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const schools=Array.from({length:50},()=>({school:'名'.repeat(150),faculty:'部'.repeat(150),department:'科'.repeat(150),major:'専'.repeat(150)}))
 const careers=Array.from({length:50},()=>({company:'社'.repeat(150),role:'職'.repeat(150),from:'2010-01',...Object.fromEntries(Object.entries(careerDetails).map(([k,[,,,max]])=>[k,'例'.repeat(max)]))}))
 const saved=await call(ownDesk,'engineerSection','education',{schools,careers})
 assert.equal(saved.engineer.careers.length,50)
 assert.equal(saved.engineer.education.schools.length,50)
 await call(ownDesk,'engineerSection','education',{schools:[...schools,schools[0]]},400)
 await call(ownDesk,'engineerSection','education',{careers:[...careers,careers[0]]},400)
})

test('ITスキルは未入力時にも編集可能な1行を表示し、入力した順でスキルシートと同期する',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const save=(skills,expected)=>call(ownDesk,'engineerSection','skills',{skills},expected)
 const empty=engineerPage('skills',await save([]))
 assert.match(empty,/<form data-section="skills"/)
 assert.match(empty,/data-eg="deleteRows" data-id="skills".*削除.*data-eg="newSkill".*スキル追加/)
 assert.equal((empty.match(/<tr data-segment="skills">/g)||[]).length,1)
 assert.deepEqual([...empty.matchAll(/data-col="(\w+)"/g)].map(m=>m[1]),['name','level','years','months','last','evidence'])
 assert.doesNotMatch(empty,/<input[^>]+ required|<select[^>]+ required|<option[^>]+ selected|<th[^>]*>操作/)
 assert.match(empty,/data-eg="pickSkill" data-id="Python"/)
 const a={name:'Python',level:'3',years:'2',months:'9',last:'2026',evidence:'業務集計'}
 const b={name:'C#',level:'1',years:'',months:'',last:'',evidence:''}
 const both=await save([a,b])
 assert.deepEqual(both.person.skills,['Python','C#'])
 assert.deepEqual(both.engineer.skills.map(r=>[r.months,r.level,r.last]),[[33,3,2026],[0,1,null]])
 const html=engineerPage('skills',await call(ownDesk))
 assert.match(html,/name="skills-0-years" value="2"/)
 assert.match(html,/name="skills-0-months" value="9"/)
 assert.match(html,/value="3" selected>独力で対応可能/)
 assert.match(html,/name="skills-0-evidence" value="業務集計"/)
 const draft=engineerPage('skills',both,null,{skills:[a,b,{years:'',months:''}]})
 assert.equal((draft.match(/<tr data-segment="skills">/g)||[]).length,3)
 assert.match(draft,/name="skills-0-months" value="9"/)
 assert.match(draft,/name="skills-2-years" value=""/)
 assert.deepEqual((await save([b])).person.skills,['C#'])
 assert.deepEqual((await save([])).engineer.skills,[])
})
test('スキル表の重複・範囲外・他職種からの更新を拒否し、途中で失敗した場合は全件を保持する',async t=>{
 const call=trial(t)
 const initial=await call(ownDesk)
 const save=(skills,expected)=>call(ownDesk,'engineerSection','skills',{skills},expected)
 const a={name:'Java',level:2,years:1,months:2}
 for(const bad of [{name:'ＪＡＶＡ'},{name:''},{level:''},{level:6},{months:12},{years:75,months:1},{last:1969},{evidence:'字'.repeat(151)}]){
   await save([a,{...a,name:'Python',...bad}],400)
 }
 await call('sales&desk=freelance','engineerSection','skills',{skills:[]},403)
 await call('sales&desk=sales','engineerSection','skills',{skills:[]},403)
 assert.deepEqual((await call(ownDesk)).engineer.skills,initial.engineer.skills)
 const full=Array.from({length:50},(_,i)=>({...a,name:'言語'+i}))
 assert.match(engineerPage('skills',await save(full)),/data-eg="newSkill" disabled/)
 await save([...full,a],400)
 assert.equal((await call(ownDesk)).person.skills.length,50)
})

test('共通検索をサイドバーに移し、表内の区間検索と既存の住所区分・経路を維持する',async t=>{
 const call=trial(t)
 const empty=travelPages(await call(ownDesk))
 assert.doesNotMatch(empty,/自宅・転勤先の最寄り駅・バス停|eg-stop-tools|data-eg="presetStop"/)
 assert.doesNotMatch(empty,/data-eg="searchStops"|最寄り交通機関を検索/)
 assert.equal(empty.match(/data-eg="searchEndpoint"/g)?.length,2)
 assert.match(empty,/data-eg="changeRows" data-id="stops"/)
 assert.equal((empty.match(/data-segment="stops"/g)||[]).length,1)
 assert.doesNotMatch(empty,/value="現住所・転居地"/)
 const stops=[]
 for(const base of ['自宅','転勤先']){
   for(const type of ['最寄り駅','最寄りバス停']){
     assert.ok(!empty.includes('aria-label="'+base+'の'+type+'を追加"'))
     stops.push({base,type,name:base+type,origin:base+'付近',operator:'交通会社',line:'試験線',by:'徒歩',hours:'0',minutes:'10'})
   }
 }
 stops.push({base:'現住所・転居地',name:'旧駅',minutes:75},{base:'実家住所',name:'実家前',type:'最寄りバス停'})
 const routes=[{from:'駅',to:'会社',pass:8200}]
 const interviewLegs=[{from:'自宅',to:'会社',trip:'片道×2',fee:300}]
 await call(ownDesk,'engineerCommute','',{stops,routes,interviewLegs})
 const saved=await call(ownDesk)
 assert.deepEqual(saved.engineer.stops.map(s=>[s.base,s.type,s.name]),stops.map(s=>[s.base,s.type??'',s.name]))
 assert.equal(saved.engineer.stops[4].minutes,75)
 const page=travelPages(saved)
 assert.match(page,/data-stop-base="現住所・転居地"/)
 assert.match(page,/data-stop-base="自宅" data-stop-origin="自宅付近"/)
 assert.match(page,/data-stop-base="転勤先" data-stop-origin="転勤先付近"/)
 assert.doesNotMatch(page,/name="stops-\d+-(?:base|origin)"/)
 assert.match(page,/面接1回分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>600 円/)
 assert.match(page,/通勤1か月分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>8,200 円/)
 await call(ownDesk,'engineerCommute','',{stops:[{base:'転勤先',type:'最寄り駅'}],routes},400)
 await call(ownDesk,'engineerCommute','',{stops:[{base:'不明',type:'最寄り駅',name:'駅'}],routes},400)
 assert.deepEqual((await call(ownDesk)).engineer.stops,saved.engineer.stops)
})
test('最寄り駅は鉄道会社と路線に連動し、バス停の候補を混ぜない',async()=>{
 const {stopSuggestions}=await import('../public/engineer.js')
 const train={base:'自宅',type:'最寄り駅',operator:'名鉄',line:'三河線',origin:'自宅前'}
 const bus={base:'転勤先',type:'最寄りバス停',operator:'試験バス',line:'循環線',name:'試験停留所',origin:'社員寮'}
 const other=[train,bus]
 assert.ok(stopSuggestions('line',train,[]).includes('三河線'))
 assert.ok(stopSuggestions('name',train,other).includes('梅坪駅'))
 assert.deepEqual(stopSuggestions('operator',bus,other),['試験バス'])
 assert.deepEqual(stopSuggestions('name',bus,other),['試験停留所'])
 assert.deepEqual(stopSuggestions('name',{...bus,line:'別経路'},other),[])
})

test('最寄り交通機関の見出しはExcel見本どおり2段で、選択と変更ができる',async t=>{
 const page=engineerPage('commute',await trial(t)(ownDesk)).split('</table>')[0]
 const head=page.split('<thead>')[1].split('</thead>')[0]
 assert.equal((head.match(/<tr>/g)||[]).length,2)
 assert.equal((head.match(/rowspan="2"/g)||[]).length,3)
 assert.equal((head.match(/colspan="2"/g)||[]).length,2)
 assert.match(head,/rowspan="2">移動時間<\/th>/)
 assert.deepEqual([...head.matchAll(/<th [^>]*>(.*?)<\/th>/g)].map(m=>m[1].replace(/<[^>]*>/g,'')),
   ['№','交通','名前','移動手段','移動時間','機関種別','事業者','路線','乗降地'])
 assert.match(page,/data-pick-all="stops"/)
 assert.match(page,/data-eg="changeRows" data-id="stops" disabled>変更/)
 assert.match(page,/data-eg="updateRows" data-id="stops" disabled>更新/)
 assert.doesNotMatch(page,/data-saved-slot=/)
 assert.doesNotMatch(page,/出発地|住所区分|地名|stops-0-(?:base|origin)|eg-stop-origin/)
 assert.match(page,/data-stop-unit hidden><\/span>/)
})

test('交通機関の選択行だけを更新、追記し、非選択行・面接・通勤費は維持する',async t=>{
 const call=trial(t)
 const stops=['自宅','転勤先','実家住所'].map((base,i)=>({base,name:i+'駅',minutes:i*45}))
 const before=await call(ownDesk,'engineerCommute','',{stops,routes:[{from:'駅',to:'会社',pass:6500}],interviewVisit:{client:'試験'},interviewLegs:[{from:'自宅',to:'駅',fee:300}]})
 const patch=(stops,status=200)=>call(ownDesk,'engineerCommute','selectedStops',{stops,routes:[],interviewLegs:[]},status)
 const input=[{slot:0,name:'本社前',base:'派遣元企業',hours:1,minutes:5},{slot:2,name:'常駐先',base:'派遣先企業'},{slot:null,name:'支店前',base:'その他',minutes:0}]
 const result=await patch(input)
 const saved=(await call(ownDesk)).engineer
 assert.deepEqual(saved.stops.map(r=>[r.base,r.name,r.minutes]),[['派遣元企業','本社前',65],['転勤先','1駅',45],['派遣先企業','常駐先',''],['その他','支店前',0]])
 assert.deepEqual(saved.stops[1],before.engineer.stops[1])
 for(const k of ['routes','commuteBudget','interviewVisit','interviewLegs'])assert.deepEqual(saved[k],before.engineer[k])
 const html=engineerPage('commute',result)
 assert.deepEqual([...html.split('</table>')[0].matchAll(/data-saved-slot="(\d+)"/g)].map(m=>m[1]),['0','1','2','3'])
 for(const invalid of [[],[input[0],input[0]],[input[0],{slot:1,name:''}],[{slot:4,name:'圏外'}],[{slot:-1,name:'圏外'}],[{slot:null,name:'未定',base:'不明'}],Array(27).fill(input[2])])await patch(invalid,400)
 assert.deepEqual((await call(ownDesk)).engineer.stops,saved.stops)
})

test('交通機関は選択行の保存後に他の行や交通費の下書きと削除予定を保持する',async t=>{
 const {hasOtherEdits}=await import('../public/transport-sheet.js')
 const data=await trial(t)(ownDesk,'engineerCommute','',{stops:[{name:'一駅'},{name:'二駅',minutes:75}],routes:[]})
 const p=data.engineer, picked=new Set([0])
 const draft={...p,rowSlots:{stops:[0,1],routes:[],interviewLegs:[]},stops:[{name:'一駅変更'},{name:'二駅',hours:'1',minutes:'15'}]}
 assert.equal(hasOtherEdits(draft,p,'stops',picked),false)
 assert.equal(hasOtherEdits({...draft,interviewVisit:{client:'仮入力'}},p,'stops',picked),true)
 assert.equal(hasOtherEdits({...draft,stops:[draft.stops[0],{name:'未保存'}]},p,'stops',picked),true)
 assert.equal(hasOtherEdits({...draft,rowSlots:{...draft.rowSlots,stops:[1]},stops:[draft.stops[1]]},p,'stops',picked),true)
 const page=engineerPage('commute',data,null,{...draft,stops:[{name:'二駅'},{name:'新駅'}],rowSlots:{...draft.rowSlots,stops:[1,null]}})
 assert.deepEqual([...page.matchAll(/data-saved-slot="(\d+)"/g)].map(m=>m[1]),['1'])
})

test('派遣面接・通勤の見出しは2段で、合計が最後に残り、未入力行は金額に含まれない',async t=>{
 const call=trial(t),w=await call(ownDesk)
 const data={routes:[{from:'A',to:'B',pass:10500},{from:'B',to:'C',trip:'往復',fee:200},{}],
   commuteBudget:{days:20},interviewLegs:[{from:'A',to:'C',fee:350,trip:'片道×2'},{suggestedFrom:'C'}]}
 const html=travelPages(w,null,data)
 for(const [kind,heading,total] of [['interviewLegs',['行き先交通','運賃（円）','移動'],'<strong>700 円'],['routes',['行き先交通','運賃（円）','移動'],'<strong>18,500 円']]){
   const card=html.split('<section ').find(section=>section.includes('data-entries="'+kind+'"')).split('</section>')[0]
   const head=card.split('<thead>')[1].split('</thead>')[0]
   assert.equal((head.match(/<tr>/g)||[]).length,2)
   assert.deepEqual([...head.matchAll(/scope="colgroup" colspan="\d+">([^<]+)/g)].map(m=>m[1]),heading)
   assert.match(head,/rowspan="2"/)
   assert.ok(head.includes('data-pick-all="'+kind+'"'))
   assert.equal((card.match(/data-pick-row=/g)||[]).length,data[kind].length)
   for(const op of ['changeRows','updateRows','deleteRows'])assert.ok(card.includes('data-eg="'+op+'" data-id="'+kind+'" disabled'))
   assert.doesNotMatch(card,/data-eg="dropSegment"|>操作</)
   assert.ok(card.includes('<h3>合計</h3><span>'+(kind==='routes'?'通勤1か月分':'面接1回分')+'</span>'))
   assert.ok(card.includes('00:00</time></div>'+total))
   assert.ok(card.indexOf(total)>card.lastIndexOf('</table>'))
   assert.match(card.slice(card.indexOf(total)+total.length),/^<\/strong>(?:\s*<\/div>)+\s*$/)
 }
})

test('派遣面接と通勤は選んだ行だけを更新・追加し、他の表と計算条件を変更しない',async t=>{
 const call=trial(t)
 const journey=[0,1,2].map(n=>({from:'出発'+n,to:'到着'+n}))
 let prior=(await call(ownDesk,'engineerCommute','',{stops:[{name:'試験駅'}],interviewVisit:{client:'会場'},commuteBudget:{days:20},
   routes:journey.map(row=>({...row,pass:1000})),interviewLegs:journey.map(row=>({...row,trip:'片道×2',fee:180}))})).engineer
 for(const [kind,action,other] of [['interviewLegs','selectedInterviewLegs','routes'],['routes','selectedRoutes','interviewLegs']]){
   const patch=(rows,status)=>call(ownDesk,'engineerCommute',action,{[kind]:rows,[other]:[],stops:[],commuteBudget:{days:1},interviewVisit:{}},status)
   const changes=[0,2,null].map((slot,n)=>({slot,from:'変更'+n,to:'会場',...(kind==='routes'?{pass:n*2500}:{trip:'往復合計',fee:n*100})}))
   const result=await patch(changes),next=result.engineer
   assert.deepEqual(next[kind].map(r=>r.from),['変更0','出発1','変更1','変更2'])
   assert.deepEqual(next[kind][1],prior[kind][1])
   for(const section of [other,'stops','commuteBudget','interviewVisit'])assert.deepEqual(next[section],prior[section])
   const html=engineerPage(kind==='routes'?'monthlyCommute':'interviewExpense',result)
   const block=html.split(kind==='routes'?'通勤1か月分</span>':'面接1回分</span>')[1].split('</strong>')[0]
   assert.ok(block.endsWith('</time></div><strong>'+(kind==='routes'?'8,500 円':'660 円')))
   for(const invalid of [[],[changes[0],changes[0]],[changes[0],{slot:1,from:'片側のみ'}],[{...changes[1],slot:4}],[{...changes[1],fee:-1}],Array(27).fill(changes[2])])await patch(invalid,400)
   assert.deepEqual((await call(ownDesk)).engineer[kind],next[kind])
   prior=next
 }
})

test('面接・通勤の選択保存時は未選択の下書きや削除予定、計算日数を保持する',async t=>{
 const {hasOtherEdits}=await import('../public/transport-sheet.js')
 const call=trial(t),entries=[{from:'A',to:'B',fee:100},{from:'B',to:'C',fee:210}]
 const p=(await call(ownDesk,'engineerCommute','',{stops:[],interviewLegs:entries,routes:entries,commuteBudget:{days:15}})).engineer
 for(const kind of ['interviewLegs','routes']){
   const other=kind==='routes'?'interviewLegs':'routes'
   const draft={...p,stops:[{}],rowSlots:{stops:[null],interviewLegs:[0,1],routes:[0,1]},[kind]:[{...entries[0],fee:'220'},entries[1]]}
   const pending=values=>hasOtherEdits({...draft,...values},p,kind,new Set([0]))
   assert.equal(pending({}),false)
   assert.equal(pending({commuteBudget:{days:'14'}}),true)
   assert.equal(pending({[other]:[{...entries[0],from:'未保存'},entries[1]]}),true)
   assert.equal(pending({[kind]:[entries[1]],rowSlots:{...draft.rowSlots,[kind]:[1]}}),true)
   assert.equal(pending({[kind]:[entries[0],{from:'未保存'}]}),true)
 }
})


test('最寄り駅の単位は入力欄の外に一度だけ表示し、バス停・その他・未設定の末尾はそのままにする',async t=>{
 const {sheetColumns,stopNameText,syncStopName}=await import('../public/transport-sheet.js')
 assert.deepEqual(sheetColumns('stops'),['type','operator','line','name','by','hours','minutes'])
 const stops=[{type:'最寄り駅',name:'豊田市駅'},{type:'最寄り駅',name:'梅坪'},{type:'最寄りバス停',name:'豊田市駅'},{type:'その他',name:'南駅前'},{type:'',name:'駅前駅'}]
 const page=engineerPage('commute',await trial(t)(ownDesk,'engineerCommute','',{stops,routes:[]})).split('</table>')[0]
 const rows=page.split('<tbody data-segments="stops">')[1].match(/<tr .*?<\/tr>/gs)
 assert.equal(rows.length,5)
 for(const [i,text] of ['豊田市','梅坪','豊田市駅','南駅前','駅前駅'].entries()){
   assert.ok(rows[i].includes('name="stops-'+i+'-name" value="'+text+'"'))
   assert.equal((rows[i].match(/<span class="input-group-text" data-stop-unit[^>]*>駅<\/span>/g)||[]).length,i<2?1:0)
   if(i>=2)assert.match(rows[i],/data-stop-unit hidden><\/span>/)
 }
 assert.equal(stopNameText('最寄り駅','駅前中央駅駅'),'駅前中央')
 assert.equal(stopNameText('最寄りバス停','豊田市駅'),'豊田市駅')
 const unit={hasAttribute:key=>key==='data-stop-unit',hidden:true,textContent:''}
 const input={value:'梅坪駅',nextElementSibling:unit}
 for(const type of ['最寄り駅','最寄りバス停','その他','','最寄り駅']){
   syncStopName(input,type)
   assert.equal(input.value,'梅坪')
   assert.equal(unit.hidden,type!=='最寄り駅')
   assert.equal(unit.textContent,type==='最寄り駅'?'駅':'')
 }
})

test('最寄り駅は保存時に駅を重ねず、非表示の旧住所情報とバス停の固有名を残す',async()=>{
 const row=(i,type,name,base,origin,short=false)=>{
   const inputs=Object.entries({type,name}).map(([key,value])=>({name:'stops-'+i+'-'+key,value,defaultValue:value,
     nextElementSibling:key==='name'?{hasAttribute:k=>k==='data-stop-unit'||(short&&k==='data-original-stem'),hidden:true}:null}))
   return {dataset:{stopBase:base,stopOrigin:origin},querySelectorAll:()=>inputs}
 }
 const rows=[row(0,'最寄り駅','試験駅駅','派遣先企業','旧住所'),row(1,'最寄りバス停','試験駅','自宅',''),row(2,'最寄り駅','駅前中央','',''),row(3,'最寄り駅','旧名','転勤先','寮',true)]
 const controls={}
 const view={matches:()=>true,dataset:{},querySelectorAll:q=>q==='[data-segment="stops"]'?rows:[],querySelector:q=>controls[q]??={}}
 let saved
 bindEngineer({root:{querySelector:()=>view},tab:'commute',w:{engineer:{}},save:async action=>{saved=action.data.stops}})
 await view.onsubmit({preventDefault(){}})
 assert.deepEqual(saved.map(s=>[s.name,s.base,s.origin]),[['試験駅','派遣先企業','旧住所'],['試験駅','自宅',''],['駅前中央駅','',''],['旧名','転勤先','寮']])
})

test('モーダルで選んだ空港と港を交通費に保存し、再読込時に駅の接尾辞を付けない',async t=>{
 const call=trial(t)
 const stops=[
    {type:'最寄り空港',operator:'全日本空輸（ANA）',line:'中部国際空港〜新千歳空港',name:'中部国際空港'},
    {type:'最寄り港',operator:'太平洋フェリー',line:'名古屋〜仙台〜苫小牧',name:'名古屋港'}]
 await call(ownDesk,'engineerCommute','',{stops,routes:[]})
 const saved=await call(ownDesk)
 for(const [i,x] of stops.entries())for(const key of Object.keys(x))assert.equal(saved.engineer.stops[i][key],x[key])
 const page=engineerPage('commute',saved).split('</table>')[0]
 assert.equal((page.match(/data-stop-unit hidden/g)||[]).length,2)
 assert.ok(page.includes('value="最寄り空港" selected')&&page.includes('value="最寄り港" selected'))
})

test('検索から登録した乗り場の県を保持し、範囲外の県番号を保存しない',async t=>{
 const call=trial(t)
 const stops=[{pref:23,type:'最寄りバス停',operator:'豊田市',line:'藤岡・豊田線',name:'山の田'},
    {pref:1,type:'最寄り空港',name:'礼文空港'},{pref:24,type:'最寄り港',name:'鳥羽港'}]
 await call(ownDesk,'engineerCommute','',{stops,routes:[]})
 const saved=await call(ownDesk)
 assert.deepEqual(saved.engineer.stops.map(s=>s.pref),[23,1,24])
 assert.match(engineerPage('commute',saved),/data-stop-pref="24"/)
 await assert.rejects(call(ownDesk,'engineerCommute','',{stops:[{...stops[0],pref:48}],routes:[]}))
})

test('検索した面接・通勤の区間を別々に保存し、路線・事業者・支店名を復元する',async t=>{
 const {asCommute}=await import('../public/engineer-model.js')
 const call=trial(t)
 const visit={client:'テスト企業',branch:'<本社工場>',date:'2026-12-28',sales:''}
 const leg={from:'師崎港',to:'篠島港',operator:'名鉄海上観光船',line:'師崎～篠島',flight:'第3便',by:'船',fee:500,trip:'片道×2'}
 const [commute]=asCommute([leg])
 assert.deepEqual(commute,{...leg,trip:'往復'})
 const body={interviewVisit:visit,stops:[],interviewLegs:[leg],routes:[{...commute,pass:9000}]}
 const saved=await call(ownDesk,'engineerCommute','',body)
 const html=travelPages(saved)
 assert.doesNotMatch(html,/class="eg-branch"/)
 assert.match(html,/eg-grid eg-visit">.*案件先企業名.*支店名／工場名.*name="visit-branch" value="&lt;本社工場&gt;".*面接日時.*案件担当営業名/)
 assert.match(html,/data-visit-day="2026-12-28".*\n.*時刻未設定/)
 assert.doesNotMatch(html,/2026-12-28T00:00/)
 for(const kind of ['interviewLegs','routes']){
   const table=html.split('data-entries="'+kind+'"')[1].split('</table>')[0]
   assert.equal((table.match(/data-eg="searchEndpoint"/g)||[]).length,1)
   assert.doesNotMatch(table,/の出発地を検索|data-eg="searchEndpoint" data-id="from"/)
   assert.match(table,/の到着地を検索/)
   assert.ok(table.split('name="'+kind+'-0-operator"')[1].split('</textarea>')[0].endsWith('>名鉄海上観光船'))
   assert.ok(table.split('name="'+kind+'-0-line"')[1].split('</textarea>')[0].endsWith('>師崎～篠島'))
   assert.doesNotMatch(table,/便名|name="[^"]+-flight"/)
   assert.match(table,/data-flight="第3便"/)
   const cells=table.split('<tbody')[1].split('</tbody>')[0].split('<td>')
   assert.match(cells[1],/>師崎港<\/textarea>/)
   assert.doesNotMatch(cells[1],/<button/)
   assert.ok(cells[7].includes('name="'+kind+'-0-by"'))
   assert.doesNotMatch(cells[7],/travelClock|data-duration/)
   assert.ok(cells[8].includes('name="'+kind+'-0-hours"'))
   assert.match(cells[8],/input type="time".*data-duration/)
   assert.match(cells[8],/data-eg="travelClock"/)
   assert.match(cells[2],/>名鉄海上観光船<\/textarea>/)
   assert.match(cells[3],/>師崎～篠島<\/textarea>/)
   assert.match(cells[4],/>篠島港<\/textarea>.*の到着地を検索/)
   assert.match(cells[5],/-trip".*value="往復" selected/)
   if(kind==='routes'){
     assert.match(cells[4],/name="routes-0-km"/)
     assert.match(cells[6],/name="routes-0-pass" value="9000"/)
   }
   assert.match(table,/value="船" selected/)
   assert.equal(saved.engineer[kind][0].by,'船')
 }
 assert.equal(html.match(/<tfoot data-totals="(?:interviewLegs|routes)"><tr><th scope="row" colspan="6">合計/g).length,2)
 const patch=await call(ownDesk,'engineerCommute','selectedRoutes',{routes:[{...commute,slot:0,operator:'別会社',line:'新路線',flight:'第5便'}]})
 assert.equal(patch.engineer.routes[0].line,'新路線')
 assert.equal(patch.engineer.routes[0].flight,'第5便')
 assert.equal(patch.engineer.interviewLegs[0].operator,leg.operator)
 assert.equal(patch.engineer.interviewLegs[0].flight,'第3便')
 assert.deepEqual(patch.engineer.interviewVisit,visit)
 await call(ownDesk,'engineerCommute','',{...body,interviewVisit:{branch:'あ'.repeat(151)}},400)
 await call(ownDesk,'engineerCommute','',{...body,routes:[{...commute,line:'x'.repeat(151)}]},400)
 await call(ownDesk,'engineerCommute','',{...body,routes:[{...commute,flight:'x'.repeat(151)}]},400)
 const old={from:'A',to:'B',operator:'旧データ'}
 const legacy=await call(ownDesk,'engineerCommute','',{stops:[],routes:[old],interviewLegs:[old]})
 assert.equal(legacy.engineer.interviewLegs[0].line,'旧データ')
 assert.equal(legacy.engineer.interviewLegs[0].operator,'')
 assert.equal(legacy.engineer.routes[0].operator,'旧データ')
 assert.equal(legacy.engineer.routes[0].line,'')
})

test('面接日時・担当営業名・移動時間の保存と選択更新、徒歩の運賃無効化',async t=>{
 const call=trial(t)
 const visit={client:'試験企業',branch:'試験工場',date:'2028-02-29T09:05',sales:'試験 営業'}
 const leg={from:'自宅',to:'駅',by:'徒歩',hours:0,minutes:15,trip:'往復',fee:900}
 const data={interviewVisit:visit,interviewLegs:[leg],stops:[],routes:[]}
 await call(ownDesk,'engineerCommute','',data)
 const saved=await call(ownDesk)
 assert.deepEqual(saved.engineer.interviewVisit,visit)
 const [walk]=saved.engineer.interviewLegs
 assert.deepEqual([walk.trip,walk.fee,walk.hours,walk.minutes],['往復','',0,15])
 const html=engineerPage('interviewExpense',saved)
 assert.match(html,/name="visit-sales" value="試験 営業"/)
 assert.match(html,/name="visit-date" value="2028-02-29T09:05"/)
 assert.doesNotMatch(html,/name="interviewLegs-0-trip"[^>]*disabled/)
 assert.match(html,/name="interviewLegs-0-trip"[^>]*>[^<]*(?:<option [^>]*>[^<]*<\/option>)*<option value="往復" selected>/)
 assert.match(html,/name="interviewLegs-0-fee"[^>]*disabled/)
 assert.match(html,/data-visit-amount[^>]*>0<\/td>/)
 for(const trip of ['片道','','往復']){
   const changed=await call(ownDesk,'engineerCommute','selectedInterviewLegs',{interviewLegs:[{...leg,slot:0,trip}]})
   assert.equal(changed.engineer.interviewLegs[0].trip,trip)
   assert.equal(changed.engineer.interviewLegs[0].fee,'')
   assert.match(engineerPage('interviewExpense',changed),/面接1回分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>0 円/)
 }
 const patch=await call(ownDesk,'engineerCommute','selectedInterviewLegs',{interviewLegs:[{...leg,slot:0,by:'バス',hours:1,minutes:5}]})
 assert.equal(patch.engineer.interviewLegs[0].hours,1)
 assert.match(engineerPage('interviewExpense',patch),/面接1回分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>1,800 円/)
 assert.deepEqual(patch.engineer.interviewVisit,visit)
 for(const date of ['2026-02-29T10:00','2026-12-15T24:00','2026-12-15T09:60','2026-12-15T15:00Z'])await call(ownDesk,'engineerCommute','',{...data,interviewVisit:{date}},400)
 for(const bad of [{hours:-1},{minutes:60},{minutes:0.5},{hours:168,minutes:1}])await call(ownDesk,'engineerCommute','',{...data,interviewLegs:[{...leg,...bad}]},400)
})

test('通勤費も移動時間を時分で入力し、徒歩は定期代と運賃のみ無効にする',async t=>{
 const call=trial(t)
 const walk={by:'徒歩',from:'自宅',to:'学校',trip:'往復',pass:8800,fee:580,hours:1,minutes:15,km:3}
 const other={from:'A',to:'B',by:'バス',minutes:90,fee:220,trip:'往復'}
 const data={stops:[],routes:[walk,other],commuteBudget:{days:20}}
 await call(ownDesk,'engineerCommute','',data)
 const saved=await call(ownDesk)
 const [a,b]=saved.engineer.routes
 assert.deepEqual([a.minutes,a.pass,a.fee,a.trip,b.minutes],[75,'','','往復',90])
 const html=engineerPage('monthlyCommute',saved)
 assert.match(html,/name="routes-0-trip"[^>]*>.*?value="往復" selected/)
 assert.doesNotMatch(html,/name="routes-0-(?:trip|km|hours|minutes)"[^>]*disabled/)
 for(const k of ['pass','fee'])assert.match(html,new RegExp('name="routes-0-'+k+'"[^>]*disabled'))
 assert.match(html,/name="routes-0-hours" value="1"/)
 assert.match(html,/name="routes-0-minutes" value="15"/)
 assert.match(html,/data-duration step="60" value="01:15"/)
 assert.match(html,/name="routes-1-hours" value="1"/)
 assert.match(html,/name="routes-1-minutes" value="30"/)
 assert.match(html,/data-route-amount[^>]*>0<\/td>/)
 assert.match(html,/通勤1か月分<\/span><div class="eg-duration-total">.*?<\/time><\/div><strong>8,800 円/)
 for(const trip of ['片道','往復','']){
   const updated=await call(ownDesk,'engineerCommute','selectedRoutes',{routes:[{...walk,slot:0,hours:0,minutes:5,trip}]})
   const [first,second]=updated.engineer.routes
   assert.deepEqual([first.minutes,first.trip,first.fee,first.pass,second.minutes],[5,trip,'','',90])
 }
 for(const bad of [{minutes:60},{minutes:-1},{hours:168,minutes:1},{hours:-1},{minutes:0.5}]){
   await call(ownDesk,'engineerCommute','selectedRoutes',{routes:[{...walk,slot:0,...bad}]},400)
 }
})

test('交通費の全表で名鉄に統一し、面接と通勤の変更の左に自宅チェックを表示する',async t=>{
 const call=trial(t)
 const service={operator:'名古屋鉄道（名鉄）',line:'三河線'}
 const saved=await call(ownDesk,'engineerCommute','',{
   stops:[{...service,type:'最寄り駅',name:'猿投駅'}],
   routes:[{...service,from:'猿投駅',to:'梅坪駅',by:'電車'}],
   interviewLegs:[{...service,from:'自宅',to:'猿投駅',by:'徒歩'}]
 })
 for(const kind of ['stops','routes','interviewLegs']){
   assert.equal(saved.engineer[kind][0].operator,'名鉄')
   saved.engineer[kind][0].operator=service.operator
 }
 const html=travelPages(saved)
 assert.equal(html.split('data-home-origin=').length,3)
 for(const kind of ['interviewLegs','routes']){
   const checked=kind==='interviewLegs'?' checked':''
   assert.ok(html.includes(`data-home-origin="${kind}"${checked}>自宅</label><button type="button" class="eg-btn" data-eg="changeRows" data-id="${kind}"`))
 }
 saved.engineer.routes[0].from='自宅'
 assert.ok(engineerPage('monthlyCommute',saved).includes('data-home-origin="routes" checked>自宅'))
 assert.ok(!html.includes(service.operator))
})

test('面接交通費と通勤費のページは別々に保存し、他のページの入力は変更しない',async t=>{
 const call=trial(t)
 const leg={from:'自宅',to:'工場',by:'バス',trip:'往復',fee:250}
 const interview={scope:'interview',interviewVisit:{client:'案件先'},interviewLegs:[leg]}
 const monthly={scope:'monthly',routes:[{...leg,pass:9000}],commuteBudget:{days:20}}
 const nearest=await call(ownDesk,'engineerCommute','',{scope:'stops',stops:[{name:'試験駅'}]})
 await call(ownDesk,'engineerCommute','',interview)
 const both=await call(ownDesk,'engineerCommute','',{...monthly,interviewLegs:[{from:'途中'}]})
 assert.equal(both.engineer.interviewVisit.client,'案件先')
 assert.deepEqual(both.engineer.stops,nearest.engineer.stops)
 const after=await call(ownDesk,'engineerCommute','',{scope:'stops',stops:[{name:'試験駅２'}],interviewLegs:[],routes:[]})
 assert.deepEqual(after.engineer.interviewLegs,both.engineer.interviewLegs)
 assert.deepEqual(after.engineer.routes,both.engineer.routes)
 assert.equal(both.engineer.interviewLegs[0].to,'工場')
 const updated=await call(ownDesk,'engineerCommute','',{...interview,interviewLegs:[],routes:[]})
 assert.deepEqual(updated.engineer.routes,both.engineer.routes)
 assert.deepEqual(updated.engineer.commuteBudget,both.engineer.commuteBudget)
 assert.deepEqual(updated.engineer.interviewLegs,[])
})

import {careerProfile,compareCareers} from '../public/career-matching.js'
import {careerPanel,marketReport} from '../public/career-insights.js'

test('職務経歴の業界別候補は件数、横断検索、表記ゆれ、再読込を保持する',()=>{
 const d=skillDraft()
 assert.equal(d.groups.reduce((s,g)=>s+g.skills.length,0),429)
 for(const g of d.groups){
   assert.equal(new Set(g.skills.map(x=>x.normalize('NFKC').toLowerCase().replace(/\s/g,''))).size,g.skills.length)
   assert.deepEqual(g.skills,d.results(g.id,'')[0].skills)
 }
 for(const [term,group] of [['qnx','os'],['SystemVerilog','language'],['HULFT','enterprise'],['CANalyzer','embedded'],['ＲＨ８５０','embedded'],['官公庁','enterprise'],['ＦＨＩＲ','erp']]){
   const hit=d.results('os',term).find(g=>g.id===group)
   assert.ok(hit?.skills.length,term)
   d.toggle(group,hit.skills[0],true)
 }
 assert.equal(skillDraft(d.format()).selected.size,7)
 assert.equal(skillDraft('SWIFT').format(),'【金融・官公庁・基幹エンタープライズ】SWIFT（金融通信）')
 assert.equal(skillDraft('Swift').format(),'【言語・スクリプト】Swift')
})

test('職務経歴のスキル照合は別名・複数職歴を名寄せし、異なる言語や金融規格は分離する',()=>{
 const profile=careerProfile([['【言語・スクリプト】C、Java、Swift\n【開発・管理ツール】VS Code、<独自>\n【車載・FA・組込み制御】AUTOSAR、CAN / CAN-FD','【開発・管理ツール】VS Code\n【言語・スクリプト】Java']])
 const jobs=[{id:1,title:'車載<試作>',skills:'CAN、CAN-FD、AUTOSAR、AUTOSAR'},{id:2,skills:'JavaScript、C#、C++、SWIFT'},{id:3,skills:'Visual Studio Code、Java'}]
 const report=compareCareers(profile,jobs)
 assert.equal(report.matched,2)
 assert.deepEqual(report.top.map(x=>x.names.length),[2,2])
 assert.ok(report.ranks.every(r=>r.jobs<=1&&r.people===1))
 assert.equal(compareCareers(profile,[]).matched,0)
 const market=marketReport(profile,jobs.slice(0,1),j=>({tools:j.skills.split('、')}),()=>({companyName:'A社'}))
 assert.equal(market.matched,1)
 const markup=careerPanel(profile,market,{mode:'company'})
 assert.ok(markup.includes('対象企業')&&markup.includes('車載&lt;試作&gt;')&&!markup.includes('<独自>'))
 assert.match(careerPanel(profile,report,{mode:'ranking'}),/ランキング/)
 assert.match(careerPanel(profile,report,{mode:'recommend'}),/レコメンド/)
})

test('職務経歴を保存・削除すると分析とレコメンドが更新され、企業には自社の集計のみ返す',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const career={company:'他社名の非公開確認用',role:'開発',from:'2020-04',environment:'【OS】Linux\n【ミドルウェア・NW】JP1\n【監視・運用・ジョブ管理】JP1\n【開発・管理ツール】私用ツール123\n非公開のメモ'}
 const save=(who,careers)=>call(who,'engineerSection','education',{schools:[],careers})
 const result=await save(ownDesk,[career,career])
 assert.equal(result.careerStats.profile.skills.length,3)
 assert.equal(result.careerStats.cases.matched,1)
 const query=desk=>'sales&desk='+desk+'&summary=career'
 for(const desk of ['sales','hr','boss','agency']){
   const aggregate=await call(query(desk))
   assert.deepEqual(aggregate.profile.skills.map(s=>s.name),['JP1','Linux'])
   assert.equal(aggregate.profile.registered,1)
   assert.doesNotMatch(JSON.stringify(aggregate),/非公開|私用ツール|E01/)
 }
 for(const desk of ['client','freelance'])assert.equal((await call(query(desk))).profile,null)
 assert.equal((await call(query('hr'),null,'',{},200,'b')).profile.skills.length,0)
 const second='sales&desk=engineer&actor=e:E02'
 assert.equal((await call(second+'&summary=career')).profile.skills.length,0)
 await save(second,[career])
 assert.ok((await call(query('boss'))).profile.skills.every(s=>s.people===2))
 await save(ownDesk,[])
 assert.equal((await call(ownDesk+'&summary=career')).profile.skills.length,0)
 assert.equal((await call(query('hr'))).profile.registered,1)
})

test('職務経歴の該当業界と担当案件名は任意で、勤務先別の保存、更新、削除に対応する',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const save=(careers,code)=>call(ownDesk,'engineerSection','education',{schools:[],careers},code)
 const base={company:'試作会社',role:'開発',from:'2022-03',to:'',project:'要件定義から保守まで'}
 const first={...base,industry:'製造・自動車',projectName:'車載制御 <試作> & 検証'}
 const second={...base,company:'試作会社 2',industry:'金融',projectName:'決済基盤'}
 const w=await save([first,second])
 assert.match(engineerPage('education',w),/name="careers-0-projectName" value="車載制御 &lt;試作&gt; &amp; 検証"/)
 const [a,b]=(await call(ownDesk)).engineer.careers
 assert.equal(a.project,base.project)
 assert.equal(a.projectName,first.projectName)
 assert.equal(b.industry,second.industry)
 assert.equal(b.projectName,second.projectName)
 for(const key of ['industry','projectName']){
   for(const bad of ['字'.repeat(151),'改\n行',{},null])await save([{...first,[key]:bad}],400)
 }
 const last=await save([{...b,industry:'流通',projectName:''}])
 assert.equal(last.engineer.careers[0].id,b.id)
 assert.equal(last.engineer.careers[0].industry,'流通')
 assert.equal(last.engineer.careers[0].projectName,'')
 assert.equal((await save([base])).engineer.careers[0].to,'')
 assert.doesNotMatch(JSON.stringify(await call('sales&desk=hr')),/車載制御|決済基盤/)
})

test('職務経歴の候補は短いタグ名で統一し、旧ツールのServiceNowと略記を重複させない',()=>{
 const d=skillDraft('【開発・管理ツール】ServiceNow、Git\n【業務・オフィス】ＳｅｒｖｉｃｅＮｏｗ\n【OS】TRON (μITRON)、z/OS\n【ミドルウェア・NW】HULFT')
 assert.deepEqual(d.groups.map(g=>g.short),['OS','言語','FW','DB','クラウド','MW・NW','ツール','オフィス','車載・FA','NW・Sec','監視・運用','設計・QA','ERP・基幹','金融・公共','AI・分析','ゲーム・CG'])
 assert.equal(d.selected.size,5)
 assert.equal(d.format().match(/ServiceNow/g).length,1)
 assert.match(d.format(),/【監視・運用・ジョブ管理】ServiceNow/)
 assert.doesNotMatch(d.format(),/【開発・管理ツール】.*ServiceNow/)
 assert.ok(d.add('tools','ServiceNow'))
 assert.ok(d.add('network','HULFT'))
 assert.ok(d.results('os','TRON (μITRON)').some(g=>g.id==='os'))
 assert.equal(skillDraft(d.format()).format(),d.format())
 const profile=careerProfile([[d.format(),'【金融・官公庁・基幹エンタープライズ】HULFT']])
 assert.equal(profile.skills.length,5)
 assert.equal(compareCareers(profile,[{skills:'HULFT、z/OS、TRON (μITRON)'}]).top[0].names.length,3)
 for(const [id,list] of Object.entries({
   framework:['Qt','CakePHP','Symfony','Struts','NestJS','Gin'],
   database:['InfluxDB','Memcached'],cloud:['さくらのクラウド','Alibaba Cloud','Ansible','Terraform'],
   enterprise:['DataSpider','JCL','CICS','IMS','RACF','OpenCOBOL','IBM i (AS/400)','全銀プロトコル','SWIFT（金融通信）','FIXプロトコル','WebOTX','Cosminexus','HULFT (ファイル転送)','メインフレーム (IBM z / 富士通 / NEC)'],
   network:['Apache','Apache Tomcat','Nginx','IIS','WebLogic','JBoss','WebSphere','Kafka','RabbitMQ','Active Directory'],
   office:['WinActor'],tools:['Chatwork','LINE WORKS','Zoom','SkySea Client View'],
   embedded:['AUTOSAR','ISO 26262','MISRA-C','CAN / CAN-FD','FlexRay','Ethernet AVB/TSN','Arduino','TI (MSP430/C2000)','NXP','三菱電機 MELSEC','キーエンス KV','オムロン SYSMAC','SCADA / HMI','CANoe / CANalyzer','dSPACE (HILS)','LabVIEW','Yocto Project','Buildroot','回路図CAD (KiCad / OrCAD)'],
   security:['RADIUS','TACACS+','IPsec / SSL-VPN','DNS','DHCP','Load Balancer (F5 BIG-IP / A10)','Aruba','Meraki','Trend Micro (Apex One / Deep Security)','CrowdStrike','Zscaler','脆弱性診断','ペネトレーションテスト','Yamaha RTX','WAF','IDS/IPS','EDR'],
   operations:['ServiceNow','CloudWatch','Nagios','Mackerel','PagerDuty','Opsgenie','Sentry','Fluentd','Logstash','OpenTelemetry','Komodor','千手 (Senju)'],
   design:['Figma','Postman','JUnit','Playwright','Selenium'],
   erp:['SAP','Salesforce','kintone','GRANDIT','SuperStream','Workday','PCA会計','ハンディターミナル','サイボウズ Office','Garoon','Box'],
   ai:['OpenAI API','LangChain','PyTorch','TensorFlow','scikit-learn','Hugging Face','Databricks','Snowflake','BigQuery','Tableau','Power BI','Looker Studio','Apache Spark','dbt','Jupyter Notebook','Pandas'],
   game:['Unity','Unreal Engine','Cocos2d-x','DirectX','OpenGL','Vulkan','Blender','Maya','3ds Max','Live2D','Photon','CRIWARE','WebGL']
 }))for(const name of list)assert.equal(d.results(id,'')[0].skills.filter(x=>x===name).length,1)
})
import {skillKey,resolveSkillNames,careerAliases} from '../public/career-skill-names.js'
test('職務経歴の全16分類で正規化後の登録先が1つになり、別名の検索・追加でも重複しない',()=>{
 const names=skillMaster.flatMap(group=>group.skills)
 assert.equal(new Set(names.map(skillKey)).size,names.length)
 const d=skillDraft()
 for(const group of skillMaster)for(const name of group.skills){
   assert.deepEqual(resolveSkillNames(name),[name])
   assert.equal(d.destination('os',name).group.id,group.id)
 }
 for(const [name,aliases] of Object.entries(careerAliases)){
   assert.ok(names.includes(name),name)
   for(const alias of aliases){
     assert.equal(d.destination('os',alias).name,name)
     const hits=d.results('os',alias).flatMap(g=>g.skills).filter(n=>n===name)
     assert.deepEqual(hits,[name],alias)
   }
 }
 assert.equal(d.add('office','Ｃｉｓｃｏ'),'')
 assert.ok(d.add('tools','Cisco IOS'))
 assert.equal(d.format(),'【ネットワーク・セキュリティ機器】Cisco IOS')
 d.toggle('security','Cisco IOS',false)
 assert.equal(d.add('office','検証専用 A'),'')
 d.toggle('office','検証専用 A',false)
 assert.equal(d.add('tools','検証専用 Ａ'),'')
 assert.deepEqual(d.results('os','検証専用').map(g=>g.id),['office'])
 assert.equal(d.selected.size,1)
})
test('職務経歴の旧3分類・分割候補・カスタム名を復元し、別名を含む求人と社員を二重計上しない',()=>{
 const old='【車載・FA・組込み制御】AUTOSAR、CAN / CAN-FD、MATLAB / Simulink、社内ボード\n【金融・官公庁・基幹エンタープライズ】Senju、ServiceNow、SWIFT\n【医療・流通・ゲーム・AI特化】Maya / Blender、OpenGL / Vulkan、TensorFlow、WMS (倉庫管理)\n【ミドルウェア・NW】Cisco、FortiGate、Microsoft Entra ID、VLAN、F5 BIG-IP\n【言語・スクリプト】Swift'
 const latest='【ネットワーク・セキュリティ機器】Cisco IOS、Fortinet FortiGate、Entra ID (Azure AD)、VLAN、ロードバランサ\n【業務・オフィス】ServiceNow\n【監視・運用・ジョブ管理】千手 (Senju)\n【フレームワーク】TensorFlow'
 const d=skillDraft(old+'\n'+latest)
 assert.equal(d.selected.size,20)
 const text=d.format()
 assert.equal(text,skillDraft(text).format())
 assert.match(text,/【ゲーム・CG・XR】Blender、Maya、OpenGL、Vulkan/)
 assert.match(text,/【言語・スクリプト】MATLAB、Simulink、Swift/)
 assert.match(text,/【車載・FA・組込み制御】.*社内ボード/)
 assert.match(text,/【AI・データ分析・BI】TensorFlow/)
 const profile=careerProfile([[old,latest],[latest]],'自社の所属社員')
 assert.equal(profile.skills.length,19)
 assert.equal(profile.skills.filter(item=>item.people===2).length,8)
 const rows=[{skills:'Cisco、Cisco IOS、FortiGate、Fortinet FortiGate、Azure AD、Microsoft Entra ID、VLAN、VLAN、F5 BIG-IP、A10、ロードバランサ'},{skills:'SWIFT、千手、Senju、ServiceNow、ServiceNow'},{skills:'OpenGL / Vulkan、OpenGL、Maya / Blender、Maya'}]
 const r=compareCareers(profile,rows)
 assert.equal(r.matched,3)
 assert.deepEqual(r.top.map(j=>j.names.length),[5,4,3])
 assert.equal(r.ranks.find(s=>s.name==='Swift').jobs,0)
 assert.ok(r.ranks.every(s=>s.jobs<=1))
})

import {registrationName,selectionDraft} from '../public/career-skills.js'
import {phaseMaster,styleMaster,qualificationMaster} from '../public/career-selection-master.js'
import {catalog as qualificationCatalog,licenseId as qualificationId} from '../public/license-catalog.js'
test('職務経歴の選択マスタはカテゴリ全体を英字順で表示し、3つの選択状態を独立して保持する',()=>{
 for(const [kind,groups,counts,limit] of [['phase',phaseMaster,[7,4,6,6,4],800],['style',styleMaster,[7,7],300],['qualification',qualificationMaster,[13,10,13,13,7,4,6],6000]]){
   const d=selectionDraft(kind)
   assert.deepEqual(groups.map(g=>g.skills.length),counts)
   assert.equal(new Set(groups.flatMap(g=>g.skills.map(skillKey))).size,counts.reduce((a,b)=>a+b))
   for(const g of groups){
     assert.deepEqual(d.results(g.id,'')[0].skills,kind==='style'?[...g.skills].sort(new Intl.Collator('ja',{numeric:true,sensitivity:'base',ignorePunctuation:true}).compare):g.skills)
     for(const name of g.skills)d.toggle(g.id,name,true)
   }
   assert.ok(d.format().length<=limit)
   assert.equal(selectionDraft(kind,d.format()).format(),d.format())
   const first=groups[0].id
   assert.equal(d.add(first,'任意項目 A'),'')
   assert.ok(d.add(groups[1].id,'任意項目 Ａ'))
   assert.equal(d.results(first,'任意項目').length,1)
   assert.equal(selectionDraft(kind).results(first,'任意項目').length,0)
   d.toggle(first,'任意項目 A',false)
   assert.ok(!d.format().includes('任意項目'))
   d.selected.clear()
   assert.equal(d.format(),'')
 }
})
test('職務経歴の旧メモ・カスタム入力を保ち、検索やタブ変更後も工程と手法を混在させない',()=>{
 const phase=selectionDraft('phase','前職のメモ\n【企画・上流工程】要件定義、基本設計')
 assert.equal(phase.selected.size,2)
 assert.ok(phase.results('planning','テスト').some(g=>g.id==='testing'))
 phase.toggle('testing','UAT支援',true)
 assert.equal(phase.add('maintenance','現地展開支援'),'')
 assert.equal(phase.results('planning','現地展開')[0].id,'maintenance')
 const model=selectionDraft('style','【開発手法】スクラム、DevOps')
 model.toggle('project','新規開発',true)
 assert.equal(model.format(),'【開発プロセス】DevOps / CI・CD推進、スクラム（Scrum）\n【案件スタイル】新規開発（0→1）')
 assert.equal(model.results('project','ａｇｉｌｅ')[0].skills[0],'アジャイル（全般）')
 assert.equal(phase.selected.size,4)
 const next=selectionDraft('phase',phase.format())
 assert.equal(next.format(),phase.format())
 next.selected.clear()
 assert.equal(next.format(),'前職のメモ')
 assert.equal(model.selected.size,3)
})
test('職務経歴の資格検索は略称と複数語に対応し、カスタム資格でも登録済みの重複や区切りを拒否する',()=>{
 const d=selectionDraft('qualification','',{held:['基本情報技術者']})
 assert.equal(d.results('ipa','aws saa')[0].id,'cloud-cert')
 assert.equal(d.results('ipa','AZ-900')[0].id,'cloud-cert')
 assert.ok(d.results('ipa','ＴＯＥＩＣ').every(g=>g.id==='other-cert'))
 assert.ok(d.blocked('基本情報技術者'))
 assert.match(d.add('other-cert','基本情報技術者'),/登録済み/)
 d.toggle('ipa','基本情報技術者',true)
 assert.equal(d.selected.size,0)
 assert.ok(d.add('ipa','A，B'))
 assert.equal(d.add('other-cert','独自認定 B'),'')
 assert.ok(d.add('office-cert','独自認定 Ｂ'))
 assert.equal(d.format(),'【語学・その他】独自認定 B')
})

test('職務経歴の担当工程・開発手法と案件スタイルを勤務先別に保存し、既存のライセンス90件すべてを選べる',async t=>{
 const call=trial(t)
 const initial=await call(ownDesk)
 const names=selectionDraft('qualification').groups.flatMap(g=>g.skills).map(registrationName)
 assert.equal(new Set(names.map(qualificationId)).size,names.length)
 for(const x of qualificationCatalog)assert.ok(names.includes(x.name),x.name)
 const draft=selectionDraft('qualification','',{held:['応用情報技術者試験'],identify:qualificationId})
 assert.ok(draft.blocked('応用情報技術者'))
 assert.ok(draft.add('other-cert','応用情報技術者'))
 assert.match(engineerPage('licenses',initial),/data-eg="qualifications"[^>]*>[^]*?保有資格を選択/)
 const a={from:'2020-01',company:'A社',role:'開発',phase:'【企画・上流工程】要件定義',style:'【開発手法】DevOps\n【案件スタイル】新規開発'}
 const b={...a,company:'B社',phase:'【テスト・品質保証】単体テスト',style:'【開発手法】アジャイル'}
 await call(ownDesk,'engineerSection','education',{schools:[],careers:[a,b]})
 const loaded=await call(ownDesk)
 const html=engineerPage('education',loaded)
 assert.equal((html.match(/data-career-picker="phase"/g)||[]).length,2)
 assert.equal((html.match(/data-career-picker="style"/g)||[]).length,2)
 assert.doesNotMatch(html,/data-style-chips/)
 assert.deepEqual(loaded.engineer.careers.map(x=>[x.phase,x.style]),[[a.phase,a.style],[b.phase,b.style]])
 assert.equal(loaded.engineer.careers[0].environment,undefined)
})

test('職務経歴の勤務先別の配列と旧分類・旧手法の変換',()=>{
 const d=skillDraft('【組込み・制御・ハードウェア】CANoe、Yocto Project、独自ボード\n【車載・FA・組込み制御】CANalyzer、Yocto Project\n【ERP・基幹・業務パッケージ】全銀プロトコル、SWIFT、POSレジシステム\n【医療・流通・ゲーム・AI特化】POS、Kafka、BigQuery、Unity\n【OS】IBM i')
 assert.deepEqual(d.items().filter(x=>x.categoryId==='erp').map(x=>x.name),['POSシステム'])
 assert.equal(d.items().filter(x=>x.categoryId==='enterprise').length,3)
 assert.equal(d.items().filter(x=>x.categoryId==='embedded').length,3)
 assert.equal(d.items().length,10)
 assert.ok(d.items().every(x=>x.short&&x.category&&x.name&&x.categoryId))
 assert.equal(skillDraft(d.format()).format(),d.format())
 const a=selectionDraft('style','【開発手法】スクラム、DevOps、社内手法\n【案件スタイル】新規開発')
 assert.equal(a.items().length,4)
 assert.equal(a.items()[0].category,'開発プロセス')
 const certs=selectionDraft('qualification','',{held:['基本情報技術者試験']})
 assert.ok(certs.blocked('基本情報技術者（FE）'))
 assert.equal(certs.groups.reduce((n,g)=>n+certs.visibleNames(g).length,0),66)
 certs.setDetailed(true)
 assert.ok(certs.groups.reduce((n,g)=>n+certs.visibleNames(g).length,0)>148)
})

test('職務経歴の勤務形態を勤務先ごとに保存し、異常値を拒否する',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const careers=['出社','一部リモート','フルリモート',''].map((workMode,i)=>({from:'2025-04',company:'企業'+i,role:'開発',workMode}))
 const save=code=>call(ownDesk,'engineerSection','education',{schools:[],careers},code)
 await save()
 const saved=await call(ownDesk)
 assert.deepEqual(saved.engineer.careers.map(x=>x.workMode),careers.map(x=>x.workMode))
 assert.match(engineerPage('education',saved),/name="careers-2-workMode"[^]*?value="フルリモート" selected/)
 careers[1].workMode='不正'
 await save(400)
 assert.equal((await call(ownDesk)).engineer.careers[1].workMode,'一部リモート')
})

import {personalCandidate,jobStyles,printable} from '../public/personal-fit.js'
import {matchPerson as matchPersonal} from '../public/agency-suite.js'
import {marketMenu} from '../public/market.js'
import {directoryForRows} from '../public/business-feed.js'
test('人材マッチングに本人の全職歴、工程、手法・案件、期限内の資格、希望条件のみを反映',async t=>{
 const call=trial(t)
 const api=ownDesk+'&summary=matching'
 const initial=(await call(api)).profile
 assert.equal(personalCandidate(initial).hasData,false)
 assert.deepEqual(initial.certs,[])
 const career={from:'2020-04',company:'非公開の勤務先',projectName:'会社の秘密',role:'照合用業務',
  environment:'【OS】Linux\n【言語・スクリプト】C++\n【開発・管理ツール】社内限定ツール\n機密メモ',
  phase:'【企画・上流工程】基本設計（外部設計）\n【開発・構築工程】製造・コーディング（実装）',
  style:'【開発プロセス】スクラム（Scrum）\n【案件スタイル】新規開発（0→1）'}
 await call(ownDesk,'engineerSection','education',{schools:[],careers:[career,{...career,environment:'【言語・スクリプト】Python、C++'}]})
 await call(ownDesk,'engineerSection','wishes',{pref:'愛知県',cities:'豊田市、名古屋市',remote:'一部在宅',limit:'45',salary:'320000',shift:'日勤のみ',move:'不可',start:day(today,15)})
 await call(ownDesk,'license','',{items:[{name:'期限切れ資格',term:'期限あり',until:day(today,-1)},{name:'CCNA',term:'期限あり',until:today}]})
 const {profile}=await call(api)
 assert.deepEqual(profile.skills,['C++','Linux','Python','社内限定ツール'])
 assert.equal(profile.phases.length,2)
 assert.equal(profile.styles.length,2)
 assert.ok(profile.certs.includes('CCNA'))
 assert.equal(profile.expired,1)
 assert.equal(profile.count,2)
 assert.doesNotMatch(JSON.stringify(profile),/非公開|秘密|機密メモ|期限切れ資格|E01|照合用業務/)
 const p=personalCandidate(profile)
 assert.ok(p.hasData)
 assert.doesNotMatch(JSON.stringify(printable(p)),/社内限定|希望|愛知|豊田|非公開/)
 const job={must:['C++','Linux'],phases:['基本設計','実装・構築'],styles:jobStyles({method:'スクラム',type:'新規開発'}),nice:['Python'],certs:['CCNA'],requiredCerts:['CCNA'],
  pref:'愛知県',cityName:'豊田市',mode:'ハイブリッド',minutes:45,monthly:320000,shift:'日勤',transfer:'なし'}
 const m=matchPersonal(p,job)
 assert.equal(m.score,100)
 assert.deepEqual(m.terms.map(t=>t.points),[40,25,15,20])
 const unstyled=personalCandidate({...profile,styles:[]})
 assert.equal(matchPersonal(unstyled,job).terms[1].points,12.5)
 const richer=matchPersonal(p,{...job,tools:['python','linux','社内限定ツール']})
 assert.equal(richer.terms[2].hit,3)
 assert.equal(richer.score,100)
 for(const change of [{must:['C']},{phases:['単体テスト']},{styles:['ウォーターフォール']},{certs:['期限切れ資格']},{cityName:'岡崎市'},{minutes:50},{monthly:319999},{mode:'出社（その他）'},{shift:'夜勤あり'},{transfer:'あり'}]){
   assert.ok(matchPersonal(p,{...job,...change}).score<100,JSON.stringify(change))
 }
 assert.equal((await call('sales&desk=engineer&actor=e:E02&summary=matching')).profile.skills.length,0)
 assert.equal((await call(api,null,'',{},200,'b')).profile.skills.length,0)
 for(const desk of ['sales','hr','boss','client','agency'])await call('sales&desk='+desk+'&summary=matching',null,'',{},403)
 await call(ownDesk,'engineerSection','education',{schools:[],careers:[]})
 assert.equal((await call(api)).profile.styles.length,0)
})
test('企業分析は業務ナビから外し、特定企業の絞り込み済み求人だけを集計する',()=>{
 const nav=marketMenu('talent','jobs')
 assert.doesNotMatch(nav,/企業分析|#clients/)
 assert.match(nav,/#talent/)
 assert.match(nav,/#dispatchdesk/)
 const job={id:'1',depth:'1次請け',modern:1,renewed:true,hour:2400,overtime:5}
 const site={areaRate:2300,jobs:[job,{...job,id:'2',hour:3800}],months:10,checks:80}
 const filtered=directoryForRows([site],[job])
 assert.equal(filtered.length,1)
 assert.equal(filtered[0].hour,2400)
 assert.equal(filtered[0].gap,100)
 assert.equal(filtered[0].jobs.length,1)
 assert.equal(site.jobs.length,2)
})

test('職務経歴の環境・手法・案件を一括で選び、別の欄へ反映してメモを維持',async()=>{
 const {careerEnvironmentDraft}=await import('../public/career-skills.js')
 const d=careerEnvironmentDraft('【OS】Linux\n独自の説明','【開発手法】アジャイル')
 assert.equal(d.selected.size,2)
 assert.equal(d.results('os','スクラム')[0].id,'method')
 assert.ok(d.results('project','Python').some(g=>g.skills.includes('Python')))
 d.toggle('project','受託開発',true)
 d.toggle('method','スクラム（Scrum）',true)
 d.toggle('language','Python',true)
 assert.equal(d.selected.size,5)
 assert.match(d.skills.format(),/Python/)
 assert.match(d.skills.format(),/独自の説明/)
 assert.doesNotMatch(d.skills.format(),/アジャイル|受託開発/)
 assert.match(d.styles.format(),/受託開発/)
 assert.doesNotMatch(d.styles.format(),/Python|Linux/)
 assert.equal(d.add('method','社内手法'),'')
 const again=careerEnvironmentDraft(d.skills.format(),d.styles.format())
 assert.equal(again.selected.size,6)
 again.selected.clear()
 assert.equal(again.styles.format(),'')
 assert.equal(again.skills.format(),'独自の説明')
})

test('職務経歴の複数社の一括追加と個別・複数削除で残る勤務先のIDとスキルを保持する',async t=>{
 const call=trial(t)
 const save=careers=>call(ownDesk,'engineerSection','education',{schools:[],careers})
 const display=w=>engineerPage('education',w)
 const empty=await save([])
 assert.match(display(empty),/入力欄 1社分 \/ 最大50社　入力済み 0社/)
 const items=Array.from({length:4},(_,i)=>({company:'試験会社'+(i+1),role:'保守',from:'2018-01',environment:'環境'+(i+1)}))
 const draft=engineerPage('education',empty,null,{schools:[],careers:[items[0],{},items[2],{}]})
 assert.match(draft,/入力欄 4社分 \/ 最大50社　入力済み 2社/)
 assert.equal((draft.match(/data-eg="removeCareer"/g)||[]).length,4)
 assert.equal((draft.match(/data-eg="addEmployer"/g)||[]).length,5)
 assert.match(draft,/aria-label="4社目の職歴を削除"/)
 const selector=draft.match(/<select [^>]*data-career-quantity[^>]*>(.*?)<\/select>/)[1]
 assert.equal((selector.match(/<option/g)||[]).length,46)
 const first=(await save(items)).engineer.careers
 assert.equal(new Set(first.map(v=>v.id)).size,4)
 const keep=[first[0],first[2],first[3]]
 await save(keep)
 const second=await call(ownDesk)
 assert.deepEqual(second.engineer.careers,keep)
 assert.match(display(second),/name="careers-1-company" value="試験会社3"/)
 assert.match(display(second),/name="careers-1-environment"[^>]*>環境3<\/textarea>/)
 await save([keep[1]])
 const single=await call(ownDesk)
 assert.deepEqual(single.engineer.careers,[first[2]])
 assert.match(display(single),/aria-label="1社目の職歴を削除"/)
 assert.doesNotMatch(display(single),/name="careers-1-/)
 assert.match(display(await save([])),/入力欄 1社分 \/ 最大50社　入力済み 0社/)
 const max=engineerPage('education',empty,null,{schools:[],careers:Array.from({length:50},()=>({}))})
 assert.match(max,/data-career-quantity aria-label="追加する社数" disabled/)
 assert.match(max,/data-eg="newCareer" disabled/)
})

// Exercise the same click handlers and named form controls as the education page.
function careerEditor(t,items,prepare=()=>({})){
 const button=()=>({setAttribute(key,value){this[key]=value}})
 const messages=[],picker={parentElement:{},replaceChildren(...options){this.options=options}}
 const rows=[],added=[]
 const box={children:rows,get childElementCount(){return rows.length},
   replaceChildren(...next){rows.splice(0,rows.length,...next)},
   insertAdjacentHTML(where,html){
     assert.equal(where,'beforeend')
     added.push(html)
     rows.push(sheet({id:html.match(/data-career-id="([^"]+)"/)?.[1]},rows.length))
   }}
 function sheet(item,i){
   const nodes={'[data-employer-number]':{textContent:(i+1)+'社目'},'[data-employer-name]':{},
     '[data-eg="removeCareer"]':button(),'[data-eg="copyCareer"]':button(),'[data-pick-row]':button(),table:button()}
   const controls=Object.keys(profileFields.careers).map(key=>({
     ...button(),name:`careers-${i}-${key}`,value:item[key]??'',closest:()=>row,focus(){row.focused=true}
   }))
   const row={dataset:{careerId:item.id},nodes,controls,querySelectorAll:()=>controls,
     querySelector:s=>s==='[name$="-company"]'?controls[2]:nodes[s]??controls[0],
     scrollIntoView(){this.scrolled=true}}
   return row
 }
 rows.push(...items.map(sheet))
 const nodes={'[data-segments="careers"]':box,'[data-skill-target]':picker,'[data-career-quantity]':{},
   '[data-eg="newCareer"]':button(),'[data-trip-count="careers"]':{},'[data-trip-count="schools"]':{}}
 const form={dataset:{section:'education'},matches:s=>s==='form',addEventListener(){},
   elements:{namedItem:k=>({value:k==='judge'?'手動設定':'就業中'})},
   querySelector:s=>nodes[s],querySelectorAll:s=>s==='[data-segment="careers"]'?rows:
     s.includes('[data-eg="copyCareer"]')?rows.map(r=>r.nodes['[data-eg="copyCareer"]']):[]}
 const root={querySelector:()=>form}
 const previous={CSS:globalThis.CSS,Option:globalThis.Option}
 globalThis.CSS={supports:()=>true}
 globalThis.Option=class{constructor(text){this.text=text}}
 t.after(()=>{
   for(const [key,value] of Object.entries(previous)){
     if(value===undefined)delete globalThis[key]
     else globalThis[key]=value
   }
 })
 bindEngineer({root,tab:'education',w:{engineer:{careers:items}},toast:s=>messages.push(s),...prepare(form)})
 const click=(eg,index=0)=>{
   const target={dataset:{eg},closest:s=>s==='[data-segment]'?rows[index]:target}
   form.onclick({target})
 }
 return {form,rows,picker,added,click,messages}
}

test('この職歴を複製は編集中の1社を末尾に追加し保存時に別のIDを発行する',async t=>{
 const call=trial(t)
 const save=async careers=>(await call(ownDesk,'engineerSection','education',{schools:[],careers})).engineer.careers
 const items=await save([{company:'甲社',role:'開発',from:'2021-03',to:'2022-10',environment:'Linux',detail:'設計',workMode:'出社'},
   {company:'乙社',role:'保守',from:'2024-04'}])
 const page=engineerPage('education',await call(ownDesk))
 assert.equal((page.match(/data-eg="copyCareer"/g)||[]).length,2)
 assert.match(page,/data-eg="sortCareersDesc"[^>]*>新しい順に並替/)
 assert.match(page,/data-eg="sortCareersAsc"[^>]*>古い順に並替/)
 const {rows,added,click,form,messages}=careerEditor(t,items)
 const source=rows[0]
 source.controls.find(el=>el.name.endsWith('-company')).value='甲社（編集）'
 source.controls.find(el=>el.name.endsWith('-environment')).value='【OS】Linux\n【言語・スクリプト】Python'
 click('copyCareer',0)
 assert.equal(rows.length,3)
 assert.equal(rows[0],source)
 assert.equal(rows[1].dataset.careerId,items[1].id)
 assert.doesNotMatch(added[0],/data-career-id=/)
 assert.match(added[0],/name="careers-2-company" value="甲社（編集）"/)
 assert.match(added[0],/name="careers-2-environment"[^>]*>【OS】Linux/)
 assert.deepEqual(rows[2].controls.map(e=>e.value),source.controls.map(e=>e.value))
 assert.ok(rows[2].focused&&rows[2].scrolled)
 assert.equal(form.dataset.dirty,'yes')
 assert.equal(messages.at(-1),'職務経歴を1社複製しました。')
 const values=rows.map(row=>Object.fromEntries(row.controls.map(e=>[e.name.split('-').pop(),e.value])))
 const saved=await save(values.map((item,i)=>({...item,id:rows[i].dataset.careerId})))
 assert.equal(saved[0].id,items[0].id)
 assert.ok(saved[2].id)
 assert.equal(new Set(saved.map(c=>c.id)).size,3)
 assert.deepEqual(saved[2],{...saved[0],id:saved[2].id})
})
test('入社年月の新しい順と古い順で未入力は末尾、同月は安定、番号・ID・反映先を維持',t=>{
 const {rows,click,form,picker,messages}=careerEditor(t,[
   {company:'入力中'}, {id:'A',company:'甲社',from:'2016-06'}, {id:'B',company:'乙社',from:'2020-09'},
   {},{id:'C',company:'丙社',from:'2020-09'},{company:'未保存',from:'2020-01'}])
 const initial=[...rows]
 initial[1].controls[0].value='2020-10'
 initial[4].nodes['[data-pick-row]'].checked=true
 function checkOrder(action,order,direction){
   delete form.dataset.dirty
   click(action)
   assert.equal(form.dataset.dirty,'yes')
   assert.equal(messages.at(-1),'入社年月（'+direction+'）に並び替えました。')
   assert.deepEqual(rows.map(row=>row.dataset.careerId),order.map(i=>initial[i].dataset.careerId))
   for(const [i,original] of order.entries()){
     const {nodes,controls}=rows[i]
     assert.equal(rows[i],initial[original])
     assert.equal(nodes['[data-employer-number]'].textContent,(i+1)+'社目')
     assert.equal(nodes.table['aria-label'],'職務経歴 '+(i+1))
     assert.deepEqual(controls.map(e=>e.name),Object.keys(profileFields.careers).map(k=>'careers-'+i+'-'+k))
     assert.equal(controls[2]['aria-label'],'職務経歴 '+(i+1)+'の会社名')
     assert.ok(picker.options[i].text.includes(controls[2].value))
   }
   assert.ok(rows[order.indexOf(4)].nodes['[data-pick-row]'].checked)
 }
 checkOrder('sortCareersDesc',[1,2,4,5,0,3],'新しい順')
 checkOrder('sortCareersAsc',[5,2,4,1,0,3],'古い順')
 assert.equal(rows[3].controls[0].value,'2020-10')
})
test('50社に達すると全社の複製ボタンが無効になり、上限を超えて増えない',t=>{
 const {rows,click}=careerEditor(t,Array.from({length:49},()=>({company:'テスト'})))
 const disabled=row=>row.nodes['[data-eg="copyCareer"]'].disabled
 assert.ok(rows.every(row=>!disabled(row)))
 click('copyCareer')
 assert.ok(rows.every(disabled))
 click('copyCareer')
 assert.equal(rows.length,50)
})


test('1社の複数案件を保存し、技能・工程・スタイルを勤務先や人員の重複なく照合する',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const save=(careers,code)=>call(ownDesk,'engineerSection','education',{schools:[],careers},code)
 const employer={company:'派遣元テスト',role:'SE',from:'2019-03',to:'2025-12',projectName:'社内構築',
   projectFrom:'2019-03',projectTo:'2020-03',environment:'【OS】Linux'}
 const extra={projectName:'移行 <仮> & 検証',clientName:'派遣先テスト',projectFrom:'2020-04',projectTo:'2025-12',
   phase:'【企画・上流工程】要件定義',style:'【案件スタイル】受託開発',workMode:'一部リモート',
   environment:'【OS】Linux\n【言語・スクリプト】Python',detail:'データの検証'}
 const result=await save([{...employer,additionalProjects:[extra]}])
 const [saved]=(await call(ownDesk)).engineer.careers
 assert.deepEqual(saved.additionalProjects,[extra])
 const page=engineerPage('education',result)
 assert.match(page,/data-project-count[^>]*>2件/)
 assert.match(page,/2件目　移行 &lt;仮&gt; &amp; 検証/)
 for(const action of ['addProject','copyProject','removeProject'])assert.ok(page.includes('data-eg="'+action+'"'))
 assert.deepEqual(result.careerStats.profile.skills.map(s=>[s.name,s.people]),[['Linux',1],['Python',1]])
 const profile=(await call(ownDesk+'&summary=matching')).profile
 assert.equal(profile.count,1)
 assert.deepEqual(profile.skills,['Linux','Python'])
 assert.deepEqual(profile.phases,['要件定義'])
 assert.deepEqual(profile.styles,['受託開発'])
 assert.doesNotMatch(JSON.stringify(profile),/派遣元テスト|派遣先テスト|社内構築|移行|データの検証/)
 for(const change of [{projectFrom:'2018-03'},{projectFrom:'2021-13'},{projectTo:'2019-06'},{projectTo:'2026-01'},{projectFrom:''},{workMode:'不正'}]){
   await save([{...saved,additionalProjects:[{...extra,...change}]}],400)
 }
 for(const value of ['不正',[null],Array(50).fill({projectName:'上限確認'})]){
   await save([{...saved,additionalProjects:value}],400)
 }
 assert.deepEqual((await call(ownDesk)).engineer.careers,[saved])
 // A save from an earlier client must not silently erase the extra assignments.
 await save([{...employer,id:saved.id}])
 assert.deepEqual((await call(ownDesk)).engineer.careers,[saved])
 const removed=await save([{...saved,additionalProjects:[]}])
 assert.equal(removed.engineer.careers[0].id,saved.id)
 assert.equal(removed.engineer.careers[0].additionalProjects,undefined)
 assert.deepEqual((await call(ownDesk+'&summary=matching')).profile.skills,['Linux'])
})

test('案件の追加・切替・複製・削除で未保存の内容を分離し、会社の並べ替え・複製にも追従する',async t=>{
 const employer={id:'A',company:'同じ会社',role:'開発',from:'2018-10',projectName:'旧案件',environment:'Linux'}
 const meta=['clientName','projectFrom','projectTo'].map(projectField=>({dataset:{projectField},value:'',validity:{}}))
 let saved,confirm,change
 const select={options:[{}],selectedIndex:0,replaceChildren(...options){this.options=options},focus(){},
   matches:s=>s==='[data-project-select]',closest:()=>sheet,dispatchEvent(){change({target:select})}}
 const nodes={'[data-project-select]':select,'[data-project-count]':{},'.eg-project-error':{},'[data-eg="removeProject"]':{}}
 const box={dataset:{projects:'[]'},removeAttribute(){},scrollIntoView(){},querySelector:s=>nodes[s],
   querySelectorAll:s=>s==='[data-project-field]'?meta:[]}
 const {rows,click,form,added}=careerEditor(t,[employer,{id:'B',from:'2021-05',company:'別会社',role:'管理'}],form=>{
   const row=form.querySelectorAll('[data-segment="careers"]')[0]
   const query=row.querySelector,find=form.querySelector
   row.querySelector=s=>s==='[data-projects]'?box:query(s)
   form.querySelector=s=>s==='.pt-error'?{}:find(s)
   form.addEventListener=(type,fn)=>{if(type==='change')change=fn}
   return {editForm(){return confirm={closest:()=>({close(){}})}},save:request=>{saved=request.data.careers}}
 })
 const sheet=rows[0],field=key=>sheet.controls.find(el=>el.name.endsWith('-'+key))
 const choose=i=>{select.selectedIndex=i;change({target:select})}
 const submit=()=>form.onsubmit({preventDefault(){}})
 click('addProject')
 assert.equal(field('projectName').value,'')
 assert.equal(field('company').value,'同じ会社')
 field('projectName').value='追加案件'
 field('environment').value='Python'
 meta[0].value='派遣先B'
 meta[1].value='2020-01'
 click('copyProject')
 assert.equal(field('environment').value,'Python')
 assert.equal(meta[0].value,'派遣先B')
 field('environment').value='SQL'
 choose(0)
 assert.equal(field('environment').value,'Linux')
 assert.equal(meta[0].value,'')
 choose(1)
 assert.equal(field('environment').value,'Python')
 click('sortCareersDesc')
 assert.equal(rows[1],sheet)
 click('copyCareer',1)
 assert.match(added[0],/data-project-count[^>]*>3件/)
 assert.doesNotMatch(added[0],/data-career-id=/)
 await submit()
 assert.equal(saved[0].id,'B')
 assert.equal(saved[1].id,'A')
 assert.equal(saved[1].projectName,'旧案件')
 assert.deepEqual(saved[1].additionalProjects.map(x=>x.environment),['Python','SQL'])
 choose(2)
 click('removeProject',1)
 assert.equal(select.options.length,3)
 confirm.onsubmit({preventDefault(){}})
 assert.equal(select.options.length,2)
 await submit()
 assert.equal(saved[1].additionalProjects.length,1)
 assert.equal(saved[1].additionalProjects[0].clientName,'派遣先B')
 meta[1].value='2016-01'
 choose(0)
 saved=null
 await submit()
 assert.equal(saved,null)
 assert.equal(select.selectedIndex,1)
 assert.match(nodes['.eg-project-error'].textContent,/在籍期間/)
 meta[1].value='2020-01'
 choose(0)
 click('removeProject',1)
 confirm.onsubmit({preventDefault(){}})
 await submit()
 assert.equal(saved[1].projectName,'追加案件')
 assert.deepEqual(saved[1].additionalProjects,[])
})

// Drive the real school actions alongside one employer to catch cross-list changes.
function schoolEditor(t,records){
 const rows=[],added=[],confirmations=[],sort=[{},{}],quantity={value:'1'},add={},drop={}
 const control=()=>({setAttribute(k,v){this[k]=v}})
 function sheet(item){
   const i=rows.length,number={textContent:(i+1)+'校目'},pick={...control(),closest:()=>row,focus(){row.focused=true}}
   const nodes={'[data-school-number]':number,'[data-school-name]':{},'[data-pick-row]':pick,
     '[data-eg="removeSchool"]':control(),'[data-eg="copySchool"]':{},table:control()}
   const fields=Object.fromEntries(['outDate','school','degree','faculty','department','major','graduation','inYear','inMonth'].map(key=>[key,{
     ...control(),name:`schools-${i}-${key}`,value:item[key]??'',dataset:{},validity:{valid:true},
     focus(){row.focused=true},closest:()=>row
   }]))
   fields.outDate.nextElementSibling={...control(),matches:s=>s==='.eg-month-open'}
   if(item.partial)fields.outDate.dataset.partial=item.partial
   const row={dataset:{},fields,nodes,pick,number,querySelectorAll:()=>Object.values(fields),
     querySelector:s=>nodes[s]??fields.outDate,scrollIntoView(){this.scrolled=true},remove(){rows.splice(rows.indexOf(row),1)}}
   rows.push(row)
 }
 records.forEach(sheet)
 const box={children:rows,get childElementCount(){return rows.length},get lastElementChild(){return rows.at(-1)},
   querySelector:()=>rows.find(row=>row.pick.checked),replaceChildren(...sorted){rows.splice(0,rows.length,...sorted)},
   insertAdjacentHTML(where,html){
     assert.equal(where,'beforeend')
     added.push(html)
     for(const record of html.split('<div data-segment="schools">').slice(1)){
       const item=Object.fromEntries([...record.matchAll(/name="schools-\d+-(\w+)" value="([^"]*)"/g)].map(m=>[m[1],m[2]]))
       item.partial=record.match(/data-partial="([^"]+)"/)?.[1]
       sheet(item)
     }
   }}
 const nodes={'[data-segments="schools"]':box,'[data-school-quantity]':quantity,'[data-eg="newSchool"]':add,
   '[data-eg="deleteRows"][data-id="schools"]':drop,'.pt-error':{}}
 let saved
 const employer={id:'unchanged',from:'2020-01',role:'開発',company:'勤務先'}
 const {form,rows:careers,messages}=careerEditor(t,[employer],form=>{
   const one=form.querySelector,all=form.querySelectorAll
   form.querySelector=s=>nodes[s]??one(s)
   form.querySelectorAll=s=>{
     if(s==='[data-segment="schools"]')return rows
     if(s==='[data-pick-row="schools"]:checked')return rows.filter(r=>r.pick.checked).map(r=>r.pick)
     if(s.includes('copySchool'))return [add,...rows.map(r=>r.nodes['[data-eg="copySchool"]'])]
     if(s.includes('sortSchools'))return sort
     return all(s)
   }
   return {editForm(title,html){
     const dialog={title,html,closest:()=>({close(){}})}
     confirmations.push(dialog)
     return dialog
   },save:change=>{saved=change.data}}
 })
 function click(eg,i=0){
   const target={dataset:{eg,id:'schools'},closest:s=>s==='[data-segment]'?rows[i]:target}
   form.onclick({target})
 }
 const save=async()=>{await form.onsubmit({preventDefault(){}});return saved}
 return {form,rows,added,careers,quantity,add,sort,confirmations,click,save,messages}
}

test('学校を複製すると編集中の卒業年月・学校名・学部・専攻・区分と旧入学年月を引き継ぎ、職歴には影響しない',async t=>{
 const call=trial(t)
 const editor=schoolEditor(t,[{school:'初期名',degree:'大学卒業',outDate:'2021-02',inYear:'2017',inMonth:'4',faculty:'工学部',department:'情報学科',major:'情報工学',graduation:'卒業'}])
 const {rows,form,click,added,messages}=editor
 const first=rows[0]
 first.fields.school.value='編集後の学校'
 first.fields.outDate.value='2021-10'
 first.pick.checked=true
 click('copySchool')
 assert.equal(rows.length,2)
 assert.equal(rows[0],first)
 assert.ok(rows[1].focused&&rows[1].scrolled&&!rows[1].pick.checked)
 assert.equal(messages.at(-1),'学歴を1校複製しました。')
 assert.equal(form.dataset.dirty,'yes')
 assert.match(added[0],/name="schools-1-outDate" value="2021-10"/)
 assert.match(added[0],/name="schools-1-degree"[^]*?value="大学卒業" selected/)
 assert.match(added[0],/name="schools-1-graduation"[^]*?value="卒業" selected/)
 for(const k of ['school','faculty','department','major','inYear','inMonth'])assert.equal(rows[1].fields[k].value,first.fields[k].value)
 rows[1].fields.school.value='別の学校'
 const values=await editor.save()
 assert.equal(values.careers[0].id,'unchanged')
 assert.deepEqual(values.schools.map(s=>[s.school,s.outYear,s.outMonth]),[['編集後の学校','2021','10'],['別の学校','2021','10']])
 const w=await call(ownDesk,'engineerSection','education',{schools:values.schools})
 assert.deepEqual(w.engineer.education.schools.map(s=>s.school),['編集後の学校','別の学校'])
 const page=engineerPage('education',w)
 assert.match(page,/入力欄 2校分 \/ 最大50校　入力済み 2校/)
 assert.equal((page.match(/data-eg="copySchool"/g)||[]).length,2)
 assert.equal((page.match(/data-eg="addSchool"/g)||[]).length,3)
 assert.match(page,/aria-label="2校目の学歴を削除"/)
 assert.match(page,/aria-label="卒業年月で並べ替え"/)
})

test('卒業年月を数値順に並替、同月は安定、年だけの学歴は同年の最後、年なしは末尾で再採番',async t=>{
 const e=schoolEditor(t,[
   {school:'在学中'},{school:'二月',outDate:'2023-02'},{school:'年のみ',partial:'2023-',outDate:'2023年--月'},
   {school:'一校目',outDate:'2023-10'},{school:'前年',outDate:'2022-12'},{school:'二校目',outDate:'2021-01'},
   {school:'月のみ',partial:'-03',outDate:'----年03月'},{}
 ])
 const {rows,careers,click,form,messages}=e,original=[...rows]
 original[5].fields.outDate.value='2023-10'
 original[5].pick.checked=true
 for(const [suffix,order,label] of [['Desc',[3,5,1,2,4,0,6,7],'新しい順'],['Asc',[4,1,3,5,2,0,6,7],'古い順']]){
   delete form.dataset.dirty
   click('sortSchools'+suffix)
   assert.equal(form.dataset.dirty,'yes')
   assert.equal(messages.at(-1),'卒業年月（'+label+'）に並び替えました。')
   for(const [i,source] of order.entries()){
     const row=rows[i]
     assert.equal(row,original[source])
     assert.equal(row.number.textContent,(i+1)+'校目')
     assert.equal(row.pick['aria-label'],'学歴 '+(i+1)+'を選択')
     assert.equal(row.nodes['[data-eg="removeSchool"]']['aria-label'],(i+1)+'校目の学歴を削除')
     assert.equal(row.fields.outDate.nextElementSibling['aria-label'],'学歴 '+(i+1)+'の卒業年月を選択')
     for(const [k,el] of Object.entries(row.fields))assert.equal(el.name,'schools-'+i+'-'+k)
   }
   assert.ok(rows[order.indexOf(5)].pick.checked)
   assert.equal(careers[0].dataset.careerId,'unchanged')
   const values=await e.save()
   assert.deepEqual(values.schools.map(s=>s.school),order.slice(0,-1).map(i=>original[i].fields.school.value))
 }
 click('copySchool',4)
 assert.equal(rows.at(-1).fields.outDate.dataset.partial,'2023-')
 const data=await e.save()
 assert.deepEqual(data.schools.slice(-2).map(s=>[s.outYear,s.outMonth]),[['','3'],['2023','']])
})
test('1校追加・まとめて追加・個別削除と選択削除は他の学校を保持し、全削除後は空の1校を表示',async t=>{
 const e=schoolEditor(t,[{school:'甲校'},{school:'乙校'},{school:'丙校'}])
 const {rows,click,confirmations,sort}=e
 click('addSchool')
 assert.equal(rows.length,4)
 e.quantity.value='2'
 click('newSchool')
 assert.equal(rows.length,6)
 click('removeSchool',3)
 assert.equal(rows.length,5)
 assert.equal(confirmations.length,0)
 click('removeSchool',1)
 assert.equal(rows.length,5)
 assert.match(confirmations[0].html,/乙校/)
 assert.doesNotMatch(confirmations[0].html,/甲校|丙校/)
 confirmations[0].onsubmit({preventDefault(){}})
 assert.equal(rows.length,4)
 assert.equal(rows[1].fields.school.value,'丙校')
 assert.equal(rows[1].fields.school.name,'schools-1-school')
 for(const r of rows)r.pick.checked=true
 click('deleteRows')
 assert.match(confirmations[1].html,/甲校.*丙校/)
 confirmations[1].onsubmit({preventDefault(){}})
 assert.equal(rows.length,1)
 assert.equal(rows[0].number.textContent,'1校目')
 assert.ok(sort.every(b=>b.disabled))
 assert.deepEqual((await e.save()).schools,[])
})
test('学歴は50校で追加・複製を停止し、1校削除すると再開できる',t=>{
 const {rows,click,quantity,add,sort}=schoolEditor(t,Array.from({length:49},()=>({})))
 const locked=row=>row.nodes['[data-eg="copySchool"]'].disabled
 assert.ok(!quantity.disabled&&!add.disabled)
 click('copySchool')
 assert.equal(rows.length,50)
 assert.ok(rows.every(locked)&&quantity.disabled&&add.disabled)
 assert.ok(sort.every(b=>!b.disabled))
 click('copySchool')
 assert.equal(rows.length,50)
 click('removeSchool',0)
 assert.equal(rows.length,49)
 assert.ok(!rows.some(locked)&&!quantity.disabled&&!add.disabled)
})

import {birthValue} from '../public/career-month.js'
import {birthText} from '../public/engineer-model.js'
test('生年月日は卒業年月と同じ西暦4桁・12か月に対応し、日を補わず未来や存在しない日を拒否する',()=>{
 const now='2026-07-17'
 for(let m=1;m<=12;m++)assert.equal(birthValue('１９９０',m,'',now),historyMonthValue('1990',m))
 assert.equal(birthValue('2000',2,'29',now),'2000-02-29')
 assert.equal(birthValue('2026',7,'17',now),now)
 for(const args of [['1900',2,'29'],['2001',2,'29'],['1999',4,'31'],['1999',13,''],['1899',1,''],['999',2,''],['2026',8,''],['2026',7,'18']])assert.equal(birthValue(...args,now),'')
 assert.equal(birthText('2000-02'),'2000年02月')
 assert.equal(birthText('2000-02-29'),'2000年02月29日')
 assert.equal(ageOn('1999-06',now),27)
 assert.equal(ageOn('1999-07',now),'26〜27')
 assert.equal(ageOn('1999-07','2026-07-31'),27)
 assert.equal(ageOn('1999-08',now),26)
})
test('概要の修正と更新は氏名・職種・誕生日・就業先を連動し、他の項目と台帳を維持する',async t=>{
 const call=trial(t),save=(id,data,code)=>call(ownDesk,'engineerSection',id,data,code)
 const plans={events:()=>[],needs:()=>false,statusOf:()=>''}
 const w=await call(ownDesk)
 const page=engineerPage('home',w,plans)
 assert.match(page,/基本情報を編集[\s\S]*契約終了日[\s\S]*基本情報を修正/)
 const form=engineerPage('home',w,plans,{role:'新職種',birth:'1998-02'})
 assert.match(form,/新職種/)
 assert.match(form,/生年月日を選択[\s\S]*1998年02月/)
 assert.match(form,/キャンセル[\s\S]*type="submit"[^>]*>更新する/)
 assert.doesNotMatch(form,/name="(?:memberNumber|memberType)"/)
 const profile={...w.engineer.basic,gender:'否回答',familyKana:'テスト',birth:'2000-02-29',scout:'受け付ける'}
 await save('basic',profile)
 await save('contract',{...w.engineer.contract,start:'2023-04-01',end:'2024-03-31',hostDept:'保存部署',renewal:'確認中'})
 const patch={family:'試験',given:'太郎',role:'職種サンプル',employer:'架空の派遣会社',department:'自社の部署',host:'架空の派遣先',end:'2024-04-30'}
 await save('overview',patch)
 const result=await call(ownDesk)
 const {basic,contract}=result.engineer
 assert.equal(basic.birth,profile.birth)
 assert.equal(basic.familyKana,profile.familyKana)
 assert.equal(basic.gender,profile.gender)
 assert.equal(basic.scout,profile.scout)
 assert.equal(contract.hostDept,'保存部署')
 assert.equal(contract.renewal,'確認中')
 for(const [key,value] of Object.entries(patch))assert.equal(basic[key]??contract[key],value)
 assert.equal(result.person.role,w.person.role)
 assert.match(engineerPage('home',result,plans),/試験 太郎[\s\S]*職種サンプル[\s\S]*2000年02月29日/)
 await save('overview',{birth:'1995-06'})
 const after=await call(ownDesk)
 assert.equal(after.engineer.basic.birth,'1995-06')
 assert.match(engineerPage('basic',after),/1995年06月/)
 assert.deepEqual(after.engineer.contract,contract)
 for(const role of ['hr','sales',desk('engineer','e:E02')])assert.doesNotMatch(JSON.stringify(await call(role)),/職種サンプル|架空の派遣会社|自社の部署/)
})
test('概要では権限外の更新・不正な日付を拒否し、一部だけ保存しない',async t=>{
 const call=trial(t)
 const update=(p,code)=>call(ownDesk,'engineerSection','overview',p,code)
 const end=day(today,30)
 const before=await call(ownDesk,'engineerSection','contract',{start:today,end})
 await update({family:'反映不可',end:day(today,-1)},400)
 for(const birth of ['1988-00','1999-13','2001-02-29',day(today,40).slice(0,7)])await update({birth,host:'反映不可'},400)
 for(const key of ['memberNumber','memberType','scout','gender','start','__proto__'])await update({[key]:'不可'},400)
 for(const role of [desk('freelance'),desk('sales'),desk('hr')])await call(role,'engineerSection','overview',{family:'反映不可'},403)
 const after=await call(ownDesk)
 assert.deepEqual(after.engineer.basic,before.engineer.basic)
 assert.deepEqual(after.engineer.contract,before.engineer.contract)
})
test('本人基本情報は派遣社員・フリーランスともに生年月のみ、年月日、解除に対応',async t=>{
 const call=trial(t)
 for(const role of [ownDesk,desk('freelance')]){
   const basic=w=>w.freelanceBasic??w.engineer?.basic??{}
   for(const birth of ['1998-11','1998-11-30','']){
     const data=basic(await call(role))
     await call(role,'engineerSection','basic',{...data,birth})
     const w=await call(role)
     assert.equal(basic(w).birth,birth)
     assert.ok(engineerPage('basic',w).includes(birthText(birth)||'年月を選択'))
   }
 }
})

import {trainingSchoolFromCourse} from '../public/engineer-model.js'

test('職業訓練校の通学歴を独立して保存し、既存の学歴・職歴・講座や他の会員に影響しない',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const course={org:'試作 <情報> 訓練校',name:'開発実習',start:'2020-04-12',end:'2020-10-22',status:'修了',skills:'Python、SQL',result:'設計課題'}
 const log=await call(ownDesk,'training','',course)
 const record=trainingSchoolFromCourse(log.engineer.courses.find(c=>c.name===course.name))
 assert.deepEqual(record,{school:course.org,course:course.name,from:'2020-04',to:'2020-10',status:'修了',skills:course.skills,content:'',result:course.result})
 const other={...record,school:'架空職業能力開発校',from:'2026-10',to:'',status:'受講中',result:'設計\n検証'}
 const schools=[{school:'テスト高校',outYear:'2019',outMonth:'3'}]
 const career={company:'架空会社',role:'運用',from:'2021-02',environment:'【OS】Linux'}
 const save=(data,code)=>call(ownDesk,'engineerSection','education',data,code)
 const saved=await save({schools,careers:[career],trainingSchools:[{},record,other]})
 const {engineer}=await call(ownDesk)
 assert.deepEqual(engineer.education.trainingSchools,[record,other])
 assert.equal(engineer.education.schools[0].school,schools[0].school)
 assert.equal(engineer.careers.length,1)
 const html=engineerPage('education',saved)
 assert.ok(html.indexOf('eg-school-sheet')<html.indexOf('eg-training-sheet')&&html.indexOf('eg-training-sheet')<html.indexOf('eg-career-sheet'))
 assert.equal((html.match(/class="eg-training-sheet"/g)||[]).length,2)
 assert.match(html,/試作 &lt;情報&gt; 訓練校/)
 assert.match(html,/2020年10月/)
 assert.match(html,/職業訓練校 2の入校年月を選択/)
 assert.match(html,/name="trainingSchools-1-result"[^>]*>設計\n検証<\/textarea>/)
 assert.match(html,/職業訓練・研修から転記/)
 const profile=(await call(ownDesk+'&summary=matching')).profile
 assert.deepEqual(profile.skills,['Linux'])
 assert.equal(profile.count,1)
 assert.doesNotMatch(JSON.stringify(await call('sales&desk=engineer&actor=e:E02')),/架空職業能力開発校/)
 assert.doesNotMatch(JSON.stringify(await call('sales&desk=hr&summary=career')),/設計課題|架空職業能力開発校/)
 const legacy=await save({schools,careers:engineer.careers})
 assert.deepEqual(legacy.engineer.education.trainingSchools,[record,other])
 const removed=await save({schools,trainingSchools:[]})
 assert.deepEqual(removed.engineer.education.trainingSchools,[])
 assert.deepEqual(removed.engineer.careers,engineer.careers)
 assert.deepEqual(removed.engineer.courses,log.engineer.courses)
})

test('通学歴の7番は訓練内容、8番は成果。旧欄の文章を残し、個別に更新できる',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const save=record=>call(ownDesk,'engineerSection','education',{schools:[],trainingSchools:[record]})
 const old={school:'架空訓練校',result:'旧欄の実習内容\n成果物'}
 const saved=await save(old)
 const table=engineerPage('education',saved).split('<table class="eg-training-sheet"')[1].split('</table>')[0]
 const rows=table.split('<tr><td>')
 assert.equal(rows.length,9)
 assert.match(rows[7],/^7<\/td><th[^>]*>訓練内容<\/th>.*<textarea [^>]*name="trainingSchools-0-content"[^>]*><\/textarea>/s)
 assert.match(rows[8],/^8<\/td><th[^>]*>成果<\/th>.*<textarea [^>]*name="trainingSchools-0-result"[^>]*>旧欄の実習内容\n成果物<\/textarea>/s)
 const content='画面設計\nWeb開発演習'
 await save({...old,content})
 const [record]=(await call(ownDesk)).engineer.education.trainingSchools
 assert.equal(record.content,content)
 assert.equal(record.result,old.result)
 await save({...record,result:'在庫管理アプリ'})
 const [edited]=(await call(ownDesk)).engineer.education.trainingSchools
 assert.equal(edited.content,content)
 assert.equal(edited.result,'在庫管理アプリ')
})

test('通学歴は期間・状況・文字数を検証し、最大50校、空行除外、旧画面からの更新にも対応',async t=>{
 const call=trial(t)
 await call(ownDesk)
 const save=(trainingSchools,code)=>call(ownDesk,'engineerSection','education',{schools:[],trainingSchools},code)
 const base={school:'検証校',from:'2021-04',to:'2021-09',status:'修了'}
 const list=Array.from({length:50},(_,i)=>({...base,course:'コース'+i}))
 const w=await save(list)
 const page=engineerPage('education',w)
 assert.match(page,/data-eg="newTrainingSchool" disabled/)
 assert.equal((page.match(/data-eg="copyTrainingSchool"[^>]*disabled/g)||[]).length,50)
 for(const change of [{from:'2021-10'},{to:'2021-13'},{from:'2021-00'},{from:'20-01'},{school:'  '},{status:'不明'},{course:'X'.repeat(151)},{content:'訓'.repeat(1001)},{result:'実'.repeat(1001)},{skills:[]}])
   await save([{...base,...change}],400)
 for(const invalid of [[null],{},null,[...list,base]])await save(invalid,400)
 assert.deepEqual((await call(ownDesk)).engineer.education.trainingSchools,w.engineer.education.trainingSchools)
 const draft=engineerPage('education',w,null,{schools:[],careers:[],trainingSchools:[{},base]})
 assert.match(draft,/name="trainingSchools-1-school" value="検証校"/)
 assert.equal((await save([{},base,{}])).engineer.education.trainingSchools.length,1)
})
