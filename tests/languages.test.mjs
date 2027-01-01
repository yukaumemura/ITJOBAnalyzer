import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {letters,programming,languageById,exactLanguages as exact,languageSearch,techKey,mentionedLanguage} from '../public/programming-languages.js'
import {languageReport} from '../public/language-report.js'
import {createSample,months,analysis,skillStats} from '../public/model.js'
import {joinEntry,keywordIndex} from '../public/entry-model.js'
import {conditions} from '../public/job-facts.js'
import {validateProfile} from '../lib/members.mjs'
import {skillPredicate,labelsFor,skills} from '../public/skill-catalog.js'
import {createSkillPicker} from '../public/skill-picker.js'
import {draftOf,extraTest} from '../public/finder-model.js'
import {tech} from '../public/firm-model.js'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const rows=analysis(data,{},'2026-11').rows
test('A–Z source section counts and persistent IDs',()=>{
  assert.equal(programming.length,331)
  assert.equal(languageById.size,331)
  assert.deepEqual(letters.map(l=>languageSearch('',l).length),[24,14,37,5,11,13,6,16,10,14,5,17,26,7,11,29,2,14,33,13,3,9,5,3,1,3])
  assert.equal(new Set(skills.map(x=>x.name)).size,skills.length)
  const sql=readFileSync('integration/languages.sql','utf8')
  for(const {id,name} of programming){
    assert.equal(exact(name).length,1,name)
    assert.equal(exact(name)[0].id,id)
    assert.ok(sql.includes("('"+id+"', "))
    const member={displayName:'テスト',pref:'',city:'',role:'',skill:id,contract:''}
    assert.deepEqual(validateProfile('engineer',member),member)
  }
})
test('symbols and ambiguous aliases are preserved',()=>{
 for(const [q,id] of Object.entries({'Ｃ＋＋':'cplusplus','C#':'csharp','C++/CLI':'lang-cpp-cli','Ｃ言語':'lang-c','JS':'javascript','VB.NET':'lang-visual-basic-net','Ruby HDL':'lang-ruby-hdl','zsh':'lang-z-shell','Ruby':'ruby','J#':'lang-jsharp'})){
  assert.equal(exact(q)[0].id,id)
  assert.equal(techKey(q),techKey(languageById.get(id).name))
  assert.equal(languageSearch(q)[0].id,id)
 }
 assert.equal(mentionedLanguage('C++/CLIの案件').id,'lang-cpp-cli')
 assert.equal(mentionedLanguage('APIテスト'),null)
 for(const term of ['TAL','ABCL']){
  assert.equal(exact(term).length,2)
  const picker=createSkillPicker();picker.search(term)
  assert.match(picker.resolve({draft:draftOf({})}).error,/選んで/)
 }
})
test('letter-specific bulk selection only touches matching languages',()=>{
 const d=draftOf({}),picker=createSkillPicker()
 const change=dataset=>picker.change(d,{dataset})
 change({progLetter:'Z'});change({genreAll:'language'})
 assert.deepEqual(d.skillIds,languageSearch('','Z').map(x=>x.id))
 change({progLetter:'Y'});change({genreAll:'language'})
 assert.equal(d.skillIds.length,4)
 change({progLetter:'Z'});change({genreAll:'language'})
 assert.deepEqual(d.skillIds,['lang-yorick'])
})
test('every month all languages participate in metrics and both new-entry cohorts',()=>{
 for(const month of months){
  const items=analysis(data,{},month).rows
  const {list,base,available}=languageReport(items)
  assert.equal(available,331,month)
  assert.equal(base,items.length)
  const stats=new Map(skillStats(items,'language').map(x=>[x.id,x.count]))
  for(const l of list){
   assert.ok(l.grad.length&&l.mid.length,month+' '+l.name)
   assert.equal(l.count,stats.get(l.id))
   assert.equal(l.rows.length,new Set(l.rows.map(x=>x.id)).size)
   assert.ok(tech(l.rows[0],'language').includes(l.name))
  }
 }
})
test('filtered drilldowns, graduate flags, aliases and automation IDs agree',()=>{
 const {list,base}=languageReport([...rows,rows[0]])
 assert.equal(base,16485)
 const query=keywordIndex(data)
 for(const term of ['C','C#','C++','C++/CLI','VB.NET','Zig','Ruby','Ruby HDL','Java','JS','R','Yorick','Bash','PowerShell','Perl','VBScript']){
  const {id,name}=exact(term)[0],report=list.find(x=>x.id===id)
  for(const test of [query(term),skillPredicate([id]),extraTest(data,{q:term})])
    assert.deepEqual(rows.filter(test).map(x=>x.id),report.rows.map(x=>x.id),term)
  if(['Bash','PowerShell','Perl','VBScript'].includes(term))assert.deepEqual(rows.filter(skillPredicate(['script:'+name])).map(x=>x.id),report.rows.map(x=>x.id))
  const enriched=report.rows.map(x=>joinEntry({...x,...conditions(x)}))
  assert.equal(enriched.filter(x=>x.graduate).length,report.grad.length)
  assert.equal(enriched.filter(x=>x.career==='mid'&&x.minYears===0).length,report.mid.length)
  for(const key of ['company','city']){
    const near=rows.filter(x=>x[key]===report.rows[0][key])
    const segment=languageReport(near).list.find(x=>x.id===id)
    assert.deepEqual(segment.rows,near.filter(x=>labelsFor(x).language.includes(name)))
  }
 }
 assert.equal(languageReport([]).available,0)
})


import {registeredLanguages} from '../public/programming-languages.js'
test('registered jobs and staff records support aliases and unambiguous IDs without rewriting free text',()=>{
 const names=registeredLanguages('C、C#、C++、Ｃ＃', ['VB.NET','Visual Basic .NET','Linux'], 'ABCL、開発中、C++/CLI / JS')
 assert.deepEqual(names.map(x=>x.name),['C','C#','C++','Visual Basic .NET','C++/CLI','JavaScript'])
})

