import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {analysis,createSample} from '../public/model.js'
import {createIndex,credentials} from '../public/status-model.js'
import {listingSearch,keywordIndex} from '../public/entry-model.js'
import {skillEntry,findSkillGroups,labelsFor} from '../public/skill-catalog.js'
import {draftOf,filtersOf,fullDescription,splitExpertise,updateExpertise,descriptions} from '../public/finder-model.js'
import {createCertificatePicker} from '../public/skill-picker.js'
import {certificateEntry,findCertificates} from '../public/credential-catalog.js'
import {jobCards,expertiseRows} from '../public/finder.js'

const data=createSample(JSON.parse(readFileSync('public/map/areas.json'))),month='2026-11'
const {rows,day}=analysis(data,{pref:'23'},month)
const index=createIndex(data),list=listingSearch(data,index.enrich)
const ids=jobs=>jobs.map(x=>x.id)
test('資格は求人票と同一のマスターを使い、左サイドでジャンルと略称から選べる',()=>{
  const all=findCertificates(''),allIds=all.flatMap(g=>ids(g.entries))
  assert.equal(all.length,9)
  assert.deepEqual(allIds.sort(),ids(credentials).sort())
  assert.equal(certificateEntry.size,credentials.length)
  for(const c of credentials){
    assert.deepEqual(findCertificates(c.name).flatMap(g=>ids(g.entries)),[c.id])
    assert.equal(certificateEntry.get(c.id).name,c.name)
  }
  assert.match(expertiseRows(data,{}),/ライセンス/)
  for(const [q,id] of [['ＦＥ','fe'],['AP','ap'],['ＳＡＡ','aws'],['普通免許','car'],['電工二種','electric'],['一陸特','radio'],['Linux','lin']]){
    const p=createCertificatePicker(),d=draftOf({})
    p.reset(d);p.search(q)
    assert.deepEqual(p.resolve({draft:d}).draft.certIds,[id])
  }
  assert.equal(findCertificates('開発・テスト')[0].entries.length,1)
})
test('条件を独立して編集し、チェックの優先、個別解除、記載なしの排他を守る',()=>{
  const p=createCertificatePicker(),d=draftOf({skill:'java',more:{advanced:{hours:['10'],need:['must'],cert:['fe']}}})
  assert.deepEqual(d.advanced,{hours:['10']})
  assert.deepEqual(descriptions(data,d).certificates,['必須','基本情報技術者'])
  p.reset(d);p.search('普通免許')
  assert.deepEqual(p.resolve({draft:d}).draft.certIds,['fe'])
  p.change(d,{dataset:{unpickCert:'fe'}})
  p.search('すべてでない未知の資格')
  assert.ok(p.resolve({draft:d}).error)
  p.change(d,{dataset:{genre:'drive'}})
  p.change(d,{dataset:{genreAll:'drive'}})
  assert.deepEqual(d.certIds,['car'])
  p.change(d,{name:'need',value:'free',dataset:{}})
  assert.deepEqual(d.certIds,[])
  p.change(d,{name:'certIds',value:'aws',checked:true,dataset:{}})
  assert.equal(d.need,'')
  const next=filtersOf(d)
  assert.match(fullDescription(data,next),/AWS 認定 SAA/)
  assert.deepEqual(draftOf(next),d)
  assert.deepEqual(updateExpertise({pref:'23',dept:'開発'},splitExpertise(next).editable),{skill:'java',more:next.more,pref:'23',dept:'開発'})
})
test('必須・歓迎・記載なし・いずれか・すべてを求人一覧と分析で一致させる',()=>{
  for(const [need,certIds,certAll] of [['must',['fe']],['nice',['car']],['free',[]],['none',[]],['none',['fe']],['',['fe','car']],['',['fe','car'],true]]){
    const filters=filtersOf({...draftOf({pref:'23'}),certIds,need,certAll})
    const expected=rows.map(index.enrich).filter(j=>{
      const pool=need==='must'?j.must:need==='nice'?j.nice:j.must.concat(j.nice)
      if(need==='free')return pool.length===0
      if(need==='none'&&j.must.length)return false
      return !certIds.length||certIds[certAll?'every':'some'](id=>pool.includes(id))
    })
    assert.ok(expected.length&&expected.length<rows.length)
    assert.deepEqual(ids(list(rows,day,filters).matches),ids(expected))
    assert.deepEqual(ids(index.query(filters,month).rows),ids(expected))
    assert.deepEqual(ids(analysis(data,filters,month).rows),ids(expected))
    assert.match(jobCards(data,expected.slice(0,1),filters,day),/必須　.+歓迎　/)
  }
})
test('新しいクライアントソフト・運用ツールをスキル検索、資格、キーワードで照合する',()=>{
  assert.equal(new Set([...skillEntry.values()].map(x=>x.name)).size,skillEntry.size)
  const keyword=keywordIndex(data)
  for(const [term,name] of [['ＲＤＰ','リモート デスクトップ接続'],['AnyConnect','Cisco Secure Client'],['ファイルジラ','FileZilla Client'],['ウィンマージ','WinMerge']]){
    const entry=findSkillGroups(term).flatMap(g=>g.entries).find(x=>x.name===name)
    assert.ok(entry)
    const f=filtersOf({...draftOf({pref:'23'}),certIds:['fe','car'],skillIds:[entry.id]})
    const expected=rows.map(index.enrich).filter(j=>labelsFor(j)[entry.kind].includes(name)&&[...j.must,...j.nice].some(x=>['fe','car'].includes(x)))
    assert.ok(expected.length)
    assert.deepEqual(ids(list(rows,day,f).matches),ids(expected))
    assert.ok(expected.every(keyword(term)))
    assert.match(jobCards(data,expected.slice(0,1),f,day),new RegExp(name))
  }
})
