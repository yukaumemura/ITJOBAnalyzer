import {fields as licenseFields} from './license-catalog.js'
import {levels,spokenRanks} from './spoken.js'
import {mountPhases} from './process.js'
import {phases,companyPhases,projectPhases} from './process-model.js'
import {sections} from './skill-catalog.js'
import {icon as I} from './icons.js'
import {fmt,pct} from './model.js'
import {safe as h} from './locations.js'
import {rank} from './status-model.js'
import {toolRanks,portfolio,projectRecord,period,labelsFor,categories} from './dashboard-model.js'

const title=(icon,label)=>`<h2>${I(icon,20)}${label}</h2>`
const blank=text=>`<p class="jtrend-none">${text}</p>`
const arrow=open=>I(open?'chevron-up':'chevron-down',16)
const more=open=>`<button type="button" class="textBtn jtrend-more" aria-expanded="${open}">${open?'上位3件に戻す':'すべて表示'}${arrow(open)}</button>`
const controls=(options,sort)=>Object.entries(options).map(([k,label])=>`<button type="button" data-order="${k}" aria-pressed="${k===sort}">${label}</button>`).join('')
const indicator=(n,color='')=>`<i style="width:${n}%" class="${color}"></i>`

function qualifications(node,rows){
  let order='total',expanded=false
  const groups=['資格','免許']
  let field=''
  const sets=groups.map(label=>rank(rows,label))
  const sorted=list=>list.filter(x=>(!field||field===x.field)&&x[order]>0).sort((a,b)=>b[order]-a[order]||b.must-a.must||b.total-a.total)
  function block(list,i){
    const ranked=sorted(list)
    const max=Math.max(1,...ranked.map(x=>x.total))
    return `<div class="jtrend-qual">
      <div class="jtrend-line jtrend-label"><strong>${groups[i]}</strong><span>合計</span><span><i class="jtrend-key"></i>必須</span><span><i class="jtrend-key nice"></i>歓迎</span></div>
      ${ranked.slice(0,expanded?undefined:3).map((x,n)=>`<div class="jtrend-line">
        <div><span class="jtrend-rank">${n+1}</span><b>${h(x.name)}</b></div><b>${fmt(x.total)}</b><span>${fmt(x.must)}</span><span>${fmt(x.nice)}</span>
        <span class="jtrend-bar" aria-hidden="true">${indicator(x.must/max*100)}${indicator(x.nice/max*100,'nice')}</span>
      </div>`).join('')||blank('該当する'+groups[i]+'はありません。')}
    </div>`
  }
  function draw(){
    const expandable=sets.some(list=>sorted(list).length>3)
    const group=licenseFields.find(g=>g.key===field)
    const single=group?.section==='免許・技能'?1:0
    node.innerHTML=`<div class="jtrend-hd">${title('badge-check','ライセンスランキング')}
      <div class="jtrend-switch" role="group" aria-label="ランキングの並び順">${controls({total:'合計順',must:'必須順',nice:'歓迎順'},order)}</div></div>
      <label class="lic-rank-filter">分野<select aria-label="ライセンスランキングの分野"><option value="">すべての分野</option>${licenseFields.map(g=>`<option value="${g.key}" ${g.key===field?'selected':''}>${h(g.title)}</option>`).join('')}</select></label>
      <p class="jtrend-note">条件に合う求人 ${fmt(rows.length)} 件のうち、各ライセンスを必須または歓迎とする求人数です。</p>
      <div class="${group?'lic-rank-one':'jtrend-pair'}">${group?block(sets[single],single):sets.map(block).join('')}</div>${expandable?more(expanded):''}`
  }
  node.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.dataset.order)order=button.dataset.order
    else expanded=!expanded
    draw()
    node.querySelector(button.dataset.order?'[aria-pressed=true]':'.jtrend-more')?.focus({preventScroll:true})
  }
  node.onchange=e=>{
    if(!e.target.closest('.lic-rank-filter'))return
    field=e.target.value
    expanded=false
    draw()
    node.querySelector('.lic-rank-filter select')?.focus({preventScroll:true})
  }
  draw()
  return table=>sets.forEach((list,i)=>sorted(list).forEach((x,n)=>{
    table.push([groups[i],n+1,x.name,x.total,'','',x.must,x.nice])
  }))
}
function languageRanking(node,rows){
  const all=spokenRanks(rows)
  let level='',expanded=false,ranked
  function draw(){
    ranked=all.map(x=>({name:x.name,count:level?x.levels[level]||0:x.count}))
      .filter(x=>x.count>0).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja'))
    node.innerHTML=`<div class="jtrend-hd">${title('globe','語学ランキング')}
      <select class="jtrend-select" aria-label="語学ランキングの使用レベル">
      <option value="">すべてのレベル</option>${Object.entries(levels).map(([id,name])=>`<option value="${id}" ${level===id?'selected':''}>${name}</option>`).join('')}</select></div>
      <p class="jtrend-note">業務で使う言語別の求人数と、検索結果 ${fmt(rows.length)} 件に占める割合です。複数言語を使う求人は各言語に1件ずつ数え、語学が未確認の求人は順位に含めません。</p>
      <div class="spoken-ranking">${ranked.slice(0,expanded?undefined:3).map(({name,count},i)=>`<div class="jtrend-tool">
        <span class="jtrend-rank">${i+1}</span><span>${name}</span><b>${fmt(count)}件</b><span>${pct(count/rows.length*100)}</span>
        <span class="jtrend-bar" aria-hidden="true">${indicator(count/rows.length*100)}</span></div>`).join('')||blank('該当する語学の記載はありません。')}</div>
      ${ranked.length>3?more(expanded):''}`
  }
  node.onchange=e=>{
    level=e.target.value
    expanded=false
    draw()
    node.querySelector('select').focus({preventScroll:true})
  }
  node.onclick=e=>{
    if(!e.target.closest('.jtrend-more'))return
    expanded=!expanded
    draw()
    node.querySelector('.jtrend-more').focus({preventScroll:true})
    if(!expanded)node.scrollIntoView({block:'start'})
  }
  draw()
  return table=>ranked.forEach((x,i)=>table.push([level?'語学（'+levels[level]+'）':'語学',i+1,x.name,x.count,(x.count/rows.length*100).toFixed(1)]))
}
function environment(node,rows){
  const ranks=toolRanks(rows)
  let expanded=false,section='',visible=ranks
  function block({icon,title,items}){
    return `<article class="jtrend-category"><h3>${I(icon,17)}${title}</h3>
      ${items.slice(0,expanded?undefined:3).map(({name,share,count,languages},index)=>`<div class="jtrend-tool">
        <span class="jtrend-rank">${index+1}</span><span>${h(name)}${languages.length?`<small>${h(languages.join(' / '))}</small>`:''}</span>
        <b>${fmt(count)}件</b><span>${pct(share)}</span>
        <span class="jtrend-bar" aria-hidden="true">${indicator(share)}</span>
      </div>`).join('')||blank('該当する記載はありません。')}</article>`
  }
  function draw(){
    const filter=sections.find(([label])=>label===section)
    visible=filter?ranks.filter(r=>filter[1].some(([key])=>key===r.key)):ranks
    node.innerHTML=`<div class="jtrend-hd">${title('layers','開発環境・ツールランキング')}
      <select class="jtrend-select" aria-label="開発環境・ツールの分類"><option value="">全ジャンル（${ranks.length}）</option>${sections.map(([label])=>`<option ${label===section?'selected':''}>${h(label)}</option>`).join('')}</select></div>
    <p class="jtrend-note">サンプルの求人で各項目を使う件数と、対象 ${fmt(rows.length)} 件に占める割合です。複数のツールを併用する求人を含みます。</p>
    ${rows.length?`<div class="jtrend-tools">${visible.map(block).join('')}</div>${visible.some(r=>r.items.length>3)?more(expanded):''}`:blank('条件に合う求人がありません。')}`
  }
  node.onchange=e=>{
    section=e.target.value
    expanded=false
    draw()
    node.querySelector('select').focus({preventScroll:true})
  }
  node.onclick=e=>{
    if(!e.target.closest('.jtrend-more'))return
    expanded=!expanded
    draw()
    node.querySelector('.jtrend-more').focus({preventScroll:true})
    if(!expanded)node.scrollIntoView({block:'start'})
  }
  draw()
  return table=>visible.forEach(({title,items})=>items.forEach((x,i)=>{
    table.push([title,i+1,x.name,x.count,x.share.toFixed(1)])
  }))
}
const outcomes=['該当なし','納期遅延','重大障害','納期遅延・重大障害']
const sample='<span class="jtrend-tag">架空のサンプル</span>'
const definition='開発炎上率は、記録のある月のうち、納期が14日以上遅れたか、重大障害が発生した月の割合です。両方が発生した月も1回と数えます。'
const chart=(p,dates)=>`<span class="jtrend-history">${p.months.map((m,i)=>{
  const label=h(dates[i]+'　'+(outcomes[m]||'記録なし'))
  return `<span class="jtrend-m${m}" role="img" title="${label}" aria-label="${label}">${m===null?'–':['','遅','障','両'][m]}</span>`
}).join('')}</span>`
export const hoursText=x=>x.hours==null?'記載なし':x.hours.toFixed(1)+'時間'
export const rateText=x=>x.observed?`${pct(x.rate)} <small>（${fmt(x.flagged)} / ${fmt(x.observed)}）</small>`:'記録なし'
const risk=x=>`<div class="jtrend-risk"><span class="jtrend-bar" aria-hidden="true">${indicator(x.rate||0,'flag')}</span><b>${pct(x.rate)}</b></div>`
const cols={count:'案件数が多い順',rate:'開発炎上率が高い順',hours:'残業時間が長い順',id:'案件ID順'}
const size=5
const orderBy=(a,b,key)=>key==='id'?a.id.localeCompare(b.id):
  (b[key]??-1)-(a[key]??-1)||b.observed-a.observed||a.id.localeCompare(b.id)
