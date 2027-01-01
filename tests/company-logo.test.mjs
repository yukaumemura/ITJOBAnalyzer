import {test} from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {logoRequest,validLogo} from '../lib/company-logo.mjs'
const png=async(width=320)=>'data:image/png;base64,'+(await sharp({create:{width,height:160,channels:4,background:'#3366bb90'}}).png().toBuffer()).toString('base64')
test('会社ロゴの非公開保存、削除、更新競合、派遣元・派遣先・所有者の分離',async()=>{
  const db={prepare:()=>({bind:owner=>({first:()=>owner==='unknown'?null:{member:1}})})}
  const files=new Map()
  let i=0
  const bucket={get:key=>files.get(key),head:key=>files.get(key),put(key,body,{onlyIf}){
    const prev=files.get(key)
    if(prev?onlyIf.etagMatches!==prev.etag:onlyIf.etagDoesNotMatch!=='*')return null
    const record={etag:String(++i),json:()=>JSON.parse(body)}
    files.set(key,record)
    return record
  }}
  async function call(desk,body,status=200,owner='a',extra={}){
    const req=new Request('https://unit.test/api/company-logo?desk='+desk,{
      headers:{'oai-authenticated-user-id':owner,'x-itja-request':'company-logo','content-type':'application/json',...extra},
      method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
    const r=await logoRequest(req,db,bucket)
    assert.equal(r.status,status)
    assert.match(r.headers.get('cache-control'),/no-store/)
    return r.json()
  }
  const logo=await png(),body={logo,revision:null}
  assert.ok(validLogo(logo))
  assert.equal((await call('sales')).logo,null)
  const saved=await call('sales',body)
  for(const desk of ['boss','hr','engineer','freelance','agency'])assert.deepEqual(await call(desk),saved)
  assert.equal((await call('client')).logo,null)
  assert.equal((await call('sales',null,200,'b')).logo,null)
  await call('sales',null,401,'')
  await call('sales',null,403,'unknown')
  await call('engineer',body,403)
  await call('sales',body,403,'a',{'sec-fetch-site':'cross-site'})
  await call('hr',body,409)
  await call('sales',{...body,logo:'data:image/svg+xml;utf8,<svg/>'},400)
  await call('client',{...body,logo:await png(200)},400)
  await call('client',body)
  await call('hr',{logo:null,revision:saved.revision})
  assert.equal((await call('sales')).logo,null)
  assert.equal((await call('client')).logo,logo)
})
