import test from 'node:test'
import assert from 'node:assert/strict'
import {journeyChoices} from '../public/transport-sheet.js'
import {regions} from '../public/japan-regions.js'
import {endpointValues,endpointMode,preferredCompany,stopIndex,findStops,localRoutes,railCompanyPages,defaultPrefecture,modes} from '../public/stop-search.js'

const index=stopIndex([])
test('駅名、事業者の略称、路線名を組み合わせて検索する',()=>{
 const stations=findStops(index,'　名鉄 猿投　三河線 ','最寄り駅')
 assert.deepEqual(stations.map(x=>x.name),['猿投駅'])
 assert.equal(findStops(index,'猿投駅')[0].name,'猿投駅')
 assert.deepEqual(findStops(index,'梅坪駅 名鉄','最寄り駅').map(x=>x.line).sort(),['三河線','豊田線'])
 assert.ok(findStops(index,'ＪＲ　東京駅').some(x=>x.name==='東京駅'))
 assert.equal(findStops(index,'該当しない仮の事業者名').length,0)

})
test('バス停名はそのまま使い、同じ地名の駅と区別できる',()=>{
 assert.deepEqual(findStops(index,'豊田藤岡線 おいでんバス 山の田','最寄りバス停').map(x=>x.name),['山の田'])
 assert.equal(findStops(index,'梅坪駅','最寄りバス停')[0].name,'梅坪駅')
 assert.ok(findStops(index,'山の田','最寄り駅').every(x=>x.type==='最寄り駅'))
 assert.equal(findStops(index,'猿投神社前 加納')[0].type,'最寄りバス停')
})
test('入力済みの行番号を保ち、同じ候補の二重表示や他の会員への持ち越しを防ぐ',()=>{
 const rows=[{},{type:'最寄り駅',name:'猿投',operator:'名鉄',line:'三河線'},
   {type:'最寄りバス停',name:'山の田',operator:'おいでんバス',line:'豊田藤岡線'},
   {type:'最寄りバス停',name:'仮の停留所',operator:'試験バス'}, {by:'徒歩'}]
 const mine=stopIndex(rows)
 assert.deepEqual(findStops(mine,'','entered').map(x=>x.row),[1,2,3])
 assert.deepEqual(findStops(mine,'名古屋鉄道 猿投駅').map(x=>x.row),[1])
 assert.deepEqual(findStops(mine,'山の田','最寄りバス停').map(x=>x.row),[2])
 assert.equal(findStops(mine,'仮の停留所')[0].row,3)
 const mikawa=localRoutes(mine,0,[23]).filter(x=>x.line==='三河線')
 assert.equal(mikawa.length,1)
 assert.equal(mikawa[0].items.find(x=>x.name==='猿投駅').row,1)
 assert.equal(localRoutes(mine,2,[23],'西中山経由').length,1)
 assert.equal(findStops(stopIndex([]),'試験バス').length,0)
 assert.equal(rows[1].name,'猿投')
})

