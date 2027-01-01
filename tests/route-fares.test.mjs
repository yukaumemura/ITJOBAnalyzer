import test from 'node:test'
import {durationCell,durationText,writeDuration} from '../public/travel-clock.js'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {routeFare} from '../public/route-fares.js'
import {withMunicipalBusMenus,withToyotaBusMenu,transportCompanyPages,loadDirectory} from '../public/transit-directory.js'
import {companyTabsHTML,activateCompanyTab,endpointValues,findStops,stopIndex} from '../public/stop-search.js'
import {totals,legFare,asCommute,interviewCost,commuteCost,fields,interviewLegForEntry,savedCommuteRoutes} from '../public/engineer-model.js'
import {bindStopTransfers,interviewStopValues,syncHomeOrigin,setHomeOrigin,sheetEntry,sheetColumns,sheetHeader,displayColumns} from '../public/transport-sheet.js'
import {fillFare,editFare,setEndpoint} from '../public/fare-form.js'

globalThis.fetch=async path=>new Response(await readFile(new URL('../public'+path,import.meta.url)))
const leg={operator:'名鉄',line:'三河線',from:'猿投駅',to:'梅坪駅',by:'電車'}
test('面接・通勤ともに10列で、行き先交通、運賃、移動の順に2段表示する',()=>{
 for(const kind of ['interviewLegs','routes']){
   const head=sheetHeader(kind,'区間')
   assert.deepEqual(displayColumns(kind),['from','operator','line','to','trip','fee','amount','by','duration'])
   assert.match(head,/rowspan="2">出発地<\/th><th scope="colgroup" colspan="3">行き先交通/)
   assert.match(head,/colspan="3">行き先交通<\/th><th scope="colgroup" colspan="3">運賃（円）<\/th><th scope="colgroup" colspan="2">移動/)
   const sub=head.split('</tr><tr>')[1]
   assert.deepEqual([...sub.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(x=>x[1]),['事業者','路線','到着地','区分','運賃','金額','手段','時間'])
   assert.equal(head.match(/<col[ >]/g).length,10)
   assert.equal(head.match(/円/g).length,1)
   assert.doesNotMatch(head,/移動時間|交通区分|便名|操作/)
   assert.deepEqual(sheetColumns(kind),['from','operator','line','to','trip','fee',...kind==='routes'?['pass','km']:[],'by','hours','minutes'])
 }
})
test('片道の時計は空白、0分、任意の分、24時間以上を区別し、両項目を更新できる',()=>{
 const mock=mockRow('routes'),changed=[]
 for(const [h,m,text] of [['','',''],[0,0,'00:00'],[1,7,'01:07'],[23,59,'23:59'],[26,3,'26:03'],[168,0,'168:00']]){
   assert.equal(durationText(h,m),text)
   writeDuration(mock.row,text,e=>changed.push(e.target.value))
   assert.deepEqual(changed.splice(0),[h,m])
   const cell=durationCell('routes-0-','区間 1',{hours:h,minutes:m})
   assert.match(cell,/type="time"[^>]+step="60"/)
   assert.ok(cell.includes('data-eg="travelClock"'))
   assert.ok(cell.includes('>'+(text||'--:--')+'</time>'))
   if(h>=24)assert.match(cell,/type="time"[^>]+value=""[^>]+hidden/)
 }
})
test('通勤表も路線の右を到着地とし、面接から経路を引き継げる',()=>{
 const [copied]=asCommute([{...leg,flight:'第3便',fee:250,trip:'片道×2'}])
 assert.deepEqual(copied,{...leg,flight:'第3便',fee:250,trip:'往復'})
 const [old]=asCommute([{line:'旧路線 第1便'}])
 assert.equal(old.line,'旧路線 第1便')
 assert.equal(old.flight,'')
})
test('面接・通勤の区間と交通の見出しは同じ順で、便名欄を表示しない',()=>{
 for(const kind of ['interviewLegs','routes']){
   const head=sheetHeader(kind,'区間')
   assert.doesNotMatch(head,/便名|data-col="flight"/)
   assert.equal(head.match(/>到着地</g)?.length,1)
   assert.deepEqual(displayColumns(kind).slice(0,4),['from','operator','line','to'])
 }
})
test('駅の接尾辞・事業者の別名・営業キロと運賃キロ・定期代を区別',async()=>{
 const first=await routeFare(leg)
 assert.equal(first.km,4.2)
 assert.equal(first.fee,250)
 assert.equal(first.pass,9040)
 assert.equal(first.minutes,7)
 assert.deepEqual(await routeFare({...leg,operator:'名古屋鉄道（名鉄）',from:'梅坪',to:'猿投'}),first)
 const extension=await routeFare({...leg,line:'豊田線',from:'豊田市駅',to:'赤池駅'})
 assert.equal(extension.fee,520)
 assert.equal(extension.pass,19650)
 const aikan=await routeFare({...leg,line:'愛知環状鉄道線',operator:'愛環',from:'新豊田',to:'三河豊田'})
 assert.equal(aikan.pass,11320)
 assert.equal(aikan.km,3.6)
 const jr=await routeFare({...leg,line:'東海道本線',operator:'JR東海',from:'名古屋',to:'岡崎'})
 assert.equal(jr.fee,620)
 assert.equal(jr.km,40.1)
 assert.equal((await routeFare({...leg,operator:'別会社'})).fee,undefined)
})
test('とよたおいでんバスは方向別に時刻・形状と運賃区間を照合',async()=>{
 const bus={from:'山の田',to:'梅坪駅',operator:'おいでんバス',line:'豊田藤岡線',by:'バス'}
 const a=await routeFare(bus)
 assert.deepEqual(await routeFare({...bus,operator:'名鉄バス株式会社',line:'藤岡・豊田線（西中山経由）'}),a)
 assert.equal(a.fee,300)
 assert.equal(a.pass,12000)
 assert.equal(a.minutes,22)
 assert.equal(a.km,6.27)
 const b=await routeFare({...bus,operator:'豊田市',line:'とよたおいでんバス2藤岡・豊田線（西中山経由）',from:bus.to,to:bus.from})
 assert.equal(b.fee,a.fee)
 assert.equal(b.minutes,21)
 assert.equal((await routeFare({...bus,to:'猿投駅'})).fee,undefined)
})
test('未収録区間に別路線の情報や往復額は流用しない。手入力の0円を保持',async()=>{
 const other={...leg,operator:'試験社'}
 const saved={routes:[{...other,fee:0,pass:2500,km:3,minutes:10,trip:'片道'}]}
 const q=await routeFare(other,saved)
 assert.equal(q.fee,0)
 assert.equal(q.pass,2500)
 assert.equal((await routeFare({...other,line:'名古屋本線'},saved)).km,undefined)
 saved.routes[0].trip='往復'
 assert.equal((await routeFare(other,saved)).fee,0)
 saved.routes[0].roundTripTotal=true
 assert.equal((await routeFare(other,saved)).fee,undefined)
 const sea=await routeFare({operator:'名鉄海上観光船',line:'高速船 師崎～篠島・日間賀島',from:'師崎港',to:'篠島港',by:'船'})
 assert.equal(sea.fee,800)
})
function mockRow(kind){
 const values={...leg,fee:'',pass:'',trip:'',km:'',hours:'',minutes:''}
 const map=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{value:v}]))
 const row={isConnected:true,dataset:{segment:kind},sectionRowIndex:0,closest:()=>({querySelector:()=>null}),querySelector:s=>map[s.split('-').at(-1).split('"')[0]]}
 return {map,row,read:()=>Object.fromEntries(Object.entries(map).map(([k,el])=>[k,el.value]))}
}
test('選択後は面接の往復合計と通勤定期を独立計算し、手修正と非同期競合を保護',async()=>{
 const a=mockRow('interviewLegs')
 await fillFare(a.row,{},()=>{})
 assert.equal(a.map.trip.value,'往復')
 assert.equal(a.map.hours.value,0)
 assert.equal(a.map.minutes.value,7)
 assert.equal(interviewCost([a.read()]).total,500)
 a.map.trip.value='片道'
 assert.equal(interviewCost([a.read()]).total,250)
 const single=mockRow('interviewLegs')
 single.map.trip.value='片道'
 await fillFare(single.row,{},()=>{})
 assert.equal(interviewCost([single.read()]).total,250)
 const both=mockRow('interviewLegs')
 both.map.trip.value='往復'
 await fillFare(both.row,{},()=>{})
 assert.equal(interviewCost([both.read()]).total,500)
 const b=mockRow('routes')
 await fillFare(b.row,{},()=>{})
 assert.equal(commuteCost([b.read()],{days:20}).withPass,9040)
 setEndpoint(b.row,'to','豊田市駅',leg)
 assert.equal(b.map.pass.value,'')
 const old=fillFare(b.row,{},()=>{})
 setEndpoint(b.row,'to','梅坪駅',leg)
 const latest=fillFare(b.row,{},()=>{})
 b.map.fee.value='199'
 editFare({target:{name:'routes-0-fee',closest:()=>b.row}})
 await Promise.all([old,latest])
 assert.equal(b.map.fee.value,'199')
 assert.equal(b.map.pass.value,9040)
 setEndpoint(b.row,'to','該当なし',leg)
 await fillFare(b.row,{},()=>{})
 for(const key of ['fee','pass','km','minutes'])assert.equal(b.map[key].value,'')
})

