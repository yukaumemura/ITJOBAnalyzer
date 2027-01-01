import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {months,createSample,snapshot,endOf,analysis} from '../public/model.js'
import {toyota,toyotaTowns,townLabel} from '../public/toyota-towns.js'
import {jobCity} from '../public/wards.js'
import {workplaceIndex,togglePlace,placeState,countPlaces,findPlaces} from '../public/workplaces.js'
import {renderPlaces} from '../public/workplace-picker.js'
import {filtersOf,draftOf,locationName,fullDescription} from '../public/finder-model.js'
import {listingSearch} from '../public/entry-model.js'
import {regionReport,regionalCSV} from '../public/area-model.js'
import {createIndex} from '../public/status-model.js'

const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const index=createIndex(data),month=months[0],day=endOf(month)
const rows=snapshot(data.postings,day,{}),counts=countPlaces(rows)
const keys=toyotaTowns.map(([id])=>id),[moto,hoso,,toyotaCho]=keys
const filters=locations=>filtersOf({...draftOf({}),locations})
const run=(ids,extra={})=>listingSearch(data,index.enrich)(rows,day,{...filters(ids),...extra}).matches

test('豊田市の指定21町は愛知県の中で重複せず、市名と町名で識別できる',()=>{
 assert.deepEqual(toyotaTowns.map(t=>t[1]),'元町 細谷町 鴻ノ巣町 トヨタ町 和会町 若宮町 貞宝町 広瀬町 亀首町 飯野町 深見町 神池町 堤町 上郷町 吉原町 広久手町 西新町 久岡町 小坂本町 西町 下市場町'.split(' '))
 assert.equal(new Set(keys).size,21)
 const html=renderPlaces(data,data.areas,'','',[],counts)
 assert.equal(html.split('value="'+toyota+'"').length,2)
 for(const [id,name] of toyotaTowns){
   assert.equal(html.split('value="'+id+'"').length,2)
   assert.ok(html.includes('aria-label="豊田市'+name+'"'))
   assert.equal(locationName(data,id),'愛知県豊田市'+name)
   assert.deepEqual([...findPlaces(data,locationName(data,id))],[id])
 }
 assert.equal(workplaceIndex(data).index.get('23').top.filter(x=>x===toyota).length,1)
 assert.equal(counts.get(toyota),268)
 assert.equal(rows.length,16485)
})
test('全6か月で町別求人数の合計は豊田市と一致し、同一事業所の町は月をまたいで固定',()=>{
 const sites=new Map()
 for(const j of data.postings){
   if(j.city!==toyota){assert.equal(j.town,undefined);continue}
   const id=index.enrich(j).siteId
   if(sites.has(id))assert.equal(sites.get(id),j.town)
   sites.set(id,j.town)
   assert.ok(keys.includes(j.town))
 }
 for(const m of months){
   const totals=countPlaces(snapshot(data.postings,endOf(m),{}))
   assert.ok(keys.every(id=>totals.get(id)>0))
   assert.equal(keys.reduce((n,id)=>n+totals.get(id),0),totals.get(toyota))
 }
})
test('市全域または県全域から町を個別に除外し、他の市区町村と併用・再選択できる',()=>{
 const minus=togglePlace(data,[toyota],moto,false)
 assert.equal(minus.length,20)
 assert.equal(run(minus).length,counts.get(toyota)-counts.get(moto))
 assert.equal(placeState(new Set(minus),toyota),'some')
 assert.deepEqual(togglePlace(data,minus,moto,true),[toyota])
 assert.deepEqual(togglePlace(data,minus,toyota,false),[])
 const mixed=togglePlace(data,['23','21'],toyotaCho,false)
 assert.ok(mixed.includes('21')&&mixed.includes('23100'))
 assert.equal(run(mixed).length,counts.get('23')+counts.get('21')-counts.get(toyotaCho))
 assert.equal(run([toyota,moto]).length,counts.get(toyota))
 assert.equal(run([moto,'23106']).length,counts.get(moto)+counts.get('23106'))
 assert.deepEqual(togglePlace(data,mixed,'23',true),['21','23'])
})
test('町単独・複数・企業との条件指定で検索、地域分析、企業集計、CSVが一致する',()=>{
 for(const ids of [[moto],[moto,hoso],[toyotaCho,keys[18],keys[20]]]){
   const f=filters(ids),a=analysis(data,f,month,true),r=regionReport(data,f,month,a)
   const jobs=run(ids),count=ids.reduce((sum,id)=>sum+counts.get(id),0)
   assert.deepEqual(draftOf(f).locations,ids)
   assert.equal(a.rows.length,count)
   assert.equal(index.query(f,month).rows.length,count)
   assert.equal(r.parent,'豊田市')
   assert.equal(r.reference.postings,268)
   assert.equal(r.missing,false)
   assert.equal(regionalCSV(r)[1][4],count)
   assert.equal(jobs.length,count)
   assert.ok(jobs.every(j=>ids.includes(j.town)&&jobCity(data.name,j)===townLabel(j.town)))
   assert.ok(fullDescription(data,f).includes(townLabel(ids[0])))
   const company=jobs[0].company
   assert.equal(run(ids,{company}).length,jobs.filter(j=>j.company===company).length)
 }
})
