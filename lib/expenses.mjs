import {profileDesk,providerDesks} from '../public/member-types.js'
import {expenseSummary} from '../public/expense-summary.js'
import {Buffer} from 'node:buffer'
import {ownerOf,pageDenial} from './member-access.mjs'
import {hasAdminAccess} from './admin-access.mjs'
import {prepareDevelopment} from './development.mjs'
import {seed} from './work.mjs'
import {deskActor,preparePortal} from './portal.mjs'
import {tokyo} from '../public/work-model.js'
import {blankState,collections,cleanup,change,project,demand} from '../public/expense-model.js'

const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const encode=x=>Buffer.from(x).toString('base64')
const decode=x=>Buffer.from(x,'base64')
let previewKey
async function vault(secret,owner){
 demand(secret&&decode(secret).length===32,'申請の保存設定を確認してください。',503)
 const key=await crypto.subtle.importKey('raw',decode(secret),'AES-GCM',false,['encrypt','decrypt'])
 const params=(iv,ref)=>({name:'AES-GCM',iv,additionalData:Buffer.from(JSON.stringify([owner,ref]))})
 return {
  async seal(ref,str){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   return encode(Buffer.concat([Buffer.from(iv),Buffer.from(await crypto.subtle.encrypt(params(iv,ref),key,Buffer.from(str)))]))
  },
  async open(ref,str){
   const raw=decode(str)
   return Buffer.from(await crypto.subtle.decrypt(params(raw.subarray(0,12),ref),key,raw.subarray(12))).toString()
  }
 }
}
// Assign a separate ciphertext to each application in each collection.
// Only table names from the static allowlist enter SQL.
// Each D1 statement reads a single table. The batch gives a consistent snapshot
// without exceeding the limit for compound SELECTs in the hosted database.
const readCollection=t=>`SELECT '${t}' AS kind,record_key,payload FROM ${t} WHERE owner_id=?`
export const expenseReads=["SELECT 'users' AS kind,'' AS record_key,revision AS payload FROM users WHERE owner_id=?",
 ...collections.map(readCollection)]
