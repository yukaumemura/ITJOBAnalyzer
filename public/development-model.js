import {day,diff,current,norm,split,compare,available} from './work-model.js'

export const states=['受講予定','受講中','修了','中止']
export const certificates=['未確認','発行なし','発行待ち','取得済み']
export const placementPreferences=['未確認','希望する','希望しない']
export const steps=['候補を探す','本人に相談','条件確認中','提案準備中','研修を調整','配属待ち']
const same=(a,b)=>norm(a)===norm(b)
import {techKey} from './programming-languages.js'
const has=(s,k)=>split(s).some(x=>techKey(x)===techKey(k))
const uniq=list=>[...new Map(list.map(s=>[norm(s),s])).values()]
const byDate=(a,b)=>(b.end||b.start).localeCompare(a.end||a.start)
export const historyFor=(w,p)=>(w.trainingLog||[]).filter(x=>x.person===p.id).sort(byDate)
const explicitConflict=(a,b)=>a&&b&&!same(a,b)
export function covers(c,name){
  if(c.skills)return has(c.skills,name)
  // Free text is only a hint. Require token boundaries for Latin product names (Java vs JavaScript).
  const key=norm(name)
  if(!key||['c','r','go','js','ts'].includes(key))return false
  const text=[c.name,c.content].join(' ').normalize('NFKC').toLowerCase()
  const token=String(name).normalize('NFKC').trim().toLowerCase().split(/\s+/).map(t=>t.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('\\s*')
  return new RegExp('(?:^|[^a-z0-9+#])'+token+'(?=$|[^a-z0-9+#])').test(text)
}

export function courseChoices(w,p,j){
  const src=w.provider
  const own=src&&!explicitConflict(src.name,p.agency)&&(!src.sample||p.demo)
  const list=[]
  if(own)for(const c of src.programs||[])list.push({...c,org:src.name,origin:'派遣元',sample:src.sample})
  if(j)for(const c of j.programs||[])list.push({...c,org:j.client,origin:'求人添付',sample:j.programSample,job:j.id})
  return list.filter(c=>c.dispatch!=='対象外')
}
export function assess(w,p,j,log=historyFor(w,p)){
  const base=compare(p,{...j,skills:uniq(split(j.skills)).join('、')},p.travelTimes?.[j.id])
  const courses=courseChoices(w,p,j)
  const skills=uniq(split(j.skills)).map(name=>{
    const skill=p.skills.filter(s=>techKey(s.name)===techKey(name)).sort((a,b)=>b.level-a.level)[0]
    const trained=log.find(l=>l.status==='修了'&&has(l.skills,name))
    const pending=log.find(l=>['受講予定','受講中'].includes(l.status)&&has(l.skills,name))
    const practice=skill?.level>=2
    const options=practice||trained||pending?[]:courses.filter(c=>covers(c,name))
    const state=practice?(skill.months?'経験あり':'経験月数を確認'):trained?'修了・実務確認':pending?pending.status:options.length?'研修候補あり':skill?'学習中':'経験未登録'
    return {name,skill,practice,trained,pending,options,state}
  })
  const missing=skills.filter(s=>!s.practice)
  const suggestions=courses.map(c=>({...c,targets:missing.filter(m=>m.options.includes(c)).map(m=>m.name)}))
    .filter(c=>c.targets.length).sort((a,b)=>Number(b.dispatch==='対象')-Number(a.dispatch==='対象')||b.targets.length-a.targets.length)
  const completed=missing.filter(m=>m.trained)
  const underway=missing.filter(m=>m.pending)
  let label=base.label
  if(!base.hard.length&&!base.unknown.length&&base.study.length){
    label=suggestions.length?'研修候補あり':underway.length?'研修予定・受講中':completed.length?'修了・実務確認':'経験・技術不足'
  }
  return {...base,label,skills,missing,suggestions,completed,underway}
}

// A next placement is a discussion candidate, never an allocation. Use the same open-seat
// definition and mandatory conditions as the existing work API.
export function opportunities(w,p,jobs=w.jobs){
  const log=historyFor(w,p)
  const seen=new Set(w.offers.filter(x=>x.person===p.id&&x.status==='辞退').map(x=>x.job))
  const rows=[]
  for(const j of jobs){
    if(j.end<w.today||seen.has(j.id)||explicitConflict(p.agency,j.agency))continue
    const start=[w.today,j.start,j.proposal?.start||''].sort().at(-1)
    if(start>j.end||w.placements.some(a=>a.person===p.id&&a.start<=j.end&&a.end>=start))continue
    const ordered=j.stage==='受注'
    const seats=available({...j,count:ordered?j.proposal?.count??j.count:j.count},w.placements,w.today)
    if(!seats)continue
    const v=assess(w,p,{...j,start},log)
    if(v.hard.length)continue
    rows.push({j,v,ordered,seats,start})
  }
  return rows.sort((a,b)=>Number(b.ordered)-Number(a.ordered)||a.v.rank-b.v.rank||a.start.localeCompare(b.start))
}
export function afterTraining(candidates,course){
  const rows=[]
  for(const row of candidates){
    if(course.job&&row.j.id!==course.job)continue
    const targets=row.v.missing.filter(m=>covers(course,m.name))
    if(!targets.length||course.end&&course.end>=row.j.end)continue
    const remain=row.v.study.filter(n=>!targets.some(m=>techKey(n)===techKey(m.name)))
    rows.push({...row,targets:targets.map(m=>m.name),remain:[...remain,...row.v.unknown.map(x=>x+'未確認'),...row.v.cert]})
  }
  return rows
}

export function standbyInfo(w,p){
  const records=w.placements.filter(a=>a.person===p.id)
  if(records.some(a=>current(a,w.today)))return null
  const prior=records.filter(a=>a.end<w.today).sort(byDate)[0]
  const next=records.filter(a=>a.start>w.today).sort((a,b)=>a.start.localeCompare(b.start))[0]
  const earliest=prior?day(prior.end,1):''
  const saved=w.standby?.[p.id]
  // A later assignment starts a fresh waiting period. Never carry fees or notes forward.
  const valid=saved&&(!earliest||saved.since>=earliest)
  const entry=valid?saved:{}
  const since=entry.since||earliest
  const active=historyFor(w,p).filter(l=>l.status==='受講中')
  const waiting=!!(valid||active.length||p.status==='待機中'||p.status==='研修中'||prior)
  const days=since&&waiting?diff(w.today,since)+1:null
  const cost=days!=null&&entry.daily!=null?days*entry.daily+(entry.extra||0):null
  const previousEnd=prior?.end||entry.previousEnd||''
  // A later placement invalidates any preference saved during a previous waiting period.
  const freeFarm=!!previousEnd&&previousEnd<w.today&&!next&&entry.redeploy==='希望する'&&!['稼働中','開始前'].includes(p.status)
  return {p,entry,prior,next,earliest,since,days,cost,waiting,active,previousEnd,freeFarm,
    state:next?'配属決定':active.length||p.status==='研修中'?'研修中':waiting?'待機中':'就業相談中'}
}
