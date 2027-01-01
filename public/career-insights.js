import {compareCareers} from './career-matching.js'

const html=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const number=n=>n.toLocaleString('ja-JP')
const metric=(value,caption)=>`<span><b>${number(value)}</b> ${caption}</span>`
const chips=names=>names.map(name=>`<span class="ca-chip">${html(name)}</span>`).join('')
function distribution(ranks,total,team){
 const line=({name,category,people,jobs},index)=>`<li>
   <div><span class="ca-index">${index+1}</span><strong>${html(name)}</strong><small>${html(category)}${team?' · '+number(people)+'人':''}</small></div>
   <span class="ca-track" aria-hidden="true"><i style="width:${total?100*jobs/total:0}%"></i></span>
   <b>${number(jobs)}件</b></li>`
 const rest=ranks.length-5
 return `<ol class="ca-ranks">${ranks.slice(0,5).map(line).join('')}</ol>`+
   (rest>0?`<details><summary>残り${number(rest)}件のスキルを表示</summary><ol class="ca-ranks" start="6">${ranks.slice(5).map((s,i)=>line(s,i+5)).join('')}</ol></details>`:'')
}
function jobList(top){
 if(!top.length)return '<p>一致する求人はありません。現在の対象求人に記載のあるスキルだけを照合しています。</p>'
 return `<ol class="ca-jobs">${top.map(({job,title,names})=>`<li>
 <div><strong>${job?`<button type="button" data-act="job" data-id="${html(job.id)}">${html(job.title)}</button>`:html(title)}</strong>
 <b>${names.length}件一致</b></div>
 ${job?`<p>${html(job.companyName)}　${html(job.location)}　${html(job.id)}</p>`:''}
 ${chips(names)}</li>`).join('')}</ol>`
}
export function careerPanel(profile,report,{mode='area',context='',cases}={}){
 const portal=['self','recommend'].includes(mode),team=profile.scope!=='本人'
 const heading={area:'このエリアの求人と職歴スキル',company:'対象企業の求人と職歴スキル',ranking:'職歴スキル別 求人数ランキング',self:'自社ステータス',recommend:'レコメンド'}[mode]
 const title=`<h2>${heading}</h2>`
 if(!profile.skills.length)return portal?`<section class="ca-panel">${title}<p>${team?'自社の所属社員が「開発・運用環境」に登録したマスタのスキルがここに表示されます。':'「学歴・職務経歴」の「開発・運用環境」にスキルを反映し、変更を保存すると照合結果が表示されます。'}</p></section>`:''
 const {total,matched,ranks,top}=report
 const summary=`<div class="ca-metrics">${team?metric(profile.registered,'人 / '+profile.people+'人が登録'):''}${metric(ranks.length,'スキル')}${metric(matched,'件 / '+number(total)+'件の求人に一致')}</div>`
 const method=`<p>${html(profile.scope)}の保存済み職歴　·　${html(context)}<br>同じスキルは1人につき1回、求人は1つ以上のスキルが一致すると1件に数えます。${team?'自社集計はマスタ項目のみです。':''}</p>`
 const rank=`<h3>スキル別の一致求人数</h3>${distribution(ranks,total,team)}`
 const suggestions=`<h3>一致スキルの多い求人${top.length?'　上位'+top.length+'件':''}</h3>${jobList(top)}`
 const local=cases?.total?`<h3>${team?'担当範囲の案件':'配属・案内された案件'}　${cases.matched} / ${cases.total}件一致</h3>${cases.matched?jobList(cases.top):'<p>現在、一致する案件はありません。</p>'}`:''
 if(portal)return `<section class="ca-panel">${title}${summary}${method}${mode==='recommend'?suggestions+local:rank+local}</section>`
 return `<details class="ca-panel ca-market"${mode==='ranking'?' open':''}><summary><span>${heading}</span>${summary}</summary>${method}${rank}${suggestions}</details>`
}

// Keep the original aggregate and its denominators intact. Restrict to the
// actual cohort already selected by the page, including company and month.
export function marketReport(profile,rows,labelsFor,display,limit=10){
 const report=compareCareers(profile,rows,j=>Object.values(labelsFor(j)).flat(),limit)
 report.top=report.top.map(({job,names})=>({names,job:{id:job.id,title:job.title,...display(job)}}))
 return report
}
