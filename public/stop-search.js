import {unitTypes,busService,transitPair,loadDirectory,extraRoutes,transportCompanyPages,withMunicipalBusMenus} from './transit-directory.js'
import {railGroups} from './calendar-rail-data.js'
import {safe as h} from './locations.js'
import {icon} from './icons.js'
import {transportOperator} from './engineer-model.js'
import {stopNameText} from './transport-sheet.js'

import {regions} from './japan-regions.js'
import {prefectures} from './business-model.js'
import {railPrefectures} from './rail-prefectures.js'
import {transportRoutes} from './transport-routes.js'

const station='最寄り駅',bus='最寄りバス停'
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim()
export const modes=['鉄道','JR','バス','飛行機','船','新幹線']
const modeOrder=[0,1,5,2,3,4]
const isRail=mode=>unitTypes[mode]===station
const companyTypes=['鉄道会社','鉄道会社','バス会社/地名','航空会社','船会社','鉄道会社']
const placeTypes=['駅','駅','バス停','空港','港','駅']
// Use the passenger operators' canonical IDs. JR東海交通事業 operates
// the separate 城北線 and should remain under 鉄道.
const jrOperators=new Set(['JR北海道','JR東日本','JR東海','JR西日本','JR四国','JR九州'].map(norm))
function modeOf(type,operator,line){
 if(type===station){
   if(line.includes('新幹線'))return 5
   return jrOperators.has(operator)?1:0
 }
 return type===bus?2:type==='最寄り空港'?3:type==='最寄り港'?4:-1
}
const companies=new Map()
let catalog
function result({type='',operator='',line='',name='',pref=0,aliases=[]},row=null){
 const stem=stopNameText(type,name.trim())
 name=type===station&&stem?stem+'駅':name.trim()
 operator=transportOperator(operator)
 const [op,route]=type===bus?transitPair(operator,line):[operator,line]
 if(type===bus){
   const service=busService(operator,line)
   aliases=[...aliases,operator,line,service.brand]
   operator=service.operator
   line=service.line
 }
 const company=companies.get(norm(op))
 const alias=type===bus&&route.startsWith('藤岡・豊田線')?'豊田藤岡線 藤岡豊田線':''
 const operatorId=company?.id??norm(op)
 const key=JSON.stringify([type,operatorId,norm(route),norm(name)])
 const mode=modeOf(type,operatorId,line)
 const terms=norm([name,operator,company?.terms,line,route,alias,...aliases,prefectures[pref-1],modes[mode]].join(' '))
 return {type,operator,line,name,pref,mode,row,key,terms,stem:norm(stem)}
}
function stopCatalog(){
 if(catalog)return catalog
 const unique=new Map()
 const company=(operator,aliases)=>{
   const names=[operator,...aliases],id=norm(operator)
   for(const name of names)companies.set(norm(name),{id,terms:names.join(' ')})
 }
 for(const [,group] of railGroups)for(const [operator,aliases,lines] of group){
   company(operator,aliases)
   for(const [line,stops] of Object.entries(lines)){
     const codes=railPrefectures[operator][line]
     for(const name of stops.split('|')){
       const pref=typeof codes==='number'?codes:codes[name]
       const item=result({type:station,operator,line,name,pref})
       unique.set(item.key,item)
     }
   }
 }
 company('とよたおいでんバス',['おいでんバス'])
 for(const stop of transportRoutes()){
   const item=result(stop)
   unique.set(item.key,item)
 }
 let order=0
 for(const item of unique.values())item.order=order++
 catalog=unique
 return catalog
}

// Only the public catalog is cached. Unsaved and saved rows belong to this dialog alone.
export function stopIndex(rows){
 const all=stopCatalog()
 const own=rows.map((item,i)=>result(item,i)).filter(item=>item.name)
 const present=new Set(own.map(item=>item.key))
 for(const item of own){
   const match=all.get(item.key)
   if(match){
     if(!item.pref)item.pref=match.pref
     item.order=match.order
     item.routeLabel=match.line
     item.companyLabel=match.operator
     item.terms+=' '+match.terms
   }
 }
 return [...own,...Array.from(all.values()).filter(item=>!present.has(item.key))]
}
export function findStops(index,query,filter='all'){
 const words=norm(query).split(/\s+/).filter(Boolean)
 const exact=[],prefix=[],other=[]
 for(const item of index){
   if(filter==='entered'?item.row===null:filter!=='all'&&filter!==item.type)continue
   if(!words.every(word=>item.terms.includes(word)))continue
   if(words.some(word=>word===item.stem||word===norm(item.name)))exact.push(item)
   else if(words.some(word=>item.stem.startsWith(word)))prefix.push(item)
   else other.push(item)
 }
 return exact.concat(prefix,other)
}


export function defaultPrefecture(address={}){
 const pref=address?.same?address.homePref:address?.pref||address?.homePref
 return prefectures.indexOf(pref)+1||23
}
const regionFor=pref=>regions.findIndex(([,ids])=>ids.includes(pref))

