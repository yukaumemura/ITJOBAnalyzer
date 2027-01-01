import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import sharp from 'sharp'
import {workRequest} from '../lib/work.mjs'
import {engineerPage} from '../public/engineer.js'
import {bindDriving} from '../public/vehicle-register.js'
import {fitVehicle,takePhotoChanges} from '../public/vehicle-photos.js'
import {vehicleValues} from '../public/vehicles.js'
import {vehicleAngles,vehicles} from '../public/vehicle-model.js'
import {jpegPrefix} from '../public/portrait-model.js'
const jpeg=async color=>jpegPrefix+(await sharp({create:{width:960,height:720,channels:3,background:color}}).jpeg().toBuffer()).toString('base64')
const red=await jpeg('red'),green=await jpeg('green')
const roles={engineer:'e:E01',freelance:'freelance',sales:'s:0',client:'client',boss:'boss',hr:'hr'}
function setup(t){
 const sql=new DatabaseSync(':memory:')
 t.after(()=>sql.close())
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'))
 sql.exec("INSERT INTO site_memberships(owner_id,display_name,version) VALUES ('a','a','1'),('b','b','1')")
 const db={prepare:query=>({bind:(...args)=>({first:async()=>sql.prepare(query).get(...args)})})}
 const memory=new Map()
 const bucket={get:key=>memory.get(key),put(key,body){memory.set(key,{body});return {key}},delete:keys=>keys.forEach(key=>memory.delete(key))}
 let revision=null
 async function send(desk,change,{owner='a',actor=roles[desk],status=200,ref}={}){
   const params=new URLSearchParams({desk,actor})
   if(ref)params.set('vehiclePhoto',ref)
   const req=new Request('https://unit.test/api/work?'+params,{method:change?'POST':'GET',body:change?JSON.stringify({revision,...change}):undefined,
     headers:{'oai-authenticated-user-id':owner,'x-itja-request':'work','content-type':'application/json',...change?.vehiclePhotos?{'x-vehicle-photos':'1'}:{}}})
   const res=await workRequest(req,db,false,bucket)
   if(ref&&status===200){
     assert.equal(res.headers.get('content-type'),'image/jpeg')
     assert.match(res.headers.get('cache-control'),/no-store/)
     return jpegPrefix+Buffer.from(await res.arrayBuffer()).toString('base64')
   }
   const data=await res.json()
   assert.equal(res.status,status,data.message||desk)
   if(status===200&&owner==='a')revision=data.revision
   return data
 }
 return {send,memory,sql,bucket}
}
const save=(data,vehiclePhotos)=>({action:'engineerSection',id:'vehicles',data,vehiclePhotos})
const photo=(angle,image,index=0,kind='car')=>({kind,index,angle,image})
const values=w=>(w.engineer||w.freelanceVehicle||w.salesVehicle).vehicles
for(const desk of ['engineer','sales','freelance'])test(desk+' 車体3方向の保存・差し替え・個別削除・2台目繰り上げと本人限定の読み込み',async t=>{
 const {send,memory,sql}=setup(t)
 const input={carWork:true,carPlate:'001',extraCars:[{carPlate:'002'}],bicycleWork:true,motorcycleWork:true,mopedWork:true}
 const changes=vehicles.flatMap(([kind])=>Object.keys(vehicleAngles).map(angle=>photo(angle,red,0,kind)))
 const first=await send(desk,save(input,[...changes,photo('Rear',green,1)]))
 const html=engineerPage('vehicles',first)
 assert.equal(html.split('data-ve-file').length-1,15)
 assert.equal(html.split('data-enlarge').length-1,13)
 assert.doesNotMatch(html,/ライセンスで登録・変更|data-id="licenses"/)
 assert.doesNotMatch(sql.prepare("SELECT content FROM dispatch_workspaces WHERE owner_id='a'").get().content,/base64,/)
 const mine=values(await send(desk))
 const ref=mine.carPhotoFront
 assert.equal(memory.size,13)
 assert.equal(await send(desk,null,{ref}),red)
 await send(desk,null,{ref,status:404,owner:'b'})
 await send('engineer',null,{ref,status:404,actor:'e:E02'})
 for(const other of ['boss','client','hr']){
   await send(other,null,{ref,status:403})
   assert.ok(!JSON.stringify(await send(other)).includes(ref))
 }
 const updated=values(await send(desk,save(mine,[photo('Front',green),photo('Side',null)])))
 assert.equal(await send(desk,null,{ref:updated.carPhotoFront}),green)
 assert.equal(updated.carPhotoRear,mine.carPhotoRear)
 assert.equal(updated.carPhotoSide,undefined)
 await send(desk,null,{ref,status:404})
 assert.equal(memory.size,12)
 const moved=values(await send(desk,save({carWork:true,...updated.extraCars[0],carModel:'更新'})))
 assert.equal(moved.carPhotoRear,mine.extraCars[0].carPhotoRear)
 assert.equal(moved.carPhotoFront,undefined)
 assert.equal(await send(desk,null,{ref:moved.carPhotoRear}),green)
 assert.equal(memory.size,1)
 await send(desk,save({}))
 assert.equal(memory.size,0)
})

