import {guide} from './indicator-guide.js'
import {skillEntry,skillPredicate} from './skill-catalog.js'
import {rowById,licenseOptions} from './license-catalog.js'
import {endOf,snapshot,filterBase,fmt} from './model.js'
import {growth,median,metrics,nationwide} from './atlas-model.js'
import {labor,privateSurvey} from './indicator-sources.js'

export const groups=[
  ['技術・スキル',[2,3,5,19,20]],
  ['求人・求職',[1,4,6,7,8,9,10]],
  ['掲載の増減',[11,12,13,14,15]],
  ['企業・業種',[16,17,18]],
  ['応募・待遇',[21,22,23,24,25]]
]
const ratio=(a,b)=>Number.isFinite(a)&&b>0?a/b:null
const percent=(a,b)=>ratio(a,b)==null?null:100*a/b
const count=(list,predicate)=>list.reduce((n,j)=>n+Number(predicate(j)),0)
const unique=rows=>Array.from(new Map(rows.map(j=>[j.id,j])).values())
export const number=v=>v==null?'未収録':v.toLocaleString('ja-JP',{maximumFractionDigits:2})
export const portion=(x,y)=>number(x)+'件 / '+number(y)+'件'
export function formatValue(m){
  if(!Number.isFinite(m.value))return m.reason||'算出不可'
  if(m.value>0&&m.value<.005)return '0.01'+m.unit+'未満'
  if(m.value<0&&m.value>-.005)return '−0.01'+m.unit+'超、0未満'
  return (m.value>0&&[3,4,13].includes(m.no)?'+':'')+number(m.value)+m.unit
}