const batches=new Set(['notifications','audit_logs','staffing_companies','transportation_types','applicants'])
function records(s){
 const out=new Map()
 for(const k of collections){
  const parts=batches.has(k)?[['all',s[k]]]:Object.entries(Object.groupBy(s[k],r=>r.applicationId))
  for(const [id,rows] of parts)out.set(k+'/'+id,JSON.stringify(rows))
 }
 return out
}
const guard='EXISTS(SELECT 1 FROM users WHERE owner_id=? AND revision=?)'
async function commit(db,owner,crypt,previous,s){
 const next=records(s),rev=s.revision
 const statements=[previous.revision?
  db.prepare('UPDATE users SET revision=?,updated_at=CURRENT_TIMESTAMP WHERE owner_id=? AND revision=?').bind(rev,owner,previous.revision):
  db.prepare('INSERT INTO users(owner_id,revision) VALUES(?,?) ON CONFLICT(owner_id) DO NOTHING').bind(owner,rev)]
 for(const ref of new Set([...previous.docs.keys(),...next.keys()])){
  if(previous.docs.get(ref)===next.get(ref))continue
  const [key,id]=ref.split('/')
  if(!next.has(ref))statements.push(db.prepare(`DELETE FROM ${key} WHERE owner_id=? AND record_key=? AND ${guard}`).bind(owner,id,owner,rev))
  else statements.push(db.prepare(`INSERT INTO ${key}(owner_id,record_key,payload) SELECT ?,?,? WHERE ${guard} ON CONFLICT(owner_id,record_key) DO UPDATE SET payload=excluded.payload`)
    .bind(owner,id,await crypt.seal(ref,next.get(ref)),owner,rev))
 }
 const [result]=await db.batch(statements)
 demand(result.meta.changes===1,'別の画面で更新されました。一覧を開き直してください。',409)
}
// Self-service statistics use the signed-in provider, never a client-supplied
// company or a simulated review desk. Read only the two relevant collections.
async function providerStats(req,db,owner,preview,secret){
 const denied=await pageDenial(req,db,preview)
 if(denied)return denied
 const account=await db.prepare("SELECT m.company,w.content FROM member_accounts m LEFT JOIN dispatch_workspaces w ON w.owner_id=m.owner_id WHERE m.owner_id=? AND m.active='company'").bind(owner).first()
 const profile=JSON.parse(account?.company||'null')
 demand(profile?.organization&&providerDesks.includes(profileDesk('company',profile)),'派遣元企業のプロフィールに切り替えてください。',403)
 const provider=JSON.parse(account.content||'null')?.portal?.organizations?.provider?.name?.trim()||profile.organization.trim()
 const crypt=await vault(secret,owner)
 const state={expense_applications:[],interviews:[]}
 const results=await db.batch(Object.keys(state).map(k=>db.prepare(readCollection(k)).bind(owner)))
 for(const {results:rows} of results)for(const {kind,record_key:id,payload} of rows){
   state[kind].push(...JSON.parse(await crypt.open(kind+'/'+id,payload)))
 }
 return reply(expenseSummary(state,provider))
}
export async function expenseRequest(req,db,bucket,secret,preview=false,adminEmail=undefined){
 try{
  const owner=ownerOf(req,preview)
  demand(owner,'ログインしてください。',401)
  demand(req.method==='POST'&&req.headers.get('x-itja-request')==='expenses'&&req.headers.get('content-type')?.split(';')[0]==='application/json'&&[null,'same-origin','none'].includes(req.headers.get('sec-fetch-site')),'この操作は許可されていません。',403)
  demand(Number(req.headers.get('content-length'))<3200000,'添付容量を確認してください。',413)
  const raw=await req.text()
  demand(raw.length<3200000,'添付容量を確認してください。',413)
  const b=JSON.parse(raw),today=tokyo()
  if(preview&&!secret)secret=previewKey??=encode(crypto.getRandomValues(new Uint8Array(32)))
  if(b.action==='clientStats'){
   demand(providerDesks.includes(b.desk),'派遣元企業専用の集計です。',403)
   return await providerStats(req,db,owner,preview,secret)
  }
  demand(['engineer','hr','boss'].includes(b.desk),'担当区分を確認してください。',403)
  let membership
  if(b.desk==='engineer'){
   const denied=await pageDenial(req,db,preview)
   if(denied)return denied
   membership=await db.prepare('SELECT w.content FROM (SELECT ? AS id) u LEFT JOIN dispatch_workspaces w ON w.owner_id=u.id WHERE EXISTS(SELECT 1 FROM site_memberships WHERE owner_id=u.id) OR EXISTS(SELECT 1 FROM member_accounts WHERE owner_id=u.id)').bind(owner).first()
   demand(membership,'マイページにログインしてください。',403)
  }else{
   demand(await hasAdminAccess(req,db,preview,adminEmail),'管理者専用のIDとパスワードでログインしてください。',403)
   membership=await db.prepare('SELECT content FROM dispatch_workspaces WHERE owner_id=?').bind(owner).first()
  }
  const w=membership?.content?JSON.parse(membership.content):seed(today)
  prepareDevelopment(w,today)
  preparePortal(w,today)
  const me=deskActor(w,b.desk,b.actor)
  const crypt=await vault(secret,owner),s=blankState()
  const reads=await db.batch(expenseReads.map(sql=>db.prepare(sql).bind(owner)))
  const results=reads.flatMap(r=>r.results)
  const docs=new Map()
  for(const {kind,record_key:id,payload} of results){
   if(kind==='users'){s.revision=payload;continue}
   const ref=kind+'/'+id
   const str=await crypt.open(ref,payload)
   docs.set(ref,str)
   if(batches.has(kind))s[kind]=JSON.parse(str)
   else s[kind].push(...JSON.parse(str))
  }
  const previous={revision:s.revision,docs},old=s.attachments.map(f=>f.ref)
  const expired=cleanup(s)
  // Reading a screen must not
  // invalidate an in-progress edit in a different tab.
  if(b.action==='open'&&!expired)return reply(project(s,me))
  const id=b.action==='open'?'':change(s,me,b)
  if(b.action==='open')s.revision=crypto.randomUUID()
  const path=ref=>'expense-files/'+encode(owner).replaceAll('/','_')+'/'+ref
  let file
  if(b.action==='readFile'){
   const f=s.attachments.find(t=>t.ref===b.data.ref)
   const obj=await bucket.get(path(f.ref))
   demand(obj,'添付ファイルが見つかりません。',404)
   file={...f,data:await crypt.open('file/'+f.ref,await obj.text())}
  }
  const added=[]
  try{
   for(const f of s.attachments)if(f.data){
    await bucket.put(path(f.ref),await crypt.seal('file/'+f.ref,f.data))
    added.push(path(f.ref));delete f.data
   }
   await commit(db,owner,crypt,previous,s)
  }catch(err){
   if(added.length)await bucket.delete(added).catch(()=>{})
   throw err
  }
  const gone=old.filter(ref=>!s.attachments.some(f=>f.ref===ref)).map(path)
  if(gone.length)await bucket.delete(gone).catch(()=>{})
  return reply({...project(s,me),id,file})
 }catch(e){
  const code=e.status||e.code
  if([400,401,403,404,409,413,503].includes(code))return reply({message:e.message},code)
  console.error('expense-request',e.name, String(e.message).includes('D1_')?'database':'internal')
  return reply({message:'交通費申請の処理に失敗しました。入力内容を残したまま、もう一度お試しください。'},500)
 }
}
