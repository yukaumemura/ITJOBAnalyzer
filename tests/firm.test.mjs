import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createSample,emptyFilters,months} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {makeContext,distribution,genres,tech,profileOf,project} from '../public/firm-model.js'
import {menus,figures,figureUI} from '../public/firm-common.js'
import {firmMenu} from '../public/firm-view.js'
import {initial,panels} from '../public/firm-tabs.js'
const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const index=createIndex(data)
const scope=(f={},q={},month='2026-11')=>Object.assign(makeContext(data,{...emptyFilters(),...f},month,index,q,[]),{state:initial(),today:'2026-12-20'})
test('企業分析メニューは20項目の選択、従来のリンク、勤務地を反映',()=>{
 for(const [k,t] of menus){
   const rail=firmMenu(data,emptyFilters(),k)
   assert.match(rail,/企業分析メニュー[\s\S]*表示モード[\s\S]*全国/)
   assert.equal((rail.match(/data-st="tab"/g)||[]).length,20)
   assert.equal((rail.match(/aria-pressed="true"/g)||[]).length,1)
   assert.ok(rail.includes(`data-val="${k}" aria-pressed="true"`))
   assert.ok(rail.includes(`<span>${t}</span>`))
 }
 assert.match(firmMenu(data,{city:'23211'},'award'),/愛知県[\s\S]*data-val="education" aria-pressed="true"/)
 assert.match(firmMenu(data,{more:{locations:['23211-T01','21204']}},'plan'),/愛知県・岐阜県[\s\S]*data-val="gap" aria-pressed="true"/)
})
const toyota={company:'C003',pref:'23',city:'23211'}
for(const f of [toyota,{}, {company:'C004'}])test('All 20 panels and 30 graphs '+JSON.stringify(f),()=>{
 const c=scope(f),seen=new Set()
 assert.ok(c.rows.length)
 assert.equal(menus.length,20)
 const errors=[]
 for(const [key] of menus){
  try{
   let u=figureUI(c)
   const str=panels[key](c,u)
   if(key==='research'){
     const chart=u.charts.find(x=>x.no===1)
     assert.match(chart.html,/<svg[\s\S]*?<table aria-label="働き方と育成制度の比較">[\s\S]*?>№<\/th>/)
     assert.deepEqual(chart.rows.slice(1).map(r=>r[0]),[1,2,3,4,5,6])
     assert.match(chart.html,/点<\/td>/)
   }
   const found=str.match(/.{0,45}(?:NaN|Infinity|undefined|\[object Object\]).{0,42}/)
   if(found)errors.push(key+' '+found[0])
   for(const d of u.charts)if(d.no){seen.add(d.no);assert.equal(figures[d.no][1],key)}
  }catch(e){errors.push(key+' '+e.stack.split('\n').slice(0,3).join(' '))}
 }
 assert.deepEqual(errors,[])
 assert.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:30},(_,i)=>i+1))
})
test('Drill down through site, department, project and skill',()=>{
 const c=scope(toyota),j=c.rows[0]
 const q={project:project(j),tag:tech(j,'language')[0],genre:'language'}
 const x=scope({...toyota,siteId:j.siteId,dept:j.dept},q)
 assert.ok(x.rows.some(a=>a.id===j.id))
 assert.ok(x.rows.every(a=>project(a)===q.project&&a.siteId===j.siteId&&a.dept===j.dept))
 assert.ok(c.rows.every(j=>distribution(j).reduce((v,a)=>v+a,0)===1000))
 assert.ok(genres.length>=40)
 for(const [k] of genres)assert.ok(Array.isArray(tech(j,k)),k)
 assert.equal(profileOf(c.rows).open,c.rows.reduce((n,j)=>n+j.seats,0))
})

