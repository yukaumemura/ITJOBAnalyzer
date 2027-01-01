import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createSample,emptyFilters,endOf,analysis} from '../public/model.js'
import {joinEntry} from '../public/entry-model.js'
import {createIndex} from '../public/status-model.js'
import {createOutcomes,forTrack} from '../public/insights-model.js'
import {model,defaults,tabs,features,plots,splitTracks,metrics,extra,options,simulation,entry,matches} from '../public/launch-model.js'
import {figureUI} from '../public/firm-common.js'
import {panels,comparison} from '../public/launch-tabs.js'
const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const index=createIndex(data),cache=new WeakMap(),enrich=j=>{if(!cache.has(j))cache.set(j,joinEntry(index.enrich(j)));return cache.get(j)}
const evidence=createOutcomes(data)
function scope(track,city='',company=''){
 const filters={...emptyFilters(),city,company},q={track:track==='grad'?'grad':'mid',mode:'role'},month='2026-11',day=endOf(month)
 const source=analysis(data,filters,month).rows.map(enrich),s=defaults()
 s.compare=track==='compare'
 return model(data,{month,filters,q,source,day},s,evidence,enrich)
}
for(const params of [['mid'],['grad','23211'],['compare','23211','C003']])test('20 panels, 30 unique charts, 20 features '+params,()=>{
 const c=scope(...params)
 assert.ok(c.rows.length)
 assert.equal(features.length,20)
 assert.equal(tabs.length,20)
 assert.equal(metrics(c.series.at(-1)).length,32)
 assert.ok(c.rows.every(j=>Math.abs(entry(j).initial-j.salary/14)<.051))
 assert.ok(c.rows.every(j=>entry(j).retention1||!entry(j).retention3))
 const seen=new Set()
 for(let i=1;i<=20;i++){
  const u=figureUI(c,plots)
  const html=panels[i](c,u)
  assert.ok(html.length>100,'pane '+i)
  const bad=html.match(/.{0,25}(NaN|undefined|Infinity|\[object Object\]).{0,35}/)
  assert.ok(!bad,i+': '+bad?.[0])
  assert.ok(!comparison(c,u).includes('NaN'))
  for(const ch of u.charts){
   assert.equal(plots[ch.no][1],i);seen.add(ch.no)
   if(ch.no===1){
    assert.match(ch.html,/<svg[\s\S]*?<table aria-label="育成体制の比較">[\s\S]*?>№<\/th>/)
    assert.deepEqual(ch.rows.slice(1).map(r=>r[0]),[1,2,3,4,5,6])
   }
  }
  for(const link of u.links)assert.ok(link.list.every(j=>j.id))
 }
 assert.equal(seen.size,30)
})
test('graduate and mid-career overlap and additional filters',()=>{
 const c=scope('compare')
 assert.equal(c.rows.length,new Set([...c.mid,...c.grad].map(j=>j.id)).size)
 assert.equal(c.mid.length,forTrack(c.all,c.q).length)
 assert.equal(c.grad.length,forTrack(c.all,{...c.q,track:'grad'}).length)
 assert.equal(new Set(c.history.map(x=>x.j.id)).size,c.history.length)
 assert.ok(c.steps[3]>=c.assigned&&c.assigned>=0)
 assert.ok(c.mid.length+c.grad.length>c.rows.length)
 for(const i in extra)for(const v of options(i)){
  const q={...c.state,filters:{[i]:v}}
  const a=splitTracks(c.all,c.q,q)
  assert.ok(a.rows.every(j=>matches(j,q.filters)))
 }
 assert.equal(scope('grad','not-a-city').rows.length,0)
 const b=simulation(c,['TypeScript','Python','C#','Java','基本情報技術者'])
 assert.ok(b.added.length>0)
 assert.ok(b.added.every(j=>!b.before.includes(j)&&!entry(j).conflict))
})

