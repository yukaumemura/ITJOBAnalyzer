import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {day,tokyo} from '../public/work-model.js'
import {newProtection} from '../lib/member-access.mjs'
import {workRequest} from '../lib/work.mjs'
const today=tokyo(), end=day(today,45)
const job={title:'基盤運用',client:'試験商事（架空）',city:'愛知県豊田市',site:'試験工場',task:'システムの運用',start:today,end,skills:'Linux、AWS',target:Array(10).fill(null),count:1,shift:'日勤',transfer:'なし',remote:'出社',ot:10,years:1,team:2}
function trial(t){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+f,'utf8'))
  db.exec("INSERT INTO site_memberships(owner_id,display_name,version) VALUES ('a','a','1'),('b','b','1')")
  const d1={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args)})})}
  let revision=null,adminCookie=''
  const email='owner@example.invalid'
  const grant=()=>{
    const admin=newProtection(crypto.randomUUID())
    db.prepare('INSERT INTO site_admin_access VALUES(?,?,?)').run('guest','test',JSON.stringify(admin.lock))
    adminCookie='__Host-itja-admin='+admin.token
  }
  const call=async(role,action,id='',data={},status=200,owner='a',extra={})=>{
    const body=action?JSON.stringify({action,id,data,revision,...extra}):undefined
    const req=new Request('https://unit.test/api/work?role='+role,{headers:{cookie:adminCookie,'oai-authenticated-user-email':email,'oai-authenticated-user-id':owner,'content-type':'application/json','x-itja-request':'work'},method:body?'POST':'GET',body})
    const res=await workRequest(req,d1,false,undefined,email),x=await res.json()
    assert.equal(res.status,status,x.message||role+' '+action)
    if(status===200&&owner==='a')revision=x.revision
    return x
  }
  return Object.assign(call,{grant})
}

