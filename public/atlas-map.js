import {metrics as m,avg,ratio,lack,ranking,unique,riskRate,dimension,bucket,childcare} from './atlas-model.js'
import {h,n,fmt,select,tools,tiles,table,note,empty,button} from './atlas-charts.js'
import {level} from './atlas-work.js'
import {byId,mix} from './sample-seed.js'

export const layers=['IT求人密度','IT企業分布','工場・工業団地','研究開発施設','業界分布','IT技術需要','IT人材不足','開発炎上','緊急募集','年収','平均残業時間','未経験歓迎求人','交通利便性','通勤時間','新規進出企業','IT教育機関','フリーランス案件','育児支援満足度','教育研修制度充実度','リモートワーク可能求人']
export const modes=[['徒歩',4,0],['自転車',14,0],['原付50cc',23,0],['原付二種',30,0],['自動二輪',35,0],['自動車',32,0],['自動車・高速道路利用',60,10],['電車',45,12],['路線バス',18,10],['企業送迎バス',26,10],['電車とバスの組み合わせ',32,18]]
const limits=[15,30,45,60,90,120]
export const radius=(mode,time)=>Math.max(0,(time-modes[mode][2])*modes[mode][1]/60/1.25)*1000
const cache=new Map()
function read(k){
 if(!cache.has(k))cache.set(k,fetch('./map/'+k+'.json').then(r=>r.json()).catch(e=>{cache.delete(k);throw e}))
 return cache.get(k)
}
export function commuting(){
 return '<div id="az-map-host"></div>'
}
function area(feature){
 // Local planar approximation, subtract any holes, return square kilometres.
 function ring(points){
  const k=111.32**2*Math.cos(points[0][1]*Math.PI/180)
  return Math.abs(points.slice(1).reduce((s,[x,y],i)=>s+x*points[i][1]-y*points[i][0],0)*k/2)
 }
 const g=feature.geometry
 return (g.type==='Polygon'?[g.coordinates]:g.coordinates).reduce((s,r)=>s+ring(r[0])-r.slice(1).reduce((t,p)=>t+ring(p),0),0)
}
function facts(c,rows,idx,area){
 const ids=new Set(rows.map(j=>j.id)),code=(v,k)=>[v,fmt(v,k)]
 const hot=c.alerts.filter(p=>ids.has(p.source)),value=(fn)=>code(ratio(rows,fn),'%')
 const property=fn=>code(unique(rows.filter(fn),j=>j.siteId),'拠点')
 const mode=k=>{const item=ranking(rows,dimension(c,k))[0];return item?[item[1].length,item[0]+' '+item[1].length+'件']:[null,'記載なし']}
 return [
  ()=>area?code(rows.length/area,'件/km²'):code(rows.length,'件'),
  ()=>code(unique(rows,j=>j.company),'社'),()=>property(j=>j.site.includes('工場')),()=>property(j=>m(j).lab),
  ()=>mode('user'),()=>mode('allSkills'),()=>code(lack(rows,c.day),'%'),()=>code(riskRate(rows,c.risk),'%'),
  ()=>c.alertError?[null,'未確認']:code(hot.length,'件'),()=>code(avg(rows,j=>j.salary),'万円'),()=>code(avg(rows,j=>j.overtime),'時間'),
  ()=>value(j=>j.minYears===0),()=>value(j=>m(j).accessibility),()=>code(avg(rows,j=>m(j).minutes),'分'),
  ()=>code(unique(rows.filter(j=>!c.existing.has(j.city+j.company)),j=>j.company),'社'),
  ()=>property(j=>m(j).school),()=>value(j=>m(j).free),()=>code(childcare(rows,c.month),'%'),()=>code(avg(rows,j=>m(j).training),'点'),
  ()=>value(j=>j.work!=='出社')][idx]()
}
export function prefectureMetric(c,rows,idx,feature){
 return facts(c,rows,idx,idx===0?area(feature):0)
}
function officeDetails(c,u,a){
 const first=a[0],label=c.data.name('company',first.company),id=first.company
 const skills=ranking(a,dimension(c,'allSkills')).slice(0,5).map(x=>x[0])
 const max=Math.max(0,...c.alerts.filter(p=>a.some(j=>j.id===p.source)).map(level))
 return `<strong>${h(label)}</strong>　${n(a.length)}件<br>${h(skills.join('・')||'スキル未記載')}<br>人材不足度 ${fmt(lack(a,c.day),'%')} ／ ${max?'緊急度 Lv.'+max:'警報なし'}<br>年収 ${fmt(avg(a,j=>j.salary),'万円')} ／ 残業 ${fmt(avg(a,j=>j.overtime),'時間/月')}<br><button class="az-link" data-act="firmStatus" data-id="${id}">企業詳細へ →</button>　${u.link(label,a,'求人を見る')}`
}
export function mountGeo(host,c,u,commute){
 const state=c.state,idx=+state.layer,mode=+state.mode,limit=+state.limit
 const origin=state.origin||c.data.cities.find(x=>x.id===c.region.city)?.id||c.rows.find(j=>j.city==='23211')?.city||c.rows[0]?.city||c.data.cities[0].id
 const ctl=commute?tools(select('origin','出発地の市区町村',c.data.cities.map(x=>[x.id,c.data.name('pref',x.pref)+x.name]),origin),select('mode','交通手段',modes.map(([x],i)=>[i,x]),mode),select('limit','所要時間',limits.map(x=>[x,x+'分以内']),limit),button('restore','出発地を戻す')):
 tools(select('layer','地図の指標',layers.map((x,i)=>[i,x+'マップ']),idx),button('homeMap','全体に戻す'))
 host.innerHTML=`<section class="card az-card"><h2>${commute?'通勤可能な求人｜等時間圏の試算':'地域別求人マップ'}</h2><p class="az-meta">${h(c.name)}　${h(c.month)}　求人 ${n(c.rows.length)}件　サンプルデータ</p>${ctl}<div class="az-caption"></div><div class="az-map" aria-label="${commute?'等時間圏地図':layers[idx]+'マップ'}"></div><div class="az-below"></div>${note(commute?'地図をタップして出発地点を変更できます。道路距離を直線の1.25倍と仮定し、平均速度と待ち時間から試算します。鉄道・バスの経路、運行の有無、時刻表、渋滞や通行規制は未反映です。':'拡大すると全国から都道府県・市区町村・町丁目・工業団地・企業・拠点・個別求人へ切り替わります。政令指定都市の区で絞り込んだ場合も地図の境界は市単位です。拠点の位置は架空です。密度は簡略境界の概算面積で計算し、境界のない細区分は件数です。教育機関は研修拠点の想定、新規進出は前年同月に同じ市区町村で掲載のなかった企業。緊急募集は求人IDに紐付いた警報のみです。')}</section>`
 const el=host.querySelector('.az-map'),foot=host.querySelector('.az-below'),caption=host.querySelector('.az-caption')
 let map,closed=false,serial=0,observer
 const L=window.L
 async function run(){
 const [jp,offices]=await Promise.all([read('jp'),read('offices')])
 if(closed)return
 const pos=new Map(),byCity=j=>c.data.name('city',j.city)
 for(const j of c.rows){
   const coords=offices[j.city]?.[j.company]
   if(!coords)continue
   const seed=+j.siteId.slice(-1)||0
   pos.set(j,L.latLng(coords[1]+.0013*(seed-2),coords[0]+.0012*(seed-2)))
 }
 if(!pos.size)throw Error('no positions')
 c.existing=new Set(c.last.map(j=>j.city+j.company))
 const all=L.latLngBounds([...pos.values()])
 const basis=L.latLngBounds(Object.values(offices[origin]).map(([x,y])=>[y,x])).getCenter()
 let start=state.point?L.latLng(state.point):basis
 map=L.map(el,{minZoom:3,maxZoom:18,scrollWheelZoom:false,preferCanvas:true,zoomControl:true,attributionControl:true})
 map.attributionControl.setPrefix(false)
 map.attributionControl.addAttribution('Leaflet · 境界出典は集計方法参照')
 L.geoJSON(jp,{interactive:false,style:{fillColor:'#f9fbfe',fillOpacity:1,color:'#a7bdd8',weight:.9}}).addTo(map)
 const overlay=L.layerGroup().addTo(map)
 observer=new ResizeObserver(()=>map?.invalidateSize({pan:false}));observer.observe(el)
 function home(){
   if(commute)map.fitBounds(start.toBounds(Math.max(2000,radius(mode,limit)*2.35)),{animate:false,maxZoom:13})
   else map.fitBounds(all,{padding:[27,27],animate:false,maxZoom:c.region.city?12:9})
 }
 home()
 if(commute){
   function route(){
    overlay.clearLayers()
    const distance=radius(mode,limit)
    const reach=[...pos].filter(([,p])=>start.distanceTo(p)<=distance).sort((a,b)=>start.distanceTo(a[1])-start.distanceTo(b[1])).map(([j])=>j)
    caption.textContent=`出発地点 ${start.lat.toFixed(4)}, ${start.lng.toFixed(4)}　約${modes[mode][1]}km/h・待ち${modes[mode][2]}分　青い円は${limit}分まで（半径${fmt(distance/1000,'km')}）`
    for(const t of limits.filter(t=>t<=limit).reverse())if(radius(mode,t)>0)L.circle(start,{radius:radius(mode,t),color:'#3679eb',weight:1,fillOpacity:.08,interactive:false}).addTo(overlay)
    for(const [,a] of ranking(reach,j=>j.city+j.company)){
     const p=pos.get(a[0])
     L.circleMarker(p,{radius:6,color:'white',fillColor:'#148579',fillOpacity:.94,weight:1}).bindPopup(officeDetails(c,u,a)).addTo(overlay)
    }
    L.circleMarker(start,{radius:8,color:'white',weight:2,fillColor:'#d74736',fillOpacity:1,interactive:false}).addTo(overlay)
    const roles=ranking(reach,j=>j.role)
    foot.innerHTML=tiles([['通勤圏内の企業',unique(reach,j=>j.company)+'社'],['求人数',n(reach.length)+'件'],['職種',roles.length+'種'],['平均提示年収',fmt(avg(reach,j=>j.salary),'万円')]])+
    tools(u.link('通勤'+limit+'分以内',reach,'通勤圏の求人をすべて見る'),...roles.map(([k,r])=>u.link(k,r,k+' '+r.length+'件')))+
    (reach.length?table(['最寄り20件','企業','職種','試算'],reach.slice(0,20).map(j=>[u.link(j.title,[j]),h(c.data.name('company',j.company)),h(j.role),Math.ceil(start.distanceTo(pos.get(j))*1.25/1000/modes[mode][1]*60+modes[mode][2])+'分'])):empty('この範囲に該当する求人はありません。'))
   }
   map.on('click',e=>{start=e.latlng;state.point=[start.lat,start.lng];route()})
   host.querySelector('[data-az=restore]').onclick=()=>{state.point=null;start=basis;home();route()}
   route()
   return
 }
 host.querySelector('[data-az=homeMap]').onclick=home
 async function paint(){
   const tick=++serial,z=map.getZoom(),bounds=map.getBounds().pad(.2),step=[6,8,10,12,14,16,19].findIndex(t=>z<t)
   const names=['都道府県','市区町村','町丁目','工業団地','企業','事業所・工場','個別求人']
   const key=[j=>j.pref,j=>j.city,j=>j.city+m(j).district,j=>j.city+m(j).park,j=>j.city+j.company,j=>j.siteId,j=>j.id][step]
   const labels=[j=>c.data.name('pref',j.pref),byCity,j=>byCity(j)+m(j).district,j=>byCity(j)+m(j).park,j=>c.data.name('company',j.company),j=>j.site,j=>j.title]
   const selected=new Set([...pos].filter(([,p])=>bounds.contains(p)).map(([j])=>key(j)))
   const groups=bucket([...pos.keys()].filter(j=>selected.has(key(j))),key)
   const prefs=[...new Set([...groups.values()].map(a=>a[0].pref))]
   const geo=z<6?jp.features:z<13?(await Promise.all(prefs.map(read))).flatMap(g=>g.features):[]
   if(closed||tick!==serial)return
   overlay.clearLayers()
   const shapes=new Map(geo.map(g=>[g.id,g]))
   const stats=[...groups].map(([k,a])=>[k,a,...facts(c,a,idx,step<=1&&shapes.get(k)?area(shapes.get(k)):0)])
   const peak=Math.max(0,...stats.map(x=>x[2]||0))
   caption.innerHTML=`<b>${names[step]}別</b>　${layers[idx]}　<span class="az-ramp"></span> 少 → 多　最大 ${h(stats.find(x=>x[2]===peak)?.[3]||'—')}`
   if(step>1&&geo.length)L.geoJSON(geo,{interactive:false,style:{fillOpacity:0,weight:.5,color:'#b5c7db'}}).addTo(overlay)
   stats.sort((a,b)=>b[1].length-a[1].length)
   const used=new Map()
   for(const [k,a,v,desc] of stats){
    const j=a[0],label=labels[step](j),value=peak&&v?Math.sqrt(v/peak):0
    let point=L.latLngBounds(a.map(j=>pos.get(j))).getCenter()
    if(step===6){
     const num=used.get(j.siteId)||0;used.set(j.siteId,num+1)
     point=map.layerPointToLatLng(map.latLngToLayerPoint(point).add([Math.cos(num*2.4)*17*Math.sqrt(num),Math.sin(num*2.4)*17*Math.sqrt(num)]))
    }
    const text=h(label)+'　'+h(desc)
    const marker=L.circleMarker(point,{color:'white',fillColor:v==null?'#99a7b8':idx===8||idx===7?'#d95144':'#145fe0',weight:1.4,radius:5+value*13,fillOpacity:.45+value*.5}).bindTooltip(text).addTo(overlay)
    const layer=step<=1&&shapes.has(k)?L.geoJSON(shapes.get(k),{style:{color:'#869fbe',weight:.6,fillColor:'#4088ed',fillOpacity:.06+.68*value}}).bindTooltip(text).addTo(overlay):null
    layer?.bringToBack()
    for(const item of [marker,layer].filter(Boolean)){
     item.bindPopup(()=>{const area=document.createElement('div')
      area.innerHTML=`<b>${text}</b><br>${step>=4?officeDetails(c,u,a):u.link(label,a,n(a.length)+'件の求人を見る')}${step<6?'<br><button class="az-link az-closer">'+names[step+1]+'まで拡大</button>':''}`
      const zoom=area.querySelector('.az-closer')
      if(zoom)zoom.onclick=()=>{map.closePopup();map.setView(point,[6,8,10,12,14,16][step])}
      return area
     },{autoPan:false})
    }
   }
   foot.innerHTML=stats.length?table([names[step]+'（表示範囲の上位10件）',layers[idx],'求人'],stats.slice(0,10).map(([,a,v,desc])=>[h(labels[step](a[0])),h(desc),u.link(labels[step](a[0]),a,n(a.length)+'件')])):empty('この表示範囲に求人はありません。')
 }
 map.on('moveend',()=>paint().catch(fail));await paint()
 }
 function fail(){if(!closed)caption.textContent='地図を読み込めませんでした。再度お試しください。'}
 run().catch(fail)
 return ()=>{closed=true;observer?.disconnect();map?.remove();map=null}
}
