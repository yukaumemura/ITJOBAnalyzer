import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analysis,createSample,months,roles } from '../public/model.js'
import { attributes } from '../public/status-model.js'
import { counts,entryBase,entryColumns,entryFacts,joinEntry,modeMatch,listingSearch,
  multilingual,requirements,routes,sectors,summarizeEntry } from '../public/entry-model.js'

const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const list=(filters={},month=months[0])=>analysis(data,filters,month).rows.map(j=>joinEntry(attributes(data,j)))
const city=list({city:'23211'})
const local=city.filter(j=>j.company==='C007')

test('未経験可と募集区分未確認を分け、業界と職種の両方に当てはまる求人を一度だけ計上',()=>{
  assert.equal(city.length,268)
  assert.deepEqual(counts(city),{all:245,role:77,industry:157,both:46})
  assert.equal(city.filter(j=>j.career==='unknown').length,23)
  assert.equal(new Set(city.filter(j=>modeMatch(j,'both')).map(j=>j.id)).size,46)
  assert.deepEqual(counts([]),{all:0,role:0,industry:0,both:0})
  const unseen={career:'unknown',minYears:0,industryRule:'open'}
  assert.deepEqual(counts([unseen]),counts([]))
  assert.deepEqual(counts([{career:'mid',minYears:null,industryRule:'unknown'}]),{all:1,role:0,industry:0,both:0})
  assert.deepEqual(counts([{career:'mid',minYears:2,industryRule:'open'}]),{all:1,role:0,industry:1,both:0})
})
test('企業ステータスと拠点・部署・業界の引き継ぎ',()=>{
  assert.deepEqual(counts(local),{all:32,role:7,industry:18,both:6})
  const factory=entryBase(local,{siteId:'C007-23211-0'})
  assert.equal(factory.length,21)
  assert.deepEqual(counts(factory),{all:19,role:4,industry:9,both:3})
  assert.equal(entryBase(factory,{dept:'生産技術部'}).length,12)
  assert.equal(entryBase(local,{sector:'自動車・部品'}).length,35)
  assert.equal(entryBase(local,{sector:'物流・運輸'}).length,0)
})
test('研修・言語・在留相談を独立して照合する',()=>{
  const result=entryBase(city,{multi:true,paperwork:true})
  assert.deepEqual(counts(result),{all:32,role:14,industry:22,both:10})
  assert.ok(result.every(j=>multilingual(j)&&j.training!=='未確認'&&j.paperwork==='相談可'))
  assert.equal(counts(entryBase(city,{language:'english'})).both,5)
  assert.equal(entryBase([{multi:'未確認',paperwork:'未確認',training:'未確認'}],{training:true}).length,0)
  assert.equal(entryBase([{multi:'未確認',paperwork:'未確認'}],{multi:true,paperwork:true}).length,0)
  const easy=entryBase(city,{daytime:true,noRequired:true,training:true})
  assert.ok(easy.length&&easy.every(j=>j.shift==='日勤'&&!j.must.length&&j.training!=='未確認'))
})
test('企業別・勤務地別・職種別・業界別の件数と分母は対象月ごとに一致',()=>{
  for (const month of months){
    const jobs=list({pref:'23'},month)
    const total=counts(jobs)
    for (const mode of Object.keys(routes)){
      for (const by of ['company','city','role','industry']){
        const groups=summarizeEntry(jobs,mode,by)
        const sum=k=>groups.reduce((t,g)=>t+g[k],0)
        assert.equal(sum('matched'),total[mode])
        assert.equal(sum('all'),total.all)
        assert.ok(groups.every(g=>g.matched<=g.all&&g.multilingual<=g.trained&&g.trained<=g.matched&&g.advice<=g.matched))
      }
    }
  }
})
test('全国サンプルで職種・企業IDと未経験者向けの仕事内容を整合させる',()=>{
  const rows=list()
  assert.deepEqual(counts(rows),{all:14839,role:4244,industry:9279,both:2678})
  assert.equal(new Set(rows.map(j=>j.role)).size,roles.length)
  const firms=new Map()
  for(const j of rows){
    if(firms.has(j.company))assert.equal(j.industry,firms.get(j.company))
    firms.set(j.company,j.industry)
    assert.ok(j.starter&&j.basics&&requirements(j)&&sectors.includes(j.industry))
    assert.ok(entryColumns(j).every(([k,v])=>k&&v))
    assert.deepEqual(entryFacts(j),entryFacts({id:j.id,role:j.role,company:j.company,training:j.training}))
  }
})


const current=analysis(data,{},months[0])
const unified=listingSearch(data,j=>attributes(data,j))
const findJobs=(f={},o)=>unified(current.rows,current.day,f,o).matches
const beginner={track:'mid',mode:'role'}
test('求人検索は選択中のタブと採用区分・経験条件を考慮し、プレビューと一覧の件数をそろえる',()=>{
  assert.equal(findJobs().length,16485)
  assert.equal(findJobs({},beginner).length,4244)
  const f={city:'23211',pref:'23'}
  assert.equal(findJobs(f).length,268)
  assert.equal(findJobs(f,beginner).length,77)
  assert.equal(findJobs({...f,more:{low:'400'}},beginner).length,66)
  const requirements={...beginner,mode:'both',multi:true,paperwork:true}
  assert.equal(findJobs(f,requirements).length,10)
  assert.equal(findJobs(f,{...requirements,track:'grad'}).length,8)
  assert.equal(findJobs(f,{...beginner,mode:'both',language:'english'}).length,5)
})
test('統合キーワードで拠点名・最初の仕事・スキルを両タブから検索できる',()=>{
  const f={more:{q:'豊田第１工場'}}
  const all=findJobs(f),subset=findJobs(f,beginner)
  assert.equal(subset.length,49)
  assert.ok(all.length>subset.length)
  assert.ok(subset.every(j=>all.some(x=>x.id===j.id)))
  assert.ok(all.every(j=>attributes(data,j).site==='豊田第1工場'))
  const term=subset[0].starter+'　'+data.name('skill',subset[0].skills[0])
  for(const o of [undefined,beginner])assert.ok(findJobs({more:{q:term}},o).some(j=>j.id===subset[0].id))
})
test('共通の勤務条件と未経験向けの絞り込みを一度ずつ適用し、元の条件を変更しない',()=>{
  const f={city:'23211',more:{checks:['day','training'],low:'400',high:'720'}}
  const o={...beginner,noRequired:true,sector:'自動車・部品'}
  const before=structuredClone([f,o])
  const actual=findJobs(f,o)
  const expected=entryBase(city,{...o,daytime:true,training:true}).filter(j=>modeMatch(j,'role')&&j.salary>=400&&j.salary<=720)
  assert.ok(expected.length)
  assert.deepEqual(actual,expected)
  assert.deepEqual(before,[f,o])
  assert.equal(findJobs({city:'23211'},{...beginner,siteId:'C007-23211-0'}).length,4)
})