test('面接の交通区分は未設定・片道・往復。旧料金の金額と経路コピーを維持する',async()=>{
 assert.deepEqual(fields.interviewLegs.trip,['交通区分',['片道','往復']])
 assert.match(sheetHeader('interviewLegs','面接区間'),/>区分<\/th>/)
 const row={...leg,operator:'テスト',fee:215}
 assert.equal(interviewCost([{...row,trip:''}]).total,null)
 for(const [before,after,amount] of [['片道のみ','片道',215],['片道×2','往復',430],['往復合計','往復',215]]){
   const saved=interviewLegForEntry({...row,trip:before})
   assert.equal(saved.trip,after)
   assert.equal(interviewCost([saved]).total,amount)
   assert.equal(asCommute([saved])[0].trip,after)
   assert.equal(commuteCost(asCommute([saved]),{days:1}).monthly,amount)
   assert.equal((await routeFare(row,{interviewLegs:[saved]})).fee,before==='往復合計'?undefined:215)
 }
})

test('通勤の交通区分は面接と同じ。旧設定、往復券、未設定、定期代を区別する',async()=>{
 assert.deepEqual(fields.routes.trip,['交通区分',['片道','往復']])
 const old={routes:['片道','片道のみ','往復',''].map(trip=>({trip,fee:215}))}
 const rows=savedCommuteRoutes(old)
 assert.deepEqual(rows.map(r=>r.trip),['往復','片道','往復',''])
 assert.equal(rows[2].roundTripTotal,true)
 assert.equal(commuteCost(rows.slice(0,3),{days:20}).monthly,17200)
 assert.equal(commuteCost(rows,{days:20}).monthly,null)
 assert.equal(savedCommuteRoutes({...old,commuteBudget:{single:'入力額のまま'}})[0].trip,'片道')
 assert.deepEqual(savedCommuteRoutes({commuteTripVersion:2,routes:rows}),rows)
 for(const [trip,day] of [['片道',250],['往復',500]]){
   const b=mockRow('routes')
   b.map.trip.value=trip
   await fillFare(b.row,{},()=>{})
   assert.equal(b.map.trip.value,trip)
   assert.equal(b.map.fee.value,250)
   assert.deepEqual(commuteCost([b.read()],{days:20}),{day,monthly:day*20,withPass:9040,reason:''})
 }
})

