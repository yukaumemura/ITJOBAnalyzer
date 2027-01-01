import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {memberRequest} from '../lib/members.mjs'
const schema=readFileSync(new URL('../drizzle/0000_members.sql',import.meta.url),'utf8')
const engineer={displayName:"O'Neil",pref:'23',city:'23211',role:'インフラ',skill:'python',contract:'派遣社員'}
const company={displayName:'担当',organization:'架空テスト',department:'派遣営業',pref:'',city:'',role:'',skill:'',contract:''}
const create=(kind,profile,revision=null)=>({kind,profile,revision,action:'create'})
const empty={member:null,profiles:{},active:null,revision:null,preview:false}
const register=(displayName='テスト会員')=>({action:'register',displayName,password:crypto.randomUUID()})
function setup(t,legacy=false){
  const db=new DatabaseSync(':memory:')
  db.exec(schema)
  if(legacy)db.prepare('INSERT INTO member_accounts(owner_id,company,active,revision) VALUES(?,?,?,?)').run('old',JSON.stringify(company),'company',crypto.randomUUID())
  db.exec(readFileSync(new URL('../drizzle/0001_site_memberships.sql',import.meta.url),'utf8'))
  db.exec(readFileSync(new URL('../drizzle/0003_member_access.sql',import.meta.url),'utf8'))
  const cookies=new Map()
  t.after(()=>db.close())
  const binding={prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)}}}}}}
  return async function api(owner,body,status=200,extra={}){
    const headers={'content-type':'application/json','x-itja-request':'membership',...extra}
    if(owner)headers['oai-authenticated-user-id']=owner
    if(cookies.has(owner))headers.cookie=cookies.get(owner)
    const request=new Request('https://unit.test/api/member',{headers,method:body?'POST':'GET',body:JSON.stringify(body)})
    const res=await memberRequest(request,binding)
    const answer=await res.json()
    if(res.headers.get('set-cookie')){
      cookies.set(owner,res.headers.get('set-cookie').split(';')[0])
      assert.ok(answer.protected&&answer.recoveryCode)
      delete answer.recoveryCode
    }
    assert.equal(res.status,status,answer.message)
    assert.match(res.headers.get('cache-control'),/no-store/)
    return answer
  }
}
test('両区分を追加・切替・編集・個別削除して再取得できる',async t=>{
  const api=setup(t)
  assert.deepEqual(await api('a'),empty)
  const {member}=await api('a',register())
  const first=await api('a',create('company',company))
  assert.equal(first.active,'company')
  const second=await api('a',create('engineer',engineer,first.revision))
  assert.equal(second.active,'engineer')
  assert.deepEqual(second.profiles,{company,engineer})
  const switched=await api('a',{action:'switch',kind:'company',revision:second.revision})
  assert.equal(switched.active,'company')
  assert.deepEqual(await api('a'),switched)
  const change={...company,department:'人事・採用'}
  const modified=await api('a',{action:'update',kind:'company',profile:change,revision:switched.revision})
  assert.deepEqual(modified.profiles,{engineer,company:change})
  const kept=await api('a',{action:'remove',kind:'company',revision:modified.revision})
  assert.deepEqual(kept.profiles,{engineer})
  assert.equal(kept.active,'engineer')
  assert.deepEqual(await api('a',{action:'remove',kind:'engineer',revision:kept.revision}),{...empty,member,protected:true})
  assert.deepEqual(await api('a'),{...empty,member,protected:true})
})
test('ログインが必要で、別の利用者の登録内容は取得・変更できない',async t=>{
  const api=setup(t)
  await api(null,undefined,401)
  await api(null,create('company',company),401)
  await api('owner-a',register())
  const a=await api('owner-a',create('engineer',engineer))
  assert.ok(!JSON.stringify(a).includes('owner-a'))
  assert.deepEqual(await api('owner-b'),empty)
  await api('owner-b',register('会員B'))
  const b=await api('owner-b',create('company',company))
  await api('owner-b',{kind:'engineer',action:'remove',revision:a.revision},409)
  await api('owner-b',{...create('engineer',engineer,b.revision),owner_id:'owner-a'},400)
  assert.deepEqual(await api('owner-a'),a)
  assert.deepEqual(await api('owner-b'),b)
})
test('同じ区分の重複登録と古い画面からの上書きを防ぐ',async t=>{
  const api=setup(t)
  await api('a',register())
  const a=await api('a',create('engineer',engineer))
  await api('a',create('engineer',engineer),409)
  await api('a',create('engineer',engineer,a.revision),409)
  const b=await api('a',create('company',company,a.revision))
  for(const action of ['switch','remove','update'])await api('a',{kind:'engineer',action,revision:a.revision,profile:engineer},409)
  assert.deepEqual(await api('a'),b)
})
test('空白名・県外の市・不明な区分と条件・不要な個人情報・別サイトからの登録を拒否',async t=>{
  const api=setup(t)
  const initial=await api('a',register())
  for(const change of [{displayName:'  '},{pref:'13'},{skill:'unknown'},{department:'派遣営業'},{email:'a@example.com'},{role:'invalid'},{contract:'invalid'}])
    await api('a',create('engineer',{...engineer,...change}),400)
  for(const change of [{organization:''},{department:'invalid'}])
    await api('a',create('company',{...company,...change}),400)
  await api('a',create('unknown',company),400)
  for(const extra of [{'sec-fetch-site':'cross-site'},{'content-type':'text/plain'},{'x-itja-request':''}])
    await api('a',create('company',company),403,extra)
  assert.deepEqual(await api('a'),initial)
})
test('会員登録は表示名と専用パスワードで完了し、プロフィールの事前登録と重複登録を防ぐ',async t=>{
  const api=setup(t)
  await api('',register(),401)
  for(const [kind,p] of [['company',company],['engineer',engineer]])await api('a',create(kind,p),403)
  for(const name of ['  ','あ'.repeat(41),null])await api('a',register(name),400)
  await api('a',{...register(),kind:'company'},400)
  await api('a',{...register(),owner_id:'b'},400)
  await api('a',register(),403,{'sec-fetch-site':'cross-site'})
  assert.deepEqual(await api('a'),empty)
  const created=await api('a',register('  ニックネーム  '))
  assert.equal(created.member.displayName,'ニックネーム')
  assert.deepEqual(created,{...empty,member:created.member,protected:true})
  await api('a',register(),409)
  assert.deepEqual(await api('a'),created)
  assert.deepEqual(await api('b'),empty)
  const change={action:'rename',displayName:'名前の変更',version:created.member.version}
  await api('b',change,403)
  const edited=await api('a',change)
  assert.equal(edited.member.displayName,change.displayName)
  await api('a',change,409)
  assert.deepEqual(await api('a'),edited)
})
test('従来のプロフィールを引き継ぎ、最後のプロフィールを削除しても会員情報を保持する',async t=>{
  const api=setup(t,true)
  const before=await api('old')
  assert.equal(before.member.displayName,company.displayName)
  assert.deepEqual(before.profiles,{company})
  await api('old',register(),409)
  assert.deepEqual(await api('other'),empty)
  const after=await api('old',{action:'remove',kind:'company',revision:before.revision})
  assert.deepEqual(after,{...empty,member:before.member})
  assert.deepEqual(await api('old'),after)
  const updated=await api('old',create('engineer',engineer))
  assert.deepEqual(updated.member,before.member)
  assert.equal(updated.active,'engineer')
})

