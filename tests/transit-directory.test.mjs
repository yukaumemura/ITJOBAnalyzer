import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {withMunicipalBusMenus,withToyotaBusMenu,transportCompanyPages,searchRoutes,unpackBus,unpackTransport,extraRoutes} from '../public/transit-directory.js'
const read=name=>JSON.parse(readFileSync(new URL('../public/transit/'+name+'.json',import.meta.url)))
const ids=Array.from({length:47},(_,i)=>i+1)
const bus=id=>unpackBus(id,read('bus-'+String(id).padStart(2,'0')))
const places=read('places')
const air=read('air'),sea=read('sea')
const at=(pref,mode)=>unpackTransport(pref,mode,mode===3?air:sea,places)
function valid(s){return !!s&&s.trim()===s&&s.length<=150&&!/[\u0000-\u001f\u007f]/.test(s)}

test('全47都道府県の路線・乗り場を展開し、国交省のバス系統と乗り場の対応を保持する',()=>{
 let links=0
 const operators=new Set(),pairs=new Set()
 for(const p of ids){
   const data=bus(p)
   assert.ok(data.length)
   for(const g of [...data,...at(p,3),...at(p,4)]){
     assert.equal(g.pref,p)
     assert.ok(g.directory||valid(g.operator),g.operator)
     assert.ok(valid(g.line),g.line)
     assert.ok(g.stops.length>0&&g.stops.every(s=>valid(s.name)),g.operator+' '+g.line)
     if(g.tag==='2022'){
       operators.add(g.operator)
       pairs.add(g.operator+'|'+g.line)
       links+=g.stops.length
     }
   }
 }
 assert.equal(links,640124)
 assert.equal(operators.size,1445)
 assert.equal(pairs.size,23608)
 assert.equal(read('feeds').length,558)
})
test('旧系統と公開GTFSを切り替え、県をまたぐ検索や別名・空白・半角カナの検索ができる',()=>{
 const rows=[...bus(13),...bus(23)]
 for(const filter of ['mlit','gtfs','']){
   const result=searchRoutes(rows,'豊田藤岡線 おいでんﾊﾞｽ 山の田','豊田市',filter)
   assert.equal(result.length,1)
   assert.equal(result[0].pref,23)
   assert.deepEqual(result[0].stops.map(x=>x.name),['山の田'])
 }
 assert.ok(searchRoutes(rows,'都営バス 渋谷駅前').some(g=>g.pref===13))
 assert.equal(searchRoutes(rows,'名鉄バス 藤が丘','東京都').length,0)
 assert.deepEqual(searchRoutes(rows,'存在しない仮の交通機関'),[])
})
test('空港コード、空港名、運航会社を使って両端の県から選べる。路線のない施設も対象とする',()=>{
 const raw=[...at(1,3),...at(23,3)]
 const ana=searchRoutes(raw,'ＮＧＯ CTS 全日空','全日本空輸（ANA）')
 assert.deepEqual(new Set(ana.flatMap(g=>g.stops.map(s=>s.name))),new Set(['新千歳空港','中部国際空港']))
 assert.ok(searchRoutes(raw,'セントレア','', 'places').every(g=>g.directory))
 assert.equal(searchRoutes(raw,'礼文空港','','places')[0].stops[0].name,'礼文空港')
 assert.equal(searchRoutes(raw,'礼文空港','','routes').length,0)
 assert.equal(new Set(Object.values(places).flatMap(x=>(x['空港・飛行場']||[]).map(([s])=>s))).size,97)
})
test('旅客航路の港は所在地に割り当て、漁港と港湾を航路から独立して検索できる',()=>{
 const aichi=at(23,4)
 assert.ok(searchRoutes(aichi,'太平洋フェリー 苫小牧').some(r=>r.stops.some(s=>s.name.includes('名古屋'))))
 assert.ok(searchRoutes(aichi,'名古屋港','','places').some(r=>r.line==='港湾'))
 assert.ok(searchRoutes(aichi,'','','places').some(r=>r.line==='漁港'))
 assert.ok(searchRoutes(at(24,4),'神島 伊良湖').some(r=>r.stops.some(s=>s.name.includes('神島'))))
 assert.equal(Object.values(places).flatMap(x=>x['港湾']||[]).length,994) // 境港 is listed on both sides
 assert.equal(Object.values(places).flatMap(x=>x['漁港']||[]).length,2768)
})
test('個人が入力した未収録の路線はその会員の検索時だけ追加する',()=>{
 const original=at(23,4)
 const own=extraRoutes([{pref:23,line:'試験線',operator:'個別航路',name:'試験港',terms:'',row:2}])
 assert.equal(searchRoutes(original.concat(own),'試験線 試験港')[0].tag,'入力済み')
 assert.equal(searchRoutes(original,'試験線 試験港').length,0)
})