test('面接の移動時間は片道を時分に分けて反映し手入力を優先、通勤へは分で引き継ぐ',async()=>{
 const {row,map,read}=mockRow('interviewLegs')
 map.operator.value='試験交通'
 const profile={routes:[{...read(),minutes:95,fee:400,trip:'片道'}]}
 await fillFare(row,profile,()=>{})
 assert.deepEqual([map.hours.value,map.minutes.value],[1,35])
 assert.equal(asCommute([read()])[0].minutes,95)
 setEndpoint(row,'to','別の駅',leg)
 assert.equal(map.hours.value,'')
 assert.equal(map.minutes.value,'')
 const manual=mockRow('interviewLegs')
 manual.map.minutes.value='12'
 await fillFare(manual.row,{},()=>{})
 assert.equal(manual.map.minutes.value,'12')
 assert.equal(manual.map.hours.value,'')
 const walk={...leg,by:'徒歩',fee:240,trip:'往復',minutes:'5'}
 assert.equal(interviewCost([walk]).total,0)
 assert.equal(asCommute([walk])[0].minutes,5)
 assert.equal(asCommute([walk])[0].fee,'')
})

test('面接の徒歩は自動設定後も交通区分を保持し、片道・往復ともに0円で計算する',async()=>{
 const {row,map,read}=mockRow('interviewLegs')
 await fillFare(row,{},()=>{})
 map.by.value='徒歩'
 editFare({target:{name:'interviewLegs-0-by',value:'徒歩',closest:()=>row}})
 assert.equal(map.trip.value,'往復')
 assert.equal(map.fee.value,'')
 for(const trip of ['','片道','往復']){
   const walk={...read(),trip,fee:500}
   assert.equal(interviewCost([walk]).total,0)
   assert.equal(asCommute([walk])[0].trip,trip)
 }
})

