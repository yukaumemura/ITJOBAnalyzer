import {blue,mapBody} from './regions.js'
import {regionByPref,projectPref,overviewPolygons,regionalBorders,seaDividers,insetDividers,labelAnchors} from './japan-layout.js'
import {layers,prefectureMetric} from './atlas-map.js'
import {h,n,I,at,co,ranking} from './firm-common.js'
import {mapBlue,regionNames,municipalStats,cityDrawing,cityGeometry,loadOffices} from './firm-geography.js'
import {facilityFields} from './firm-operations.js'
import {cityLabels,municipalities,labelLimit,placeDrawing,pinInfo,pinMarkup} from './firm-places.js'
export {mapBlue}

const metrics=[['jobs','求人件数'],['sites','事業所・工場数'],...layers.map((name,i)=>[String(i),name])]
const full=[-10,-5,1020,716]
export const focusRegions=new Set(['東北','関東','甲信越','東海','北陸','関西','中国','四国','九州'])
export const inRegion=(id,region)=>!region||regionByPref.get(id)===region
function regionLabel(name,x,y){
 const common=`x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" stroke="white" stroke-width="6" paint-order="stroke"`
 if(!focusRegions.has(name)){
  const id=name==='北海道'?'01':'47'
  return `<g class="fm-region" data-fm-open="${id}" tabindex="0" role="button" aria-label="${name}の市区町村別求人" pointer-events="all">
   <rect x="${x-52}" y="${y-19}" width="104" height="65" rx="8" fill="white" stroke="none"/>
   <text ${common} fill="#1754b4">${name}</text><text x="${x}" y="${y+33}" text-anchor="middle" stroke="none" font-size="22" fill="#135ac8" data-fm-count="${id}"></text></g>`
 }
 const width=name.length*26+14
 return `<g class="fm-region" data-fm-region="${name}" tabindex="0" role="button" aria-label="${name}地方のみ表示" pointer-events="all">
  <rect x="${x-width/2}" y="${y-20}" width="${width}" height="40" rx="7" stroke="none" fill="transparent"/>
  <text ${common} fill="#1754b4">${name}</text>
  <path d="M${x-width/2+7} ${y+16}h${width-14}" stroke="#1754b4" stroke-width="1.6"/>
 </g>`
}

export function regionFrame(boxes){
 const left=Math.min(...boxes.map(b=>b.x)),top=Math.min(...boxes.map(b=>b.y))
 const width=Math.max(...boxes.map(b=>b.x+b.width))-left
 const height=Math.max(...boxes.map(b=>b.y+b.height))-top
 const pad=Math.max(width,height)*0.07
 return [left-pad,top-pad,width+pad*2,height+pad*2]
}

export function prefStats(c,features,key){
 const groups=new Map()
 for(const j of c.rows){
  if(!groups.has(j.pref))groups.set(j.pref,[])
  groups.get(j.pref).push(j)
 }
 const context={...c,existing:new Set((c.last||c.year||[]).map(j=>j.city+j.company))}
 return features.map(feature=>{
  const id=feature.id,rows=groups.get(id)||[],name=feature.properties.name
  const sites=new Set(rows.map(j=>j.siteId)).size
  const [value,desc]=key==='jobs'?[rows.length,n(rows.length)+'件']:
   key==='sites'?[sites,n(sites)+'拠点']:rows.length?prefectureMetric(context,rows,+key,feature):[null,'データなし']
  return {id,rows,name,value,desc}
 })
}

// The same filtered postings drive the shading, the total and each site's link.
// siteId identifies a company, municipality and facility, even for namesakes.
export function siteTable(c,u,{name,rows}){
 const groups=ranking(rows,j=>j.siteId)
 const title=h(name)+'の事業所・工場一覧'
 const lines=groups.map(([,jobs],i)=>{
  const j=jobs[0],company=co(c,j.company)
  const detail=`<button type="button" class="fm-site" data-fm-site="${h(j.siteId)}" aria-expanded="false" aria-label="${h(company+' '+j.site+'の詳細')}">${h(j.site)}${I('chevron-down',14)}</button>`
  const count=u.link(company+'・'+j.site,jobs,n(jobs.length)+'件')
  return `<tr><th scope="row">${i+1}</th><td>${h(company)}</td><td>${detail}</td><td>${h(at(c,j))}</td><td>${count}</td></tr>`
 }).join('')
 return `<div class="fm-result" role="status"><strong>${title}</strong><span>${n(groups.length)}拠点　求人 ${n(rows.length)}件</span></div>
  <p class="fm-guide">事業所・工場名を押すと行の下に詳細を表示します。求人件数を押すと求人一覧が開きます。</p>
  <div class="az-scroll" role="region" tabindex="0" aria-label="${title}">
   <table aria-label="${title}"><thead><tr>${['№','企業名','事業所・工場名','所在地','求人件数'].map(k=>`<th scope="col">${k}</th>`).join('')}</tr></thead>
   <tbody>${lines||`<tr><td colspan="5">${h(name)}に該当する事業所・工場はありません。</td></tr>`}</tbody></table>
  </div>`
}

