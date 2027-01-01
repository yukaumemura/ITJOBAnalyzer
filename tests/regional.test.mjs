import test from 'node:test'
import assert from 'node:assert/strict'
import {modes,commutes,fits,levels,summaryFor,health,entryRoute,regionalMetrics,negotiate,introduction,localStrengths} from '../public/regional-model.js'
const a={walk:10,mode:modes[2],car:false,company:'A',hour:2000,unit:65,annual:384,agency:true,seats:4,candidates:2,continuous:true,depth:levels[1],modern:5,overtime:12,tech:['AWS','AWS'],area:'愛知県 豊田市',starter:true,phase:'運用監視',requires:['CCNA'],certs:['CCNA'],title:'NW運用',id:'1',role:'基盤'}
const b={...a,walk:11,car:true,company:'B',agency:false,mode:modes[3],hour:1500,requires:[],certs:[],tech:['VBA'],unit:55}
test('勤務形態と通勤条件を同時に適用する',()=>{
 assert.ok(fits(a,{mode:modes[2],commute:commutes[1]}))
 assert.ok(!fits(b,{commute:commutes[1]}))
 assert.ok(fits(b,{commute:commutes[2]}))
 assert.ok(!fits(b,{mode:modes[1],commute:commutes[2]}))
})
test('健全度の閾値・未判定',()=>{
 assert.deepEqual(health(a),{score:67,grade:'B'})
 assert.equal(health({...a,modern:0,overtime:60,depth:levels[3]}).grade,'D')
 assert.equal(health({...a,continuous:false,overtime:7}).grade,'S')
 assert.equal(health({...a,overtime:null}).grade,'未判定')
 assert.equal(health({...a,depth:'未確認'}).score,null)
})
test('地域施策と競合・派遣の母集団',()=>{
 const t=summaryFor([a,b],'A')
 assert.equal(t.benchmark,1500);assert.equal(t.dispatch,65);assert.equal(t.ratio,2)
 assert.equal(t.competitors,1);assert.equal(t.remote,50);assert.equal(t.continuous,2)
 assert.equal(summaryFor([]).ratio,null)
 assert.equal(summaryFor([a],'A').benchmark,null)
})
test('年またぎの6か月・同一求人内重複・新規スキル・減少',()=>{
 const m=regionalMetrics([[],[],[],[],[b],[a]],'2027-01')
 assert.equal(m.history[0].month,'2026-08')
 assert.equal(m.history[5].month,'2027-01')
 assert.equal(m.up[0].n,1);assert.equal(m.up[0].pct,null);assert.equal(m.down[0].pct,-100)
 assert.equal(regionalMetrics([[],[],[],[],[],[]],'2026-11').top.length,0)
})
test('資格記載有無・差額・比較不可',()=>{
 const r=entryRoute([a,b]);assert.equal(r.effect,500);assert.equal(r.multiplier,2)
 assert.equal(entryRoute([a]).effect,null);assert.equal(entryRoute([a]).multiplier,null)
})
test('採用条件と地域の紹介文',()=>{
 assert.equal(negotiate(2000,2500,160,2).costGap,-160000)
 assert.equal(negotiate(0,2500),null);assert.equal(negotiate(2020,null),null)
 assert.match(introduction(a),/豊田市（ハイブリッド）/)
})
test('特化スキルは同一求人を重複計上せず地域出現率と全国出現率を比較',()=>{
 assert.deepEqual(localStrengths([a,a],[a,a,b,b]),[{skill:'AWS',n:2,relative:2}])
 assert.deepEqual(localStrengths([a],[a,b]),[])
})
