import {baseline} from '../public/indicator-sources.js'

// Shared, non-personal statistical bulletins only, behind the private Site boundary.
// Never accept updates from browser forms, cross-origin traffic or a remixed deployment.
const host='development.example.invalid'
const key='market-reports/v1/bulletins.json'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
const reply=(payload,status=200)=>Response.json(payload,{status,headers})
const validDate=x=>/^20\d\d-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x
const period=x=>/^20\d\d-(0[1-9]|1[0-2])$/.test(x)
const text=(x,n=640)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&!/[<>\u0000-\u0008]/.test(x)
const record=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.split(' ').includes(k))
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e8
function link(x,kind='extra'){
  if(!text(x,520))return false
  const u=new URL(x)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
    (kind==='private'?u.hostname==='offers.jp'&&u.pathname.startsWith('/jobs/data'):
    /(^|\.)(mhlw\.go\.jp|e-stat\.go\.jp)$/.test(u.hostname)||kind==='extra'&&['offers.jp','doda.jp','www.ipa.go.jp'].includes(u.hostname))
}
const pair=x=>period(x.period)&&count(x.jobs)&&count(x.seekers)&&link(x.url,'official')
const fresh=x=>count(x.newJobs)&&count(x.applicants)||x.newJobs===null&&x.applicants===null
function official(x,date){
 if(!record(x,'region code period jobs seekers newJobs applicants url lastYear previous source')||
   !/^([0-3]\d|4[0-7])$/.test(x.code)||typeof x.code!=='string'||!text(x.region,12)||!text(x.source,100)||
   !pair(x)||!fresh(x)||x.period>date.slice(0,7))return false
 const a=x.lastYear,b=x.previous
 if(!record(a,'period jobs seekers url')||!pair(a)||a.period!==String(Number(x.period.slice(0,4))-1)+x.period.slice(4))return false
 if(!b)return true
 const prev=new Date(x.period+'-01T00:00:00Z')
 prev.setUTCMonth(prev.getUTCMonth()-1)
 return record(b,'period jobs seekers newJobs applicants url')&&pair(b)&&fresh(b)&&b.period===prev.toISOString().slice(0,7)
}
function survey(x,checked){
 return record(x,'date total skills remote salaries median url')&&validDate(x.date)&&x.date<=checked&&link(x.url,'private')&&
 count(x.total)&&x.total>0&&count(x.remote)&&x.remote<=x.total&&count(x.salaries)&&x.salaries<=x.total&&count(x.median)&&
 x.skills&&typeof x.skills==='object'&&!Array.isArray(x.skills)&&Object.keys(x.skills).length>0&&Object.keys(x.skills).length<=25&&
 Object.entries(x.skills).every(([name,n])=>text(name,42)&&count(n)&&n<=x.total)
}
export function isReport(x,today){
 try{
  if(!record(x,'checked summary skillsNote labor privateSurvey notes')||!validDate(x.checked)||x.checked<baseline.checked||x.checked>today||
   !text(x.summary)||!text(x.skillsNote)||!Array.isArray(x.labor)||x.labor.length>48||!x.labor.every(s=>official(s,x.checked)))return false
  const ids=new Set(x.labor.map(s=>s.code))
  if(ids.size!==x.labor.length||!ids.has('13')||!ids.has('23'))return false
  if(!Array.isArray(x.privateSurvey)||x.privateSurvey.length!==2||!x.privateSurvey.every(p=>survey(p,x.checked)))return false
  const [a,b]=x.privateSurvey
  if(a.date>=b.date||!Object.keys(b.skills).every(k=>Object.hasOwn(a.skills,k)))return false
  return Array.isArray(x.notes)&&x.notes.length<=12&&x.notes.every(n=>record(n,'title body source url')&&
   text(n.title,72)&&text(n.body)&&text(n.source,100)&&link(n.url))
 }catch{return false}
}
export async function marketReport(req,bucket){
 try{
  const url=new URL(req.url),h=req.headers
  if(req.method!=='GET'&&(req.method!=='POST'||url.hostname!==host||h.get('X-Job-Report')!=='update-v1'||
     h.has('origin')||h.has('sec-fetch-site')||!/^application\/json(?:;|$)/i.test(h.get('content-type')||'')))return reply({error:'private update only'},403)
  const current=await bucket.get(key)
  const reports=current?await current.json():[baseline]
  if(req.method==='GET')return reply({stored:!!current,reports})
  if(Number(h.get('content-length'))>48000)return reply({error:'size'},413)
  const raw=await req.text()
  if(raw.length>48000)return reply({error:'size'},413)
  let report
  try{report=JSON.parse(raw)}catch{return reply({error:'json'},400)}
  const today=new Date(Date.now()+9*3600e3).toISOString().slice(0,10)
  if(!isReport(report,today))return reply({error:'invalid report'},422)
  if(report.checked<reports[0].checked)return reply({error:'newer report exists'},409)
  if(current&&JSON.stringify(report)===JSON.stringify(reports[0]))return reply({checked:report.checked,unchanged:true})
  const bundle=[report,...reports.filter(x=>x.checked!==report.checked)].slice(0,12)
  const saved=await bucket.put(key,JSON.stringify(bundle),{onlyIf:current?{etagMatches:current.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}})
  return saved?reply({checked:report.checked,count:bundle.length}):reply({error:'read latest report'},409)
 }catch{return reply({error:'report unavailable'},503)}
}