const client='client&board=client',agency=name=>'sales&board=agency&org='+encodeURIComponent(name)
const user='sales&board=support',admin='sales&board=operator'
const reply={owner:'営業A',result:'対応可',note:'教育担当1名'}
test('未登録の問い合わせと運営回答・再質問。別利用者や業務画面には非表示',async t=>{
  const call=trial(t)
  const d={title:'求人の相談',category:'操作方法',body:'質問です。'}
  const res=await call(user,'ticket','',d,200,'guest')
  const {id,no}=res.items[0]
  assert.equal(no,'Q-00001')
  await call(client,null,'',{},403,'guest')
  await call(user,'answer',id,{body:'無効'},403,'guest',{revision:res.revision})
  await call(admin,null,'',{},403,'guest')
  await call(admin,'answer',id,{body:'不可',status:'回答済み'},403,'guest',{revision:res.revision})
  call.grant()
  await call(admin,null,'',{},403,'a')
  const r=await call(admin,'answer',id,{body:'回答',status:'回答済み'},200,'guest',{revision:res.revision})
  assert.equal(r.items[0].status,'回答済み')
  const add=await call(user,'followup',id,{body:'再質問'},200,'guest',{revision:r.revision})
  assert.equal(add.items[0].thread.length,3)
  assert.equal(add.items[0].status,'受付済み')
  assert.deepEqual((await call(user)).items,[])
  await call(user,'ticket','',{...d,body:' '},400)
  await call(user,'ticket','',d)
  const w=await call('sales')
  assert.ok(!w.support&&!JSON.stringify(w).includes(d.title))
})
test('下書き・複数宛発行・一時停止・再開・修正・削除・復元と宛先制限',async t=>{
  const call=trial(t)
  const {org,agencies:[a,b,c]}=await call(client)
  const targets=[a,b]
  const draft=await call(client,'saveDraft','',{terms:{title:job.title},targets})
  const id=draft.focus
  assert.ok(!((await call(agency(a))).items.some(x=>x.id===id)))
  await call(client,'issue',id,{terms:job,targets:[]},400)
  await call(client,'issue',id,{terms:job,targets:[a,a]},400)
  await call(client,'issue',id,{terms:job,targets},409,'a',{revision:null})
  const live=await call(client,'issue',id,{terms:job,targets})
  assert.equal(live.items[0].terms.client,org)
  const received=(await call(agency(a))).items[0]
  assert.equal(received.id,id);assert.ok(!received.targets&&!received.history)
  assert.equal(received.issuedAt.slice(0,10),today)
  assert.equal(received.firstReplyAt,undefined)
  assert.ok(!(await call(agency(c))).items.some(x=>x.id===id))
  await call(agency(c),'replyJob',id,reply,403)
  await call(agency(a),'readJob',id)
  await call(agency(a),'replyJob',id,reply)
  const first=(await call(agency(a))).items[0]
  assert.equal(first.firstReplyAt,first.reply.at)
  assert.equal(first.firstReplyAt.slice(0,10),today)
  assert.ok(!(await call(agency(b))).items[0].reply)
  await call(client,'pauseOne',id,{agency:a})
  await call(agency(a),'replyJob',id,reply,403)
  assert.equal((await call(agency(b))).items[0].status,'発行中')
  await call(client,'resumeOne',id,{agency:a})
  await call(client,'pause',id,{reason:'募集を見直し'})
  await call(agency(b),'readJob',id,{},403)
  const v2=await call(client,'edit',id,{terms:{...job,city:'刈谷市'},targets:[a,c]})
  assert.equal(v2.items[0].version,2)
  assert.ok(v2.items[0].targets.every(t=>!t.firstReplyAt&&t.issuedAt))
  assert.equal(v2.items[0].status,'停止中')
  const removed=(await call(agency(b))).items[0]
  assert.equal(removed.status,'取り下げ');assert.ok(!removed.terms)
  await call(client,'resume',id)
  await call(client,'award',id,{agency:a},403)
  assert.equal((await call(agency(c))).items[0].terms.city,'刈谷市')
  await call(client,'remove',id)
  assert.ok(!(await call(agency(c))).items[0].terms)
  assert.equal((await call(client,'restore',id)).items[0].status,'下書き')
  assert.ok(!(await call(agency(a))).items[0].terms)
  await call(client,'issue',id,{terms:job,targets:[a]})
  assert.equal((await call(agency(a))).items[0].status,'発行中')
  assert.ok(!(await call('sales')).board)
  assert.ok(!(await call(client,null,'',{},200,'b')).items.some(x=>x.id===id))
})
test('発注は対応可の1社だけ。案件登録は一度、別の派遣先は操作不可',async t=>{
  const call=trial(t),name='試作企業',a='A社',b='B社'
  const org=client+'&org='+encodeURIComponent(name)
  await call('sales&board=client',null,'',{},403)
  await call(client,'addClient','',{name})
  const res=await call(org,'issue','',{terms:job,targets:[a,b]}),id=res.focus
  await call(client+'&org='+encodeURIComponent(res.organizations.at(-1)),'remove',id,{},403)
  await call(agency(b),'replyJob',id,{...reply,result:'辞退'})
  await call(org,'award',id,{agency:b},403)
  await call(agency(a),'replyJob',id,reply)
  const done=await call(org,'award',id,{agency:a})
  assert.equal(done.items[0].status,'発注済み')
  assert.equal((await call(agency(b))).items[0].status,'募集終了')
  assert.equal((await call(agency(a))).items[0].jobId,done.items[0].jobId)
  await call(org,'award',id,{agency:a},403)
  await call(org,'remove',id,{},403)
  const jobs=(await call('sales')).jobs.filter(j=>j.publication===id)
  assert.equal(jobs.length,1);assert.equal(jobs[0].stage,'受注')
  assert.equal((await call('client&client='+encodeURIComponent(name))).jobs[0].id,jobs[0].id)
})
test('拠点を移行し、所属・入力・二重登録を検査。求人、受信、受注にその時点の情報を固定する',async t=>{
  const call=trial(t),base=await call(client)
  assert.deepEqual(base.locations.map(l=>l.name).sort(),['本社','元町工場','高岡工場'].sort())
  const a=base.agencies[0],id=base.locations[0].id
  const loc={...base.locations[0],station:'試験駅',parking:'条件付き',bike:'あり',moped:'なし',shuttle:'あり',minutes:'17',grad:'積極的',mid:'条件付き',address:'仮想町2',asOf:today}
  await call(client,'saveLocation',id,{...loc,mid:'ほぼ採用'},400)
  await call(client,'saveLocation',id,{...loc,minutes:500},400)
  await call(client,'saveLocation','',loc,400)
  await call(agency(a),'saveLocation',id,loc,403)
  const other=client+'&org='+encodeURIComponent(base.organizations[1])
  await call(other,'saveLocation',id,loc,403)
  await call(other,'issue','',{locationId:id,terms:job,targets:[a]},403)
  const x=await call(client,'saveLocation',id,loc)
  assert.equal(x.locations[0].minutes,17)
  assert.equal((await call(agency(a))).locations,undefined)
  const pub={locationId:id,terms:{...job,location:{name:'架空上書き'}},targets:[a]}
  const live=await call(client,'issue','',pub)
  assert.equal(live.items[0].terms.site,loc.name)
  await call(client,'saveLocation',id,{...loc,parking:'なし',shuttle:'なし'})
  const received=(await call(agency(a))).items.find(p=>p.id===live.focus)
  assert.equal(received.terms.location.parking,'条件付き')
  assert.equal(received.terms.location.station,'試験駅')
  assert.equal(received.terms.location.mid,'条件付き')
  assert.ok(!JSON.stringify(await call(client,null,'',{},200,'b')).includes('試験駅'))
  await call(client,'archiveLocation',id)
  await call(client,'issue','',pub,400)
  await call(client,'edit',live.focus,{...pub,locationId:'keep'})
  await call(agency(a),'replyJob',live.focus,reply)
  await call(client,'award',live.focus,{agency:a})
  const booked=(await call('sales')).jobs.find(j=>j.publication===live.focus)
  assert.equal(booked.location.parking,'条件付き')
  const restore=await call(client,'restoreLocation',id)
  assert.equal(restore.locations[0].shuttle,'なし')
  assert.equal(restore.locations[0].minutes,undefined)
  assert.equal(restore.locations[0].archived,false)
  const added=await call(client,'saveLocation','',{...loc,name:'試作支店',type:'支店'})
  assert.equal(added.locations.length,4)
})
test('手入力した派遣先の支店は当該会社だけに追加し、受入方針と通勤の未確認項目を点検',async t=>{
  const {reviewPost}=await import('../public/post-review.js')
  const call=trial(t)
  const base=await call(client)
  assert.equal(base.locations.find(x=>x.name==='元町工場').demo,true)
  const org='テスト開発（架空）',url=client+'&org='+encodeURIComponent(org)
  await call(client,'addClient','',{name:org})
  const result=await call(url,'saveLocation','',{name:'テスト支店',city:'岐阜県土岐市',type:'支店',grad:'現在は対象外',mid:'現在は対象外',shuttle:'あり'})
  const l=result.locations[0]
  assert.equal(l.parking,'未確認')
  const issue=reviewPost({...job,beginners:1,location:l},['テスト'],[],'',today)
  assert.ok(issue.issues.some(([k])=>k==='未経験者の受入枠'))
  assert.ok(issue.issues.some(([k])=>k==='通勤バス'))
  assert.ok(!(await call(client+'&org='+encodeURIComponent(base.org))).locations.some(x=>x.id===l.id))
})

