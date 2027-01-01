// Synthetic usage labels extend the sample jobs, without changing their skills or demand.
import {skillById,dateAt,endOf,rates} from './model.js'

import {frameworks} from './environment-catalog.js'
const frameworkLanguages=new Map(frameworks.map(f=>[f.name,f.languageIds]))
import {categories,labelsFor,matchTool} from './skill-catalog.js'
export {categories,labelsFor,matchTool}
export function toolRanks(rows){
  const counts=Object.fromEntries(categories.map(([key])=>[key,new Map()]))
  for(const j of rows){
    const labels=labelsFor(j)
    for(const [key] of categories){
      for(const name of labels[key]){
        let item=counts[key].get(name)
        if(!item){item={name,count:0,languages:new Set()};counts[key].set(name,item)}
        item.count++
        if(key==='framework'){
          const relevant=frameworkLanguages.get(name)||[]
          for(const id of j.skills)if(relevant.includes(id))item.languages.add(skillById[id].name)
        }
      }
    }
  }
  return categories.map(([key,title,icon])=>({key,title,icon,
    items:[...counts[key].values()].map(x=>({...x,languages:[...x.languages].sort(),share:rates(x.count,rows.length)}))
      .sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja'))
  }))
}
export function period(month){
  return Array.from({length:6},(_,i)=>dateAt(endOf(month,i-5)).slice(0,7))
}
import {projectRecord} from './job-history.js'
export {observation,projectRecord} from './job-history.js'
export function aggregate(projects){
  let flagged=0,observed=0,sum=0,known=0
  for(const p of projects){
    observed+=p.observed
    flagged+=p.flagged
    if(Number.isFinite(p.hours)){sum+=p.hours;known++}
  }
  return {count:projects.length,known,hours:known?sum/known:null,observed,flagged,rate:rates(flagged,observed)}
}
export function portfolio(rows,month){
  const dates=period(month)
  const projects=rows.map(j=>projectRecord(j,dates)),groups=new Map()
  for(const p of projects){
    if(!groups.has(p.company))groups.set(p.company,[])
    groups.get(p.company).push(p)
  }
  const firms=[...groups].map(([id,list])=>({id,...aggregate(list)}))
  return {dates,projects,firms,groups}
}

// Each project contributes only to months with an observation, with at most one flagged record per month.
export function workloadSummary(rows,month){
  const dates=period(month)
  const buckets=dates.map(date=>({date,observed:0,flagged:0}))
  const projects=rows.map(j=>{
    const p=projectRecord(j,dates)
    p.months.forEach((value,i)=>{
      if(value===null)return
      buckets[i].observed++
      if(value)buckets[i].flagged++
    })
    return p
  })
  return {total:aggregate(projects),history:buckets.map(x=>({...x,rate:rates(x.flagged,x.observed)}))}
}