export function siteDetail(c,jobs){
 const j=jobs[0],company=co(c,j.company)
 const title=h(company)+'　'+h(j.site)
 const fields=[['企業名',company],['求人件数',n(jobs.length)+'件'],...facilityFields(c,jobs)]
 return `<tr class="fm-detail-row"><td colspan="5"><div class="fm-details">
  <div class="fm-detail-head"><strong>${title}</strong><button type="button" data-fm-close>閉じる ${I('x',14)}</button></div>
  <table aria-label="${title}の詳細情報"><tbody>${fields.map(([label,value])=>`<tr><th scope="row">${h(label)}</th><td>${h(value)}</td></tr>`).join('')}</tbody></table>
  <p class="fm-guide">所在地・施設・交通条件はサンプルデータです。</p>
 </div></td></tr>`
}

// Only replace the detail row. The active map, list and their scroll positions
// are not rebuilt when a facility opens or closes.
export function wireSites(list,c,getRows){
 list.onclick=e=>{
  const button=e.target.closest('[data-fm-site]'),close=e.target.closest('[data-fm-close]')
  if(!button&&!close)return
  const prior=list.querySelector('[data-fm-site][aria-expanded="true"]')
  if(prior){
   prior.setAttribute('aria-expanded','false')
   list.querySelector('.fm-detail-row')?.remove()
   if(close)prior.focus({preventScroll:true})
  }
  if(!button||button===prior)return
  const jobs=getRows().filter(j=>j.siteId===button.dataset.fmSite)
  if(!jobs.length)return
  button.closest('tr').insertAdjacentHTML('afterend',siteDetail(c,jobs))
  button.setAttribute('aria-expanded','true')
 }
}

// Use the very same islands, regional boundaries and callouts as 総合ステータス.
// A region change or explicit zoom changes the frame. Prefecture and site selection never do.
const xy=([lat,lng])=>[Math.round(lng*6400)/100,Math.round(-lat*6400)/100].join(',')
const line=points=>'M'+points.map(xy).join(' ')
export function japanDrawing(features){
 const shapes=features.map(f=>{
  const d=overviewPolygons(f).flatMap(poly=>poly.map(ring=>line(ring.map(p=>projectPref(f.id,...p)))+'Z')).join('')
  return `<path data-fm-pref="${f.id}" d="${d}"><title></title></path>`
 }).join('')
 const borders=[...regionalBorders(features).map(b=>b.points),...seaDividers].map(line).join('')
 const labels=labelAnchors.map(([name,[x,y],[a,b]])=>`
  <path d="M${x} ${y}L${a} ${b}"/><circle cx="${a}" cy="${b}" r="3.5" fill="white"/>
  ${regionLabel(name,x,y)}`).join('')
 return `<svg class="fm-svg" viewBox="${full.join(' ')}" aria-label="都道府県別の分布" stroke-linejoin="round" stroke-linecap="round">
  <g class="fm-shapes" fill-rule="evenodd" stroke-width="1.4">${shapes}</g>
  <g class="fm-overlay" pointer-events="none" fill="none">
   <path d="${insetDividers.map(line).join('')}" stroke="#90add6" stroke-width="2" stroke-dasharray="8 8"/>
   <path d="${borders}" stroke="white" stroke-width="6"/>
   <path d="${borders}" stroke="#243e65" stroke-width="4"/>
   <g stroke="#415d85" stroke-width="1.7" font-size="25" font-weight="800">${labels}</g>
  </g><g class="fm-names"></g><g class="fm-cities"></g><g class="fm-labels"></g><g class="fm-town"></g></svg>`
}

