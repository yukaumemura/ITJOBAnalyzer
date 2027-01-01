// Pure calculations. Rows are vacancy snapshots, never candidate records.
export const modes=['すべて','フルリモート','ハイブリッド','客先常駐']
export const commutes=['すべて','駅チカ徒歩10分以内','車通勤・駐車場あり']
export const levels=['エンド直請け','1次請け','2次請け','3次請け以降']
export const grades=['S','A','B','C','D']
export function fits(row,filter){
 if(filter.mode&&filter.mode!==modes[0]&&filter.mode!==row.mode)return false
 if(filter.commute===commutes[1])return row.walk>0&&row.walk<=10
 if(filter.commute===commutes[2])return row.car===true
 return true
}
export function health(row){
 if(!Number.isFinite(row.overtime)||!Number.isFinite(row.modern)||typeof row.continuous!=="boolean"||!levels.includes(row.depth))return {score:null,grade:'未判定'}
 const score=Math.max(0,Math.min(100,Math.round(100-Math.min(45,row.overtime)-levels.indexOf(row.depth)*8-(row.continuous?13:0)-Math.max(0,4-row.modern)*4)))
 return {score,grade:grades[score>=85?0:score>=70?1:score>=55?2:score>=40?3:4]}
}
export function average(rows,k){
 let sum=0,n=0
 for(const j of rows)if(Number.isFinite(j[k])){sum+=j[k];n++}
 return n?sum/n:null
}
export function segments(rows,k){
 const parts=new Map()
 for(const j of rows){
   const val=j[k]
   if(!parts.has(val))parts.set(val,[])
   parts.get(val).push(j)
 }
 return [...parts].sort(([a,x],[b,y])=>y.length-x.length||a.localeCompare(b,'ja'))
}
export function summaryFor(rows,own=''){
 const demand=rows.reduce((s,j)=>s+j.seats,0)
 const supply=rows.reduce((s,j)=>s+j.candidates,0)
 const agency=rows.filter(j=>j.agency)
 const rivals=rows.filter(j=>j.company!==own)
 return {n:rows.length,demand,supply,ratio:supply?demand/supply:null,companies:new Set(rows.map(j=>j.company)).size,
   continuous:new Set(rows.filter(j=>j.continuous).map(j=>j.company)).size,
   annual:average(rows,'annual'),hour:average(rows,'hour'),unit:average(rows,'unit'),dispatch:average(agency,'unit'),
   competitors:own?rivals.length:null,benchmark:average(rivals,'hour'),overtime:average(rows,'overtime'),
   remote:rows.length?100*rows.filter(j=>j.mode===modes[1]||j.mode===modes[2]).length/rows.length:null}
}
export function skillCounts(rows){
 const freq=new Map()
 for(const job of rows)for(const k of new Set(job.tech))freq.set(k,(freq.get(k)||0)+1)
 return freq
}
export function localStrengths(rows,national){
 const baseline=skillCounts(national)
 return [...skillCounts(rows)].filter(([skill,n])=>n>=2&&baseline.get(skill)>0)
   .map(([skill,n])=>({skill,n,relative:n*national.length/(rows.length*baseline.get(skill))}))
   .filter(x=>x.relative>1.005)
   .sort((a,b)=>b.relative-a.relative||b.n-a.n).slice(0,3)
}
export function skillDeltas(current,previous){
 const now=skillCounts(current),prev=skillCounts(previous)
 return [...new Set([...now.keys(),...prev.keys()])].map(name=>{
   const n=now.get(name)||0,p=prev.get(name)||0
   return {name,n,p,delta:n-p,pct:p?(n-p)/p*100:null}
 }).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name,'ja'))
}
export function entryRoute(rows){
 const starters=rows.filter(j=>j.starter)
 const phase=segments(starters,'phase')[0]
 const certs=new Map()
 for(const j of starters)for(const cert of new Set(j.certs)){
   if(!certs.has(cert))certs.set(cert,[])
   certs.get(cert).push(j)
 }
 const cert=[...certs].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'ja'))[0]
 if(!cert)return {n:starters.length,phase:phase?.[0],count:phase?.[1].length||0}
 const others=starters.filter(j=>!j.certs.includes(cert[0]))
 const mandatory=starters.filter(j=>j.requires.includes(cert[0])).length
 const base=starters.length-mandatory
 return {n:starters.length,phase:phase[0],count:phase[1].length,cert:cert[0],mentions:cert[1].length,other:others.length,
   base,mandatory,multiplier:base?starters.length/base:null,
   effect:others.length?average(cert[1],'hour')-average(others,'hour'):null}
}
export function negotiate(rate,market,hours=160,staff=1){
 if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(market)||market<=0||!Number.isFinite(hours)||hours<=0||!Number.isInteger(staff)||staff<1)return null
 return {difference:rate-market,percentage:100*(rate-market)/market,monthly:rate*hours*staff,costGap:(rate-market)*hours*staff}
}
export function regionalMetrics(series,month){
 const rows=series.at(-1)
 const changes=skillDeltas(rows,series.at(-2))
 const top=changes.filter(k=>k.n>0).slice(0,6)
 const moves=sign=>changes.filter(k=>sign*k.delta>0).sort((a,b)=>sign*(b.delta-a.delta)||b.n-a.n).slice(0,4)
 const [year,num]=month.split('-').map(Number)
 const history=series.slice(-6).map((r,i)=>({month:new Date(Date.UTC(year,num-6+i,1)).toISOString().slice(0,7),n:r.length,unit:average(r,'unit')}))
 return {rows,top,up:moves(1),down:moves(-1),history,entry:entryRoute(rows),areas:segments(rows,'area').map(([name,list])=>({name,list})),totals:summaryFor(rows)}
}
export function introduction(job){
 return ['【案件のご紹介】'+job.title,'','お疲れさまです。ご経験を活かせそうな案件をご案内します。','',
  '勤務地　'+job.area+'（'+job.mode+'）','職種　'+job.role,'担当工程　'+job.phase,'主なスキル　'+(job.tech.slice(0,5).join('、')||'応相談'),
  '提示年収の下限　'+job.annual+'万円（時給換算 約'+job.hour.toLocaleString('ja-JP')+'円）',
  '月平均残業　'+(job.overtime==null?'未確認':job.overtime+'時間'),
  '','ご興味があれば、詳細をご説明します。ご都合のよい日時をお知らせください。','案件番号　'+job.id,'※試作用の架空求人です。'].join('\n')
}
