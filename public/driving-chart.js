import {safe as h} from './locations.js'
import {dateLabel} from './calendar-model.js'
import {norm} from './work-model.js'

const groups=[['valid','有効な免許を登録','#087d77'],['unknown','有効期限が未確認','#c98419'],['expired','期限切れのみ','#bc5058'],['missing','免許の登録なし','#c6d3da']]
const types=[['car','自動車'],['motorcycle','自動二輪'],['moped','原付'],['other','特殊・その他']]
const percent=(n,total)=>Math.round(n*1000/total)/10
export function drivingChart(stats){
 if(!stats)return ''
 const {counts,types:values,company,today,total}=stats
 const title='自社社員の運転免許所持割合'
 const header=`<header><h2>${title}</h2><small>${h(company||'自社（派遣元）')}　${dateLabel(today)} 現在</small></header>`
 if(!total)return `<section class="ds-chart">${header}<p>集計対象の社員がいません。</p></section>`
 let offset=0
 const circles=groups.map(([key,,color])=>{
   const size=100*counts[key]/total,start=offset
   offset+=size
   return size?`<circle cx="60" cy="60" r="50" pathLength="100" stroke="${color}" stroke-dasharray="${size} ${100-size}" stroke-dashoffset="-${start}"/>`:''
 }).join('')
 const legend=groups.map(([key,text,color])=>`<li><i style="background:${color}"></i>${text}<b>${counts[key]} 名</b><span>${percent(counts[key],total)}%</span></li>`).join('')
 const bars=types.map(([key,text])=>`<li>${text}<div><i style="width:${percent(values[key],total)}%"></i></div><b>${values[key]} 名</b><span>${percent(values[key],total)}%</span></li>`).join('')
 return `<section class="ds-chart" aria-label="${title}">${header}
   <div class="ds-body">
    <div class="ds-main"><div class="ds-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke-width="14">${circles}</svg>
      <div><strong>${percent(counts.valid,total)}%</strong><small>${counts.valid} / ${total} 名</small></div>
    </div><ul class="ds-legend">${legend}</ul></div>
    <div><h3>有効な免許の種類別割合</h3><ul class="ds-bars">${bars}</ul></div>
   </div>
   <p>自社に在籍するエンジニアと営業 ${total} 名が対象です。複数の免許を持つ人は全体で1名、種類別では各種類に1名ずつ数えます。未登録者の所持状況は不明です。</p>
 </section>`
}
export function firmDrivingChart(stats,company){
 if(!stats||company&&(!stats.company||norm(stats.company)!==norm(company.name)))return ''
 return drivingChart(stats)
}
