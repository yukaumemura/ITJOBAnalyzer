import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,createSample,roles} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {listingSearch} from '../public/entry-model.js'
import {skillGroups,skillEntry,findSkillGroups,skillPredicate,labelsFor} from '../public/skill-catalog.js'
import {draftOf,filtersOf,fullDescription,typedCriteria,regions,regionOf} from '../public/finder-model.js'
import {createSkillPicker} from '../public/skill-picker.js'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const month='2026-11'
const {rows,day}=analysis(data,{},month)
const index=createIndex(data)
const listing=listingSearch(data,index.enrich)
const id=name=>[...skillEntry.values()].find(e=>e.name===name).id
test('スキルの34ジャンル全1185項目が集計で使う情報と一致する',()=>{
  assert.equal(skillGroups.length,34)
  assert.equal(skillEntry.size,1185)
  for(const g of skillGroups)for(const e of g.entries){
    const test=skillPredicate([e.id])
    const actual=rows.filter(test).map(j=>j.id)
    const expected=rows.filter(j=>labelsFor(j)[g.key].includes(e.name)).map(j=>j.id)
    assert.ok(expected.length,e.name)
    assert.deepEqual(actual,expected)
  }
})
test('ジャンル名、全角英数、略称で検索。選択操作と入力検索を区別する',()=>{
  assert.deepEqual(findSkillGroups('生成ＡＩ').map(g=>g.key),['ai'])
  assert.deepEqual(findSkillGroups('ＶＳ ＣＯＤＥ')[0].entries.map(x=>x.name),['Visual Studio Code'])
  assert.ok(!findSkillGroups('存在しない技術名').length)
  const picker=createSkillPicker(),current={draft:draftOf({}),error:''}
  picker.reset(current.draft)
  picker.search('Java')
  assert.deepEqual(picker.resolve(current).draft.skillIds,['java'])
  picker.search('CI/CD')
  assert.ok(picker.resolve(current).error)
  picker.search('Postman')
  assert.deepEqual(picker.resolve(current).draft.skillIds,[id('Postman')])
  assert.deepEqual(current.draft.skillIds,[])
  picker.change(current.draft,{value:id('Postman'),checked:true,dataset:{}})
  picker.search('AWS')
  assert.deepEqual(picker.resolve(current).draft.skillIds,[id('Postman')])
  picker.change(current.draft,{dataset:{unpickSkill:id('Postman')}})
  assert.deepEqual(picker.resolve(current).draft.skillIds,[])
})
test('同一ジャンルはOR、異なるジャンルはAND。表示・求人・企業ステータスで結果が一致する',()=>{
  const picks=['python','java',id('Postman'),id('AWS')]
  const d={...draftOf({pref:'23'}),skillIds:picks}
  const f=filtersOf(d)
  assert.deepEqual(draftOf(f),d)
  assert.match(fullDescription(data,f),/Python.*Java.*Postman.*AWS/)
  const expected=rows.filter(j=>j.pref==='23'&&j.skills.some(k=>['java','python'].includes(k))&&labelsFor(j).api.includes('Postman')&&labelsFor(j).hosting.includes('AWS'))
  assert.ok(expected.length)
  assert.deepEqual(analysis(data,f,month).rows,expected)
  assert.deepEqual(listing(rows,day,f).matches,expected)
  assert.deepEqual(index.query(f,month).rows.map(j=>j.id),expected.map(j=>j.id))
  const company={...f,company:expected[0].company}
  assert.ok(listing(rows,day,company).matches.every(j=>j.company===company.company))
  assert.equal(filtersOf(draftOf({skill:'java'})).skill,'java')
  assert.ok(rows.filter(j=>j.skills.includes('javascript')&&!j.skills.includes('java')).every(j=>!skillPredicate(['java'])(j)))
})
test('入力検索も掲載地域のみ。都道府県全域と市名の特定は維持する',()=>{
  const lookup=name=>typedCriteria(data,roles,draftOf({}),name,'')
  assert.equal(data.cities.length,162)
  for(const c of data.cities){
    const name=data.name('pref',c.pref)+c.name
    assert.deepEqual(lookup(name).draft.locations,[c.id],name)
  }
  for(const prefix of data.areas){
    assert.deepEqual(lookup(prefix.name).draft.locations,[prefix.id])
    const absent=prefix.cities.find(([code,name])=>name!=='所属未定地'&&!data.cities.some(c=>c.id===code))
    if(absent)assert.ok(lookup(prefix.name+absent[1]).error)
  }
})
test('11地方の各ページで都道府県、市区町村が重複せず、地方をまたいで選べる',()=>{
  assert.deepEqual(regions.map(([name])=>name),['北海道','東北','関東','甲信越','北陸','東海','関西','中国','四国','九州','沖縄'])
  assert.deepEqual(regions.flatMap(([,ids])=>ids).sort((a,b)=>a-b),Array.from({length:47},(_,i)=>i+1))
  assert.equal(regions[regionOf()][0],'東海')
  for(const [name,prefs] of Object.entries({'甲信越':[19,20,15],'北陸':[16,17,18],'中国':[31,32,33,34,35],'四国':[36,37,38,39],'九州':[40,41,42,43,44,45,46],'沖縄':[47]})){
    assert.deepEqual(regions.find(([title])=>title===name)[1],prefs)
    for(const p of prefs)assert.equal(regions[regionOf(String(p))][0],name)
  }
  for(const c of data.cities)assert.equal(regionOf(c.id),regionOf(c.pref))
  const locations=['15','16','34','38','40','47']
  const query=filtersOf({...draftOf({}),locations})
  assert.deepEqual(listing(rows,day,query).matches.map(j=>j.id),rows.filter(j=>locations.includes(j.pref)).map(j=>j.id))
})
test('OS、DB、Office、運用保守の絞り込みと略称の検索を確認',()=>{
  for(const [term,key] of [['ＯＳ','os'],['DBツール','db'],['RHEL','os'],['k8s','containers'],['パワポ','office']]){
    assert.deepEqual(findSkillGroups(term).map(g=>g.key),[key])
  }
  for(const pair of [['Linux','Zabbix'],['Oracle Database','Excel'],['Windows Server','JP1'],['Docker','Ansible']]){
    const d={...draftOf({}),skillIds:pair.map(id)}
    const f=filtersOf(d)
    assert.deepEqual(draftOf(f).skillIds,d.skillIds)
    const expected=rows.filter(j=>pair.every(name=>labelsFor(j)[skillEntry.get(id(name)).kind].includes(name))).map(j=>j.id)
    assert.ok(expected.length,pair.join('+'))
    assert.deepEqual(listing(rows,day,f).matches.map(j=>j.id),expected)
    assert.deepEqual(analysis(data,f,month).rows.map(j=>j.id),expected)
    assert.deepEqual(index.query(f,month).rows.map(j=>j.id),expected)
  }
})
