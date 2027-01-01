import {details,mainPhases} from './advanced.js'
import {sampleWalk,credential} from './job-facts.js'
import {mix,byId} from './sample-seed.js'
import {metrics,sampleUnit} from './atlas-model.js'
import {labelsFor} from './skill-catalog.js'
import {resolveSkillNames} from './career-skill-names.js'
import {levels,modes,commutes,fits,health} from './regional-model.js'

function modeOf(j,meta){
 return j.work==='フルリモート'?modes[1]:j.work==='一部リモート'?modes[2]:
   meta.channel==='SES'||meta.channel==='派遣'?modes[3]:'出社（その他）'
}
const car=meta=>meta.transit==='自動車'&&meta.parking==='駐車場あり'
export function regionalScope(data,filter){
 if(!filter.mode&&!filter.commute)return data
 return {...data,postings:data.postings.filter(j=>{
   if(filter.mode===1&&j.work!=='フルリモート'||filter.mode===2&&j.work!=='一部リモート'||filter.mode===3&&j.work!=='出社')return false
   if(filter.commute&&j.work==='フルリモート')return false
   const meta=filter.mode===3||filter.commute===2?details(j):{}
   return fits({mode:modeOf(j,meta),walk:filter.commute===1?sampleWalk(j):null,car:car(meta)}, {mode:modes[filter.mode],commute:commutes[filter.commute]})
 })}
}
const cache=new WeakMap()
export function marketJob(job,data,enrich){
 if(cache.has(job))return cache.get(job)
 const j=enrich(job),meta=metrics(j),seed=byId(j),labels=labelsFor(job)
 const agency=meta.channel==='派遣'||meta.channel==='SES'
 const depth=meta.chain==='元請け'?levels[mix(seed+15)%2]:meta.chain==='二次請け'?levels[2]:
   ['三次請け','四次請け以上'].includes(meta.chain)?levels[3]:meta.chain
 const tech=[...new Set(['language','framework','hosting','engine','containers','ai','ci','iac'].flatMap(k=>labels[k]||[]).flatMap(k=>resolveSkillNames(k)))]
 const mapCert=ids=>ids.filter(k=>k!=='car').map(k=>credential[k]).filter(Boolean)
 const row={id:j.id,area:data.name('pref',j.pref)+' '+data.name('city',j.city),city:j.city,pref:j.pref,company:data.name('company',j.company),
   role:j.role,title:j.title,mode:modeOf(j,meta),walk:j.walk,car:car(meta),agency,annual:j.salary,hour:Math.round(j.salary*10000/1920),
   unit:meta.unit,overtime:j.overtime,depth,modern:new Set(['ci','iac','containers','monitor','source'].flatMap(k=>labels[k]||[])).size,
   continuous:j.until-j.from>=90,views:10+mix(seed*31)%990,seats:j.seats,candidates:mix(seed*73)%Math.max(3,j.seats*2+1),
   tech,starter:j.minYears===0,phase:mainPhases(j)[0],certs:mapCert(j.must.concat(j.nice)),requires:mapCert(j.must)}
 Object.assign(row,health(row))
 cache.set(job,row)
 return row
}


export function marketSeries(series,data,enrich){
 // Only the last two months require detailed skills. Earlier months use the same rate model.
 return series.slice(-6).map((rows,i)=>rows.map(j=>i<4?{unit:sampleUnit(j)}:marketJob(j,data,enrich)))
}
