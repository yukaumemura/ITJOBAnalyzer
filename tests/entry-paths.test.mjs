import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSample,analysis} from '../public/model.js'
import {createPathModel,entryRoutes,isEntryPath,initial} from '../public/entry-paths-model.js'
import {marketMenu} from '../public/market.js'
import {createEntryPaths} from '../public/entry-paths.js'

const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const {calculate,matching}=createPathModel(data)
const nation=analysis(data,{},'2026-11').rows
const city=nation.filter(j=>j.city==='23211')
const total=(list,params)=>matching(list,{...initial,...params},'both')
test('4 views and legacy analysis are reachable from one disclosure',()=>{
 const menu=marketMenu('entry-free','entry')
 for(const k of [...Object.keys(entryRoutes),'entry'])assert.ok(menu.includes('href="#'+k+'"'))
 assert.equal(isEntryPath('entry'),false)
 assert.equal(isEntryPath('constructor'),false)
 assert.equal(isEntryPath('entry-work'),true)
 assert.match(menu,/href="#entry-free" aria-current/)
})
test('national, city, employment and independent candidates use common sample',()=>{
 const {work,free}=calculate(nation)
 assert.deepEqual([nation.length,work.length,free.length],[16485,4437,937])
 const c=calculate(city)
 assert.deepEqual([city.length,c.work.length,c.free.length],[268,78,13])
 assert.equal(c.work.filter(j=>j.contract==='派遣社員').length,27)
 assert.equal(new Set(c.work.map(j=>j.firm)).size,19)
 assert.equal(c.free.filter(j=>j.path==='業務委託').length,7)
 assert.equal(total(city).length,78)
})
test('experience only affects independent cohort, totals use union of IDs',()=>{
 for(const [years,n] of [[0,13],[1,35],[2,38],[3,42],[5,53]]){
  const opts={...initial,years:String(years)}
  const {work,free}=calculate(city,opts)
  assert.deepEqual([work.length,free.length],[78,n])
  assert.ok(free.every(j=>j.min<=years&&j.free))
  assert.deepEqual(total(city,opts).map(j=>j.id).sort(),[...new Set([...work,...free].map(j=>j.id))].sort())
 }
})
test('common filters, route-specific filters, empty months',()=>{
 const {work,free}=calculate(city,{...initial,open:true})
 assert.deepEqual([work.length,free.length],[47,9])
 const r=calculate(city,{...initial,contract:'派遣社員',path:'SES'})
 assert.deepEqual([r.work.length,r.free.length],[27,6])
 assert.equal(calculate(city,{...initial,track:'grad'}).work.length,33)
 assert.equal(calculate(city,{...initial,track:'mid'}).work.length,77)
 assert.ok(calculate(city,{...initial,noCert:true,home:true}).work.every(x=>!x.licenses&&x.work!=='出社'))
 assert.deepEqual(total([]),[])
 const earlier=analysis(data,{city:'23211',pref:'23'},'2026-10').rows
 assert.notDeepEqual(total(earlier).map(j=>j.id),total(city).map(j=>j.id))
})
test('finder drafts stay separate until applied and persist across path switches',()=>{
 const view=createEntryPaths(data,{})
 view.activate('entry-compare')
 view.edit({dataset:{ep:'years'},type:'select-one',value:'2'})
 assert.equal(view.preview(city).length,103)
 assert.equal(view.matching(city).length,78)
 view.commit()
 view.activate('entry-free')
 assert.equal(view.matching(city).length,38)
 view.activate('entry-work')
 assert.equal(view.matching(city).length,78)
 view.activate('entry-free')
 view.reset()
 assert.equal(view.matching(city).length,13)
})