const courses=[{name:'製造現場のIT入門',stage:'配属前研修',dispatch:'条件付き',duration:'2週間',hours:'勤務時間内',cost:'会社負担',asOf:today}]
test('企業ステータスの研修メモを企業・所有者ごとに保存し、空欄とサンプルへの復帰を区別する',async t=>{
  const call=trial(t),org='hr&board=education&org=C007',other='hr&board=education&org=C244'
  assert.equal((await call(org,null,'',{},200,'guest')).member,false)
  await call(org,'savePrograms','',{programs:courses},403,'guest')
  await call('engineer&board=education&org=C007','savePrograms','',{programs:courses},403)
  const current=await call(org,'savePrograms','',{programs:courses})
  assert.deepEqual(current.programs,courses)
  assert.equal((await call(other)).programs,null)
  assert.equal((await call(org,null,'',{},200,'b')).programs,null)
  assert.equal((await call('sales')).education,undefined)
  await call(org,'savePrograms','',{programs:[]},409,'a',{revision:null})
  assert.deepEqual((await call(org)).programs,courses)
  assert.deepEqual((await call(org,'savePrograms','',{programs:[]})).programs,[])
  assert.equal((await call(org,'resetPrograms')).programs,null)
})
test('研修の必須項目、重複、選択肢、長さ、実在日、件数、企業IDを検査',async t=>{
  const call=trial(t)
  for(const programs of [null,{},[null],[{name:'　'}],[{name:'IT'}, {name:'Ｉ ｔ'}],[{name:'研修',stage:'不明'}],
    [{name:'研修',dispatch:'不明'}],[{name:'研修',cost:1}],[{name:'研修',content:'あ'.repeat(601)}],[{name:'研修',asOf:'2024-02-31'}],
    [{name:'研修',asOf:day(today,1)}],Array.from({length:9},(_,i)=>({name:'研修'+i}))])await call(client,'savePrograms','',{programs},400)
  for(const key of ['C000','C245','__proto__',''])await call('hr&board=education&org='+key,null,'',{},400)
  assert.deepEqual((await call(client,'savePrograms','',{programs:[{name:' 入門 ',extra:'私的情報'}]})).programs,[{name:'入門'}])
})
test('派遣先の企業共通研修を求人に任意で添付し、更新、維持、受注までの内容を検査',async t=>{
  const call=trial(t),w=await call(client),a=w.agencies[0],payload={terms:{...job,programs:[{name:'無効'}]},targets:[a]}
  await call(agency(a),'savePrograms','',{programs:courses},403)
  await call(client,'savePrograms','',{programs:courses})
  assert.deepEqual((await call(client)).programs,courses)
  assert.deepEqual((await call(client+'&org='+encodeURIComponent(w.organizations[1]))).programs,[])
  assert.equal((await call(agency(a))).programs,undefined)
  await call(client,'issue','',{...payload,educationMode:'keep'},403)
  const none=await call(client,'saveDraft','',{...payload,educationMode:'none'})
  assert.equal(none.items[0].terms.programs,undefined)
  const id=(await call(client,'issue','',{...payload,educationMode:'latest'})).focus
  const newer=[{name:'セキュリティ研修'}]
  await call(client,'savePrograms','',{programs:newer})
  const inbox=async()=>(await call(agency(a))).items.find(v=>v.id===id).terms.programs
  assert.deepEqual(await inbox(),courses)
  await call(client,'edit',id,{...payload,educationMode:'keep'})
  assert.deepEqual(await inbox(),courses)
  await call(client,'edit',id,{...payload,educationMode:'latest'})
  assert.deepEqual(await inbox(),newer)
  await call(agency(a),'replyJob',id,reply)
  await call(client,'award',id,{agency:a})
  assert.deepEqual((await call('sales')).jobs.find(j=>j.publication===id).programs,newer)
})

