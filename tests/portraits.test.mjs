import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import sharp from 'sharp'
import {portraitRequest,validPortrait} from '../lib/portraits.mjs'
import {workRequest} from '../lib/work.mjs'
import {jpegPrefix,width,height,cropGeometry,initialEdit} from '../public/portrait-model.js'

const jpeg=async(background,w=width,h=height)=>jpegPrefix+(await sharp({create:{width:w,height:h,channels:3,background}}).jpeg().toBuffer()).toString('base64')
const front=await jpeg('#265cbf'),side=await jpeg('#09958c')
const empty={front:null,side:null}
function setup(t){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+f,'utf8'))
  db.exec("INSERT INTO site_memberships(owner_id,display_name,version) VALUES ('a','a','1'),('b','b','1')")
  const d1={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args)})})}
  const memory=new Map()
  let serial=0
  const bucket={
    async get(key){return memory.get(key)},
    async put(key,body,{onlyIf}){
      const old=memory.get(key)
      if(old?onlyIf.etagMatches!==old.etag:onlyIf.etagDoesNotMatch!=='*')return null
      const record={etag:String(++serial),json:async()=>JSON.parse(body)}
      memory.set(key,record)
      return record
    }
  }
  const call=async({actor='e:E01',desk='engineer',owner='a',status=200,body,headers={},extra=''}={})=>{
    const req=new Request('https://test.local/api/portraits?'+new URLSearchParams({actor,desk})+extra,{
      headers:{'oai-authenticated-user-id':owner,'x-itja-request':'portraits','Content-Type':'application/json',...headers},
      method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
    const res=await portraitRequest(req,d1,bucket)
    assert.match(res.headers.get('Cache-Control'),/no-store/)
    const data=await res.json()
    assert.equal(res.status,status,data.message)
    return data
  }
  return {call,d1,memory}
}
const change=(changes,revision=null)=>({revision,changes})
test('正面と横顔の追加・再表示・差し替え・片面削除・両面削除と上書き防止',async t=>{
  const {call,memory}=setup(t)
  assert.deepEqual((await call()).photos,empty)
  const a=await call({body:change({front})})
  assert.deepEqual((await call()).photos,{front,side:null})
  await call({body:change({side}),status:409})
  const b=await call({body:change({side},a.revision)})
  assert.deepEqual(b.photos,{front,side})
  const c=await call({body:change({front:side},b.revision)})
  assert.deepEqual(c.photos,{front:side,side})
  await call({body:change(empty,b.revision),status:409})
  const d=await call({body:change({side:null},c.revision)})
  assert.deepEqual((await call()).photos,{front:side,side:null})
  await call({body:change({front:null},d.revision)})
  assert.deepEqual((await call()).photos,empty)
  assert.equal(memory.size,1)
  assert.deepEqual(await [...memory.values()][0].json(),empty)
})
test('フリーランスの既存写真を引き継ぎ、正面・横顔を片方ずつ変更・削除しても社員の写真は保持する',async t=>{
  const {call}=setup(t)
  await call({body:change({front,side})})
  const freelance=body=>call({desk:'freelance',actor:'freelance',body})
  await freelance(change({side}))
  const saved=await freelance()
  assert.deepEqual(saved.photos,{front:null,side})
  const pair=await freelance(change({front},saved.revision))
  assert.deepEqual(pair.photos,{front,side})
  const replacement=await jpeg('#645032')
  const a=await freelance(change({side:replacement},pair.revision))
  assert.deepEqual(a.photos,{front,side:replacement})
  const b=await freelance(change({front:side},a.revision))
  assert.deepEqual(b.photos,{front:side,side:replacement})
  const c=await freelance(change({front:null},b.revision))
  assert.deepEqual(c.photos,{front:null,side:replacement})
  await freelance(change({side:null},c.revision))
  assert.deepEqual((await freelance()).photos,empty)
  assert.deepEqual((await call()).photos,{front,side})
})
test('社員、営業、フリーランス、人事、責任者、派遣先と別の所有者の写真を分離',async t=>{
  const {call}=setup(t)
  const people=[['engineer','e:E01'],['engineer','e:E02'],['sales','s:0'],['sales','s:1'],['freelance','freelance'],['hr','hr'],['boss','boss'],['client','client']]
  for(const [desk,actor] of people){
    assert.deepEqual((await call({desk,actor})).photos,empty)
    await call({desk,actor,body:change({side})})
    assert.deepEqual((await call({desk,actor,owner:'b'})).photos,empty)
    assert.deepEqual((await call({desk,actor})).photos,{front:null,side})
  }
})
test('名簿では同姓同名を別人として扱い、本人の業務データには写真を含めない',async t=>{
  const {call,d1}=setup(t)
  const register=async revision=>{
    const req=new Request('https://test.local/api/work?role=sales',{method:'POST',headers:{'oai-authenticated-user-id':'a','x-itja-request':'work','Content-Type':'application/json'},body:JSON.stringify({revision,action:'contact',data:{role:'hr',company:'テスト',name:'同名'}})})
    const res=await workRequest(req,d1)
    assert.equal(res.status,200)
    return res.json()
  }
  const first=await register(null)
  const actor=first.contacts[0].id
  await call({desk:'contact',actor,body:change({front,side})})
  const second=await register(first.revision)
  assert.equal(JSON.stringify(second).includes('data:image'),false)
  assert.deepEqual((await call({actor:second.contacts[1].id,desk:'contact'})).photos,empty)
  assert.deepEqual((await call({actor,desk:'contact'})).photos,{front,side})
})
test('会員以外、他の担当、架空のID、他サイト経由の操作、壊れた画像を拒否',async t=>{
  const {call,memory}=setup(t)
  await call({owner:'',status:401})
  await call({owner:'nonmember',status:403})
  await call({actor:'e:000',status:403})
  await call({actor:'../a',status:403})
  await call({desk:'agency',actor:'agency',status:403})
  await call({desk:'contact',actor:'unknown',status:403})
  await call({desk:'sales',status:403})
  await call({extra:'&owner=b',status:403})
  await call({headers:{'x-itja-request':''},status:403})
  await call({headers:{'sec-fetch-site':'cross-site'},body:change({front}),status:403})
  for(const changes of [{},{side:'data:image/svg+xml;base64,AA=='},{front:jpegPrefix+'AA=='},{bad:front},{front:await jpeg('blue',30,40)},{side:'',front},{front:300}]){
    await call({body:change(changes),status:400})
  }
  await call({body:change({front:'A'.repeat(970000)}),status:413})
  assert.equal(memory.size,0)
  assert.equal(validPortrait(front),true)
  const bytes=Buffer.from(side.slice(jpegPrefix.length),'base64')
  assert.equal(validPortrait(jpegPrefix+Buffer.concat([bytes.subarray(0,2),Buffer.from('ffe1000245','hex'),bytes.subarray(2)]).toString('base64')),false)
})
test('写真の移動・拡大・回転時に枠外に余白を作らない',()=>{
  const source={width:1000,height:600}
  assert.deepEqual(cropGeometry(source,initialEdit()),{scale:1,x:0,y:0})
  assert.deepEqual(cropGeometry(source,{turn:0,zoom:1,x:-900,y:800}),{scale:1,x:-260,y:0})
  assert.deepEqual(cropGeometry(source,{turn:3,zoom:1,x:-900,y:800}),{scale:.8,x:0,y:100})
  assert.deepEqual(cropGeometry(source,{turn:2,zoom:2,x:900,y:-800}),{scale:2,x:760,y:-300})
})

test('基本情報を開き直しても正面・横顔を混同せず、別の社員に切り替えた後は描画しない',async t=>{
  const {attachPortraits}=await import('../public/portraits.js')
  const avatar={isConnected:true,textContent:'会',replaceChildren(img){this.img=img}}
  const labels=()=>['front','side'].map(face=>{
    const thumb={replaceChildren(img){this.img=img}},caption={}
    return {dataset:{face},thumb,caption,querySelector:q=>q==='b'?caption:thumb,setAttribute(k,v){this[k]=v}}
  })
  let buttons
  const profile=()=>buttons?{querySelectorAll:()=>buttons}:null
  const original=globalThis.Image
  globalThis.Image=class {}
  t.after(()=>{if(original)globalThis.Image=original;else delete globalThis.Image})
  t.mock.method(globalThis,'fetch',async()=>Response.json({photos:{front:null,side}}))
  const editor=attachPortraits(null,{desk:'engineer',key:'e:E01'},{avatar,profile})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(avatar.img.src,side)
  for(let visit=0;visit<2;visit++){
    buttons=labels()
    editor.repaint()
    assert.equal(buttons[0].thumb.img,undefined)
    assert.equal(buttons[0]['aria-label'],'正面の写真を登録')
    assert.equal(buttons[1].thumb.img.src,side)
    assert.equal(buttons[1]['aria-label'],'横顔の写真を編集')
  }
  avatar.isConnected=false
  buttons=labels()
  editor.repaint()
  assert.ok(buttons.every(b=>!b.thumb.img&&!b.onclick))
})
