import {registeredLanguages,exactLanguages} from './programming-languages.js'
import {norm,rolesMap,assigned} from './work-model.js'

export const genders=['女性','男性','その他','回答しない']
export const unrecorded='未登録'
export const emptySearch=()=>({q:'',name:'',pref:'',city:'',gender:'',min:'',max:'',state:''})
export const activeSearch=f=>Object.values(f).some(x=>String(x).trim()!=='')
export const invalidAge=f=>{
  const filled=v=>v!==''&&v!=null
  if([f.min,f.max].some(v=>filled(v)&&(!/^\d{1,3}$/.test(v)||+v>120)))return '年齢は0〜120の整数で入力してください。'
  return filled(f.min)&&filled(f.max)&&+f.min>+f.max?'年齢の下限を上限以下にしてください。':''
}
export const personState=(p,placements,today)=>{
  const a=assigned(placements,p.id,today)
  return a?a.start>today?'開始前':'稼働中':p.status
}
export const placementState=(a,today)=>a.end<today?'期間満了':a.closed?'終了予定':a.start>today?'開始前':'稼働中'

// Preserve the original text. Only infer a missing prefecture for an unambiguous municipality.
const compact=v=>String(v||'').normalize('NFKC').replace(/[\s　,、，/／・]+/g,'')
const unique=values=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ja'))
export function geography(areas) {
  const cities=new Map()
  for(const pref of areas)for(const [,name] of pref.cities){
    if(name==='所属未定地')continue
    if(!cities.has(name))cities.set(name,new Set())
    cities.get(name).add(pref.name)
  }
  const sorted=[...cities.keys()].sort((a,b)=>b.length-a.length)
  const memo=new Map()
  return j=>{
    const raw=compact(j?.location?.city||j?.city)
    if(memo.has(raw))return memo.get(raw)
    let pref=areas.find(a=>raw.startsWith(a.name))?.name||''
    const rest=raw.slice(pref.length)
    const match=sorted.find(n=>rest.startsWith(n)&&(!pref||cities.get(n).has(pref)))
    if(!pref&&match&&cities.get(match).size===1)pref=[...cities.get(match)][0]
    // County names and wards stay searchable alongside the municipality.
    const ward=match&&rest.slice(match.length).match(/^[^市区町村]{1,8}区/)?.[0]
    const city=match?match+(ward||''):rest
    const found={pref,city,rest}
    memo.set(raw,found)
    return found
  }
}
const joined=xs=>xs.filter(Boolean).map(norm).join('\n')
const words=s=>String(s||'').normalize('NFKC').trim().split(/[\s、,]+/).map(norm).filter(Boolean)
const jobText=j=>j?joined([j.id,j.title,j.client,j.city,j.site,j.dept,j.agency,j.task,j.skills,j.certs,j.nice,j.industry,j.environment,j.shift,j.training,...(j.programs||[]).flatMap(c=>[c.name,c.content,c.subsidy]),j.remote,j.mode,j.stage,j.transit,j.support,j.amenities,j.location?.station,j.location?.address,j.location?.roles,j.location?.training]):''
const personText=p=>p?joined([p.id,p.name,p.role,p.agency,p.certs,p.status,p.contract,
  ...p.skills.map(s=>s.name),...p.history.flatMap(h=>[h.title,h.role,h.industry,h.tech,h.process])]):''

// Search only the records visible to the current desk, without modifying the workforce used in matching.
export function buildSearch({jobs,people,placements,contacts,today,register={},locate}){
  const js=new Map(jobs.map(j=>[j.id,j])),ps=new Map(people.map(p=>[p.id,p]))
  const byJob=new Map(),byPerson=new Map(),byPlacement=new Map()
  function link(j,p,a){
    const region=locate(j)
    const contacts=[j?.owner,j?.contact,a?.owner,j?.manager]
    const langs=registeredLanguages(j?.skills,p?.skills.map(s=>s.name),p?.history.map(h=>h.tech))
    return {a,j,p,...region,contacts,langs,keywords:joined([jobText(j),personText(p),...contacts,region.pref,region.city,...langs.flatMap(x=>[x.name,...x.aliases])])}
  }
  for(const a of placements){
    const j=js.get(a.job),p=ps.get(a.person)
    if(!j)continue
    const record=link(j,p,a)
    if(!byJob.has(j.id))byJob.set(j.id,[])
    byJob.get(j.id).push(record)
    if(p){
      if(!byPerson.has(p.id))byPerson.set(p.id,[])
      byPerson.get(p.id).push(record)
    }
    byPlacement.set(a.id,record)
  }
  const tables={
    jobs:jobs.map(j=>({item:j,state:j.end<today?'満了':j.stage,links:byJob.get(j.id)||[link(j)]})),
    people:people.map(p=>({item:p,state:personState(p,placements,today),links:byPerson.get(p.id)||[link(null,p)]})),
    follow:[...byPlacement.values()].map(x=>({item:x.a,state:placementState(x.a,today),links:[x]})).sort((a,b)=>a.item.end.localeCompare(b.item.end)),
    directory:contacts.map(c=>({item:c,state:rolesMap[c.role],links:[{contacts:[c.name],keywords:joined([c.name,c.company,c.dept,c.pref,c.branch,c.district,rolesMap[c.role]])}]}))
  }
  tables.renew=tables.follow
  const has=(v,k)=>!k||norm(v).includes(norm(k))
  function search(tab,conditions){
    const f={...emptySearch(),...conditions}
    const pool=tables[tab],tokens=words(f.q),byAge=f.min!==''||f.max!==''
    const lang=tab==='directory'?[]:exactLanguages(f.q)
    const err=invalidAge(f)
    const results=[]
    // Each condition must hold on the same person and the same assignment.
    if(!err)for(const record of pool){
      if(f.state&&f.state!==record.state)continue
      const links=record.links.filter(x=>{
        if(!has(x.pref,f.pref)||!has(x.rest,f.city))return false
        if(f.name&&!(tab==='people'?[x.p.name]:[x.p?.name,...x.contacts]).some(n=>has(n,f.name)))return false
        const info=x.p&&register[x.p.id]
        if(f.gender&&(!x.p||(info?.gender||unrecorded)!==f.gender))return false
        if(byAge&&(info?.age==null||(f.min!==''&&info.age<+f.min)||(f.max!==''&&info.age>+f.max)))return false
        if(lang.length&&x.langs.some(x=>lang.includes(x)))return true
        if(lang.length&&/[+#]/.test(f.q))return false
        return tokens.every(t=>x.keywords.includes(t))
      })
      if(links.length)results.push({...record,links})
    }
    return {results,total:pool.length,err}
  }
  function options(tab,pref=''){
    const rows=tables[tab].flatMap(v=>v.links)
    return {prefs:unique(rows.map(x=>x.pref)),cities:unique(rows.filter(x=>has(x.pref,pref)).map(x=>x.city))}
  }
  return {search,options}
}
