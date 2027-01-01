export const jobPages={
  jobNew:'求人新規',
  jobOps:'求人操作',
  jobHistory:'求人発行履歴'
}
// Preserve old bookmarks without duplicating destinations in the menu.
export const jobRoute=key=>key==='jobEdit'||key==='jobStop'?'jobOps':key
export const boardPages=['publish','agencyInbox',...Object.keys(jobPages)]
export const urgency=['募集なし','将来の増員予定','通常募集','優先募集','緊急募集','超特大緊急募集']
export const routes=[['dispatch','派遣エンジニア'],['free','フリーランス']]
export const activeAlert=(p,today)=>p.status==='発行中'&&p.terms?.end>=today&&p.alert?.until>=today?p.alert:null
export const priority=a=>a?Math.max(a.dispatch.level,a.free.level):0
export const brief=a=>routes.map(([id,name])=>{
  const {count,level}=a[id]
  return name+' '+(count?count+'人・Lv.'+level+' '+urgency[level]:'募集なし')
}).join(' ／ ')
export const orderedAlerts=(a,b)=>priority(b.alert)-priority(a.alert)||(a.alert?.until||'').localeCompare(b.alert?.until||'')||b.updated.localeCompare(a.updated)
