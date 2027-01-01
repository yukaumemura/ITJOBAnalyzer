import {providerDesks} from '../public/member-types.js'
const reply=(value,status=200)=>Response.json(value,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'
}})
const fail=(message,status)=>reply({message},status)
const stale=()=>fail('別の画面でロゴが更新されました。閉じてからもう一度開いてください。',409)
const limit=345000
const prefix='data:image/png;base64,'

// Accept the exact dimensions produced by the editor. Never serve an uploaded
// original, active content, a filename or a publicly addressable bucket URL.
export function validLogo(value){
  if(typeof value!=='string'||!value.startsWith(prefix)||value.length>limit)return false
  const text=value.slice(prefix.length)
  if(text.length%4||!/^[a-zA-Z0-9+/]+={0,2}$/.test(text))return false
  let bytes
  try{bytes=atob(text)}catch{return false}
  if(!bytes.startsWith('\x89PNG\r\n\x1a\n'))return false
  const byte=i=>bytes.charCodeAt(i)
  const uint=i=>byte(i)*16777216+byte(i+1)*65536+byte(i+2)*256+byte(i+3)
  let pixels=false
  for(let i=8;i<=bytes.length-12;){
    const len=uint(i),tag=bytes.slice(i+4,i+8),end=i+12+len
    if(end>bytes.length)return false
    if(i===8){
      if(tag!=='IHDR'||len!==13||uint(i+8)!==320||uint(i+12)!==160||byte(i+16)!==8||![2,6].includes(byte(i+17)))return false
    }else if(tag==='IDAT')pixels=pixels||len>0
    else if(tag==='IEND')return pixels&&end===bytes.length&&len===0
    else if(!['sRGB','gAMA','cHRM','pHYs','iCCP','sBIT','cICP'].includes(tag))return false
    i=end
  }
  return false
}

export async function logoRequest(req,db,bucket,preview=false){
  try{
    const owner=preview?'local-demo':req.headers.get('oai-authenticated-user-id')?.trim()
    if(!owner)return fail('ログインが必要です。',401)
    const q=new URL(req.url).searchParams,desk=q.get('desk')
    const edit=req.method==='POST'
    const provider=providerDesks.includes(desk)
    if(!edit&&req.method!=='GET')return fail('未対応の操作です。',405)
    if(q.size!==1||(!provider&&desk!=='client'&&(edit||!['engineer','freelance'].includes(desk)))||
       req.headers.get('x-itja-request')!=='company-logo'||![null,'same-origin','none'].includes(req.headers.get('sec-fetch-site')))return fail('この画面からは操作できません。',403)
    const member=await db.prepare(`SELECT 1 FROM (SELECT ? AS id) u
      WHERE EXISTS(SELECT 1 FROM site_memberships WHERE owner_id=u.id)
      OR EXISTS(SELECT 1 FROM member_accounts WHERE owner_id=u.id)`).bind(owner).first()
    if(!member)return fail('会員登録が必要です。',403)
    const key='logos/v1/u_'+encodeURIComponent(owner)+'/'+(desk==='client'?'client':'provider')+'.json'
    if(!edit){
      const record=await bucket.get(key)
      return reply({logo:record?(await record.json()).logo:null,revision:record?.etag??null})
    }
    if(req.headers.get('content-type')?.split(';')[0]!=='application/json'||!req.body)return fail('画像を確認してください。',400)
    const reader=req.body.getReader(),decoder=new TextDecoder()
    let count=0,raw=''
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      count+=value.length
      if(count>limit+256)return fail('画像が大きすぎます。',413)
      raw+=decoder.decode(value,{stream:true})
    }
    let data
    try{data=JSON.parse(raw+decoder.decode())}catch{return fail('画像を読み取れません。',400)}
    if(!data||Object.keys(data).length!==2||!(data.logo===null||validLogo(data.logo))||
       !(data.revision===null||typeof data.revision==='string'&&data.revision.length<=128))return fail('会社ロゴを選び直してください。',400)
    const prior=await bucket.head(key)
    if(data.revision!==(prior?.etag??null))return stale()
    const saved=await bucket.put(key,JSON.stringify({logo:data.logo}),{
      onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'},
      httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}
    })
    return saved?reply({logo:data.logo,revision:saved.etag}):stale()
  }catch{return fail('会社ロゴの処理に失敗しました。もう一度お試しください。',503)}
}
