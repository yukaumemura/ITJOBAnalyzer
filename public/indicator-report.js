import {safe as h} from './locations.js'
import {icon as I} from './icons.js'
import {skillGroups} from './skill-catalog.js'
import {catalog as licenses} from './license-catalog.js'
import {fmt,monthName} from './model.js'
import {encodeCSV} from './atlas.js'
import {guide} from './indicator-guide.js'
import {baseline,definitionsURL} from './indicator-sources.js'
import {formatValue,initialPicks,evaluate,prepare,surveyRows,groups} from './indicator-model.js'

const num=i=>String(i).padStart(2,'0')
const titles=['技術別の求人需要','地域別の求人と求職','月末の掲載状況','企業と業種の構成','応募条件と働き方']
const menus=['chart-bar','map-pin','calendar-days','building-2','briefcase-business']
const option=(key,name,current)=>'<option value="'+h(key)+'"'+(current===key?' selected':'')+'>'+h(name)+'</option>'
const field=(title,key,options)=>`<label>${title}<select data-index-pick="${key}">${options}</select></label>`
const link=(url,label)=>`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(label)}</a>`
const norm=s=>s.normalize('NFKC').toLowerCase().trim()
export function matchesIndicator(m,text){
 const term=norm(text).replace(/^(?:no\.?|#)\s*/,'')
 if(/^\d{1,2}$/.test(term))return m.no===Number(term)
 return norm(m.name+' '+m.description+' '+m.formula).includes(term)
}
const bar=p=>`<span class="ix-bar" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,p))}%"></i></span>`
const sourceFor=(m,c,source)=>m.official?[source.period,source.region+'・情報処理・通信技術者（常用計）',source.source,source.url,m.no===4?source.lastYear.url:'']:[c.month,c.caption,'サンプル求人・月末時点','','']
export function indicatorExport(list,c,source){
  const headers=['№','指標名','値','単位','計算の内訳','説明','算出方法','対象月','集計範囲','出典','URL','前年URL']
  return encodeCSV([headers,...list.map(m=>[num(m.no),m.name,m.value==null?m.reason:Number(m.value.toFixed(4)),m.unit,m.note,m.description,m.formula,...sourceFor(m,c,source)])])
}
const multiple=(a,b)=>b>0?(a/b).toFixed(2)+'倍':'算出不可'
function comparison(source){
  const {region,source:name,lastYear:prior,previous:prev,jobs,seekers}=source
  return `<div class="ix-context ix-gov"><strong>公的統計　${h(region)}　${monthName(source.period)}</strong>
  <p>情報処理・通信技術者の常用計（パートを含む）。画面の求人検索とは別の統計です。</p>
  <p>前年同月の有効求人数 ${fmt(prior.jobs)}人分、求職者 ${fmt(prior.seekers)}人。求人倍率は前年同月 ${multiple(prior.jobs,prior.seekers)}、当月 ${multiple(jobs,seekers)}です。</p>
  ${prev?.applicants!=null?`<p>前月の新規求人倍率は${multiple(prev.newJobs,prev.applicants)}です。</p>`:''}
  ${source.applicants==null?'<p>新規分（08〜10）は未収録です。</p>':''}
  <div class="ix-links">${link(source.url,name)}${link(prior.url,'前年同月')}${prev?link(prev.url,'前月'):''}${link(definitionsURL,'厚生労働省の定義')}</div></div>`
}
function offers(report){
 const [a,b]=report.privateSurvey
 return `<section class="ix-comparison"><h3>技術別の求人動向　<span>民間集計</span></h3>
  <p>Offers Jobs の募集中の正社員求人全体。各技術を必須または歓迎に挙げた件数で、地域別の集計ではありません。</p>
  <div class="ix-table"><table><thead><tr><th>技術</th><th>${monthName(a.date.slice(0,7))}</th><th>${monthName(b.date.slice(0,7))}</th><th>最新の割合</th><th>割合の差</th></tr></thead>
  <tbody>${surveyRows(report.privateSurvey).map(x=>`<tr><th scope="row">${h(x.name)}</th><td>${x.old}件</td><td>${x.now}件</td><td>${bar(x.rate)}${x.rate.toFixed(2)}%</td><td>${x.change>0?'+':''}${x.change.toFixed(2)}pt</td></tr>`).join('')}</tbody></table></div>
  <p>${h(report.skillsNote)}</p><p>割合は技術名を挙げた求人件数を全求人件数で割った値です。pt は割合の差です。</p>
  <p>${monthName(b.date.slice(0,7))}のフルリモートは${b.remote}件（${(100*b.remote/b.total).toFixed(2)}%）。年収下限の中央値は${b.median}万円（${b.salaries}件）です。</p>
  <div class="ix-links">${[a,b].map(x=>link(x.url,'Offers Jobs　'+x.date+'（'+x.total+'件）')).join('')}</div></section>`
}
function weekly(report,reports){
 const {labor,summary,notes,checked}=report
 return `<div class="ix-context ix-gov"><strong>公開統計の週次レポート　${checked} 確認</strong>
  <p>${h(summary)}</p></div>
  ${reports.length>1?'<div class="ix-fields">'+field('過去のレポートを読む','edition',reports.map(x=>option(x.checked,x.checked+' 確認分',checked)).join(''))+'</div>':''}
  <h4>地域別のIT人材需給倍率</h4>
  <p class="ix-note">労働局の「情報処理・通信技術者」の常用計です。地域名を押すと出典を開けます。</p>
  <div class="ix-table"><table><thead><tr><th>地域</th><th>対象月</th><th>有効求人</th><th>有効求職者</th><th>前年同月</th><th>当月倍率</th></tr></thead>
  <tbody>${labor.map(x=>`<tr><th scope="row">${link(x.url,x.region)}</th><td>${monthName(x.period)}</td><td>${fmt(x.jobs)}人分</td><td>${fmt(x.seekers)}人</td><td>${link(x.lastYear.url,multiple(x.lastYear.jobs,x.lastYear.seekers))}</td><td><b>${multiple(x.jobs,x.seekers)}</b></td></tr>`).join('')}</tbody></table></div>
  <p class="ix-note">有効求人の募集人数 ÷ 有効求職者数。求職者1人に対する募集人数を表します。求人の増減と求職者の動きをあわせて確認してください。</p>
  <button class="textBtn" data-ix-jump="1">求人・求職の7指標を見る →</button>
  ${offers(report)}
  ${notes.map(n=>`<div class="ix-comparison"><h4>${h(n.title)}</h4><p>${h(n.body)}</p><div class="ix-links">${link(n.url,n.source)}</div></div>`).join('')}
  <p class="ix-note">各資料の対象月を基準に比較します。求人検索の条件は公開統計に反映されません。CSVには最新の確認分の公的指標と、検索条件に合うサンプル指標を収録します。</p>`
}
const skillOptions=(current,exclude)=>skillGroups.map(g=>'<optgroup label="'+h(g.title)+'">'+g.entries.filter(e=>e.id!==exclude).map(e=>option(e.id,e.name,current)).join('')+'</optgroup>').join('')
function controls(group,p,c,labor){
  if(group===0)return field('集計スキル A','first',skillOptions(p.first))+field('併記スキル B','second',skillOptions(p.second,p.first))
  if(group===1)return field('公的統計の対象地域','labor',labor.map(x=>option(x.code,x.region,p.labor)).join(''))
  if(group===3&&c.sectors.length)return field('掲載企業の業種','sector',c.sectors.map(([s,k])=>option(s,s+'（'+fmt(k)+'件）',p.sector)).join(''))
  if(group===4)return field('必須条件を調べるライセンス','license',licenses.map(x=>option(x.id,x.caption,p.license)).join(''))
  return ''
}
function row(m,open){
 const value=formatValue(m)
 return `<details class="ix-item" data-ix-row="${m.no}" ${open?'open':''}>
   <summary><span class="ix-n">${num(m.no)}</span><span class="ix-main"><strong>${h(m.name)}</strong><small>${h(m.note)}</small></span>
     <span class="ix-value${m.value==null?' ix-na':''}">${h(value)}${m.unit==='％'&&![3,4].includes(m.no)&&m.value!=null?bar(m.value):''}</span>
     ${I('chevron-down',17)}</summary>
   <div class="ix-help"><p>${h(m.description)}</p><div><b>算出方法</b>${h(m.formula)}</div>
   ${m.reason==='算出不可'?'<small>比較対象がない場合、または分母が0の場合は算出できません。</small>':''}
   ${m.no===5?'<small>サンプルのAI・機械学習、生成AIなどの関連案件が対象です。下限不明は除きます。</small>':''}</div></details>`
}
export function showIndicators({data,scope,filters,context,modal,enrich,companies=[],initial=0}){
 const picks=initialPicks(filters)
 let reports=[baseline],edition='',status='週次レポートを確認中…'
 const latest=()=>reports[0]
 const source=()=>latest().labor.find(x=>x.code===picks.labor)
 const startWeekly=initial==='weekly'
 if(startWeekly)initial=0
 let group=initial?Math.max(0,groups.findIndex(([,ids])=>ids.includes(initial))):0
 if(startWeekly)group=5
 let expand=false
 const opened=new Set(initial?[initial]:[])
 const dialog=document.querySelector('#dialog')
 modal('25指標の見方と計算式',`<div class="ix"><aside class="ix-nav">
   <label>${I('search',17)}<input type="search" placeholder="指標名・番号を検索" aria-label="指標名・番号を検索"></label>
   <div role="group" aria-label="指標の分類"><button type="button" data-ix-group="5">${I('calendar-days',17)}週次レポート</button>${groups.map(([name],i)=>`<button type="button" data-ix-group="${i}">${I(menus[i],17)}${name}</button>`).join('')}</div>
   <button type="button" class="ix-export">${I('download',16)}25指標をCSV出力</button></aside>
   <div class="ix-body" tabindex="0" aria-label="指標の一覧"><div class="ix-title"><h3></h3><button type="button" class="textBtn" data-ix-expand></button></div>
   <div class="ix-content"></div></div></div>`,true)
 dialog.classList.add('ix-dialog')
 const root=dialog.querySelector('.ix'),panel=root.querySelector('.ix-body'),body=root.querySelector('.ix-content')
 const search=root.querySelector('input'),toggle=root.querySelector('[data-ix-expand]')
 let c,list
 function recalc(){
   const subset=x=>picks.company?x?.filter(j=>j.company===picks.company):x
   c=prepare({...scope,rows:subset(scope.rows),prev:subset(scope.prev),year:subset(scope.year),national:subset(scope.national)},enrich)
   c.caption=picks.company?context.replace(/^企業比較 ／ .*? ／ /,'企業比較 ／ '+data.name('company',picks.company)+' ／ '):context
   if(!c.sectors.some(([key])=>key===picks.sector))picks.sector=c.sectors[0]?.[0]||''
   list=evaluate(c,picks,latest().labor)
 }
 function paint(reset=false){
   const term=norm(search.value)
   const week=!term&&group===5
   const tabs=week?[]:term?groups.map(([,ids],i)=>[i,ids.filter(id=>{
      const m=guide[id-1]
      return matchesIndicator(m,term)
   })]).filter(([,ids])=>ids.length):[[group,groups[group][1]]]
   root.querySelectorAll('[data-ix-group]').forEach(b=>b.setAttribute('aria-pressed',String(!term&&Number(b.dataset.ixGroup)===group)))
   panel.querySelector('h3').textContent=week?'地域とスキルの求人動向':term?'検索結果　'+tabs.reduce((s,[,ids])=>s+ids.length,0)+'指標':titles[group]
   toggle.textContent=expand?'説明を閉じる':'説明をすべて表示'
   toggle.hidden=!tabs.length
   if(week){
     body.innerHTML=(status?'<p class="ix-note">'+status+'</p>':'')+weekly(reports.find(x=>x.checked===edition)||latest(),reports)
     if(reset)panel.scrollTop=0
     return
   }
   const withSample=tabs.some(([i])=>i!==1)
   const firmSelector=companies.length?`<div class="ix-fields">${field('比較対象','company',option('','選択企業の合計',picks.company)+companies.map(id=>option(id,data.name('company',id),picks.company)).join(''))}</div>`:''
   body.innerHTML=(withSample?`<div class="ix-context"><strong><span>サンプル</span>${monthName(scope.month)}末　${c.missing?'未収録':fmt(c.rows.length)+'件'}</strong><p>${h(c.caption)}</p></div>${firmSelector}`:'')+tabs.map(([i,ids])=>{
     const choices=controls(i,picks,c,latest().labor)
     return (term?'<h4>'+titles[i]+'</h4>':'')+(choices?'<div class="ix-fields">'+choices+'</div>':'')+
     (i===1?comparison(source()):'')+
     (i===0?'<p class="ix-note">Aを含む求人の割合と増減、AとBが同時に登場する割合を表示します。</p>':'')+
     '<div class="ix-items">'+ids.map(id=>row(list[id-1],expand||opened.has(id))).join('')+'</div>'+
     (i===3&&c.top.length?`<section class="ix-leaders"><h4>求人件数の上位企業</h4>${c.top.map(([id,v])=>`<div><span>${h(data.name('company',id))}</span>${bar(100*v/c.top[0][1])}<b>${fmt(v)}件</b></div>`).join('')}</section>`:'')+
     (i===0&&!term?offers(latest()):'')
   }).join('')+
   (!tabs.length?'<p>一致する指標がありません。別の名前や番号で検索してください。</p>':'')+
   (withSample?'<p class="ix-note">サンプルの出典は画面と同じ架空の求人票です。企業・勤務地などの適用済み条件で集計します。各行を開くと、説明と計算式を確認できます。</p>':'')+
   (tabs.some(([i])=>i===1||i===0&&!term)?'<p class="ix-note">公開データの確認日　'+latest().checked+'　各資料の対象月をご確認ください。'+status+'</p>':'')
   if(reset)panel.scrollTop=0
 }
 recalc()
 paint(true)
 function reveal(){
   const item=body.querySelector('[data-ix-row="'+initial+'"]')
   if(item)panel.scrollTop+=item.getBoundingClientRect().top-panel.getBoundingClientRect().top-70
 }
 if(initial)reveal()
 fetch('/api/market-report',{cache:'no-store',signal:AbortSignal.timeout(8000)}).then(async res=>{
    if(!res.ok)throw Error()
    const result=await res.json()
    if(!result.reports?.length)throw Error()
    reports=result.reports
    status=''
    if(!root.isConnected)return
    if(!source())picks.labor='23'
    list=evaluate(c,picks,latest().labor)
 }).catch(()=>{status=' 最新版を取得できないため、初回の確認分を表示しています。'}).finally(()=>{
    if(!root.isConnected)return
    if(group===5||group===1||group===0||search.value){
      const pos=panel.scrollTop
      const key=document.activeElement?.dataset?.indexPick
      paint()
      panel.scrollTop=pos
      if(key)root.querySelector('[data-index-pick="'+key+'"]')?.focus({preventScroll:true})
    }
 })
 root.addEventListener('toggle',e=>{
   const id=Number(e.target.dataset.ixRow)
   if(!id||!e.target.isConnected)return
   if(e.target.open)opened.add(id)
   else opened.delete(id)
 },true)
 root.addEventListener('change',e=>{
   const k=e.target.dataset.indexPick
   if(!k)return
   if(k==='edition'){edition=e.target.value;paint(true);return}
   const old=picks.first
   picks[k]=e.target.value
   if(k==='first'&&picks.first===picks.second)picks.second=old
   if(k==='company')recalc()
   else list=evaluate(c,picks,latest().labor)
   const offset=panel.scrollTop
   paint()
   panel.scrollTop=offset
   root.querySelector('[data-index-pick="'+k+'"]')?.focus({preventScroll:true})
 })
 search.oninput=()=>paint(true)
 root.onclick=e=>{
   const btn=e.target.closest('[data-ix-group],[data-ix-jump]')
   if(btn){group=Number(btn.dataset.ixGroup??btn.dataset.ixJump);search.value='';paint(true);root.querySelector('[data-ix-group=\"'+group+'\"]')?.scrollIntoView({block:'nearest',inline:'nearest'})}
 }
 toggle.onclick=()=>{expand=!expand;opened.clear();paint()}
 root.querySelector('.ix-export').onclick=()=>{
   const a=document.createElement('a')
   a.download='ITジョブアナライズ_25指標_'+scope.month+'.csv'
   a.href=URL.createObjectURL(new Blob([indicatorExport(list,c,source())],{type:'text/csv;charset=utf-8'}))
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 dialog.addEventListener('close',()=>{root.remove();dialog.classList.remove('ix-dialog')},{once:true})
}