test('通勤の検索・コピー・手入力で所要時間を二重集計せず、徒歩の月額を0円にする',async()=>{
 const {row,map,read}=mockRow('routes')
 map.operator.value='試験交通'
 const profile={routes:[{...read(),minutes:95,fee:400,pass:10000,trip:'片道'}]}
 await fillFare(row,profile,()=>{})
 assert.deepEqual([map.hours.value,map.minutes.value],[1,35])
 assert.equal(totals([read()]).minutes,95)
 assert.deepEqual(sheetEntry('routes',asCommute([{...leg,hours:1,minutes:20}])[0]).hours,1)
 map.by.value='徒歩'
 editFare({target:{name:'routes-0-by',value:'徒歩',closest:()=>row}})
 assert.equal(map.trip.value,'往復')
 assert.equal(map.pass.value,'')
 assert.equal(map.fee.value,'')
 for(const trip of ['','片道','往復']){
   const walk={...read(),trip,fee:800,pass:12000,hours:1,minutes:15}
   assert.equal(legFare(walk),0)
   assert.equal(commuteCost([walk],{}).monthly,0)
   assert.equal(commuteCost([walk,{pass:6000}],{}).withPass,6000)
   assert.deepEqual(totals([walk]),{minutes:75,count:1,km:0,fee:0})
 }
 const manual=mockRow('routes')
 manual.map.hours.value='2'
 await fillFare(manual.row,{},()=>{})
 assert.equal(manual.map.minutes.value,'')
 assert.equal(manual.map.hours.value,'2')
})

