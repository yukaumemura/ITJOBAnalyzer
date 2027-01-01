import {ownerOf,isSiteOwner,browserProof,isLocked,finishProof,passwordProblem,newProtection,unlock,matchesPassword,matchesCode} from './member-access.mjs'

// A site owner's second lock is independent of page_access and of any selected
// demo role. Only a digest of the browser proof is stored, under the owner's ID.
const scope='admin'
const now=()=>Math.floor(Date.now()/1000)
const state=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const fail=(message,status=400)=>state({message},status)
const stale=()=>fail('管理者の設定が変わりました。最新の状態を確認してください。',409)
const denied=()=>fail('管理者専用のIDとパスワードでログインしてください。',423)
const blocked=()=>fail('入力が5回一致しませんでした。5分後にもう一度お試しください。',429)
const fields={
  adminSetup:['adminId','password'],
  adminLogin:['adminId','password'],
  adminLogout:[],
  adminChange:['adminId','current','password'],
  adminRecover:['adminId','code','password']
}
async function read(db,owner){
  const row=await db.prepare('SELECT admin_id,admin_access FROM site_admin_access WHERE owner_id=?').bind(owner).first()
  if(!row)return null
  const lock=JSON.parse(row.admin_access)
  if(lock?.format!=='scrypt-14-8-5')throw Error('Invalid administrator credential format')
  return {lock,id:row.admin_id,stored:row.admin_access}
}
const authenticated=(req,preview,entry)=>!!entry&&!isLocked(req,preview,entry.lock,scope)

export async function hasAdminAccess(req,db,preview,email){
  if(!isSiteOwner(req,preview,email)||!browserProof(req,preview,scope))return false
  return authenticated(req,preview,await read(db,ownerOf(req,preview)))
}
export async function adminRequest(req,db,preview,email){
  if(!isSiteOwner(req,preview,email))return fail('この画面を開けるのはサイト所有者だけです。',403)
  const owner=ownerOf(req,preview)
  try{
    if(req.method==='GET'){
      const entry=await read(db,owner)
      const siteAdmin=authenticated(req,preview,entry)
      return state({configured:!!entry,siteAdmin,...(siteAdmin?{adminId:entry.id}:{}),preview})
    }
    if(req.method!=='POST'||req.headers.get('x-itja-request')!=='admin'||
       req.headers.get('content-type')?.split(';')[0].trim()!=='application/json'||
       ![null,'none','same-origin'].includes(req.headers.get('sec-fetch-site')))return fail('許可されていない操作です。',403)
    if(Number(req.headers.get('content-length'))>8192)return fail('入力が長すぎます。',413)
    let body
    try{
      const raw=await req.text()
      if(raw.length>4096)return fail('入力が長すぎます。',413)
      body=JSON.parse(raw)
    }catch{return fail('入力内容を確認してください。')}
    const {action,adminId,password,current,code}=body||{}
    if(typeof action!=='string'||!Object.hasOwn(fields,action)||Object.keys(body).some(k=>k!=='action'&&!fields[action].includes(k)))
      return fail('入力項目を確認してください。')
    const entry=await read(db,owner)
    // Compare-and-swap prevents racing setup, reset, lockout and logout.
    const save=async (id,lock)=>entry
      ?db.prepare('UPDATE site_admin_access SET admin_id=?,admin_access=? WHERE owner_id=? AND admin_access=? AND admin_id=? RETURNING owner_id')
        .bind(id,JSON.stringify(lock),owner,entry.stored,entry.id).first()
      :db.prepare('INSERT INTO site_admin_access(owner_id,admin_id,admin_access) VALUES(?,?,?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id')
        .bind(owner,id,JSON.stringify(lock)).first()
    const finish=(result,siteAdmin=true)=>finishProof(preview,result,{siteAdmin},scope)
    if(action==='adminLogout'){
      if(authenticated(req,preview,entry)&&!await save(entry.id,{...entry.lock,proof:null,until:0}))return stale()
      return finish({token:''},false)
    }
    if((action==='adminSetup')!==!entry)return stale()
    if(action==='adminChange'&&!authenticated(req,preview,entry))return denied()
    if(typeof adminId!=='string'||!/^[A-Za-z0-9._@-]{4,64}$/.test(adminId))
      return fail('管理者IDは半角英数字と記号（. _ @ -）で4〜64文字にしてください。')
    const idOnly=action==='adminChange'&&password===''
    if(action!=='adminLogin'&&!idOnly){
      const problem=passwordProblem(password)
      if(problem)return problem
      if(password===adminId)return fail('管理者IDと異なるパスワードを設定してください。')
    }
    if(entry){
      const lock=entry.lock
      if(lock.retry>now())return blocked()
      const valid=action==='adminRecover'?matchesCode(code,lock):
        matchesPassword(action==='adminChange'?current:password,lock)&&(action!=='adminLogin'||adminId===entry.id)
      if(!valid){
        const n=(lock.fails||0)+1
        if(!await save(entry.id,{...lock,fails:n>=5?0:n,retry:n>=5?now()+300:0}))return stale()
        if(n>=5)return blocked()
        return fail(action==='adminRecover'?'管理者用の復旧コードが一致しません。':
          action==='adminChange'?'現在の管理者パスワードが一致しません。':'管理者IDまたはパスワードが一致しません。')
      }
      if(action==='adminChange'){
        if(idOnly&&entry.id===adminId)return fail('管理者IDかパスワードを変更してください。')
        if(current===password)return fail('現在とは異なるパスワードを設定してください。')
        if(idOnly&&adminId===current)return fail('パスワードと異なる管理者IDを設定してください。')
      }
    }
    const result=action==='adminLogin'||idOnly?unlock(entry.lock):newProtection(password)
    if(!await save(adminId,result.lock))return stale()
    return finish(result)
  }catch{return fail('管理者の設定を確認できませんでした。時間をおいて再度お試しください。',503)}
}
