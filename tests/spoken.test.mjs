import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,createSample} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {entryColumns,joinEntry,keywordIndex,listingSearch} from '../public/entry-model.js'
import {draftOf,filtersOf,fullDescription,splitExpertise,updateExpertise} from '../public/finder-model.js'
import {spokenFor,languageGroups,spokenNames,levels,situations,spokenText,spokenRanks,spokenPredicate} from '../public/spoken.js'
import {labelsFor,findSkillGroups,skillGroups} from '../public/skill-catalog.js'
import {jobCards,expertiseRows} from '../public/finder.js'
import {asiaRegions,asiaResults,asiaIds,moreSpoken,setLanguages} from '../public/asia.js'
import {asiaPage,asiaPanel,asiaList,firstArea} from '../public/asia-picker.js'
import {toolRanks} from '../public/dashboard-model.js'
const month='2026-11'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const {rows,day}=analysis(data,{},month)
const index=createIndex(data)
data.keywordTest=keywordIndex(data)
const search=listingSearch(data,index.enrich)
const ids=list=>list.map(j=>j.id)
test('業務言語は77言語と未確認。言語、レベル、使用場面は同一言語内で照合する',()=>{
  assert.equal(Object.keys(spokenNames).length,78)
  assert.deepEqual(languageGroups[0][1].map(id=>spokenNames[id]),['日本語','韓国語','ロシア語','英語','中国語'])
  assert.deepEqual(new Set(languageGroups.flatMap(([,ids])=>ids)),new Set(Object.keys(spokenNames).filter(id=>id!=='unknown')))
  assert.ok(languageGroups.every(([,ids])=>new Set(ids).size===ids.length))
  const ranks=spokenRanks(rows)
  assert.equal(ranks.length,77)
  for(const [i,x] of ranks.entries()){
    assert.ok(!i||ranks[i-1].count>=x.count)
    assert.equal(x.count,rows.filter(spokenPredicate({spoken:[x.id]})).length)
    assert.equal(x.count,Object.values(x.levels).reduce((a,b)=>a+b,0))
  }
  const missing=rows.filter(spokenPredicate({spoken:['unknown']}))
  assert.ok(missing.length&&missing.every(j=>spokenText(j)==='語学は未確認'))
  assert.equal(missing.filter(spokenPredicate({levels:Object.keys(levels)})).length,0)
  for(const k of Object.keys(situations))assert.ok(rows.some(spokenPredicate({situations:[k]})))
  const mixed=rows.find(j=>spokenFor(j).some(x=>x.id==='ja'&&x.level==='daily')&&spokenFor(j).some(x=>x.id==='en'&&x.level==='business'))
  assert.ok(mixed)
  assert.equal(spokenPredicate({spoken:['ja'],situations:['meeting']})(mixed),false)
  assert.equal(spokenPredicate({spoken:['en'],levels:['daily']})(mixed),false)
  assert.equal(spokenPredicate({spoken:['en','ko'],levels:['daily','business'],situations:['meeting']})(mixed),true)
  assert.deepEqual(spokenFor(index.enrich(mixed)),spokenFor(mixed))
})
test('語学とチャットの同時指定で検索、集計、企業別の明細、未経験求人の表示が一致する',()=>{
  const d={...draftOf({}),spoken:['en','zh'],levels:['business','advanced'],situations:['meeting'],skillIds:['chat:Slack','chat:Microsoft Teams']}
  const f=filtersOf(d)
  assert.deepEqual(draftOf(f),d)
  assert.match(fullDescription(data,f),/Slack.*Microsoft Teams.*英語.*中国語.*会議/)
  const expected=rows.filter(j=>spokenFor(j).some(x=>d.spoken.includes(x.id)&&d.levels.includes(x.level)&&x.uses.includes('meeting'))&&labelsFor(j).chat.some(t=>['Slack','Microsoft Teams'].includes(t)))
  assert.ok(expected.length)
  assert.deepEqual(ids(expected),ids(analysis(data,f,month).rows))
  assert.deepEqual(ids(expected),ids(search(rows,day,f).matches))
  assert.deepEqual(ids(expected),ids(index.query(f,month).rows))
  const beginner=search(rows,day,f,{track:'mid',mode:'role'}).matches
  assert.ok(beginner.length)
  assert.deepEqual(ids(beginner),ids(expected.map(j=>joinEntry(index.enrich(j))).filter(j=>j.career==='mid'&&j.minYears===0)))
  assert.match(jobCards(data,expected.slice(0,1),f,day),/英語|中国語/)
  assert.equal(new Map(entryColumns(beginner[0])).get('語学'),spokenText(beginner[0]))
  assert.match(expertiseRows(data,f),/スキル.*Slack.*語学.*英語/s)
})
test('企業の条件を維持してスキル・語学のみを変更、解除できる',()=>{
  const f={company:'C007',siteId:'C007-23211-0',dept:'生産技術部',role:'社内SE',pref:'23',skill:'python',more:{checks:['day'],spoken:['ja'],q:'愛知'}}
  const {editable,base}=splitExpertise(f)
  assert.deepEqual(editable,{skill:'python',more:{spoken:['ja']}})
  assert.deepEqual(base.more,{checks:['day'],q:'愛知'})
  assert.deepEqual(updateExpertise(f,editable),f)
  const cleared=updateExpertise(f,{})
  assert.deepEqual(cleared,{...base,skill:''})
  const next=updateExpertise(f,{more:{skillIds:['chat:LINE WORKS'],spoken:['en']}})
  assert.deepEqual(next,{...base,skill:'',more:{...base.more,skillIds:['chat:LINE WORKS'],spoken:['en']}})
})
test('カタカナ・略称でチャットを検索し、62ツールのランキングと絞り込みが一致する',()=>{
  const group=skillGroups.find(g=>g.key==='chat')
  assert.equal(group.entries.length,62)
  assert.deepEqual(findSkillGroups('ビジネスチャットツール'),[group])
  for(const [term,label] of [['スラック','Slack'],['ＭＳ　Ｔｅａｍｓ','Microsoft Teams'],['ラインワークス','LINE WORKS'],['チャットワーク','Chatwork'],['ロケットチャット','Rocket.Chat']]){
    assert.ok(findSkillGroups(term).some(g=>g.entries.some(x=>x.name===label)))
  }
  const expected=rows.filter(j=>labelsFor(j).chat.includes('Slack')&&spokenFor(j).some(x=>x.id==='en'))
  assert.ok(expected.length)
  assert.deepEqual(ids(rows.filter(data.keywordTest('スラック　英語'))),ids(expected))
  const ranked=toolRanks(rows).find(g=>g.key==='chat')
  assert.equal(ranked.items.length,62)
  for(const x of ranked.items)assert.equal(x.count,rows.filter(j=>labelsFor(j).chat.includes(x.name)).length)
})

