import {prefectures} from './business-model.js'

export const unitTypes=['最寄り駅','最寄り駅','最寄りバス停','最寄り空港','最寄り港','最寄り駅']
const cache=new Map()
const commonNames={
 '東京都':'都営バス 東京都交通局 都バス','横浜市':'横浜市交通局 横浜市営バス','川崎市':'川崎市交通局 川崎市バス',
 '名古屋市':'名古屋市交通局 名古屋市営バス 名古屋市バス','京都市':'京都市交通局 京都市営バス 京都市バス',
 '神戸市':'神戸市交通局 神戸市バス','仙台市':'仙台市交通局 仙台市営バス','西日本鉄道（株）':'西鉄バス',
 '神奈川中央交通（株）':'神奈中バス','岐阜乗合自動車（株）':'岐阜バス','北海道旅客鉄道（株）':'JR北海道'
}
export const fold=x=>String(x??'').normalize('NFKC').toLowerCase()
 .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
 .replace(/[\s・～〜~＝=／/（）()「」‐‑−―\-]/g,'')
// The GTFS agency for these services is the publisher. Resolve the carrier
// by route, not by stop name. Sources and dates are in transit/credits.html.
const oiden='とよたおいでんバス'
const hoei='豊栄交通株式会社',meitetsu='名鉄バス株式会社',owa='株式会社オーワ'
const joint='名鉄バス・豊栄交通'
const oidenOperators=new Map([
 ['藤岡・豊田線（加納経由）',hoei],['藤岡・豊田線（西中山経由）',meitetsu],
 ['小原・豊田線',meitetsu],
 ['旭・豊田線',owa],['旭・足助線',owa],['稲武・足助線',owa],['快速いなぶ',owa],
 ['さなげ・足助線',hoei],['下山・豊田線',hoei],['保見・豊田線',meitetsu],
 ['中心市街地玄関口バス',hoei],['豊田・渋谷線',meitetsu],
 ['土橋・豊田東環状線',joint]
])
const cityAgencies=new Map(['東京都','名古屋市','横浜市','川崎市','京都市','神戸市','仙台市'].map(city=>[city,city+'交通局']))
const sourceCities=new Map([...cityAgencies].map(([city,agency])=>[agency,city]))
const pairId=(op,line)=>op+'|'+line.normalize('NFKC')
const localFeeds=new Map(),carriers=new Map()
function service(brand,operator,lines){
 for(const line of lines){
   const source=brand===oiden?[oiden,line]:['豊田市',brand+line]
   localFeeds.set(pairId(operator,line),source)
   carriers.set(pairId(...source),{operator,line,brand})
 }
}
for(const [line,op] of oidenOperators)service(oiden,op,[line])
service('高岡ふれあいバス',hoei,['路線１'])
service('高岡ふれあいバス',joint,['路線２'])
service('藤岡地域ふじバス',hoei,['三箇線','西市野々線'])
service('藤岡地域ふじバス',owa,['川口・飯野線'])
service('稲武地域どんぐりバス',hoei,['根羽線','押山線'])
service('旭コッキーバス',owa,['生駒線','笹戸浅野線','築羽線','敷島線'])
service('保見地域バス',owa,['広幡・八草コース','広幡・八草・田籾コース','田籾コース'])
service('石野地域バス',owa,['石野交流館コース右回り','石野交流館コース左回り','ささゆりコース','東広瀬団地コース'])
service('足助地域あいま～る',owa,['町内巡回コース',...Array.from('ABDEFGHIJKLM',c=>c+'コース')])
// Municipality-published routes with verified operators (see credits.html).
// Use route-specific keys so that a common line name in another city is not relabelled.
const fuji='株式会社フジエクスプレス',km='株式会社kmモビリティサービス'
const minato=[['ちぃばす',fuji],['お台場レインボーバス',km]]
const tokyoPublisher=new Map([
 ['文京区','日立自動車交通株式会社'],['千代田区','日立自動車交通株式会社'],
 ['中央区','日立自動車交通株式会社'],['北区','日立自動車交通株式会社'],
 ['荒川区','京成バス東京株式会社'],['墨田区','京成バス東京株式会社'],
 ['新宿区','京王バス株式会社'],['大田区','東急バス株式会社']
])
const minatoLines=new Map()
for(const name of ['青山','赤坂','芝','田町','車庫発着便（田町直通ルート）','麻布東','麻布西','芝浦港南','高輪']){
 const line=name.startsWith('車庫')?name:name+'ルート'
 minatoLines.set(pairId(fuji,line),'ちぃばす '+line)
}
for(const line of ['01田町駅東口経由','02芝浦三丁目（田町駅入口）経由']){
 minatoLines.set(pairId(km,line),'お台場レインボーバス '+line)
}
function districtService(op,line){
 if(op==='港区'){
   for(const [brand,operator] of minato){
     if(line.startsWith(brand+' '))return {operator,brand,line:line.slice(brand.length).trim()}
   }
 }
 if(op==='渋谷区'&&line.startsWith('ハチ公バス ')){
   const operator=line.includes('神宮の杜')?fuji:line.includes('夕やけこやけ')?'東急バス株式会社':'京王バス株式会社'
   return {operator,line}
 }
 if(op==='台東区'&&line.includes('めぐりん'))return {operator:line.includes('ぐるーり')?'京成バス東京株式会社':'日立自動車交通株式会社',line}
 if(tokyoPublisher.has(op))return {operator:tokyoPublisher.get(op),line}
 // Routes matched against the Chubu transport bureau's operating company table.
 if(op==='知立市'&&line.startsWith('ミニバス')||op==='春日井市'&&/(東北部|東南部|西環状|南部)線$/.test(line)||
    op==='津島市'&&/^[ABCD]コース/.test(line))return {operator:meitetsu,line}
 if(op==='みよし市'&&line.startsWith('さんさんバス'))return {operator:'愛知つばめ交通株式会社',line}
 if((op==='瀬戸市'||op==='瀬戸市コミュニティバス')&&/^(?:下半田川|上半田川|片草|曽野|岩屋堂|こうはん|上之山|本地)線$/.test(line))return {operator:'瀬戸自動車運送株式会社',line}
 if(op==='豊田市'&&line==='石野地域バス石野交流館コース')return {operator:owa,line}
 if(op==='安城市'&&line.startsWith('あんくるバス')){
   if(/安祥|東部|北部/.test(line))return {operator:'東伸運輸株式会社',line}
   if(/桜井|南部|高棚/.test(line))return {operator:'大興タクシー株式会社',line}
   if(/西部|作野|循環/.test(line))return {operator:meitetsu,line}
 }
 if((op==='西尾市'||op==='愛知県西尾市')&&line.startsWith('六万石くるりんバス')){
   return {operator:/米津|西野町|福地/.test(line)?'名鉄東部交通株式会社':meitetsu,line}
 }
}
export function transitPair(operator='',line=''){
 if([hoei,meitetsu].includes(operator)){
   const shared=localFeeds.get(pairId(joint,line))
   if(shared)return shared
 }
 const published=minatoLines.get(pairId(operator,line))
 if(published)return ['港区',published]
 if(operator==='豊田市'&&line.startsWith(oiden)){
   operator=oiden
   line=line.replace(/^とよたおいでんバス[0-9０-９]*/u,'')
 }
 if(operator===oiden||operator==='おいでんバス'){
   return [oiden,line==='豊田藤岡線'?'藤岡・豊田線（西中山経由）':line]
 }
 return localFeeds.get(pairId(operator,line))||[sourceCities.get(operator)||operator,line]
}
export function busService(operator='',line=''){
 const [feed,route]=transitPair(operator,line)
 const carrier=carriers.get(pairId(feed,route))
 if(carrier?.operator===joint&&[meitetsu,hoei].includes(operator))return {...carrier,operator}
 if(carrier)return carrier
 const district=districtService(feed,route)
 if(district)return district
 if(feed===oiden)return {operator:oiden,line:route,brand:oiden}
 return {operator:cityAgencies.get(feed)||operator,line}
}
const tokens=s=>s.split(/\s+/).map(fold).filter(Boolean)
const formatted=(name,alias='')=>({name,terms:fold(name+' '+alias)})
function group(pref,operator,line,stops,tag,aliases='',directory=false,bus=false){
 const service=bus?busService(operator,line):null
 const other=commonNames[operator]||''
 const alt=line.includes('藤岡・豊田線')?'豊田藤岡線':''
 const terms=[operator,line,aliases,other,alt,prefectures[pref-1],service?.operator,service?.brand,service?.line].map(fold).join(' ')
 return {pref,operator,line,stops,tag,terms,directory,service}
}
// Prefecture-scoped name pools let thousands of routes reuse a stop without
// constructing one object per stop/line combination.
export function unpackBus(id,[names,rows,localities={},publishers={}]){
 const pool=names.map(s=>formatted(s))
 const routes=rows.map(([op,line,indices,tag,terms])=>{
   const g=group(id,op,line,indices.map(i=>pool[i]),tag,terms,false,true)
   if(Object.hasOwn(publishers,op)){
     g.publisher=op
     if(g.service.operator===op)g.unverified=true
   }
   g.cities=[]
   return g
 })
 for(const [city,indices] of Object.entries(localities)){
   const alias=' '+fold(city)+' '+fold(prefectures[id-1]+city)
   for(const index of indices){
     const route=routes[index]
     route.cities.push(city)
     route.terms+=alias
   }
 }
 return routes
}
export function unpackTransport(id,mode,routes,places,service){
 const items=(routes[id]||[]).map(([op,line,names,tag,terms])=>{
   const stops=names.map(s=>formatted(s))
   // The airport/port index is partitioned by prefecture. Only expand
   // the selected service, keeping each remote facility's actual location.
   if(service?.operator===op&&service.line===line){
     for(const [pref,entries] of Object.entries(routes)){
       if(Number(pref)===id)continue
       for(const [carrier,route,other] of entries){
         if(carrier!==op||route!==line)continue
         for(const name of other)if(!stops.some(x=>x.name===name))stops.push({...formatted(name),pref:Number(pref)})
       }
     }
   }
   return group(id,op,line,stops,tag,terms)
 })
 for(const [kind,entries] of Object.entries(places[id]||{})){
   if((mode===3)!==['空港・飛行場','ヘリポート'].includes(kind))continue
   items.push(group(id,'',kind,entries.map(([s,a])=>formatted(s,a)),'施設のみ','',true))
 }
 return items
}
function load(name,convert=x=>x){
 if(!cache.has(name)){
   const request=fetch('/transit/'+name+'.json').then(response=>{
     if(!response.ok)throw new Error('transit data unavailable')
     return response.json()
   }).then(convert).catch(error=>{cache.delete(name);throw error})
   cache.set(name,request)
 }
 return cache.get(name)
}
export async function loadDirectory(mode,ids,active=()=>true,progress=()=>{},service){
 if(mode!==2){
   const [routes,places]=await Promise.all([load(mode===3?'air':'sea'),load('places')])
   return ids.flatMap(id=>unpackTransport(id,mode,routes,places,ids.length===1?service:null))
 }
 let completed=0
 const out=[]
 for(let i=0;i<ids.length&&active();i+=6){
   const chunks=await Promise.all(ids.slice(i,i+6).map(async id=>{
     const data=await load('bus-'+String(id).padStart(2,'0'),raw=>unpackBus(id,raw))
     progress(++completed)
     return data
   }))
   out.push(...chunks.flat())
 }
 return out
}
// Retain original airport access services and locally entered rows. Only this
// dialog's caller has these records. Never write them to the public data cache.
export function extraRoutes(items){
 const groups=new Map()
 for(const x of items){
   const k=JSON.stringify([x.pref,x.operator,x.line,x.row!=null])
   if(!groups.has(k))groups.set(k,group(x.pref,x.operator,x.line,[],x.row==null?'補足':'入力済み',x.operator==='おいでんバス'?'とよたおいでんバス':'',false,x.mode===2))
   groups.get(k).stops.push(formatted(x.name))
 }
 return [...groups.values()]
}
export function searchRoutes(groups,query='',operator='',filter=''){
 const words=tokens(query)
 const matches=[],seen=new Map()
 for(const g of groups){
   if(operator&&operator!==g.operator)continue
   if(filter==='routes'&&g.directory||filter==='places'&&!g.directory)continue
   if(filter==='gtfs'&&!g.tag.startsWith('GTFS')||filter==='mlit'&&g.tag!=='2022')continue
   const left=words.filter(word=>!g.terms.includes(word))
   const hits=left.length?g.stops.filter(s=>left.every(word=>s.terms.includes(word))):g.stops
   if(!hits.length)continue
   const k=g.pref+'|'+(g.service?transitPair(g.operator,g.line):[g.operator,g.line]).join('|')
   let stops=hits
   if(seen.has(k)){
     let previous=seen.get(k)
     if(Array.isArray(previous))previous=new Set(previous.map(s=>s.name))
     stops=hits.filter(s=>!previous.has(s.name))
     if(!stops.length)continue
     for(const s of stops)previous.add(s.name)
     seen.set(k,previous)
   }else seen.set(k,hits)
   const rank=(g.tag==='入力済み'?5:g.directory?(words.length?1:3):g.tag==='2022'?2:g.tag==='補足'?4:0)
   matches.push({...g,stops,key:k,rank})
 }
 return matches.sort((a,b)=>a.rank-b.rank||a.pref-b.pref)
}

