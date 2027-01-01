import {panel,foot,no,n,h,pc} from './viz-core.js'
import {categories,labelsFor} from './skill-catalog.js'
import {monthName} from './model.js'
import {icon as I} from './icons.js'

const topics=['総合','育休の取りやすさ','職場復帰の支援','時短・柔軟な勤務','子の看護等休暇']
// Fictional monthly survey cohorts. Each workplace is included once, even with multiple postings.
export function survey(rows,month){
  const sites=new Set(rows.map(j=>[j.company,j.city,j.siteId].join('/')))
  const answers=topics.map(label=>({label,votes:Array(5).fill(0)}))
  let total=0
  for(const site of sites){
    let seed=1
    for(const c of site+'@'+month)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const size=12+Math.floor(29*rnd()),base=0.4+0.46*rnd()
    total+=size
    const rates=topics.map((_,i)=>Math.max(.16,Math.min(.96,base+(i?0.4*rnd()-.2:0))))
    for(let i=0;i<size;i++)answers.forEach(({votes},k)=>{
      const r=rnd()
      const score=r<rates[k]?(rnd()<.38?5:4):rnd()<.62?3:rnd()<.7?2:1
      votes[score-1]++
    })
  }
  return {sites:sites.size,total,answers:answers.map(({label,votes})=>({
    label,votes,good:votes[3]+votes[4],mean:total?votes.reduce((sum,v,i)=>sum+v*(i+1),0)/total:null
  }))}
}
const bar=(value,total)=>`<div class="ins-meter" aria-hidden="true"><i style="width:${100*value/total}%"></i></div>`
// The overall rating is its own survey question, not an average of the other axes.
export const careAxes=[
  ['総合評価',180,17],['育休取得',322,110],['復職支援',248,256],
  ['柔軟勤務',112,256],['看護休暇',38,110]
]
export function carePoint(i,fraction){
  const t=i*2*Math.PI/careAxes.length, radius=105*fraction
  return [(180+radius*Math.sin(t)).toFixed(2),(150-radius*Math.cos(t)).toFixed(2)]
}
function careRadar(answers,total){
  const point=carePoint
  const points=answers.map((item,i)=>point(i,item.good/total))
  const scale=[.25,.5,.75,1]
  const desc=answers.map(a=>a.label+' '+pc(a.good,total)+'（'+n(a.good)+'人）')
  return `<figure class="care-figure">
    <svg class="care-radar" viewBox="0 0 360 284" role="img" aria-label="育児支援満足度のレーダーチャート。${desc.join('、')}">
      <title>育児支援満足度 · 外側ほど満足度が高くなります</title>
      <g aria-hidden="true" stroke-linejoin="round">
        ${scale.map(k=>`<polygon class="care-ring" points="${answers.map((_,i)=>point(i,k)).join(' ')}" stroke="${k===1?'#9cb6d9':'#ccdbee'}" fill="none"/>`).join('')}
        ${answers.map((_,i)=>`<path d="M180,150 L${point(i,1)}" stroke="#ccdaef"/>`).join('')}
        <polygon class="care-shape" points="${points.join(' ')}" fill="#377dfa" fill-opacity=".2" stroke="#2464dc" stroke-width="2.8"/>
        <g text-anchor="end" class="care-scale">${scale.map(k=>`<text x="171" y="${154-105*k}">${k*100}</text>`).join('')}</g>
        ${answers.map((a,i)=>{
          const [label,x,y]=careAxes[i], [cx,cy]=points[i]
          return `<g class="care-axis" text-anchor="middle">
            <title>${desc[i]} ／ 平均 ${a.mean.toFixed(2)}点</title>
            <circle cx="${cx}" cy="${cy}" r="4.6" stroke="white" stroke-width="1.8" fill="#1a5ada"/>
            <text x="${x}" y="${y}" class="care-label">${label}</text>
            <text x="${x}" y="${y+20}" class="care-percent">${pc(a.good,total)}</text>
          </g>`
        }).join('')}
      </g>
    </svg>
    <figcaption>中心は0%、外周は100%（1目盛り25ポイント）</figcaption>
  </figure>`
}

