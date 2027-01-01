import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,createSample,emptyFilters} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {regionReport} from '../public/area-model.js'
import {areaMenu,displayMode,initialState,names,languages,titles,pages,encodeCSV} from '../public/atlas.js'
import {heatmap} from '../public/atlas-analysis.js'
import {makeUI,radarComparison} from '../public/atlas-charts.js'
import {lq,metrics,marketIndustry,summary,reportContext,industries,fields,systems,labels} from '../public/atlas-model.js'
import {layers,modes,radius} from '../public/atlas-map.js'
import {matchAlerts} from '../public/atlas-work.js'
import {validateAlert} from '../lib/alerts.mjs'
const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const {enrich}=createIndex(data)
function context(city,month='2026-11',extra={}){
 const f={...emptyFilters(),pref:city.slice(0,2),city,...extra}
 const a=analysis(data,f,month,true),region=regionReport(data,f,month,a)
 return reportContext({data,f,month,a,region,enrich,state:initialState(),names,languages})
}
const local=context('23211')
test('分析対象の粒度、特化係数、等時間圏、CSV',()=>{
 assert.deepEqual([industries.length,fields.length,systems.length,pages.length,layers.length,modes.length],[33,40,31,15,20,11])
 for(const [v,text] of [[3,'地域を代表する分野'],[2,'非常に強い'],[1.5,'強い'],[.8,'標準'],[.5,'少ない'],[.4,'非常に少ない']])assert.equal(lq(v*10,100,10,100).label,text)
 assert.equal(lq(1,5,0,100).value,null)
 assert.ok(radius(0,60)<radius(2,60))
 assert.ok(encodeCSV([['=HYPERLINK()']]).includes("'="))
})
for(const city of ['23211','']){
 const c=city?local:context('')
 for(const [i,page] of pages.entries())test((city||'全国')+' '+titles[i],()=>{
  const ui=makeUI(c)
  const html=page(c,ui)
  assert.ok(html.length>=20)
  assert.equal(/NaN|undefined|\[object Object\]/.exec(html)?.[0],undefined)
  if(i===1){
   const decision=ui.charts.find(x=>x.title==='地域特性の自動分析')
   assert.deepEqual(decision.rows[0].slice(0,5),['№','利用者','判断のポイント','名目','数値'])
   assert.deepEqual(decision.rows.slice(1).map(r=>r[0]),[1,2,3,4,5,6])
   assert.match(decision.html,/名目<\/th><th scope="col">数値/)
   assert.equal(decision.rows[3][3],'長期掲載率')
   assert.match(decision.rows[3][4],/%$/)
   assert.ok(decision.rows[4][4].endsWith('件'))
   if(!city)assert.equal(decision.rows[4][3],'Python')
   const fig=ui.charts.find(x=>x.title==='地域特性比較')
   assert.ok(fig.html.indexOf('<svg')>=0&&fig.html.indexOf('<svg')<fig.html.indexOf('<table'))
   assert.match(fig.html,/<thead><tr><th scope="col">№<\/th>/)
   assert.deepEqual(fig.rows[0],['№','指標',c.name,city?'全国・同月':'全国・前月'])
   assert.deepEqual(fig.rows.slice(1).map(r=>r[0]),[1,2,3,4,5,6])
   assert.equal((fig.html.match(/scope="row"/g)||[]).length,6)
   for(const [i,name] of fig.rows.slice(1))assert.ok(fig.html.includes(`<td>${i}</td><th scope="row">${name}</th>`))
  }
  for(const x of ui.links)assert.ok(x.list.length>0&&x.list.every(j=>j.id))
 })
}
test('勤務地・集計月の同期、開発分野と掲載産業',()=>{
 const other=context('23100','2026-10')
 assert.notEqual(local.rows.length,other.rows.length)
 assert.notEqual(local.name,other.name)
 assert.equal(local.rows.every(j=>j.city==='23211'),true)
 assert.deepEqual(local.prev.map(j=>j.id),context('23211','2026-10').rows.map(j=>j.id))
 for(const j of local.rows){
  assert.equal(marketIndustry(j,'user'),metrics(j).user)
  assert.ok(fields.includes(metrics(j).field))
  assert.ok(Number.isFinite(metrics(j).size+metrics(j).months))
 }
 assert.ok(summary([],local.month).pay==null)
})
test('ヒートマップ全軸と該当求人・比較用8都市',()=>{
 for(const k of Object.keys(labels)){
  const ui=makeUI(local)
  local.state.horizontal=k
  const html=heatmap(local,ui)
  assert.ok(!html.includes('NaN'))
  for(const x of ui.links)assert.ok(x.list.every(j=>j.city==='23211'))
 }
 for(const name of '豊田市 名古屋市 刈谷市 岡崎市 安城市 みよし市 多治見市 土岐市'.split(' '))assert.ok(data.cities.some(x=>x.name===name),name)
})
test('地域に紐付く警報・確保済みの上限',()=>{
 const near={source:local.rows[0].id,alert:true}
 assert.deepEqual(matchAlerts(local,[near,{source:'missing',alert:true}]),[near])
 const alert={until:'2026-12-25',reason:'増員',secured:1,dispatch:{count:1,level:5},free:{count:1,level:3}}
 const validate=secured=>validateAlert({...alert,secured},{end:'2027-01-10',count:2},'2026-12-20',{check:assert.ok,need:x=>x})
 assert.equal(validate(1).secured,1)
 assert.throws(()=>validate(3))
})

