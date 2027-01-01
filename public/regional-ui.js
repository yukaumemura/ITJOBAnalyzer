import {modes,commutes,levels,grades,summaryFor,segments,average,negotiate,introduction,regionalMetrics,localStrengths} from './regional-model.js'
const escapeHTML=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const fmtN=(v,unit='',digits=0)=>Number.isFinite(v)?v.toLocaleString('ja-JP',{minimumFractionDigits:digits,maximumFractionDigits:digits})+unit:'—'
const signed=(v,u='',d=0)=>Number.isFinite(v)?(v>0?'+':'')+fmtN(v,u,d):'—'
const money=v=>fmtN(v,'円')
const yen=v=>fmtN(v,'万円',1)
const share=v=>fmtN(v,'%',1)
const ratioText=v=>fmtN(v,'倍',2)
const roles=['エンジニア視点','派遣営業視点','企業人事視点']
const views=['市区町村ランキング','技術・単価推移','商流・健全度','未経験・資格ROI','勤務形態比率']
const control=(key,text,css='',args='')=>`<button type="button" class="rg-btn ${css}" data-rg="${key}" ${args}>${escapeHTML(text)}</button>`
const buttons=(key,items,active)=>items.map((t,i)=>control(key,t,'',`data-index="${i}" aria-pressed="${i===active}"`)).join('')
const selectBox=(caption,name,items,active)=>`<label>${caption}<select data-filter="${name}">${items.map((v,i)=>`<option value="${i}"${active===i?' selected':''}>${v}</option>`).join('')}</select></label>`
const tile=(name,value,tip)=>`<div><span>${name}</span><strong>${value}</strong><small>${tip}</small></div>`
const blank=msg=>`<p class="rg-blank">${msg}</p>`
const tip=msg=>`<p class="rg-tip">${msg}</p>`
const gridTable=(headers,body)=>`<div class="rg-scroll" tabindex="0"><table><thead><tr>${headers.map(n=>`<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`
const muted=['#007c70','#2d71a4','#8a63a7','#cd8334','#b85f51','#a5b5be']
const panel=(title,body)=>`<article class="rg-panel"><h3>${title}</h3>${body}</article>`
function shares(rows,by,labels,colours=muted){
 const groups=new Map(segments(rows,by))
 const counts=labels.map((k,i)=>({k,n:groups.get(k)?.length||0,color:colours[i]}))
 return `<div class="rg-bar" aria-hidden="true">${counts.filter(x=>x.n).map(x=>`<i style="background:${x.color};flex:${x.n}" title="${x.k} ${x.n}件"></i>`).join('')}</div>`+
 counts.map(x=>`<div class="rg-rate"><i style="background:${x.color}"></i>${x.k}<span>${fmtN(x.n,'件')}</span><b>${share(100*x.n/rows.length)}</b></div>`).join('')
}
function badges(moves){
 return moves.map(t=>`<li><strong>${escapeHTML(t.name)}</strong><span>${fmtN(t.p)}件 → ${fmtN(t.n)}件</span><b class="${t.delta>0?'rg-rise':'rg-fall'}">${t.p?signed(t.pct,'%',1):'新規'}</b></li>`).join('')||'<li>該当なし</li>'
}
function trends(m){
 return panel('求人数と平均案件単価',`<div class="rg-plot"><canvas aria-label="直近6か月の求人数と平均案件単価" role="img"></canvas></div>`+
 `<details><summary>月ごとの数値を確認</summary>${gridTable(['集計月','求人数','平均単価／月'],m.history.map(x=>`<tr><th>${x.month}</th><td>${fmtN(x.n,'件')}</td><td>${yen(x.unit)}</td></tr>`).join(''))}</details>`)+
 panel('注目スキルの前月比',tip('同じ求人はスキルごとに1件。増減件数の大きい順です。')+
 `<h4>急上昇</h4><ul>${badges(m.up)}</ul><h4>減少</h4><ul>${badges(m.down)}</ul>`)
}
function lineChart(canvas,history){
 if(!globalThis.Chart){canvas.parentElement.hidden=true;canvas.parentElement.nextElementSibling.open=true;return}
 const axis=(position,title,grid)=>({position,beginAtZero:true,title:{display:true,text:title},grid:{drawOnChartArea:grid},ticks:{maxTicksLimit:5,precision:0}})
 return new globalThis.Chart(canvas,{type:'line',data:{labels:history.map(t=>t.month.slice(2).replace('-','/')),datasets:[
    {label:'求人数（件）',data:history.map(t=>t.n),yAxisID:'jobs',borderColor:muted[0],backgroundColor:muted[0],pointRadius:3},
    {label:'平均単価（万円/月）',data:history.map(t=>t.unit==null?null:+t.unit.toFixed(1)),yAxisID:'rate',borderColor:muted[1],backgroundColor:muted[1],pointStyle:'rect',borderDash:[6,4],pointRadius:4}
 ]},options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},plugins:{legend:{position:'bottom',labels:{usePointStyle:true,boxWidth:9,padding:16}}},scales:{jobs:axis('left','件',true),rate:axis('right','万円/月',false),x:{grid:{display:false}}}}})
}
function environment(m){
 const groups=new Map(segments(m.rows,'depth'))
 const rows=[...levels,'自社開発','未確認'].map(name=>{
   const jobs=groups.get(name)||[]
   return {name,n:jobs.length,unit:average(jobs,'unit')}
 })
 const max=Math.max(1,...rows.map(x=>x.unit||0))
 return panel('商流別の求人数と平均単価',gridTable(['商流','分布','平均単価／月'],rows.map(x=>
   `<tr><th>${x.name}</th><td>${fmtN(x.n,'件')}<small>${share(100*x.n/m.rows.length)}</small></td><td><b>${yen(x.unit)}</b><i class="rg-line" style="width:${100*x.unit/max}%"></i></td></tr>`).join(''))+tip('求人ごとに月額を平均。元請けのサンプルを直請けと1次に分け、自社開発・未確認は別掲しています。'))+
 panel('開発環境の健全度',shares(m.rows,'grade',[...grades,'未判定'])+
 tip('Sが最も高い試算です。障害の発生確率や企業評価を表すものではありません。')+
 `<details><summary>スコアの計算方法</summary>${tip('100点から、月間残業1時間につき1点（最大45点）、商流の深さ1段ごとに8点、常時募集で13点、開発・運用ツールが4件に満たない場合は不足1件につき4点を引きます。CI、IaC、コンテナ、監視、ソース管理を対象に重複を除外。Sは85点以上、Aは70点以上、Bは55点以上、Cは40点以上、Dは40点未満。残業時間または商流段階が不明な求人は未判定です。')}</details>`)
}
function route(m){
 const e=m.entry
 if(!e.n)return blank('この条件に合う未経験可の求人はありません。対象地域やスキルを広げてください。')
 const steps=segments(m.rows.filter(j=>j.starter),'phase').slice(0,4)
 return panel('未経験からの参入ルート',`<div class="rg-feature">${escapeHTML(e.phase)}</div>`+
 tip(`未経験可の${fmtN(e.n,'件')}で、主な担当工程として最も多いのは${escapeHTML(e.phase)}（${fmtN(e.count,'件')}）です。まずこの工程を扱う求人を比較し、必須条件と研修の有無を確認しましょう。`)+
 steps.map(([k,v],i)=>`<div class="rg-step"><span>${i+1}</span>${escapeHTML(k)}<b>${fmtN(v.length,'件')}</b></div>`).join('')+control('entry','未経験可の求人を見る','solid'))+
 panel('資格別の求人・時給差',e.cert?`<div class="rg-feature">${escapeHTML(e.cert)}</div>`+
 tip(`未経験可のうち必須・歓迎に記載がある求人は${e.mentions}件、記載がない求人は${e.other}件です。`)+
 `<div class="rg-tiles">${tile('記載ありの時給差',signed(e.effect,'円'),'記載なしとの比較')+tile('応募候補の倍率',ratioText(e.multiplier),e.base+'件 → '+e.n+'件')}</div>`+
 tip('他の条件はすべて満たすと仮定し、この資格が必須の求人だけを加えた場合です。時給差は求人群の比較であり、取得による昇給や内定を保証しません。比較対象がない場合は「—」です。'):blank('未経験可の求人に資格の記載がありません。'))
}
function distribution(m){
 const rows=m.rows
 const all=rows.length
 return panel('勤務形態比率',shares(rows,'mode',[...modes.slice(1),'出社（その他）'])+tip('一部リモートはハイブリッド、出社のうち派遣・SESは客先常駐に分類。'))+
 panel('通勤条件',`<div class="rg-tiles">${tile('駅徒歩10分以内',share(100*rows.filter(j=>j.walk>0&&j.walk<=10).length/all),'最寄り駅からの時間')+tile('車通勤・駐車場あり',share(100*rows.filter(j=>j.car).length/all),'両方を満たす求人')}</div>`+tip('全対象求人が分母です。フルリモートはどちらの通勤条件にも含めません。'))
}
export const freshRegionState=()=>({mode:0,commute:0,role:0,view:0,offer:3000,own:'',offset:0,query:'',leads:[]})
export function mountRegional({root,top,body,series,month,region,conditions='',state,change,openJobs,modal,toast,storage,jump,national}){
 const s=state,m=regionalMetrics(series,month),scope=region+'　'+month.replace('-','年')+'月'
 const where=[conditions,modes[s.mode],commutes[s.commute]].filter(v=>v&&v!=='すべて').join(' ／ ')||'全条件'
 const key='regional-prospects-v1'
 const firms=segments(m.rows,'company').map(([k])=>k).sort((a,b)=>a.localeCompare(b,'ja'))
 if(!firms.includes(s.own))s.own=''
 if(!s.loaded){
   try{
    const saved=JSON.parse(storage?.getItem(key)||'[]')
    if(Array.isArray(saved))s.leads=saved.filter(x=>x&&typeof x.area==='string'&&Array.isArray(x.firms))
   }catch{}
   s.loaded=true
 }
 let chart,page=0
 const controller=new AbortController(),signal=controller.signal
 function save(list){
   s.leads=list
   try{if(!storage)throw Error();storage.setItem(key,JSON.stringify(list));return true}catch{return false}
 }
 function kpis(){
   const t=s.own?summaryFor(m.rows,s.own):m.totals
   const gap=negotiate(s.offer,Math.round(t.benchmark))
   const basic=s.role===0?tile('適正時給の目安',money(t.hour),'年収下限から換算')+tile('年収相場',yen(t.annual),'提示下限の平均')+tile('リモート可',share(t.remote),'フル・一部を含む')+tile('平均残業',fmtN(t.overtime,'時間',1),'月間・判明分'):
     s.role===1?tile('人材需給倍率',ratioText(t.ratio),'募集人数 ÷ 想定求職者数')+tile('平均派遣単価',yen(t.dispatch),'月額・派遣とSES')+tile('常時募集企業数',fmtN(t.continuous,'社'),'掲載予定90日以上')+tile('募集人数',fmtN(t.demand,'人'),'求人票の募集枠合計'):
     tile('地域の時給相場',money(t.benchmark),s.own?'自社を除く':'全社平均')+tile('提示時給',money(s.offer),'シミュレーションで変更')+tile('相場との差',signed(gap?.difference,'円'),gap? signed(gap.percentage,'%',1):'比較なし')+tile('競合募集件数',fmtN(t.competitors,'件'),s.own?'自社の求人を除く':'比較元企業を選択')
   return `<div class="rg-tiles">${basic}</div>`+
    (s.role===2?`<div class="rg-hr"><label>比較元企業<select data-filter="own"><option value="">企業を選択</option>${firms.map(n=>`<option${n===s.own?' selected':''}>${escapeHTML(n)}</option>`).join('')}</select></label><b class="${gap?.difference<0?'rg-warning':''}">${!gap?'比較対象なし':gap.difference<0?'注意　地域相場を'+money(-gap.difference)+'下回っています。':'提示時給は地域相場以上です。'}</b>${control('simulate','採用単価シミュレーション','solid')}</div>`:'')
 }
 function header(){
   top.innerHTML=`<div class="rg-heading"><h2>${escapeHTML(region)}<small>${month.replace('-','年')}月　架空求人 ${fmtN(m.rows.length,'件')}</small></h2><div class="rg-modes" role="group" aria-label="ユーザー視点">${buttons('role',roles,s.role)}</div></div>
   <div class="rg-filter">${selectBox('勤務形態','mode',modes,s.mode)}${selectBox('通勤条件','commute',commutes,s.commute)}
   ${s.mode||s.commute?control('reset','2条件を解除','link'):''}
   <div class="rg-tools">${s.role===1?control('leads','開拓リスト（'+s.leads.length+'）'):''}${control('report','単価交渉・市場相場レポート出力','solid',m.rows.length?'':'disabled')}</div></div>
   ${kpis()}<div class="rg-bottom"><details><summary>試算の前提</summary>${tip('現在の地域・検索条件で集計したサンプルです。時給は提示年収下限÷年1,920時間。派遣単価は給与と区別した月間の請求額です。想定求職者数・閲覧数は求人別の架空値です。倍率が高いほど人材に対する募集枠が多い想定です。視点の変更で閲覧権限は変わりません。')}</details>
   <div>${control('navigate','地域別アクション','link','data-index="0"')}${control('navigate','技術・単価推移','link','data-index="1"')}${control('navigate','商流・健全度','link','data-index="2"')}${control('navigate','未経験・資格ROI','link','data-index="3"')}${control('navigate','勤務形態比率','link','data-index="4"')}</div></div>`
 }
 function areaRows(){
   const list=m.areas.filter(x=>x.name.includes(s.query.trim()))
   const index=Math.max(0,Math.min(s.offset,Math.floor((list.length-1)/6)*6))
   s.offset=index
   if(!list.length)return blank('該当する市区町村はありません。')
   const labels=[['時給目安','リモート可'],['需給倍率','平均派遣単価'],['地域時給','競合募集件数']][s.role]
   const body=list.slice(index,index+6).map(item=>{
     const i=m.areas.indexOf(item),t=summaryFor(item.list,s.own)
     const action=(key,title)=>control(key,title,'',`data-index="${i}"`)
     const actions=s.role===0?action('jobs','条件に合う求人を見る'):s.role===1?
       action('add',s.leads.some(x=>x.area===item.name)?'開拓リストに追加済み':'新規開拓リストに追加')+action('intro','案件紹介文を生成'):action('simulate','採用単価シミュレーション')
     const rates=[[money(t.hour),share(t.remote)],[ratioText(t.ratio),yen(t.dispatch)],[money(t.benchmark),fmtN(t.competitors,'件')]][s.role]
     return `<tr><th><span class="rg-pos">${i+1}</span>${escapeHTML(item.name)}</th><td>${fmtN(t.n,'件')}</td><td data-label="${labels[0]}">${rates[0]}</td><td data-label="${labels[1]}">${rates[1]}</td><td><div class="rg-row-actions">${actions}</div></td></tr>`
   }).join('')
   return gridTable(['市区町村','求人件数',...labels,'アクション'],body)+`<div class="rg-page">${index+1}〜${Math.min(list.length,index+6)} / ${list.length} 地域 ${control('prev','前へ','',index?'':'disabled')}${control('next','次へ','',index+6>=list.length?'disabled':'')}</div>`
 }
 function deck(){
   chart?.destroy();chart=null
   const table=`<div class="rg-table"><div class="rg-heading"><h3>市区町村ランキング</h3><input type="search" data-find placeholder="市区町村を絞り込む" aria-label="ランキングの市区町村を絞り込む" value="${escapeHTML(s.query)}"></div><div data-rows>${areaRows()}</div></div>`
   body.innerHTML=`<div class="rg-heading"><h2>地域別の分析とアクション<small>${escapeHTML(scope)}</small></h2></div><div class="rg-nav" role="group" aria-label="地域別の分析">${buttons('view',views,s.view)}</div>`+
    (!m.rows.length?blank('条件に合う求人がありません。勤務形態・通勤条件などを変更してください。'):s.view===0?table:`<div class="rg-panels">${[null,trends,environment,route,distribution][s.view](m)}</div>`)
   const canvas=body.querySelector('canvas')
   if(canvas)chart=lineChart(canvas,m.history)
 }
 function show(title,content){
   modal(title,'<div class="rg rg-modal">'+content+'</div>',true)
   return document.querySelector('dialog[open] .rg-modal')
 }
 function report(){
   const t=m.totals
   const strengths=national?localStrengths(m.rows,national()):[]
   const box=show('クライアント提出用・市場相場サマリー',`<article class="rg-print">
     <div class="rg-heading"><strong>ITジョブアナライズ　市場相場サマリー</strong><span>試算用サンプル</span></div><h2>${escapeHTML(scope)}</h2>
     <p>適用条件　${escapeHTML(where)}</p><div class="rg-tiles">${tile('平均時給',money(t.hour),'年収下限から換算')+tile('人材需給倍率',ratioText(t.ratio),'募集 '+t.demand+'人 ／ 想定 '+t.supply+'人')+tile('平均派遣単価',yen(t.dispatch),'1か月分')+tile('求人件数',fmtN(t.n,'件'),t.companies+'社')}</div>
     <h3>地域で募集の多いスキル</h3>${gridTable(['スキル','求人件数','地域内の比率','該当求人の平均時給','前月比'],m.top.map(x=>`<tr><th>${escapeHTML(x.name)}</th><td>${x.n}件</td><td>${share(100*x.n/t.n)}</td><td>${money(average(m.rows.filter(j=>j.tech.includes(x.name)),'hour'))}</td><td>${x.p?signed(x.pct,'%',1):'新規'}</td></tr>`).join(''))}
     <h3>特化スキル</h3>${tip(strengths.map(k=>escapeHTML(k.skill)+'　'+k.n+'件・全国比 '+ratioText(k.relative)).join('　／　')||'全国比が高く、2件以上の募集がある技術はありません。')}
     ${tip('全国比は対象求人での出現率を、同月・同じ勤務形態と通勤条件の全国求人での出現率で割った値です。全国側はほかの検索条件を含みません。')}
     <h3>単価交渉の参考</h3>${tip('リモート可 '+share(t.remote)+'　月平均残業 '+fmtN(t.overtime,'時間',1)+'　常時募集 '+t.continuous+'社')}
     ${tip('出典　ITジョブアナライズの架空求人と想定求職者数。実勢相場ではありません。時給は年収下限÷年1,920時間、需給倍率は募集人数÷想定求職者数。求人1件につき各技術を1回計上。派遣単価は派遣・SESの月額請求額です。')}</article>
     <div class="rg-page">${control('print','印刷・PDF保存','solid')}</div>`)
   box.querySelector('[data-rg=print]').onclick=()=>window.print()
 }
 function calculator(item){
   const summary=summaryFor(item?.list||m.rows,s.own)
   const box=show('採用単価シミュレーション',`<h3>${escapeHTML(item?.name||region)}　${month}</h3>`+tip('地域の比較時給 '+money(summary.benchmark)+'　'+(s.own?escapeHTML(s.own)+'の求人を除外':'全社平均'))+
     `<div class="rg-filter">${[['提示時給（円）',s.offer,100000],['月間時間',160,744],['採用人数',1,10000]].map(([n,v,max])=>`<label>${n}<input type="number" value="${v}" min="1" max="${max}" step="1"></label>`).join('')}</div><div aria-live="polite"></div>`+tip('月額は提示時給×時間×人数の概算。手当、保険料、派遣手数料は含みません。')+control('apply','提示時給を反映','solid'))
   const inputs=[...box.querySelectorAll('input')],apply=box.querySelector('button')
   const calculate=()=>{
     const [rate,hours,n]=inputs.map(x=>x.valueAsNumber)
     const valid=inputs.every(x=>x.validity.valid&&x.value)
     const gap=valid&&negotiate(rate,Math.round(summary.benchmark),hours,n)
     apply.disabled=!valid
     box.querySelector('[aria-live]').innerHTML=!valid?blank('各項目に範囲内の正の整数を入力してください。'):`<div class="rg-tiles">${tile('月額人件費',money(rate*hours*n),n+'人分')+tile('相場との時給差',signed(gap?.difference,'円'),gap?signed(gap.percentage,'%',1):'比較対象なし')+tile('月額差',signed(gap?.costGap,'円'),'採用予定人数分')}</div>`
   }
   box.oninput=calculate
   calculate()
   apply.onclick=()=>{s.offer=inputs[0].valueAsNumber;box.closest('dialog').close();header()}
 }
 function leads(){
   const box=show('新規開拓リスト',tip('このブラウザで保存した地域と、追加時の募集件数上位5社です。')+
     (s.leads.length?s.leads.map((v,i)=>`<section class="rg-lead"><div><strong>${escapeHTML(v.area)}</strong>　${escapeHTML(v.month)}<div>${escapeHTML(v.where)}</div>${escapeHTML(v.firms.join('、'))}</div>${control('remove','解除','','data-index="'+i+'"')}</section>`).join(''):blank('市区町村ランキングから地域を追加できます。')))
   for(const b of box.querySelectorAll('[data-rg=remove]'))b.onclick=()=>{const ok=save(s.leads.filter((_,i)=>i!==Number(b.dataset.index)));header();deck();leads();if(!ok)toast('この画面だけで解除しました。ブラウザの保存設定をご確認ください。')}
 }
 function message(item){
   const job=item.list.reduce((a,b)=>a.views>b.views?a:b)
   const box=show('案件紹介文を生成',tip('対象地域で想定閲覧数が最多の求人（'+job.views+'回）です。文面を編集してコピーできます。')+
    `<textarea aria-label="案件紹介文" rows="13">${escapeHTML(introduction(job))}</textarea><div class="rg-page"><span role="status"></span>${control('copy','紹介文をコピー','solid')}</div>`)
   const text=box.querySelector('textarea')
   box.querySelector('button').onclick=async()=>{
     let ok=false
     try{await navigator.clipboard.writeText(text.value);ok=true}catch{
       text.focus();text.select()
       try{ok=document.execCommand('copy')}catch{}
     }
     box.querySelector('[role=status]').textContent=ok?'コピーしました。':'文面を選択しました。端末のコピー操作を使ってください。'
   }
 }
 const open=(list,name)=>openJobs({list,name:[name,s.mode&&modes[s.mode],s.commute&&commutes[s.commute]].filter(Boolean).join(' ／ '),scope:'self'})
 function action(event){
   const b=event.target.closest('[data-rg]')
   if(!b||b.disabled)return
   const idx=Number(b.dataset.index),item=m.areas[idx]
   switch(b.dataset.rg){
    case 'role':s.role=idx;s.view=0;header();deck();top.querySelector('[aria-pressed=true]').focus({preventScroll:true});break
    case 'reset':s.mode=s.commute=s.offset=0;change();break
    case 'view':s.view=idx;deck();body.querySelector('[aria-pressed=true]').focus({preventScroll:true});break
    case 'navigate':jump?.();s.view=idx;deck();body.scrollIntoView({block:'start'});body.querySelector('[aria-pressed=true]').focus({preventScroll:true});break
    case 'prev':case 'next':s.offset+=b.dataset.rg==='next'?6:-6;body.querySelector('[data-rows]').innerHTML=areaRows();break
    case 'jobs':open(item.list,item.name);break
    case 'entry':open(m.rows.filter(j=>j.starter),region+'・未経験可');break
    case 'report':report();break
    case 'intro':message(item);break
    case 'leads':leads();break
    case 'simulate':calculator(item);break
    case 'add':{
      if(s.leads.some(v=>v.area===item.name)){leads();break}
      const ok=save([...s.leads,{area:item.name,month,where,firms:segments(item.list,'company').slice(0,5).map(([n])=>n)}])
      toast(ok?item.name+'を開拓リストに追加しました。':'この画面だけに追加しました。ブラウザ保存は利用できません。')
      header();deck();break
    }
   }
 }
 for(const el of [top,body])el.addEventListener('click',action,{signal})
 body.addEventListener('input',e=>{if(e.target.matches('[data-find]')){s.query=e.target.value;s.offset=0;body.querySelector('[data-rows]').innerHTML=areaRows()}},{signal})
 top.addEventListener('change',e=>{
   const key=e.target.dataset.filter
   if(!key)return
   if(key==='own'){s.own=e.target.value;header();deck();return}
   s[key]=Number(e.target.value);s.query='';s.offset=0;change(key)
 },{signal})
 header();deck()
 return {tab(id){
   if(page===id)return
   page=id
   const view=({1:1,3:1,7:0,8:2,9:1,10:2,11:3,12:4,13:1})[id]
   body.hidden=id!==0&&view==null
   if(!body.hidden){s.view=view??0;deck()}
 },dispose(){controller.abort();chart?.destroy()}}
}
