import {hasAdminAccess} from './admin-access.mjs'
import {ownerOf,isLocked,actions,accessAction,passwordProblem,newProtection,finishProof} from './member-access.mjs'
import {typesFor} from '../public/member-types.js'
import options from './member-options.json' with { type:'json' }

const keys = ['company','engineer']
const response = (data,status=200)=>Response.json(data, {
  status, headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
})
const failure = (message,status=400)=>response({message},status)
const conflict = ()=>failure('別の画面で登録内容が変更されました。最新の内容を読み込んでください。',409)
const isMap = value=>!!value && typeof value==='object' && !Array.isArray(value)
const only = (obj,fields)=>Object.keys(obj).every(k=>fields.includes(k))
const validName = (value,limit)=>typeof value==='string' && value.trim().length>=1 &&
  value.length<=limit && !/[\u0000-\u001f\u007f]/.test(value)

export function validateProfile(type,p) {
  if(!keys.includes(type)||!isMap(p))return null
  const permitted=['displayName','pref','city','role','skill','contract']
  if(type==='company')permitted.push('organization','department')
  else permitted.push('pageType')
  if(!only(p,permitted)||!validName(p.displayName,40))return null
  const value={displayName:p.displayName.trim()}
  if(type==='engineer'&&p.pageType!==undefined){
    if(!typesFor('engineer').some(x=>x.id===p.pageType))return null
    value.pageType=p.pageType
  }
  if(type==='company'){
    if(!validName(p.organization,80)||!options.department.includes(p.department))return null
    value.organization=p.organization.trim()
    value.department=p.department
  }
  for(const k of ['pref','city','role','skill','contract']){
    if(p[k]!==''&&!options[k].includes(p[k]))return null
    value[k]=p[k]
  }
  if(value.city&&(!value.pref||!value.city.startsWith(value.pref)))return null
  return value
}
const fields='company, engineer, active, revision'
// v5 stored just the two optional profiles. Read them in place as members,
// and materialize the common record on the first authenticated edit.
async function lookup(db,owner){
  const row=await db.prepare(`SELECT m.display_name, m.version, m.page_access, p.company, p.engineer, p.active, p.revision
    FROM (SELECT ? AS owner_id) u
    LEFT JOIN site_memberships m ON m.owner_id=u.owner_id
    LEFT JOIN member_accounts p ON p.owner_id=u.owner_id`).bind(owner).first()
  const legacy=!row?.version&&!!row?.active
  const member=legacy?{displayName:JSON.parse(row[row.active]).displayName,version:row.revision}:
    row?.version?{displayName:row.display_name,version:row.version}:null
  return {row,member,legacy}
}
function state(row,preview,member,hasPassword=false,siteAdmin=false){
  const profiles={}
  if(row)for(const kind of keys)if(row[kind])profiles[kind]=JSON.parse(row[kind])
  return response({member,profiles,...(siteAdmin?{siteAdmin:true}:{}),active:row?.active||null,revision:row?.revision||null,preview,...(hasPassword?{protected:true}:{})})
}

