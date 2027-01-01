import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,months,createSample} from '../public/model.js'
import {draftOf,filtersOf,splitExpertise,updateExpertise} from '../public/finder-model.js'
import {createCertificatePicker} from '../public/skill-picker.js'
import {fields,catalog,licenseOptions} from '../public/license-catalog.js'
import {issuedLicenses,jobLicensePredicate,replaceJobLicenses,parseJobLicenses} from '../public/job-licenses.js'
import {credentials,createIndex,rank} from '../public/status-model.js'
import {frequency,practice} from '../public/qualification-model.js'
import {findCertificates} from '../public/credential-catalog.js'
import {listingSearch,joinEntry} from '../public/entry-model.js'

const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const month=months[0],index=createIndex(data)
const {rows,day}=analysis(data,{},month)
const sample=rows.map(index.enrich)
const ids=items=>items.map(x=>x.id)
test('求人検索の9分野90件はマイページと同じ並びで、級、料金、星、公式リンクも一致',()=>{
 const picker=createCertificatePicker(),draft=draftOf({})
 const html=picker.panel(draft)
 assert.equal((html.match(/<table aria-label="ライセンス一覧"/g)||[]).length,9)
 assert.equal((html.match(/name="certIds"/g)||[]).length,90)
 assert.deepEqual(ids(catalog),ids(credentials))
 assert.equal(new Set(ids(catalog)).size,90)
 assert.deepEqual(fields.map(g=>catalog.filter(x=>x.key===g.key).length),[13,22,36,4,3,1,7,1,3])
 for(const row of catalog){
   assert.ok(html.includes(row.fee)&&html.includes(row.url)&&html.includes(row.home)&&html.includes(row.grade))
   assert.ok(html.includes('aria-label="難易度 5段階中'+row.stars+'"'))
   assert.ok(practice[row.id])
 }
 assert.deepEqual(findCertificates('Java 2級').flatMap(g=>ids(g.entries)),['langjava-g2'])
})
test('全ライセンスの必須・歓迎が求人、ランキングと未経験参入で同じ内訳になる',()=>{
 const rankings=['資格','免許'].flatMap(k=>rank(sample,k))
 assert.equal(rankings.length,90)
 for(const row of frequency(sample.map(joinEntry))){
   const ranked=rankings.find(r=>r.id===row.id)
   assert.ok(ranked.must&&ranked.nice,row.name)
   assert.deepEqual([ranked.must,ranked.nice],[row.required,row.preferred])
 }
})
test('基本情報とMOSをまたいで複数選択し、エリア、企業、求人一覧と条件復元で一致',()=>{
 const search=listingSearch(data,index.enrich),p=createCertificatePicker(),d=draftOf({})
 p.change(d,{name:'certIds',value:'fe',checked:true,dataset:{}})
 p.change(d,{dataset:{genre:'office'}})
 p.change(d,{name:'certIds',value:'mos-Excel',checked:true,dataset:{}})
 for(const all of [false,true]){
   const f=filtersOf({...d,certAll:all})
   const expected=ids(sample.filter(j=>d.certIds[all?'every':'some'](x=>j.must.includes(x)||j.nice.includes(x))))
   assert.ok(expected.length)
   assert.deepEqual(ids(analysis(data,f,month).rows),expected)
   assert.deepEqual(ids(index.query(f,month).rows),expected)
   assert.deepEqual(ids(search(rows,day,f).matches),expected)
   const {editable}=splitExpertise(f)
   assert.deepEqual(draftOf(updateExpertise({company:'C007'},editable)).certIds,d.certIds)
   assert.equal(draftOf(f).certAll,all)
 }
})
test('旧級指定なしでも検索でき、等級の異なる求人を混同しない',()=>{
 const saved={more:{advanced:{cert:['langjava','fe'],certAll:['all']}}}
 const d=draftOf(saved)
 assert.deepEqual(d.certIds,[...licenseOptions('langjava'),'fe'])
 const restored=jobLicensePredicate(filtersOf(d).more.advanced)
 assert.ok(restored({must:['fe'],nice:['langjava-g3']}))
 assert.ok(!restored({must:[],nice:['langjava-g3']}))
 assert.ok(!jobLicensePredicate({cert:['langjava-g2']})({must:['langjava-g1'],nice:[]}))
})
test('発行求人の必須・歓迎欄で既存の自由記載を保持し、選択した級だけで絞り込める',()=>{
 const nice=replaceJobLicenses('手順書作成、CCNA',['Javaプログラミング能力認定試験 2級'])
 assert.equal(nice,'手順書作成、Javaプログラミング能力認定試験 2級')
 const job=issuedLicenses({certs:'基本情報技術者試験',nice})
 assert.deepEqual(job,{must:['fe'],nice:['langjava-g2']})
 assert.ok(jobLicensePredicate({cert:['fe','langjava-g2'],certAll:['all']})(job))
 assert.ok(!jobLicensePredicate({cert:['langjava-g2'],need:['must']})(job))
 assert.ok(jobLicensePredicate({cert:['langjava-g2'],need:['nice']})(job))
 assert.ok(jobLicensePredicate({need:['free']})(issuedLicenses({certs:'なし',nice:'手順書作成'})))
 assert.deepEqual(ids(parseJobLicenses(catalog.map(x=>x.name).join('、')).rows),ids(catalog))
 assert.ok(catalog.map(x=>x.name).join('、').length<4096)
})