test('写真の向き・内容・台数・版を検証し、失敗した保存を取り消す',async t=>{
 const {send,memory,bucket}=setup(t)
 const data={carWork:true}
 for(const entry of [photo('Front','data:image/png;base64,AA=='),photo('fake',green),photo('Rear',red,2),photo('Side',red,0,'bicycle')]){
   await send('engineer',save(data,[entry]),{status:400})
 }
 await send('engineer',{...save(data,[photo('Front',green)]),revision:'古い版'},{status:409})
 assert.equal(memory.size,0)
 const put=bucket.put
 bucket.put=(key,bytes)=>memory.size?null:put(key,bytes)
 await send('engineer',save(data,[photo('Front',red),photo('Rear',green)]),{status:503})
 assert.equal(memory.size,0)
 assert.deepEqual(values(await send('engineer')),{})
})

test('車体全体を収め、下書きから変更のある方向だけを分離する',()=>{
 assert.deepEqual(fitVehicle(1920,1080),[0,90,960,540])
 assert.deepEqual(fitVehicle(1200,1800),[240,0,480,720])
 const v=vehicleValues({carWork:'on',carPhotoFront:'保存済み',carPhotoRear:'remove','1.carPhotoSide':green})
 assert.deepEqual(takePhotoChanges(v),[photo('Rear',null),photo('Side',green,1)])
 assert.doesNotMatch(JSON.stringify(v),/Photo/)
})

test('運転免許は乗り物情報で登録・更新・削除し、ほかの資格や車両の下書きに影響しない',async t=>{
 const {send}=setup(t)
 for(const role of ['engineer','freelance']){
   const w=await send(role),page=engineerPage('vehicles',w)
   assert.match(page,/data-drive-new/)
   const button={},fields={until:{},term:{}}
   let content
   const form={querySelector:key=>key==='[data-drive-new]'?button:null,querySelectorAll:()=>[]}
   bindDriving(form,()=>{},w,(title,html,action)=>{content=html;assert.equal(action,'license');return {elements:{namedItem:key=>fields[key]}}})
   button.onclick()
   assert.match(content,/普通自動車第一種運転免許/)
   fields.until.value='2030-03-14'
   fields.until.oninput()
   assert.equal(fields.term.value,'期限あり')
   const data={name:'原動機付自転車免許',term:'期限あり',until:fields.until.value}
   const saved=await send(role,{action:'license',data})
   assert.match(engineerPage('vehicles',saved),/2030\/03\/14（木）/)
   const updated=await send(role,{action:'license',id:data.name,data:{...data,until:'2031-03-14'}})
   assert.match(engineerPage('vehicles',updated),/2031\/03\/14（金）/)
   const cleared=await send(role,{action:'removeLicense',id:data.name,data:{}})
   assert.deepEqual(cleared.licenses.map(x=>x.name),w.licenses.map(x=>x.name))
 }
})