test('面接で先に徒歩を選んだ区間は、最寄りの駅を指定し直しても徒歩・交通区分・移動時間を維持する',async()=>{
 const {row,map,read}=mockRow('interviewLegs')
 const index=stopIndex([{type:'最寄り駅',operator:'名鉄',line:'三河線',name:'猿投駅',by:'自動車'}])
 map.by.value='徒歩'
 map.from.value='自宅'
 map.to.value=map.operator.value=map.line.value=''
 map.trip.value='往復'
 map.minutes.value='10'
 for(const [key,station] of [['to','猿投駅'],['to','梅坪駅'],['from','猿投駅']]){
   const item=findStops(index,'名鉄 三河線 '+station)[0]
   setEndpoint(row,key,item.name,endpointValues(item,read()))
   await fillFare(row,{},()=>assert.fail('徒歩に鉄道の運賃と時間を反映しない'))
   const v=read()
   assert.equal(v[key],station)
   assert.equal(v.by,'徒歩')
   assert.deepEqual([v.operator,v.line],['名鉄','三河線'])
   assert.deepEqual([v.trip,v.hours,v.minutes,v.fee],['往復','','10',''])
   assert.equal(interviewCost([v]).total,0)
 }
})
test('面接で移動手段が未設定なら駅から電車を補い、徒歩以外へ手動変更した後も検索できる',async()=>{
 const {row,map}=mockRow('interviewLegs')
 map.by.value=''
 map.to.value=''
 setEndpoint(row,'to','梅坪駅',leg)
 assert.equal(map.by.value,'電車')
 await fillFare(row,{},()=>{})
 assert.equal(map.fee.value,250)
 map.by.value='バス'
 setEndpoint(row,'to','山の田',{by:'バス',operator:'名鉄バス株式会社',line:'藤岡・豊田線（西中山経由）'})
 assert.equal(map.by.value,'バス')
 assert.equal(map.fee.value,'')
})

for(const kind of ['interviewLegs','routes'])test(kind+'の自宅は先頭か選択行だけに反映し、解除時に元の出発地を復元する',()=>{
 const fields=['事務所','駅前','営業所'].map(value=>({value})),box={},changes=[]
 let selection=[]
 const view={
   querySelector:s=>s===`[data-home-origin="${kind}"]`?box:s===`[name="${kind}-0-from"]`?fields[0]:null,
   querySelectorAll:s=>{
     assert.equal(s,`[data-pick-row="${kind}"]:checked`)
     return selection.map(i=>({closest:()=>({querySelector:()=>fields[i]})}))
   }
 }
 const toggle=on=>{
   setHomeOrigin(view,kind,on,field=>changes.push(fields.indexOf(field)))
   syncHomeOrigin(view,kind)
   return fields.map(f=>f.value)
 }
 assert.deepEqual(toggle(true),['自宅','駅前','営業所'])
 assert.ok(box.checked)
 selection=[0,2]
 syncHomeOrigin(view,kind)
 assert.ok(box.indeterminate)
 assert.deepEqual(toggle(true),['自宅','駅前','自宅'])
 assert.equal(box.indeterminate,false)
 assert.deepEqual(toggle(false),['事務所','駅前','営業所'])
 assert.deepEqual(changes,[0,2,0,2])
 assert.ok(!box.checked)
})

