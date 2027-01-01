import {techKey} from './programming-languages.js'
import {norm,split,compare} from './work-model.js'
import {credential} from './status-model.js'
const aliases=new Map([['csharp','c#'],['js','javascript'],['ts','typescript'],['基本情報技術者試験','基本情報技術者'],['基本情報','基本情報技術者'],['応用情報技術者試験','応用情報技術者'],['普通自動車免許','普通自動車第一種免許'],['普通免許','普通自動車第一種免許'],['react.js','react'],['vue','vue.js'],['nodejs','node.js']])
export const key=s=>aliases.get(norm(s))||techKey(s)
const distinct=a=>[...new Map(a.filter(Boolean).map(x=>[key(x),x])).values()]
export const license=s=>/免許|電気工事士|無線技士/.test(key(s))
export function agencies(w,own=false){
  const map=new Map()
  for(const type of ['people','jobs'])for(const v of w[type]){
    if(own&&v.demo)continue
    const name=v.agency||w.home,k=norm(name)
    if(!map.has(k))map.set(k,{name,people:[],jobs:[]})
    map.get(k)[type].push(v)
  }
  return [...map.values()]
}
function months(intervals){
  let days=0,last=-Infinity
  for(const [a,b] of intervals.sort((x,y)=>x[0]-y[0])){
    const from=Math.max(last,a)
    if(b>from)days+=b-from
    last=Math.max(last,b)
  }
  return Math.round(days/30.4375)
}
export function career(p,today){
  const tech=new Map(),roles=new Map(),all=[]
  const get=name=>{
    const id=key(name)
    if(!tech.has(id))tech.set(id,{name,months:0,level:0,history:[],last:''})
    return tech.get(id)
  }
  for(const s of p.skills){
    const v=get(s.name)
    if(s.level>=2)v.months=Math.max(v.months,s.months||0)
    v.level=Math.max(v.level,s.level)
    v.last=Math.max(+s.last||0,+v.last)||''
  }
  for(const h of p.history){
    if(h.start>today)continue
    const end=h.end>today?today:h.end
    const range=[Date.parse(h.start)/86400000,Date.parse(end)/86400000+1]
    all.push(range)
    if(h.role){if(!roles.has(key(h.role)))roles.set(key(h.role),[])
      roles.get(key(h.role)).push(range)}
    for(const name of split(h.tech)){
      const v=get(name)
      v.history.push(range)
      v.last=Math.max(+v.last,+end.slice(0,4))
    }
  }
  for(const v of tech.values()){
    v.months=Math.max(v.months,months(v.history))
    v.used=v.level>=2||!!v.history.length
  }
  return {p,tech,roles,history:months(all),certs:new Set(split(p.certs).map(key))}
}
const inPeriod=(a,j)=>a.end>=j.start&&a.start<=j.end
export function orderNeeds(jobs,w,all=false){
  return jobs.filter(j=>j.end>=w.today&&(all||j.stage==='受注')).map(j=>{
    const count=j.stage==='受注'?j.proposal?.count??j.count:j.count
    const start=[j.start,j.proposal?.start||'',w.today].sort().at(-1)
    const filled=w.placements.filter(a=>a.job===j.id&&inPeriod(a,{...j,start})).length
    return {...j,role:j.dept||j.title,start,count,filled,seats:Math.max(0,count-filled),tech:distinct(split(j.skills)),must:distinct(split(j.certs))}
  }).filter(j=>j.seats)
}
export function marketNeeds(rows,w,data,strict=false){
  return rows.filter(j=>j.contract==='派遣社員').map(j=>({...j,market:true,client:data.name('company',j.company),
    city:data.name('pref',j.pref)+data.name('city',j.city),tech:distinct((strict?j.skills:[j.primarySkill]).map(x=>data.name('skill',x))),must:j.must.map(x=>credential[x]),years:j.minYears,
    start:w.today,end:w.today,ot:j.overtime,remote:({'一部リモート':'一部在宅','フルリモート':'完全在宅'})[j.work]||j.work}))
}
export function evaluate(c,j,w){
  const {p}=c
  const missing=[],unknown=[],blocked=[]
  const skill=j.tech.map(n=>c.tech.get(key(n)))
  j.tech.forEach((t,i)=>{if(!skill[i]?.used)missing.push(t)})
  for(const t of j.must)if(!c.certs.has(key(t)))missing.push(t)
  const related=key(p.role)===key(j.role)?p.years:null
  const experience=Math.max(0,...skill.map(s=>s?.months||0),months(c.roles.get(key(j.role))||[]),(related||0)*12)
  if(j.years&&j.years*12>experience){
    if(!experience&&related==null)unknown.push('経験期間')
    else missing.push('関連経験'+j.years+'年')
  }
  if(!j.tech.length&&!j.must.length&&related==null&&!c.roles.has(key(j.role)))unknown.push('職種の適合')
  const check=compare(p,{...j,years:0,skills:'',certs:''},p.travelTimes?.[j.id])
  blocked.push(...check.hard)
  unknown.push(...check.unknown)
  if(w.placements.some(a=>a.person===p.id&&inPeriod(a,j)))blocked.push('配属中・予約済み')
  if(w.declined?.some(x=>x.job===j.id&&x.person===p.id))blocked.push('辞退済み')
  if(p.status&&p.status!=='待機中'&&!p.available)unknown.push('就業可能日')
  return {id:p.id,name:p.name,rank:missing.length?3:blocked.length?2:unknown.length?1:0,missing,unknown,blocked,experience}
}
// Maximum cardinality at each evidence threshold. A person can occupy one slot across the entire slice.
export function allocate(items){
  const owner=new Map()
  for(const x of items){x.counts=[];x.scenarios=[];x.held=new Set()}
  for(let phase=0;phase<3;phase++){
    const options=new Map(items.map(x=>[x,x.eligible.filter(v=>v.rank<=phase)]))
    const order=[...items].sort((a,b)=>options.get(a).length-options.get(b).length||a.j.start.localeCompare(b.j.start)||a.j.id.localeCompare(b.j.id))
    function augment(x,seen){
      if(seen.has(x))return false
      seen.add(x)
      for(const {id} of options.get(x)){
        const prev=owner.get(id)
        if(!prev||augment(prev,seen)){
          prev?.held.delete(id)
          x.held.add(id);owner.set(id,x)
          return true
        }
      }
      return false
    }
    for(const x of order)while(x.held.size<x.j.seats&&augment(x,new Set())){}
    for(const x of items){x.scenarios.push([...x.held]);x.counts.push(x.held.size)}
  }
  for(const x of items){
    const [ready,possible,capacity]=x.counts
    Object.assign(x,{seats:x.j.seats,ready,pending:possible-ready,blocked:capacity-possible,missing:x.j.seats-capacity,gap:x.j.seats-possible})
    delete x.held
  }
}
function total(list){
  return Object.fromEntries(['seats','ready','pending','blocked','missing','gap'].map(k=>[k,list.reduce((s,x)=>s+x[k],0)]))
}
const sort=(a,b)=>b.gap-a.gap||b.missing-a.missing||b.seats-a.seats
export function analyze(people,needs,w){
  const roster=people.map(p=>career(p,w.today))
  const items=needs.map(j=>({j,eligible:roster.map(c=>evaluate(c,j,w))}))
  allocate(items)
  const groups=new Map()
  for(const x of items){
    const label=[x.j.role,x.j.tech.join('・')].filter(Boolean).join(' ／ ')
    if(!groups.has(label))groups.set(label,[])
    groups.get(label).push(x)
  }
  const profiles=[...groups].map(([label,list])=>({label,list:list.sort(sort),...total(list)})).sort(sort)
  return {...total(items),roster,items,profiles}
}
export function shortages(report,type){
  const tech=type==='技術'
  const req=new Map()
  for(const x of report.items)for(const name of (tech?x.j.tech:x.j.must.filter(t=>license(t)===(type==='免許')))){
    const k=key(name)
    if(!req.has(k))req.set(k,{name,list:[]})
    req.get(k).list.push(x)
  }
  return [...req].map(([k,v])=>({...v,...total(v.list),have:report.roster.filter(c=>tech?c.tech.get(k)?.used:c.certs.has(k)).length})).sort(sort)
}