test('豊田市の旧表記と公開データは同じ系統にまとめ、検索語が最初の停留所に一致しても全停留所を返さない',()=>{
 const extras=extraRoutes(['山の田','西中山'].map((name,index)=>({operator:'とよたおいでんバス',line:'藤岡・豊田線（西中山経由）',pref:23,name,terms:name,row:index===0?2:null})))
 const search='藤岡・豊田線 山の田'
 assert.deepEqual(searchRoutes(extras,search).flatMap(g=>g.stops.map(s=>s.name)),['山の田'])
 assert.deepEqual(searchRoutes(bus(23).concat(extras),search).flatMap(g=>g.stops.map(s=>s.name)),['山の田'])
})

test('都道府県と交通手段ごとに会社を切り替え、単独の施設は各社の路線から分離する',()=>{
 for(const id of ids)for(const mode of [2,3,4]){
   const data=mode===2?bus(id):at(id,mode)
   const pages=transportCompanyPages(data,mode)
   const entries=pages.flatMap(p=>p.routes)
   assert.equal(entries.length,searchRoutes(data).length)
   for(const p of pages){
     assert.ok(p.operator&&p.count>0)
     assert.equal(p.count,p.routes.reduce((n,r)=>n+r.stops.length,0))
     assert.ok(p.routes.every(g=>g.pref===id&&g.directory===p.directory))
     if(p.directory)assert.equal(p.operator,mode===3?'空港一覧':'港一覧')
   }
 }
 assert.deepEqual(transportCompanyPages([],4),[])
})
test('愛知県で会社別に路線・乗り場を表示し、資料・検索語・手入力の区別を保つ',()=>{
 const b=bus(23)
 for(const filter of ['gtfs','mlit']){
   const toyota=transportCompanyPages(b,2,'豊田藤岡線 山の田',filter)
   assert.equal(toyota.length,1)
   assert.equal(toyota[0].operator,'名鉄バス株式会社')
   assert.equal(toyota[0].routes[0].line,'藤岡・豊田線（西中山経由）')
   assert.deepEqual(toyota[0].routes[0].stops.map(x=>x.name),['山の田'])
 }
 const companies=transportCompanyPages(b,2,'豊栄交通 加納経由 猿投神社前')
 assert.equal(companies.length,1)
 assert.equal(companies[0].operator,'豊栄交通株式会社')
 const route=companies[0].routes[0]
 assert.equal(route.line,'藤岡・豊田線（加納経由）')
 assert.equal(route.brand,'とよたおいでんバス')
 assert.deepEqual(route.stops.map(x=>x.name),['猿投神社前'])
 assert.ok(transportCompanyPages(b,2,'高岡ふれあいバス').some(p=>p.operator==='豊栄交通株式会社'&&p.routes.some(r=>r.line==='路線１')))
 const airline=transportCompanyPages(at(23,3),3).find(x=>x.operator==='全日本空輸（ANA）')
 assert.ok(airline.routes.every(x=>x.operator===airline.operator))
 assert.ok(airline.routes.some(x=>x.stops.some(s=>s.name==='中部国際空港')))
 const ferry=transportCompanyPages(at(23,4),4).find(x=>x.operator==='名鉄海上観光船')
 assert.ok(ferry.routes.every(x=>x.operator===ferry.operator))
 assert.ok(ferry.routes.some(x=>x.stops.some(s=>s.name==='師崎港')))
 assert.deepEqual(transportCompanyPages(at(23,4),4,'','places').map(x=>x.operator),['港一覧'])
 assert.ok(transportCompanyPages(at(23,3),3,'','routes').every(x=>!x.directory))
 const extras=extraRoutes([{pref:23,operator:'',name:'テスト港',line:'',row:0}])
 assert.equal(transportCompanyPages(extras,4)[0].operator,'事業者未設定')
})

test('出発地と同じ航空会社・船会社の同一路線だけ他県の到着空港・港を追加する',()=>{
 for(const [mode,routes,operator,line,names] of [
   [3,air,'全日本空輸（ANA）','中部 ～ 新千歳',['中部国際空港','新千歳空港']],
   [4,sea,'太平洋フェリー','名古屋〜仙台〜苫小牧',['名古屋港','仙台港','苫小牧（西港）']]
 ]){
   const all=unpackTransport(23,mode,routes,places,{operator,line})
   const match=all.find(x=>x.operator===operator&&x.line===line)
   assert.deepEqual(new Set(match.stops.map(x=>x.name)),new Set(names))
   assert.ok(match.stops.some(x=>x.pref===1))
   assert.ok(all.filter(x=>x!==match).every(x=>x.stops.every(s=>!s.pref)))
   assert.equal(at(23,mode).find(x=>x.operator===operator&&x.line===line).stops.length,1)
 }
})