// Keep the regional directory local. When picking the other end of an
// existing rail service, include its stations beyond the prefecture border.
export function localRoutes(index,mode,ids,query='',service){
 const same=x=>service?.line&&(x.companyLabel??x.operator)===service.operator&&(x.routeLabel??x.line)===service.line
 const expand=service&&isRail(mode)&&index.some(x=>x.mode===mode&&ids.includes(x.pref)&&same(x))
 const local=index.filter(x=>x.mode===mode&&(ids.includes(x.pref)||expand&&same(x)))
 if(!query)local.sort((a,b)=>a.order-b.order)
 const groups=new Map()
 for(const item of findStops(local,query)){
   const operator=item.companyLabel??item.operator,line=item.routeLabel??item.line
   const key=JSON.stringify([operator,line])
   if(!groups.has(key))groups.set(key,{operator,line,items:[]})
   groups.get(key).items.push(item)
 }
 return [...groups.values()]
}

// Split after filtering by location. A shared operator may run the same
// line in several prefectures, with different stations in each one.
export function railCompanyPages(index,mode,ids,query='',service){
 const pages=new Map()
 for(const route of localRoutes(index,mode,ids,query,service)){
   const {operator,items}=route
   if(!pages.has(operator))pages.set(operator,{operator,routes:[],count:0})
   const page=pages.get(operator)
   page.routes.push(route)
   page.count+=items.length
 }
 return [...pages.values()]
}

// The access method on a nearby stop (e.g. walking to a station) is not
// the vehicle on the journey itself. Use the selected service instead.
export function endpointValues(item,current={}){
 let operator=transportOperator(item.companyLabel||item.operator),line=item.routeLabel||item.line||''
 if(item.mode===2||item.type===bus)({operator,line}=busService(operator,line))
 let by=['電車','電車','バス','飛行機','船','新幹線'][item.mode]
 if(item.type===station){
   if(line.includes('新幹線'))by='新幹線'
   else if(/地下鉄|メトロ/.test(operator+line)||operator==='名古屋市交通局'||
      operator==='Osaka Metro'&&line!=='南港ポートタウン線'||
      operator==='東京都交通局'&&line.startsWith('都営'))by='地下鉄'
 }else if(item.mode<0)by='その他'
 // Standalone ports and airports have no operator. Keep a flight/sailing
 // already chosen at the other end; never transfer a different mode's details.
 if(!operator&&!line&&current.by===by)return {by,operator:current.operator||'',line:current.line||''}
 return {operator,line,by}
}
export function endpointMode(endpoint){
 if(!endpoint)return 0
 if(['電車','普通電車','地下鉄'].includes(endpoint.by))return jrOperators.has(norm(endpoint.operator))?1:0
 return ({バス:2,飛行機:3,船:4,新幹線:5})[endpoint.by]??0
}
// Prefer the other endpoint's operator and route, without hiding alternatives.
export function preferredCompany(pages,endpoint,previous){
 if(previous&&previous!==endpoint?.operator){
   const i=pages.findIndex(p=>p.operator===previous)
   if(i>=0&&!pages[i].routes.some(r=>r.operator===endpoint?.operator))return i
 }
 if(!endpoint?.operator)return 0
 const idx=pages.findIndex(p=>p.operator===endpoint.operator||p.routes.some(r=>r.operator===endpoint.operator))
 if(idx<0)return 0
 const routes=pages[idx].routes
 const i=routes.findIndex(r=>r.operator===endpoint.operator&&r.line===endpoint.line)
 if(i>0)routes.unshift(...routes.splice(i,1))
 return idx
}

export function companyTabsHTML(pages){
 return pages.map(({operator,children},i)=>{
   const arrow=children?icon('chevron-right',15):''
   const button=`<button type="button" role="tab" data-company="${i}" id="eg-company-${i}" aria-controls="eg-stop-routes"${children?' aria-expanded="false"':''}>${h(operator)}${arrow}</button>`
   if(!children)return button
   return button+children.map((child,j)=>`<button type="button" role="tab" data-company="${i}" data-child="${j}" id="eg-company-${i}-${j}" aria-controls="eg-stop-routes" hidden>${child.brand?`<span>${h(child.operator)}<small style="display:block">${h(child.brand)}</small></span>`:h(child.operator)}<small aria-hidden="true">${child.routes.length}</small></button>`).join('')
 }).join('')
}

// Collapsing a city hides only the shortcuts. Keep the chosen service, page
// and stop selection until the user actually changes companies.
export function activateCompanyTab(tabs,parent,i,{child,cityChoice,reselect}){
 const children=parent?.children
 const button=tabs.querySelector(`[data-company="${i}"]`)
 const toggle=!!children&&reselect&&child==null
 const expanded=!!children&&(!toggle||button.getAttribute('aria-expanded')!=='true')
 const current=children?(children[child]||children.find(x=>x.operator===cityChoice)||children[0]):parent
 let active=button
 for(const tab of tabs.children){
   const same=Number(tab.dataset.company)===i
   const nested=tab.dataset.child!=null
   if(nested)tab.hidden=!(same&&expanded)
   if(tab.hasAttribute('aria-expanded'))tab.setAttribute('aria-expanded',String(!!(same&&expanded)))
   const on=same&&(expanded?children[tab.dataset.child]===current:!nested)
   tab.setAttribute('aria-selected',String(on))
   tab.tabIndex=on?0:-1
   if(on)active=tab
 }
 return {current,active,button,expanded,toggle}
}

