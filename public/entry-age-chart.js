import {cohorts,measures,units} from './entry-age-model.js'
import {icon} from './icons.js'
import {minApplications} from './insights-model.js'

export const ageState=()=>({metric:3,visible:cohorts.map(()=>true)})
const label=(v,i)=>v==null?'—':i===4?v.toFixed(1)+'%':v.toLocaleString('ja-JP')
const range=r=>r.start.replaceAll('-','/')+' 〜 '+r.stop.replaceAll('-','/')
const heading=(title,detail,k='chart-bar')=>`<div class="ec-heading"><h2>${icon(k,19)}${title}</h2><span>${detail}</span></div>`
const marker=i=>`<span class="ec-symbol" aria-hidden="true" style="color:${cohorts[i].color}">${cohorts[i].symbol}</span>`
const metricName=i=>measures[i]+(i===4?'':i===3?'人数':'件数')
const explanation=`<p class="ec-note">新卒は全年代、中途は応募時の20〜29歳・30〜39歳・40〜49歳を集計。入社割合は入社人数 ÷ 応募件数で、応募が${minApplications}件未満の区分は「—」と表示します。</p>`
const legend=({visible})=>`<div class="ec-legend" role="group" aria-label="比較する区分">
  ${cohorts.map(({name,color},i)=>`<button type="button" data-ec="group-${i}" aria-pressed="${visible[i]}" style="--tone:${color}">${marker(i)}${name}${visible[i]?icon('check',14):'<i></i>'}</button>`).join('')}
  <button type="button" data-ec="all" ${visible.every(Boolean)?'disabled':''}>すべて表示</button>
</div>`
const metricButtons=metric=>`<div class="ec-switch" role="group" aria-label="比較する指標">${measures.map((t,i)=>`<button type="button" data-ec="metric-${i}" aria-pressed="${metric===i}">${t}</button>`).join('')}</div>`