test('豊田市からおいでんバスの全系統とGTFSの各停留所を開き、実際の運行会社別でも選べる',()=>{
 const data=bus(23)
 const raw=data.filter(g=>g.tag==='GTFS'&&g.service?.brand==='とよたおいでんバス')
 const pages=transportCompanyPages(data,2)
 const menu=withToyotaBusMenu(pages)
 assert.equal(menu.filter(p=>p.operator==='豊田市').length,1)
 const city=menu.find(p=>p.operator==='豊田市')
 const [main]=city.children
 assert.equal(main.operator,'とよたおいでんバス')
 assert.equal(main.routes.length,13)
 assert.equal(main.count,394)
 assert.equal(main.routes.length,raw.length)
 for(const item of raw){
   const matches=main.routes.filter(r=>r.line===item.service.line)
   assert.equal(matches.length,1)
   const [route]=matches
   assert.equal(route.operator,item.service.operator)
   assert.deepEqual(route.stops,item.stops)
   assert.ok(pages.some(p=>p.routes.includes(route)))
   const carriers=route.operator==='名鉄バス・豊栄交通'?['名鉄バス株式会社','豊栄交通株式会社']:[route.operator]
   for(const op of carriers)assert.ok(city.children.find(c=>c.operator===op).routes.includes(route))
 }
 assert.equal(city.children.find(p=>p.operator==='高岡ふれあいバス').routes.length,2)
 assert.ok(city.children.some(p=>p.operator==='藤岡地域ふじバス'))
 for(const child of city.children)assert.equal(child.count,child.routes.reduce((n,g)=>n+g.stops.length,0))
})
test('豊田市の子メニューは地域、キーワード、資料指定で絞り込まれ、他の地域と混ざらない',()=>{
 const aichi=bus(23),gifu=bus(21)
 const menu=(groups,q,f)=>withToyotaBusMenu(transportCompanyPages(groups,2,q,f)).find(p=>p.operator==='豊田市')
 for(const [filter,tag] of [['gtfs','GTFS'],['mlit','2022']]){
   const city=menu([...gifu,...aichi],'西中山経由 山の田',filter)
   const [company]=city.children
   assert.equal(company.operator,'とよたおいでんバス')
   assert.deepEqual(company.routes.map(x=>[x.pref,x.operator,x.line,x.tag,x.stops.map(s=>s.name)]),
     [[23,'名鉄バス株式会社','藤岡・豊田線（西中山経由）',tag,['山の田']]])
 }
 assert.equal(menu(gifu,''),undefined)
 assert.equal(menu(aichi,'該当しない路線名です'),undefined)
 const extra=extraRoutes([{mode:2,operator:'名鉄バス',line:'豊田市〜中部国際空港',pref:23,name:'豊田市'}])
 const city=menu([...aichi,...extra],'')
 assert.equal(city.children.filter(c=>c.operator.startsWith('名鉄バス')).length,1)
})

test('全都道府県で掲載地名が開閉でき、地名そのものは会社として並ばない',()=>{
 for(const id of ids){
   const groups=bus(id)
   const pages=withMunicipalBusMenus(transportCompanyPages(groups,2))
   const indexed=new Set(groups.flatMap(g=>g.cities))
   assert.ok(indexed.size)
   assert.deepEqual(new Set(pages.filter(p=>p.children).map(p=>p.operator)),indexed)
   for(const p of pages){
     if(!p.children){assert.ok(!indexed.has(p.operator));continue}
     assert.equal(p.pref,id)
     assert.ok(p.children.length)
     assert.equal(new Set(p.children.map(x=>x.operator)).size,p.children.length,p.operator)
     for(const c of p.children){
       assert.notEqual(c.operator,p.name)
       assert.equal(c.city,p.operator)
       assert.ok(c.routes.length)
       assert.equal(c.count,c.routes.reduce((n,r)=>n+r.stops.length,0))
       assert.ok(c.routes.every(r=>r.pref===id&&(!r.unverified||c.unverified)))
     }
   }
 }
})
test('港区は2つの区内サービスに加え乗り入れ会社も表示し、県や資料を混同しない',()=>{
 const rows=bus(13)
 const menus=(groups,q='',filter='')=>withMunicipalBusMenus(transportCompanyPages(groups,2,q,filter),true)
 const port=menus([...rows,...bus(23)]).find(m=>m.operator==='東京都港区')
 assert.ok(port.children.some(c=>c.operator==='東京都交通局'))
 assert.ok(port.children.some(c=>c.operator.startsWith('東急バス')))
 assert.equal(port.children.filter(c=>c.operator.includes('モビリティサービス')).length,1)
 assert.ok(port.children.every(c=>c.routes.every(r=>r.pref===13)))
 const [fuji]=menus(rows,'東京都港区 ちぃばす 神谷町駅前','mlit').find(m=>m.name==='港区').children
 assert.equal(fuji.operator,'株式会社フジエクスプレス')
 assert.ok(fuji.routes.some(r=>r.line==='麻布東ルート'&&r.stops.length===1&&r.stops[0].name==='神谷町駅前'))
 assert.deepEqual(menus(rows,'ちぃばす','gtfs'),[])
 const split=menus([1,2].flatMap(p=>unpackBus(p,[['共通'],[['会社'+p,'路線',[0],'GTFS','']],{'同名町':[0]}])))
 assert.deepEqual(split.filter(m=>m.children).map(m=>m.children[0].operator).sort(),['会社1','会社2'])
})
