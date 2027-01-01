import {icon as I} from './icons.js'
import {fmt,pct} from './model.js'
import {safe as h} from './locations.js'
import {phases,phaseText,companyPhases,projectPhases} from './process-model.js'

const colors=['#3469df','#7453c3','#ba579c','#108778','#159bc2','#e89328','#e16253','#374e79']
const pt=(t,r)=>[Math.sin(t)*r,-Math.cos(t)*r].map(v=>v.toFixed(3))
const angle=n=>n*Math.PI/500

export function pie(name,shares){
  if(!shares.length)return '<p class="jtrend-none">工程の記録がありません。</p>'
  let start=0
  const slices=shares.map((x,i)=>{
    if(!x)return ''
    const end=start+x
    const [tx,ty]=pt(angle(start+x/2),x<150?75:66)
    const path=`M0 0 L${pt(angle(start),100)} A100 100 0 ${x>500?1:0} 1 ${pt(angle(end),100)} Z`
    const shape=x===1000?'<circle r="100"/>':`<path d="${path}"/>`
    start=end
    return `<g class="ph-sector" data-phase="${i}" fill="${colors[i]}">
      <title>${phases[i]}　${phaseText(x)}</title>${shape}
      ${x>=110?`<text x="${tx}" y="${ty}" fill="${i===5?'#312505':'white'}">${phaseText(x)}</text>`:''}
    </g>`
  }).join('')
  const list=shares.map((x,i)=>`<button type="button" class="ph-item" data-phase="${i}" aria-pressed="false">
    <i style="background:${colors[i]}"></i><span>${phases[i]}</span><b>${phaseText(x)}</b></button>`).join('')
  return `<div class="ph-plot">
    <svg viewBox="-105 -105 210 210" role="img" aria-label="${h(name)}の担当工程比率の円グラフ">${slices}</svg>
    <div class="ph-legend" role="group" aria-label="${h(name)}の担当工程">${list}</div>
  </div>`
}

const metricRow=(m,caption)=>`<div class="ph-metrics"><span>${caption} <b>${m.hours==null?'記載なし':m.hours.toFixed(1)+'時間'}</b></span>
  <span>開発炎上率 <b>${m.observed?pct(m.rate):'記録なし'}</b></span></div>`

export function phaseCards(data,firm,group,p){
  const company=data.name('company',firm.id)
  const values=[companyPhases(group.map(x=>x.j)),projectPhases(p.j)]
  const current=group.indexOf(p)
  const step=(n,label,icon)=>`<button type="button" class="ph-step" data-step="${n}" aria-label="${label}" ${group[current+n]?'':'disabled'}>${I(icon,17)}</button>`
  return {values,html:`<div class="ph-head">
    <h2>${I('chart-pie',20)}担当する開発工程の比率</h2>
    <span class="jtrend-tag">想定工数のサンプル</span>
    </div>
    <p class="jtrend-note">企業別は検索条件に合う各案件の工数配分を同じ重みで平均しています。工程名を選ぶと、両方の比率を比較できます。</p>
    <div class="ph-pair">
      <section class="ph-card">
        <div class="ph-top"><h3>${I('building-2',17)}企業別</h3><button class="textBtn" type="button" data-st="picker" data-val="company">${I('search',15)}企業を変更</button></div>
        <strong class="ph-name">${h(company)}</strong>
        <p class="ph-meta">集計対象　${fmt(group.length)} 案件　·　残業の記載 ${fmt(firm.known)} 件</p>
        ${pie(company,values[0])}${metricRow(firm,'月平均残業')}
      </section>
      <section class="ph-card">
        <div class="ph-top"><h3>${I('clipboard-list',17)}案件別</h3>
          <div class="ph-controls"><button class="textBtn" type="button" data-choose>${I('search',15)}案件を選択</button>
          ${step(-1,'前の案件の工程比率','chevron-left')}${step(1,'次の案件の工程比率','chevron-right')}</div></div>
        <strong class="ph-name">${h(p.j.title)}</strong>
        <p class="ph-meta">${h(p.id)}　·　${h(p.j.site)}　·　${h(p.j.role)}</p>
        ${pie(p.j.title,values[1])}${metricRow(p,'月間残業')}
      </section>
    </div>
    <div class="ph-comparison" role="status"></div>`}
}