import {figures} from '../public/atlas-guide.js'
import {shortage,trade} from '../public/atlas-work.js'
test('地域分析の25種から対象タブを参照できる',()=>{
 assert.equal(new Set(figures.map(x=>x[0])).size,25)
 const c=context('23210')
 for(const [kind,index,title,selector] of figures){
  assert.equal(typeof pages[index],'function')
  if(!selector&&![7,12].includes(index))assert.ok(pages[index](c,makeUI(c)).includes(title),kind)
 }
})
test('警報と契約の表示範囲',()=>{
 const j=local.rows[0],c={...local,alerts:[{id:'a',source:j.id,terms:{title:'<緊急>',count:3},alert:{reason:'<増員>',situation:'進行中',until:'2026-12-30',secured:2,free:{count:1,level:3},dispatch:{count:2,level:5}}}]}
 const html=shortage(c,makeUI(c))
 assert.ok(html.includes('残り 1人')&&html.includes('企業会員限定')&&!html.includes('<緊急>'))
 assert.ok(!trade(c,makeUI(c)).includes('企業向け｜取引関係と単価の試算'))
 c.permissions=true
 assert.ok(trade(c,makeUI(c)).includes('企業向け｜取引関係と単価の試算'))
 assert.ok(!shortage(c,makeUI(c)).includes('企業会員限定'))
})
test('複数地域と募集条件を併用しても同一基準の全国と比較',()=>{
 const c=context('','2026-11',{role:'インフラ',more:{locations:['23211','23100']}})
 assert.ok(c.rows.length&&c.rows.length<c.national.length)
 assert.ok(c.national.every(j=>j.role==='インフラ'))
 assert.ok([...c.rows,...c.year,...c.prev].every(j=>['23211','23100'].includes(j.city)))
 assert.ok(!c.national.some(j=>!c.data.name('city',j.city)))
})
test('検索結果1件・未集計の場合でも不正な数値を表示しない',()=>{
 const j=local.rows[0],c={...local,rows:[j],prev:[],year:[],ledger:null,comparisons:null}
 for(const page of pages){
   assert.equal(/NaN|undefined|\[object Object\]/.exec(page(c,makeUI(c)))?.[0],undefined)
 }
})

test('地域特性比較の単位と欠損値',()=>{
 const html=radarComparison([[1,'教育研修',0,null,'点'],[2,'リモート可',100,80,'%'],[3,'交通利便性',55,83,'%']],'<地域>','全国・同月','地域特性比較')
 assert.match(html,/<td>0点<\/td><td>—<\/td>/)
 assert.match(html,/<td>100%<\/td><td>80%<\/td>/)
 assert.doesNotMatch(html,/<地域>|NaN|undefined|left:null/)
})

