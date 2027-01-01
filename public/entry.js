import {jobCity} from './wards.js'
import {labelsFor,skillEntry,categories} from './skill-catalog.js'
import {credentialFacts,credentialNames,pathLabel} from './qualification-model.js'
import { icon as I } from './icons.js'
import { roles, dateAt, fmt, pct, skillById } from './model.js'
import {spokenText} from './spoken.js'
import {detailPairs} from './advanced.js'
import { routes, facets, joinEntry, roleRule, sectorRule, requirements,
  modeMatch, trackLabel, preferredCredentials, counts, listingSearch, summarizeEntry, entryColumns } from './entry-model.js'

const $ = selector => document.querySelector(selector)
const h = str => String(str??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(act,text,cls='',value='',extra='')=>`<button type="button" class="${cls}" data-ent="${act}" data-value="${h(value)}" ${extra}>${text}</button>`
const pressed = active=>`aria-pressed="${!!active}"`
const choices={jobs:'求人一覧',company:'企業別',city:'勤務地別',role:'職種別',industry:'業界別'}
const routeIcon={all:'briefcase-business',role:'user-round',industry:'building-2',both:'layers'}
const roleIcon=['server','monitor','network','chart-column','cpu','panels-top-left','laptop','list-checks']
const clause=(label,positive,unknown=false)=>`<span class="en-tag ${positive?'en-yes':unknown?'en-unknown':''}">${h(label)}</span>`
const number=(amount)=>`<b>${fmt(amount)}</b>件`
const PAGE=10

export function entrySummary(rows, trigger){
  const totals=counts(rows.map(joinEntry))
  return `<article class="card en-summary">
    <div><h2>${I('layers',20)}中途採用と未経験の応募条件</h2>
    <p>対象 ${fmt(rows.length)}件のうち、中途採用の明記あり ${fmt(totals.all)}件。各区分には重複があります。</p></div>
    <div class="en-summary-counts">${['role','industry','both'].map(k=>`<div><span>${routes[k]}</span>${number(totals[k])}</div>`).join('')}</div>
    ${trigger}
  </article>`
}
export function createEntry(data,{enrich,modal,toast,choose,redraw,openStatus}){
  let selectedTools=[]
  let track='mid',q={sector:''}, mode='role', view='jobs', checks=[], base=[], matches=[], day, month, page=0, pinned=[], sort='new', groups=[]
  const name=(type,key)=>data.name(type,key)
  const company=j=>name('company',j.company)
  const place=j=>name('pref',j.pref)+' '+jobCity(name,j)
  const theme=j=>j.title+'　'+company(j)+'　'+j.site
  const skillText=j=>j.skills.map(k=>skillById[k].name).join(' / ')
  const search=listingSearch(data,enrich)
  function reset(scope={}){
    q={siteId:scope.siteId||'',dept:scope.dept||'',sector:scope.sector||'',path:scope.path,daytime:!!scope.daytime,training:!!scope.training}
    track=scope.track||'mid'
    mode=scope.mode||'role';view='jobs';page=0;pinned=[];sort='new'
  }
  function detachScope(){
    q.siteId='';q.dept=''
  }
  function select(k,caption,options,val,icon){
    return `<label class="en-select">${icon?I(icon,17):''}<select aria-label="${caption}" data-en-select="${k}" class="${val&&k!=='sort'?'en-current':''}">${Object.entries(options).map(([id,label])=>`<option value="${h(id)}" ${id===val?'selected':''}>${h(label)}</option>`).join('')}</select>${I('chevron-down',15)}</label>`
  }
  function initial(d,empty=false){
    if(empty)return {track:'mid',mode:'role',sector:''}
    const {daytime,training,sector,...rest}=q
    if(sector)d.advanced.sector=[sector]
    if(daytime&&!d.checks.includes('day'))d.checks.push('day')
    if(training&&!d.checks.includes('training'))d.checks.push('training')
    const novice=d.checks.includes('novice')
    d.checks=d.checks.filter(k=>k!=='novice')
    return {...rest,track,mode:novice?(['industry','both'].includes(mode)?'both':'role'):mode}
  }
  function controls(o){
    const site=o.siteId?data.postings.find(j=>j.company===o.siteId.split('-')[0]&&enrich(j).siteId===o.siteId):null
    const scopeText=[o.siteId&&(site?enrich(site).site:'指定拠点'),o.dept].filter(Boolean).join(' / ')
    return `<div class="en-rail">
      <div class="en-rail-heading"><strong>採用区分</strong>${button('how',I('circle-question-mark',16)+'見方','textBtn')}</div>
      <div class="ni-segment" aria-label="採用区分">${button('track','中途','','mid',pressed(o.track==='mid'))}${button('track','新卒','','grad',pressed(o.track==='grad'))}</div>
      <div data-experience ${o.track==='grad'?'hidden':''}>${select('mode','経験条件',routes,o.mode,'user-round')}</div>
      ${o.path?button('removePath',I('badge-check',16)+'<span>'+h(pathLabel(o.path))+'</span>'+I('x',15),'token','','aria-label="ライセンスの絞り込みを解除"'):''}
      ${scopeText?button('allSites',h(scopeText)+I('x',15),'token','','aria-label="拠点と部署の指定を解除"'):''}
    </div>`
  }
  function extras(o){
    return `<div class="en-extra">${['noRequired','multi','paperwork'].map(k=>`<label class="jf-check"><input type="checkbox" data-en-check="${k}" ${o[k]?'checked':''}><span>${facets[k]}</span></label>`).join('')}</div>`
  }
  function edit(o,el,form){
    const {ent,value,enSelect,enCheck}=el.dataset
    if(enSelect){
      o[enSelect]=el.value
      el.classList.toggle('en-current',!!el.value)
    }else if(enCheck)o[enCheck]=el.checked
    else if(ent==='track'){
      o.track=value
      form.querySelector('[data-experience]').hidden=value==='grad'
      form.querySelectorAll('[data-ent="track"]').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.value===value)))
    }else if(ent==='removePath'){delete o.path;el.remove()}
    else if(ent==='allSites'){o.siteId=o.dept='';el.remove()}
    else return false
    return true
  }
  function setOptions(options){
    if(track!==options.track){view='jobs';pinned=[]}
    q={...options};track=q.track;mode=q.mode
  }
  function draw(result,m,root){
    setOptions(result.options)
    selectedTools=(result.filters.more?.skillIds||[]).map(id=>skillEntry.get(id)).filter(Boolean)
    ;({day,base,matches,checks}=result)
    month=m
    root.innerHTML='<section class="entry"><div id="en-main"></div></section>'
    refresh()
  }
  function refresh(){
    page=0
    const totals=counts(base)
    pinned=pinned.map(old=>matches.find(j=>j.id===old.id)).filter(Boolean)
    $('#live').textContent=`${track==='grad'?'新卒':routes[mode]}　${fmt(matches.length)}件`
    $('#en-main').innerHTML=(track==='grad'?`<p class="en-cap">${dateAt(day)} 時点の新卒募集です。対象の卒業時期や既卒の応募可否は各社に確認してください。</p>`:`<div class="en-label"><h2>${I('list-checks',20)}中途求人の経験条件別件数</h2><small>${dateAt(day)} 時点のサンプル</small></div>
      <div class="en-modes">${Object.keys(routes).map(key=>{
        const count=totals[key],rate=totals.all?count*100/totals.all:null
        return `<div class="card en-mode" ${key===mode?'aria-current="true"':''}><span>${I(routeIcon[key],18)}${routes[key]}</span><strong>${fmt(count)}<small>件</small></strong>
        <em>${key==='all'?'集計対象':pct(rate)}</em>
        <span class="en-track"><i style="width:${rate||0}%"></i></span></div>`
      }).join('')}</div>
      <p class="en-cap">割合は絞り込み後の中途求人に占める比率です。職種・業界の未経験可には両方可も含みます。中途採用の記載がない ${fmt(base.length-totals.all)}件は集計外です。</p>`)+`
      <article class="card en-list">
        <div class="en-results-head"><div class="en-choices">${Object.entries(choices).map(([k,v])=>button('view',v,'',k,pressed(view===k))).join('')}</div>
        <div id="en-pin"></div></div>
        <div id="en-results"></div>
      </article>
      <p class="en-note">${I('info',16)}<span>企業・求人・応募条件はすべて架空です。国籍別の採用確率は算出していません。支援の有無と、個別の就労可否は別に確認してください。</span></p>`
    renderRows()
  }
  function updatePin(){
    $('#en-pin').innerHTML=(pinned.length?button('unpin','選択を解除','textBtn'):'')+button('compare',I('columns-3',16)+`求人を比較（${pinned.length}/3）`,'secondary','',pinned.length>=2?'':'disabled title="求人を2〜3件選んでください"')
    document.querySelectorAll('[data-ent=pin]').forEach(el=>{
      const active=pinned.some(j=>j.id===el.dataset.value)
      el.setAttribute('aria-pressed',String(active))
      el.innerHTML=I(active?'check':'plus',15)+(active?'選択中':'比較に追加')
    })
  }
  function renderRows(){
    const listView=view==='jobs'
    if(listView)matches.sort((a,b)=>(sort==='pay'?b.salary-a.salary:sort==='first'?Number(b.minYears===0)-Number(a.minYears===0):0)||b.from-a.from||a.id.localeCompare(b.id))
    else groups=summarizeEntry(base,mode,view,track)
    const dataList=listView?matches:groups
    const pages=Math.max(1,Math.ceil(dataList.length/PAGE))
    page=Math.max(0,Math.min(page,pages-1))
    const visible=dataList.slice(PAGE*page,PAGE*(page+1))
    const firmCount=new Set(matches.map(j=>j.company)).size
    const countTitle=`<div class="en-count"><span>${track==='grad'?'新卒・未経験可':routes[mode]}</span> <b>${fmt(matches.length)}</b> 件 <small>／ ${fmt(firmCount)}社</small></div>`
    const sortControl=select('sort','求人の並び順',{new:'新着順',pay:'年収下限が高い順',first:'職種経験不問を優先'},sort,'list-filter')
    $('#en-results').innerHTML=`<div class="en-totals">${countTitle}${listView?sortControl:'<small>該当求人が多い順</small>'}</div>
      ${!visible.length?`<div class="empty">${I('search',24)}<b>この条件に合う求人はありません</b><button class="textBtn" data-act="reset">すべての条件をリセット</button></div>`:listView?visible.map(jobRow).join(''):summaryTable(visible)}
      ${pages>1?`<div class="en-pages">${button('page','前へ','secondary',-1,page===0?'disabled':'')}<span>${page+1} / ${fmt(pages)}</span>${button('page','次へ','secondary',1,page===pages-1?'disabled':'')}</div>`:''}`
    updatePin()
  }
  function jobRow(j){
    const flag=j.graduate||modeMatch(j,'both')
    const tools=selectedTools.filter(t=>!j.skills.includes(t.id)&&labelsFor(j)[t.kind]?.includes(t.name))
    const missing=q.path?credentialFacts(j,q.path.ids).missing:[]
    const facts=[roleRule(j),sectorRule(j)]
    const badges=flag?clause('職種・業界とも未経験可',true):clause(facts[0],j.minYears===0)+clause(facts[1],j.industryRule==='open',j.industryRule==='unknown')
    return `<section class="en-job">
      <div class="en-lead"><div class="en-symbol">${I(roleIcon[roles.indexOf(j.role)],21)}</div>
        <div><span class="en-firm">${h(company(j))}　·　${h(j.industry)}　·　${trackLabel(j)}</span>
        ${button('job',h(j.title),'en-title',j.id)}
        <p>${I('map-pin',15)}${h(place(j))}　${h(j.site)}</p>
        <p>${h(j.role)}　·　${h(j.contract)}　·　${h(j.shift)}</p></div>
      </div>
      <div class="en-work"><div class="en-badges">${badges}</div>
        <strong>最初の仕事</strong>　${h(j.starter)}
        <p>${I('book-open',15)}研修　${h(j.training)}　·　${h(skillById[j.primarySkill].name)}</p>
        ${tools.length?`<p>${I('layers',15)}${h(tools.map(t=>t.name).join('、'))}</p>`:''}
      </div>
      <div class="en-support"><p>${I('globe',16)}${h(spokenText(j,true))}</p>
        <small>多言語研修　${j.multi}</small><small>在留手続き　${j.paperwork}</small>
        <small>必須ライセンス　${h(requirements(j))}</small>
        <small>歓迎ライセンス　${h(preferredCredentials(j))}</small>
        ${missing.length?`<small class="qp-missing">追加で必要　${h(credentialNames(missing))}</small>`:''}
      </div>
      <div class="en-actions">${button('job','求人詳細','secondary',j.id,`aria-label="求人詳細　${h(theme(j))}　${j.id}"`)}
      ${button('pin','比較に追加','textBtn',j.id,`aria-label="${h(j.title)} ${j.id} を比較に追加または解除"`)}</div>
    </section>`
  }
  function summaryTable(list){
    const dimension={company:'企業',city:'勤務地',role:'職種',industry:'業界'}[view]
    return `<div class="en-group"><table><thead><tr><th>${dimension}</th><th>${track==='grad'?'新卒求人':'該当 / 中途'}</th><th>${track==='grad'?'研修ありの割合':'該当割合'}</th><th>研修あり</th><th>多言語研修</th><th>在留相談可</th></tr></thead>
    <tbody>${list.map(r=>{
      const label=view==='company'?company(r.first):view==='city'?name('pref',r.first.pref)+' '+name('city',r.first.city):r.key
      const ratio=track==='grad'?100*r.trained/r.all:r.rate
      return `<tr><td>${button('drill',h(label),'textBtn',r.key)}</td><td><b>${fmt(r.matched)}</b>${track==='grad'?'':' / '+fmt(r.all)}件</td><td><span class="en-meter"><span class="en-track"><i style="width:${ratio}%"></i></span>${pct(ratio)}</span></td><td>${fmt(r.trained)}件</td><td>${fmt(r.multilingual)}件</td><td>${fmt(r.advice)}件</td></tr>`
    }).join('')}</tbody></table></div>
    <p class="en-group-note">名前を選ぶとその${dimension}の求人を開きます。研修・相談の件数は該当求人の内訳です。分母が小さい場合は件数もご確認ください。</p>`
  }
  function parts(j){
    const labels=labelsFor(j)
    return [[j.contract==='派遣社員'?'派遣先':'勤務先',company(j)],['勤務地',place(j)+'　'+j.site],['部署・職種',j.dept+' / '+j.role],
      ['仕事内容',j.task],...entryColumns(j),...detailPairs(j),['月間残業',j.overtime==null?'未確認':j.overtime+'時間'],['必須ライセンス',requirements(j)],['歓迎ライセンス',preferredCredentials(j)],['記載の技術',skillText(j)],
      ...categories.slice(2).map(([key,label])=>[label,labels[key].join('、')||'記載なし']),
      ['雇用・勤務',j.contract+' / '+j.work+' / '+j.shift],['転居',j.transfer],['年収下限',fmt(j.salary)+'万円'],['募集人数',j.seats+'人'],['求人ID',j.id]]
  }
  let detailJob
  function detail(j,asOf=day){
    detailJob=j
    const questions=[]
    if(j.industryRule==='unknown')questions.push('同業界の経験は必要ですか？')
    if(j.training==='未確認')questions.push('最初の1か月は誰から業務を教わりますか？')
    if(j.language==='unknown')questions.push('手順書・会議・報告書では何語を使いますか？')
    if(j.paperwork==='未確認')questions.push('在留手続きについて相談できる窓口はありますか？')
    if(j.contract==='派遣社員')questions.push('派遣元の担当者と配属先の教育担当者は誰ですか？')
    if(!questions.length)questions.push('研修終了後、最初に一人で任される業務は何ですか？')
    modal(j.title,`<div class="en-detail"><p>${dateAt(asOf)} 時点　·　架空のサンプル</p>
      <dl>${parts(j).filter(([key,value])=>value!=='記載なし'||!categories.slice(2).some(([,label])=>label===key)).map(([key,value])=>`<dt>${h(key)}</dt><dd>${h(value)}</dd>`).join('')}</dl>
      <div class="en-tips"><b>応募前の確認例</b><ul>${questions.map(t=>`<li>${t}</li>`).join('')}</ul></div>
      <div class="actions"><a class="secondary" href="?company=${encodeURIComponent(j.company)}&amp;city=${encodeURIComponent(j.city)}&amp;tab=education">教育・研修制度</a>${button('status',I('building-2',16)+'この拠点の企業ステータス','primary',j.id)}</div></div>`,true)
  }
  function compare(){
    if(pinned.length<2)return
    const details=pinned.map(parts)
    const compareKeys=['募集区分','勤務先','勤務地','部署・職種','職種経験','業界経験','最初に任される仕事','必要な基礎知識','研修・教育','語学','ビジネスチャットツール','多言語研修','在留手続きの相談','必須ライセンス','歓迎ライセンス','記載の技術','主な担当工程','契約・商流','月間残業','通勤条件（例）','OS','データベース（DBMS）','雇用・勤務','年収下限','求人ID']
    modal('未経験からの求人比較',`<div class="en-comparison"><p class="en-cap">${dateAt(day)} 時点のサンプル　·　違いのある項目を青色で表示</p><div class="en-group"><table>
      <thead><tr><th>項目</th>${pinned.map(j=>`<th>${h(j.title)}</th>`).join('')}</tr></thead>
      <tbody>${compareKeys.map(k=>{
        const values=details.map(p=>p.find(([key])=>key===k||(k==='勤務先'&&key==='派遣先'))[1])
        return `<tr class="${new Set(values).size>1?'different':''}"><th>${k}</th>${values.map(v=>`<td>${h(v)}</td>`).join('')}</tr>`
      }).join('')}</tbody></table></div></div>`,true)
    $('#dialog').classList.add('en-wide')
  }
  function how(){
    modal('未経験求人の見方',`<div class="guide">
    <div class="notice">すべて架空の求人です。応募者の国籍は使用せず、どなたでも同じ条件で探せます。</div>
    <h3>経験条件の読み分け</h3>
    <p>職種未経験可はその仕事の実務経験が不問の求人です。業界未経験可は別の業界から移れる求人で、職種の経験年数が必要なケースもあります。両方の経験がない場合は「どちらも未経験可」を選びます。</p>
    <h3>件数の分母</h3><p>集計月末に募集中で、指定条件に合い、選択した新卒または中途採用が明記された求人をIDごとに数えます。未確認は「可」に含めません。募集人数と求人件数は別に扱います。</p>
    <h3>語学の使用場面と多言語研修</h3><p>業務で使う言語と、研修資料の言語や通訳の有無は別々に確認できます。在留手続きの相談可は窓口があるという意味です。個別の就労可否や手続きの結果、採用の見込みは判定しません。</p>
    <h3>比較とCSV</h3><p>求人一覧から2〜3件を選んで比較できます。条件から外れた求人は比較から除きます。CSV出力には現在の条件に一致する全求人の明細が入ります。</p></div>`,true)
  }
  function csv(){
    if(!matches.length)return toast('条件に合う求人がありません。')
    const values=matches.map(j=>['サンプル',dateAt(day),j.title,j.company,j.city,j.siteId,...parts(j).map(([,v])=>v)])
    values.unshift(['区分','基準日','求人名','企業ID','市区町村コード','拠点ID','勤務先（派遣は派遣先）',...parts(matches[0]).slice(1).map(([key])=>key)])
    const body=values.map(row=>row.map(v=>'"'+String(v).replace(/^([=+@\-\t\r])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')
    const link=document.createElement('a')
    link.download='求人一覧_未経験向け_'+(track==='grad'?'新卒':'中途')+'_サンプル_'+month+'.csv'
    link.href=URL.createObjectURL(new Blob(['\uFEFF'+body],{type:'text/csv;charset=utf-8'}))
    document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),15000)
    toast(fmt(matches.length)+'件の求人明細を出力しました。')
  }
  document.addEventListener('change',e=>{
    if(e.target.dataset.enSelect==='sort'){sort=e.target.value;page=0;renderRows()}
  })
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-ent]')
    if(!el)return
    const {ent,value}=el.dataset
    const target=()=>matches.find(j=>j.id===value)
    if(ent==='how')return how()
    if(ent==='view'){view=value;refresh();$('[data-ent="view"][data-value="'+view+'"]').focus({preventScroll:true});return}
    if(ent==='drill'){
      const k=view;view='jobs'
      if(k==='industry'){q.sector=value;redraw()}
      else choose(k,value)
      $('.entry').scrollIntoView({block:'start'})
      return
    }
    if(ent==='job')return detail(target())
    if(ent==='status'&&detailJob?.id===value)return openStatus(detailJob)
    if(ent==='pin'){
      if(el.getAttribute('aria-pressed')==='true')pinned=pinned.filter(j=>j.id!==value)
      else if(pinned.length<3)pinned.push(target())
      else return toast('比較できる求人は3件までです。選択中の求人を解除してください。')
      return updatePin()
    }
    if(ent==='unpin'){pinned=[];return updatePin()}
    if(ent==='compare')return compare()
    if(ent==='page'){page+=Number(value);renderRows();$('.en-list').scrollIntoView({block:'start'})}
  })
  return {initial,setOptions,controls,extras,edit,search,draw,reset,detachScope,csv,detail,analysisScope:()=>({track,mode:mode==='both'?'both':'role',sector:q.sector,path:q.path&&{...q.path,daytime:checks.includes('day'),training:checks.includes('training')}})}
}