// Reuse each screen's own refinement (track, firms, drill-down or site).
export function reportScope({data,f,month,rows,listing,refine=x=>x,restricted=false,missing=false}){
  const base=listing?null:filterBase(data,f)
  const read=(d,items,filters)=>unique(listing?listing(endOf(month,d),filters):refine(snapshot(items,endOf(month,d),filters)))
  const local=unique(rows)
  const country=nationwide(f)
  const geo=f.pref||f.city||f.more?.locations?.length
  return {rows:local,month,missing,
    prev:restricted?null:read(-1,base,f),
    year:restricted?null:read(-12,base,f),
    national:restricted?null:geo?read(0,listing?null:filterBase(data,country),country):local}
}
export function initialPicks(f){
  const ids=[f.skill,...(f.more?.skillIds||[])].filter(x=>skillEntry.has(x))
  const first=ids[0]||'python'
  const places=new Set([f.pref,f.city,...(f.more?.locations||[])].filter(Boolean).map(id=>id.slice(0,2)))
  return {first,second:ids.find(x=>x!==first)||(first==='script:SQL'?'java':'script:SQL'),
    license:(f.more?.advanced?.cert||[]).flatMap(licenseOptions).find(x=>rowById.has(x))||'fe',
    labor:places.size===1&&places.has('13')?'13':'23',sector:'',company:''}
}
export function publicValues(source){
  const {jobs,seekers,newJobs,applicants,lastYear}=source
  const pair=(x,y)=>ratio(x,y)==null?'計算に必要な人数・件数が未収録です。':number(x)+'人分 ÷ '+number(y)
  return {
    1:[ratio(jobs,seekers),pair(jobs,seekers)+'人'],
    4:[growth(seekers,lastYear.seekers),lastYear.period+'　'+number(lastYear.seekers)+'人 → '+number(seekers)+'人'],
    6:[jobs,'当月に有効な募集人数の合計'],
    7:[seekers,'当月に登録が有効な求職者の合計'],
    8:[newJobs,'当月に新規受理した募集人数'],
    9:[applicants,'当月に新規受理した求職の申込件数'],
    10:[ratio(newJobs,applicants),newJobs==null?'新規分の集計なし':pair(newJobs,applicants)+'件']
  }
}
export function surveyRows(series=privateSurvey){
  const [a,b]=series
  return Object.keys(b.skills).map(name=>{
    const prev=percent(a.skills[name],a.total),rate=percent(b.skills[name],b.total)
    return {name,old:a.skills[name],now:b.skills[name],prev,rate,change:rate-prev}
  })
}
// Recompute the heavier company and license facts only when changing cohorts.
export function prepare(scope,enrich){
  const rows=unique(scope.rows).map(enrich)
  const firms=new Map(),sectors=new Map(),salary=[],rookies=[],ai=[]
  for(const j of rows){
    if(j.company)firms.set(j.company,(firms.get(j.company)||0)+1)
    const fact=metrics(j)
    if(fact.issuer&&fact.issuer!=='業界不明')sectors.set(fact.issuer,(sectors.get(fact.issuer)||0)+1)
    if(Number.isFinite(j.salary))salary.push(j.salary)
    if(fact.ai)ai.push(j)
    if(j.minYears===0)rookies.push(j)
  }
  const ids=new Set(rows.map(j=>j.id)),past=scope.prev&&new Set(scope.prev.map(j=>j.id))
  const kept=past?count(rows,j=>past.has(j.id)):null
  const added=past?ids.size-kept:null,lost=past?past.size-kept:null
  const descending=m=>[...m].sort(([a,x],[b,y])=>y-x||a.localeCompare(b,'ja'))
  const sum=items=>[...items].reduce((n,[,v])=>n+v,0)
  const top=descending(firms).slice(0,5)
  const paidAI=ai.filter(j=>Number.isFinite(j.salary))
  return {...scope,rows,added,lost,kept,top,topCount:sum(top),firms:firms.size,knownFirms:sum(firms),
    sectors:descending(sectors),knownSector:sum(sectors),ai:ai.length,paidAI:paidAI.length,
    high:count(paidAI,j=>j.salary>=1000),salaryCount:salary.length,median:median(salary),
    novice:rookies.length,trained:count(rookies,j=>!!j.training&&!['なし','未確認'].includes(j.training)),
    remote:count(rows,j=>j.work==='フルリモート')}
}
export function evaluate(c,p,regions=labor){
  const source=regions.find(x=>x.code===p.labor)||regions[0]
  const facts=publicValues(source),n=c.rows.length
  const has=skillPredicate([p.first]),also=skillPredicate([p.second])
  const a=skillEntry.get(p.first).name,b=skillEntry.get(p.second).name
  const first=c.rows.filter(has),k=first.length,both=count(first,also)
  const past=c.year?count(c.year,has):null
  const share=percent(k,n),nat=c.national?percent(count(c.national,has),c.national.length):null
  const sector=c.sectors.find(([key])=>key===p.sector)||c.sectors[0]||['該当業種なし',0]
  const lic=count(c.rows,j=>j.must.includes(p.license))
  const flow=c.added!=null,unavailable='この求人一覧では過去の同じ条件を復元できません。'
  const sample={
    2:[share,a+'　'+portion(k,n)],
    3:[growth(k,past),past==null?unavailable:a+'　前年同月 '+number(past)+'件 → 当月 '+number(k)+'件'],
    5:[percent(c.high,c.paidAI),'AI関連 '+number(c.ai)+'件のうち、年収下限1,000万円以上 '+portion(c.high,c.paidAI)+'（下限判明分）'],
    11:[c.added,flow?'当月末 '+fmt(n)+'件 − 共通 '+fmt(c.kept)+'件':unavailable],
    12:[c.lost,flow?'前月末 '+fmt(c.prev.length)+'件 − 共通 '+fmt(c.kept)+'件':unavailable],
    13:[flow?c.added-c.lost:null,flow?'当月末 '+fmt(n)+'件 − 前月末 '+fmt(c.prev.length)+'件':unavailable],
    14:[c.kept,flow?'前月末 '+fmt(c.prev.length)+'件と当月末 '+fmt(n)+'件の共通ID':unavailable],
    15:[flow?c.added+c.lost:null,flow?'当月のみ '+fmt(c.added)+'件 ＋ 前月のみ '+fmt(c.lost)+'件':unavailable],
    16:[c.firms,'企業判明 '+portion(c.knownFirms,n)+'　不明 '+fmt(n-c.knownFirms)+'件'],
    17:[percent(c.topCount,c.knownFirms),'上位'+c.top.length+'社　'+portion(c.topCount,c.knownFirms)+(c.firms>0&&c.firms<=5?'（5社以下のため比較対象外）':'')],
    18:[percent(sector[1],c.knownSector),sector[0]+'　'+portion(sector[1],c.knownSector)+'　業種不明 '+fmt(n-c.knownSector)+'件'],
    19:[ratio(share,nat),c.national?a+'　対象 '+(share==null?'—':number(share)+'%')+' ÷ 全国 '+(nat==null?'—':number(nat)+'%'):'この求人一覧には全国の比較対象がありません。'],
    20:[percent(both,k),a+' ＋ '+b+'　'+portion(both,k)],
    21:[percent(c.novice,n),'職種経験不問　'+portion(c.novice,n)],
    22:[percent(c.trained,c.novice),'研修明記　'+portion(c.trained,c.novice)+'（未経験可の求人）'],
    23:[percent(lic,n),rowById.get(p.license).caption+'　'+portion(lic,n)],
    24:[percent(c.remote,n),'定期出社なし　'+portion(c.remote,n)],
    25:[c.median,'年収下限の記載　'+portion(c.salaryCount,n)]
  }
  return guide.map(g=>{
    const official=!!facts[g.no], [v,note]=(official?facts:sample)[g.no]
    const missing=!official&&c.missing
    return {...g,official,value:missing?null:v,note:missing?'勤務地がサンプル収録範囲外です。':note,
      reason:missing||official&&v==null&&g.no>=8?'未収録':v==null?'算出不可':''}
  })
}
