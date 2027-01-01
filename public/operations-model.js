import {day,diff,norm,split} from './work-model.js'

export function responses(items,client,weekdays=false){
 const bins=[0,0,0,0]
 let pending=0,missing=0,total=0
 for(const item of items){
  if(['取り下げ','下書き','削除済み'].includes(item.status))continue
  for(const dest of client?item.targets:[item]){
   total++
   const first=dest.firstReplyAt||dest.reply?.at
   if(!first){pending++;continue}
   const start=dest.issuedAt?.slice(0,10),end=first.slice(0,10)
   if(!start||end<start||!Number.isFinite(diff(end,start))){missing++;continue}
   let d=diff(end,start)
   if(weekdays){
    d=0
    for(let i=1;i<=diff(end,start)&&d<4;i++){
      const wd=new Date(day(start,i)).getUTCDay()
      if(wd!==0&&wd!==6)d++
    }
   }
   bins[Math.min(3,d<=1?d:d<=3?2:3)]++
  }
 }
 return {bins,pending,missing,total}
}

// These summaries run on already scoped jobs. No candidate or meeting text is returned.
export function requestStages(jobs,placements,today,client=false){
 const groups=new Map()
 for(const j of jobs){
  const month=j.receivedOn?.slice(0,7)||'依頼月未記録'
  const k=month+(j.demo?'-demo':'')
  if(!groups.has(k))groups.set(k,{month,demo:!!j.demo,counts:[0,0,0,0],...(!client?{candidate:[0,0,0,0]}:{}),started:0})
  const s=groups.get(k),ps=placements.filter(p=>p.job===j.id)
  const planned=Boolean(j.proposal)
  const talked=ps.some(p=>p.meetings.some(m=>m.status==='実施済'&&m.date<=today&&(!client||['派遣先面談','三者面談'].includes(m.kind))))
  const started=ps.some(p=>p.start<=today)
  s.counts[0]++
  if(started)s.started++
  if(planned)s.counts[1]++
  if(planned&&talked)s.counts[2]++
  if(planned&&talked&&started)s.counts[3]++
  if(!client){
    s.candidate[0]++
    if(j.candidateOn&&j.candidateOn<=today){
      s.candidate[1]++
      if(talked)s.candidate[2]++
      if(talked&&started)s.candidate[3]++
    }
  }
 }
 return [...groups.values()].sort((a,b)=>b.month.localeCompare(a.month))
}
export function staffingRows(jobs,placements,today){
 const buckets=new Map(),used=new Set()
 const active=jobs.filter(j=>j.end>=today)
 const occupied=new Map()
 for(const a of placements.filter(a=>a.start<=today&&a.end>=today).sort((a,b)=>a.start.localeCompare(b.start))){
   if(used.has(a.person)||!active.some(j=>j.id===a.job))continue
   used.add(a.person)
   occupied.set(a.job,(occupied.get(a.job)||0)+1)
 }
 for(const j of active){
   const role=j.role||j.dept||'職種未登録'
   const k=role+':'+!!j.demo
   if(!buckets.has(k))buckets.set(k,{role,demo:!!j.demo,need:0,filled:0,gap:0})
   const r=buckets.get(k),filled=occupied.get(j.id)||0
   r.need+=j.count
   r.filled+=Math.min(j.count,filled)
   r.gap+=Math.max(0,j.count-filled)
 }
 return [...buckets.values()]
}
const monthDiff=(d,m)=>(+d.slice(0,4)-Number(m.slice(0,4)))*12+Number(d.slice(5,7))-Number(m.slice(5,7))
export function cohorts(w){
 const months=new Map()
 for(const c of w.trainingLog||[]){
   if(c.status!=='修了'||!c.end||c.end>w.today)continue
   const m=c.end.slice(0,7)
   if(!months.has(m))months.set(m,new Map())
   const people=months.get(m),target=split(c.skills).map(norm)
   if(!people.has(c.person))people.set(c.person,{earliest:Infinity,known:false})
   const p=people.get(c.person)
   if(target.length)p.known=true
   for(const a of w.placements){
     if(a.person!==c.person||a.start<c.end||a.start>w.today)continue
     const j=w.jobs.find(j=>j.id===a.job)
     if(j&&split(j.skills).map(norm).some(s=>target.includes(s)))p.earliest=Math.min(p.earliest,monthDiff(a.start,m))
   }
 }
 return [...months].sort(([a],[b])=>b.localeCompare(a)).map(([m,people])=>{
    const list=[...people.values()]
    return {m,count:list.length,unknown:list.filter(p=>!p.known).length,
      cells:Array.from({length:7},(_,i)=>monthDiff(w.today,m)<i?null:list.filter(p=>p.earliest<=i).length)}
 })
}
export function waitStats(records){
 const values=records.filter(v=>v!=null&&v>=1).sort((a,b)=>a-b)
 const bins=[0,0,0,0,0]
 for(const v of values)bins[v<=7?0:v<=14?1:v<=21?2:v<=28?3:4]++
 const half=values.length/2
 const median=values.length?(values[Math.ceil(half)-1]+values[Math.floor(half)])/2:null
 return {bins,median,p90:values[Math.ceil(values.length*.9)-1]??null,missing:records.length-values.length}
}
export function categoriesOf(rows){
 const tally=new Map()
 for(const item of rows){const title=item.category||'未分類';tally.set(title,(tally.get(title)||0)+1)}
 let sum=0
 return [...tally.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ja')).map(([name,count])=>({name,count,pc:100*(sum+=count)/rows.length}))
}
export function profileStats(company,user){
 const keys=company?['displayName','organization','department']:['displayName']
 return {num:keys.filter(k=>user?.[k]?.trim()).length,total:keys.length}
}
