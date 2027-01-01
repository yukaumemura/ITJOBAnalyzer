import {byId,mix} from './sample-seed.js'

// Every sample project distributes 1,000 tenths of a percent across the same eight phases.
export const phases=['要件定義','基本設計','詳細設計','実装・構築','単体テスト','結合・総合テスト','リリース','運用・保守']
const profiles={
  'バックエンド':[9,13,14,28,10,12,4,10],
  'フロントエンド':[8,12,10,36,11,11,4,8],
  'インフラ':[8,11,7,20,5,10,6,33],
  'データ・AI':[15,11,10,32,9,13,3,7],
  '組み込み':[6,11,15,23,14,22,3,6],
  'モバイル':[9,11,10,29,12,15,5,9],
  '社内SE':[15,10,6,12,4,9,6,38],
  'QA・テスト':[6,5,8,6,20,43,4,8],
}

// The largest-remainder method makes both the legend and the chart sum to exactly 100.0%.
function apportion(weights){
  const sum=weights.reduce((n,x)=>n+x,0)
  if(!sum)return []
  const units=weights.map(x=>Math.floor(x*1000/sum))
  const remaining=1000-units.reduce((n,x)=>n+x,0)
  weights.map((x,i)=>({i,rest:x*1000%sum})).sort((a,b)=>b.rest-a.rest||a.i-b.i)
    .slice(0,remaining).forEach(({i})=>units[i]++)
  return units
}

export function projectPhases(job){
  const profile=profiles[job.role]
  if(!profile)return []
  const seed=byId(job)*103
  const focus=mix(seed)%profile.length
  const weights=profile.map((base,i)=>base*(58+mix(seed+i+1)%85)*(focus===i?2:1))
  return apportion(weights)
}

export function companyPhases(jobs){
  const total=phases.map(()=>0)
  for(const j of jobs)projectPhases(j).forEach((value,i)=>total[i]+=value)
  return apportion(total)
}
export const phaseText=units=>(units/10).toFixed(1)+'%'
