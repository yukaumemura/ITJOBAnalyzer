import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {regions} from '../public/finder-model.js'
import {mapBody} from '../public/regions.js'
import {regionByPref, overviewPolygons, insetDividers, labelAnchors, seaDividers,
  projectPref, regionalBorders, overviewPoint} from '../public/japan-layout.js'

const source = readFileSync('public/map/jp.json','utf8')
const {features} = JSON.parse(source)
const all = features.map(f => [f.id, overviewPolygons(f).map(([ring]) =>
  ring.map(p => projectPref(f.id,...p)))])
const inside = ([y,x],ring) => ring.filter(([a,b],i) => {
  const [c,d] = ring[(i+1)%ring.length]
  return (a>y)!==(c>y) && x < (d-b)*(y-a)/(c-a)+b
}).length%2
const regionAt = point => regionByPref.get(all.find(([,rings]) => rings.some(r=>inside(point,r)))?.[0])

test('全国図は47都道府県を保持し北海道が左上、沖縄が右下に収まる',()=>{
  assert.equal(all.length,47)
  for(const [id,polys] of all){
    assert.ok(polys.length>0,id)
    for(const [y,x] of polys.flat()){
      assert.ok(x>=0 && x<=1000/64 && y<=0 && y>=-706/64,id)
      if(id==='01') assert.ok(x<540/64 && y>-300/64)
      if(id==='47') assert.ok(x>480/64 && y< -480/64)
    }
  }
  assert.equal(JSON.stringify(features),JSON.stringify(JSON.parse(source).features))
})

test('検索と同じ11地方の名称を表示し、各引き出し線が該当する地方を指す',()=>{
  assert.equal(regionByPref.size,47)
  assert.deepEqual(labelAnchors.map(l=>l[0]).sort(),regions.map(r=>r[0]).sort())
  for(const [name, text, point] of labelAnchors) {
    assert.equal(regionAt(overviewPoint(point)),name)
    assert.equal(regionAt(overviewPoint(text)),undefined)
  }
})

test('地方間の県境だけを太くし、県内・地方内の線は含めない',()=>{
  const borders = regionalBorders(features)
  const pairs = new Set(borders.map(b=>[b.id,b.other].sort().join('/')))
  assert.equal(pairs.size,30)
  for(const key of ['07/08','07/15','15/16','20/21','24/25','18/26','28/33'])assert.ok(pairs.has(key),key)
  for(const key of ['21/23','23/24','15/20','26/27','13/14','40/41'])assert.ok(!pairs.has(key),key)
  for(const {id,other,points} of borders){
    assert.notEqual(regionByPref.get(id),regionByPref.get(other))
    assert.ok(points.length>=2)
    for(const [y,x] of points)assert.ok(Number.isFinite(y)&&Number.isFinite(x))
  }
})

test('海峡の区切りと別枠の破線が陸地を横断しない',()=>{
  for(const line of [...seaDividers,...insetDividers]){
    for(let i=1;i<line.length;i++)for(let s=0;s<=30;s++){
      const p=line[i].map((x,j)=>line[i-1][j]+(x-line[i-1][j])*s/30)
      assert.equal(regionAt(p),undefined,p.map(x=>x*64).join(','))
    }
  }
})

test('全国図のみ凡例と主要都道府県を別置きし、拡大・縮小・初期化を維持',()=>{
  for(const national of [true,false]){
    const html=mapBody(national)
    assert.equal(html.includes('地方境界'),national)
    assert.equal(html.includes('jp-figures'),national)
    for(const action of ['in','out','fit'])assert.ok(html.includes('data-map="'+action+'"'))
  }
})
