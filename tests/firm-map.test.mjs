import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {japanDrawing,prefStats,mapBlue,mountFirmMap,siteTable,focusRegions,inRegion,regionFrame} from '../public/firm-map.js'
import {makeUI} from '../public/atlas-charts.js'
import {blue} from '../public/regions.js'
const geo=JSON.parse(readFileSync('public/map/jp.json','utf8'))
const features=geo.features
const names={A:'東海技研',B:'中部電機',C:'北海工業',23211:'豊田市','01100':'札幌市','01':'北海道',23:'愛知県'}
const a={pref:'23',siteId:'A',company:'A',city:'23211',site:'豊田第1工場'}
const c={state:{},data:{name:(_,id)=>names[id]},rows:[
 {...a,id:1},{...a,id:2},{...a,id:3,siteId:'B',company:'B'},
 {pref:'01',siteId:'C',id:4,company:'C',site:'札幌技術センター',city:'01100'}
]}

test('事業所・工場情報の全国図は47都道府県の面と11地方のラベルを表示',()=>{
 const html=japanDrawing(features)
 assert.equal((html.match(/data-fm-pref=/g)||[]).length,47)
 assert.equal((html.match(/<text /g)||[]).length,13)
 assert.equal((html.match(/data-fm-count=/g)||[]).length,2)
 for(const id of ['01','47'])assert.ok(html.includes('data-fm-open="'+id+'"'))
 assert.equal((html.match(/data-fm-region=/g)||[]).length,9)
 for(const name of focusRegions)assert.ok(html.includes('data-fm-region="'+name+'"'))
 assert.match(html,/北海道/)
 assert.match(html,/沖縄/)
 assert.doesNotMatch(html,/NaN|undefined|Infinity|<path [^>]*d=""/)
})
test('都道府県別の求人件数・重複を除いた拠点数と青の濃淡',()=>{
 const values=key=>Object.fromEntries(prefStats(c,features,key).map(s=>[s.id,s.value]))
 const jobs=values('jobs'),sites=values('sites')
 assert.deepEqual([jobs['23'],sites['23'],jobs['01'],sites['47']],[3,2,1,0])
 assert.equal(mapBlue(0,0),'#f7f9fc')
 assert.equal(mapBlue(12,12),blue.at(-1))
 const red=v=>parseInt(mapBlue(v,12).slice(1,3),16)
 for(let v=1;v<=12;v++)assert.ok(red(v)<red(v-1))
})

