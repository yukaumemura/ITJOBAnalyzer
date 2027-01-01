import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,createSample,months} from '../public/model.js'
import {credential,credentials,attributes} from '../public/job-facts.js'
import {createIndex} from '../public/status-model.js'
import {draftOf,filtersOf} from '../public/finder-model.js'
import {findCertificates} from '../public/credential-catalog.js'
import {createCertificatePicker,createSkillPicker} from '../public/skill-picker.js'
import {skillEntry,skillGroups,labelsFor} from '../public/skill-catalog.js'
import {frameworks,toolAdditions} from '../public/environment-catalog.js'
import {programmingExams,spokenExams,newExams} from '../public/exam-catalog.js'
import {spokenFor} from '../public/spoken.js'
import {keywordIndex,listingSearch} from '../public/entry-model.js'
import {validateProfile} from '../lib/members.mjs'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const index=createIndex(data),list=listingSearch(data,index.enrich)
const current=months[0],{rows,day}=analysis(data,{},current)
const withCert=rows.map(index.enrich)
const ids=rows=>rows.map(x=>x.id)
test('資格の表示順、言語別の検索、表記ゆれ、既存の資格IDを保持',()=>{
  const groups=findCertificates('')
  assert.deepEqual(groups.slice(0,3).map(g=>g.title),['情報処理・セキュリティ','プログラミング言語能力認定','語学'])
  assert.equal(credentials.length,90)
  assert.equal(groups[1].entries.length,22)
  assert.equal(groups[2].entries.length,36)
  assert.ok(groups[1].entries.some(e=>e.id==='py'))
  for(const e of [...programmingExams,...spokenExams])assert.equal(credential[e.id],e.name)
  assert.deepEqual(findCertificates('TOPIK II').flatMap(g=>g.entries).map(e=>e.grade),['3級','4級','5級','6級'])
  for(const [word,id] of [['Ｊａｖａ　Ｓｉｌｖｅｒ','javas'],['Excel VBA Basic','vba-b'],['ＪＬＰＴ　Ｎ２','jlpt2'],['トーイック','toeic'],['英検準1級','eiken-pre1'],['HSK5','hsk5']]){
    const p=createCertificatePicker(),d=draftOf({})
    p.reset(d);p.search(word)
    assert.deepEqual(p.resolve({draft:d}).draft.certIds,[id],word)
    assert.deepEqual(ids(rows.filter(keywordIndex(data)(word))),ids(withCert.filter(j=>[...j.must,...j.nice].includes(id))))
  }
})
test('追加資格の必須・歓迎と求人の記載、応募条件、語学、言語の整合性',()=>{
  for(const e of newExams){
    for(const need of ['must','nice']){
      const expected=withCert.filter(j=>j[need].includes(e.id))
      assert.ok(expected.length,e.name+' '+need)
      const f=filtersOf({...draftOf({}),certIds:[e.id],need})
      assert.deepEqual(ids(list(rows,day,f).matches),ids(expected))
      assert.deepEqual(ids(index.query(f,current).rows),ids(expected))
      for(const j of expected){
        assert.ok(!(j.must.includes(e.id)&&j.nice.includes(e.id)))
        if(e.kind==='spokenExam')assert.ok(spokenFor(j).some(s=>s.id===e.subject))
        else if(e.subject==='vba')assert.ok(labelsFor(j).script.includes('Excel VBA'))
        else assert.ok(j.skills.includes(e.subject))
      }
    }
  }
})
test('33分類でジャンル内検索を利用可能、絞り込み結果だけを一括選択',()=>{
  for(const group of skillGroups.slice(1)){
    const p=createSkillPicker(),d=draftOf({})
    p.reset(d);p.change(d,{dataset:{genre:group.key}})
    assert.match(p.panel(d),/name="catWithin"/)
    if(group.key!=='framework')assert.ok(toolAdditions[group.key].length)
    const list={innerHTML:'',scrollTop:0}
    p.narrow({querySelector:()=>list},d,{name:'catWithin',value:group.entries.at(-1).name})
    p.change(d,{dataset:{genreAll:group.key}})
    assert.ok(d.skillIds.includes(group.entries.at(-1).id))
    assert.ok(d.skillIds.length<group.entries.length,group.key)
  }
  const p=createSkillPicker(),d=draftOf({skill:'java'})
  p.change(d,{dataset:{genre:'framework'}})
  p.narrow({querySelector:()=>({})},d,{name:'catFacet',value:'Python'})
  p.change(d,{dataset:{genreAll:'framework'}})
  assert.deepEqual(d.skillIds,['java',...ids(frameworks.filter(f=>f.languageIds.includes('python')))])
})
test('追加したフレームワークを使用言語と紐付け、既存のID・会員選択肢・月別データを保持',()=>{
  assert.equal(frameworks.length,76)
  assert.equal(skillEntry.get('spring').name,'Spring Boot')
  for(const item of frameworks){
    assert.ok(validateProfile('engineer',{displayName:'例',pref:'',city:'',role:'',contract:'',skill:item.id}))
    assert.ok(rows.some(j=>j.skills.includes(item.id)),item.name)
    for(const j of rows.filter(j=>j.skills.includes(item.id)))assert.ok(j.skills.some(id=>item.languageIds.includes(id)),item.id)
  }
  for(const month of months){
    const seen=new Set()
    for(const j of analysis(data,{},month).rows){
      for(const label of Object.values(labelsFor(j)))for(const name of label)seen.add(name)
    }
    assert.equal(seen.size,skillEntry.size,month)
  }
})
test('語学資格と業務言語は別条件で、両方選択すると同じ求人に適用される',()=>{
 const f=filtersOf({...draftOf({}),spoken:['en'],certIds:['toeic','javas'],certAll:true})
 const expected=withCert.filter(j=>spokenFor(j).some(s=>s.id==='en')&&['javas','toeic'].every(id=>[...j.must,...j.nice].includes(id)))
 assert.ok(expected.length)
 assert.deepEqual(ids(analysis(data,f,current).rows),ids(expected))
})
