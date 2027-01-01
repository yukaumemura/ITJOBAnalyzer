import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {months,createSample,snapshot,endOf,analysis} from '../public/model.js'
import {typedCriteria,filtersOf,draftOf,locationName} from '../public/finder-model.js'
import {listingSearch} from '../public/entry-model.js'
import {regionReport} from '../public/area-model.js'
import {tokyo,metros,metroById,jobCity,inLocations} from '../public/wards.js'
import {workplaceIndex,togglePlace,countPlaces,placeState} from '../public/workplaces.js'
import {renderPlaces} from '../public/workplace-picker.js'

const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const day=endOf(months[0]),rows=snapshot(data.postings,day,{})
const group=metroById.get(tokyo),codes=metros.flatMap(g=>g.wards.map(([id])=>id))
const lookup=word=>typedCriteria(data,[],draftOf({}),word,'')
const filters=locations=>filtersOf({...draftOf({}),locations},new Set(data.cities.map(c=>c.id)))
const run=locations=>listingSearch(data,j=>j)(rows,day,filters(locations)).matches
const index=workplaceIndex(data).index

test('東京23区と20政令指定都市の171行政区を独立したコードで網羅',()=>{
  assert.equal(group.wards.length,23)
  assert.deepEqual(group.wards.map(([id])=>id).sort(),Array.from({length:23},(_,i)=>String(13101+i)))
  assert.equal(metros.length,21)
  assert.equal(codes.length,194)
  assert.equal(new Set(codes).size,194)
  assert.deepEqual(metroById.get('22130').wards.map(t=>t[1]),['中央区','浜名区','天竜区'])
  for(const g of metros){
    assert.ok(index.get(g.pref).groups.includes(g))
    for(const [id] of g.wards){
      assert.equal(id.slice(0,2),g.pref)
      assert.deepEqual(lookup(locationName(data,id)).draft.locations,[id])
    }
  }
  const html=renderPlaces(data,data.areas,'','',[],countPlaces(rows))
  for(const id of codes)assert.equal(html.split('value="'+id+'"').length,2,id)
  assert.ok(html.includes('東京都（東京23区以外）'))
})

test('6か月とも全区にサンプルがあり、親の集計と整合し、二重計上しない',()=>{
  for(const m of months){
    const all=snapshot(data.postings,endOf(m),{}),counts=countPlaces(all)
    for(const id of codes)assert.ok(counts.get(id)>0,m+' '+id)
    for(const g of metros){
      const n=g.wards.reduce((sum,[id])=>sum+counts.get(id),0)
      assert.equal(n,counts.get(g.id),m+' '+g.name)
    }
    assert.equal(counts.get(tokyo)+index.get('13').rest.reduce((n,[id])=>n+counts.get(id),0),counts.get('13'))
  }
  assert.equal(rows.length,16485)
  assert.equal(run([tokyo,'13101']).length,run([tokyo]).length)
  assert.ok(run([tokyo]).length<run(['13']).length)
})

test('全角・略称・曖昧な同名区を区別し、市をまたいで選択できる',()=>{
  for(const term of ['東京２３区','東京都23区','23区','東京都 特別区'])assert.deepEqual(lookup(term).draft.locations,[tokyo])
  assert.ok(lookup('中央区').error)
  assert.ok(lookup('中区').error)
  assert.deepEqual(lookup('東京都中央区').draft.locations,['13102'])
  const ids=['名古屋市中区','横浜市中区'].map(v=>lookup(v).draft.locations[0])
  assert.deepEqual(ids,['23106','14104'])
  const jobs=run(ids)
  assert.deepEqual(new Set(jobs.map(j=>jobCity(data.name,j))),new Set(['名古屋市中区','横浜市中区']))
  assert.equal(jobs.length,run(ids.slice(0,1)).length+run(ids.slice(1)).length)
  assert.deepEqual(draftOf(filters(ids)).locations,ids)
})

test('全域指定から区だけを除外しても他の市・区・県を維持し、再選択できる',()=>{
  let selected=togglePlace(data,['13','23'],'13104',false)
  assert.equal(placeState(new Set(selected),tokyo),'some')
  assert.ok(selected.includes('23'))
  assert.equal(run(selected).length,run(['13','23']).length-run(['13104']).length)
  selected=togglePlace(data,selected,'13104',true)
  assert.ok(selected.includes(tokyo))
  selected=togglePlace(data,selected,tokyo,false)
  assert.ok(selected.includes('23'))
  assert.ok(index.get('13').rest.every(([id])=>selected.includes(id)))
  const except=togglePlace(data,['14'],'14104',false)
  assert.equal(run(except).length,run(['14']).length-run(['14104']).length)
  assert.ok(except.includes('14130')&&except.includes('14150'))
})

test('単一区・23区全域・複数都市の区別求人は一覧、分析、他の検索条件と一致',()=>{
  for(const ids of [[tokyo],['13122'],['23106'],['13101','14104','23106']]){
    const f=filters(ids)
    const a=analysis(data,f,months[0],true),r=regionReport(data,f,months[0],a)
    assert.ok(!r.missing)
    assert.equal(a.rows.length,run(ids).length)
    if(ids.length===1)assert.equal(r.name,locationName(data,ids[0]))
    const places=new Set(ids)
    assert.ok(a.rows.every(j=>inLocations(places,j)))
    const role=a.rows[0].role
    const filtered=listingSearch(data,j=>j)(rows,day,{...f,role}).matches
    assert.equal(filtered.length,a.rows.filter(j=>j.role===role).length)
  }
})
