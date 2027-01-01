import {icon as I} from './icons.js'
import {areaMatches} from './area-model.js'
import {safe as h} from './locations.js'
import {fmt,pct,roles,monthName,rates} from './model.js'

const value=(x,unit='件')=>x==null?'—':fmt(x)+unit
const diff=(x,unit='')=>x==null?'—':(x>0?'+':'')+fmt(x)+unit
const action=(key,text,icon,cls='')=>`<button class="ar-action ${cls}" data-act="${key}">${icon?I(icon,16):''}${text}</button>`
const head=(icon,title)=>`<h2>${I(icon,20)}${title}</h2>`
const empty=`<p class="ar-blank">条件に合う求人がありません。検索条件を変更してください。</p>`
export function areaTitle(r){
  const local=!!r.city||r.multi
  return `<section class="ar-title" aria-label="集計範囲">
    <div class="ar-scope">${I('map-pin',21)}<strong>${h(r.name)}</strong><span class="ar-sample">サンプル</span>${local&&r.pref?action('areaParent',h(r.prefName)+'全域'):''}${!r.nation?action('areaNation','全国'):''}</div>
    <div class="ar-tools">${action('areaGuide','グラフ一覧','chart-pie')}${!r.missing?action('areaJobs','求人を見る','briefcase-business','ar-main'):''}</div>
    ${r.multi?`<details><summary>選択した地域を確認</summary>${h(r.selected.join('、'))}</details>`:''}
  </section>`
}
export function unknownArea(r){
  return `<article class="card ar-box">${head('map-pin',h(r.name)+'は未収録')}
   <p>この地域の求人は未収録のため、実際の求人数は不明です。</p>
   <p>同じ検索条件で見ると、${h(r.parent)}全体は ${fmt(r.reference.postings)} 件、${fmt(r.reference.firms)} 社です。</p>
   ${action('areaParent',h(r.parent)+'の集計を見る','chart-column','ar-main')}</article>`
}
const measures={postings:['求人件数','件'],vacancies:['募集人数','人'],firms:['企業数','社']}
function line(r,k){
  const [label,unit]=measures[k],vs=r.history.map(x=>x[k])
  const hi=Math.max(...vs),lo=Math.min(...vs)
  const raw=Math.max(1,(hi-lo)/3,hi*.025),base=10**Math.floor(Math.log10(raw))
  const step=[1,1.5,2,2.5,3,4,5,6,8,10].map(x=>Math.ceil(x*base)).find(x=>x>=raw)
  const floor=Math.max(0,(Math.floor(lo/step)-(hi===lo&&lo?2:0))*step)
  const ceil=floor+4*step
  const x=i=>62+i*39,y=v=>146-124*(v-floor)/(ceil-floor)
  const xy=vs.map((v,i)=>x(i)+','+y(v)).join(' ')
  return `<div class="ar-plot">
    <svg viewBox="0 0 518 184" role="img" aria-label="${label}の推移。${value(vs[0],unit)}から${value(vs.at(-1),unit)}">
    <defs><linearGradient id="ar-fill" x2="0" y2="1"><stop stop-color="#3576f8" stop-opacity=".23"/><stop offset="1" stop-color="#3576f8" stop-opacity=".02"/></linearGradient></defs>
    ${Array.from({length:5},(_,i)=>`<path d="M60 ${146-i*31}H504" stroke="#e1e9f4"/><text class="ar-axis" x="55" text-anchor="end" y="${151-i*31}">${fmt(floor+i*step)}</text>`).join('')}
    <polygon points="62,146 ${xy} 491,146" fill="url(#ar-fill)"/>
    <polyline points="${xy}" fill="none" stroke="#2765e8" stroke-width="3.3" stroke-linejoin="round"/>
    ${r.history.map(({date},i)=>`<circle cx="${x(i)}" cy="${y(vs[i])}" r="${i===11?5:3.7}" fill="${i===11?'#2765e8':'white'}" stroke="#2765e8" stroke-width="2"><title>${date}　${value(vs[i],unit)}</title></circle><text class="${i%2&&i!==11||i===10?'ar-alt':''}" x="${x(i)}" text-anchor="middle" y="172">${Number(date.slice(5,7))}月</text>`).join('')}
    </svg></div>
    <div class="ar-readout"><span>${r.history[0].date.slice(0,7).replace('-','/')} 〜 ${r.month.replace('-','/')}</span><strong>${value(vs.at(-1),unit)}　前月差 ${diff(vs.at(-1)-vs.at(-2),unit)}</strong></div>`
}
const comparisons=[
  ['median','年収下限の中央値'],['starter','職種未経験可'],['remote','リモート可'],['daytime','日勤'],['longRate','長期掲載率']
]
function bench(r){
  const ref=r.reference,own=r.own
  return `<article class="card ar-box ar-bench">${head('layers',r.nation?'前月との比較':h(r.parent)+'との比較')}
    <table class="ar-table"><thead><tr><th>指標</th><th>選択地域</th><th>${h(r.parent)}</th><th>差</th></tr></thead><tbody>
    ${comparisons.map(([k,t])=>{
      const pay=k==='median',show=v=>pay?value(v,'万円'):pct(v)
      const change=own[k]==null||ref[k]==null?null:+(Number(own[k].toFixed(1))-Number(ref[k].toFixed(1))).toFixed(1)
      return `<tr><th scope="row">${t}</th><td><b>${show(own[k])}</b></td><td>${show(ref[k])}</td><td>${diff(change,pay?'万円':'pt')}</td></tr>`
    }).join('')}</tbody></table>
    <p class="ar-note">対象は${fmt(own.postings)}件、比較先は${fmt(ref.postings)}件。リモート可には一部在宅を含みます。長期掲載は掲載60日以上です。</p>
    ${own.postings<10&&own.postings?'<p class="ar-note">10件未満のため、1件の増減でも割合が大きく変わります。</p>':''}</article>`
}
export function areaOverview(r){
  const {added,kept,lost,change}=r.flow
  return `<section class="grid ar-grid">
    <article class="card ar-box"><div class="ar-head">${head('chart-column','直近12か月の推移')}
      <div class="ar-metric"><select class="ar-select" aria-label="推移の指標">${Object.entries(measures).map(([k,[t]])=>`<option value="${k}">${t}</option>`).join('')}</select>${I('chevron-down',16)}</div></div>
      <div class="ar-line" aria-live="polite">${line(r,'postings')}</div>
      <div class="ar-flow">${[['当月のみ',added],['継続',kept],['前月のみ',lost],['求人の純増減',change]].map(([t,v],i)=>`<div>${t}<b>${i===3?diff(v,'件'):value(v)}</b></div>`).join('')}</div>
      <p class="ar-note">前月末と当月末の検索結果を求人IDで比較しています。掲載終了や条件の変化を含み、採用数は分かりません。</p>
    </article>${bench(r)}</section>`
}
function composition(r){
  const axes=['勤務形態','雇用形態']
  return `<article class="card ar-box">${head('chart-pie','働き方の構成比')}
    ${r.own.postings?r.mix.map((items,i)=>`<h3>${axes[i]}</h3>
      <div class="ar-stack" aria-hidden="true">${items.map(({count})=>`<span style="width:${rates(count,r.own.postings)}%"></span>`).join('')}</div>
      <div class="ar-legend">${items.map(({label,count})=>`<div><span>${label}</span><b>${pct(rates(count,r.own.postings))}</b> ${value(count)}</div>`).join('')}</div>`).join(''):empty}</article>`
}
function distribution(r){
  const bins=['400未満','400台','500台','600台','700台','800以上'],peak=Math.max(1,...r.payBins)
  return `<article class="card ar-box">${head('wallet','年収下限の分布')}
    ${r.own.postings?`<div class="ar-salary"><span>中央値 <b>${value(r.own.median,'万円')}</b></span><span>平均 ${value(r.own.salary,'万円')}</span></div>
    <div class="ar-hist">${r.payBins.map((count,i)=>`<div><b>${fmt(count)}</b><i style="height:${count*75/peak}%"></i><span>${bins[i]}</span></div>`).join('')}</div>
    <p class="ar-note">横軸は年収下限（万円）、縦軸は求人件数です。たとえば「500台」は500万円以上600万円未満を表します。</p>`:empty}</article>`
}
function matrix(r){
  const max=Math.max(1,...r.matrix.flatMap(x=>Object.values(x)))
  return `<article class="card ar-box ar-matrix"><div class="ar-head">${head('calendar-days','職種別の求人推移')}<span>0件 <i></i> ${value(max)}</span></div>
    <p class="ar-note">${monthName(r.history[0].date.slice(0,7))}〜${monthName(r.month)}の月末時点。濃い青ほど求人件数が多い月です。</p>
    <div class="ar-scroll" role="region" aria-label="職種別の月末求人件数" tabindex="0"><table class="ar-table">
    <thead><tr><th>職種</th>${r.history.map(m=>`<th>${+m.date.slice(5,7)}月</th>`).join('')}<th>前月差</th></tr></thead>
    <tbody>${roles.map(k=>`<tr><th scope="row">${k}</th>${r.matrix.map((m,i)=>{
      const v=m[k],s=Math.sqrt(v/max)
      return `<td title="${r.history[i].date}　${k} ${v}件" style="background:rgba(25,92,211,${s.toFixed(3)});color:${s>.67?'white':'#10284b'}">${fmt(v)}</td>`
    }).join('')}<td>${diff(r.matrix.at(-1)[k]-r.matrix.at(-2)[k])}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th>合計</th>${r.history.map(m=>`<td>${fmt(m.postings)}</td>`).join('')}<td>${diff(r.flow.change)}</td></tr></tfoot></table></div></article>`
}

export function areaDetails(r){
  return `<section class="grid ar-grid">${distribution(r)}${composition(r)}</section>${matrix(r)}`
}

const indicatorsRow=x=>x.covered?`<td><b>${value(x.postings)}</b></td><td>${diff(x.change)}</td><td>${value(x.firms,'社')}</td><td>${value(x.median,'万円')}</td>
   <td>${pct(x.starter)}</td><td>${pct(x.remote)}</td><td>${pct(x.longRate)}</td>`:'<td>未収録</td>'+'<td>—</td>'.repeat(6)
export function areaIndicators(r){
  const {showNation,found}=areaMatches(r,'','')
  const row=x=>`<tr class="${x.active?'ar-current ':''}${x.id.length<5?'ar-parent':''}"><th scope="row">${h(x.name)}</th>${indicatorsRow(x)}</tr>`
  return `<details class="ar-indicators card"><summary>都道府県・市区町村別の指標</summary><div class="ar-scroll" role="region" aria-label="地域別の指標" tabindex="0"><table class="ar-table"><thead><tr>${['地域名','求人件数','前月差','企業数','年収下限中央値','職種未経験可','リモート可','長期掲載率'].map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>
    ${showNation?row(r.country):''}${found.map(p=>row(p)+p.cities.filter(x=>x.covered||x.active).map(row).join('')).join('')}
    </tbody></table></div></details>`
}
export function mountArea(root,r){
  const select=root.querySelector('.ar-select')
  if(select)select.onchange=()=>root.querySelector('.ar-line').innerHTML=line(r,select.value)
}