test('求人検索と共通の11地方・47都道府県でJR旅客6社の在来線を鉄道タブから分ける',()=>{
 assert.deepEqual(modes,['鉄道','JR','バス','飛行機','船','新幹線'])
 assert.equal(regions.length,11)
 const all=regions.flatMap(([,ids])=>ids)
 assert.equal(new Set(all).size,47)
 assert.ok(index.every(x=>all.includes(x.pref)&&x.mode>=0&&x.mode<modes.length))
 const operators=new Set(['JR北海道','JR東日本','JR東海','JR西日本','JR四国','JR九州'])
 assert.deepEqual(new Set(index.filter(x=>x.mode===1).map(x=>x.operator)),operators)
 assert.equal(index.filter(x=>x.mode===1).length,4737)
 assert.equal(index.filter(x=>x.mode===0).length,5720)
 for(const id of all){
   const jr=localRoutes(index,1,[id]),rail=localRoutes(index,0,[id])
   assert.equal(jr.length>0,id!==47)
   assert.ok(rail.length+jr.length>0)
   assert.ok(jr.every(r=>operators.has(r.operator)))
   assert.ok(rail.every(r=>!operators.has(r.operator)))
   assert.ok([...rail,...jr].every(r=>!r.line.includes('新幹線')&&r.items.every(s=>s.pref===id)))
   assert.ok(localRoutes(index,2,[id]).length>0)
 }
 assert.equal(localRoutes(index,0,[47])[0].line,'ゆいレール')
 assert.equal(localRoutes(index,0,[13],'名鉄 猿投駅').length,0)
 assert.ok(localRoutes(index,0,[23],'名鉄 猿投駅').some(r=>r.line==='三河線'))
 assert.ok(localRoutes(index,0,[23]).some(r=>r.line==='城北線'))
})
test('愛知県は在来線5路線。県境をまたぐ東海道本線は県内の駅だけを表示する',()=>{
 const aichi=localRoutes(index,1,[23])
 assert.deepEqual(aichi.map(r=>r.line).sort(),['中央本線','飯田線','東海道本線','武豊線','関西本線'].sort())
 assert.ok(aichi.every(r=>r.operator==='JR東海'))
 const names=id=>localRoutes(index,1,[id]).find(r=>r.line==='東海道本線').items.map(x=>x.name)
 assert.ok(names(23).includes('名古屋駅')&&names(23).includes('三河安城駅'))
 assert.ok(!names(23).includes('岐阜駅')&&names(21).includes('岐阜駅'))
 assert.ok(!names(21).includes('名古屋駅'))
 assert.ok(localRoutes(index,1,[13]).some(r=>r.line==='山手線'))
 assert.ok(localRoutes(index,1,[27]).some(r=>r.line==='大阪環状線'))
})
test('登録済みのJR在来線は別名でも重ねず、新幹線の保存行には触れない',()=>{
 const rows=[{type:'最寄り駅',operator:'JR東海',line:'東海道新幹線',name:'名古屋駅'},
   {type:'最寄り駅',operator:'東海旅客鉄道',line:'東海道本線',name:'名古屋'}]
 const mine=stopIndex(rows)
 const jr=localRoutes(mine,1,[23])
 const matches=jr.find(x=>x.line==='東海道本線').items.filter(x=>x.name==='名古屋駅')
 assert.deepEqual(matches.map(x=>x.row),[1])
 assert.ok(!jr.some(r=>r.line.includes('新幹線')))
 assert.equal(rows[0].line,'東海道新幹線')
 assert.equal(mine[0].row,0)
})
test('空港、港、バス停は現在の地域の乗り場だけを示し、別地域から同一路線を見られる',()=>{
 const names=(pref,mode,q)=>localRoutes(index,mode,[pref],q).flatMap(r=>r.items.map(x=>x.name))
 assert.deepEqual(names(23,2,'山の田'),['山の田'])
 assert.deepEqual(names(23,3,'ANA 新千歳'),['中部国際空港'])
 assert.deepEqual(names(1,3,'ANA セントレア'),['新千歳空港'])
 assert.deepEqual(names(23,4,'太平洋フェリー'),['名古屋港'])
 assert.deepEqual(names(4,4,'太平洋フェリー'),['仙台港'])
 assert.deepEqual(names(1,4,'太平洋フェリー'),['苫小牧港'])
})
test('初期の地域は現住所、実家住所、愛知県の順に使用する',()=>{
 assert.equal(defaultPrefecture({pref:'京都府',homePref:'北海道'}),26)
 assert.equal(defaultPrefecture({same:true,pref:'京都府',homePref:'北海道'}),1)
 assert.equal(defaultPrefecture({homePref:'福岡県'}),40)
 assert.equal(defaultPrefecture(),23)
})