export function childcareCard(rows,month,place){
  const {sites,total,answers}=survey(rows,month), [all]=answers
  const tag='架空アンケート　'+monthName(month)+' · '+place
  if(!total)return panel(3,no('該当する拠点の回答はありません。'),tag)
  return panel(3,`<div class="care-survey">
    ${careRadar(answers,total)}
    <div class="care-stats">
      <div class="care-total">
        <span>総合満足度</span><span>${n(sites)}拠点 · 回答 ${n(total)}人</span>
        <strong>${pc(all.good,total)}</strong><span>平均 <b>${all.mean.toFixed(2)}</b> / 5点</span>
        <span>「満足」「やや満足」と回答した人　${n(all.good)}人</span>
      </div>
      <table class="care-table" aria-label="育児支援の制度別満足度">
        <thead><tr><th scope="col">№</th><th scope="col">指標</th><th scope="col">満足度</th><th scope="col">4・5点の人数</th></tr></thead>
        <tbody>${answers.map((a,i)=>`<tr><td>${i+1}</td><th scope="row" title="${a.label}">${careAxes[i][0]}</th><td>${pc(a.good,total)}</td><td>${n(a.good)}人</td></tr>`).join('')}</tbody>
      </table>
    </div>
  </div>
  <details class="care-detail"><summary>評価の内訳と集計方法</summary>
    <div class="care-counts">${['不満','やや不満','普通','やや満足','満足'].map((v,i)=>`<span>${i+1}点 ${v} <b>${n(all.votes[i])}人</b></span>`).join('')}</div>
    ${foot('内訳は総合評価の回答人数です。総合評価と4つの制度は別々の質問です。満足度は、各質問で4点または5点を選んだ人数を回答者数で割った割合です。検索条件に合う拠点の月別の回答例を使い、同じ拠点は1回だけ集計しています。')}</details>`,tag)
}
export function stackStats(rows){
  const groups=new Map(categories.map(([id,title])=>[id,{id,title,tools:new Map()}]))
  for(const row of rows){
    for(const [id,labels] of Object.entries(labelsFor(row))){
      const counts=groups.get(id)?.tools
      if(counts)for(const name of new Set(labels))counts.set(name,(counts.get(name)||0)+1)
    }
  }
  return [...groups.values()].map(g=>({...g,tools:[...g.tools].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ja'))})).filter(g=>g.tools.length)
}
export function stackCard(rows,company){
  const groups=stackStats(rows)
  const heading=`<div class="ins-head"><h2>${I('code-xml',20)}よく使われるITスキルと開発環境</h2><span>${h(company)}　求人 ${n(rows.length)}件</span></div>`
  return `<section class="card ins-card" id="tech-stack">${heading}
    <div class="ins-feature">${['language','framework','os','engine','ide','hosting'].map(id=>{
      const g=groups.find(v=>v.id===id)
      if(!g)return ''
      const [name,count]=g.tools[0]
      return `<div><span>${h(g.title)}</span><strong>${h(name)}</strong>${bar(count,rows.length)}<small>${n(count)}件　${pc(count,rows.length)}</small></div>`
    }).join('')}</div>
    <details class="ins-method"><summary>全ジャンルの内訳を見る（${groups.length}）</summary>
    <div class="ins-categories">${groups.map(g=>`<details><summary>${h(g.title)}<small>${g.tools.length}種類</small></summary>${g.tools.map(([name,count])=>`<div class="ins-tool"><span>${h(name)}</span>${bar(count,rows.length)}<b>${n(count)}件</b><small>${pc(count,rows.length)}</small></div>`).join('')}</details>`).join('')}</div></details>
    ${foot('各ジャンルで記載の多い技術を表示。割合は選択中の求人のうち、その技術を含む求人の割合です。複数の技術を含む場合があります。架空の求人に基づく集計です。')}</section>`
}
