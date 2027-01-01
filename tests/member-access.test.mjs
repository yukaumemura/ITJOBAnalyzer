import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {adminRequest} from '../lib/admin-access.mjs'
import {memberRequest} from '../lib/members.mjs'
import {withPageAccess} from '../lib/member-access.mjs'
import {accountMenu,accessView,completedView} from '../public/access-pages.js'

function setup(t){
  const db=new DatabaseSync(':memory:')
  for(const file of ['0000_members','0001_site_memberships','0002_dispatch_workspaces','0003_member_access','0005_site_admin_access'])
    db.exec(readFileSync(new URL('../drizzle/'+file+'.sql',import.meta.url),'utf8'))
  t.after(()=>db.close())
  const binding={prepare(sql){return {bind(...values){return {async first(){return db.prepare(sql).get(...values)}}}}}}
  const call=async (body,status=200,cookie='',owner='a',path='member',extra={})=>{
    const headers={'content-type':'application/json','x-itja-request':path==='admin'?'admin':'membership',cookie,...extra}
    if(owner)headers['oai-authenticated-user-id']=owner
    const req=new Request('https://example.test/api/'+path,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
    const r=path==='admin'?await adminRequest(req,binding,false,'admin@example.invalid'):path==='member'?await memberRequest(req,binding,false,'admin@example.invalid'):await withPageAccess(req,binding,false,()=>Response.json({allowed:true}))
    const data=await r.json()
    assert.equal(r.status,status,data.message)
    const header=r.headers.get('set-cookie')||''
    if(header)assert.match(header,/^__Host-.+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/)
    return {data,cookie:header.split(';')[0]}
  }
  return {call,db}
}
const credential=()=>crypto.randomUUID()
const register=password=>({action:'register',password,displayName:'テスト会員'})
const unlock=password=>({action:'unlock',password})
test('会員情報はChatGPT認証に結びつき、ログアウトと再ログインで保護される',async t=>{
  const {call,db}=setup(t),pw=credential()
  await call(register(pw),401,'','')
  await call(register('短すぎる'),400)
  await call(register(' '.repeat(20)),400)
  await call(register(pw),403,'','a','member',{'sec-fetch-site':'cross-site'})
  const {data,cookie}=await call(register(pw))
  assert.ok(data.recoveryCode&&cookie)
  const stored=db.prepare('SELECT page_access FROM site_memberships').get().page_access
  for(const value of [pw,data.recoveryCode,cookie.split('=')[1]])assert.ok(!stored.includes(value))
  assert.ok((await call(null,200,cookie)).data.member)
  assert.equal((await call(null,200,cookie)).data.protected,true)
  assert.ok(!(await call(null,200,cookie,'b')).data.member)
  assert.ok((await call(null)).data.locked)
  await call({action:'rename',displayName:'未認証',version:data.member.version},423)
  await call({action:'changePassword',current:pw,password:credential()},423)
  await call({action:'setPassword',password:credential()},409)
  for(const path of ['work','portraits','company-logo','expenses']){
    assert.ok((await call(null,200,cookie,'a',path)).data.allowed)
    await call(null,423,'','a',path)
    await call(null,401,cookie,'',path)
  }
  assert.ok((await call(null,200,'','a','work?board=bulletins')).data.locked)
  await call({action:'lock'},200,cookie)
  const locked=(await call(null,200,cookie)).data
  assert.equal(locked.member,null)
  assert.deepEqual(locked.profiles,{})
  assert.ok(locked.locked)
  await call(unlock(credential()),400)
  const fresh=await call(unlock(pw))
  assert.ok(fresh.cookie!==cookie&&!fresh.data.recoveryCode)
  assert.ok((await call(null,200,cookie)).data.locked)
  assert.deepEqual((await call(null,200,fresh.cookie)).data.member,data.member)
  db.exec("UPDATE site_memberships SET page_access=json_set(page_access,'$.until',1)")
  assert.ok((await call(null,200,fresh.cookie)).data.locked)
})
test('現在のパスワードを照合し、変更・復旧後は変更前の確認情報を破棄',async t=>{
  const {call}=setup(t),original=credential(),password=credential(),next=credential()
  const a=await call(register(original))
  const change=current=>({action:'changePassword',current,password})
  await call(change('wrong'),400,a.cookie)
  await call({...change(original),password:original},400,a.cookie)
  const b=await call(change(original),200,a.cookie)
  assert.ok((await call(null,200,a.cookie)).data.locked)
  assert.ok((await call(null,200,b.cookie)).data.member)
  await call(unlock(original),400)
  await call(unlock(password))
  const recover=code=>({action:'recover',code,password:next})
  await call(recover(a.data.recoveryCode),400)
  const c=await call(recover(b.data.recoveryCode))
  assert.notEqual(c.data.recoveryCode,b.data.recoveryCode)
  await call(recover(b.data.recoveryCode),400)
  await call(unlock(password),400)
  await call(unlock(next))
})
test('旧会員が既存の会員IDとプロフィールを保持したまま初回設定できる',async t=>{
  const {call,db}=setup(t)
  const profile={displayName:'旧プロフィール',pageType:'freelance'}
  db.prepare("INSERT INTO member_accounts(owner_id,engineer,active,revision) VALUES('a',?,'engineer',?)").run(JSON.stringify(profile),crypto.randomUUID())
  const before=(await call()).data
  const {cookie}=await call({action:'setPassword',password:credential()})
  assert.ok((await call()).data.locked)
  assert.deepEqual((await call(null,200,cookie)).data,{...before,protected:true})
  assert.deepEqual(before.profiles.engineer,profile)
})
test('連続誤入力に5分の待ち時間を適用し、別会員に影響させない',async t=>{
  const {call,db}=setup(t),password=credential()
  await call(register(password))
  for(let i=0;i<5;i++)await call(unlock('wrong'),i<4?400:429)
  await call(unlock(password),429)
  await call(register(credential()),200,'','b')
  db.exec("UPDATE site_memberships SET page_access=json_set(page_access,'$.retry',0) WHERE owner_id='a'")
  await call(unlock(password))
})
test('会員メニューと管理者リンクと認証状態ごとの専用フォーム、復旧コードのエスケープ',()=>{
  const guest={},locked={locked:true,protected:true},member={member:{displayName:'<test>'},protected:true}
  const menu=accountMenu(member,'password')
  assert.equal(menu.match(/aria-current/g).length,1)
  assert.doesNotMatch(menu,/<test>/)
  for(const key of ['register','login','member','password','logout'])assert.ok(menu.includes('href="#'+key+'"'))
  for(const [page,status,action] of [['register',guest,'register'],['member',locked,'unlock'],['login',locked,'unlock'],['password',member,'changePassword'],['password',{...member,protected:false},'setPassword'],['logout',member,'lock'],['recover',locked,'recover']]){
    const html=accessView(page,status,'/signout')
    assert.ok(html.includes('data-access="'+action+'"'))
    assert.doesNotMatch(html,/<test>/)
    if(action!=='lock')assert.match(html,/type="password"/)
  }
  assert.doesNotMatch(completedView('register','<script>'),/<script>/)
})

const ownerEmail={'oai-authenticated-user-email':'ADMIN@example.invalid'}
function adminTrial(t){
 const {call,db}=setup(t)
 const admin=(data,status=200,cookie='',extra={},owner='a')=>call(data,status,cookie,owner,'admin',{...ownerEmail,...extra})
 const adminId='owner01',password=credential(),details={adminId,password}
 const create={action:'adminSetup',...details},login={action:'adminLogin',...details}
 return {call,db,admin,create,login}
}

test('会員登録なしで管理者設定可能。所有者認証、初回のみ、専用の復旧コード、入力検証',async t=>{
 const {admin,db,create}=adminTrial(t)
 await admin(null,403,'',{},'')
 await admin(create,403,'',{'oai-authenticated-user-email':'outsider@example.invalid'})
 await admin(create,403,'',{'sec-fetch-site':'cross-site'})
 await admin(create,403,'',{'x-itja-request':'membership'})
 await admin({...create,adminId:'bad id'},400)
 await admin({...create,password:'short'},400)
 await admin({...create,siteAdmin:true},400)
 assert.equal((await admin()).data.configured,false)
 const {cookie,data}=await admin(create)
 assert.match(cookie,/^__Host-itja-admin=/)
 assert.ok(data.siteAdmin&&data.recoveryCode)
 await admin(create,409,cookie)
 const record=db.prepare('SELECT * FROM site_admin_access').get()
 for(const raw of [create.password,data.recoveryCode,cookie.split('=')[1]])assert.ok(!JSON.stringify(record).includes(raw))
 const publicInfo=(await admin()).data
 assert.equal(publicInfo.configured,true)
 assert.ok(!publicInfo.adminId&&!publicInfo.siteAdmin&&!publicInfo.recoveryCode)
 assert.equal((await admin(null,200,cookie)).data.adminId,create.adminId)
 assert.ok(!(await admin(null,200,cookie,{},'other')).data.siteAdmin)
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM site_memberships').get().n,0)
})

test('会員と管理者のID、パスワード、ログイン状態、ログアウトは独立する',async t=>{
 const {call,admin,create,login}=adminTrial(t)
 const memberPass=credential()
 const member=await call(register(memberPass))
 const state=async cookie=>(await call(null,200,cookie,'a','member',ownerEmail)).data
 const inside=await state(member.cookie)
 assert.ok(!inside.siteAdmin&&inside.member)
 const first=await admin(create)
 assert.ok(!(await admin(null,200,member.cookie)).data.siteAdmin)
 assert.equal((await state(first.cookie)).locked,true)
 await admin({...login,password:memberPass},400,member.cookie)
 await admin({...login,adminId:'other'},400)
 await call(unlock(login.password),400)
 const second=await admin(login)
 assert.ok(!second.data.recoveryCode)
 assert.ok(!(await admin(null,200,first.cookie)).data.siteAdmin)
 const both=member.cookie+'; '+second.cookie
 assert.ok((await state(both)).siteAdmin)
 await call({action:'lock'},200,both)
 assert.ok((await state(both)).locked)
 assert.ok((await admin(null,200,both)).data.siteAdmin)
 const renewed=await call(unlock(memberPass))
 const combined=renewed.cookie+'; '+second.cookie
 const loggedOut=await admin({action:'adminLogout'},200,combined)
 assert.equal(loggedOut.cookie,'__Host-itja-admin=')
 assert.ok(!(await admin(null,200,combined)).data.siteAdmin)
 assert.ok((await state(combined)).member)
 assert.ok(!(await state(combined)).siteAdmin)
})

test('管理者IDのみ変更、パスワード変更、復旧コードの交換と試行上限、期限切れ',async t=>{
 const {admin,create,login,db}=adminTrial(t)
 const first=await admin(create)
 const change={action:'adminChange',adminId:'admin02',current:create.password,password:''}
 await admin(change,423)
 await admin({...change,current:'bad'},400,first.cookie)
 const updated=await admin(change,200,first.cookie)
 assert.ok(!updated.data.recoveryCode)
 assert.ok(!(await admin(null,200,first.cookie)).data.siteAdmin)
 await admin(login,400)
 const signed=await admin({...login,adminId:change.adminId})
 const password=credential()
 const next=await admin({...change,password},200,signed.cookie)
 assert.ok(next.data.recoveryCode&&next.data.recoveryCode!==first.data.recoveryCode)
 await admin({...login,adminId:change.adminId},400)
 const reset={action:'adminRecover',adminId:'restored',password:credential(),code:first.data.recoveryCode}
 await admin(reset,400)
 reset.code=next.data.recoveryCode
 const restored=await admin(reset)
 assert.ok(!(await admin(null,200,next.cookie)).data.siteAdmin)
 await admin(reset,400)
 const valid={action:'adminLogin',adminId:reset.adminId,password:reset.password}
 const active=await admin(valid)
 db.exec("UPDATE site_admin_access SET admin_access=json_set(admin_access,'$.until',0)")
 assert.ok(!(await admin(null,200,active.cookie)).data.siteAdmin)
 for(let i=0;i<5;i++)await admin(login,i===4?429:400)
 await admin(valid,429)
 assert.ok(restored.data.recoveryCode)
})

test('ログインリンクから専用の初期設定、再設定、変更、ログアウトへ進める',()=>{
 for(const user of [{},{locked:true},{member:{displayName:'テスト'}}]){
  for(const page of [accessView('login',user,''),accountMenu(user,'login')])assert.match(page,/href="#admin".*管理者ログイン/s)
  const account={...user,adminAllowed:true}
  assert.match(accessView('admin',account,''),/data-access="adminSetup"/)
  const view=accessView('admin',{...account,configured:true},'')
  assert.match(view,/data-access="adminLogin"/)
  assert.match(view,/name="adminId"/)
  assert.doesNotMatch(view,/data-access="unlock"|マイページ専用/)
  for(const [page,action] of [['adminSettings','adminChange'],['adminRecover','adminRecover'],['adminLogout','adminLogout']]){
   const form=accessView(page,{...account,configured:true,siteAdmin:true,adminId:'<test>'},'')
   assert.ok(form.includes('data-access="'+action+'"'))
   assert.doesNotMatch(form,/<test>/)
  }
 }
 assert.match(accessView('admin',{},''),/管理者権限が必要/)
})