import {validateAlert,publicPosts} from '../lib/alerts.mjs'
import {profileForComparison,incident,priority,shiftFacts} from '../public/firm-model.js'
test('Headcount, urgency and incident are separate and survive a live board read',()=>{
 const today='2026-11-01',terms={count:6,end:'2026-12-21'}
 const helpers={need:(s,n)=>{assert.ok(s&&s.length<=n);return s},check:v=>assert.ok(v)}
 const value={incident:0,reason:'増員',until:'2026-12-01',dispatch:{level:5,count:3},free:{level:2,count:3},secured:2,occurred:'2026-10-31T10:10',plan:'改善',progress:40,due:'2026-11-28',weekend:'なし'}
 const alert=validateAlert(value,terms,today,helpers)
 assert.throws(()=>validateAlert({...value,progress:110},terms,today,helpers))
 assert.throws(()=>validateAlert({...value,incident:6},terms,today,helpers))
 const j=scope(toyota).rows[0]
 const posts=publicPosts([{status:'発行中',id:'p1',source:j.id,terms,alert,targets:[{paused:false}]}],today)
 const c=makeContext(data,{...emptyFilters(),...toyota},'2026-11',index,{hot:'5'},posts)
 assert.equal(c.rows.length,1)
 assert.equal(incident(c,j),0)
 assert.equal(priority(c,j),5)
 assert.equal(c.alerts[0].alert.progress,40)
 assert.equal(publicPosts([{status:'発行中',id:'p1',source:j.id,terms,alert,targets:[{paused:false}]}],'2026-12-02')[0].alert,null)
})
test('Profiles stay distinct, honor restricted data',()=>{
 const c=scope(toyota)
 c.personal=profileForComparison(data,null,null)
 assert.ok(panels.fit(c,figureUI(c)).includes('照合体験用'))
 c.personal=profileForComparison(data,null,{displayName:'テスト',city:'23211',role:'インフラ'})
 assert.equal(c.personal.skills.length,0)
 assert.equal(c.personal.area,'豊田市')
 assert.ok(!panels.fit(c,figureUI(c)).includes('照合体験用'))
 assert.ok(!panels.trade(c,figureUI(c)).includes('取引関係と単価の試算'))
 c.permissions=true
 assert.ok(panels.trade(c,figureUI(c)).includes('取引関係と単価の試算'))
})
test('Search intersections, graph controls and empty periods',()=>{
 const c=scope(toyota,{checks:['日勤のみ','転勤なし']})
 assert.ok(c.rows.length>0&&c.rows.every(j=>shiftFacts(j).日勤のみ&&j.transfer==='なし'))
 Object.assign(c.state,{tech:'os',ax:'g-os',ay:'site',box:'ot',compareBy:'custom',companies:['C007'],span:'10',account:'group',money:'5'})
 for(const name of ['finance','matrix','pay','peers']){
  const u=figureUI(c),html=panels[name](c,u)
  assert.doesNotMatch(html,/NaN|Infinity|undefined/)
  assert.ok(u.charts.length)
 }
 assert.equal(scope(toyota,{salary:'20000'}).rows.length,0)
})

import {prefStats,siteDetail,wireSites} from '../public/firm-map.js'
import {layers} from '../public/atlas-map.js'
test('事業所・工場情報の全指標を絞り込んだ求人から県別に再集計できる',()=>{
 const c=scope({company:'C003'})
 const {features}=JSON.parse(readFileSync('public/map/jp.json','utf8'))
 for(const key of ['jobs','sites',...layers.map((_,i)=>String(i))]){
  const stats=prefStats(c,features,key)
  assert.equal(stats.length,47)
  assert.equal(stats.reduce((sum,s)=>sum+s.rows.length,0),c.rows.length)
  assert.ok(stats.every(s=>s.rows.every(j=>j.pref===s.id)&&s.desc))
 }
})

