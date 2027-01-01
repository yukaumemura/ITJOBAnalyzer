import {asCommute} from './engineer-model.js'
import {transitPair,busService,loadDirectory} from './transit-directory.js'

// The browser fetches only public route data. No member or endpoint text leaves the form.
const files=new Map()
async function load(file){
 if(!files.has(file)){
   const pending=fetch('/transit/fares/'+file).then(res=>{
     if(!res.ok)throw Error('交通データを読み込めません。')
     if(file.endsWith('.json'))return res.json()
     return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json()
   }).catch(err=>{files.delete(file);throw err})
   files.set(file,pending)
   if(files.size>20)files.delete(files.keys().next().value)
 }
 return files.get(file)
}
const clean=s=>String(s??'').normalize('NFKC').trim()
const station=s=>clean(s).replace(/駅$/,'').replaceAll('ケ丘','ヶ丘')
const mode=s=>s==='普通電車'?'電車':s
const railOp=op=>({
 '名鉄':'名古屋鉄道','名古屋鉄道(名鉄)':'名古屋鉄道','名古屋市営地下鉄':'名古屋市交通局','名古屋市地下鉄':'名古屋市交通局',
 '愛環':'愛知環状鉄道','東海旅客鉄道':'JR東海','東日本旅客鉄道':'JR東日本'
})[op]||op
const railModes=['電車','普通電車','地下鉄']
function normalize(r){
 let [operator,line]=(r.by==='バス'?transitPair(r.operator,r.line):[r.operator,r.line]).map(clean)
 let from=clean(r.from),to=clean(r.to)
 if(railModes.includes(r.by)){
   operator=railOp(operator)
   if(operator==='名古屋鉄道')line=line.replace(/^名鉄/,'')
   from=station(from)
   to=station(to)
 }
 if(operator==='とよたおいでんバス'){
   const alias=n=>n==='豊田市駅'?'豊田市':n
   from=alias(from)
   to=alias(to)
 }
 return {operator,line,from,to,by:mode(r.by),flight:clean(r.flight)}
}
const band=(n,rows)=>rows.find(([max])=>n<=max)?.[1]
const meitetsu=[[3,180],[4,210],[7,250],[8,270],[12,330],[16,400],[20,460],[24,510],[28,570],[32,630],[36,690],[40,750],[44,830],[48,900],[52,980],[56,1050],[60,1120],[64,1190],[68,1270],[72,1320],[76,1380],[80,1430],[85,1500],[90,1550],[95,1610],[100,1670]]
const central=[[3,150],[6,190],[10,200],[15,240],[20,330],[25,420],[30,510],[35,590],[40,680],[45,770],[50,860],[60,990],[70,1170],[80,1340],[90,1520],[100,1690]]
const localLines=new Set(['三河線','豊川線','尾西線','広見線'])
const metroLines=new Set(['東山線','名城線','鶴舞線','桜通線','名港線','上飯田線'])
function railQuote({operator,line,from,to},data){
 const a=data.km10[line]
 if(!a||!Object.hasOwn(a,from)||!Object.hasOwn(a,to))return {}
 const stations=Object.keys(a)
 let d=Math.abs(a[to]-a[from]),hops=Math.abs(stations.indexOf(to)-stations.indexOf(from))
 if(line==='名城線'||line==='山手線'){
   const loop=line==='名城線'?264:345
   if(d>loop/2){d=loop-d;hops=stations.length-hops}
 }
 const n=Math.ceil(d/10),km=d/10
 let fee,pass,minutes
 if(metroLines.has(line)){
   if(operator!=='名古屋市交通局')return {}
   const zone=[3,7,11,15,Infinity].findIndex(max=>km<=max)
   fee=[210,240,270,310,340][zone]
   pass=[8540,9540,10470,11300,12060][zone]
   minutes=Math.round(km*1.2+hops*.65)
 }else if(line==='山手線'){
   if(operator!=='JR東日本')return {}
   fee=band(n,[[3,160],[6,200],[10,210],[15,260],[20,350]])
   pass=data.east[n-1]
   minutes=Math.round(km*1.2+hops*.8)
 }else if(line==='東海道本線'){
   if(operator!=='JR東海')return {}
   fee=data.special[from+'|'+to]??data.special[to+'|'+from]??band(n,central)
   pass=data.central[n-1]
   minutes=Math.round(km*.82+hops*.6)
 }else if(line==='愛知環状鉄道線'){
   if(operator!=='愛知環状鉄道')return {}
   const tariff=data.aikan[d]
   fee=tariff?.[0]
   pass=tariff?.[1]
   minutes=Math.round(km*1.05+hops*.65)
 }else{
   if(operator!=='名古屋鉄道')return {}
   const ratio=line==='名古屋本線'?100:localLines.has(line)?125:115
   // 豊田線の直通列車は梅坪～豊田市の1.4kmだけが三河線の運賃区分。
   const extension=line==='豊田線'&&[from,to].includes('豊田市')?14:0
   const lineKm=Math.ceil((d-extension)*ratio/1000)
   const fareKm=Math.ceil((Math.ceil((d-extension)*ratio/100)+Math.ceil(extension*1.25))/10)
   fee=band(fareKm,meitetsu)
   pass=data.meitetsu[fareKm-1]
   if(line==='豊田線'&&lineKm){
     fee+=band(lineKm,[[3,20],[7,30],[11,40],[15,50],[18,60]])
     pass+=[650,780,930,1100,1220,1390,1520,1520,1580,1730,1870,1980,2090,2190,2300,2300,2300,2300][lineKm-1]
   }
   minutes=Math.round(km*(line==='三河線'?1.2:.93)+hops*.6)
 }
 return {km,minutes:Math.max(1,minutes),fee,pass,source:'鉄道の運賃表・営業キロ',detail:'時間は普通列車の概算'}
}

