import {dateAt} from './model.js'
import {ages,selectCounts,incidence,steps} from './insights-model.js'

export const cohorts=[
  {name:'新卒',color:'#245ecc',symbol:'●'},
  {name:'中途20代',color:'#008375',symbol:'◆',bands:['20〜24歳','25〜29歳']},
  {name:'中途30代',color:'#c65b08',symbol:'■',bands:['30代']},
  {name:'中途40代',color:'#7643bb',symbol:'▲',bands:['40代']}
]
export const measures=[...steps,'入社割合']
export const units=['件','件','件','人','%']

// Graduate is a recruiting track, not an age proxy. Rates use application
// volume within this exact cohort and period. Do not average monthly rates.
export function cohortValues(graduates,midCareer){
  return cohorts.map(({bands})=>{
    const counts=bands?bands.reduce((sum,band)=>{
      const i=ages.indexOf(band)
      if(i<0)throw new Error('未定義の年代区分')
      const counts=selectCounts(midCareer,i)
      return sum.map((v,k)=>v+counts[k])
    },[0,0,0,0]):selectCounts(graduates)
    return [...counts,incidence(counts)]
  })
}
export function ageReport(grad,mid){
  if(grad.start!==mid.start||grad.stop!==mid.stop)throw new Error('集計期間が一致しません')
  const months=[...grad.byMonth].map(([month,cells])=>({
    month,values:cohortValues(cells,mid.byMonth.get(month))
  }))
  return {start:dateAt(grad.start),stop:dateAt(grad.stop),
    values:cohortValues(grad.total,mid.total),months}
}
export function ageCSV(report,location,visible){
  const rows=[['勤務地','集計期間','区分',...measures.map((label,i)=>label+'（'+units[i]+'）'),'データ種別']]
  for(const {month,values} of [{month:report.start+'〜'+report.stop,values:report.values},...report.months]){
    values.forEach((row,index)=>{
      if(visible[index])rows.push([location,month,cohorts[index].name,...row.slice(0,4),
        row[4]==null?'—':row[4].toFixed(1),'架空の選考実績'])
    })
  }
  return rows
}
