import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSample,analysis} from '../public/model.js'
import {cohorts,cohortValues,ageReport,ageCSV} from '../public/entry-age-model.js'
import {ages,createOutcomes,selectCounts,genders,steps} from '../public/insights-model.js'
import {ageState,mountAgeChart} from '../public/entry-age-chart.js'
import {createPathModel,initial} from '../public/entry-paths-model.js'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const evidence=createOutcomes(data)
const filters={city:'23211',pref:'23'}
const histories=(month,f,extra)=>['grad','mid'].map(track=>evidence.query(month,f,{track,mode:'role',extra}))
const rounds=histories('2026-11',filters)
const report=ageReport(...rounds)
test('新卒は募集区分で全年代、中途20代は20〜24と25〜29の合計。10代、50歳以上、未回答は除外',()=>{
 const width=genders.length*steps.length
 const grad=new Uint32Array(ages.length*width),mid=grad.slice()
 for(let i=0;i<ages.length;i++){
  grad[i*width]=1
  mid[i*width]=2**i
 }
 const result=cohortValues(grad,mid)
 assert.deepEqual(result.map(row=>row[0]),[7,6,8,16])
 assert.deepEqual(report.values[0].slice(0,4),selectCounts(rounds[0].total))
 assert.deepEqual(report.values.map(row=>row.slice(0,4)),[[2132,674,196,103],[2274,722,186,110],[1501,485,146,79],[948,308,66,33]])
})
test('集計期間と各区分の年計・月次合計が一致し、応募30件未満では割合を表示しない',()=>{
 assert.equal(report.start,'2025-11-01')
 assert.equal(report.stop,'2026-10-31')
 assert.equal(report.months.length,12)
 for(const r of [report,ageReport(...histories('2026-10',{...filters,company:'C007'}))]){
  for(const [i,row] of r.values.entries())for(let k=0;k<4;k++)
   assert.equal(row[k],r.months.reduce((sum,m)=>sum+m.values[i][k],0))
  for(const m of [r,...r.months])for(const row of m.values)
   assert.equal(row[4],row[0]>=30?100*row[3]/row[0]:null)
 }
})
test('月末の求人は募集区分の片方だけを選んだ後も両方を含め、雇用形態などは終了分にも反映',()=>{
 const model=createPathModel(data),rows=analysis(data,filters,'2026-11').rows
 const d={...initial,track:'grad',contract:'派遣社員'}
 assert.equal(model.matching(rows,d,'ages').length,27)
 const a=ageReport(...histories('2026-11',filters,j=>model.acceptRound(j,d)))
 assert.ok(a.values.every((v,i)=>v[0]>0&&v[0]<report.values[i][0]))
 assert.equal(model.matching(rows,d,'work').length,model.calculate(rows,d).work.length)
})
test('4系列の色・記号、表示対象の切り替え、月別CSVと空データ',()=>{
 const state=ageState()
 const node={querySelector:()=>null}
 assert.equal(new Set(cohorts.map(g=>g.color)).size,4)
 assert.equal(new Set(cohorts.map(g=>g.symbol)).size,4)
 mountAgeChart(node,report,state)
 for(const g of cohorts)assert.ok(node.innerHTML.includes(g.name)&&node.innerHTML.includes(g.color))
 const click=ec=>node.onclick({target:{closest:()=>({dataset:{ec}})}})
 click('group-0');click('metric-4')
 assert.ok(!node.innerHTML.includes('stroke="'+cohorts[0].color+'"'))
 assert.ok(node.innerHTML.includes('入社割合の月別推移'))
 const csv=ageCSV(report,'豊田市',state.visible)
 assert.equal(csv.length,1+13*3)
 assert.ok(!csv.some(row=>row[2]==='新卒'))
 click('all')
 assert.equal(ageCSV(report,'豊田市',state.visible).length,53)
 mountAgeChart(node,ageReport(...histories('2026-11',filters,()=>false)),state)
 assert.match(node.innerHTML,/選考記録がありません/)
 assert.ok(!/NaN|Infinity/.test(node.innerHTML))
})
