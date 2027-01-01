// My Page is a lock on the authenticated owner's existing private membership.
// A browser proof never identifies a person or authorizes a different Site user.
import {createHash,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'
const ttl=12*3600
const cookieName=(preview,scope='unlock')=>(preview?'itja-local-':'__Host-itja-')+scope
const hex=n=>randomBytes(n).toString('hex')
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex')
const same=(a,b)=>typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'))
const proofCookie=(preview,proof,scope)=>cookieName(preview,scope)+'='+proof+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(proof?ttl:0)+(preview?'':'; Secure')
const now=()=>Math.floor(Date.now()/1000)
const derive=(value,salt)=>scryptSync(value,Buffer.from(salt,'hex'),32,{N:16384,r:8,p:5}).toString('hex')
const valid=value=>typeof value==='string'&&value.length<=256&&!!value.trim()
const reply=(message,status)=>Response.json({message},{status,headers:{'Cache-Control':'private, no-store'}})
const stale=()=>reply('ログイン状態が変わりました。最新の内容を読み込んでください。',409)
export const ownerOf=(req,preview)=>preview?'local-demo':req.headers.get('oai-authenticated-user-id')?.trim()
// Only the authenticated site owner can open the administration tools.
// Never infer this permission from a selected trial role, display name or request body.
export function isSiteOwner(req,preview,adminEmail){
  if(preview)return true
  const expected=adminEmail?.trim().toLowerCase()
  return !!ownerOf(req,false)&&!!expected&&req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()===expected
}
export function browserProof(req,preview,scope){
  const key=cookieName(preview,scope)+'='
  return req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(key))?.slice(key.length)
}
export function isLocked(req,preview,lock,scope=undefined){
  if(!lock)return false // prior members keep their original ChatGPT sign-in until setup
  if(!lock.proof||!lock.until||lock.until<=now())return true
  const proof=browserProof(req,preview,scope)
  return !proof||!same(digest(proof),lock.proof)
}
export async function pageDenial(req,db,preview){
  const owner=ownerOf(req,preview)
  if(!owner)return reply('ログインしてください。',401)
  try{
    const row=await db.prepare('SELECT page_access FROM site_memberships WHERE owner_id=?').bind(owner).first()
    if(row?.page_access&&isLocked(req,preview,JSON.parse(row.page_access))){
      const params=new URL(req.url).searchParams
      if(req.method==='GET'&&new URL(req.url).pathname==='/api/work'&&
         ['bulletins','education'].includes(params.get('board'))){
        return Response.json({member:false,locked:true},{headers:{'Cache-Control':'private, no-store'}})
      }
      return reply('マイページにログインしてください。',423)
    }
  }catch{return reply('会員情報を確認できません。時間をおいてもう一度お試しください。',503)}
}
export async function withPageAccess(req,db,preview,handle){
  const denied=await pageDenial(req,db,preview)
  if(denied)return denied
  try{return await handle()}
  catch{return reply('会員情報を確認できません。時間をおいてもう一度お試しください。',503)}
}
export function passwordProblem(value){
  if(!valid(value)||Array.from(value).length<12||Array.from(value).length>128||/[\x00-\x1f\x7f]/.test(value))
    return reply('専用パスワードは12〜128文字で入力してください。',400)
}
export function newProtection(password){
  const salt=hex(16),recoveryCode=hex(16).match(/.{4}/g).join('-').toUpperCase()
  const value={format:'scrypt-14-8-5',salt,hash:derive(password,salt),recovery:digest(recoveryCode),fails:0}
  return unlock(value,recoveryCode)
}
export const matchesPassword=(value,lock)=>valid(value)&&same(derive(value,lock.salt),lock.hash)
export const matchesCode=(code,lock)=>valid(code)&&same(digest(code.trim().toUpperCase()),lock.recovery)
export function unlock(value,recoveryCode=undefined){
  const token=hex(32)
  const lock={...value,proof:digest(token),until:now()+ttl,fails:0,retry:0}
  return {lock,token,recoveryCode}
}
export function finishProof(preview,result,identity={},scope=undefined){
  return Response.json({...identity,preview,protected:!!result.lock,recoveryCode:result.recoveryCode},
    {headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Set-Cookie':proofCookie(preview,result.token,scope)}})
}
export const actions=['unlock','setPassword','changePassword','recover','lock']
export async function accessAction(req,db,preview,owner,stored,body){
  const {action,password,current,code}=body
  const fields={lock:[],unlock:['password'],setPassword:['password'],changePassword:['password','current'],recover:['password','code']}
  if(Object.keys(body).some(k=>k!=='action'&&!fields[action].includes(k)))return reply('入力項目を確認してください。',400)
  const lock=stored?JSON.parse(stored):null
  const update=async value=>await db.prepare('UPDATE site_memberships SET page_access=? WHERE owner_id=? AND page_access IS ? RETURNING owner_id')
    .bind(JSON.stringify(value),owner,stored||null).first()
  if(action==='lock'){
    if(lock&&!isLocked(req,preview,lock)&&!await update({...lock,proof:null,until:0}))return stale()
    return finishProof(preview,{lock,token:''},{locked:!!lock})
  }
  if((action==='setPassword')!==!lock)return stale()
  if(action==='changePassword'&&isLocked(req,preview,lock))return reply('もう一度ログインしてください。',423)
  if(action!=='unlock'){
    const error=passwordProblem(password)
    if(error)return error
  }
  if(lock){
    if(lock.format!=='scrypt-14-8-5')return reply('パスワード設定を確認できません。',503)
    if(lock.retry>now())return reply('試行回数の上限に達しました。しばらく待ってからお試しください。',429)
    const secret=action==='unlock'?password:current
    const validProof=action==='recover'?matchesCode(code,lock):matchesPassword(secret,lock)
    if(!validProof){
      const limit=(lock.fails||0)+1
      if(!await update({...lock,fails:limit>=5?0:limit,retry:limit>=5?now()+300:0}))return stale()
      if(limit>=5)return reply('入力が5回一致しなかったため、5分後にお試しください。',429)
      return reply(action==='recover'?'復旧コードが一致しません。':'パスワードが一致しません。',400)
    }
    if(action==='changePassword'&&password===current)return reply('現在とは異なるパスワードを入力してください。',400)
  }
  const result=action==='unlock'?unlock(lock):newProtection(password)
  if(!await update(result.lock))return stale()
  return finishProof(preview,result)
}