// GTFS fares v1. A blank rule field matches any zone. Do not guess among
// multiple prices, or transfer the fare of a different route or direction.
function price(maps,origin,destination){
 const options=new Set()
 for(const map of maps)for(const a of [0,origin])for(const b of [0,destination]){
   const fee=map[a]?.[b]
   if(fee!=null)options.add(fee)
 }
 const [v]=options
 if(options.size===1&&v>=0)return v
}
function directTrips([names,common,groups],idx,q){
 const [op,line,fares,patterns]=groups[idx]
 if(pairKey(op,line)!==pairKey(q.operator,q.line))return []
 const ids=names.map(clean),from=ids.indexOf(q.from),to=ids.indexOf(q.to)
 if(from<0||to<0)return []
 const found=[]
 for(const [weight,geometry,points] of patterns){
   for(let i=0;i<points.length;i++){
     const a=points[i]
     if(a[0]!==from||a[5]&1)continue
     for(let j=i+1;j<points.length;j++){
       const b=points[j]
       if(b[0]===from)break
       if(b[0]!==to||b[5]&2)continue
       const fee=price([common,fares],a[1],b[1])
       const minutes=b[2]!=null&&a[3]!=null?b[2]-a[3]:null
       const metres=b[4]!=null&&a[4]!=null?b[4]-a[4]:null
       found.push({weight,geometry,fee,minutes:minutes>0?minutes:undefined,km:metres>0?Math.round(metres/10)/100:undefined})
       break
     }
   }
 }
 return found
}
// A GTFS agency may be a municipality while the selected name is the carrier.
const pairKey=(op,line)=>{
 const service=busService(op,line)
 return JSON.stringify(transitPair(service.operator,service.line).map(clean))
}
async function scheduled(q){
 const key=pairKey(q.operator,q.line)
 const rows=await load('index.json')
 const keys=rows.filter(([op,line])=>pairKey(op,line)===key).flatMap(r=>r[2])
 if(!keys.length)return {}
 const lists=await Promise.all(keys.map(async([feed,idx])=>directTrips(await load(feed+'.bin'),idx,q)))
 const matches=lists.flat().sort((a,b)=>b.weight-a.weight)
 if(!matches.length)return {}
 const {geometry,km,minutes}=matches[0]
 const rates=new Set(matches.map(m=>m.fee))
 const fee=rates.size===1?matches[0].fee:undefined
 let pass
 if(q.operator==='とよたおいでんバス'&&/^(藤岡・豊田線|小原・豊田線|さなげ・足助線)/.test(q.line)){
   pass=({100:4000,200:8000,300:12000,400:16000,500:20000,600:24000})[fee]
 }
 return {fee,pass,km,minutes,source:'公開時刻表・運賃データ',detail:[minutes?'時間は代表便':null,km?(geometry?'距離は経路の概算':'距離は停留所間の直線距離の合計'):null].filter(Boolean).join('、')}
}
async function localTariff(q){
 const {operator,line,from,to,by}=q
 if(by==='船'&&operator==='名鉄海上観光船'&&['高速船 師崎~篠島・日間賀島','高速船 河和~伊良湖','高速船 伊良湖~河和','師崎~篠島'].includes(line)){
   const endpoints=[from,to].map(s=>s.replace(/港$/,'').replace(/^日間賀島[東西]$/,'日間賀島'))
   const has=s=>endpoints.includes(s)
   if(endpoints[0]===endpoints[1]||!endpoints.every(k=>['師崎','篠島','日間賀島','伊良湖','河和'].includes(k)))return {}
   if(line.includes('師崎')?has('河和')||has('伊良湖'):has('師崎'))return {}
   const fee=has('河和')?(has('伊良湖')?3000:1600):has('伊良湖')?1800:has('師崎')?800:500
   return {fee,source:'名鉄海上観光船の定期高速船運賃'}
 }
 if(by!=='バス')return {}
 const nagoya=operator==='名古屋市'&&!/ゆとりーと|深夜|高速|ガイドウェイ/.test(line)
 const tokyo=operator==='東京都'&&!/^(梅|学|江東01|深夜|青梅)|コミュニティ|多摩/.test(line)
 const example=operator==='都営バス'&&line==='都01 渋谷駅前〜新橋駅前'&&[from,to].every(s=>['渋谷駅前','六本木駅前','新橋駅前'].includes(s))
 if(!nagoya&&!tokyo&&!example)return {}
 if(!example){
   const data=await loadDirectory(2,[nagoya?23:13])
   if(!data.some(g=>g.operator===operator&&clean(g.line)===line&&[from,to].every(s=>g.stops.some(t=>clean(t.name)===s))))return {}
 }
 return {fee:210,pass:nagoya?9320:9450,source:nagoya?'名古屋市バスの普通料金・通勤定期券':'都営バスの区部一般系統・通勤定期券'}
}
const supported=['fee','pass','km','minutes']
const valid=(v,key)=>v!=null&&v!==''&&Number.isFinite(+v)&&+v>=0&&+v<=({fee:10000000,pass:10000000,km:50000,minutes:10080})[key]&&(key==='km'||Number.isInteger(+v))
export async function routeFare(row,profile={}){
 const q=normalize(row)
 if(!q.from||!q.to||q.from===q.to||!q.operator||!q.line)return {}
 let quote={}
 try{
   if(railModes.includes(q.by))quote=railQuote(q,await load('rail.json'))
   if(['バス','船'].includes(q.by)){
     quote=await scheduled(q)
     if(quote.fee==null)quote={...quote,...await localTariff(q)}
   }
 }catch{quote={detail:'公開データの読み込みに失敗しました'}}
 const out={source:quote.source,detail:quote.detail}
 // Reuse the member's saved one-way amounts only for the identical directed
 // service. A round-trip total, a different flight or an ambiguous record is not a quote.
 const saved=[...profile.routes||[],...asCommute(profile.interviewLegs||[])].filter(r=>JSON.stringify(normalize(r))===JSON.stringify(q))
 for(const k of supported){
   if(valid(quote[k],k)){out[k]=quote[k];continue}
   if(q.by==='飛行機'&&(!q.flight||k==='pass'))continue
   const values=new Set(saved.filter(r=>valid(r[k],k)&&(k!=='fee'||!r.roundTripTotal&&['片道','往復'].includes(r.trip))).map(r=>Number(r[k])))
   if(values.size===1){
     out[k]=[...values][0]
     out.saved=true
   }
 }
 return out
}
