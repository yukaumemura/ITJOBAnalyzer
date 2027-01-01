import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSample} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {portfolio} from '../public/dashboard-model.js'
import {phases,projectPhases,companyPhases} from '../public/process-model.js'
import {phaseCards,pie} from '../public/process.js'
import {mountWorkload} from '../public/dashboard.js'

const month='2026-11'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const index=createIndex(data)
const {rows}=index.query({},month)
const sum=vals=>vals.reduce((n,v)=>n+v,0)

test('全案件で工程比率は8区分、合計100.0%。求人IDに対して安定しており案件ごとに異なる',()=>{
  assert.equal(phases.length,8)
  assert.ok(rows.length>16000)
  for(const j of rows){
    const a=projectPhases(j)
    assert.equal(a.length,phases.length)
    assert.equal(sum(a),1000)
    assert.ok(a.every(v=>Number.isInteger(v)&&v>=0))
    assert.deepEqual(a,projectPhases({...j}))
  }
  const projects=rows.filter(j=>j.role==='インフラ')
  assert.notDeepEqual(projectPhases(projects[0]),projectPhases(projects[1]))
  const qa=companyPhases(rows.filter(j=>j.role==='QA・テスト'))
  assert.ok(qa[4]+qa[5]>500)
})
test('企業の円グラフは該当案件の等重み平均。空・単一案件と月・職種・部署・拠点の条件に対応',()=>{
  assert.deepEqual(companyPhases([]),[])
  assert.deepEqual(companyPhases([rows[0]]),projectPhases(rows[0]))
  const j=rows.find(x=>x.company==='C007')
  for(const f of [{company:j.company},{company:j.company,role:j.role},{company:j.company,dept:j.dept,siteId:j.siteId}]){
    const sample=index.query(f,month).rows
    assert.ok(sample.length>0)
    const a=companyPhases(sample)
    assert.equal(sum(a),1000)
    assert.deepEqual(a,companyPhases([...sample].reverse()))
    for(let i=0;i<phases.length;i++){
      assert.ok(Math.abs(a[i]-sum(sample.map(job=>projectPhases(job)[i]))/sample.length)<1)
    }
    const {firms,projects}=portfolio(sample,month)
    const {html,values}=phaseCards(data,firms[0],projects,projects[0])
    assert.deepEqual(values,[a,projectPhases(projects[0].j)])
    assert.equal((html.match(/<svg viewBox=/g)||[]).length,2)
    assert.equal((html.match(/class="ph-item"/g)||[]).length,16)
    assert.doesNotMatch(html,/NaN|undefined|Infinity/)
  }
  assert.match(pie('空',[]),/記録がありません/)
  assert.match(pie('単一',[1000]),/<circle/)
})
test('企業別・案件別の表とCSVは同じ記録を使い、どちらにも円グラフと同じ比率が含まれる',()=>{
  const nodes=new Map()
  const holder={querySelector:key=>{
    if(!nodes.has(key))nodes.set(key,{innerHTML:'',querySelectorAll:()=>[],querySelector:()=>({innerHTML:''})})
    return nodes.get(key)
  }}
  const sample=rows.filter(j=>j.pref==='23')
  const table=mountWorkload(holder,data,sample,month,{})()
  const {firms,projects,groups}=portfolio(sample,month)
  assert.match(nodes.get('#jtrend-firms').innerHTML,/企業別の残業時間/)
  assert.match(nodes.get('#jtrend-projects').innerHTML,/案件別の残業時間/)
  assert.match(nodes.get('#work-phases').innerHTML,/担当する開発工程/)
  assert.equal(table.length,firms.length+projects.length+1)
  const map=new Map(projects.map(p=>[p.id,p]))
  for(const row of table.slice(1)){
    assert.equal(row.length,table[0].length)
    const firm=row[0]==='企業別'
    const metric=firm?firms.find(f=>f.id===row[1]):map.get(row[3])
    const expected=firm?companyPhases(groups.get(row[1]).map(p=>p.j)):projectPhases(metric.j)
    assert.equal(row[6],metric.hours?.toFixed(1)??'')
    assert.equal(row[9],metric.rate?.toFixed(1)??'')
    assert.deepEqual(row.slice(-8).map(x=>Math.round(Number(x)*10)),expected)
  }
})