test('県の選択や指標変更では全国図・拡大図の表示範囲を変えず、求人へ自動遷移しない',async t=>{
 const prior=global.fetch
 t.after(()=>{global.fetch=prior})
 global.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync('public/'+url))})
 const select={dataset:{},setAttribute(k,v){this[k]=v}},metric={selectedOptions:[{textContent:'求人件数'}]}
 const buttons=['in','out','fit'].map(map=>({dataset:{map}}))
 const paths=features.map(f=>({
  dataset:{fmPref:f.id},classList:{toggle(){}},querySelector(){return {}},
  setAttribute(k,v){this[k]=v},getBBox(){return {x:500,y:400,width:100,height:50}},
  closest(){return this}
 }))
 const svg={viewBox:'-10 -5 1020 716',querySelectorAll:()=>paths,querySelector:()=>null,getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}}
 const info={},legend={},list={},back={focus(){}},overlay={setAttribute(k,v){this[k]=v}}
 const labels={setAttribute(k,v){this[k]=v}},shapes={...labels},layer={...labels,querySelectorAll:()=>[]}
 const cityLabels={...labels},town={querySelectorAll:()=>[]},pinInfo={},pages={}
 const elements={'.fm-labels':cityLabels,'.fm-town':town,'.fm-pages':pages,'.fm-pin-info':pinInfo,'.fm-names':labels,'.fm-shapes':shapes,'.fm-cities':layer,'.fm-overlay':overlay,'.fm-back':back,'.fm-scope':{},'.map':{setAttribute(){},classList:{toggle(){},add(){}}},'.legend':legend,'.fm-table':list,'.fm-svg':svg,
  '[data-fm-metric]':metric,'.jp-figures':{querySelector:()=>select},'.fm-info':info}
 const host={querySelector:s=>elements[s],querySelectorAll:()=>buttons}
 const ui=makeUI(c)
 const stop=mountFirmMap(host,c,ui)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(select.value,'23')
 assert.match(legend.innerHTML,/3件/)
 assert.deepEqual([...list.innerHTML.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(m=>m[1]),['№','企業名','事業所・工場名','所在地','求人件数'])
 assert.doesNotMatch(list.innerHTML,/上位10件|北海道|札幌/)
 assert.match(list.innerHTML,/愛知県の事業所・工場一覧/)
 assert.match(list.innerHTML,/2拠点　求人 3件/)
 assert.match(list.innerHTML,/1<\/th><td>東海技研<\/td><td><button [^>]*data-fm-site="A"[^>]*>豊田第1工場.*?<\/button><\/td><td>愛知県豊田市<\/td><td>.*?>2件 /)
 assert.match(list.innerHTML,/2<\/th><td>中部電機<\/td>.*?>1件 /)
 const linked=[...list.innerHTML.matchAll(/data-jump="(\d+)"/g)].map(m=>ui.links[+m[1]].list.map(j=>j.id))
 assert.deepEqual(linked,[[1,2],[3]])
 const click=id=>svg.onclick({target:paths.find(p=>p.dataset.fmPref===id)})
 click('01')
 assert.match(list.innerHTML,/北海工業.*札幌技術センター.*北海道札幌市/)
 assert.doesNotMatch(list.innerHTML,/愛知県|東海技研/)
 const linkCount=ui.links.length
 assert.match(info.innerHTML,/1件/)
 assert.equal(svg.viewBox,'-10 -5 1020 716')
 buttons[0].onclick()
 const zoomed=svg.viewBox
 assert.ok(zoomed)
 click('23')
 click('23')
 assert.match(info.innerHTML,/3件/)
 metric.value='sites'
 metric.onchange()
 assert.equal(select.value,'23')
 assert.match(info.innerHTML,/2拠点/)
 assert.match(list.innerHTML,/2拠点　求人 3件/)
 assert.equal(ui.links.length,linkCount)
 assert.match(info.innerHTML,/3件/)
 click('47')
 assert.match(info.innerHTML,/0拠点/)
 assert.match(list.innerHTML,/沖縄県に該当する事業所・工場はありません/)
 assert.doesNotMatch(list.innerHTML,/data-jump|札幌|豊田/)
 select.value='01'
 select.onchange()
 assert.match(list.innerHTML,/北海工業/)
 assert.equal(svg.viewBox,zoomed)
 const regions={東北:6,関東:7,甲信越:3,東海:4,北陸:3,関西:6,中国:5,四国:4,九州:7}
 for(const [name,len] of Object.entries(regions)){
  const group={dataset:{fmRegion:name}}
  svg.onclick({target:{closest:()=>group}})
  assert.equal(overlay.display,'none')
  assert.equal(back.hidden,false)
  assert.equal(paths.filter(p=>p.display==='inline').length,len)
  assert.ok(paths.every(p=>(p.display==='inline')===inRegion(p.dataset.fmPref,name)))
  assert.equal(select.value,name)
  assert.equal((labels.innerHTML.match(/data-fm-open=/g)||[]).length,len)
  assert.doesNotMatch(labels.innerHTML,/NaN|undefined|Infinity/)
  assert.ok(list.innerHTML.includes(name+'地方の事業所・工場一覧'))
  const area=svg.viewBox
  assert.notEqual(area,zoomed)
  if(name==='東海'){
   assert.match(list.innerHTML,/2拠点　求人 3件/)
   assert.doesNotMatch(list.innerHTML,/北海工業/)
   assert.match(labels.innerHTML,/愛知県.*[\s\S]*3件/)
   await svg.onclick({target:{closest:()=>({dataset:{fmOpen:'23'}})}})
   assert.equal(shapes.display,'none')
   assert.equal(labels.display,'none')
   assert.match(layer.innerHTML,/data-fm-city="23201"/)
   assert.match(layer.innerHTML,/豊田市　3件/)
   assert.match(layer.innerHTML,/名古屋市中区/)
   assert.doesNotMatch(layer.innerHTML,/岐阜市|北海道|札幌市/)
   assert.equal(metric.value,'jobs')
   assert.equal(select.value,'23')
   const localBox=svg.viewBox
   svg.onclick({target:{closest:()=>({dataset:{fmCity:'23201'}})}})
   assert.match(list.innerHTML,/豊橋市に該当する事業所・工場はありません/)
   svg.onclick({target:{closest:()=>({dataset:{fmCity:'23211'}})}})
   assert.match(list.innerHTML,/豊田市の事業所・工場一覧/)
   assert.equal(svg.viewBox,localBox)
   assert.match(cityLabels.innerHTML,/豊田市/)
   assert.match(cityLabels.innerHTML,/3件/)
   assert.match(pages.innerHTML,/次へ/)
   await svg.onclick({target:{closest:()=>({dataset:{fmPlace:'23211'}})}})
   assert.equal(layer.display,'none')
   assert.equal(cityLabels.display,'none')
   assert.equal((town.innerHTML.match(/data-fm-pin=/g)||[]).length,2)
   assert.match(pinInfo.innerHTML,/東海技研[\s\S]*豊田第1工場[\s\S]*2件/)
   svg.onclick({target:{closest:()=>({dataset:{fmPin:'1'}})}})
   assert.match(pinInfo.innerHTML,/中部電機[\s\S]*求人 1件/)
   assert.match(list.innerHTML,/豊田市の事業所・工場一覧/)
   assert.equal(select.disabled,true)
   back.onclick()
   assert.equal(layer.display,'inline')
   assert.equal(svg.viewBox,localBox)
   assert.equal(select.value,'23211')
   await svg.onclick({target:{closest:()=>({dataset:{fmPlace:'23201'}})}})
   assert.match(pinInfo.innerHTML,/ありません/)
   assert.doesNotMatch(town.innerHTML,/data-fm-pin=/)
   back.onclick()
   back.onclick()
   assert.equal(svg.viewBox,area)
   assert.equal(metric.value,'sites')
   assert.equal(select.value,'東海')
   assert.equal(labels.display,'inline')
   assert.equal(layer.innerHTML,'')
   click('23')
   assert.match(list.innerHTML,/愛知県の事業所・工場一覧/)
   assert.equal(svg.viewBox,area)
   click('21')
   assert.match(list.innerHTML,/岐阜県に該当する事業所・工場はありません/)
   assert.equal(svg.viewBox,area)
  }
  back.onclick()
  assert.equal(overlay.display,'inline')
  assert.equal(select.value,'01')
  assert.equal(back.hidden,true)
  assert.equal(svg.viewBox,zoomed)
  assert.ok(paths.every(p=>p.display==='inline'))
 }
 assert.deepEqual(regionFrame([{x:10,y:20,width:40,height:80},{x:30,y:5,width:80,height:20}]).map(Math.round),[3,-2,114,109])
 buttons[2].onclick()
 assert.equal(svg.viewBox,'-10 -5 1020 716')
 stop()
})

test('選択県の拠点は件数上限なしで表示し、企業と施設の表示名をエスケープする',()=>{
 const rows=Array.from({length:15},(_,i)=>({...a,siteId:'S'+i,site:'工場<'+i+'>'}))
 const html=siteTable(c,makeUI(c),{name:'愛知県',rows})
 assert.equal((html.match(/scope="row"/g)||[]).length,15)
 assert.match(html,/15拠点　求人 15件/)
 assert.match(html,/工場&lt;14&gt;/)
 assert.doesNotMatch(html,/工場<14>/)
})
