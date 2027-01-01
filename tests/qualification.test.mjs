import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSample,months,analysis} from '../public/model.js'
import {attributes,credentials} from '../public/status-model.js'
import {joinEntry,entryBase,trackMatch} from '../public/entry-model.js'
import {forTrack} from '../public/insights-model.js'
import {frequency,validIds,credentialFacts,pathAnalysis,pathEmployers,matchesPath,practice} from '../public/qualification-model.js'

const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const load=(f,m=months[0])=>analysis(data,f,m).rows.map(j=>joinEntry(attributes(data,j)))
const local=load({city:'23211'})
const mid={track:'mid',mode:'role'},grad={track:'grad',mode:'role'}
test('豊田市の未経験可の求人から必須・歓迎と追加要件を別に計上',()=>{
  const list=forTrack(local,mid)
  const fe=frequency(list).find(c=>c.id==='fe')
  assert.deepEqual([fe.required,fe.preferred,fe.total],[13,21,34])
  for(const [q,ids,n,g,f] of [[mid,['fe'],18,16,9],[mid,['car'],20,13,11],[mid,['fe','car'],37,14,13],[grad,['fe','car'],14,6,8],[mid,[],30,0,15],[grad,[],14,0,7],[mid,['ccna'],0,0,0]]){
    const {clear,gap}=pathAnalysis(forTrack(local,q),ids)
    assert.deepEqual([clear.length,gap.length,pathEmployers(clear).length],[n,g,f])
    assert.equal(new Set([...clear,...gap].map(j=>j.id)).size,n+g)
  }
})
test('必須はすべて所持、歓迎は任意。知らないIDや重複は除外する',()=>{
  const j={must:['car','fe'],nice:['test','lin']}
  assert.deepEqual(validIds(['car','test','car','__proto__','toString','foo']),['car','test'])
  assert.deepEqual(credentialFacts(j,['car','test']),{required:['car'],preferred:['test'],missing:['fe']})
  assert.ok(matchesPath(j,{ids:['car','fe'],bucket:'clear'}))
  assert.ok(matchesPath(j,{ids:['test'],bucket:'gap'}))
  assert.ok(!matchesPath(j,{ids:['car'],bucket:'clear'}))
  assert.ok(!matchesPath(j,{ids:['py'],bucket:'gap'}))
  assert.ok(!matchesPath(j,{ids:[],bucket:'clear'}))
  assert.ok(matchesPath({must:[],nice:['fe']},{ids:[],bucket:'clear'}))
  assert.equal(frequency([{must:['fe'],nice:['fe']}]).find(c=>c.id==='fe').total,1)
  assert.ok(credentials.every(c=>practice[c.id]))
})
test('職種・業界・研修・日勤・資格を引き継いだ明細は企業の件数と一致し、表示例がその求人内に存在',()=>{
  for(const f of [{city:'23211'},{pref:'23',role:'インフラ'},{city:'23211',company:'C007'}]) {
    const all=load(f)
    for(const q of [mid,grad,{...mid,mode:'both',sector:'自動車・部品'}]){
      for(const ids of [[],['db'],['car','fe'],['test','lin','ccna']]){
        const active=forTrack(all,q).filter(j=>j.shift==='日勤'&&j.training!=='未確認')
        for(const [bucket,jobs] of Object.entries(pathAnalysis(active,ids))){
          const path={ids,bucket}
          const result=entryBase(all,{...q,daytime:true,training:true,path}).filter(j=>trackMatch(j,q.track,q.mode))
          assert.deepEqual(jobs.map(j=>j.id),result.map(j=>j.id))
          const firms=pathEmployers(jobs)
          assert.equal(firms.reduce((s,c)=>s+c.count,0),jobs.length)
          for(const row of firms){
            const detail=result.filter(j=>j.company===row.company)
            assert.equal(row.count,detail.length)
            assert.ok(detail.includes(row.example))
          }
        }
      }
    }
  }
})
test('全期間の分類を月ごとに検算し、資格がない求人は資格一致としない',()=>{
  for(const month of months){
    const jobs=forTrack(load({city:'23211'},month),mid)
    for (const c of frequency(jobs)) {
      const {clear,gap}=pathAnalysis(jobs,[c.id])
      assert.equal(clear.length+gap.length,c.total)
      assert.ok(clear.every(j=>j.must.every(id=>id===c.id)))
      assert.ok(gap.every(j=>j.must.some(id=>id!==c.id)))
    }
  }
  assert.deepEqual(pathAnalysis([{must:[],nice:[]}],['fe']),{clear:[],gap:[]})
})
