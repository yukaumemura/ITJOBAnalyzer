import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {engineers,matchPerson,gradeOf,evaluateSite,personalLimit,alertFor,daysTo,travelCost,transitDefaults,payDefaults,margin,proposal} from '../public/agency-suite.js'
const p=engineers[0],j={title:'案件',must:['C','X'],nice:['C++'],certs:['CCNA'],requiredCerts:[],phases:['実装・構築','運用・保守'],pref:'愛知県',minutes:60,hour:2800,mode:'出社'}
test('点数の内訳と1項目補完時の再計算',()=>{
 const m=matchPerson(p,j)
 assert.equal(m.score,60)
 assert.deepEqual(m.terms.map(t=>t.points),[20,12.5,7.5,20])
 assert.equal(m.advice[0].add,20)
 assert.equal(matchPerson({...p,skills:p.skills.concat('X')},j).score,m.score+20)
 assert.ok(m.labels.includes('ストレッチ案件（単価UP）'))
})
test('必須資格・勤務地・未経験条件を区別',()=>{
 const full={...j,must:['C'],certs:[],phases:['実装・構築']}
 assert.equal(matchPerson(p,full).score,100)
 assert.ok(matchPerson(p,full).ready)
 assert.ok(!matchPerson(p,{...full,requiredCerts:['CCNA'],certs:['CCNA']}).ready)
 assert.ok(!matchPerson({...p,junior:true},full).ready)
 assert.ok(matchPerson({...p,areas:[]},{...full,mode:'フルリモート'}).ready)
 assert.equal(matchPerson({...p,areas:[]},full).score,93)
})
test('匿名版に個人名・企業名なし',()=>{
 for(const sheet of [true,false]){
   const t=proposal(p,{...j,company:'機密株式会社'},matchPerson(p,j),sheet)
   assert.ok(!t.includes(p.name)&&!t.includes('機密株式会社'))
 }
})
test('4軸・商流の分母・リスクの閾値',()=>{
 const job={modern:5,renewed:true,hour:2200,overtime:0,delegated:true}
 const x=evaluateSite([{...job,depth:'2次請け'},{...job,depth:'自社開発'}],10,100,2400)
 assert.deepEqual(x.axes,[100,100,100,100]);assert.equal(x.grade,'S');assert.equal(x.risk,'高')
 assert.equal(x.total,1);assert.equal(x.down,100);assert.equal(x.gap,-200)
 assert.deepEqual([85,70,55,40,39,null].map(gradeOf),['S','A','B','C','D','未判定'])
})
test('更新アラート・日付境界と対象外',()=>{
 assert.deepEqual([46,45,31,30,15,14,0,-1].map(d=>alertFor(d,true)[1]),['green','blue','blue','amber','amber','red','red','red'])
 assert.equal(personalLimit('2024-02-29',false),'2027-03-01')
 assert.equal(personalLimit('2024-10-01',false),'2027-10-01')
 assert.equal(personalLimit('2024-10-01',true),null)
 assert.equal(daysTo('2027-01-01','2026-12-31'),1)
})
test('定期券・往復運賃・車通勤・ガソリン代の単位',()=>{
 const x=transitDefaults()
 assert.equal(travelCost(x).value,13800);assert.equal(travelCost({...x,days:2}).value,1960)
 assert.equal(travelCost({...x,days:0}).value,0)
 assert.equal(travelCost({...x,method:'car'}).value,36*12*16+4400)
 assert.equal(travelCost({...x,method:'fuel'}).value,Math.round(36*170/15*16+4400))
 assert.equal(travelCost({...x,method:'fuel',efficiency:0}),null)
 assert.equal(travelCost({...x,method:'fuel',fuel:null}),null)
})
test('時給月額・交通費連動・会社負担・手取り・ゼロ除算',()=>{
 const x=payDefaults(),m=margin(x,13800)
 assert.equal(m.profit,656000-400000-60000-13800)
 assert.equal(m.net,400000-58000-22000)
 assert.equal(m.marginRate,256000*100/656000)
 assert.equal(margin({...x,linked:false,travel:0},13800).profit,m.profit+13800)
 assert.equal(margin({...x,billMode:'月額',bill:656000},13800).profit,m.profit)
 assert.equal(margin({...x,bill:0},0).grossRate,null)
 assert.equal(margin({...x,pay:null},0),null)
})