test('豊田市の開閉と会社切替を通じ、山の田と梅坪駅を通勤表に反映して運賃を計算する',async()=>{
 const pages=withToyotaBusMenu(transportCompanyPages(await loadDirectory(2,[23]),2))
 const city=pages.findIndex(p=>p.operator==='豊田市')
 const html=companyTabsHTML(pages)
 assert.ok(html.includes('aria-expanded="false">豊田市'))
 assert.ok(html.includes('hidden>とよたおいでんバス'))
 const children=Array.from(html.matchAll(/<button [^>]*data-company="(\d+)"(?: data-child="(\d+)")?[^>]*>/g),([tag,company,child])=>{
   const attrs=new Map()
   if(tag.includes('aria-expanded='))attrs.set('aria-expanded','false')
   return {dataset:{company,child},hidden:tag.includes(' hidden'),getAttribute:k=>attrs.get(k),
     hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)}
 })
 const tabs={children,querySelector:s=>children.find(t=>s==='[data-company="'+t.dataset.company+'"]')}
 const select=(i,opts={})=>activateCompanyTab(tabs,pages[i],i,opts)
 const visible=()=>children.filter(t=>t.dataset.child!=null&&!t.hidden)
 select(0)
 assert.equal(visible().length,0)
 const menu=select(city)
 assert.equal(menu.button.getAttribute('aria-expanded'),'true')
 assert.equal(visible().length,pages[city].children.length)
 assert.equal(menu.current.operator,'とよたおいでんバス')
 assert.equal(menu.active.tabIndex,0)
 const cityChoice='豊栄交通株式会社'
 const child=String(pages[city].children.findIndex(x=>x.operator===cityChoice))
 const changed=select(city,{child,reselect:true})
 assert.equal(changed.current.operator,cityChoice)
 assert.ok(changed.current.routes.some(r=>r.line==='藤岡・豊田線（加納経由）'))
 const closed=select(city,{cityChoice,reselect:true})
 assert.equal(closed.toggle,true)
 assert.equal(visible().length,0)
 assert.equal(closed.active,menu.button)
 assert.equal(select(city,{cityChoice,reselect:true}).current,changed.current)
 const main=select(city,{child:'0',reselect:true}).current
 const route=main.routes.find(x=>x.line==='藤岡・豊田線（西中山経由）')
 const {row,read,map}=mockRow('routes')
 map.to.value=''
 for(const [key,name] of [['from','山の田'],['to','梅坪駅']]){
   const stop=route.stops.find(s=>s.name===name)
   setEndpoint(row,key,stop.name,endpointValues({...route,mode:2},read()))
 }
 await fillFare(row,{},()=>{})
 const v=read()
 assert.deepEqual([v.from,v.operator,v.line,v.to,v.by],['山の田','名鉄バス株式会社',route.line,'梅坪駅','バス'])
 assert.deepEqual([v.fee,v.pass,v.minutes],[300,12000,22])
 select(0)
 assert.equal(visible().length,0)
})

test('港区・豊田市の会社と経由を選び、徒歩のまま面接・通勤の3欄を別々に上書き',async()=>{
 const pages=withMunicipalBusMenus(transportCompanyPages(await loadDirectory(2,[13,23]),2),true)
 for(const kind of ['interviewLegs','routes']){
   const {row,map,read}=mockRow(kind)
   map.from.value='自宅'
   map.by.value='徒歩'
   map.minutes.value='5'
   map.trip.value='片道'
   for(const [name,op,line,stop] of [
     ['東京都港区','株式会社フジエクスプレス','麻布東ルート','神谷町駅前'],
     ['東京都港区','株式会社kmモビリティサービス','01田町駅東口経由','お台場学園前'],
     ['愛知県豊田市','豊栄交通株式会社','藤岡・豊田線（加納経由）','深見']
   ]){
     const company=pages.find(p=>p.operator===name).children.find(c=>c.operator===op)
     const route=company.routes.find(g=>g.line===line)
     const clicked=route.stops.find(s=>s.name===stop)
     setEndpoint(row,'to',clicked.name,endpointValues({mode:2,operator:company.operator,line:route.line}))
     const v=read()
     assert.deepEqual([v.operator,v.line,v.to],[op,line,stop])
     assert.deepEqual([v.from,v.by,v.trip,v.minutes,v.fee],['自宅','徒歩','片道','5',''])
   }
 }
 for(const operator of ['名鉄バス株式会社','豊栄交通株式会社']){
   assert.equal(endpointValues({mode:2,operator,line:'土橋・豊田東環状線'}).operator,operator)
 }
})