// Keep raw source names in the directory for search and pricing only.
// Facility-only entries must never be attributed to an airline or ferry company.
export function transportCompanyPages(groups,mode,query='',filter=''){
 const pages=new Map()
 for(const g of searchRoutes(groups,query,'',filter)){
   const route=mode===2?{...g,...(g.service||busService(g.operator,g.line))}:g
   const name=route.operator
   const company=operatorKey(name)
   const key=g.directory?'places':company?'op:'+company:'other'
   if(!pages.has(key)){
     const operator=g.directory?(mode===3?'空港一覧':'港一覧'):name||'事業者未設定'
     pages.set(key,{operator,routes:[],count:0,directory:g.directory})
   }
   const page=pages.get(key)
   page.routes.push(route)
   page.count+=g.stops.length
 }
 return [...pages.values()].sort((a,b)=>Number(a.directory)-Number(b.directory)||
   b.routes.length-a.routes.length||b.count-a.count||a.operator.localeCompare(b.operator,'ja'))
}

// The city is a second way to browse the same routes. A stop always keeps
// the carrier, line and key used by the company list and the fare lookup.
export function withToyotaBusMenu(pages){
 const routes=new Map()
 for(const page of pages)for(const route of page.routes){
   if(route.pref!==23)continue
   const local=route.publisher==='豊田市'||route.operator==='豊田市'||route.brand
   const intercity=page.operator.startsWith('名鉄バス')&&route.line.includes('豊田市')
   if(!local&&!intercity)continue
   // A historical feed can add obsolete stops to an existing line. Prefer
   // the current feed here. The source selector can still show the 2022 data.
   const key=route.key.normalize('NFKC')
   if(!routes.has(key)||routes.get(key).rank>route.rank)routes.set(key,route)
 }
 if(!routes.size)return pages
 const brands=new Map(),companies=new Map()
 function add(map,name,route){
   if(!map.has(name))map.set(name,{operator:name,city:'豊田市',routes:[],count:0})
   const group=map.get(name)
   group.routes.push(route)
   group.count+=route.stops.length
 }
 for(const route of routes.values()){
   const {brand,operator}=route
   if(brand)add(brands,brand,route)
   if(operator==='豊田市')add(brands,'その他の地域バス',route)
   else if(operator===joint){
     add(companies,meitetsu,route)
     add(companies,hoei,route)
   }else add(companies,['名鉄バス','名鉄バス（株）'].includes(operator)?meitetsu:operator,route)
 }
 const main=brands.get(oiden)
 const order=[...oidenOperators.keys()]
 if(main){
   main.routes.sort((a,b)=>order.indexOf(a.line)-order.indexOf(b.line))
   brands.delete(oiden)
 }
 const children=[...(main?[main]:[]),...companies.values(),...brands.values()]
 for(const page of brands.values())page.isBrand=true
 if(main)main.isBrand=true
 const city={operator:'豊田市',routes:[],children}
 const out=pages.filter(p=>p.operator!==city.operator)
 // Keep the city visible near the top in Aichi without changing the default company.
 const pos=out.findIndex(p=>p.directory||p.routes.length<routes.size)
 out.splice(pos<0?out.length:Math.max(1,pos),0,city)
 return out
}