let geometry
function loadGeometry(){
 return geometry??=fetch('./map/jp.json').then(r=>{
  if(!r.ok)throw Error('jp.json')
  return r.json()
 }).then(({features})=>({features,drawing:japanDrawing(features)})).catch(e=>{geometry=null;throw e})
}

export function mountFirmMap(host,c,u){
 let closed=false
 const el=selector=>host.querySelector(selector)
 host.innerHTML=`<div class="mapCard fx-national">
  <div class="fm-head"><strong>${I('map',19)} 地域別求人マップ</strong>
  <label class="az-select"><select aria-label="地図の指標" data-fm-metric>${metrics.map(([id,label])=>`<option value="${id}">${h(label)}</option>`).join('')}</select></label></div>
  <div class="fm-location"><span class="fm-scope" aria-live="polite">地方名を押すと、その地方だけを表示します。</span><button type="button" class="fm-back" hidden>${I('chevron-left',15)} 全国に戻る</button></div>
  <div class="fm-pin-info"></div>${mapBody(true)}<div class="fm-pages"></div></div><div class="fm-table"></div>`
 const pane=el('.map'),metric=el('[data-fm-metric]'),strip=el('.jp-figures')
 pane.textContent='地図を読み込んでいます…'
 pane.setAttribute('aria-label','事業所・工場情報の都道府県別分布')
 metric.value=c.state.mapMetric||'jobs'
 async function init(){
  const {features,drawing}=await loadGeometry()
  if(closed)return
  pane.innerHTML=drawing
  const svg=el('.fm-svg')
  const paths=new Map(Array.from(svg.querySelectorAll('[data-fm-pref]'),p=>[p.dataset.fmPref,p]))
  strip.innerHTML=`<label class="az-select"><select aria-label="都道府県"></select></label><div class="fm-info" aria-live="polite"></div>`
  const select=strip.querySelector('select')
  const links=new Map(),siteTables=new Map()
  const list=el('.fm-table'),back=el('.fm-back'),scope=el('.fm-scope')
  const overlay=el('.fm-overlay'),names=el('.fm-names'),cityLayer=el('.fm-cities'),shapes=el('.fm-shapes')
  const defaultScope=()=>region?region+'地方　都道府県名を押すと市区町村別の求人件数を表示します。':'地方名を押すと、その地方だけを表示します。'
  const labels=el('.fm-labels'),town=el('.fm-town'),pages=el('.fm-pages'),info=el('.fm-pin-info')
  let cityView=null,pending=0,place=null
  let stats,peak,zoom=1,selected,region='',frame=full,nationalView
  function options(){
   select.innerHTML=(region?`<option value="${region}">${region}地方全体</option>`:'')+
    features.filter(f=>inRegion(f.id,region)).map(f=>`<option value="${f.id}">${h(f.properties.name)}</option>`).join('')
  }
  options()
  wireSites(list,c,()=>selected?.rows||[])
  function choose(id){
   const area=!cityView&&region&&id===region
   let item
   if(cityView)item=id===cityView.pref.id?cityView.pref:cityView.cities.find(s=>s.id===id)
   else if(area)item={id,name:region+'地方',rows:stats.flatMap(s=>s.rows)}
   else item=stats.find(s=>s.id===id)
   if(!item)return
   const {name,rows,value,desc}=item
   if(!links.has(id)&&rows.length)links.set(id,u.link(name,rows,'求人を見る（'+n(rows.length)+'件）'))
   if(selected?.id!==id){
    if(!siteTables.has(id))siteTables.set(id,siteTable(c,u,item))
    list.innerHTML=siteTables.get(id)
   }
   selected=item
   select.value=id
   for(const [code,path] of cityView?.paths||paths)path.classList.toggle('fm-selected',code===id)
   const caption=area?n(new Set(rows.map(j=>j.siteId)).size)+'拠点':`<i style="background:${item.fill||mapBlue(value,peak)}"></i>${h(desc)}`
   const open=cityView&&!place&&id!==cityView.pref.id?`<button type="button" class="fm-open" data-fm-place="${id}">拠点地図 ${I('chevron-right',14)}</button>`:!area&&!cityView?`<button type="button" class="fm-open" data-fm-open="${id}">市区町村別 ${I('chevron-right',14)}</button>`:''
   el('.fm-info').innerHTML=`<b>${caption}</b>${rows.length?links.get(id):'<span>該当求人なし</span>'}${open}`
  }
  function legend(max){
   el('.legend').innerHTML=`<div><span>0</span><i>${blue.map(color=>`<em style="background:${color}"></em>`).join('')}</i><span>${h(max)}</span></div>`
  }
  function refresh(preferred=selected?.id){
   c.state.mapMetric=metric.value
   const visible=features.filter(f=>inRegion(f.id,region))
   stats=prefStats(c,visible,metric.value).sort((a,b)=>(b.value??-1)-(a.value??-1))
   peak=stats[0]?.value||0
   const label=metric.selectedOptions[0].textContent
   legend(stats[0]?.desc||'0件')
   for(const {id,name,value,desc} of stats){
    const path=paths.get(id)
    path.setAttribute('fill',mapBlue(value,peak))
    path.setAttribute('stroke',value>0?'#fff':'#c4cee0')
    path.querySelector('title').textContent=name+'　'+label+'　'+desc
   }
   if(!region)for(const id of ['01','47']){
    const count=svg.querySelector(`[data-fm-count="${id}"]`)
    if(count)count.textContent=n(stats.find(s=>s.id===id).rows.length)+'件'
   }
   choose(preferred??stats[0].id)
  }
  function setRegion(next){
   if(next===region||next&&!focusRegions.has(next))return
   pending++
   if(next)nationalView={id:selected.id,zoom,box:svg.getAttribute('viewBox'),name:next}
   region=next
   const boxes=[]
   for(const [id,path] of paths){
    const show=inRegion(id,region)
    path.setAttribute('display',show?'inline':'none')
    if(show&&region)boxes.push(path.getBBox())
   }
   overlay.setAttribute('display',region?'none':'inline')
   pane.classList.toggle('fm-local',!!region)
   if(region){
    const visible=features.filter(f=>inRegion(f.id,region))
    const drawing=regionNames(visible,stats,regionFrame(boxes))
    frame=drawing.frame
    names.innerHTML=drawing.html
   }else{
    frame=full
    names.innerHTML=''
   }
   zoom=region?1:nationalView.zoom
   svg.setAttribute('viewBox',region?frame.join(' '):nationalView.box)
   svg.setAttribute('aria-label',(region?region+'地方':'全国')+'の都道府県別分布')
   back.hidden=!region
   scope.textContent=defaultScope()
   options()
   refresh(region||nationalView.id)
  }
  function backText(text){
   back.innerHTML=I('chevron-left',15)+h(text)
   back.hidden=false
  }
  async function openPref(id,keyboard=false){
   const pref=stats.find(s=>s.id===id)
   if(!pref||cityView)return
   const ticket=++pending
   scope.textContent=pref.name+'の市区町村を読み込んでいます…'
   try{
    const features=await cityGeometry(id)
    if(closed||ticket!==pending)return
    const data=municipalStats(pref,features)
    const anchors=new Map(),content=cityDrawing(id,data.cities,anchors)
    cityView={...data,anchors,page:0,pref:{...pref,value:pref.rows.length,desc:n(pref.rows.length)+'件',fill:'#155acc'},
     previous:{id:selected.id,frame,zoom,box:svg.getAttribute('viewBox')}}
    cityLayer.innerHTML=content
    pageLabels(0)
    cityView.paths=new Map(Array.from(cityLayer.querySelectorAll('[data-fm-city]'),p=>[p.dataset.fmCity,p]))
    for(const layer of [shapes,overlay,names])layer.setAttribute('display','none')
    frame=[0,0,1000,680]
    zoom=1
    svg.setAttribute('viewBox',frame.join(' '))
    svg.setAttribute('aria-label',pref.name+'の市区町村別求人件数')
    pane.classList.add('fm-local')
    metric.value='jobs'
    metric.disabled=true
    legend(n(data.peak)+'件')
    el('.legend').title='市区町村別の求人件数（対数目盛）'
    scope.textContent=cityPrompt()
    backText(region?region+'地方に戻る':'全国に戻る')
    select.setAttribute('aria-label','市区町村')
    select.innerHTML=`<option value="${id}">${h(pref.name)}全体</option>`+municipalities(data).map(s=>
     `<option value="${s.id}">${h(s.name)}（${s.desc}）</option>`).join('')
    choose(id)
    if(keyboard)back.focus({preventScroll:true})
   }catch(error){
    if(!closed&&ticket===pending){
     console.error(error)
     scope.textContent=pref.name+'の地図を読み込めませんでした。もう一度県名を押してください。'
    }
   }
  }
  function cityPrompt(){
   return cityView.pref.name+'　市区町村名を押すと拠点地図を表示します。'+(cityView.missing.length?'（区分不明 '+n(cityView.missing.length)+'件）':'')
  }
  function pageLabels(page){
   const data=cityLabels(cityView,page)
   cityView.page=page
   labels.innerHTML=data.html
   pages.innerHTML=data.nav
  }
  function selectCity(id){
   pending++
   const index=municipalities(cityView).findIndex(s=>s.id===id)
   if(index>=0&&Math.floor(index/labelLimit)!==cityView.page)pageLabels(Math.floor(index/labelLimit))
   scope.textContent=cityPrompt()
   choose(id)
  }
  pages.onclick=e=>{
   const action=e.target.closest('[data-fm-page]')
   if(!action||action.disabled||!cityView||place)return
   pending++
   scope.textContent=cityPrompt()
   pageLabels(cityView.page+Number(action.dataset.fmPage))
   if(zoom!==1){
    zoom=1
    svg.setAttribute('viewBox',frame.join(' '))
   }
  }
  function showPin(index){
   const size=place.sites.length
   place.index=size?(index+size)%size:0
   info.innerHTML=pinInfo(place.sites,place.index)
   const pin=place.pins[place.index]
   if(pin){
    for(const p of place.pins)p.setAttribute('aria-pressed',String(p===pin))
    if(pin!==town.ownerDocument.activeElement)town.append(pin)
    if(zoom>1)adjustZoom()
   }
  }
  info.onclick=e=>{
   const button=e.target.closest('[data-fm-step]')
   if(button&&place)showPin(place.index+Number(button.dataset.fmStep))
  }
  async function openPlace(id,keyboard=false){
   const item=cityView?.cities.find(s=>s.id===id)
   if(!item||place)return
   const ticket=++pending
   scope.textContent=item.name+'の拠点を読み込んでいます…'
   try{
    const offices=item.rows.length?await loadOffices():{}
    if(closed||pending!==ticket)return
    const {sites,shape}=placeDrawing(c,item,offices)
    place={sites,id,zoom,box:svg.getAttribute('viewBox'),previous:selected.id}
    town.innerHTML=shape+sites.map(pinMarkup).join('')
    place.pins=Array.from(town.querySelectorAll('[data-fm-pin]'))
    cityLayer.setAttribute('display','none')
    labels.setAttribute('display','none')
    pages.innerHTML=''
    zoom=1
    svg.setAttribute('viewBox',frame.join(' '))
    svg.setAttribute('aria-label',item.name+'の事業所・工場地図')
    scope.textContent=cityView.pref.name+'　'+item.name+'　'+sites.length+'拠点'
    backText(cityView.pref.name+'に戻る')
    select.disabled=true
    el('.legend').title=''
    el('.legend').innerHTML='<div>サンプルの所在地です。区域内の座標がない拠点は仮位置で表示します。</div>'
    showPin(0)
    choose(id)
    if(keyboard)back.focus({preventScroll:true})
   }catch(error){
    if(!closed&&pending===ticket){
     console.error(error)
     scope.textContent='拠点地図の読み込みに失敗しました。市区町村名をもう一度押してください。'
    }
   }
  }
  function leavePlace(){
   const saved=place
   place=null
   town.innerHTML=''
   info.innerHTML=''
   pageLabels(cityView.page)
   cityLayer.setAttribute('display','inline')
   labels.setAttribute('display','inline')
   zoom=saved.zoom
   svg.setAttribute('viewBox',saved.box)
   svg.setAttribute('aria-label',cityView.pref.name+'の市区町村別求人件数')
   scope.textContent=cityPrompt()
   backText(region?region+'地方に戻る':'全国に戻る')
   select.disabled=false
   legend(n(cityView.peak)+'件')
   el('.legend').title='市区町村別の求人件数（対数目盛）'
   choose(saved.previous)
   svg.querySelector(`[data-fm-place="${saved.id}"]`)?.focus({preventScroll:true})
  }
  function leavePref(){
   pending++
   labels.innerHTML=''
   pages.innerHTML=''
   const {previous,pref}=cityView
   cityView=null
   cityLayer.innerHTML=''
   shapes.setAttribute('display','inline')
   names.setAttribute('display','inline')
   overlay.setAttribute('display',region?'none':'inline')
   pane.classList.toggle('fm-local',!!region)
   frame=previous.frame
   zoom=previous.zoom
   svg.setAttribute('viewBox',previous.box)
   svg.setAttribute('aria-label',(region?region+'地方':'全国')+'の都道府県別分布')
   metric.disabled=false
   metric.value=c.state.mapMetric
   el('.legend').title=''
   scope.textContent=defaultScope()
   backText('全国に戻る')
   back.hidden=!region
   select.setAttribute('aria-label','都道府県')
   options()
   refresh(previous.id)
   svg.querySelector(`[data-fm-open="${pref.id}"]`)?.focus({preventScroll:true})
  }
  metric.onchange=()=>{pending++;scope.textContent=defaultScope();refresh()}
  select.onchange=()=>{
   if(cityView)return selectCity(select.value)
   pending++
   scope.textContent=defaultScope()
   choose(select.value)
  }
  el('.fm-info').onclick=e=>{
   const button=e.target.closest('[data-fm-open],[data-fm-place]')
   if(button?.dataset.fmPlace)return openPlace(button.dataset.fmPlace,true)
   if(button)openPref(button.dataset.fmOpen,true)
  }
  svg.onclick=e=>{
   const target=e.target.closest('[data-fm-open],[data-fm-city],[data-fm-region],[data-fm-pref],[data-fm-place],[data-fm-pin]')
   if(target?.dataset.fmPin!=null)return showPin(Number(target.dataset.fmPin))
   if(target?.dataset.fmPlace)return openPlace(target.dataset.fmPlace)
   if(target?.dataset.fmOpen)return openPref(target.dataset.fmOpen)
   if(target?.dataset.fmCity)selectCity(target.dataset.fmCity)
   else if(target?.dataset.fmRegion)setRegion(target.dataset.fmRegion)
   else if(target?.dataset.fmPref){pending++;scope.textContent=defaultScope();choose(target.dataset.fmPref)}
  }
  svg.onkeydown=e=>{
   if(!['Enter',' '].includes(e.key))return
   const {fmOpen,fmRegion,fmPlace,fmPin}=e.target.dataset
   if(!fmOpen&&!fmRegion&&!fmPlace&&fmPin==null)return
   if(fmPin!=null){e.preventDefault();return showPin(Number(fmPin))}
   if(fmPlace){e.preventDefault();return openPlace(fmPlace,true)}
   e.preventDefault()
   if(fmOpen)return openPref(fmOpen,true)
   setRegion(fmRegion)
   back.focus({preventScroll:true})
  }
  back.onclick=()=>{
   if(place)return leavePlace()
   if(cityView)return leavePref()
   setRegion('')
   svg.querySelector(`[data-fm-region="${nationalView.name}"]`)?.focus({preventScroll:true})
  }
  for(const btn of host.querySelectorAll('[data-map]'))btn.onclick=()=>{
   const action=btn.dataset.map
   zoom=action==='fit'?1:Math.max(1,Math.min(4,zoom*(action==='in'?Math.SQRT2:Math.SQRT1_2)))
   adjustZoom()
  }
  function adjustZoom(){
   if(zoom<=1.001){zoom=1;svg.setAttribute('viewBox',frame.join(' '));return}
   const [left,top,width,height]=frame
   const pin=place?.sites[place.index]
   const b=(place?(pin&&{x:pin.x,y:pin.y-20,width:0,height:0}):(cityView?.paths||paths).get(select.value)?.getBBox())||{x:left,y:top,width,height}
   const w=width/zoom,h=height/zoom
   const x=Math.max(left,Math.min(left+width-w,b.x+(b.width-w)/2))
   const y=Math.max(top,Math.min(top+height-h,b.y+(b.height-h)/2))
   svg.setAttribute('viewBox',[x,y,w,h].join(' '))
  }
  refresh()
 }
 init().catch(e=>{
  if(closed)return
  console.error(e)
  pane.textContent='地図を読み込めませんでした。再読み込みしてください。'
 })
 return ()=>{closed=true}
}