export function mountPhases(root,data,portfolio,modal){
  const {groups,firms,projects}=portfolio
  let project,group,values,locked=null
  const compare=(active)=>{
    root.querySelectorAll('[data-phase]').forEach(el=>{
      const i=Number(el.dataset.phase)
      el.classList.toggle('ph-muted',active!==null&&i!==active&&el.classList.contains('ph-sector'))
      el.classList.toggle('ph-on',i===active)
      if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(i===locked))
    })
    const i=active??values[1].indexOf(Math.max(...values[1]))
    const delta=values[1][i]-values[0][i]
    root.querySelector('.ph-comparison').innerHTML=`<span><i style="background:${colors[i]}"></i>${phases[i]}</span>
      <span>企業平均 <b>${phaseText(values[0][i])}</b></span>
      <span>この案件 <b>${phaseText(values[1][i])}</b></span>
      <strong>${delta===0?'同じ比率':(delta>0?'+':'−')+(Math.abs(delta)/10).toFixed(1)+'ポイント'}</strong>`
  }
  function show(p,focus=''){
    if(!p)return
    project=p
    group=groups.get(p.company)
    const firm=firms.find(x=>x.id===p.company)
    const cards=phaseCards(data,firm,group,p)
    values=cards.values
    root.innerHTML=cards.html
    compare(locked)
    if(focus){
      const el=root.querySelector(focus)
      ;(el&&!el.disabled?el:root.querySelector('[data-choose]')).focus({preventScroll:true})
    }
  }
  function choose(){
    modal('案件を選択',`<div class="st-search">
      <label>${I('search',18)}<input type="search" id="ph-query" aria-label="案件名・案件ID・拠点・職種で検索" placeholder="案件名・案件ID・拠点・職種で検索"></label>
      <p class="jtrend-note">${h(data.name('company',project.company))}　<span id="ph-count" role="status"></span></p>
      <div class="st-options" id="ph-options"></div></div>`)
    const input=document.getElementById('ph-query'),options=document.getElementById('ph-options')
    const normalize=s=>s.normalize('NFKC').toLowerCase().trim()
    function draw(){
      const keys=normalize(input.value).split(/\s+/)
      const hits=group.filter(({j})=>{
        const index=normalize([j.id,j.title,j.role,j.site,j.dept].join(' '))
        return keys.every(k=>index.includes(k))
      })
      document.getElementById('ph-count').textContent=fmt(hits.length)+' 件'
      options.innerHTML=hits.map(({j})=>`<button type="button" data-project="${h(j.id)}" class="st-option">
        ${I('clipboard-list',17)}<span>${h(j.title)}<small>${h(j.id+'　'+j.site+'　'+j.role)}</small></span>
        ${project.id===j.id?I('check',16):''}</button>`).join('')||'<p class="jtrend-none">一致する案件がありません。</p>'
      options.scrollTop=0
    }
    options.onclick=e=>{
      const button=e.target.closest('[data-project]')
      if(!button)return
      options.closest('dialog').close()
      show(group.find(p=>p.id===button.dataset.project),'[data-choose]')
    }
    input.oninput=draw
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&options.children.length===1)options.querySelector('button')?.click()}
    draw()
    input.focus()
  }
  root.onclick=e=>{
    const item=e.target.closest('[data-phase],[data-choose],[data-step]')
    if(!item)return
    if('choose' in item.dataset)return choose()
    if('step' in item.dataset)return show(group[group.indexOf(project)+Number(item.dataset.step)],`[data-step="${item.dataset.step}"]`)
    const i=Number(item.dataset.phase)
    locked=locked===i?null:i
    compare(locked)
  }
  root.onpointerover=e=>{
    const item=e.target.closest('[data-phase]')
    if(item&&locked===null&&e.pointerType!=='touch')compare(Number(item.dataset.phase))
  }
  root.onpointerleave=()=>compare(locked)
  const largest=firms.reduce((a,b)=>a&&a.count>=b.count?a:b,null)
  if(largest)show(groups.get(largest.id)[0])
  return (id,isFirm,jump=true)=>{
    show(isFirm?groups.get(id)?.[0]:projects.find(p=>p.id===id),jump?'[data-choose]':'')
    if(jump)root.scrollIntoView({block:'start'})
  }
}
