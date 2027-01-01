import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSample,analysis,months,dateAt,endOf} from '../public/model.js'
import {joinEntry,entryBase,trackMatch,trackLabel,summarizeEntry} from '../public/entry-model.js'
import {attributes} from '../public/status-model.js'
import {comparisons,incidence,selectCounts,distribution,createOutcomes,currentStats,summarizeOpen,forTrack} from '../public/insights-model.js'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const evidence=createOutcomes(data)
const f={city:'23211'},m=months[0]
const rows=(f,m)=>analysis(data,f,m).rows.map(j=>joinEntry(attributes(data,j)))
const local=rows(f,m),mid={track:'mid',mode:'role'},grad={track:'grad',mode:'role'}
test('豊田市の新卒・中途と募集人数、企業から求人一覧に移ると各件数が一致',()=>{
  for(const [q,total,seats] of [[mid,77,142],[grad,33,58],[{...mid,mode:'both'},46,null]]){
    const filtered=forTrack(local,q),stats=currentStats(filtered)
    assert.equal(stats.jobs,total)
    if(seats)assert.equal(stats.seats,seats)
    assert.equal(new Set(filtered.map(j=>j.id)).size,total)
    for(const co of summarizeOpen(filtered,'company')){
      const result=entryBase(local.filter(j=>j.company===co.id),q).filter(j=>trackMatch(j,q.track,q.mode))
      assert.equal(result.length,co.jobs)
      assert.equal(co.seats,result.reduce((a,b)=>a+b.seats,0))
    }
    assert.equal(summarizeEntry(local,q.mode,'company',q.track).reduce((s,x)=>s+x.matched,0),total)
  }
  assert.ok(forTrack(local,grad).every(j=>j.industryRule==='open'&&j.minYears===0&&trackLabel(j).includes('新卒')))
})
test('過去12か月の閉じた選考と現在の掲載を分離、応募・面接・内定・入社の順と集計軸の整合',()=>{
 for(const month of months)for(const q of [mid,grad,{...mid,mode:'both'}]){
  const x=evidence.query(month,f,q),totals=selectCounts(x.total)
  assert.equal(x.start,endOf(month,-13)+1)
  assert.equal(x.stop,endOf(month,-1))
  assert.ok(x.rounds>0)
  for(const [i,v] of totals.entries()){
    if(i>0)assert.ok(totals[i-1]>=v)
    assert.equal(v,[...x.byCompany.values()].reduce((n,c)=>n+selectCounts(c)[i],0))
  }
  for(const k of ['age','sex']){
    const {base,list}=distribution(x.total,k,3,0)
    assert.ok(list.every(z=>z.counts.every((n,i)=>!i||z.counts[i-1]>=n)))
    base.forEach((v,i)=>assert.equal(list.reduce((n,z)=>n+z.counts[i],0),v))
    for(const key of ['applyShare','joinShare'])assert.ok(list.every(x=>x[key]==null)||Math.abs(list.reduce((n,z)=>n+z[key],0)-100)<0.00001)
    assert.deepEqual(list[k==='age'?3:0].counts,selectCounts(x.total,3,0))
  }
 }
})
test('応募30件未満で割合を出さず、0件を未確認のまま扱う。属性は求人件数・順序に影響しない',()=>{
 const x=evidence.query(m,f,mid)
 assert.equal(dateAt(x.start),'2025-11-01')
 assert.equal(dateAt(x.stop),'2026-10-31')
 const firms=summarizeOpen(forTrack(local,mid),'company')
 const project=(age,sex)=>comparisons(firms,x,age,sex).map(c=>[c.id,c.jobs,c.trained,c.median])
 assert.deepEqual(project(-1,-1),project(3,0))
 assert.equal(incidence([0,0,0,0]),null)
 assert.equal(incidence([29,3,1,1]),null)
 assert.equal(incidence([30,3,3,3]),10)
 assert.equal(incidence([30,3,0,0]),0)
 assert.equal(currentStats([]).median,null)
 assert.equal(currentStats([{salary:380,seats:1,must:[]},{salary:650,seats:3,must:[]}]).median,515)
})
test('企業・勤務地・職種・業界・技術で絞り込んだ現在と過去の集計が再現可能',()=>{
 const filters={...f,pref:'23',company:'C007',role:'組み込み',skill:'cplusplus'}
 const a=evidence.query(m,filters,mid)
 assert.ok(a.rounds>0)
 assert.deepEqual([...a.byCompany.keys()],['C007'])
 assert.deepEqual(a.total,evidence.query(m,filters,{...mid,sector:'自動車・部品'}).total)
 assert.equal(evidence.query(m,filters,{...mid,sector:'金融・保険'}).rounds,0)
 assert.equal(forTrack(rows(filters,m),{...mid,sector:'金融・保険'}).length,0)
 assert.deepEqual(createOutcomes(data).query(m,filters,mid).total,a.total)
})

test('業界別の応募から入社までの合計が全体と一致し、業界ごとに絞った求人と選考記録も整合する',()=>{
  for(const q of [mid,grad]){
    const history=evidence.query(m,f,q),open=forTrack(local,q)
    const industries=summarizeOpen(open,'industry')
    for(const [age,sex] of [[-1,-1],[3,0]]){
      const all=selectCounts(history.total,age,sex)
      const sectors=[...history.bySector.values()].map(c=>selectCounts(c,age,sex))
      all.forEach((v,i)=>assert.equal(v,sectors.reduce((sum,c)=>sum+c[i],0)))
      for(const r of comparisons(industries,history,age,sex,true)){
        const group={...q,sector:r.id}
        const jobs=forTrack(local,group)
        assert.equal(r.jobs,jobs.length)
        assert.equal(r.employers,new Set(jobs.map(j=>j.company)).size)
        assert.deepEqual(r.counts,selectCounts(evidence.query(m,f,group).total,age,sex))
      }
    }
  }
})
test('掲載日数は終了日の前日まで。選考記録がない区分の構成比を0と誤表示しない',()=>{
  const row=data.postings.find(j=>j.city===f.city&&trackMatch(joinEntry(attributes(data,j)),'mid','role'))
  const until=endOf(m,-1)
  const single=days=>createOutcomes({...data,postings:[{...row,from:until-days,until}]})
    .query(m,{...f,age:'60日以上'},mid)
  assert.equal(single(59).rounds,0)
  assert.equal(single(60).rounds,1)
  assert.ok(distribution(single(59).total,'age',-1,-1).list.every(x=>x.joinShare===null&&x.applyShare===null))
})
