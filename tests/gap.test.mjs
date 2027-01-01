import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seed} from '../lib/work.mjs'
import {readFileSync} from 'node:fs'
import {createSample} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {analyze,orderNeeds,career,allocate,evaluate,marketNeeds,agencies,shortages} from '../public/gap-model.js'
const today='2026-12-18', w={...seed(today),today,home:'自社',declined:[]}
const needs=orderNeeds(w.jobs,w)
test('受注枠、配属中、受注前、満了、別所属の区別',()=>{
 const r=analyze(w.people,needs,w)
 assert.deepEqual([r.seats,r.ready,r.pending,r.blocked,r.missing],[2,1,0,1,0])
 assert.deepEqual(r.items[0].scenarios[0],['E04'])
 assert.equal(r.items[1].eligible[1].rank,2)
 assert.equal(shortages(r,'資格')[0].name,'CCNA')
 assert.equal(orderNeeds(w.jobs,w,true).length,4)
 assert.equal(orderNeeds(w.jobs,{...w,today:'2028-01-01'}).length,0)
 assert.equal(agencies(w,true).length,0)
 assert.equal(agencies({...w,people:[...w.people,{agency:'別会社'}]}).length,2)
})
test('職歴の重複月は一度だけ計算、学習のみを除外、資格と免許、通勤未確認を分離',()=>{
 const history=['2024-01-01','2024-06-01'].map((start,i)=>({start,end:i?'2024-12-31':'2024-08-31',tech:'C#'}))
 const c=career({...w.people[3],history,skills:[{name:'CSharp',months:8,level:3},{name:'Java',months:10,level:1}],travelTimes:{},certs:'普通免許、基本情報'},today)
 assert.equal(c.history,12)
 assert.equal(c.tech.get('c#').months,12)
 assert.equal(c.tech.get('java').used,false)
 const j={...needs[0],tech:['C#'],must:['普通自動車第一種免許','基本情報技術者']}
 assert.equal(evaluate(c,j,w).rank,1)
 c.p.travelTimes.J01=61
 assert.equal(evaluate(c,j,w).rank,2)
 c.p.travelTimes.J01=60
 assert.equal(evaluate(c,j,w).rank,0)
 assert.equal(evaluate(c,{...j,tech:['Java']},w).rank,3)
})
test('1人を複数案件に重ねず、組合せを変えて充足枠を最大化する',()=>{
 for(let n=0;n<512;n++){
  const items=[0,1,2].map(i=>({j:{id:String(i),start:today,seats:1},eligible:[0,1,2].map(id=>({id,rank:(n>>(i*3+id))&1?0:3}))}))
  allocate(items)
  const mx=(i,free)=>i===3?0:Math.max(mx(i+1,free),...free.filter(id=>items[i].eligible[id].rank===0).map(id=>1+mx(i+1,free.filter(k=>id!==k))))
  assert.equal(items.reduce((s,x)=>s+x.ready,0),mx(0,[0,1,2]))
 }
})
test('企業・豊田市の派遣枠だけを抽出、歓迎条件は除外',()=>{
 const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
 const rows=createIndex(data).query({company:'C007',city:'23211'},'2026-11').rows
 const j=marketNeeds(rows,w,data,true)
 assert.equal(analyze(w.people,j,w).seats,21)
 assert.ok(j.every(x=>x.contract==='派遣社員'&&x.tech.length===x.skills.length))
 assert.ok(marketNeeds(rows,w,data).every(x=>x.tech.length===1))
})
