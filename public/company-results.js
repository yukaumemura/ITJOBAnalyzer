import {group} from './model.js'
import {corp} from './firm-model.js'
import {englishIndex} from './company-index.js'

// Build a fresh index from the page's other filters. Do not write private
// profiles or names entered in the search field to the global sample catalog.
export function companyRows(data,posts,enrich,directory=data.companyDirectory){
 const groups=group(posts,'company')
 const catalog={...data,companyDirectory:directory}
 const rows=data.companies.map(j=>{
   const x=corp(catalog,j.id),a=groups.get(j.id)||[]
   const sites=[...new Set(a.map(r=>r.site||enrich(r).site))]
   const profile=directory?.linked.get(j.id)
   return {id:j.id,text:j.name,hint:[j.id,x.group,x.sector,x.listed?x.ticker:''].filter(Boolean).join(' ・ '),
    aliases:[x.english,x.former,x.number,...sites].join(' '),sites,amount:a.length,english:englishIndex(x.k),
    type:profile?.type,reading:profile?.reading,markets:x.markets}
 })
 for(const profile of directory?.separate||[]){
   rows.push({id:'profile-'+profile.type,text:profile.name,type:profile.type,reading:profile.reading,
    hint:'登録企業・サンプル求人なし',privateOnly:true,markets:profile.markets,amount:0})
 }
 return rows
}
