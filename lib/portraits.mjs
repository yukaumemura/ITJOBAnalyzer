import {validJpeg} from './jpeg.mjs'
import {seed} from './work.mjs'
import {deskActor,preparePortal} from './portal.mjs'
import {tokyo} from '../public/work-model.js'
import {width,height,maxEncoded,views} from '../public/portrait-model.js'

const send=(value,status=200)=>Response.json(value,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin'
}})
const maxBody=2*maxEncoded+512
const conflict='別の画面で写真が更新されました。閉じてからもう一度開いてください。'
function check(ok,message='写真の内容を確認してください。',status=400){
  if(!ok)throw Object.assign(new Error(message),{photoStatus:status})
}

// Only accept the bounded JPEG produced by the editor. Do not keep camera metadata.
export const validPortrait=src=>validJpeg(src,{width,height,maxEncoded})

async function readChanges(request){
  const limit=n=>check(n<=maxBody,'写真が大きすぎます。',413)
  limit(Number(request.headers.get('content-length')||0))
  check(request.body)
  const reader=request.body.getReader(),decoder=new TextDecoder()
  let bytes=0,raw=''
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    bytes+=value.byteLength
    limit(bytes)
    raw+=decoder.decode(value,{stream:true})
  }
  let body
  try{body=JSON.parse(raw+decoder.decode())}catch{check(false)}
  check(body&&Object.keys(body).length===2&&Object.hasOwn(body,'revision')&&Object.hasOwn(body,'changes'))
  const {revision,changes}=body
  check(revision===null||typeof revision==='string'&&revision.length<128)
  check(changes&&typeof changes==='object'&&!Array.isArray(changes)&&Object.keys(changes).length)
  for(const [key,value] of Object.entries(changes)){
    check(Object.hasOwn(views,key))
    check(value===null||validPortrait(value),'写真を読み取れません。画像を選び直してください。')
  }
  return body
}

async function subject(db,owner,url){
  const actor=url.searchParams.get('actor'),desk=url.searchParams.get('desk')
  check(actor&&desk&&desk!=='agency'&&url.searchParams.size===2,'登録する人を選んでください。',403)
  const row=await db.prepare(`SELECT w.content FROM (SELECT ? AS id) u
    LEFT JOIN dispatch_workspaces w ON w.owner_id=u.id
    WHERE EXISTS(SELECT 1 FROM site_memberships WHERE owner_id=u.id)
       OR EXISTS(SELECT 1 FROM member_accounts WHERE owner_id=u.id)`).bind(owner).first()
  check(row,'会員登録が必要です。',403)
  const today=tokyo(),w=row.content?JSON.parse(row.content):seed(today)
  if(desk==='contact'){
    const c=w.contacts.find(x=>x.id===actor)
    check(c,'担当者が見つかりません。',403)
    return 'contact:'+c.id
  }
  preparePortal(w,today)
  try{return deskActor(w,desk,actor).key}
  catch{check(false,'担当者が見つかりません。',403)}
}

// One private object per account and person. A conditional write saves both sides
// together. Clearing both leaves only an empty revision record, never old images.
export async function portraitRequest(req,db,bucket,preview=false){
  try{
    const owner=preview?'local-demo':req.headers.get('oai-authenticated-user-id')?.trim()
    check(owner,'ログインが必要です。',401)
    check(['GET','POST'].includes(req.method),'未対応の操作です。',405)
    check(req.headers.get('x-itja-request')==='portraits'&&[null,'none','same-origin'].includes(req.headers.get('sec-fetch-site')),'この画面からは操作できません。',403)
    if(req.method==='POST')check(req.headers.get('content-type')?.split(';')[0]==='application/json')
    const actor=await subject(db,owner,new URL(req.url))
    const key='portraits/v1/u_'+encodeURIComponent(owner)+'/'+encodeURIComponent(actor)+'.json'
    const update=req.method==='POST'?await readChanges(req):null
    const object=await bucket.get(key)
    const photos=object?await object.json():{front:null,side:null}
    if(!update)return send({revision:object?.etag??null,photos})
    check(update.revision===(object?.etag??null),conflict,409)
    Object.assign(photos,update.changes)
    const saved=await bucket.put(key,JSON.stringify(photos),{
      onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'},
      httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}
    })
    check(saved,conflict,409)
    return send({revision:saved.etag,photos})
  }catch(error){
    return error.photoStatus?send({message:error.message},error.photoStatus):
      send({message:'写真の読み込みまたは保存に失敗しました。時間をおいて再度お試しください。'},503)
  }
}