test('分析メニューの15項目と勤務地の表示モード',()=>{
 const nav=areaMenu(data,emptyFilters(),1)
 assert.match(nav,/エリア分析メニュー[\s\S]*表示モード[\s\S]*全国/)
 assert.equal((nav.match(/data-tabgo=/g)||[]).length,15)
 assert.match(nav,/data-tabgo="1" aria-pressed="true"/)
 assert.equal(displayMode(data,{pref:'23'}),'愛知県')
 assert.equal(displayMode(data,{city:'23211'}),'愛知県')
 assert.equal(displayMode(data,{more:{locations:['23211-T01','23211-T04']}}),'愛知県')
 assert.equal(displayMode(data,{more:{locations:['13101','13103']}}),'東京都')
 assert.equal(displayMode(data,{more:{locations:['23211','23100','21204']}}),'愛知県・岐阜県')
 assert.equal(displayMode(data,{more:{locations:['01','47']}}),'北海道・沖縄県')
})

import {phases,companyPhases,phaseText} from '../public/process-model.js'
import {projects} from '../public/atlas-work.js'
test('プロジェクト概要と工程別の表・レーダー・CSVの数値を同じ案件から算出',()=>{
 const f=local.rows[0].role
 const outputs=[]
 for(const projectKey of ['',f]){
   const c={...local,state:{...initialState(),projectBy:'role',projectKey}}
   const ui=makeUI(c),html=projects(c,ui)
   const [info,chart,features,scale]=ui.charts
   const rows=local.rows.filter(j=>!projectKey||j.role===projectKey)
   const jobs=[...new Map(rows.map(j=>[metrics(j).project,j])).values()]
   assert.equal(info.title,'プロジェクト概要')
   assert.deepEqual(info.rows[0],['№','内容','数値','備考'])
   assert.deepEqual(info.rows.slice(1).map(r=>r[0]),[1,2,3,4,5,6])
   assert.deepEqual(info.rows.slice(1).map(r=>r[1]),['プロジェクト数','平均チーム人数','平均期間','緊急募集率','開発炎上率','納期遅延率'])
   assert.equal(info.rows[1][2],jobs.length.toLocaleString('ja-JP')+'件')
   assert.ok(info.rows[1][3].includes(rows.length.toLocaleString('ja-JP')+'件'))
   assert.ok(info.rows.every(row=>row.length===4&&row.every(Boolean)))
   assert.doesNotMatch(html,/az-tiles|undefined|NaN/)
   assert.equal(chart.title,'開発工程の担当比率')
   assert.ok(chart.html.indexOf('<table>')>=0&&chart.html.indexOf('</table>')<chart.html.indexOf('<svg'))
   assert.doesNotMatch(chart.html,/az-stacked/)
   assert.equal((chart.html.match(/class="az-phase-point"/g)||[]).length,8)
   assert.match(html,/開発工程の担当比率の画像保存/)
   const units=companyPhases(jobs)
   assert.equal(units.reduce((a,b)=>a+b,0),1000)
   units.forEach((unit,i)=>{
     assert.deepEqual(chart.rows[i+1],[phases[i],unit/10])
     assert.ok(chart.html.includes(`<th scope="row">${phases[i]}</th><td>${phaseText(unit)}</td>`))
     assert.ok(chart.html.includes(`data-tip="${phases[i]}　${phaseText(unit)}"`))
   })
   assert.equal(features.title,'案件の特徴と募集理由')
   assert.match(scale.html,/az-stacked/)
   outputs.push(chart.rows)
 }
 assert.notDeepEqual(outputs[0],outputs[1])
 assert.ok(figures.some(([type,tab,name])=>type==='レーダーチャート'&&tab===5&&name==='開発工程の担当比率'))
 assert.ok(figures.some(([type,tab,name])=>type==='積み上げ棒グラフ'&&tab===5&&name==='プロジェクト規模'))
})
test('同じ案件の重複掲載と警報を二重に数えず、取得失敗と0%を区別する',()=>{
 const row=local.rows[0]
 const source=row.id
 for(const [opts,expected] of [[{},'0%'],[{alerts:[{source},{source}]},'100%'],[{alertError:true},'未確認'],[{loading:true},'集計中']]){
   const c={...local,rows:[row,row],...opts},ui=makeUI(c)
   projects(c,ui)
   assert.equal(ui.charts[0].rows[1][2],'1件')
   assert.equal(ui.charts[0].rows[4][2],expected)
 }
})
