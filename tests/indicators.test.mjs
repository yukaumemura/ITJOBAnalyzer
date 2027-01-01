import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,createSample,emptyFilters} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {groups,initialPicks,reportScope,prepare,evaluate,formatValue,surveyRows} from '../public/indicator-model.js'
import {indicatorExport,matchesIndicator} from '../public/indicator-report.js'
import {labor} from '../public/indicator-sources.js'

const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const {enrich}=createIndex(data)
const month='2026-11'
const f=emptyFilters()
const a=analysis(data,f,month,true)
const c=prepare(reportScope({data,month,f,rows:a.rows}),enrich)
const p=initialPicks(f)
const values=evaluate(c,p)
const get=(n,rows=values)=>rows[n-1].value
test('25指標に一意の番号・説明・算出方法・単位がある',()=>{
  assert.deepEqual(groups.flatMap(x=>x[1]).sort((a,b)=>a-b),Array.from({length:25},(_,i)=>i+1))
  assert.equal(values.length,25)
  values.forEach((m,i)=>assert.ok(m.no===i+1&&m.description&&m.formula&&m.name&&m.unit))
  assert.equal(values.filter(m=>m.official).length,7)
  for(const keyword of ['1','０１','№1','IT人材需給'])assert.deepEqual(values.filter(m=>matchesIndicator(m,keyword)).map(x=>x.no),[1])
  assert.equal(values.find(m=>matchesIndicator(m,'前月差')).no,13)
})
test('全国11月末の掲載差分と企業数・中央値が合う',()=>{
  assert.equal(c.rows.length,16485)
  assert.deepEqual([11,12,13,14,15,16,25].map(i=>get(i)),[8827,7686,1141,7658,16513,244,590])
  assert.equal(get(14)+get(11),c.rows.length)
  assert.equal(get(14)+get(12),c.prev.length)
  assert.equal(formatValue(values[12]),'+1,141件')
})
test('技術・地域・ライセンスの母数と切り替え',()=>{
  assert.equal(get(2).toFixed(2),'32.82')
  assert.equal(get(19),1)
  assert.equal(evaluate(c,{...p,first:'java'})[1].value.toFixed(2),'24.33')
  assert.equal(get(23),100*c.rows.filter(j=>j.must.includes(p.license)).length/c.rows.length)
  const local={...f,city:'23211',pref:'23'}
  const city=analysis(data,local,month,true)
  const d=prepare(reportScope({data,f:local,month,rows:[...city.rows,...city.rows]}),enrich)
  assert.equal(d.rows.length,city.rows.length)
  assert.equal(d.national.length,c.rows.length)
  const v=evaluate(d,initialPicks(local))
  assert.ok(v[18].value>0)
  assert.equal(v[18].value,v[1].value/get(2))
  assert.equal(v[0].value,get(1))
})
test('公的な求人倍率は同じ月・地域の人数を利用し、未収録を0件にしない',()=>{
  assert.equal(get(1).toFixed(2),'1.43')
  assert.equal(get(10).toFixed(2),'2.89')
  const tokyo=evaluate(c,initialPicks({...f,pref:'13'}))
  assert.equal(tokyo[0].value,21197/8237)
  for(let i=7;i<=9;i++)assert.equal(formatValue(tokyo[i]),'未収録')
  const java=surveyRows().find(r=>r.name==='Java')
  assert.equal(java.old,java.now)
  assert.equal(java.change.toFixed(2),'0.15')
})
test('分母ゼロ、比較不能、対象外を区別する',()=>{
  const blank=prepare(reportScope({data,month,f,rows:[],restricted:true}),enrich)
  const v=evaluate(blank,p)
  for(const n of [2,3,5,11,12,13,14,15,17,18,19,20,21,22,23,24,25])assert.equal(formatValue(v[n-1]),'算出不可')
  assert.equal(formatValue(v[15]),'0社')
  assert.equal(formatValue(evaluate({...blank,missing:true},p)[15]),'未収録')
})
test('CSVは25行と見出し、根拠、CSV式への対策を含む',()=>{
  const text=indicatorExport(values,{...c,caption:'=X'},labor[0])
  assert.equal(text.split('\r\n').length,26)
  assert.ok(text.includes(labor[0].url)&&text.includes(labor[0].lastYear.url))
  assert.ok(text.includes("'=X")&&text.includes(values[19].formula))
})
import {marketReport,isReport} from '../lib/market-report.mjs'
import {baseline} from '../public/indicator-sources.js'
test('公開統計は出典・期間と分母を検証する',()=>{
  assert.ok(isReport(baseline,baseline.checked))
  for(const change of [
    x=>x.labor[0].url='https://example.org/stats',
    x=>x.labor[0].lastYear.period=x.labor[0].period,
    x=>x.labor[0].jobs=-10,
    x=>x.privateSurvey[0].skills.Java=6700,
    x=>x.checked='2099-01-01',
    x=>x.extra='ignored'
  ]){
    const x=structuredClone(baseline)
    change(x)
    assert.equal(isReport(x,baseline.checked),false)
  }
})
test('週次更新は公開統計だけを保存。再送で重複せず、ブラウザーからの書き込みを拒否する',async()=>{
  const endpoint='https://development.example.invalid/api/market-report'
  let text='',calls=0
  const bucket={async get(){return text?{etag:'demo',json:()=>JSON.parse(text)}:null},async put(k,body){text=body;calls++;return {}}}
  const read=async()=>await (await marketReport(new Request(endpoint),bucket)).json()
  const write=(extra={})=>marketReport(new Request(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Job-Report':'update-v1',...extra},body:JSON.stringify(baseline)}),bucket)
  assert.equal((await read()).stored,false)
  assert.equal((await write({Origin:'https://example.org'})).status,403)
  assert.equal((await write({'X-Job-Report':'wrong'})).status,403)
  assert.equal((await write()).status,200)
  assert.equal((await write()).status,200)
  assert.equal(calls,1)
  assert.deepEqual((await read()).reports,[baseline])
})