test('アジア6地域、52の国・地域、57言語に対応し登録漏れと重複を防ぐ',()=>{
  assert.deepEqual(asiaRegions.map(r=>r.name),['東アジア','東南アジア','南アジア','中央アジア','西アジア','北アジア'])
  assert.deepEqual(asiaRegions.map(r=>r.countries.length),[8,11,8,5,19,1])
  assert.equal(new Set(asiaRegions.flatMap(r=>r.countries.map(x=>x.country))).size,52)
  assert.equal(asiaIds.length,57)
  assert.equal(languageGroups[asiaPage][1],asiaIds)
  assert.equal(Object.keys(moreSpoken).length,25)
  assert.ok(Object.keys(moreSpoken).every(id=>asiaIds.includes(id)))
  for(const [n,r] of asiaRegions.entries()){
    const html=asiaPanel(n,'')
    assert.equal((html.match(/name="asiaCountry"/g)||[]).length,r.countries.length)
    for(const c of r.countries){
      assert.ok(c.ids.length&&c.ids.every(id=>Object.hasOwn(spokenNames,id)))
      assert.ok(html.includes(c.country))
      assert.equal(c.ids.length,new Set(c.ids).size)
      for(const id of c.ids)assert.ok(html.includes(c.labels[id]||spokenNames[id]))
    }
  }
  assert.ok(asiaList(0,'<invalid>').includes('検索結果　0か国・地域'))
  assert.ok(!asiaList(0,'<invalid>').includes('<invalid>'))
})
test('地域横断・別名・かな・複合語の検索と国別選択',()=>{
  const match=q=>asiaResults(0,q,spokenNames).flatMap(r=>r.countries)
  assert.deepEqual(match('しんがぽーる')[0].ids,['en','zh','ms','ta'])
  assert.deepEqual(match('ＵＡＥ')[0].ids,['ar','en'])
  assert.deepEqual(match('中央アジア ロシア語').map(c=>c.country),['カザフスタン','ウズベキスタン','キルギス','タジキスタン'])
  assert.deepEqual(match('シベリア')[0].ids,['ru','sah','bua'])
  assert.deepEqual(match('台湾　客家語')[0].ids,['hak'])
  assert.deepEqual(match('韓国')[0].ids,match('北朝鮮')[0].ids)
  assert.equal(firstArea(['de','sah']),5)
  assert.equal(firstArea([]),0)
  assert.equal(match('中東').length,19)
  assert.equal(match('南アジア').length,8)
  assert.deepEqual(match('インド').map(c=>c.country),['インド'])
  assert.deepEqual(match('中国').map(c=>c.country),['中国'])
  assert.equal(match('ない言語').length,0)
})
test('複数地域で共通の言語を重複させず、検索と集計の両方で同じ求人に一致',()=>{
  const country=name=>asiaRegions.flatMap(r=>r.countries).find(c=>c.country===name).ids
  const a=setLanguages(['de'],country('台湾'),true)
  const b=setLanguages(a,country('シンガポール'),true)
  assert.deepEqual(b,['de','zh','nan','hak','en','ms','ta'])
  assert.deepEqual(setLanguages(b,['en'],false),['de','zh','nan','hak','ms','ta'])
  assert.deepEqual(setLanguages(b,country('台湾'),false),['de','en','ms','ta'])
  const spoken=setLanguages(b,asiaRegions[5].ids,true)
  const f=filtersOf({...draftOf({}),spoken,levels:['business'],situations:['meeting']})
  const expected=rows.filter(j=>spokenFor(j).some(x=>spoken.includes(x.id)&&x.level==='business'&&x.uses.includes('meeting')))
  assert.ok(expected.length)
  assert.deepEqual(ids(search(rows,day,f).matches),ids(expected))
  assert.deepEqual(ids(analysis(data,f,month).rows),ids(expected))
  assert.deepEqual(ids(index.query(f,month).rows),ids(expected))
  assert.equal(draftOf(f).spoken.length,spoken.length)
})
test('全57言語をサンプル求人で検索できる',()=>{
  for(const id of asiaIds){
    const f=filtersOf({...draftOf({}),spoken:[id]})
    const found=search(rows,day,f).matches
    assert.ok(found.length,spokenNames[id])
    assert.ok(found.every(j=>spokenFor(j).some(x=>x.id===id)))
    assert.match(fullDescription(data,f),new RegExp(spokenNames[id]))
  }
})