test('選択した拠点だけの詳細表を直下に開き、別拠点の選択と再クリックで切替・閉じる',()=>{
 const c=scope({company:'C003'})
 const [first,second]=[...new Set(c.rows.map(j=>j.siteId))]
 const list={querySelector(selector){return selector==='.fm-detail-row'?detail:active}}
 let detail,active
 const button=id=>({
  dataset:{fmSite:id},
  setAttribute(k,v){assert.equal(k,'aria-expanded');active=v==='true'?this:null},
  closest(selector){return selector==='tr'?{insertAdjacentHTML:(pos,html)=>{
   assert.equal(pos,'afterend')
   detail={html,remove(){detail=null}}
  }}:selector==='[data-fm-site]'?this:null}
 })
 const a=button(first),b=button(second)
 wireSites(list,c,()=>c.rows)
 const click=target=>list.onclick({target})
 click(a)
 assert.equal(active,a)
 assert.match(detail.html,/<table aria-label=.*の詳細情報/)
 assert.match(detail.html,/最寄り駅/)
 assert.match(detail.html,/駐車場/)
 assert.equal(detail.html,siteDetail(c,c.rows.filter(j=>j.siteId===first)))
 click(b)
 assert.equal(active,b)
 assert.equal(detail.html,siteDetail(c,c.rows.filter(j=>j.siteId===second)))
 click(b)
 assert.equal(detail,null)
 assert.equal(active,null)
})

import {municipalStats,cityDrawing,contains} from '../public/firm-geography.js'
test('47都道府県の求人を各自治体または区に一度だけ振り分け、濃淡と総数を照合',()=>{
 const c=scope(),features=JSON.parse(readFileSync('public/map/jp.json')).features
 const wards=JSON.parse(readFileSync('public/map/wards.json'))
 assert.equal(Object.keys(wards).length,20)
 assert.equal(Object.values(wards).flat().length,171)
 let count=0
 for(const pref of prefStats(c,features,'jobs')){
  const shapes=JSON.parse(readFileSync('public/map/'+pref.id+'.json')).features.flatMap(f=>wards[f.id]||[f])
  const {cities,missing,peak}=municipalStats(pref,shapes)
  assert.equal(missing.length,0,pref.name)
  assert.equal(cities.reduce((s,r)=>s+r.value,0),pref.rows.length)
  assert.equal(new Set(cities.map(s=>s.id)).size,shapes.length)
  const svg=cityDrawing(pref.id,cities)
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/)
  assert.equal((svg.match(/data-fm-city=/g)||[]).length,cities.length)
  if(peak>0)assert.equal(cities[0].fill,'#103dab')
  for(let i=1;i<cities.length;i++){
   const a=cities[i-1],b=cities[i]
   if(a.value===b.value)assert.equal(a.fill,b.fill)
   else assert.ok(parseInt(a.fill.slice(1),16)<parseInt(b.fill.slice(1),16),pref.name+' '+a.value+' '+b.value)
  }
  count+=pref.rows.length
 }
 assert.equal(count,c.rows.length)
})

import {cityLabels,labelLimit,municipalities,placeDrawing} from '../public/firm-places.js'
test('全自治体の地名と件数、拠点単位のピン位置と選択範囲の合計',()=>{
 const read=key=>JSON.parse(readFileSync('public/map/'+key+'.json'))
 const c=scope(),wards=read('wards'),offices=read('offices')
 let pins=0,postings=0
 for(const pref of prefStats(c,read('jp').features,'jobs')){
  const areas=read(pref.id).features.flatMap(f=>wards[f.id]||[f])
  const data=municipalStats(pref,areas)
  data.anchors=new Map()
  cityDrawing(pref.id,data.cities,data.anchors)
  const shown=[]
  for(let i=0;i<Math.ceil(municipalities(data).length/labelLimit);i++){
   const {html}=cityLabels(data,i)
   assert.doesNotMatch(html,/NaN|undefined|Infinity/)
   shown.push(...[...html.matchAll(/data-fm-place="(\d+)"/g)].map(m=>m[1]))
  }
  assert.deepEqual(shown.sort(),municipalities(data).map(s=>s.id).sort())
  for(const city of data.cities){
   const {shape,sites}=placeDrawing(c,city,offices)
   assert.doesNotMatch(shape,/Infinity|NaN|undefined/)
   assert.equal(sites.length,new Set(city.rows.map(j=>j.siteId)).size)
   for(const site of sites){
    assert.ok(city.feature.geometry.coordinates.some(poly=>contains(poly,site.location)),city.id+' '+site.id)
    assert.ok(site.x>0&&site.x<1000&&site.y>0&&site.y<680)
    pins++
    postings+=site.count
   }
  }
 }
 assert.equal(pins,new Set(c.rows.map(j=>j.siteId)).size)
 assert.equal(postings,c.rows.length)
})
