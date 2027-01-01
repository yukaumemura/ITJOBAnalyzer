import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,createSample,roles,snapshot,endOf,filterBase} from '../public/model.js'
import {regionReport,regionalCSV,monthlyCSV,indicators,areaMatches} from '../public/area-model.js'
import {advancedPredicate,topics,historyPredicate,detailPairs} from '../public/advanced.js'
import {draftOf,filtersOf,extraTest,descriptions,splitExpertise,updateExpertise} from '../public/finder-model.js'
import {listingSearch} from '../public/entry-model.js'
import {regions} from '../public/finder-model.js'
import {areaIndicators} from '../public/area.js'
import {createIndex} from '../public/status-model.js'
import {period,projectRecord} from '../public/dashboard-model.js'

const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const month='2026-11', day=endOf(month), open=snapshot(data.postings,day,{})
const report=(f={},m=month)=>regionReport(data,f,m,analysis(data,f,m,true))
const sum=items=>items.reduce((x,y)=>x+y,0)

test('全国と全都道府県で市区町村の収録数と集計が一致する',()=>{
  const r=report()
  assert.equal(r.directory.length,47)
  assert.equal(sum(r.directory.map(x=>x.postings)),16485)
  assert.equal(r.reference.postings,r.history.at(-2).postings)
  let cities=0
  for(const {id,postings} of r.directory){
    const p=report({pref:id})
    assert.equal(p.own.postings,postings)
    assert.equal(p.reference.postings,16485)
    const recorded=p.directory.filter(x=>x.covered)
    cities+=recorded.length
    assert.equal(sum(recorded.map(x=>x.postings)),postings)
    assert.equal(sum(recorded.map(x=>x.change)),p.flow.change)
  }
  assert.equal(cities,162)
})
test('豊田市と愛知県の比較、同じ検索条件と基準月。純増減、構成比、年収分布、12か月の合計',()=>{
  for(const m of [month,'2026-06']){
    const f={pref:'23',city:'23211',more:{checks:['day']}}
    const r=report(f,m)
    assert.equal(r.name,'愛知県豊田市')
    assert.equal(r.parent,'愛知県')
    assert.equal(r.reference.postings,analysis(data,{...f,city:''},m).rows.length)
    assert.equal(r.own.postings,r.flow.kept+r.flow.added)
    assert.equal(r.history.at(-2).postings,r.flow.kept+r.flow.lost)
    assert.equal(r.flow.change,r.flow.added-r.flow.lost)
    assert.equal(sum(r.payBins),r.own.postings)
    for(const part of r.mix)assert.equal(sum(part.map(x=>x.count)),r.own.postings)
    assert.equal(r.history.length,12)
    for(const [i,date] of r.history.entries())assert.equal(sum(roles.map(k=>r.matrix[i][k])),date.postings)
    assert.equal(r.own.daytime,100)
    assert.ok(regionalCSV(r).every(x=>x.length===13))
    const csv=monthlyCSV(r)
    assert.equal(csv.length,13)
    assert.equal(sum(csv.at(-1).slice(-roles.length)),r.own.postings)
  }
  const a=report({pref:'23',more:{locations:['23211','23100']}})
  assert.equal(a.own.postings,open.filter(x=>['23211','23100'].includes(x.city)).length)
  assert.equal(a.reference.postings,1522)
})
test('地域別に未収録と0件を分け、中央値と0件の比率も区別する',()=>{
  const r=report({pref:'23',company:'NO_MATCH'})
  assert.equal(r.own.median,null)
  assert.equal(r.own.remote,null)
  assert.equal(r.directory.find(x=>x.covered).postings,0)
  const skipped=r.directory.find(x=>!x.covered)
  assert.equal(skipped.postings,undefined)
  const blank=report({pref:'23',more:{locations:[skipped.id]}})
  assert.ok(blank.missing)
  assert.equal(blank.reference.postings,1522)
  assert.ok(regionalCSV(blank)[1].slice(4).every(x=>x===''))
  assert.equal(indicators([500,400,600,700].map(salary=>({...open[0],salary})),day).median,550)
})
test('10ジャンルそれぞれでプレビュー・求人一覧・特定企業・地域集計が一致し、解除できる',()=>{
  const index=createIndex(data),search=listingSearch(data,index.enrich)
  const cases=[{phase:['運用・保守']},{need:['must'],cert:['fe']},{hours:['10']},{channel:['SES']},{minutes:['60'],transit:['バイク・原付']},{method:['アジャイル']},{size:['1〜5人']},{risk:['20']},{avoid:['交替勤務なし','夜勤なし']},{sector:['自動車・部品']}]
  assert.equal(cases.length,topics.length+1)
  for(const advanced of cases){
    const d=draftOf({pref:'23',more:{advanced}})
    const f=filtersOf(d)
    assert.ok(descriptions(data,d)[advanced.cert?'certificates':'advanced'].length)
    assert.deepEqual(splitExpertise(f).editable.more.advanced,advanced)
    assert.equal(updateExpertise(f,{}).more,undefined)
    const predicate=extraTest(data,f.more,month)
    const expected=open.filter(j=>j.pref==='23'&&predicate(j))
    assert.ok(expected.length>0&&expected.length<1522)
    assert.deepEqual(search(open,day,f).matches.map(j=>j.id),expected.map(j=>j.id))
    assert.equal(index.query(f,month).rows.length,expected.length)
    assert.equal(snapshot(filterBase(data,f),day,f).length,expected.length)
    assert.equal(detailPairs(index.enrich(expected[0])).length,6)
  }
})
test('残業0時間と未記載を混同せず、開発状況は当該月までの6か月で再計算',()=>{
  const index=createIndex(data)
  for(const k of ['0','unknown']){
    const list=open.filter(advancedPredicate(data,{hours:[k]}))
    assert.ok(list.length)
    assert.ok(list.every(j=>index.enrich(j).overtime===(k==='0'?0:null)))
  }
  for(const m of [month,'2026-06']){
    const dates=period(m),ok=historyPredicate({risk:['high']},m)
    for(const j of open.slice(0,180))assert.equal(ok(j),projectRecord(j,dates).rate>40)
  }
})

