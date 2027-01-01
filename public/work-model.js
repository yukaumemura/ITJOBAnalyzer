import {techKey} from './programming-languages.js'
export const rolesMap={sales:'派遣元営業',hr:'派遣元・人事',client:'派遣先担当者',lead:'派遣先・現場責任者',engineer:'エンジニア本人'}
export const axes=['開発','設計','基盤','DB','障害対応','テスト','資料作成','顧客対応','進捗管理','業務改善']
export const day=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
export const diff=(end,start)=>Math.round((Date.parse(end)-Date.parse(start))/86400000)
export const tokyo=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10)
export const split=s=>[...new Set((s||'').split(/[,、，\n]/).map(v=>v.trim()).filter(Boolean))]
export const norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/\s/g,'')
export const current=(p,t)=>p.end>=t && p.start<=t
export const assigned=(ps,id,t)=>ps.find(p=>p.person===id&&p.end>=t)
export const available=(job,ps,t)=>Math.max(0,job.count-ps.filter(p=>p.job===job.id&&p.end>=t).length)
export function heat(job,ps,t){
  const gap=available(job,ps,t),ratio=gap/Math.max(1,job.team+job.count)
  return !gap?'充足':ratio>=.3&&gap>=2?'緊急':ratio>=.15?'不足':'募集中'
}
// The legacy sheet stores only names. Missing expiry data does not imply lifetime validity.
export const licenseList=p=>Array.isArray(p?.licenses)?p.licenses:split(p?.certs).map(name=>({name,earned:'',renewed:'',until:'',term:'未確認'}))
export function licenseState(item,today){
  if(item.term!=='期限あり')return item.term
  const days=diff(item.until,today)
  return days<0?'期限切れ':days===0?'本日まで':days<=30?'あと'+days+'日':'有効'
}
export const currentLicenses=(p,today=tokyo())=>licenseList(p).filter(x=>!x.until||x.until>=today).map(x=>x.name).join('、')
// Old free text may contain an Oracle comma. New entries omit it for the legacy list format.
// A graded exam also satisfies the same exam without a grade, never a different grade.
const splitLicenses=s=>split((s||'').replace(/(Oracle Certified Java Programmer)[,，]\s*/gi,'$1 '))
function heldKeys(s){
  const names=new Set()
  for(const name of splitLicenses(s)){
    const id=norm(name)
    names.add(id)
    if(/^(?:c言語|java)プログラミング能力認定試験[1-3]級$|^韓国語能力試験\(topikii?\)[1-6]級$/.test(id))names.add(id.slice(0,-2))
  }
  return names
}
const licenseKey=s=>norm(s).replace('oraclecertifiedjavaprogrammer,','oraclecertifiedjavaprogrammer')
export function compare(p,j,travel,today=tokyo()){
  const hard=[],soft=[],unknown=[],study=[],cert=[]
  const tech=p.skills.filter(s=>s.level>=2).map(s=>techKey(s.name)), required=split(j.skills)
  const missing=required.filter(x=>!tech.includes(techKey(x)))
  const has=heldKeys(currentLicenses(p,today))
  for(const name of splitLicenses(j.certs))if(!has.has(licenseKey(name)))cert.push(name)
  if(missing.length)study.push(...missing)
  if(j.years>0){
    if(p.years==null)unknown.push('経験年数')
    else if(p.years<j.years)study.push('経験'+j.years+'年')
  }
  function limit(rule,fail,label,missing=false){
    if(rule==='指定なし'||!rule)return
    if(missing){if(rule==='必須')unknown.push(label);else soft.push(label+'未確認')}
    else if(fail)(rule==='必須'?hard:soft).push(label)
  }
  limit(p.day,j.shift!=='日勤','日勤',!j.shift||j.shift==='未確認')
  limit(p.stay,j.transfer!=='なし','転居なし',!j.transfer||j.transfer==='未確認')
  if(p.max!=null&&j.remote!=='完全在宅')limit(p.commute,travel>p.max,'通勤'+p.max+'分以内',travel==null)
  if(p.ot!=null)limit(p.overtime,j.ot>p.ot,'残業上限',j.ot==null)
  if(p.salary!=null)limit(p.pay,j.salary<p.salary,'希望年収',j.salary==null)
  if(p.area)limit(p.areaRule,!split(p.area).some(a=>norm(j.city).includes(norm(a))),'勤務地',!j.city)
  if(p.mode)limit(p.modeRule,!split(p.mode).includes(j.mode),'開発形態',!j.mode)
  if(p.remote)limit(p.remoteRule,j.remote!==p.remote,'出社条件',!j.remote||j.remote==='未確認')
  if(p.available&&j.start&&p.available>j.start)hard.push('開始日')
  const label=hard.length?'必須条件外':unknown.length?'要確認':study.length?(j.training&& !['なし','未確認'].includes(j.training)?'研修を相談':'経験・技術不足'):cert.length?'資格不足':'条件一致'
  return {hard,soft,study,cert,unknown,label,filled:required.length-missing.length,total:required.length,
    rank:hard.length?5:unknown.length?4:study.length?3:cert.length?2:soft.length?1:0}
}
export function lift(rows,held){
  const has=heldKeys(held),extra=new Map()
  let pass=0
  for(const row of rows){
    const lack=[...new Set(row.filter(c=>!has.has(licenseKey(c))))]
    if(!lack.length)pass++
    if(lack.length===1)extra.set(lack[0],(extra.get(lack[0])||0)+1)
  }
  return {pass,extra:[...extra].sort((a,b)=>b[1]-a[1])}
}
