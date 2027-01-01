import {test} from 'node:test'
import assert from 'node:assert/strict'
import {comparisonSeries,comparisonRadar,comparisonTable} from '../public/care-compare.js'
import {childcareCard,survey} from '../public/company-insights.js'
import {catalog} from '../public/viz-core.js'
const month='2026-11'
const firms=Array.from({length:9},(_,i)=>{
 const id='C'+i
 const site={company:id,city:'23211',siteId:'x'}
 return {id,list:[site,site,{...site,siteId:'y'}]}
})
const id=x=>x
const build=(arr=firms,m=month,styles)=>comparisonSeries(arr,m,x=>'<'+x+'>',id,styles)
const vertices=html=>[...html.matchAll(/<polygon points="([^"]+)" fill="[^"]+" fill-opacity/g)].map(r=>r[1].split(' ').map(p=>p.split(',').map(Number)))
test('企業比較の5軸は各社の重複拠点を除いた満足度を再現し、表のページ数に依存しない',()=>{
 const ss=build()
 assert.equal(catalog[3][5],'compare')
 const html=comparisonRadar(ss)
 assert.equal(new Set(ss.map(s=>s.color)).size,9)
 assert.equal(new Set(ss.slice(0,4).map(s=>s.symbol)).size,4)
 assert.match(html,/&lt;C0&gt;/)
 assert.doesNotMatch(html,/<C0>|NaN|Infinity|undefined/)
 const lines=vertices(html)
 assert.equal(lines.length,9)
 for(const [i,s] of ss.entries()){
   const {answers,total}=survey(firms[i].list,month)
   assert.equal(s.sites,2)
   assert.equal(s.total,total)
   assert.equal(lines[i].length,5)
   for(const [j,[x,y]] of lines[i].entries()){
     assert.ok(Math.abs(Math.hypot(x-180,y-150)-105*answers[j].good/total)<.01)
   }
 }
 assert.notDeepEqual(vertices(comparisonRadar(build(firms,'2026-10'))),lines)
})
test('会社を外しても残った系列は同じ色で、欠測は0%として描画しない',()=>{
 const styles=new Map(),ss=build(firms.slice(0,4),month,styles)
 const subset=build([firms[3],firms[1],firms[5],{id:'missing',list:[]}],month,styles)
 assert.equal(subset[0].color,ss[3].color)
 assert.equal(subset[1].color,ss[1].color)
 assert.equal(new Set(subset.map(s=>s.color)).size,4)
 assert.equal(vertices(comparisonRadar(subset)).length,3)
 assert.equal(vertices(comparisonRadar(subset.slice(0,1))).length,1)
 for(const data of [[],[subset[3]]])assert.doesNotMatch(comparisonRadar(data,true),/<svg|NaN|Infinity|undefined/)
})
test('拡大時の目盛りは全社共通、元の率は不変、両端を含む',()=>{
 const data=build(firms.slice(0,2))
 for(const sets of [[62,64],[0,3],[98,100],[0,100]]){
   const rows=data.map((s,i)=>({...s,total:100,answers:s.answers.map(a=>({...a,good:sets[i]}))}))
   const html=comparisonRadar(rows,true)
   const [,lo,hi]=html.match(/中心 (\d+)% 〜 外周 (\d+)%/).map(Number)
   assert.ok(lo<=sets[0]&&hi>=sets[1]&&lo>=0&&hi<=100)
   if(sets[0]===62)assert.ok(hi-lo<10)
   vertices(html).forEach((line,i)=>line.forEach(([x,y])=>assert.ok(Math.abs(Math.hypot(x-180,y-150)-105*(sets[i]-lo)/(hi-lo))<.01)))
 }
})

test('育児支援のレーダーと同じ順序の番号付き比較表と企業表示の切り替え',()=>{
 const table=comparisonTable(build([...firms,{id:'None',list:[]}]))
 const single=childcareCard(firms[0].list,month,'サンプル')
 for(const html of [table,single]){
   assert.match(html,/<th scope="col">№<\/th>/)
   for(const [i,label] of ['総合評価','育休取得','復職支援','柔軟勤務','看護休暇'].entries()){
     assert.ok(html.includes('<tr><td>'+(i+1)+'</td><th scope="row"'))
     assert.ok(html.includes('>'+label+'</th>'))
   }
 }
 assert.equal((table.match(/data-series=/g)||[]).length,10)
 assert.match(table,/&lt;None&gt;をグラフに表示" disabled/)
 assert.doesNotMatch(table,/<C0>|NaN|undefined/)
})
