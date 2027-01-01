import {endOf} from './model.js'
import {metrics} from './atlas-model.js'
import {mainPhases} from './advanced.js'
import {credential,industryFor} from './job-facts.js'
import {byId,mix} from './sample-seed.js'
import {marketJob} from './regional-source.js'
import {evaluateSite,unique} from './agency-suite.js'
import {jobStyles} from './personal-fit.js'
import {labelsFor} from './skill-catalog.js'
import {resolveSkillNames,skillKey} from './career-skill-names.js'

const names=new Map()
function toolNames(j){
 return unique(Object.values(labelsFor(j)).flat().flatMap(name=>{
   if(!names.has(name))names.set(name,resolveSkillNames(name.replace(/（自動化）$/,'')).map(skillKey))
   return names.get(name)
 }))
}
const code=j=>j.company+'-'+j.city
export function buildDirectory(data,month,enrich){
 const dates=Array.from({length:12},(_,i)=>endOf(month,-i))
 const summaries=new Map(),centers=new Map()
 const day=dates[0]
 for(const raw of data.postings){
   if(raw.from>day||raw.until<=day)continue
   const id=code(raw),j=enrich(raw),m=metrics(j),row=marketJob(raw,data,enrich)
   const prev=centers.get(raw.city)||[0,0]
   prev[0]+=row.hour;prev[1]++
   centers.set(raw.city,prev)
   if(!summaries.has(id)){
     const co=Number(raw.company.slice(1)),seed=mix(co*13+Number(raw.city))
     const group=industryFor(j)
     const sector=group==='IT・通信'?(/Web|SIer/.test(m.issuer)?m.issuer:co%2?'Webサービス':'SIer'):
       ['自動車・部品','機械・設備','電機・半導体'].includes(group)?'自動車・製造':group
     summaries.set(id,{id,company:raw.company,name:row.company,area:row.area,pref:raw.pref,city:raw.city,sector,issuer:m.issuer,
       pc:['Windows','Mac','シンクライアント'][seed%3],casual:seed%5!==1,cafe:seed%7<4,phone:seed%4!==2,
       checks:40+4*(mix(seed+97)%16),monthMask:0,jobs:[]})
   }
   const office=summaries.get(id)
   const must=row.tech.slice(0,row.starter?1:2)
   const nice=row.tech.slice(must.length,must.length+3)
   const certs=ids=>unique(ids.map(id=>credential[id]).filter(Boolean))
   office.jobs.push({id:j.id,site:id,title:j.title,role:j.role,mode:row.mode,pref:data.name('pref',j.pref),minutes:m.minutes,starter:row.starter,
     monthly:Math.round(row.annual*10000/12),shift:j.shift,time:m.time,transfer:j.transfer,contract:j.contract,field:m.field,type:m.type,
     cityName:data.name('city',j.city),styles:jobStyles(m),tools:toolNames(raw),
     hour:row.hour,unit:row.unit,must,nice,phases:mainPhases(j),certs:certs([...j.must,...j.nice]),requiredCerts:certs(j.must),
     overtime:j.overtime,modern:row.modern,renewed:m.renewed,depth:row.depth,delegated:mix(byId(j)*171)%5<3,car:m.transit==="自動車",parking:m.parking})
 }
 for(const j of data.postings){
   if(j.until<=dates[11]||j.from>day)continue
   const office=summaries.get(code(j))
   if(!office||office.monthMask===4095)continue
   for(let i=0;i<12;i++)if(j.from<=dates[i]&&j.until>dates[i])office.monthMask|=1<<i
 }
 const sites=[...summaries.values()]
 for(const s of sites){
   const [sum,n]=centers.get(s.city)
   Object.assign(s,evaluateSite(s.jobs,s.monthMask.toString(2).replaceAll('0','').length,s.checks,Math.round(sum/n)))
   s.car=s.jobs.some(j=>j.car)
   s.parking=s.jobs.some(j=>j.parking==='駐車場あり')?true:s.jobs.every(j=>j.parking==='駐車場なし')?false:null
   s.jobs.sort((a,b)=>b.hour-a.hour||a.id.localeCompare(b.id))
 }
 return sites.sort((a,b)=>(b.city==='23211')-(a.city==='23211')||b.jobs.length-a.jobs.length||a.name.localeCompare(b.name,'ja'))
}

// Reuse the actual vacancy IDs from the status page. The city benchmark
// remains the unfiltered average for that city in the same month.
export function directoryForRows(sites,rows){
 const ids=new Set(rows.map(j=>j.id))
 return sites.flatMap(s=>{
   const jobs=s.jobs.filter(j=>ids.has(j.id))
   if(!jobs.length)return []
   return [{...s,jobs,...evaluateSite(jobs,s.months,s.checks,s.areaRate),car:jobs.some(j=>j.car),
     parking:jobs.some(j=>j.parking==='駐車場あり')?true:jobs.every(j=>j.parking==='駐車場なし')?false:null}]
 })
}
