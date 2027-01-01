import {icon as I} from './icons.js'
import {safe as h} from './locations.js'
import {railGroups} from './calendar-rail-data.js'

const normalize=v=>(v||'').normalize('NFKC').toLowerCase().replace(/株式会社|\s/g,'')
const operators=new Map()
const standardCompanies=[]
for(const [,group] of railGroups){
 for(const [name,aliases,routes] of group){
   standardCompanies.push(name)
   for(const alias of [name,...aliases])operators.set(normalize(alias),{name,routes})
 }
}
const companyKey=v=>normalize(operators.get(normalize(v))?.name||v)
// Match both the original free-text input and today's dropdown labels.
const lineAliases={
 '名古屋鉄道（名鉄）':['名鉄'],'近畿日本鉄道（近鉄）':['近鉄'],
 '名古屋市交通局':['名古屋市営地下鉄','名古屋市地下鉄'],
 '東京メトロ':['東京メトロ'],'Osaka Metro':['Osaka Metro','大阪メトロ']
}
function lineKey(op,value){
 const key=normalize(value)
 if(!op||!key)return key
 for(const line of Object.keys(op.routes)){
   const names=[line,...(lineAliases[op.name]||[]).map(prefix=>prefix+line)]
   if(op.name==='愛知高速交通')names.push('リニモ','東部丘陵線')
   if(op.name==='JR四国'&&line.startsWith('徳島線'))names.push('徳島線','よしの川ブルーライン')
   if(op.name==='JR東日本'&&line==='東海道線')names.push('東海道本線')
   if(op.name==='JR東日本'&&line==='総武本線')names.push('総武線')
   if(names.some(n=>normalize(n)===key))return normalize(line)
 }
 return key
}
const unique=values=>[...new Set(values.filter(Boolean))]
const stationName=s=>s.endsWith('駅')?s:s+'駅'
export function railChoices(history=[],company='',line=''){
 const op=operators.get(normalize(company)),key=companyKey(company)
 const route=lineKey(op,line)
 const matching=key?history.filter(e=>companyKey(e.railCompany)===key):[]
 const companies=unique([...standardCompanies,...history.map(e=>e.railCompany).filter(c=>!operators.has(normalize(c)))])
 const routes=op?Object.keys(op.routes):[]
 const lines=routes.length?routes:unique(matching.map(e=>e.railLine))
 const official=routes.find(n=>normalize(n)===route)
 const stations=official?unique(op.routes[official].split('|').map(stationName)):
   route?unique(matching.filter(e=>normalize(e.railLine)===route).map(e=>e.railStation)):[]
 return {companies,lines,stations}
}

// Keep unlisted routes in the personal free-text suggestions only.
function manualChoices(history,company,line){
 const catalog=railChoices(history,company,line)
 const op=operators.get(normalize(company))
 const same=history.filter(e=>companyKey(e.railCompany)===companyKey(company))
 return {
   companies:unique([...history.map(e=>e.railCompany),...catalog.companies]),
   lines:unique([...same.map(e=>e.railLine),...catalog.lines]),
   stations:unique([...same.filter(e=>lineKey(op,e.railLine)===lineKey(op,line)).map(e=>e.railStation),...catalog.stations])
 }
}
const option=(name,value)=>`<option value="${h(name)}"${name===value?' selected':''}>${h(name)}</option>`
const entries=(choices,value)=>choices.map(x=>option(x,value)).join('')
const companyOptions=railGroups.map(([label,group])=>[label,group.map(g=>g[0])])
const fields=[
 ['railCompany','鉄道会社名','鉄道会社を選択','例　名古屋鉄道'],
 ['railLine','路線名','路線を選択','例　三河線'],
 ['railStation','最寄り駅名','最寄り駅を選択','例　豊田市駅']
]
function selectOptions(index,choices,value,locked){
 const label=locked?(index===1?'先に鉄道会社を選択':'先に路線を選択'):fields[index][2]
 let html=`<option value="">${label}</option>`
 // Keep a legacy value intact until the user actually changes its parent.
 if(value&&!choices.includes(value))html+=option(value,value)
 if(index)return html+entries(choices,value)
 const other=choices.slice(standardCompanies.length)
 const groups=other.length?[['登録済み',other],...companyOptions]:companyOptions
 return html+groups.map(([label,items])=>`<optgroup label="${label}">${entries(items,value)}</optgroup>`).join('')
}
function railControls(e,history,manual){
 const {companies,lines,stations}=(manual?manualChoices:railChoices)(history,e.railCompany,e.railLine)
 const control=([name,label,,example],i)=>{
   const choices=[companies,lines,stations][i]
   const value=e[name]||''
   const locked=i>0&&!e[fields[i-1][0]]&&!value
   const attrs=`name="${name}" aria-label="${label}"`
   const input=manual?`<input type="text" ${attrs} maxlength="100" autocomplete="off" list="sc-${name}" value="${h(value)}" placeholder="${example}">
     <datalist id="sc-${name}">${entries(choices)}</datalist>`:
     `<select ${attrs}${locked?' disabled':''}>${selectOptions(i,choices,value,locked)}</select>`
   return `<label class="sc-field${i===2?' sc-station':''}"><span>${label}</span>${input}</label>`
 }
 return `<div class="sc-rail-title">${I('map-pin',16)}最寄りの交通機関
   <button type="button" class="sc-rail-mode">${manual?'一覧から選択':'手入力'}</button></div>
   ${fields.map(control).join('')}`
}
export function railFields(e,history=[]){
 const manual=(!e.railCompany&&e.railLine)||(!e.railLine&&e.railStation)
 return `<div class="sc-fields sc-rail" role="group" aria-label="最寄りの交通機関">${railControls(e,history,manual)}</div>`
}
export function bindRail(form,history){
 const root=form.querySelector('.sc-rail')
 const field=i=>form.elements.namedItem(fields[i][0])
 const values=()=>Object.fromEntries(fields.map(([key],i)=>[key,field(i).value]))
 const wire=()=>{
   const company=field(0),line=field(1),station=field(2)
   const manual=company.tagName==='INPUT'
   root.querySelector('.sc-rail-mode').onclick=()=>{
     root.innerHTML=railControls(values(),history,!manual)
     wire()
     field(0).focus({preventScroll:true})
   }
   if(manual){
     const hints=()=>{
       const {lines,stations}=manualChoices(history,company.value,line.value)
       root.querySelector('#sc-railLine').innerHTML=entries(lines)
       root.querySelector('#sc-railStation').innerHTML=entries(stations)
     }
     let priorCompany=company.value,priorLine=line.value
     company.oninput=line.oninput=hints
     company.onchange=()=>{
       if(companyKey(priorCompany)!==companyKey(company.value))priorLine=line.value=station.value=''
       priorCompany=company.value
       hints()
     }
     line.onchange=()=>{
       if(normalize(priorLine)!==normalize(line.value))station.value=''
       priorLine=line.value
       hints()
     }
     return
   }
   const reset=(i,choices,locked)=>{
     const el=field(i)
     el.innerHTML=selectOptions(i,choices,'',locked)
     el.disabled=locked
     el.value=''
   }
   company.onchange=()=>{
     reset(1,railChoices(history,company.value).lines,!company.value)
     reset(2,[],true)
   }
   line.onchange=()=>reset(2,railChoices(history,company.value,line.value).stations,!line.value)
 }
 wire()
}