const menu=(keys,sort,label)=>`<select class="jtrend-select" aria-label="${label}の並び順">${keys.map(k=>`<option value="${k}" ${sort===k?'selected':''}>${cols[k]}</option>`).join('')}</select>`
const pagination=(n,page,unit)=>{
  const pages=Math.ceil(n/size)
  return `<div class="jtrend-paging"><span aria-live="polite">全 ${fmt(n)} ${unit}中　${fmt(1+page*size)}〜${fmt(Math.min(n,(page+1)*size))} ${unit}</span>
    ${pages>1?`<div><button data-step="-1" aria-label="${unit==='社'?'前の企業':'前の案件'}" ${page===0?'disabled':''}>${I('chevron-left',16)}</button>
      <input type="number" aria-label="${unit==='社'?'企業':'案件'}のページ番号" min="1" max="${pages}" value="${page+1}"> / ${fmt(pages)}
      <button data-step="1" aria-label="${unit==='社'?'次の企業':'次の案件'}" ${page===pages-1?'disabled':''}>${I('chevron-right',16)}</button></div>`:''}</div>`
}

export function mountWorkload(holder,data,rows,month,{modal,detail}){
  const analysis=portfolio(rows,month)
  const {dates,projects,firms,groups}=analysis
  const compare=mountPhases(holder.querySelector('#work-phases'),data,analysis,modal)
  const span=dates[0].replace('-','年')+'月〜'+dates.at(-1).replace('-','年')+'月'
  const company=id=>h(data.name('company',id))
  const firmsEl=holder.querySelector('#jtrend-firms'),projectsEl=holder.querySelector('#jtrend-projects')
  const row=(x,companyMode,position)=>{
    const label=companyMode?company(x.id):`<button type="button" data-detail="${x.id}" class="textBtn">${h(x.j.title)}</button><small>${x.id}　${company(x.company)}</small>`
    return `<tr><td>${position?`<span class="market-pos">${fmt(position)}</span>`:""}${label}</td>
      ${companyMode?`<td>${fmt(x.count)} 件</td>`:''}
      <td><b>${hoursText(x)}</b>${companyMode?`<small>記載 ${fmt(x.known)} 件</small>`:''}</td>
      ${companyMode?'':`<td>${chart(x,dates)}</td>`}
      <td>${fmt(x.flagged)} / ${fmt(x.observed)}</td><td>${risk(x)}</td>
      <td><button type="button" class="textBtn" data-process="${x.id}" aria-label="${companyMode?company(x.id):h(x.j.title)+' '+x.id}の工程比率">工程比率</button>
      ${companyMode&&firms.length>1?`<button type="button" class="textBtn" data-firm="${x.id}" aria-label="${company(x.id)}の案件を見る">案件を見る</button>`:''}</td></tr>`
  }
  let selected=''
  function panel(node,isFirm){
    let order=isFirm?'hours':'rate',page=0,items=[]
    function sort(){
      const list=isFirm?firms:selected?groups.get(selected):projects
      items=[...list].sort((a,b)=>orderBy(a,b,order))
      page=0
      draw()
    }
    function draw(){
      const fields=isFirm?['企業名','案件数','月平均残業','炎上月 / 記録月','開発炎上率','内訳']:['案件名・企業名','月間残業','直近6か月','炎上月 / 記録月','開発炎上率','内訳']
      const label=isFirm?'企業別の残業時間・開発炎上率':'案件別の残業時間・開発炎上率'
      node.innerHTML=`<div class="jtrend-hd">${title(isFirm?'building-2':'clipboard-list',label)}${menu(isFirm?['hours','rate','count']:['rate','hours','id'],order,isFirm?'企業':'案件')}</div>
        ${isFirm?`<p class="jtrend-note">月平均残業は、残業時間の記載がある求人だけで計算した月間の目安です。企業の開発炎上率は、全案件の炎上月数を記録月数の合計で割って算出します。</p>`:
        `<div class="jtrend-hd"><div class="jtrend-legend">${span}（左から古い順）<span><i class="jtrend-m0"></i>該当なし</span><span><i class="jtrend-m1">遅</i>納期遅延</span><span><i class="jtrend-m2">障</i>重大障害</span><span><i class="jtrend-m3">両</i>両方</span><span><i class="jtrend-mnull">–</i>記録なし</span></div></div>`}
        ${!isFirm&&selected?`<div class="jtrend-scope">${company(selected)}<button type="button" class="textBtn" data-firm="">すべての企業に戻す${I('x',16)}</button></div>`:''}
        ${items.length?`<div class="jtrend-scroll"><table aria-label="${label}"><thead><tr>${fields.map(n=>`<th>${n}</th>`).join('')}</tr></thead>
        <tbody>${items.slice(page*size,(page+1)*size).map((x,i)=>row(x,isFirm,order==='id'||x[order]==null?null:page*size+i+1)).join('')}</tbody></table></div>
        ${pagination(items.length,page,isFirm?'社':'件')}`:blank('対象となる案件がありません。')}`
    }
    function jump(target){
      page=Math.max(0,Math.min(Math.ceil(items.length/size)-1,target))
      draw()
    }
    node.onchange=e=>{
      if(e.target.matches('select')){
        order=e.target.value
        sort()
        node.querySelector('select').focus({preventScroll:true})
      }else if(e.target.matches('input')){
        jump(Math.trunc(Number(e.target.value)||1)-1)
      }
    }
    node.onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input'))e.target.blur()}
    node.onclick=e=>{
      const button=e.target.closest('button')
      if(!button)return
      if('detail' in button.dataset){
        const project=items.find(x=>x.id===button.dataset.detail)
        if(project)detail(project.j)
      }else if('process' in button.dataset){
        if(isFirm&&selected&&selected!==button.dataset.process){
          selected=button.dataset.process
          projectPanel.sort()
        }
        compare(button.dataset.process,isFirm)
      }else if('firm' in button.dataset){
        selected=button.dataset.firm
        projectPanel.sort()
        if(selected)compare(selected,true,false)
        projectsEl.scrollIntoView({block:'start'})
        projectsEl.querySelector('select').focus({preventScroll:true})
      }else if('step' in button.dataset){
        jump(page+Number(button.dataset.step))
        node.querySelector(`[data-step="${button.dataset.step}"]:enabled`)?.focus({preventScroll:true})
      }
    }
    sort()
    return {sort,exportTo:table=>items.forEach(x=>{
      const id=isFirm?x.id:x.company
      const shares=isFirm?companyPhases(groups.get(id).map(p=>p.j)):projectPhases(x.j)
      table.push([isFirm?'企業別':'案件別',id,data.name('company',id),isFirm?'':x.id,isFirm?'':x.j.title,
        isFirm?x.count:1,x.hours?.toFixed(1)??'',x.flagged,x.observed,x.rate?.toFixed(1)??'',...shares.map(n=>(n/10).toFixed(1))])
    })}
  }
  holder.querySelector('#jtrend-method').innerHTML=`<div class="jtrend-hd">${title('clock-alert','残業時間と開発状況')}${sample}</div>
    <p class="jtrend-note">${span}の開発状況を、検索結果の求人1件につき1案件として表示しています。${definition} 記録のない月は除外しています。</p>`
  const projectPanel=panel(projectsEl,false)
  const firmPanel=panel(firmsEl,true)
  return ()=>{
    const table=[['集計単位','企業ID','企業名','案件ID','案件名','案件数','月平均残業の目安(時間)','炎上月数','記録月数','開発炎上率(%)',...phases.map(name=>name+'(%)')]]
    firmPanel.exportTo(table)
    projectPanel.exportTo(table)
    return table
  }
}
export function projectDetail(j,month){
  const labels=labelsFor(j),dates=period(month),record=projectRecord(j,dates)
  return `<section class="jtrend-detail"><div class="jtrend-hd">${title('layers','開発環境・ツール')}${sample}</div>
    <dl>${categories.slice(2).filter(([k])=>labels[k].length).map(([k,name])=>`<div><dt>${name}</dt><dd>${h(labels[k].join('、'))}</dd></div>`).join('')}</dl>
    <div class="jtrend-hd"><b>開発炎上率　${rateText(record)}</b>${chart(record,dates)}</div>
    <p class="jtrend-note">${dates[0]} 〜 ${dates[5]} の架空の月別記録です。遅は納期遅延、障は重大障害、両は両方、– は記録なしを示します。${definition}</p></section>`
}
export function mountRankings(rows){
  const exporters=[
    qualifications(document.getElementById('jtrend-rank'),rows),
    languageRanking(document.getElementById('jtrend-speech'),rows),
    environment(document.getElementById('jtrend-tools'),rows),
  ]
  return table=>exporters.forEach(write=>write(table))
}
