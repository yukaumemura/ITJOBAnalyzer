import {skillDraft} from './career-skills.js'
import {resolveSkillNames,skillKey} from './career-skill-names.js'
import {skillMaster} from './career-skills-master.js'

// Only exact names and known variants are counted. Unknown custom entries
// never leave an individual's own profile.
const presetNames=new Set(skillMaster.flatMap(g=>g.skills.map(skillKey)))
const byName=(a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true,sensitivity:'base'})

// Input is grouped by person, then by career. Never export the source records.
export function careerProfile(people,scope='本人'){
 const counts=new Map()
 let registered=0
 for(const environments of people){
   const seen=new Set()
   for(const value of environments){
     if(!value)continue
     for(const {name,group} of skillDraft(value).selected.values()){
       // A private free-form name might disclose a customer or an internal project.
       const id=skillKey(name)
       if(scope!=='本人'&&!presetNames.has(id))continue
       if(seen.has(id))continue
       seen.add(id)
       if(!counts.has(id))counts.set(id,{name,category:group.label,people:0})
       counts.get(id).people++
     }
   }
   if(seen.size)registered++
 }
 return {scope,people:people.length,registered,skills:[...counts.values()].sort((a,b)=>b.people-a.people||byName(a,b))}
}

export function caseLabels(job){
 return [job.skills,job.environment,job.nice].filter(Boolean).flatMap(value=>
   Array.isArray(value)?value:String(value).split(/[,，、;\n；|｜]+/)).map(name=>name.trim()).filter(Boolean)
}
export function compareCareers(profile,rows,labels=caseLabels,limit=10){
 const ranks=profile.skills.map(skill=>({...skill,jobs:0}))
 const index=new Map(ranks.map(skill=>[skillKey(skill.name),skill]))
 const top=[],tokens=new Map()
 let matched=0
 if(index.size)for(const job of rows){
   const hits=new Set()
   for(const name of labels(job)){
     if(!tokens.has(name)){
       const term=String(name).normalize('NFKC').trim().replace(/\(自動化\)$/,'')
       tokens.set(name,resolveSkillNames(term).map(n=>index.get(skillKey(n))).filter(Boolean))
     }
     for(const item of tokens.get(name))hits.add(item)
   }
   if(!hits.size)continue
   matched++
   for(const hit of hits)hit.jobs++
   if(limit>0&&(top.length<limit||hits.size>top.at(-1).names.length)){
     const item={job,names:[...hits].sort(byName).map(x=>x.name)}
     const i=top.findIndex(x=>x.names.length<item.names.length)
     if(i<0)top.push(item)
     else top.splice(i,0,item)
     if(top.length>limit)top.pop()
   }
 }
 ranks.sort((a,b)=>b.jobs-a.jobs||b.people-a.people||byName(a,b))
 return {total:rows.length,matched,ranks,top}
}
