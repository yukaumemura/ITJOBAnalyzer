// Public My Page types and the internal workspaces they own.
// Internal desk identifiers remain stable for existing records and deep links.
export const memberGroups=[
  {id:'engineer',name:'エンジニア',icon:'code-xml',types:[
    {id:'freelance',name:'フリーランス'},
    {id:'engineer',name:'派遣元所属社員'}
  ]},
  {id:'company',name:'企業',icon:'building-2',types:[
    {id:'provider',name:'派遣元'},
    {id:'client',name:'派遣先'}
  ]}
]
export const providerRoles=[
  {id:'sales',name:'営業',department:'派遣元営業'},
  {id:'hr',name:'人事',department:'派遣元・人事'},
  {id:'boss',name:'責任者',department:'派遣元責任者'}
]
export const providerDesks=['sales','agency','hr','boss']
export const typesFor=kind=>memberGroups.find(group=>group.id===kind)?.types||[]
export const typeForDesk=desk=>providerDesks.includes(desk)?'provider':desk
export const typeName=desk=>memberGroups.flatMap(g=>g.types).find(v=>v.id===typeForDesk(desk))?.name||''
export const groupForDesk=desk=>memberGroups.find(g=>g.types.some(v=>v.id===typeForDesk(desk)))
export const departmentName=value=>providerRoles.find(x=>x.department===value)?.name||value
export function profileDesk(kind,profile){
  if(kind==='engineer')return profile?.pageType==='freelance'?'freelance':'engineer'
  const dep=profile?.department
  if(dep?.startsWith('派遣先'))return 'client'
  if(dep==='人事・採用')return 'hr'
  if(dep==='派遣元・営業管理')return 'agency'
  return providerRoles.find(x=>x.department===dep)?.id||'sales'
}
export const homeFor=account=>profileDesk(account?.active,account?.profiles?.[account?.active])