test('最寄りの乗降地は面接の到着地へ。駅を重ねず、手段を推定せず移動時間も移す',()=>{
 const source={type:'最寄り駅',name:'猿投',line:'三河線',operator:'名古屋鉄道（名鉄）',by:'徒歩',minutes:65}
 const expected={operator:'名鉄',line:'三河線',to:'猿投駅',by:'徒歩',hours:'1',minutes:'5'}
 assert.deepEqual(interviewStopValues(source),expected)
 assert.deepEqual(interviewStopValues({...source,name:'猿投駅',hours:'1',minutes:'5'}),expected)
 for(const [type,name] of [['最寄りバス停','豊田市駅'],['最寄り空港','中部国際空港'],['最寄り港','鳥羽港']]){
   const leg=interviewStopValues({type,name,by:'自動車',minutes:0})
   assert.deepEqual([leg.to,leg.by,leg.hours,leg.minutes],[name,'自動車','0','0'])
 }
 assert.equal(interviewStopValues({name:'   '}),null)
 assert.equal(interviewStopValues({name:'山の田'}).minutes,'')
})

test('最寄りの№を複数選ぶと別ページの面接下書きに反映し、既存の経路と通勤費を維持する',()=>{
 const stops=[{name:'山の田',operator:'バス会社',line:'藤岡線',by:'徒歩',minutes:5},{name:'梅坪駅',by:'バス',minutes:22},{name:''},{name:'港'}]
 const occupied={from:'自宅',to:'登録済',fee:'500'},ready={from:'転勤先',trip:'往復'}
 const draft={interviewVisit:{client:'テスト'},interviewLegs:[occupied,ready],rowSlots:{interviewLegs:[0,null]}}
 const monthly={routes:[{from:'自宅',to:'職場'}]}
 const drafts=new Map([['interviewExpense',draft],['monthlyCommute',monthly]])
 const legs=()=>drafts.get('interviewExpense').interviewLegs
 function mount(){
   const sources=stops.map((_,sectionRowIndex)=>({sectionRowIndex,pick:{checked:false},querySelector(){return this.pick}}))
   const feedback={},link={}
   let change
   const view={querySelector:q=>q==='[data-copy-feedback]'?feedback:link,querySelectorAll:()=>sources,addEventListener:(name,fn)=>{if(name==='change')change=fn}}
   bindStopTransfers({view,readStops:()=>stops,readLegs:()=>legs().slice(),drafts,limit:3,refresh(){}})
   const pick=(n,checked)=>change({target:{dataset:n===null?{pickAll:'stops'}:{pickRow:'stops'},checked,closest:()=>sources[n]}})
   change({target:{dataset:{pickRow:'routes'},checked:true}})
   return {feedback,link,pick,sources}
 }
 const first=mount()
 assert.equal(drafts.get('interviewExpense'),draft)
 first.pick(0,true)
 assert.deepEqual(legs()[1],{...ready,operator:'バス会社',line:'藤岡線',to:'山の田',by:'徒歩',hours:'0',minutes:'5'})
 assert.equal(first.link.hidden,false)
 first.pick(null,true)
 assert.equal(legs().length,3)
 assert.equal(legs()[2].to,'梅坪駅')
 assert.match(first.feedback.textContent,/空欄の 1 件.*最大 3 行/)
 assert.deepEqual(drafts.get('interviewExpense').rowSlots.interviewLegs,[0,null,null])
 const second=mount()
 assert.deepEqual(second.sources.map(row=>row.pick.checked),[true,true,false,false])
 second.pick(0,false)
 assert.deepEqual(legs()[1],ready)
 second.pick(1,false)
 assert.equal(legs().length,2)
 assert.equal(second.link.hidden,true)
 second.pick(1,true)
 drafts.get('interviewExpense').interviewLegs[1]={...legs()[1],fee:'220'}
 const third=mount()
 assert.equal(third.sources[1].pick.checked,false)
 third.pick(1,false)
 assert.deepEqual([legs()[1].to,legs()[1].fee],['梅坪駅','220'])
 assert.deepEqual(legs()[0],occupied)
 assert.equal(drafts.get('interviewExpense').interviewVisit.client,'テスト')
 assert.equal(drafts.get('monthlyCommute'),monthly)
})
