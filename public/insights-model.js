import {dateAt,endOf,filterBase,group,rates} from './model.js'
import {conditions,entryCohort,industryFor} from './job-facts.js'
import {trackMatch} from './entry-model.js'

// Independent, reproducible demonstration of completed recruitment rounds.
// No profile or user activity feeds this data. No personal records are stored.
export const ages=['19歳以下','20〜24歳','25〜29歳','30代','40代','50歳以上','年齢未回答']
export const genders=['女性','男性','その他・未回答']
export const steps=['応募','面接','内定','入社']
export const minApplications=30
const width=genders.length*steps.length
const blank=()=>new Uint32Array(ages.length*width)
const empty=()=>[0,0,0,0]
function makeRandom(seed){
  return function(n){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed*n/4294967296)
  }
}
function closedRound(j,track){
  const seed=+j.id.slice(1), firm=+j.company.slice(1)
  const random=makeRandom(Math.imul(seed,458369))
  // Stage volumes are set before drawing any age or gender categories.
  const applied=7+random(26)+j.seats*3,interview=3+random(Math.floor(applied*.47))
  const joined=Math.min(j.seats,interview,random(j.seats+1)+random(2))
  const offers=Math.min(interview,joined+random(3))
  const cells=new Uint16Array(width*ages.length)
  const grad=track==='grad'
  for(let n=0;n<applied;n++){
    const x=random(1000),y=random(1000)
    // Split the youngest synthetic band before aggregation. Use the same draw
    // to preserve previous stage, gender, and combined under-25 totals.
    const age=grad?(x<30?0:x<807?1:x<933?2:x<969?3:x<982?4:x<988?5:6)
      :(x<10?0:x<160?1:x<433?2:x<712?3:x<884?4:x<975?5:6)
    const gender=y<305+(firm*71%207)?0:y<968?1:2
    const i=age*width+gender*4
    cells[i]++
    if(n<interview)cells[i+1]++
    if(n<offers)cells[i+2]++
    if(n<joined)cells[i+3]++
  }
  return cells
}
function merge(a,b){for(let i=0;i<b.length;i++)a[i]+=b[i]}
export function selectCounts(cells,age=-1,gender=-1){
  const out=empty()
  if(!cells)return out
  for(let i=0;i<ages.length;i++)for(let k=0;k<genders.length;k++){
    if((age>=0&&i!==age)||(gender>=0&&k!==gender))continue
    for(let t=0;t<4;t++)out[t]+=cells[i*width+k*4+t]
  }
  return out
}
export function incidence(counts){
  return counts[0]>=minApplications?rates(counts[3],counts[0]):null
}
export function currentStats(rows){
  const salaries=rows.map(j=>j.salary).filter(Number.isFinite).sort((a,b)=>a-b)
  const n=salaries.length
  return {jobs:rows.length,employers:new Set(rows.map(j=>j.company)).size,seats:rows.reduce((s,j)=>s+j.seats,0),
    trained:rows.filter(j=>j.training&&j.training!=='未確認'&&j.training!=='なし').length,
    daytime:rows.filter(j=>j.shift==='日勤').length,noCert:rows.filter(j=>!j.must.length).length,
    median:n?(salaries[Math.floor((n-1)/2)]+salaries[Math.floor(n/2)])/2:null}
}
export function summarizeOpen(rows,by){
  return [...group(rows,by)].map(([id,list])=>({id,first:list[0],...currentStats(list)}))
    .sort((a,b)=>b.jobs-a.jobs||b.trained-a.trained||a.id.localeCompare(b.id,'ja'))
}
export function forTrack(rows,q){
  return rows.filter(j=>(!q.sector||q.sector===j.industry)&&trackMatch(j,q.track,q.mode))
}
export function createOutcomes(data){
  const cache=new Map()
  function demo(j){
    if(cache.has(j.id))return cache.get(j.id)
    // Selection statistics only need the recruiting track, not every job detail.
    const {minYears}=conditions(j)
    let result=null
    if(minYears===0){
      const info={minYears,...entryCohort(j,minYears)}
      const track=info.graduate&&(info.career!=='mid'||Number(j.id.slice(1))%3!==0)?'grad':'mid'
      if(trackMatch(info,track,'role')){
        result={track,both:info.industryRule==='open',sector:industryFor(j),cells:closedRound(j,track)}
      }
    }
    cache.set(j.id,result)
    return result
  }
  function query(month,f,q){
    // Previous twelve months, ending before the current snapshot. Use each closed ID once.
    const start=endOf(month,-13)+1,stop=endOf(month,-1)
    const byCompany=new Map(),bySector=new Map(),total=blank()
    const byMonth=new Map(Array.from({length:12},(_,i)=>[dateAt(endOf(month,i-12)).slice(0,7),blank()]))
    let rounds=0
    for(const j of filterBase(data,f,month)){
      if(j.until<start||j.until>stop)continue
      if(f.age&&(f.age==='60日以上')!==(j.until-j.from>=60))continue
      const round=demo(j)
      if(!round||round.track!==q.track||(q.track==='mid'&&q.mode==='both'&&!round.both)||(q.sector&&q.sector!==round.sector))continue
      if(q.extra&&!q.extra(j))continue
      if(q.record)q.record(j,selectCounts(round.cells))
      rounds++
      merge(byMonth.get(dateAt(j.until).slice(0,7)),round.cells)
      if(!byCompany.has(j.company))byCompany.set(j.company,blank())
      merge(byCompany.get(j.company),round.cells)
      if(!bySector.has(round.sector))bySector.set(round.sector,blank())
      merge(bySector.get(round.sector),round.cells)
    }
    for(const cells of byCompany.values())merge(total,cells)
    return {total,byCompany,bySector,byMonth,start,stop,rounds}
  }
  return {query}
}
export function comparisons(companies,history,age,gender,bySector=false){
  const index=bySector?history.bySector:history.byCompany
  return companies.map(c=>{
    const counts=selectCounts(index.get(c.id),age,gender)
    return {...c,counts,rate:incidence(counts)}
  })
}
export function distribution(total,dimension,age,gender){
  const byAge=dimension==='age'
  const base=selectCounts(total,byAge?-1:age,byAge?gender:-1)
  const list=(byAge?ages:genders).map((name,i)=>{
    const counts=selectCounts(total,byAge?i:age,byAge?gender:i)
    return {name,i,counts,applyShare:rates(counts[0],base[0]),joinShare:rates(counts[3],base[3])}
  })
  return {base,list}
}
