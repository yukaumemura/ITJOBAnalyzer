import {createLaunch} from './launch.js'
import {matchesPath} from './qualification-model.js'
import {qualificationPaths} from './qualification-paths.js'
import {icon as I} from './icons.js'
import {fmt,dateAt,pct,rates,skillById} from './model.js'
import {mountTraining} from './market-viz.js'
import {joinEntry,routes} from './entry-model.js'
import {credential} from './status-model.js'
import {ages,genders,steps,selectCounts,incidence,minApplications,distribution,comparisons,
  forTrack,createOutcomes,currentStats,summarizeOpen} from './insights-model.js'

const h=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const el=id=>document.getElementById(id)
const control=(act,t,id='',active=null,cls='')=>`<button type="button" data-ni="${act}" data-key="${h(id)}" class="${cls}" ${active===null?'':'aria-pressed="'+!!active+'"'}>${t}</button>`
const select=(act,title,opts,val)=>`<label class="ni-select"><select data-ni-change="${act}" aria-label="${title}">${Object.entries(opts).map(([k,t])=>`<option value="${h(k)}" ${k===val?'selected':''}>${h(t)}</option>`).join('')}</select>${I('chevron-down',16)}</label>`
const heading=(icon,title)=>`<h2>${I(icon,19)}${title}</h2>`
const number=(v,unit='件')=>`<b>${fmt(v)}</b><small>${unit}</small>`
const bar=(n,max,color)=>`<i class="ni-bar"><i style="width:${max>0?100*n/max:0}%;background:var(--${color})"></i></i>`
const jobLink=(label,id='',key='jobs',cls='primary')=>control(key,I('briefcase-business',16)+h(label),id,null,cls)
const ordered=(rows,fn)=>{const m=new Map();for(const j of rows)for(const k of new Set(fn(j)))m.set(k,1+(m.get(k)||0));return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ja'))}
const careerLabel=q=>q.track==='grad'?'新卒・未経験可':'中途・'+routes[q.mode]
const period=x=>dateAt(x.start)+' 〜 '+dateAt(x.stop)
const rateLabel=s=>s.rate===null?s.counts[0]?'少数':'実績なし':pct(s.rate)
const pageSize=6

export function createInsights(data,{enrich,modal,toast,openJobs,pin,toJobs,detail,recount,setSector}){
  const evidence=createOutcomes(data)
  const launch=createLaunch(data,{modal,toast,openJobs,pin,evidence,rerun:compute,enrich:j=>enrichOnce(j)})
  const paths=qualificationPaths(data,(scope,more)=>{
    if(!Object.keys(launch.state.filters).length)return toJobs(scope,more)
    openJobs({name:careerLabel(q)+'・資格条件',list:rows.filter(j=>(!more?.company||more.company===j.company)&&matchesPath(j,scope.path))})
  },j=>detail(j,day))
  const firmName=id=>data.name('company',id)
  let q,month,filters,source,rows,day,outcomes,stats,companies,roles,age,sex,display,sort,page,selected,matched,bySector,industries
  function reset(track='mid',cert=''){
    launch.reset();paths.reset(cert)
    q={track,sector:'',mode:'role'};bySector=false
    age=sex=-1;display='ratio';sort='jobs';page=0;selected=''
  }
  reset()
  const label=()=>[ages[age]||'全年代',genders[sex]||'性別全体'].join('・')
  function draw(a,m,f){
    day=a.day;month=m;filters={...f}
    source=a.rows.map(enrichOnce)
    page=0;selected=''
    compute()
  }
  function compute(){
    const current=launch.prepare({source,q,month,day,filters})
    rows=q.track==='grad'?current.grad:current.mid
    stats=currentStats(rows)
    companies=summarizeOpen(rows,'company')
    industries=summarizeOpen(rows,'industry')
    roles=summarizeOpen(rows,'role')
    outcomes=current.outcome
    selected=roles.some(x=>x.id===selected)?selected:roles[0]?.id
    page=0
    const grad=q.track==='grad',compare=launch.state.compare
    const roleOptions={role:'職種未経験可',both:'職種・業界とも未経験可'}
    const headline=grad?'新卒で応募できる求人':'中途で応募できる求人'
    el('ni-filters').innerHTML=`<div class="en-rail">
      <div class="en-rail-heading"><strong>募集区分</strong>${control('how',I('circle-question-mark',16)+'見方','',null,'textBtn')}</div>
      <div class="ni-segment" aria-label="募集区分">${control('track','中途','mid',!grad&&!compare)}${control('track','新卒','grad',grad&&!compare)}${control('track','比較','compare',compare)}</div>
      ${grad&&!compare?'<span class="ni-hint">職種・業界ともに経験不問</span>':select('mode','未経験の区分',roleOptions,q.mode)}
      ${launch.filter()}</div>`
    recount()
    el('content').innerHTML=launch.header()+`<div class="ni lc-legacy"><h2>${grad?'新卒':'中途'}の応募実績と求人詳細</h2>
      <section class="card ni-summary">
      <div class="ni-head">${heading('briefcase-business',headline)}<span class="ni-date">${dateAt(day)} 時点・架空データ</span>${stats.jobs?jobLink('対象求人を見る'):control('reset','条件をリセット','',null,'secondary')}</div>
      <div class="ni-nums">
        ${stat('求人件数',stats.jobs,'件','掲載企業 '+fmt(stats.employers)+'社')}
        ${stat('募集人数',stats.seats,'人','対象求人の募集枠合計')}
        ${stat('研修あり',stats.trained,'件',stats.jobs?'対象求人の '+pct(rates(stats.trained,stats.jobs)):'対象求人なし')}
        ${stat('年収下限の中央値',stats.median,'万円','求人票に記載された金額')}
      </div></section>
      <div id="vz-classes"></div>
      <section id="ni-paths" class="card ni-card" aria-label="ライセンスを活かせる企業"></section>
      <div class="ni-history" id="ni-history"></div>
      <section class="card ni-card" id="ni-employers">
        <div class="ni-head ni-compare-header">${heading('building-2','企業・業界別の募集と入社実績')}</div>
        <div class="ni-head"><div class="ni-compact"><div class="ni-segment ni-group">${control('group','企業別','company',!bySector)}${control('group','業界別','sector',bySector)}</div><span class="ni-hint" id="ni-company-count"></span></div>
        <div class="ni-inline">${select('sort','企業の並び順',{jobs:'求人が多い順',trained:'研修付きが多い順',median:'年収下限の中央値順',name:'名前順'},sort)}</div></div>
        <p id="ni-scope"></p><div id="ni-table"></div>
        <p class="ni-bottom">応募は延べ件数です。入社割合は入社数を応募数で割った実績値で、応募が${minApplications}件未満のときは表示しません。募集条件や配属先の違いも影響します。</p>
      </section>
      <section class="card ni-card"><div class="ni-head">${heading('book-open','職種ごとの応募準備')}<span class="ni-hint">求人から見る最初の仕事と必要な知識</span></div><div id="ni-prep"></div></section>
      <p class="ni-disclaimer">求人も選考実績もサンプルです。新卒・中途の併記求人は両区分に含まれます。年齢・性別は集計の閲覧にのみ使用し、求人の表示条件や個人の採用判定には使用しません。</p></div>`
    mountTraining(el('vz-classes'),rows)
    paths.draw(el('ni-paths'),rows,q)
    renderHistory()
    prep()
    launch.after()
  }
  function stat(title,n,unit,note){
    return `<div><span>${title}</span><strong>${number(n,unit)}</strong><small>${note}</small></div>`
  }
  function renderHistory(){
    const counts=selectCounts(outcomes.total,age,sex)
    const active=age!==-1||sex!==-1
    matched=comparisons(bySector?industries:companies,outcomes,age,sex,bySector)
    document.querySelectorAll('[data-ni="group"]').forEach(b=>b.setAttribute('aria-pressed',String(bySector===(b.dataset.key==='sector'))))
    el('ni-history').innerHTML=`<div class="ni-head ni-period">
      ${heading('chart-column','未経験者の応募と入社')}<span class="ni-hint">${period(outcomes)} に募集終了・架空の選考記録</span>
      <div class="ni-inline"><div class="ni-legend"><span>応募</span><span>入社</span></div>
        <div class="ni-segment ni-mini">${control('display','構成比','ratio',display==='ratio')}${control('display','件数','count',display==='count')}</div>
      </div></div>
      <p class="ni-how">年代と性別の棒を選ぶと、下の選考実績と企業・業界別の表が変わります。もう一度押すと解除できます。</p>
      <div class="ni-charts">${ageChart()}${genderChart()}</div>
      <div class="card ni-flow"><div class="ni-flow-title"><b>${h(label())}</b>${active?control('clear','属性の選択を解除','',null,'textBtn'):'<small>グラフを選ぶと内訳が変わります</small>'}</div>
        ${counts[0]?steps.map((s,i)=>`<div class="ni-step"><span>${s}</span><strong>${number(counts[i],i===3?'人':'件')}</strong>${bar(counts[i],counts[0],i===3?'teal':'royal')}</div>`).join(''):'<p class="ni-empty">この区分の選考記録はありません。</p>'}
      </div>`
    el('ni-scope').textContent=(bySector?'業界名で企業一覧を開けます。':'企業名で詳しい内訳を開けます。')+'「'+label()+'」の過去の実績を表示中。入社割合は個人の採用確率を示すものではありません。'
    el('live').textContent=launch.state.compare?'新卒・中途比較　求人'+launch.count(source,q)+'件。':careerLabel(q)+'　求人'+stats.jobs+'件。'+label()+'の応募'+counts[0]+'件、入社'+counts[3]+'人。'
    table()
  }
  function chart(kind){
    const {list,base}=distribution(outcomes.total,kind,age,sex)
    const rate=display==='ratio'
    const raw=v=>rate?[v.applyShare,v.joinShare]:[v.counts[0],v.counts[3]]
    const cap=Math.max(1,...list.flatMap(raw))
    const key=kind==='age'?age:sex
    const items=list.map(v=>{
      const values=raw(v)
      const title=v.name+'　応募 '+fmt(v.counts[0])+'件 ／ 入社 '+fmt(v.counts[3])+'人'
      const measures=values.map((n,i)=>({n,txt:rate?pct(n):fmt(n),color:i?'teal':'royal'}))
      return {...v,title,measures,active:key===v.i}
    })
    return {items,cap,base}
  }
  function ageChart(){
    const {items,cap,base}=chart('age')
    return `<section class="card ni-card ni-age"><div class="ni-head"><h3>年代別</h3><small>${h(genders[sex]||'性別全体')}</small></div>
    <div class="ni-lanes">${items.map(x=>`<button data-ni="age" data-key="${x.i}" aria-pressed="${x.active}" aria-label="${h(x.title)}" title="${h(x.title)}">
        <span>${x.name}</span><span>${x.measures.map(m=>`<span>${bar(m.n,cap,m.color)}<b>${m.txt}</b></span>`).join('')}</span></button>`).join('')}</div>
      ${chartNote(base)}</section>`
  }
  function genderChart(){
    const {items,cap,base}=chart('sex')
    return `<section class="card ni-card ni-gender"><div class="ni-head"><h3>性別</h3><small>${ages[age]||'全年代'}</small></div>
      <div class="ni-lanes">${items.map(x=>`<button data-ni="sex" data-key="${x.i}" aria-pressed="${x.active}" aria-label="${h(x.title)}" title="${h(x.title)}">
        <span>${x.name}</span><span>${x.measures.map(m=>`<span>${bar(m.n,cap,m.color)}<b>${m.txt}</b></span>`).join('')}</span></button>`).join('')}</div>
      ${chartNote(base)}</section>`
  }
  function chartNote(base){
    return `<p>${base[0]?'応募 '+fmt(base[0])+'件 ／ 入社 '+fmt(base[3])+'人'+(display==='ratio'?(base[3]?' をそれぞれ100%として集計':'。入社構成比なし'):''):'選考記録なし'}</p>`
  }
  function orderedCompanies(){
    const name=id=>bySector?id:firmName(id)
    const list=[...matched]
    list.sort((a,b)=>sort==='name'?name(a.id).localeCompare(name(b.id),'ja'):b[sort]-a[sort]||b.jobs-a.jobs||a.id.localeCompare(b.id))
    return list
  }
  function table(){
    const list=orderedCompanies()
    const pages=Math.ceil(list.length/pageSize)
    page=Math.min(page,Math.max(0,pages-1))
    el('ni-company-count').textContent=fmt(list.length)+(bySector?'業界':'社')
    const labels=[bySector?'業界・企業数':'企業・業界','求人','研修あり','応募','面接','内定','入社','入社割合','求人を見る']
    const lines=list.slice(page*pageSize,(page+1)*pageSize).map(x=>{
      const t=x.counts
      const fields=[bySector?control('sectorFirms',h(x.id),x.id,null,'ni-name')+`<small>${fmt(x.employers)}社</small>`:control('firm',h(firmName(x.id)),x.id,null,'ni-name')+`<small>${h(x.first.industry)}</small>`,
        fmt(x.jobs)+'件',fmt(x.trained)+'件',...t.map((n,i)=>t[0]?fmt(n)+(i===3?'人':'件'):'—'),
        `<span class="${x.rate==null?'ni-low':'ni-rate'}">${rateLabel(x)}</span>`,control(bySector?'sectorJobs':'jobs','求人を見る',x.id,null,'secondary')]
      return `<tr>${fields.map((v,i)=>`<td data-label="${labels[i]}">${v}</td>`).join('')}</tr>`
    })
    el('ni-table').innerHTML=!lines.length?`<div class="ni-empty">この条件に合う掲載中の求人がありません。${control('reset','条件をリセット','',null,'textBtn')}</div>`:
      `<div class="ni-scroll"><table><thead><tr>${labels.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${lines.join('')}</tbody></table></div>${pages>1?`<div class="pager"><button class="secondary" data-ni="previous" ${page===0?'disabled':''}>前へ</button> ${page+1} / ${pages} ページ <button class="secondary" data-ni="next" ${page+1===pages?'disabled':''}>次へ</button></div>`:''}`
  }
  function careerNotes(list){
    const skills=ordered(list,j=>j.skills).slice(0,5)
    const certs=ordered(list,j=>j.must).slice(0,4)
    const stats=currentStats(list)
    const name=(kind,k)=>kind==='tech'?skillById[k].name:credential[k]
    const bars=(items,kind)=>items.map(([id,num])=>`<div><span>${h(name(kind,id))}</span>${bar(num,list.length,kind==='tech'?'royal':'teal')}<b>${fmt(num)}件</b></div>`).join('')
    return `<div class="ni-tasks"><section><h4>求人に記載の技術</h4>${bars(skills,'tech')}</section>
      <section><h4>必須ライセンス</h4>${bars(certs,'cert')}<p>必須ライセンスの記載なし　${fmt(stats.noCert)}件</p></section></div>
      <p>同じ求人に複数の技術や資格が記載される場合があります。日勤のみは${fmt(stats.daytime)}件です。</p>`
  }
  function prep(){
    const lead=roles.find(r=>r.id===selected)
    if(!lead){el('ni-prep').innerHTML='<p>職種別のデータがありません。</p>';return}
    const list=rows.filter(j=>j.role===selected)
    const starter=ordered(list,j=>[j.starter])[0]
    const points=q.track==='grad'?['応募できる卒業時期と専攻の条件','学校や個人で作った作品の提出方法','研修後の配属先と指導担当者']:['職種経験と業界経験のどちらが不要か','前職で身につけた技術を使う場面','研修中の給与と独り立ちまでの流れ']
    el('ni-prep').innerHTML=`<div class="ni-prep-grid"><div class="ni-role-list">${roles.map(r=>control('role',`<span>${h(r.id)}</span>${bar(r.jobs,roles[0].jobs,'royal')}<b>${fmt(r.jobs)}件</b>`,r.id,selected===r.id)).join('')}</div>
      <div class="ni-prepare">
        <div class="ni-head"><h3>${h(lead.id)}の準備</h3>${jobLink('この職種の求人',lead.id,'roleJobs','secondary')}</div>
        <dl><dt>最初の仕事の例</dt><dd>${h(starter[0])}（${fmt(starter[1])}件）</dd><dt>必要な基礎</dt><dd>${h(lead.first.basics)}</dd><dt>研修の例</dt><dd>${h(ordered(list,j=>j.training==='未確認'?[]:[j.training])[0]?.[0]||'未確認')}　研修あり ${fmt(lead.trained)} / ${fmt(lead.jobs)}件</dd></dl>
        ${careerNotes(list)}
        <div class="ni-check"><h4>${q.track==='grad'?'新卒':'中途'}で応募する前に確認すること</h4>${points.map(t=>'<div>'+I('circle-check',16)+h(t)+'</div>').join('')}</div>
      </div></div>`
  }
  function firm(id){
    const co=matched.find(x=>x.id===id)
    if(!co)return
    const list=rows.filter(j=>j.company===id)
    const cells=outcomes.byCompany.get(id)
    const slice=(axis,labels)=>`<section><h4>${axis==='age'?'年代別 ／ '+(genders[sex]||'性別全体'):'性別 ／ '+(ages[age]||'全年代')}</h4>${labels.map((label,i)=>{
      const t=selectCounts(cells,axis==='age'?i:age,axis==='age'?sex:i)
      return `<div class="ni-breakdown ${(axis==='age'?age:sex)===i?'ni-highlight':''}"><span>${label}</span><span>${t[0]?fmt(t[0])+'件 ／ '+fmt(t[3])+'人':'実績なし'}</span></div>`
    }).join('')}</section>`
    modal(firmName(id),`<div class="ni ni-detail"><p>${h(co.first.industry)}　${h(careerLabel(q))}　架空データ</p>
      <h3>掲載中の求人 ${fmt(co.jobs)}件</h3>
      <p>募集 ${fmt(co.seats)}人　研修あり ${fmt(co.trained)}件　年収下限の中央値 ${fmt(co.median)}万円</p>
      <div class="ni-inline">${summarizeOpen(list,'role').map(x=>`<span class="ni-token">${h(x.id)} ${fmt(x.jobs)}件</span>`).join('')}</div>
      <h3>選考実績　${h(label())}</h3>
      <p>${period(outcomes)} に募集終了。応募件数 ／ 入社人数を表示します。</p>
      <div class="ni-slices">${slice('age',ages)}${slice('sex',genders)}</div>
      <p>年代別と性別は同じ選考記録を別々に集計しています。合算はできません。</p>
      ${careerNotes(list)}<div class="actions">${jobLink('この企業の求人を見る',id)}</div></div>`,true)
  }
  function how(){
    modal('未経験参入のデータの見方',`<div class="guide"><div class="notice">求人、企業、選考実績はすべて試作用の架空データです。個人の採用確率は算出しません。</div>
      <h3>掲載中の募集条件</h3><p>新卒は新卒募集を明示し、職種・業界の実務経験がともに不要な求人です。中途では「職種未経験可」に同業界の経験を求める求人も含まれます。両方の経験がない場合は「職種・業界とも未経験可」を選びます。年齢で新卒と中途を振り分けていません。</p>
      <h3>ライセンスを活かせる企業</h3><p>必須と歓迎を合わせて、記載のある求人数が多い順です。各資格の件数には重複があります。複数選択時はどれか一つでも記載のある求人を一度だけ数えます。「ほかに必須なし」には必須欄の全項目が選択済みの求人と、必須の記載がなく歓迎欄で一致する求人が入ります。「必須の記載なし」では歓迎の内容を問わず、必須欄に資格や免許を挙げていない求人を探せます。</p><p>企業は該当求人数が多い順で、同数なら研修ありの件数が多い順です。例示した仕事と条件は同じ求人のものです。資格以外の応募条件は求人詳細で確認してください。絞り込んだ明細のCSVは「該当求人を一覧で見る」から出力できます。</p>
      <h3>選考記録の範囲</h3><p>選択月の前月末までの12か月に募集が終了した求人のうち、同条件の未経験者の選考が完了した記録を集計しています。試作用に募集ごとに1区分の選考結果を生成し、年代・性別とは独立に各段階の件数を設定しました。掲載期間の指定は、終了した求人では掲載日から終了日の前日までの日数に適用します。</p>
      <p>応募は求人ごとの延べ応募数です。面接、内定、入社はその応募のうち各段階に達した件数を数え、辞退もあるため内定と入社は分けています。過去にしか募集していない企業の実績もグラフに含みます。企業別の表には現在も募集している企業を表示します。業界別では過去だけ募集した企業も実績に含み、掲載企業数には現在募集中の企業を数えます。業界名を押すとその業界の企業を表示します。</p>
      <h3>グラフの読み方</h3><p>構成比は各グループが応募全体・入社全体に占める割合です。棒の長さは図ごとの最大値に合わせています。年代を選ぶと性別グラフが、性別を選ぶと年代グラフが変わります。両方を選ぶと、選考の内訳と企業別の実績に組み合わせが反映されます。もう一度押すと解除できます。</p>
      <p>企業別の入社割合は同グループの入社数 ÷ 応募数です。応募30件未満は試作上の基準で割合を非表示にし、応募0件は実績なしと表示します。母数、職種、本人の辞退などで差が出るため、属性による有利・不利や企業の採用方針は推定できません。</p>
      <h3>求人一覧とCSV</h3><p>求人一覧には地域、企業、職種、業界、募集区分と詳細条件を引き継ぎます。年代・性別は引き継ぎません。CSVには表示条件に合う全ページの企業別または業界別集計を出力します。</p></div>`,true)
  }
  function csv(){
    if(launch.state.compare)return launch.csv()
    const list=orderedCompanies()
    if(!list.length)return toast('該当するデータがありません。')
    const arr=[['区分','求人基準日','募集区分','業界','企業ID','企業名','企業数','求人件数','募集人数','研修あり','日勤','必須ライセンスの記載なし','年収下限中央値（万円）','過去の募集終了日範囲','実績の集計区分','延べ応募数','面接','内定','入社','入社割合','都道府県','市区町村','職種','技術','雇用形態','勤務形態','掲載期間'],
      ...list.map(x=>['架空のサンプル',dateAt(day),careerLabel(q),x.first.industry,bySector?'':x.id,bySector?'':firmName(x.id),x.employers,x.jobs,x.seats,x.trained,x.daytime,x.noCert,x.median,period(outcomes),label(),...x.counts,rateLabel(x),...['pref','city','role','skill','contract','work','age'].map(k=>data.name(k,filters[k])||'すべて')])]
    const body=arr.map(row=>row.map(x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
    const link=document.createElement('a')
    link.download='未経験参入_'+(bySector?'業界別_':'企業別_')+careerLabel(q)+'_'+month+'_サンプル.csv'
    link.href=URL.createObjectURL(new Blob(['\ufeff'+body],{type:'text/csv;charset=utf-8'}));link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),10000)
    toast(fmt(list.length)+(bySector?'業界':'社')+'の集計を出力しました。')
  }
  document.addEventListener('change',e=>{
    const k=e.target.dataset.niChange
    if(!k)return
    page=0
    if(k==='sort'){sort=e.target.value;return table()}
    q[k]=e.target.value
    compute()
    document.querySelector('[data-ni-change="'+k+'"]')?.focus({preventScroll:true})
  })
  document.addEventListener('click',e=>{
    const t=e.target.closest('[data-ni]')
    if(!t)return
    const {ni:k,key:v}=t.dataset
    const refocus=()=>document.querySelector('[data-ni="'+k+'"][data-key="'+v+'"]')?.focus({preventScroll:true})
    if(k==='how')return how()
    if(k==='reset')return document.querySelector('#filters [data-jf="reset"]').click()
    if(k==='track'){
      age=sex=-1;selected=''
      launch.switchTrack(v);return refocus()
    }
    if(k==='group'){
      bySector=v==='sector';page=0;renderHistory()
      return refocus()
    }
    if(k==='sectorFirms'){
      bySector=false;setSector(v)
      return el('ni-employers').scrollIntoView({block:'start'})
    }
    if(Object.keys(launch.state.filters).length&&['sectorJobs','jobs','roleJobs'].includes(k))return openJobs({name:careerLabel(q),list:rows.filter(j=>!v||j[({jobs:'company',roleJobs:'role',sectorJobs:'industry'})[k]]===v)})
    if(k==='sectorJobs')return toJobs({...q,sector:v})
    if(k==='firm')return firm(v)
    if(k==='jobs'||k==='roleJobs')return toJobs({...q},v?{[k==='jobs'?'company':'role']:v}:{})
    if(k==='role'){
      selected=v;prep();refocus()
      if(window.innerWidth<780)document.querySelector('.ni-prepare')?.scrollIntoView({block:'start'})
      return
    }
    if(k==='previous'||k==='next'){
      page+=k==='next'?1:-1;table()
      return el('ni-employers').scrollIntoView({block:'start'})
    }
    if(k==='display')display=v
    if(k==='age')age=age===+v?-1:+v
    if(k==='sex')sex=sex===+v?-1:+v
    if(k==='clear')age=sex=-1
    page=0;renderHistory();refocus()
  })
  function fromListing(scope){
    if(q.track!==scope.track||q.mode!==scope.mode||q.sector!==scope.sector)reset(scope.track)
    const {path,...common}=scope
    if(path)paths.restore(path)
    q=common
  }
  const joined=new WeakMap()
  const enrichOnce=j=>{
    if(!joined.has(j))joined.set(j,joinEntry(enrich(j)))
    return joined.get(j)
  }
  return {reset,draw,csv,fromListing,languageRows:launch.languageRows,dispose:launch.dispose,start(tab,compare){if(tab>=1&&tab<=20&&Number.isInteger(tab))launch.state.tab=tab;launch.state.compare=compare},matching:items=>launch.matching(items.map(enrichOnce),q),count:items=>launch.count(items.map(enrichOnce),q)}
}