test('47都道府県の会社別ページで、県内の路線と登録候補を漏れなく1社ずつ表示する',()=>{
 for(const id of regions.flatMap(([,ids])=>ids)){
   for(const mode of [0,1]){
     const pages=railCompanyPages(index,mode,[id])
     const all=localRoutes(index,mode,[id])
     assert.equal(new Set(pages.map(p=>p.operator)).size,pages.length)
     assert.equal(pages.flatMap(p=>p.routes).length,all.length)
     assert.equal(pages.reduce((n,p)=>n+p.count,0),all.reduce((n,r)=>n+r.items.length,0))
     for(const {operator,routes,count} of pages){
       assert.ok(routes.length&&count)
       assert.ok(routes.every(r=>r.operator===operator&&r.items.every(x=>x.pref===id&&x.mode===mode)))
     }
   }
 }
})
test('同じ県内の名鉄・近鉄・愛環が混ざらず、県をまたぐ路線は選択県の駅だけを表示する',()=>{
 const aichi=railCompanyPages(index,0,[23])
 assert.equal(aichi.length,9)
 const meitetsu=aichi.find(p=>p.operator==='名鉄')
 assert.ok(meitetsu.routes.some(r=>r.line==='三河線'))
 assert.ok(meitetsu.routes.some(r=>r.line==='豊田線'))
 assert.equal(meitetsu.routes.length,17)
 const loop=aichi.find(p=>p.operator==='愛知環状鉄道')
 assert.deepEqual(loop.routes.map(x=>x.line),['愛知環状鉄道線'])
 const kintetsu=aichi.find(p=>p.operator==='近畿日本鉄道（近鉄）')
 assert.deepEqual(kintetsu.routes.map(r=>r.line),['名古屋線'])
 const mie=railCompanyPages(index,0,[24]).find(p=>p.operator===kintetsu.operator)
 assert.ok(mie.routes.length>1)
 const localStations=p=>p.routes.find(r=>r.line==='名古屋線').items.map(x=>x.name)
 assert.ok(localStations(kintetsu).includes('近鉄名古屋駅'))
 assert.ok(!localStations(kintetsu).includes('津駅'))
 assert.ok(localStations(mie).includes('津駅')&&!localStations(mie).includes('近鉄名古屋駅'))
 assert.deepEqual(railCompanyPages(index,1,[22]).map(p=>p.operator),['JR東海','JR東日本'])
 assert.equal(railCompanyPages(index,1,[47]).length,0)
})
test('既存の会員の略称が同一会社のリンクに統合され、登録行番号を保持する',()=>{
 const mine=stopIndex([{},{type:'最寄り駅',operator:'名鉄',line:'三河線',name:'猿投'}])
 const pages=railCompanyPages(mine,0,[23])
 assert.equal(pages.length,9)
 const mikawa=pages.find(p=>p.operator==='名鉄').routes.find(r=>r.line==='三河線')
 assert.deepEqual(mikawa.items.filter(s=>s.name==='猿投駅').map(s=>s.row),[1])
 const tokyo=railCompanyPages(index,0,[13]).map(p=>p.operator)
 for(const name of ['東京メトロ','東武鉄道','京成電鉄','西武鉄道','小田急電鉄','東急電鉄'])assert.ok(tokyo.includes(name))
})

test('区間選択は最寄りまでの徒歩・自動車と区別し、会社・路線・乗り物を反映する',()=>{
 const station=findStops(index,'名鉄 猿投 三河線')[0]
 assert.equal(findStops(index,'名古屋鉄道 猿投 三河線')[0].operator,'名鉄')
 assert.equal(endpointValues({operator:'名鉄バス',type:'最寄りバス停'}).operator,'名鉄バス')
 const meitetsu=endpointValues({...station,by:'自動車'})
 assert.deepEqual(meitetsu,{operator:'名鉄',line:'三河線',by:'電車'})
 assert.equal(endpointMode(meitetsu),0)
 const matches=railCompanyPages(index,0,[23],'梅坪駅 名鉄')
 const choice=preferredCompany(matches,meitetsu)
 assert.equal(matches[choice].operator,meitetsu.operator)
 assert.equal(matches[choice].routes[0].line,'三河線')
 assert.ok(matches[choice].routes[0].items.some(x=>x.name==='梅坪駅'))
 assert.equal(endpointValues(findStops(index,'東山線 栄駅')[0]).by,'地下鉄')
 assert.equal(endpointMode(endpointValues(findStops(index,'JR東海 名古屋駅 東海道本線')[0])),1)
 for(const [mode,by] of [[2,'バス'],[3,'飛行機'],[4,'船']]){
   const data=endpointValues({mode,operator:'事業者',line:'路線',by:'徒歩'})
   assert.deepEqual(data,{operator:'事業者',line:'路線',by})
   assert.equal(endpointMode(data),mode)
   assert.deepEqual(endpointValues({mode},data),data)
   assert.deepEqual(endpointValues({mode},meitetsu),{by,operator:'',line:''})
 }
})