function bars(values,metric,indices){
  const max=Math.max(1,...indices.map(i=>values[i][metric]??0))
  const unit=metric===4?'%':units[metric]
  const graph=`<div class="ec-bars">
    <h3>${metricName(metric)}（${unit}）</h3>
    ${indices.map(i=>{
      const v=values[i][metric],c=cohorts[i]
      return `<div class="ec-row" style="--tone:${c.color}">
        <span>${marker(i)}${c.name}</span>
        <div class="ec-track"><div style="width:${100*(v??0)/max}%"></div></div>
        <b>${label(v,metric)}${metric!==4&&v!=null?unit:''}</b></div>`
    }).join('')}</div>`
  const table=`<div class="ec-scroll"><table aria-label="区分ごとの応募から入社までの実績"><thead><tr><th>№</th><th>区分</th>
    ${measures.map((name,k)=>`<th class="${metric===k?'ec-active':''}">${name}<small>${k===4?'':'（'+units[k]+'）'}</small></th>`).join('')}</tr></thead>
    <tbody>${indices.map((i,pos)=>`<tr><td>${pos+1}</td><th scope="row">${marker(i)}${cohorts[i].name}</th>
    ${values[i].map((v,k)=>`<td class="${metric===k?'ec-active':''}">${label(v,k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  return `<div class="ec-pair">${graph}${table}</div>`
}

// Keep chart series on a common zero-based scale. A suppressed percentage
// interrupts the series, so missing points never become zeroes.
function trend(report,metric,indices){
  const sequence=report.months
  const values=sequence.flatMap(m=>indices.map(i=>m.values[i][metric])).filter(v=>v!=null)
  if(!values.length)return '<p class="ec-note">応募が30件以上の月がないため、月別の入社割合は表示できません。</p>'
  const max=Math.max(1,...values)
  const p=10**Math.floor(Math.log10(max/4))
  const step=Math.min(metric===4?25:Infinity,Math.max(1,Math.ceil(max/(4*p))*p))
  const y=v=>205-180*v/(4*step),x=i=>68+59*i
  const grid=Array.from({length:5},(_,i)=>{
    const v=i*step
    return `<line x1="68" x2="717" y1="${y(v)}" y2="${y(v)}" stroke="#e0e8f2"/>
      <text text-anchor="end" x="57" y="${y(v)+5}">${label(v,0)}${metric===4?'%':''}</text>`
  }).join('')
  const dates=sequence.map(({month},i)=>`<text text-anchor="middle" x="${x(i)}" y="233">${+month.slice(5)}月</text>`).join('')
  const series=indices.map(i=>{
    const color=cohorts[i].color
    let line='',dots='',move=true
    sequence.forEach(({month,values},k)=>{
      const v=values[i][metric]
      if(v==null){move=true;return}
      const a=x(k),b=y(v)
      line+=`${move?'M':'L'}${a} ${b} `
      move=false
      const shape=[
        '<circle r="4.5"/>','<path d="M0 -6L6 0L0 6L-6 0Z"/>',
        '<rect x="-4.5" y="-4.5" width="9" height="9"/>','<path d="M0 -6L6 5L-6 5Z"/>'
      ][i]
      dots+=`<g transform="translate(${a},${b})"><title>${month}　${cohorts[i].name}　${label(v,metric)}${metric===4?'':units[metric]}</title>${shape}</g>`
    })
    return `<path d="${line}" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" fill="none"/><g fill="${color}" stroke="white" stroke-width="1.2">${dots}</g>`
  }).join('')
  return `<div class="ec-trend-key">${indices.map(i=>`<span>${marker(i)}${cohorts[i].name}</span>`).join('')}</div>
    <div class="ec-scroll"><svg class="ec-svg" role="img" aria-label="${metricName(metric)}の月別推移。月別の実績表で各月の数値を確認できます" viewBox="0 0 750 248">${grid}${dates}${series}</svg></div>`
}
function monthsTable({months},k,indices){
  return `<div class="ec-scroll"><table class="ec-months" aria-label="${metricName(k)}の月別実績"><thead><tr><th>№</th><th>募集終了月</th>${indices.map(i=>`<th>${marker(i)}${cohorts[i].name}</th>`).join('')}</tr></thead>
   <tbody>${months.map(({month,values},j)=>`<tr><td>${j+1}</td><th scope="row">${month.replace('-','年')}月</th>${indices.map(i=>`<td>${label(values[i][k],k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
export function ageGuide(){
  return `<section class="ec-panel">${heading('集計方法','架空の選考記録','book-open')}
  <dl class="ec-def">
    <dt>対象期間</dt><dd>選択月の前月末までの12か月間に募集を終了した求人が対象です。実績は募集終了月にまとめます。検索欄の該当求人は選択月末に掲載中の件数です。</dd>
    <dt>比較する区分</dt><dd>新卒は募集区分に基づき、年齢を問いません。中途は20〜29歳、30〜39歳、40〜49歳が対象です。19歳以下、50歳以上、年齢未回答は中途の3区分に含めません。選考記録は一つの区分にだけ集計します。</dd>
    <dt>応募・面接・内定</dt><dd>各段階に進んだ延べ件数です。同じ応募が複数の段階に含まれるので、段階ごとの件数は合算できません。</dd>
    <dt>入社・入社割合</dt><dd>入社した人数と、その人数を応募件数で割った割合です。各区分で応募${minApplications}件未満の割合は非表示です。年間の割合は12か月の合計から求めます。</dd>
    <dt>グラフの操作</dt><dd>色付きの区分名で表示を切り替えられます。棒の長さは表示中の最大値を基準にしています。CSVには表示中の区分の全指標を出力します。</dd>
  </dl><p class="ec-note">すべて試作用の架空データです。年齢は求人の表示条件や採用判定には使いません。</p></section>`
}

export function mountAgeChart(node,report,state,{page=0,compact=false}={}){
  function paint(){
    const {visible,metric}=state
    const indices=cohorts.map((_,i)=>i).filter(i=>visible[i])
    const noData=indices.every(i=>!report.values[i][0])
    const name=metricName(metric)
    const period=range(report)
    const tools=metricButtons(metric)+legend(state)
    const main=page===1?monthsTable(report,metric,indices):bars(report.values,metric,indices)
    node.innerHTML=`<section class="ec-panel">
      ${heading(page===1?'月別の実績表':'新卒・中途の年代比較',period+'　募集終了分')}
      ${tools}
      <div aria-live="polite">${noData?'<p class="ec-empty">表示中の区分に選考記録がありません。区分や検索条件を広げてください。</p>':main}</div>
      ${explanation}
      <p class="ec-note">${compact?'架空の選考実績です。':'架空の選考実績です。検索欄の該当求人は選択月末の掲載件数です。'}個人の採用確率を表すものではありません。</p>
    </section>`+
    (compact||noData||page===1?'':`<section class="ec-panel">${heading(name+'の月別推移',units[metric]+' ／ 募集終了月別','chart-no-axes-combined')}
      ${trend(report,metric,indices)}
      <details><summary>月別の実績表を開く</summary>${monthsTable(report,metric,indices)}</details></section>`)
  }
  node.onclick=e=>{
    const btn=e.target.closest('[data-ec]')
    if(!btn)return
    const key=btn.dataset.ec,[kind,index]=key.split('-')
    if(kind==='group'){
      if(state.visible[index]&&state.visible.filter(Boolean).length===1)return
      state.visible[index]=!state.visible[index]
    }
    if(kind==='all')state.visible.fill(true)
    if(kind==='metric')state.metric=+index
    const open=node.querySelector('details')?.open
    paint()
    if(open&&node.querySelector('details'))node.querySelector('details').open=true
    node.querySelector(`[data-ec="${key}"]`)?.focus({preventScroll:true})
  }
  paint()
}
