import {companyDescription} from './company-selection.js'
import {regions} from './japan-regions.js'
export {regions}
import {townLabel,isToyotaTown} from './toyota-towns.js'
import {findPlaces} from './workplaces.js'
import {jobCity,wardLabel,isWardFilter,inLocations,tokyo} from './wards.js'
import {advancedLabels,advancedPredicate,cleanAdvanced,historyPredicate} from './advanced.js'
import {spokenKeys,hasSpoken,spokenPredicate,spokenDescriptions,spokenText} from './spoken.js'
import {mix,byId} from './sample-seed.js'
import {skillById,skillEntry,skillPredicate} from './skill-catalog.js'
export {mix,byId}
import {conditions} from './job-facts.js'
import {licenseOptions} from './license-catalog.js'
import {certificateLabels,certificateEntry,needLabels} from './credential-catalog.js'
export {conditions}
export const decades=['10代','20代','30代','40代','50代','60代','70代以上']
export const band=a=>decades[Math.min(Math.floor(a/10),7)-1]
export const preferences={day:'日勤のみ',stay:'転居なし',novice:'職種未経験可',training:'研修あり'}
const ages=new Map()
export function teamAges(j){
  const key=j.company+'/'+j.city+'/'+j.role
  if(!ages.has(key)){
    let seed=0
    for(const c of key)seed=Math.imul(seed,31)+c.codePointAt(0)
    const list=[]
    for(let i=0;i<10;i++){
      const value=mix(seed+i)
      list.push(i<7?20+value%38:18+value%58)
    }
    ages.set(key,[...new Set(list)].sort((a,b)=>a-b))
  }
  return ages.get(key)
}
export const teamBands=j=>[...new Set(teamAges(j).map(band))]
const normalize=s=>s.normalize('NFKC').toLowerCase()
const texts=new WeakMap()
function content(data,j){
  if(!texts.has(j))texts.set(j,normalize([j.id,j.title,j.role,data.name('company',j.company),data.name('pref',j.pref)+jobCity(data.name,j),j.contract,j.work,spokenText(j),...j.skills.map(k=>data.name('skill',k))].join(' ')))
  return texts.get(j)
}
export const groupKeys={place:['locations'],role:['roles'],people:['bands','years'],work:['contracts','styles','checks','period'],pay:['low','high'],other:['skillIds'],certificates:['certIds','need','certAll'],speech:spokenKeys,advanced:['advanced']}
export function draftOf(f){
  const m=f.more||{}
  const many=(xs,x)=>xs?.length?[...xs]:x?[x]:[]
  // Keep the stored filter format and treat credentials as a separate editable tab.
  const {cert=[],need=[],certAll=[],...advanced}=structuredClone(m.advanced||{})
  return {advanced,certIds:[...new Set(cert.flatMap(licenseOptions).filter(id=>certificateEntry.has(id)))],
    legacyGroups:cert.filter(id=>licenseOptions(id).length>1),
    need:Object.hasOwn(needLabels,need[0])?need[0]:'',certAll:certAll[0]==='all',spoken:many(m.spoken),levels:many(m.levels),situations:many(m.situations),locations:many(m.locations,f.city||f.pref),roles:many(m.roles,f.role),bands:many(m.bands),years:m.years||'',
    contracts:many(m.contracts,f.contract),styles:many(m.styles,f.work),checks:many(m.checks),period:f.age||'',
    low:m.low||'',high:m.high||'',q:m.q||'',skillIds:[...new Set([...(m.skillIds||[]),...(f.skill?[f.skill]:[])])],company:f.company||'',companyScope:f.company?null:structuredClone(f.companyScope||null)}
}
// The company view has its own location/department picker. Only replace skills, language and detailed filters.
export function splitExpertise(f){
  const {skill='',more={},...base}=f
  const fields=[...groupKeys.other,...groupKeys.speech,...groupKeys.advanced]
  const editable={skill},rest={},picks={}
  for(const [key,value] of Object.entries(more||{})){
    if(fields.includes(key))picks[key]=value
    else rest[key]=value
  }
  if(Object.keys(rest).length)base.more=rest
  if(Object.keys(picks).length)editable.more=picks
  return {base,editable}
}
export function updateExpertise(f,selection){
  const {base}=splitExpertise(f),{editable}=splitExpertise(selection)
  const more={...base.more,...editable.more}
  return {...base,skill:editable.skill,...(Object.keys(more).length?{more}:{})}
}
export function issue(d){
  const num=(v,min,max)=>v===''||(/^\d+$/.test(v)&&+v>=min&&+v<=max)
  if(!num(d.years,18,120))return '年齢は18〜120歳の整数で入力してください。'
  if(!num(d.low,0,99999)||!num(d.high,0,99999))return '年収は0〜99,999万円の整数で入力してください。'
  if(d.low&&d.high&&+d.low>+d.high)return '年収の上限は下限以上にしてください。'
  return ''
}
export function filtersOf(d,available){
  const f={pref:'',city:'',company:d.company,role:'',skill:'',contract:'',work:'',age:d.period}
  if(!d.company&&d.companyScope)f.companyScope=structuredClone(d.companyScope)
  const more={}
  const advanced=cleanAdvanced(d.advanced)
  if(d.certIds?.length&&d.need!=='free')advanced.cert=[...d.certIds]
  // An old selection without a grade is one OR group inside a saved ALL rule.
  if(advanced.cert&&d.certAll)for(const id of d.legacyGroups||[]){
    const family=licenseOptions(id)
    if(family.every(x=>advanced.cert.includes(x)))advanced.cert=[...advanced.cert.filter(x=>!family.includes(x)),id]
  }
  if(d.need)advanced.need=[d.need]
  if(d.certAll&&advanced.cert?.length>1)advanced.certAll=['all']
  if(Object.keys(advanced).length)more.advanced=advanced
  // Keep the existing single-skill URL, map and graph behavior where possible.
  if(d.skillIds.length===1&&skillById[d.skillIds[0]])f.skill=d.skillIds[0]
  else if(d.skillIds.length)more.skillIds=[...d.skillIds]
  if(d.locations.length===1){
    f.pref=d.locations[0].slice(0,2)
    if(isToyotaTown(d.locations[0]))more.locations=[d.locations[0]]
    else if(d.locations[0].length===5){
      // Outside the demo coverage there is no company map. Keep the prefecture map and a zero-result filter.
      if(isWardFilter(d.locations[0])||available&&!available.has(d.locations[0]))more.locations=[d.locations[0]]
      else f.city=d.locations[0]
    }
  }else if(d.locations.length){
    more.locations=[...d.locations]
    const pref=d.locations[0].slice(0,2)
    if(d.locations.every(id=>id.startsWith(pref)))f.pref=pref
  }
  for(const [key,prop] of [['role','roles'],['work','styles'],['contract','contracts']]){
    if(d[prop].length===1)f[key]=d[prop][0]
    else if(d[prop].length)more[prop]=[...d[prop]]
  }
  for(const k of ['bands','checks',...spokenKeys])if(d[k].length)more[k]=[...d[k]]
  for(const k of ['years','low','high','q'])if(d[k].trim())more[k]=d[k].trim()
  return Object.keys(more).length?{...f,more}:f
}
import {exactLanguages} from './programming-languages.js'
export function extraTest(data,m={},month){
  const advanced=m.advanced&&advancedPredicate(data,m.advanced)
  const risk=month&&historyPredicate(m.advanced,month)
  const speechTest=hasSpoken(m)?spokenPredicate(m):null
  const skillTest=m.skillIds?.length?skillPredicate(m.skillIds):null
  const langs=exactLanguages(m.q)
  const matcher=m.q&&(data.keywordTest?.(m.q)||(langs.length?j=>langs.some(x=>j.skills.includes(x.id)):null))
  const places=new Set(m.locations), words=normalize(m.q||'').trim().split(/\s+/).filter(Boolean)
  return j=>{
    if(!inLocations(places,j))return false
    if(m.roles&&!m.roles.includes(j.role)||m.styles&&!m.styles.includes(j.work)||m.contracts&&!m.contracts.includes(j.contract))return false
    if(speechTest&&!speechTest(j))return false
    if(advanced&&!advanced(j)||risk&&!risk(j))return false
    if(skillTest&&!skillTest(j))return false
    if(m.low&&!(j.salary>=+m.low)||m.high&&!(j.salary<=+m.high))return false
    if(m.checks){
      const c=conditions(j)
      if(m.checks.some(k=>!({day:c.shift==='日勤',stay:c.transfer==='なし',novice:c.minYears===0,training:c.training!=='未確認'})[k]))return false
    }
    if(m.years&&!teamAges(j).includes(+m.years))return false
    if(m.bands&&!teamAges(j).some(age=>m.bands.includes(band(age))))return false
    if(words.length)return matcher?matcher(j):words.every(word=>content(data,j).includes(word))
    return true
  }
}
export function regionOf(location='23'){
  const pref=Number(location.slice(0,2))
  return Math.max(0,regions.findIndex(([,ids])=>ids.includes(pref)))
}
export function locationName(data,id){
  if(id.length===2)return data.name('pref',id)
  const p=data.areas.find(a=>a.id===id.slice(0,2))
  if(id===tokyo)return wardLabel(id)
  return (p?.name||'')+(townLabel(id)||wardLabel(id)||p?.cities.find(c=>c[0]===id)?.[1]||data.name('city',id))
}
export function descriptions(data,d){
  return {
    place:d.locations.map(id=>locationName(data,id)),role:d.roles,
    people:[...d.bands,d.years?d.years+'歳':''].filter(Boolean),
    work:[...d.contracts,...d.styles,...d.checks.map(k=>preferences[k]),d.period?'掲載'+d.period:''].filter(Boolean),
    pay:d.low||d.high?[d.low&&d.high?d.low+'〜'+d.high+'万円':d.low?d.low+'万円以上':d.high+'万円以下']:[],
    other:d.skillIds.map(id=>skillEntry.get(id)?.name).filter(Boolean),certificates:certificateLabels(d),speech:spokenDescriptions(d),advanced:advancedLabels(d.advanced)
  }
}
export function fullDescription(data,f){
  const d=draftOf(f)
  return [companyDescription(data,d),d.q?'キーワード「'+d.q+'」':'',...Object.values(descriptions(data,d)).flat()].filter(Boolean).join(' ・ ')
}

// Typed searches use the same draft as the preview. Explicit checks always win over a list search.
export function typedCriteria(data,roles,d,place,role){
  const next={...d},q=normalize(place.trim()),r=normalize(role.trim())
  if(q&&!d.locations.length){
    const list=[...findPlaces(data,q)]
    if(list.length!==1)return {draft:next,error:list.length?'勤務地を候補から選んでください。':'該当する地名がありません。'}
    next.locations=list
  }
  if(r&&!d.roles.length){
    const list=roles.filter(v=>normalize(v).includes(r))
    if(list.length!==1)return {draft:next,error:list.length?'職種を候補から選んでください。':'該当する職種がありません。'}
    next.roles=list
  }
  return {draft:next,error:issue(next)}
}