// The owner is supplied by the private Site's authenticated request. Profiles are
// workspace preferences, never grants of access to a company or another account.
export async function memberRequest(req,db,localPreview=false,adminEmail=undefined){
  const owner=ownerOf(req,localPreview)
  if(!owner)return failure('ログイン情報を確認できませんでした。再度ログインしてください。',401)
  if(req.method!=='POST'&&req.method!=='GET')return failure('使用できない操作です。',405)
  try {
    if(req.method==='GET'){
      const {row,member}=await lookup(db,owner)
      const lock=row?.page_access?JSON.parse(row.page_access):null
      if(isLocked(req,localPreview,lock))return response({locked:true,protected:true,preview:localPreview,profiles:{},member:null,active:null,revision:null})
      return state(row,localPreview,member,!!lock,member&&await hasAdminAccess(req,db,localPreview,adminEmail))
    }
    if(req.headers.get('x-itja-request')!=='membership'||
       req.headers.get('content-type')?.split(';')[0].trim()!=='application/json'||
       !['same-origin','none',null].includes(req.headers.get('sec-fetch-site'))){
      return failure('この画面からは登録できません。',403)
    }
    if(Number(req.headers.get('content-length'))>8192)return failure('入力が長すぎます。',413)
    let body
    try{
      const text=await req.text()
      if(text.length>4096)return failure('入力が長すぎます。',413)
      body=JSON.parse(text)
    }catch{return failure('入力形式を確認してください。')}
    if(!isMap(body))return failure('入力内容を確認してください。')
    if(body.action==='register'){
      if(!only(body,['action','displayName','password'])||!validName(body.displayName,40))return failure('表示名を1〜40文字で入力してください。')
      const invalid=passwordProblem(body.password)
      if(invalid)return invalid
      const result=newProtection(body.password)
      const displayName=body.displayName.trim(), version=crypto.randomUUID()
      const created=await db.prepare(`INSERT INTO site_memberships(owner_id,display_name,version,page_access)
        SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM member_accounts WHERE owner_id=?)
        ON CONFLICT(owner_id) DO NOTHING RETURNING version`).bind(owner,displayName,version,JSON.stringify(result.lock),owner).first()
      return created?finishProof(localPreview,result,{member:{displayName,version},profiles:{},active:null,revision:null}):failure('会員登録は完了しています。最新の内容を読み込んでください。',409)
    }
    const {row:current,member,legacy}=await lookup(db,owner)
    if(!member)return failure('先に会員登録を完了してください。',403)
    if(legacy){
      const saved=await db.prepare(`INSERT INTO site_memberships(owner_id,display_name,version)
        SELECT owner_id,?,revision FROM member_accounts WHERE owner_id=? AND revision=?
        ON CONFLICT(owner_id) DO NOTHING RETURNING version`).bind(member.displayName,owner,member.version).first()
      if(!saved)return conflict()
    }
    if(actions.includes(body.action))return await accessAction(req,db,localPreview,owner,current?.page_access,body)
    if(current?.page_access&&isLocked(req,localPreview,JSON.parse(current.page_access)))return failure('マイページにログインしてください。',423)
    if(body.action==='rename'){
      if(!only(body,['action','displayName','version'])||!validName(body.displayName,40))return failure('表示名を1〜40文字で入力してください。')
      if(body.version!==member.version)return conflict()
      const displayName=body.displayName.trim(),version=crypto.randomUUID()
      const changed=await db.prepare('UPDATE site_memberships SET display_name=?,version=? WHERE owner_id=? AND version=? RETURNING version')
        .bind(displayName,version,owner,body.version).first()
      return changed?state(current,localPreview,{displayName,version},!!current?.page_access):conflict()
    }
    if(!only(body,['kind','action','profile','revision']))return failure('入力内容を確認してください。')
    const {kind,action,revision}=body
    if(!keys.includes(kind)||!['create','update','switch','remove'].includes(action))return failure('プロフィールの種類と操作を確認してください。')
    if(revision!==null&&(typeof revision!=='string'||revision.length!==36))return conflict()
    const other=kind==='company'?'engineer':'company'
    const newRevision=crypto.randomUUID()
    const run=async (sql,values)=>db.prepare(sql+' RETURNING '+fields).bind(...values).first()
    const where=` WHERE owner_id=? AND revision=? AND ${kind} IS NOT NULL`
    let row
    if(action==='switch'){
      row=await run('UPDATE member_accounts SET active=?,revision=?,updated_at=CURRENT_TIMESTAMP'+where,
        [kind,newRevision,owner,revision])
    }else if(action==='remove'){
      // A single conditional statement per state. A concurrent edit invalidates both conditions.
      row=await run(`UPDATE member_accounts SET ${kind}=NULL,active=?,revision=?,updated_at=CURRENT_TIMESTAMP`+where+` AND ${other} IS NOT NULL`,
        [other,newRevision,owner,revision])
      if(!row){
        const deleted=await db.prepare('DELETE FROM member_accounts'+where+` AND ${other} IS NULL RETURNING revision`)
          .bind(owner,revision).first()
        return deleted?state(null,localPreview,member,!!current?.page_access):conflict()
      }
    }else{
      const profile=validateProfile(kind,body.profile)
      if(!profile)return failure('必須項目と選択した条件を確認してください。')
      const json=JSON.stringify(profile)
      if(action==='create'&&revision===null){
        row=await run(`INSERT INTO member_accounts (owner_id,${kind},active,revision) VALUES(?,?,?,?) ON CONFLICT(owner_id) DO NOTHING`,
          [owner,json,kind,newRevision])
      }else{
        const condition=action==='create'?` WHERE owner_id=? AND revision=? AND ${kind} IS NULL`:where
        row=await run(`UPDATE member_accounts SET ${kind}=?, active=?, revision=?, updated_at=CURRENT_TIMESTAMP`+condition,
          [json,kind,newRevision,owner,revision])
      }
    }
    return row?state(row,localPreview,member,!!current?.page_access):conflict()
  }catch{
    return failure('登録内容を保存または読み込みできませんでした。時間をおいて再度お試しください。',503)
  }
}