function destinationTabs(destinations){
 return `<div class="eg-destinations" role="group" aria-label="反映先">
   <span>反映先</span>${Object.entries(destinations).map(([key,{title}])=>
     `<button type="button" data-destination="${key}" aria-pressed="${key==='stops'}">${h(title)}</button>`).join('')}
 </div>`
}
const sectionPicker=`<div class="eg-section-picker">
 <label class="input-group"><span class="input-group-text">区間</span><select class="form-select" data-section-index aria-label="反映する区間"></select></label>
 <div role="group" aria-label="反映する地点"><button type="button" data-point="from">出発地</button><button type="button" data-point="to">到着地</button></div>
</div>`

export function openStopSearch({modal,rows,address,capacity,add,focusRow,endpoint,destinations,routeTarget,initialDestination}){
 let mode=endpointMode(endpoint),pref=endpoint?.pref||defaultPrefecture(address),region=regionFor(pref)
 const index=stopIndex(rows),stopChoices=new Map()
 const nearest={capacity,add}
 let chosen=stopChoices,destination='stops'
 const selected=()=>[...chosen.values()]
 const identity=item=>isRail(item.mode)?item.key:item.pref+'|'+item.key
 const own=index.filter(item=>item.row!==null)
 const registered=item=>own.find(x=>x.key===item.key&&(!x.pref||x.pref===item.pref))
 const allIds=prefectures.map((_,i)=>i+1)
 const pageSize=16
 let request=0,groups=[],page=0,scope='',timer
 const searchField=`<label class="eg-key-search">${icon('search',17)}<input id="eg-directory-keyword" type="search" autocomplete="off" aria-label="交通機関のキーワード"${endpoint?'':' hidden'}></label>`
 const nearby=own.length?`<label class="input-group eg-recent"><span class="input-group-text">最寄り</span>
   <select class="form-select" aria-label="最寄り交通機関から選択" data-nearby><option value="">入力済みから選択</option>
   ${own.map((x,i)=>`<option value="${i}">${h([x.name,x.operator,x.line].filter(Boolean).join('　'))}</option>`).join('')}</select></label>`:''
 const title=endpoint?endpoint.label+'を検索　'+endpoint.title:'最寄り交通機関を検索'
 modal(title,`<div class="eg-stop-finder${endpoint?' eg-endpoint-finder':''}">
   ${destinations?destinationTabs(destinations):''}
   <div class="jf-tabs" role="group" aria-label="交通手段">
     ${modeOrder.map(i=>`<button type="button" data-mode="${i}">${modes[i]}</button>`).join('')}
   </div>
   ${endpoint||destinations?`<div class="eg-endpoint-search"${endpoint?'':' hidden'}>${destinations?sectionPicker:''}${endpoint?searchField:''}${nearby}</div>`:''}
   <div class="jf-geo">
     <div class="eg-stop-nav">
       <div class="eg-nav-title">都道府県</div>
       <div class="jf-regions jf-location-nav" role="group" aria-label="地方・都道府県"></div>
     </div>
     <div class="eg-stop-nav eg-company-nav">
       <div class="eg-nav-title"><span data-company-title></span><span data-company-count></span></div>
       <div class="eg-rail-tabs" role="tablist" aria-orientation="vertical" aria-label="鉄道会社" hidden></div>
       <p class="eg-company-message"></p>
     </div>
     <div class="jf-place">
       <div class="eg-network" hidden>
         <label class="input-group eg-source"><span class="input-group-text">表示</span><select class="form-select" aria-label="検索対象" data-source></select></label>
         <label><input type="checkbox" data-wide>全都道府県</label>
         <button type="button" data-keyword${endpoint?' hidden':''} aria-expanded="false" aria-controls="eg-directory-keyword">${icon('search',15)}絞り込み</button>
         <button type="button" data-manual aria-expanded="false">手入力</button>
         ${endpoint?'':searchField}
       </div>
       <div class="jf-places" id="eg-stop-routes" role="region" aria-label="地域の路線" tabindex="0"></div>
     </div>
   </div>
   <div class="jf-selection">
     <div class="jf-selected"></div><button type="button" data-clear>この項目をクリア</button>
   </div>
   <div class="jf-footer">
     <button type="button" class="jf-reset" data-reset>${icon('rotate-ccw',16)}リセット</button>
     <span class="jf-preview" role="status"></span>
     <button type="button" class="btn btn-outline-primary" data-act="close">キャンセル</button>
     <button type="button" class="btn btn-primary" data-apply disabled>${endpoint?endpoint.label+'に設定':icon('plus',17)+'表に追加'}</button>
   </div>
 </div>`,true)
 const dialog=document.querySelector('#dialog')
 dialog.classList.add('jf-dialog','bs17','eg-stop-dialog')
 const panel=dialog.querySelector('.eg-stop-finder')
 const get=sel=>panel.querySelector(sel)
 const input=get('#eg-directory-keyword'),keyword=get('[data-keyword]')
 const list=get('.jf-places'),nav=get('.jf-regions'),apply=get('[data-apply]')
 const filters=get('.eg-network'),source=get('[data-source]'),wide=get('[data-wide]')
 const tabs=get('.eg-rail-tabs'),visited=new Map()
 const companyNav=get('.eg-company-nav'),companyTitle=get('[data-company-title]')
 const companyCount=get('[data-company-count]'),companyMessage=get('.eg-company-message')
 const cityChoices=new Map()
 let companyPages=[],activeCompany=-1,directoryPage
 const companyArea=()=>mode+':'+selectedArea().join(',')
 const manual=get('[data-manual]')
 const editing=()=>manual.getAttribute('aria-expanded')==='true'
 const selectedArea=()=>wide.checked&&!isRail(mode)?allIds:pref?[pref]:regions[region][1]
 const section=get('[data-section-index]')
 if(section)section.onchange=()=>changeDestination(destination,Number(section.value))
 function changeDestination(kind,index,point){
   const target=destinations[kind]
   const switching=destination!==kind
   if(switching){
     destination=kind
     for(const b of panel.querySelectorAll('[data-destination]'))b.setAttribute('aria-pressed',String(b.dataset.destination===kind))
     section.innerHTML=(target.options||[]).map(({label},i)=>`<option value="${i}">${h(label)}</option>`).join('')
   }
   const wasEndpoint=!!endpoint
   if(kind==='stops'){
     endpoint=null
     add=nearest.add
     capacity=nearest.capacity
     chosen=stopChoices
   }else{
     if(index!=null)target.index=index
     section.value=String(target.index)
     const key=point||target.options[target.index].key
     for(const b of panel.querySelectorAll('[data-point]'))b.setAttribute('aria-pressed',String(b.dataset.point===key))
     const targetRow=routeTarget(kind,target.index,key)
     endpoint=targetRow.endpoint
     add=targetRow.add
     capacity=1
     if(!wasEndpoint)chosen=stopChoices.size===1?new Map(stopChoices):new Map()
   }
   apply.innerHTML=endpoint?endpoint.label+'に設定':icon('plus',17)+'表に追加'
   if(wasEndpoint===!!endpoint){
     if(editing())get('.eg-manual p').textContent=manualHint()
     else if(endpoint&&!chosen.size){
       if(endpoint.by)mode=endpointMode(endpoint)
       if(endpoint.pref){pref=endpoint.pref;region=regionFor(pref)}
       if(isRail(mode))wide.checked=false
       visited.delete(companyArea())
       return render()
     }
     return update()
   }
   panel.classList.toggle('eg-endpoint-finder',!!endpoint)
   const tools=get('.eg-endpoint-search'),search=input.closest('label')
   tools.hidden=!endpoint
   if(endpoint)get('.eg-section-picker').after(search)
   else filters.append(search)
   keyword.hidden=!!endpoint
   // The nearest-rail view has no keyword field. Never leave a hidden filter active.
   if(!endpoint&&isRail(mode))input.value=''
   input.hidden=!endpoint&&!input.value
   keyword.setAttribute('aria-expanded',String(!input.hidden))
   if(endpoint&&!chosen.size&&!input.value&&!editing()&&endpoint.by){
     mode=endpointMode(endpoint)
     if(isRail(mode))wide.checked=false
     if(endpoint.pref){pref=endpoint.pref;region=regionFor(pref);wide.checked=false}
     visited.delete(companyArea())
   }
   get('[data-clear]').textContent=endpoint?'選択を解除':'この項目をクリア'
   // Retain a partially typed manual stop when changing where it will go.
   if(editing()){
     get('[data-custom]').textContent=endpoint?'この内容を選択':'選択に追加'
     get('.eg-manual p').textContent=manualHint()
     return update()
   }
   update()
   render()
 }
 let visible=[]
 function update(){
   const n=chosen.size
   apply.disabled=!n
   if(endpoint){
     const item=selected()[0],details=item&&endpointValues(item,endpoint)
     const recent=get('[data-nearby]')
     if(recent)recent.value=item?.row!=null?String(own.indexOf(item)):''
     get('.jf-preview').textContent=item?'1件選択中':'1件選択'
     const preview=get('.jf-selected')
     preview.replaceChildren()
     if(item){
       const place=placeTypes[item.mode]
       for(const [label,value] of [['交通事業者',details.operator],['路線',details.line],[endpoint.label+(place?'（'+place+'）':''),item.name]]){
         const part=document.createElement('span'),caption=document.createElement('small')
         caption.textContent=label
         part.append(caption,value||'未設定')
         preview.append(part)
       }
     }else if(mode===2&&endpoint.label==='到着地'&&!editing())preview.textContent='バス停名を押すと、交通事業者・路線・到着地を表に反映します。'
     else preview.textContent=endpoint.label+'に設定する駅・バス停・空港・港を1つ選択してください。'
     get('[data-clear]').disabled=!item
     get('[data-clear]').textContent='選択を解除'
   }else{
     get('.jf-preview').innerHTML=capacity?`選択中 <strong>${n}</strong> / ${capacity} 件`:'登録上限に達しています'
     get('.jf-selected').innerHTML=!n?'選択なし':selected().map((item,i)=>`<button type="button" data-remove="${i}" aria-label="${h([item.line,item.name].filter(Boolean).join(' '))}の選択を解除">${h(item.name)}${icon('x',14)}</button>`).join('')
     get('[data-clear]').disabled=!selected().some(item=>item.mode===mode)
   }
   for(const box of list.querySelectorAll('.jf-check input')){
     box.checked=chosen.has(identity(visible[Number(box.value)]))
     box.disabled=!endpoint&&n>=capacity&&!box.checked
   }
   for(const tab of panel.querySelectorAll('[data-mode]')){
     const i=Number(tab.dataset.mode),count=selected().filter(item=>item.mode===i).length
     tab.setAttribute('aria-pressed',String(i===mode))
     tab.innerHTML=modes[i]+(!endpoint&&count?` <b>${count}</b>`:'')
   }
 }
 function sidebar(){
   const top=nav.scrollTop
   nav.innerHTML=regions.map(([name,ids],r)=>{
     const open=r===region
     return `<button type="button" data-region="${r}" aria-pressed="${open&&!wide.checked}"${ids.length>1?` aria-expanded="${open}"`:''}>${name}${ids.length>1?icon(open?'chevron-down':'chevron-right',15):''}</button>`+
       (open&&ids.length>1?`<div class="eg-stop-prefs">${ids.map(id=>`<button type="button" data-pref="${id}" aria-pressed="${!wide.checked&&pref===id}">${prefectures[id-1]}</button>`).join('')}</div>`:'')
   }).join('')
   nav.scrollTop=top
   nav.querySelector('[data-pref][aria-pressed=true],[data-region][aria-pressed=true]:not([aria-expanded])')?.scrollIntoView({block:'nearest'})
 }
 function stop(item){
   if(!endpoint&&item.row!==null)return `<button type="button" class="eg-stop-present" data-row="${item.row}"><span>${h(item.name)}</span><small>№${item.row+1} を表示</small></button>`
   const i=visible.push(item)-1
   const accessible=[item.routeLabel||item.line,item.name].filter(Boolean).join(' ')
   return `<label class="jf-check"><input ${endpoint?'type="radio" name="eg-endpoint"':'type="checkbox"'} value="${i}" aria-label="${h(accessible)}"><span>${h(item.name)}</span></label>`
 }
 const manualHint=()=>`一覧にない路線や${placeTypes[mode]}も登録できます。選択後に「${endpoint?endpoint.label+'に設定':'表に追加'}」を押してください。`
 function manualForm(){
   update()
   const unit=placeTypes[mode]
   list.innerHTML=`<div class="eg-manual">
     <h3>${modes[mode]}を手入力</h3>
     <p>${manualHint()}</p>
     <label>都道府県<select data-custom-pref>${prefectures.map((name,i)=>`<option value="${i+1}"${i+1===(pref||regions[region][1][0])?' selected':''}>${name}</option>`).join('')}</select></label>
     <label>交通事業者<input data-custom-op maxlength="150"></label>
     <label>路線名<input data-custom-line maxlength="150"></label>
     <label>${unit}名（必須）<input data-custom-name maxlength="150" aria-required="true"></label>
     <div role="status"></div>
     <button type="button" class="btn btn-primary" data-custom>${endpoint?'この内容を選択':'選択に追加'}</button>
   </div>`
   list.scrollTop=0
   get('[data-custom-op]').focus()
 }
 function selectManual(){
   const name=get('[data-custom-name]'),msg=get('.eg-manual [role=status]')
   const entry=result({type:unitTypes[mode],pref:Number(get('[data-custom-pref]').value),
     name:name.value.trim(),operator:get('[data-custom-op]').value.trim(),line:get('[data-custom-line]').value.trim()})
   if(!entry.name){name.focus();msg.textContent=placeTypes[mode]+'名を入力してください。';return}
   if(endpoint){
     choose(entry)
     msg.textContent=entry.name+' を選択しました。'
     return
   }
   if(chosen.has(identity(entry))||registered(entry)){msg.textContent='すでに選択中または入力済みです。';return}
   if(chosen.size>=capacity){msg.textContent='登録上限に達しています。';return}
   chosen.set(identity(entry),entry)
   msg.textContent=entry.name+' を選択しました。続けて入力できます。'
   name.value=''
   name.focus()
   update()
 }
 async function directory(token){
   const ids=selectedArea()
   const service=endpoint&&mode===endpointMode(endpoint)&&mode!==2?endpoint:null
   const key=JSON.stringify([mode,ids,service?.operator,service?.line])
   const active=()=>token===request&&panel.isConnected&&dialog.open
   if(scope!==key){
     source.disabled=true
     source.innerHTML=mode===2?'<option value="">すべての資料</option><option value="gtfs">GTFS</option><option value="mlit">国交省 2022</option>':
       `<option value="">路線と施設</option><option value="routes">路線のみ</option><option value="places">${placeTypes[mode]}のみ</option>`
     list.innerHTML='<p class="eg-stop-empty" role="status">交通機関を読み込んでいます…</p>'
     scope=''
     try{
       const data=await loadDirectory(mode,ids,active,done=>{
         if(active()&&ids.length>1)list.firstElementChild.textContent=`交通機関を読み込んでいます… ${done} / ${ids.length}`
       },service)
       if(!active())return
       const extra=index.filter(x=>x.mode===mode&&ids.includes(x.pref)&&(x.row!==null||mode===2))
       groups=data.concat(extraRoutes(extra))
       scope=key
     }catch{
       if(!active())return
       companyMessage.textContent='読み込みエラー'
       list.innerHTML='<div class="eg-stop-empty" role="alert">データを読み込めませんでした。<p><button type="button" class="btn btn-outline-primary" data-retry>再読み込み</button></p></div>'
       return
     }
   }
   source.disabled=false
   const pages=transportCompanyPages(groups,mode,input.value,source.value)
   showCompanies(mode===2?withMunicipalBusMenus(pages,ids.length>1):pages)
 }
 function renderDirectory(current){
   directoryPage=current
   const ids=selectedArea(),routes=current?.routes??[],q=input.value.trim()
   const place=wide.checked?'全都道府県':pref?prefectures[pref-1]:regions[region][0]
   const company=[current?.city,current?.operator].filter(Boolean).map(name=>`${icon('chevron-right',15)}<strong>${h(name)}</strong>`).join('')
   visible=[]
   const pages=Math.ceil(routes.length/pageSize)
   page=Math.max(0,Math.min(page,pages-1))
   const offset=page*pageSize
   const count=current?.count??0
   const note=current?.unverified?'運行会社を確認できない路線です。会社名はここで入力するか、あとで表に記入できます。':
      mode===2&&current?.city?'収録路線の全停留所を表示します。市区町村外の停留所や変更前の路線を含みます。':
      mode===2?'国交省（2022年）と公開GTFSを収録。廃止・変更前の路線を含みます。':
      mode===3?'国内線を掲載。空港のみの登録もできます。季節便・運休便を含みます。':'港湾・漁港も単独で登録できます。旅客船が発着しない港を含みます。'
   const pager=pages<2?'':`<div class="eg-stop-pages">
      <button type="button" data-page="${page-1}"${page===0?' disabled':''} aria-label="前のページ">${icon('chevron-left',16)}</button>
      <span>${page+1} / ${pages.toLocaleString('ja-JP')}</span>
      <button type="button" data-page="${page+1}"${page+1>=pages?' disabled':''} aria-label="次のページ">${icon('chevron-right',16)}</button></div>`
   const carrierField=current?.unverified?`<label class="input-group mb-2"><span class="input-group-text">交通事業者</span>
     <input class="form-control" data-carrier maxlength="150" placeholder="運行会社名を入力（任意）" autocomplete="off"></label>`:''
   const entries=routes.slice(offset,offset+pageSize).map((g,i)=>{
     const open=i===0||routes.length<=2||q&&g.stops.length<20
     const label=g.directory?'':g.line
     const detail=current.unverified?g.publisher:current.isBrand?g.operator:g.brand
     const info=[ids.length>1&&prefectures[g.pref-1],g.stops.some(s=>s.pref)?'他県を含む':'',detail,g.tag].filter(Boolean).join(' ・ ')
     const items=g.stops.map(s=>{
       const operator=mode!==2||current.isBrand?g.operator:g.unverified?'':current.operator
       const item=result({type:unitTypes[mode],name:s.name,pref:s.pref||g.pref,operator,line:label})
       return stop(endpoint?item:registered(item)||item)
     })
     return `<details class="eg-stop-line"${open?' open':''}>
       <summary>${icon('chevron-right',16)}<strong>${h(g.line||'路線名未設定')}</strong><span>${h(info)}</span><small>${items.length}件</small></summary>
       <div class="jf-options">${items.join('')}</div></details>`
   }).join('')
   list.innerHTML=`<div class="eg-stop-head"><h3 class="eg-rail-title">${place}の${modes[mode]}${company}</h3>
     <span role="status">${routes.length&&!current.directory?routes.length.toLocaleString('ja-JP')+'路線・':''}${count.toLocaleString('ja-JP')}件${pages>1?`（${offset+1}〜${Math.min(offset+pageSize,routes.length)}）`:''}</span>${pager}</div>
     <p class="eg-stop-tip">${note} <a href="/transit/credits.html" target="_blank" rel="noopener">収録範囲・出典</a></p>
     ${carrierField}${entries||`<div class="eg-stop-empty"><strong>該当する${placeTypes[mode]}がありません</strong>
       <p>${wide.checked?'検索語や絞り込みを変更してください。':'「全都道府県」にチェックすると、他の地域も探せます。'}<br>未収録の交通機関は「手入力」から登録できます。</p></div>`}`
   list.scrollTop=0
   update()
 }
 function showCompanies(pages){
   companyPages=pages
   companyCount.textContent=pages.length.toLocaleString('ja-JP')
   companyMessage.textContent=pages.length?'':'該当なし'
   tabs.hidden=!pages.length
   tabs.innerHTML=companyTabsHTML(pages)
   tabs.scrollTop=0
   const previous=visited.get(companyArea())
   const q=input.value.trim().replace(/\s+/g,'')
   const city=mode===2&&q?pages.findIndex(p=>p.children&&(
     q.startsWith(p.name)||q.startsWith(prefectures[p.pref-1]+p.name)||
     p.name==='豊田市'&&/^(?:とよた)?おいでんバス$/.test(q))):-1
   if(city>=0)cityChoices.delete(pages[city].operator)
   selectCompany(city>=0?city:preferredCompany(companyPages,endpoint,previous))
 }
 function selectCompany(i,focus=false,child){
   const parent=companyPages[i]
   const cityChoice=cityChoices.get(parent?.operator)
   const {current,toggle,active,button,expanded}=activateCompanyTab(tabs,parent,i,{child,cityChoice,reselect:focus&&activeCompany===i})
   if(parent?.children)cityChoices.set(parent.operator,current.operator)
   if(endpoint&&focus&&!toggle)chosen.clear()
   activeCompany=i
   if(!toggle)page=0
   const place=pref?prefectures[pref-1]:regions[region][0]
   const title=mode===1?'JR在来線':modes[mode]
   const routes=current?.routes??[]
   if(current){
     if(focus||isRail(mode)||(!input.value.trim()&&!source.value))visited.set(companyArea(),parent.operator)
     if(focus)(parent.children&&child==null?button:active).focus({preventScroll:true})
     if(expanded&&child==null)button.scrollIntoView({block:'start',inline:'nearest'})
     else active.scrollIntoView({block:'nearest',inline:'nearest'})
     list.setAttribute('role','tabpanel')
     list.removeAttribute('aria-label')
     list.setAttribute('aria-labelledby',active.id)
   }
   if(toggle)return
   if(!isRail(mode))return renderDirectory(current)
   const emptyHint=input.value.trim()?'検索語や都道府県を変更してください。':mode===0?'JR在来線は「JR」タブから選べます。':
     pref===47?'ゆいレールは「鉄道」タブから選べます。':'ほかの地域や交通手段を選んでください。'
   const name=current?`${icon('chevron-right',15)}<strong>${h(current.operator)}</strong>`:''
   const ids=selectedArea()
   visible=[]
   list.innerHTML=`<div class="eg-stop-head"><h3 class="eg-rail-title">${place}の${title}${name}</h3>
     <span role="status">${routes.length}路線・${current?.count??0}件</span></div>`+
     routes.map(({line,items},j)=>`<details class="eg-stop-line eg-rail-line"${j===0||routes.length<=2?' open':''}>
       <summary>${icon('chevron-right',16)}<strong>${h(line)}</strong><small>${items.some(s=>!ids.includes(s.pref))?'他県を含む ・ ':''}${items.length}駅</small></summary>
       <div class="jf-options">${items.map(stop).join('')}</div></details>`).join('')+
     (routes.length?'':`<div class="eg-stop-empty"><strong>${place}に該当する${title}はありません。</strong>
       <p>${emptyHint}</p></div>`)
   list.scrollTop=0
   update()
 }
 tabs.onkeydown=e=>{
   const buttons=Array.from(tabs.querySelectorAll('button:not([hidden])'))
   const i=buttons.indexOf(e.target),n=buttons.length
   if(i<0)return
   let next
   const expanded=e.target.getAttribute('aria-expanded')
   if(e.key==='ArrowRight'&&expanded==='false'||e.key==='ArrowLeft'&&expanded==='true')next=i
   else if(e.key==='ArrowLeft'&&e.target.dataset.child!=null)next=i-Number(e.target.dataset.child)-1
   else if(e.key==='ArrowDown'||e.key==='ArrowRight')next=(i+1)%n
   else if(e.key==='ArrowUp'||e.key==='ArrowLeft')next=(i+n-1)%n
   else if(e.key==='Home')next=0
   else if(e.key==='End')next=n-1
   else return
   e.preventDefault()
   const nextTab=buttons[next].dataset
   selectCompany(Number(nextTab.company),true,nextTab.child)
 }
 function show(){
   clearTimeout(timer)
   const token=++request
   visible=[]
   list.setAttribute('role','region')
   list.setAttribute('aria-label','地域の路線')
   list.removeAttribute('aria-labelledby')
   filters.hidden=isRail(mode)
   companyNav.hidden=editing()
   companyTitle.textContent=companyTypes[mode]
   tabs.setAttribute('aria-label',companyTypes[mode])
   companyCount.textContent=''
   companyMessage.textContent='読み込み中…'
   input.placeholder=mode===2?'地名・バス会社・路線・バス停で絞り込み':`${placeTypes[mode]}名・事業者名・路線名で絞り込み`
   if(!filters.hidden){
     tabs.hidden=true
     keyword.disabled=input.disabled=editing()
     list.innerHTML=''
     if(editing())return manualForm()
     update()
     return directory(token)
   }
   input.disabled=false
   showCompanies(railCompanyPages(index,mode,selectedArea(),input.value.trim(),endpoint))
 }
 function render(){
   sidebar()
   show()
 }
 input.oninput=()=>{
   page=0
   clearTimeout(timer)
   timer=setTimeout(show,130)
 }
 source.onchange=()=>{page=0;show()}
 wide.onchange=()=>{page=0;render()}
 function choose(item,checked=true){
   if(endpoint)chosen.clear()
   if(item){
     if(checked&&chosen.size<capacity)chosen.set(identity(item),item)
     else chosen.delete(identity(item))
   }
   update()
 }
 const recent=get('[data-nearby]')
 if(recent)recent.onchange=()=>choose(recent.value===''?null:own[Number(recent.value)])
 // Resolve optional user-supplied names only in this modal. Do not write
 // them to the shared directory, or carry them across company changes.
 function stopChoice(box){
   const item=visible[Number(box.value)]
   const operator=list.querySelector('[data-carrier]')?.value.trim()
   if(!item||!list.querySelector('[data-carrier]')||chosen.has(identity(item)))return item
   const named=result({...item,operator})
   visible[Number(box.value)]=named
   return named
 }
 // A tap on the bus stop name applies the destination immediately. The
 // radio and keyboard paths retain the preview and explicit confirmation.
 list.onclick=e=>{
   if(mode!==2||endpoint?.label!=='到着地'||!e.target.closest('.jf-check span'))return
   const box=e.target.closest('.jf-check').querySelector('input')
   const item=stopChoice(box)
   if(!item||box.disabled)return
   e.preventDefault()
   dialog.close()
   add([item])
 }
 list.oninput=e=>{
   if(!endpoint||!e.target.matches('[data-carrier]'))return
   const active=list.querySelector('.jf-check input:checked')
   if(!active)return
   chosen.clear()
   choose(stopChoice(active))
 }
 list.onchange=e=>{
   if(!e.target.matches('.jf-check input'))return
   choose(stopChoice(e.target),e.target.checked)
 }
 panel.onclick=e=>{
   const target=e.target.closest('button')
   if(!target)return
   const d=target.dataset
   if('destination' in d){
     if(destination!==d.destination)return changeDestination(d.destination)
     return
   }
   if('point' in d)return changeDestination(destination,Number(section.value),d.point)
   if('company' in d){
     if(target.getAttribute('aria-selected')==='true'&&!target.hasAttribute('aria-expanded'))return
     return selectCompany(Number(d.company),true,d.child)
   }
   if('keyword' in d){
     input.hidden=!input.hidden
     keyword.setAttribute('aria-expanded',String(!input.hidden))
     if(!input.hidden)return input.focus()
     input.value=''
     page=0
     return show()
   }
   if('manual' in d){
     manual.setAttribute('aria-expanded',String(!editing()))
     manual.textContent=editing()?'一覧へ戻る':'手入力'
     wide.disabled=source.disabled=editing()
     return show()
   }
   if('custom' in d)return selectManual()
   if('retry' in d)return show()
   if('page' in d){
     page=Number(d.page)
     renderDirectory(directoryPage)
     list.focus({preventScroll:true})
     return
   }
   if('row' in d){
     dialog.close()
     return focusRow(Number(d.row))
   }
   if(target===apply&&chosen.size&&chosen.size<=capacity){
     dialog.close()
     return add(selected())
   }
   if('remove' in d){
     chosen.delete(identity(selected()[Number(d.remove)]))
     return update()
   }
   if('clear' in d){
     for(const item of chosen.values())if(endpoint||item.mode===mode)chosen.delete(identity(item))
     return update()
   }
   if('reset' in d){
     scope=''
     mode=0
     pref=defaultPrefecture(address)
     region=regionFor(pref)
     chosen.clear()
     stopChoices.clear()
     visited.clear()
     cityChoices.clear()
   }else if('mode' in d)mode=Number(d.mode)
   else if('region' in d){
     region=Number(d.region)
     pref=regions[region][1].length===1?regions[region][1][0]:0
   }else if('pref' in d){
     pref=Number(d.pref)
     region=regionFor(pref)
   }else return
   if(endpoint)chosen.clear()
   page=0
   if(!('mode' in d)||isRail(mode))wide.checked=false
   manual.setAttribute('aria-expanded','false')
   manual.textContent='手入力'
   wide.disabled=source.disabled=false
   if('mode' in d||'reset' in d){
     input.value=''
     input.hidden=!endpoint
     keyword.setAttribute('aria-expanded','false')
   }
   render()
   if(nav.contains(target)||'pref' in d||'region' in d){
     const active=nav.querySelector('button[data-pref][aria-pressed=true]')||nav.querySelector('button[aria-pressed=true]')
     active?.focus({preventScroll:true})
     active?.scrollIntoView({block:'nearest'})
   }
 }
 if(initialDestination)changeDestination(initialDestination)
 else render()
 get(`[data-mode="${mode}"]`).focus({preventScroll:true})
}
