import {toyota,isToyotaTown} from './toyota-towns.js'
import {isWardFilter,belongsTo} from './wards.js'
import {endOf,filterBase,snapshot,group,summarize,rates,roles,workstyles,contracts} from './model.js'
import {conditions} from './job-facts.js'
import {locationName,regions} from './finder-model.js'

const median = sorted => sorted.length ? (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2 : null
export function indicators(rows,day){
  const pay=rows.map(j=>j.salary).sort((a,b)=>a-b)
  let remote=0,daytime=0,starter=0
  for(const j of rows){
    const c=conditions(j)
    remote+=Number(j.work!=='出社')
    daytime+=Number(c.shift==='日勤')
    starter+=Number(c.minYears===0)
  }
  const n=rows.length
  return {...summarize(rows,day),median:median(pay),remote:rates(remote,n),daytime:rates(daytime,n),starter:rates(starter,n)}
}

export function regionReport(data,f,month,a){
  const selected=f.more?.locations||[]
  const city=f.city||(selected.length===1?selected[0]:'')
  const pref=f.pref||''
  const prefName=pref?data.name('pref',pref):''
  const coveredIds=new Set(data.cities.map(c=>c.id))
  const covered=id=>id.length===2||isWardFilter(id)||isToyotaTown(id)||coveredIds.has(id)
  const missing=city?!covered(city):!!selected.length&&!selected.some(covered)
  const multi=selected.length>1
  const scopeIds=multi?[...new Set(selected.map(id=>id.slice(0,2)))]:pref?[pref]:[]
  const whole=multi&&regions.find(([,ids])=>ids.length===selected.length&&ids.every(n=>selected.includes(String(n).padStart(2,'0'))))
  const name=whole?whole[0]+'全域':multi?'選択した'+selected.length+'地域':city?locationName(data,city):prefName||'全国'
  const key=pref?'city':'pref'
  const nation=!pref&&!multi
  // Build one national comparison set with the same month and all non-location filters.
  const scope={...f,pref:'',city:'',more:{...f.more}}
  delete scope.more.locations
  if(!Object.keys(scope.more).length)delete scope.more
  const all=nation?null:filterBase(data,scope)
  const current=nation?a.rows:snapshot(all,a.day,scope)
  const prior=nation?a.series.at(-2):snapshot(all,endOf(month,-1),scope)
  const nowPref=group(current,'pref'),oldPref=group(prior,'pref')
  const nowCity=group(current,'city'),oldCity=group(prior,'city')
  const collect=(id,name,now,before,active)=>({
    id,name,active,covered:true,...indicators(now,a.day),change:now.length-before.length
  })
  const country=collect('','全国',current,prior,nation)
  const provinces=data.areas.map(p=>{
    const {id,name}=p
    const cities=p.cities.filter(([,title])=>title!=='所属未定地').map(([code,title])=>{
      const active=code===city||selected.includes(code)||selected.includes(belongsTo(code))||selected.some(id=>belongsTo(id)===code)
      return covered(code)?collect(code,title,nowCity.get(code)||[],oldCity.get(code)||[],active):
        {id:code,name:title,active,covered:false}
    }).sort((x,y)=>Number(y.active)-Number(x.active)||Number(y.covered)-Number(x.covered))
    return {...collect(id,name,nowPref.get(id)||[],oldPref.get(id)||[],(id===pref&&!city&&!multi)||selected.includes(id)),cities}
  })
  const province=provinces.find(p=>p.id===pref)
  const directory=province?province.cities:provinces.slice().sort((x,y)=>Number(y.active)-Number(x.active))
  const inParent=!!city||multi
  const townsOnly=selected.length>0&&selected.every(isToyotaTown)
  const parent=townsOnly?'豊田市':nation?'全国・前月':pref&&inParent?prefName:'全国'
  const reference=townsOnly?province.cities.find(x=>x.id===toyota):nation?indicators(prior,endOf(month,-1)):province&&inParent?province:country
  const own=indicators(a.rows,a.day)
  const pastIDs=new Set(a.series.at(-2).map(x=>x.id))
  const kept=a.rows.filter(x=>pastIDs.has(x.id)).length
  const flow={kept,added:a.rows.length-kept,lost:pastIDs.size-kept,change:a.rows.length-pastIDs.size}
  const matrix=a.series.map(list=>{
    const counts=Object.fromEntries(roles.map(x=>[x,0]))
    for(const j of list)counts[j.role]++
    return counts
  })
  const payBins=[0,0,0,0,0,0]
  for(const j of a.rows)payBins[Math.min(5,Math.max(0,Math.floor(j.salary/100)-3))]++
  const portions=(field,list)=>list.map(label=>({label,count:a.rows.filter(x=>x[field]===label).length}))
  return {name,scopeIds,pref,prefName,city,key,multi,missing,parent,reference,own,flow,directory,history:a.history,
    country,provinces,areaRows:province?nowPref.get(pref)||[]:current,matrix,payBins,nation,selected:selected.map(x=>locationName(data,x)),
    mix:[portions('work',workstyles),portions('contract',contracts)],month}
}
export function regionalCSV(r){
  const labels=['集計範囲','地域コード','地域名','収録状況','求人件数','前月差(件)','企業数','募集人数','年収下限中央値(万円)','職種未経験可(%)','リモート可(%)','日勤(%)','長期掲載率(%)']
  const row=(id,name,ok,x,tag)=>[tag,id,name,ok?'収録済み':'未収録',...(ok?[x.postings,x.change,x.firms,x.vacancies,x.median,...['starter','remote','daytime','longRate'].map(k=>x[k]?.toFixed(1))]:Array(9).fill(''))]
  return [labels,row(r.city||(r.multi?'':r.pref),r.name,!r.missing,{...r.own,change:r.flow.change},'選択地域'),
    ...r.directory.filter(x=>x.id!==r.city).map(x=>row(x.id,x.name,x.covered,x,r.prefName||'都道府県別'))]
}
export function monthlyCSV(r){
  return [['地域名','月末日','求人件数','募集人数','企業数','長期掲載件数','長期掲載率(%)','年収下限平均(万円)',...roles],
    ...r.history.map((x,i)=>[r.name,x.date,x.postings,x.vacancies,x.firms,x.long,x.longRate?.toFixed(1),x.salary,...roles.map(k=>r.matrix[i][k])])]
}

// Search is nationwide, even when a different region or city is currently selected.
const normal=s=>s.normalize('NFKC').replace(/[\s・　]/g,'').replaceAll('ヶ','ケ').replaceAll('ヵ','カ')
export function areaMatches(r,section='',term=''){
  const q=normal(term)
  const region=regions.find(([title])=>title===section)
  const national=q==='全国'
  const scoped=!section&&!q&&r.scopeIds?.length
  const source=scoped?r.scopeIds.map(id=>r.provinces.find(p=>p.id===id)):q||!region?r.provinces:region[1].map(id=>r.provinces.find(p=>Number(p.id)===id))
  const found=[]
  for(const p of source){
    const province=!q||national||normal(p.name).includes(q)||normal(p.name+'全域')===q
    const cities=province?p.cities:p.cities.filter(c=>normal(p.name+c.name).includes(q))
    if(province||cities.length)found.push({...p,cities,province})
  }
  if(!q&&r.pref)found.sort((a,b)=>Number(b.id===r.pref)-Number(a.id===r.pref))
  return {found,query:q,showNation:(!section&&!q&&!scoped)||national}
}
