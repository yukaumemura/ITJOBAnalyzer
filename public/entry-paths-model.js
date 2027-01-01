import {skillById} from './model.js'
import {attributes,credential,entryCohort,conditions} from './job-facts.js'
import {joinEntry} from './entry-model.js'
import {metrics} from './atlas-model.js'
import {jobCity} from './wards.js'

export const entryRoutes={'entry-work':'work','entry-free':'free','entry-compare':'both','entry-ages':'ages'}
export const isEntryPath=k=>Object.hasOwn(entryRoutes,k)
export const initial={years:'0',track:'',contract:'',path:'',home:false,open:false,noCert:false}

// Enrich shared sample postings lazily. The month, locations and standard filters
// are supplied by the dashboard, never by a second copy of the job inventory.
export function createPathModel(data){
  const cache=new WeakMap()
  function prepare(j){
    if(cache.has(j))return cache.get(j)
    const a=joinEntry(attributes(data,j)),m=metrics(a)
    const row={
      raw:j,id:j.id,pref:data.name('pref',j.pref),city:data.name('city',j.city),
      place:jobCity(data.name,a),role:a.role,firm:data.name('company',a.company),
      title:a.title,contract:a.contract,work:a.work,
      skills:a.skills.map(id=>skillById[id]?.name||id).join('、'),
      licenses:a.must.map(k=>credential[k]).join('、'),plus:a.nice.map(k=>credential[k]).join('、'),
      min:a.minYears,transfer:a.transfer,shift:a.shift,training:a.training,sector:a.industry,
      rule:a.industryRule,mid:a.career==='mid',grad:!!a.graduate,free:m.free,path:m.path,
      chain:m.chain,months:m.months,project:m.type,field:m.field,salary:a.salary,
      starter:a.starter,basics:a.basics,trained:a.training!=='未確認'&&a.training!=='なし',
      seats:a.seats,company:a.company
    }
    cache.set(j,row)
    return row
  }
  const common=(j,d)=>(!d.home||j.work!=='出社')&&(!d.open||j.rule==='open')&&(!d.noCert||!j.licenses)
  // Avoid building project details for 12 months of historical records.
  function acceptRound(j,d){
    return (!d.contract||j.contract===d.contract)&&(!d.home||j.work!=='出社')&&
      (!d.open||entryCohort(j,0).industryRule==='open')&&(!d.noCert||!attributes(data,j).must.length)
  }
  function calculate(rows,d=initial){
    const all=rows.map(prepare).filter(j=>common(j,d))
    const work=all.filter(j=>j.min===0&&(d.track?j[d.track]:j.grad||j.mid)&&(!d.contract||d.contract===j.contract))
    const groupFree=all.filter(j=>j.free&&(!d.path||j.path===d.path))
    const free=groupFree.filter(j=>j.min<=(+d.years||0))
    return {all,work,free,groupFree}
  }
  function matching(rows,d,route){
    // Historical cohorts compare both recruiting tracks regardless of the single
    // track chosen on the employment screen. Age never gates a live posting.
    if(route==='ages')return rows.filter(j=>{
      if(conditions(j).minYears!==0)return false
      const {graduate,career}=entryCohort(j,0)
      return (graduate||career==='mid')&&acceptRound(j,d)
    })
    const {work,free}=calculate(rows,d)
    if(route==='work')return work.map(j=>j.raw)
    if(route==='free')return free.map(j=>j.raw)
    // A dual-purpose listing appears in both columns and once in the total.
    const ids=new Set([...work,...free].map(j=>j.id))
    return rows.filter(j=>ids.has(j.id))
  }
  return {calculate,matching,acceptRound}
}
