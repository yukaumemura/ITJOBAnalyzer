import {validListing} from '../public/stock-markets.js'
import {sectors,services,prefectures} from '../public/business-model.js'

function guard(ok){
  if(!ok)throw Object.assign(Error('会社名・事業分野・営業の所属情報を確認してください。'),{code:400})
}
function line(value='',max=80){
  guard(typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value))
  return value.trim()
}
function selected(values,choices){
  guard(Array.isArray(values)&&values.length<=choices.length&&values.every(value=>choices.some(c=>c.id===value)))
  return [...new Set(values)]
}
export function readCompany(d){
  guard(Object.keys(d).every(k=>['name','sectors','services','markets','reading'].includes(k)))
  const name=line(d.name)
  guard(name)
  const info={name,sectors:selected(d.sectors,sectors),services:selected(d.services,services)}
  if('markets' in d){
    if(!validListing(d.markets))throw Object.assign(Error('上場市場の組み合わせを確認してください。'),{code:400})
    info.markets=d.markets
  }
  if('reading' in d){
    const reading=line(d.reading,100).normalize('NFKC')
    if(reading&&!/^[ぁ-ゖァ-ヺー・ 　]+$/u.test(reading))throw Object.assign(Error('会社名の読みはひらがなかカタカナで入力してください。'),{code:400})
    info.reading=reading
  }
  return info
}
export function readOffice(d){
  const pref=line(d.pref,8)
  guard(!pref||prefectures.includes(pref))
  return {pref,branch:line(d.branch,60),district:line(d.district,100)}
}
export function orgInfo(p,type){
  return p?.organizations?.[type]||{name:p?.profileNames?.[type]||(type==='provider'?p?.promo?.company||'':''),sectors:[],services:[]}
}
// The same company desks manage designated holidays and commuting rules.
export function organizationScope(w,desk){
  const scope=desk==='client'?'client':['agency','boss','hr'].includes(desk)?'provider':''
  const company=scope?orgInfo(w.portal,scope).name:''
  const targets=scope==='client'&&!company?[...new Set(w.jobs.map(j=>j.client).filter(Boolean))]:[]
  return {scope,company,targets}
}
export function salesOffice(p,rep){
  if(!rep)return undefined
  const o=rep.office||{}
  return {company:o.company||orgInfo(p,'provider').name,pref:o.pref||'',branch:o.branch||'',district:o.district||''}
}
// Legacy job records store a display name only. Do not guess a branch from a duplicate name.
export function officeFor(p,name){
  const matches=p?.reps?.filter(x=>x.name===name)
  if(matches?.length===1)return salesOffice(p,matches[0])
}
export function saveOffice(w,me,d){
  guard(Object.keys(d).every(k=>['company','pref','branch','district'].includes(k)))
  const r=w.portal.reps.find(x=>x.key===me.key)
  guard(r)
  const company=line(d.company,120)
  r.office={company,...readOffice(d)}
  const c=w.contacts.find(x=>x.id===r.contactId&&x.role==='sales')
  if(c){
    c.company=company||orgInfo(w.portal,'provider').name||c.company
    Object.assign(c,readOffice(d))
    r.office.company=c.company
  }
}

// Preserve historical keys used by messages and portraits. Duplicate contact
// names get independent records. Never merge them based only on a shared label.
export function bindContacts(p,contacts){
  for(const c of contacts){
    if(c.role!=='sales')continue
    let r=p.reps.find(x=>x.contactId===c.id)
    if(!r){
      r=p.reps.find(x=>x.name===c.name&&!x.contactId&&!['s:0','s:1'].includes(x.key)&&!x.office)
      if(!r){r={key:'s:'+p.reps.length,name:c.name};p.reps.push(r)}
      r.contactId=c.id
    }
    r.name=c.name
    r.office={company:c.company||'',pref:c.pref||'',branch:c.branch||'',district:c.district||''}
  }
}
