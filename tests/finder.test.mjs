import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roles,analysis,createSample,snapshot,endOf} from '../public/model.js'
import {typedCriteria,conditions,draftOf,filtersOf,extraTest,teamAges,teamBands,issue,fullDescription} from '../public/finder-model.js'
import {jobCards} from '../public/finder.js'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const day=endOf('2026-11'), all=snapshot(data.postings,day,{})
const draft=values=>({...draftOf({}),...values})
const run=d=>analysis(data,filtersOf(d),'2026-11').rows
test('都道府県と複数市の和集合、職種と雇用は各欄内でいずれか、異なる欄はすべて一致',()=>{
  const d=draft({locations:['23211','23210','21'],roles:['社内SE','インフラ'],contracts:['正社員','契約社員'],styles:['出社','一部リモート'],low:'400',high:'600',checks:['day','stay']})
  const expected=all.filter(j=>(j.city==='23211'||j.city==='23210'||j.pref==='21')&&d.roles.includes(j.role)&&j.contract!=='派遣社員'&&j.work!=='フルリモート'&&j.salary>=400&&j.salary<=600&&conditions(j).shift==='日勤'&&conditions(j).transfer==='なし')
  assert(expected.length>0)
  assert.deepEqual(run(d),expected)
  assert.deepEqual(draftOf(filtersOf(d)),d)
  assert.equal(filtersOf(draft({locations:['23211','23210']})).pref,'23')
  assert.equal(filtersOf(draft({locations:['23211']})).city,'23211')
  assert.match(fullDescription(data,filtersOf(d)),/愛知県豊田市/)
})
test('豊田市の社内SE、30代在籍例、正社員、日勤、年収400万円以上の複合検索',()=>{
 const d=draft({locations:['23211'],roles:['社内SE'],contracts:['正社員'],checks:['day'],low:'400',bands:['30代']})
 const results=run(d)
 assert.equal(results.length,3)
 assert.ok(results.every(j=>teamBands(j).includes('30代')&&conditions(j).shift==='日勤'&&j.city==='23211'&&j.contract==='正社員'&&j.salary>=400))
 assert.match(jobCards(data,results,filtersOf(d),day),/在籍例/)
})
test('年齢は架空の職場の在籍例。掲載日数と独立する。キーワードは全角、複数語に対応',()=>{
 const d=draft({years:'37',period:'60日以上',q:'豊田市　Ｐｙｔｈｏｎ'})
 const result=run(d)
 const expected=all.filter(j=>j.city==='23211'&&teamAges(j).includes(37)&&j.skills.includes('python')&&day-j.from+1>=60)
 assert(expected.length>0)
 assert.deepEqual(result,expected)
 assert.ok(!issue(d))
})
test('未入力や逆転した年収の処理、上下限の一致、未収録の市区町村とリセット',()=>{
 assert.equal(run(draft({})).length,16485)
 assert.ok(issue(draft({low:'500',high:'400'})))
 assert.ok(issue(draft({years:'-1'})))
 assert.ok(issue(draft({low:'00年'})))
 assert.equal(run(draft({locations:['23205']})).length,0)
 const testSalary=extraTest(data,{low:'450',high:'450'})
 assert.equal(testSalary({salary:450}),true)
 assert.equal(testSalary({salary:null}),false)
})


test('入力だけで地名と職種が確定し、候補が複数のときはチェック操作を優先する',()=>{
 const get=(place,role='',checked={})=>typedCriteria(data,roles,draft(checked),place,role)
 const one=get('愛知県豊田市','社内ＳＥ')
 assert.equal(one.error,'')
 assert.deepEqual(one.draft.locations,['23211'])
 assert.deepEqual(one.draft.roles,['社内SE'])
 assert.deepEqual(get('愛知').draft.locations,['23'])
 assert.ok(get('府中市').error)
 assert.ok(get('','エンド').error)
 assert.ok(get('見つからない市').error)
 assert.deepEqual(get('府中市','エンド',{locations:['13206'],roles:['バックエンド']}).draft.locations,['13206'])
 assert.equal(run(one.draft).length,run(draft({locations:['23211'],roles:['社内SE']})).length)
})
test('掲載対象外の市は都道府県地図を保ち、未収録の企業地図へ移動しない',()=>{
 const d=draft({locations:['23205']})
 const f=filtersOf(d,new Set(data.cities.map(c=>c.id)))
 assert.equal(f.city,'')
 assert.equal(f.pref,'23')
 assert.deepEqual(draftOf(f),d)
 assert.equal(analysis(data,f,'2026-11').rows.length,0)
})