test('交通費の共通検索で選択行・未完の区間・追加先を判別し、上限を守る',()=>{
 const complete={from:'猿投駅',to:'梅坪駅'}
 const rows=[complete,{from:'梅坪駅'},{}]
 const auto=journeyChoices(rows,undefined,30)
 assert.equal(auto.index,1)
 assert.equal(auto.options[1].key,'to')
 assert.equal(auto.options[2].key,'from')
 assert.equal(journeyChoices(rows,0,30).index,0)
 assert.equal(journeyChoices(rows,2,30).index,2)
 assert.equal(journeyChoices([{suggestedFrom:'梅坪駅'}],undefined,30).options[0].key,'to')
 const add=journeyChoices([complete],undefined,30)
 assert.equal(add.index,1)
 assert.equal(add.options[1].key,'to')
 assert.match(add.options[1].label,/新しい区間/)
 const full=journeyChoices(Array(30).fill(complete),undefined,30)
 assert.equal(full.options.length,30)
 assert.ok(full.index<30)
 assert.equal(rows.length,3)
})

test('新幹線をJR在来線から独立させ、同一路線の他県の到着駅も検索できる',()=>{
 const mode=modes.indexOf('新幹線')
 const local=localRoutes(index,mode,[23])
 assert.deepEqual(local.map(r=>r.line),['東海道新幹線'])
 assert.deepEqual(local[0].items.map(x=>x.name),['豊橋駅','三河安城駅','名古屋駅'])
 const service=endpointValues(local[0].items.at(-1))
 assert.deepEqual(service,{by:'新幹線',operator:'JR東海',line:'東海道新幹線'})
 assert.equal(endpointMode(service),mode)
 const dest=railCompanyPages(index,mode,[23],'東京駅',service)
 assert.deepEqual(dest.flatMap(p=>p.routes.flatMap(r=>r.items.map(x=>x.name))),['東京駅'])
 assert.equal(localRoutes(index,mode,[23],'山陽新幹線',service).length,0)
 const localTrain=localRoutes(index,1,[23],'岐阜駅',{operator:'JR東海',line:'東海道本線'})
 assert.ok(localTrain.some(r=>r.items.some(x=>x.name==='岐阜駅')))
 assert.ok(localTrain.every(r=>r.line==='東海道本線'))
})
test('入力済みの旧バス名からも選んだ事業者・経由地と停留所を区別する',()=>{
 const rows=[{type:'最寄りバス停',operator:'豊田市',line:'とよたおいでんバス1藤岡・豊田線（加納経由）',name:'豊田市',pref:23},
   {type:'最寄りバス停',operator:'おいでんバス',line:'豊田藤岡線',name:'山の田'}]
 const [first,second]=stopIndex(rows)
 assert.deepEqual(endpointValues(first),{operator:'豊栄交通株式会社',line:'藤岡・豊田線（加納経由）',by:'バス'})
 assert.deepEqual(endpointValues(second),{operator:'名鉄バス株式会社',line:'藤岡・豊田線（西中山経由）',by:'バス'})
 assert.equal(first.name,'豊田市')
 assert.equal(second.name,'山の田')
 assert.equal(rows[0].operator,'豊田市')
})