test('勤務地の11地方が全国を重複なく網羅し、すべての市区町村を検索できる',()=>{
  const r=report()
  const all=areaMatches(r)
  assert.equal(all.showNation,true)
  const pref=regions.flatMap(([k])=>areaMatches(r,k).found)
  assert.equal(regions.length,11)
  assert.equal(pref.length,47)
  assert.equal(new Set(pref.map(x=>x.id)).size,47)
  const cities=pref.flatMap(x=>x.cities)
  assert.equal(cities.length,1747)
  assert.equal(cities.filter(x=>x.covered).length,162)
  assert.equal(new Set(cities.map(x=>x.id)).size,cities.length)
  assert.equal(sum(cities.filter(x=>x.covered).map(x=>x.postings)),r.country.postings)
  assert.equal(areaMatches(r,'東海','全国').found.length,47)
  assert.deepEqual(areaMatches(r,'東海').found.map(x=>x.id),['23','21','22','24'])
  assert.deepEqual(areaMatches(r,'関東',' 愛知県　豊田市 ').found[0].cities.map(x=>x.id),['23211'])
  assert.equal(areaMatches(r,'関東','愛知県').found[0].cities.length,54)
  assert.equal(areaMatches(r,'','市区町村名なし').found.length,0)
  assert.doesNotMatch(areaIndicators(r),/ar-local|data-ar-region|地方を選択|表示エリア|areaSelect/)
  assert.match(areaIndicators(r),/豊田市/)
  const local=report({more:{locations:['23','21','22','24']}},'2026-11')
  assert.equal(local.name,'東海全域')
  assert.deepEqual(areaMatches(local).found.map(x=>x.id),['23','21','22','24'])
  assert.equal(areaMatches(local).showNation,false)
  assert.equal(areaMatches(local,'','全国').found.length,47)
  assert.deepEqual(areaMatches(report({pref:'23',city:'23211'},'2026-11')).found.map(x=>x.id),['23'])
})
test('市区町村を切り替えても当月・前月と勤務地以外の条件を保持する',()=>{
 const more={checks:['day'],locations:['23211','23100']}
 const f={pref:'23',more,role:roles[0]}
 const m='2026-09'
 const r=report(f,m)
 const all=analysis(data,{role:f.role,more:{checks:['day']}},m,true)
 assert.equal(r.country.postings,all.rows.length)
 assert.equal(r.country.change,all.rows.length-all.series.at(-2).length)
 const pref=areaMatches(r,'東海').found[0]
 assert.equal(pref.id,'23')
 assert.deepEqual(pref.cities.filter(c=>c.active).map(x=>x.id).sort(),more.locations.slice().sort())
 for(const [k,p] of [['pref',pref],['city',pref.cities.find(x=>x.id==='23211')]]){
   const rows=all.rows.filter(j=>j[k]===p.id)
   assert.equal(rows.length,p.postings)
   assert.equal(rows.length-all.series.at(-2).filter(j=>j[k]===p.id).length,p.change)
   assert.equal(indicators(rows,all.day).median,p.median)
 }
 assert.equal(areaMatches(r,'東海','沖縄県那覇市').found[0].cities[0].name,'那覇市')
 assert.deepEqual(more.locations,['23211','23100'])
})
test('収録外の地名と同名の市を表示し、0件と未収録を区別する',()=>{
 const r=report({pref:'23',city:'23211',company:'NO_MATCH'})
 const pref=areaMatches(r,'東海').found[0]
 assert.equal(pref.cities[0].id,'23211')
 assert.equal(pref.cities[0].postings,0)
 const other=pref.cities.find(x=>!x.covered)
 assert.equal(areaMatches(r,'北海道',pref.name+other.name).found[0].cities[0].postings,undefined)
 assert.deepEqual(areaMatches(r,'','府中市').found.map(x=>x.name),['東京都','広島県'])
})
