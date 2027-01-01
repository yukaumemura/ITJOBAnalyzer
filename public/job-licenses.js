import {licenseOptions,lookupLicense,normalize,catalog} from './license-catalog.js'

// The issuer can retain free-text terms alongside selected catalog entries.
const empty=/^(?:なし|無し|不要|不問|指定なし|記載なし|必須なし|未記入|未確認|−|—|-)$/
const explicit=new Map([['普通免許','car'],['普通自動車免許','car'],['基本情報','fe'],['応用情報','ap'],['ITパスポート','ip']].map(([s,id])=>[normalize(s),catalog.find(c=>c.id===id)]))
export function parseJobLicenses(value=''){
  const free=[],rows=new Set()
  const text=String(value||'').replace(/(Oracle Certified Java Programmer)[,，]\s*/gi,'$1 ')
  for(const part of text.split(/[,，、\n]/)){
    const name=part.trim()
    if(!name)continue
    const row=lookupLicense(name)||explicit.get(normalize(name))
    if(row)rows.add(row)
    else free.push(name)
  }
  return {rows:[...rows],free}
}
export function replaceJobLicenses(value,names){
  const {free}=parseJobLicenses(value)
  return [...free.filter(s=>!names.length||!empty.test(s)),...new Set(names)].join('、')
}
export function jobLicensePredicate(a={}){
  const groups=a.cert?.map(licenseOptions)
  const need=a.need?.[0],mode=a.certAll?.[0]==='all'?'every':'some'
  if(!groups?.length&&!need)return null
  return ({must,nice})=>{
    const ids=need==='must'?must:need==='nice'?nice:[...must,...nice]
    if(need&&(need==='none'?must.length:need==='free'?ids.length:!ids.length))return false
    return !groups?.length||groups[mode](options=>options.some(id=>ids.includes(id)))
  }
}
export function issuedLicenses(terms){
  const required=parseJobLicenses(terms.certs),preferred=parseJobLicenses(terms.nice)
  const must=required.rows.map(r=>r.id)
  // A free-written requirement still counts as a mention. General welcome
  // conditions, such as experience with a tool, are not necessarily licenses.
  if(required.free.some(s=>!empty.test(s)))must.push('custom')
  const nice=preferred.rows.map(r=>r.id).filter(id=>!must.includes(id))
  if(preferred.free.some(s=>!empty.test(s)&&/免許|資格|検定|認定試験/.test(s)))nice.push('custom-nice')
  return {must,nice}
}
