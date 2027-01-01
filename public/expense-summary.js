import {daysToKeep,isCommute} from './expense-model.js'

// Match the company written on the application, not the applicant's current
// profile. Preserve the position of the legal form (前株 and 後株 differ).
const key=name=>String(name??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'')
  .replaceAll('(株)','株式会社').replaceAll('(有)','有限会社')
const counted=new Set(['submitted','under_review','returned','rejected','approved','paid'])

// Only totals by destination may leave the owner's workspace.
export function expenseSummary(state,provider,now=Date.now()){
 const own=key(provider)
 const cutoff=now-daysToKeep*86400000
 const clients=new Map(state.interviews.map(x=>[x.applicationId,x.client]))
 const groups=new Map(),seen=new Set()
 for(const claim of state.expense_applications){
   const id=claim.applicationId
   if(!id||seen.has(id)||!claim.appliedAt||!counted.has(claim.status)||!(claim.updatedAt>=cutoff))continue
   if(!own||key(claim.staffingCompanyName)!==own)continue
   const monthly=isCommute(claim)
   const name=(monthly?claim.client:clients.get(id)??claim.client)?.trim()||'派遣先未登録'
   const code=key(name)
   if(!groups.has(code))groups.set(code,{name,interview:0,commute:0})
   const row=groups.get(code)
   row[monthly?'commute':'interview']++
   seen.add(id)
 }
 return {provider,clients:[...groups.values()]}
}

export function rankClients(clients,kind='all'){
 const rows=clients.map(c=>({...c,count:kind==='all'?c.interview+c.commute:c[kind]}))
   .filter(r=>r.count>0).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja'))
 const total=rows.reduce((n,r)=>n+r.count,0)
 for(const [i,r] of rows.entries()){
   r.rank=rows[i-1]?.count===r.count?rows[i-1].rank:i+1
   r.share=r.count/total
 }
 return {rows,total}
}