import {homeFor,providerDesks,typeForDesk,groupForDesk} from '../public/member-types.js'
import {preference,remember,desks,routeNames} from '../public/portal-model.js'
import {memberNav,officePicker} from '../public/member-nav.js'

test('マイページの入口は4種類だけ。旧リンクと営業のチーム集計も派遣元で開く',()=>{
  for(const desk of Object.keys(desks)){
    const nav=memberNav(desk)
    assert.ok(routeNames.includes(desk))
    assert.equal((nav.match(/<optgroup /g)||[]).length,2)
    assert.deepEqual([...nav.matchAll(/<option value="([^"]+)".*?>([^<>]+)<\/option>/g)].map(m=>m.slice(1)),
      [['freelance','フリーランス'],['engineer','派遣元所属社員'],['provider','派遣元'],['client','派遣先']])
    assert.equal((nav.match(/ selected/g)||[]).length,1)
    assert.ok(nav.includes('value="'+typeForDesk(desk)+'" selected'))
    const selected=officePicker(desk,(_,label,options,value)=>({label,options,value}))
    if(providerDesks.includes(desk)){
      assert.equal(groupForDesk(desk).name,'企業')
      assert.equal(typeForDesk(desk),'provider')
      assert.deepEqual(selected.options.map(v=>v[1]),['営業','人事','責任者'])
      assert.equal(selected.value,desk==='agency'?'sales':desk)
    }else assert.equal(selected,'')
  }
})

test('エンジニアの種類を保存し、切り替えと再読込に反映。旧プロフィールも維持',async t=>{
  const api=setup(t)
  await api('a',register())
  const created=await api('a',create('engineer',engineer))
  assert.equal(homeFor(created),'engineer')
  for(const pageType of ['provider','client','sales','',false]){
    await api('a',{action:'update',kind:'engineer',revision:created.revision,profile:{...engineer,pageType}},400)
  }
  const f=await api('a',{action:'update',kind:'engineer',revision:created.revision,profile:{...engineer,pageType:'freelance'}})
  assert.equal(homeFor(await api('a')),'freelance')
  assert.equal(f.profiles.engineer.city,engineer.city)
  const c=await api('a',create('company',{...company,department:'派遣先担当者'},f.revision))
  assert.equal(homeFor(c),'client')
  const e=await api('a',{action:'switch',kind:'engineer',revision:c.revision})
  assert.equal(homeFor(e),'freelance')
  const a=await api('a',{action:'update',kind:'engineer',revision:e.revision,profile:{...engineer,pageType:'engineer'}})
  assert.equal(homeFor(a),'engineer')
  assert.deepEqual(a.profiles.company,c.profiles.company)
})
test('派遣元の担当と各担当の選択者を別に保持し、お知らせでも直前の区分を復元する',t=>{
  const db=new Map(),account={member:{version:'test30'},active:'company',profiles:{company:{department:'派遣元・人事'}}}
  Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},configurable:true})
  t.after(()=>delete globalThis.sessionStorage)
  assert.equal(preference(account,'provider').desk,'hr')
  remember(account,'sales','s:1')
  remember(account,'engineer','e:E04')
  assert.deepEqual(preference(account),{desk:'engineer',actor:'e:E04'})
  assert.deepEqual(preference(account,'provider'),{desk:'sales',actor:'s:1'})
  remember(account,'boss','boss')
  remember(account,'client','client')
  assert.deepEqual(preference(account,'provider'),{desk:'boss',actor:'boss'})
  assert.equal(preference(account,'engineer').actor,'e:E04')
  assert.equal(preference(account,'sales').actor,'s:1')
  assert.equal(preference({...account,member:{version:'other'}}).desk,'hr')
})
