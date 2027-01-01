import {genders} from '../public/work-search.js'
import {day,licenseList,norm} from '../public/work-model.js'
import {orgInfo} from './business.mjs'
import {providerDesks} from '../public/member-types.js'

function check(value,message='入力内容を確認してください。',code=400){
  if(!value)throw Object.assign(new Error(message),{code})
}
const allow=ok=>check(ok,'この担当では操作できません。',403)
const line=(value='',limit=120)=>{
  check(typeof value==='string'&&value.trim().length<=limit&&!/[\u0000-\u001f\u007f]/.test(value),'入力内容と文字数を確認してください。')
  return value.trim()
}
function date(value){
  if(value===undefined||value==='')return ''
  check(typeof value==='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&day(value,0)===value,'ライセンスの日付を確認してください。')
  return value
}
export function readLicenses(list,today){
  check(Array.isArray(list)&&list.length<=80,'ライセンスは80件まで登録できます。')
  const seen=new Set()
  const licenses=list.map(item=>{
    check(item&&typeof item==='object')
    const name=line(item.name,150)
    check(name&&!/[,、，]/.test(name)&&norm(name),'ライセンス名は1件ずつ入力してください。')
    check(!seen.has(norm(name)),'同じライセンスがすでに登録されています。')
    seen.add(norm(name))
    const earned=date(item.earned),renewed=date(item.renewed),until=date(item.until),term=item.term
    check(['未確認','無期限','期限あり'].includes(term)&&(term==='期限あり')===!!until,'期限ありの場合だけ有効期限を入力してください。')
    check(earned<=today&&renewed<=today,'取得日と最終更新日には本日以前の日付を指定してください。')
    check(!renewed||renewed>=earned,'最終更新日は取得日以降にしてください。')
    check(!until||until>=(renewed||earned),'有効期限は取得日または最終更新日以降にしてください。')
    return {name,term,earned,renewed,until}
  })
  return {licenses,certs:licenses.map(item=>item.name).join('、')}
}
export function changeLicense(w,me,action,id,d,today){
  allow(['engineer','freelance'].includes(me.desk))
  const person=me.desk==='freelance'?w.portal.free:w.people.find(x=>'e:'+x.id===me.key)
  allow(person)
  const list=licenseList(person).slice()
  const idx=list.findIndex(x=>x.name===id)
  if(action==='removeLicense'){
    check(idx!==-1,'対象のライセンスが見つかりません。')
    list.splice(idx,1)
  }else if(!id&&d?.items!==undefined){
    check(Array.isArray(d.items)&&d.items.length>0&&d.items.length<=80,'追加するライセンスを1〜80件選んでください。')
    list.push(...d.items)
  }else if(!id)list.push(d)
  else{
    check(idx!==-1,'対象のライセンスが見つかりません。')
    list[idx]=d
  }
  Object.assign(person,readLicenses(list,today))
}

// Store optional administrative fields separately from skills and matching inputs.
// Only original, unchanged fixtures receive example values in legacy workspaces.
export function staffRegister(w){
  const register={...w.register}
  const examples={E01:['テスト会員 A','女性',34],E02:['テスト会員 B','男性',41],E03:['テスト会員 C','女性',26]}
  for(const p of w.people){
    const x=examples[p.id]
    if(!register[p.id]&&p.demo&&x&&x[0]===p.name)register[p.id]={gender:x[1],age:x[2],sample:true}
  }
  return register
}

const manager=me=>['boss','hr'].includes(me.desk)
const statuses=['未入力','出勤','在宅勤務','外出・直行','休暇','欠勤','公休','退勤済み']
const own=(name,org)=>!name||name==='自社'||norm(name)===norm(org)
export function members(w,all){
  const p=w.portal,org=orgInfo(p,'provider').name
  const people=new Map(w.people.map(x=>['e:'+x.id,x]))
  const reps=new Map(p.reps.map(x=>[x.key,x]))
  const contacts=new Map(w.contacts.map(x=>[x.id,x]))
  return all.filter(x=>x.desk==='engineer'?own(people.get(x.key)?.agency,org):
    x.desk==='sales'&&own(x.office?.company,org)&&(!reps.get(x.key)?.contactId||contacts.get(reps.get(x.key).contactId)?.role==='sales')).map(x=>{
    const rep=reps.get(x.key),contact=contacts.get(rep?.contactId)
    const file=p.staffFiles?.[x.key]||{}
    return {key:x.key,desk:x.desk,name:file.fullName||x.name,label:x.name,
      contactId:contact?.role==='sales'?contact.id:'',department:file.department||contact?.dept||'',
      branch:x.office?.branch||'',phone:file.phone||'',address:file.address||'',
      privatePhone:file.privatePhone||'',privateAddress:file.privateAddress||'',inactive:!!file.inactive}
  })
}
function mark(p,key,today){
  const a=p.attendance?.[key]
  return a?.date===today?{status:a.status,at:a.at}:{status:'未入力',at:''}
}
export function staffView(w,all,me,today){
  const provider=providerDesks.includes(me.desk),admin=manager(me)
  if(!provider&&me.desk!=='engineer')return {}
  const list=members(w,all)
  const personal=list.find(x=>x.key===me.key&&!x.inactive)
  const self=personal?mark(w.portal,me.key,today):undefined
  if(!provider)return {myAttendance:self,attendanceOptions:self?statuses:undefined}
  const staff=list.filter(x=>!x.inactive||admin).map(x=>{
    const {privatePhone,privateAddress,...visible}=x
    return {...visible,...(admin?{privatePhone,privateAddress}:{}),
      ...(admin&&x.desk==='sales'?{gender:w.portal.staffFiles?.[x.key]?.gender||''}:{}),...mark(w.portal,x.key,today)}
  })
  return {myAttendance:self,directory:{staff,admin,statuses}}
}
function phone(s){
  const v=line(s,32)
  check(!v||/^[0-9+() -]+$/.test(v.normalize('NFKC'))&&v.normalize('NFKC').replace(/\D/g,'').length>=6,'電話番号を確認してください。')
  return v
}
export function updateStaff(w,all,me,action,id,d,today,stamp){
  const p=w.portal,item=members(w,all).find(x=>x.key===id)
  allow(item)
  if(action==='attendance'){
    allow(!item.inactive&&(manager(me)||me.key===id))
    check(d.date===today,'日付が変わりました。画面を再読み込みしてください。',409)
    check(statuses.includes(d.status))
    ;(p.attendance??={})[id]={date:today,status:d.status,at:d.status==='未入力'?'':stamp.slice(11)}
    return
  }
  allow(manager(me))
  const fullName=line(d.fullName,80)
  check(fullName,'氏名を入力してください。')
  check(['在籍','在籍終了'].includes(d.membership))
  const sales=item.desk==='sales'
  const gender=d.gender===undefined?p.staffFiles?.[id]?.gender||'':d.gender
  if(sales)check(['',...genders].includes(gender),'性別を選択してください。')
  ;(p.staffFiles??={})[id]={...(sales?{gender}:{}),fullName,department:line(d.department,80),phone:phone(d.phone),address:line(d.address,220),
    privateAddress:line(d.privateAddress,220),privatePhone:phone(d.privatePhone),inactive:d.membership==='在籍終了'}
  if(p.attendance&&d.membership==='在籍終了')delete p.attendance[id]
}