const feed='client&board=bulletins',deskA='sales&desk=sales&actor=s:0',deskB='sales&desk=sales&actor=s:1'
const warning={dispatch:{level:5,count:1},free:{level:4,count:2},until:day(today,6),reason:'納期の前倒し'}
const urgent={terms:{...job,count:3},company:'テスト開発株式会社',source:'J000001',alert:warning}
test('企業の警報は掲載順・全社受信箱・営業のお知らせで同期し、既読は担当者別',async t=>{
  const call=trial(t)
  const {agencies}=await call(client)
  const created=await call(client,'issueAlert','',urgent)
  const p=created.items[0],id=p.id,owner=client+'&org='+encodeURIComponent(created.org)
  assert.equal(created.org,urgent.company)
  assert.equal(p.targets.length,agencies.length)
  assert.equal(p.history[0].action,'超特大炎上警報')
  const list=await call(feed)
  assert.equal(list.items[0].id,id)
  assert.deepEqual(list.items[0].alert,warning)
  assert.equal(list.items[0].terms.task,job.task)
  assert.ok(!list.items[0].targets&&!list.items[0].history&&!list.items[0].terms.contact)
  for(const name of agencies){
    const inbox=await call(agency(name))
    assert.equal(inbox.items[0].id,id)
    assert.deepEqual(inbox.items[0].alert,warning)
    assert.ok(!inbox.items[0].targets)
  }
  const first=(await call(deskA)).messages[0]
  assert.equal(first.bulletin,id)
  assert.match(first.body,/フリーランス 2人/)
  assert.match(first.body,/Linux/)
  await call(deskA,'read',first.thread)
  assert.equal((await call(deskA)).messages[0].read,true)
  assert.equal((await call(deskB)).messages[0].read,false)
  assert.equal((await call('sales&desk=agency')).messages[0].bulletin,id)
  for(const desk of ['hr','engineer','client','freelance']){
    assert.ok(!(await call('sales&desk='+desk)).messages.some(x=>x.bulletin))
  }
  assert.ok(!(await call(feed,null,'',{},200,'b')).items.some(x=>x.id===id))
  await call(owner,'pause',id)
  assert.ok(!(await call(feed)).items.some(x=>x.id===id))
  assert.ok(!(await call(deskA)).messages.some(x=>x.bulletin))
  await call(owner,'resume',id)
  assert.equal((await call(feed)).items[0].id,id)
  await call(owner,'clearAlert',id)
  assert.equal((await call(feed)).items.find(x=>x.id===id).alert,null)
  assert.ok(!(await call(deskB)).messages.some(x=>x.bulletin))
  await call(owner,'setAlert',id,{alert:warning})
  assert.equal((await call(deskA)).messages[0].read,false)
  await call(owner,'remove',id)
  assert.ok(!(await call(feed)).items.some(x=>x.id===id))
  assert.ok(!(await call(deskA)).messages.some(x=>x.bulletin))
})
test('発令の入力・所属・期限・競合と二重発行を検査',async t=>{
  const call=trial(t)
  const before=await call(feed)
  for(const change of [{reason:''},{until:day(today,-1)},{until:day(end,1)},{until:'2027-02-31'},{free:{count:2,level:8}},{dispatch:{count:1.5,level:1}},{free:{count:0,level:1}},{free:{count:1,level:1}}]){
    await call(client,'issueAlert','',{...urgent,alert:{...warning,...change}},400)
  }
  await call(feed,'issueAlert','',urgent,403)
  await call('sales&board=agency','issueAlert','',urgent,403)
  const p=(await call(client,'issueAlert','',urgent)).items[0]
  await call(client,'issueAlert','',urgent,400)
  await call(client+'&org='+encodeURIComponent('三河モビリティ（架空）'),'clearAlert',p.id,{},403)
  await call(client,'issueAlert','',{...urgent,source:'J000002'},409,'a',{revision:before.revision})
  await call(client,'issueAlert','',urgent,403,'guest')
})
test('通常発行から全社周知、個別停止の尊重と警報の有効期間',async t=>{
  const call=trial(t)
  const {agencies:[a,b,c]}=await call(client)
  const p=(await call(client,'issue','',{terms:urgent.terms,targets:[a,b]})).items[0]
  await call(client,'pauseOne',p.id,{agency:a})
  await call(client,'setAlert',p.id,{alert:warning})
  assert.ok(!(await call(agency(a))).items.find(v=>v.id===p.id).alert)
  assert.equal((await call(agency(c))).items[0].id,p.id)
  const {publicPosts}=await import('../lib/alerts.mjs')
  const items=(await call(client)).items
  assert.equal(publicPosts(items,warning.until)[0].alert.free.count,2)
  assert.equal(publicPosts(items,day(warning.until,1)).find(v=>v.id===p.id).alert,null)
  assert.equal(publicPosts(items,day(end,1)).find(v=>v.id===p.id),undefined)
  await call(client,'edit',p.id,{terms:{...urgent.terms,title:'更新確認'},targets:[b],alert:warning})
  const live=(await call(feed)).items[0]
  assert.equal(live.version,2)
  assert.equal(live.terms.title,'更新確認')
  assert.equal(live.alert.dispatch.level,5)
})