// A place is a navigation shortcut, never a selectable operator. Keep the full
// line (including cross-boundary stops) so the other endpoint can be selected.
const operatorKey=name=>name.replace(/^(?:株式会社|（株）)|(?:株式会社|（株）)$/gu,'').trim()
function busOperators(route){
 if(route.unverified)return []
 if(route.operator===joint)return [meitetsu,hoei]
 const names=route.operator.split('・')
 return names.length>1&&names.every(n=>/株式会社|（株）/.test(n))?names:[route.operator]
}
export function withMunicipalBusMenus(pages,multiPref=false){
 const base=withToyotaBusMenu(pages)
 const toyota=base.find(p=>p.children&&p.operator==='豊田市')
 const cities=new Map()
 function cityFor(pref,name){
   const label=(multiPref?prefectures[pref-1]:'')+name
   if(!cities.has(label)){
     const special=pref===23&&name==='豊田市'&&toyota
     const children=special?toyota.children.filter(x=>x.operator!=='その他の地域バス').map(x=>({...x,city:label})):[]
     const entries=new Map(children.filter(x=>!x.isBrand).map(x=>[operatorKey(x.operator),x]))
     cities.set(label,{operator:label,name,pref,children,entries,routes:[],weight:0,special:!!special})
   }
   return cities.get(label)
 }
 if(toyota)cityFor(23,'豊田市')
 for(const page of pages)for(const g of page.routes){
   for(const name of g.cities||[]){
     const city=cityFor(g.pref,name)
     city.weight++
     if(city.special&&!g.unverified&&(g.publisher==='豊田市'||g.brand||g.operator.startsWith('名鉄バス')&&g.line.includes('豊田市')))continue
     const operators=busOperators(g)
     const own=g.publisher===name
     for(const operator of operators.length?operators:['運行会社未確認']){
       const key=operatorKey(operator)
       let child=city.entries.get(key)
       if(!child){
         child={operator,city:city.operator,routes:[],count:0,unverified:!operators.length}
         city.entries.set(key,child)
         city.children.push(child)
       }
       if(own&&!child.local)child.local=true
       if(g.brand&&own&&!city.special)child.brand=g.brand
       child.routes.push(g)
       child.count+=g.stops.length
     }
   }
 }
 const menus=[]
 for(const {entries,children,operator,name,pref,weight,special} of cities.values()){
   if(!children.length)continue
   if(special)children.sort((a,b)=>Number(!!a.unverified)-Number(!!b.unverified))
   else children.sort((a,b)=>Number(!!a.unverified)-Number(!!b.unverified)||
     Number(!!b.local)-Number(!!a.local)||b.routes.length-a.routes.length||a.operator.localeCompare(b.operator,'ja'))
   for(const child of children){
     if(child.local)child.routes.sort((a,b)=>Number(b.publisher===name)-Number(a.publisher===name))
   }
   menus.push({operator,name,pref,children,weight,routes:[]})
 }
 const locations=new Set(menus.map(m=>m.name))
 const direct=base.filter(p=>!p.children&&!locations.has(p.operator)&&!p.routes.every(g=>g.unverified))
 menus.sort((a,b)=>b.weight-a.weight||a.operator.localeCompare(b.operator,'ja'))
 // Keep the established first company, followed by the location index and
 // the remaining direct company links. Search also accepts prefecture + city.
 return [...direct.slice(0,1),...menus,...direct.slice(1)]
}
