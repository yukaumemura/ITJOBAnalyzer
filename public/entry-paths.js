import {ageState,mountAgeChart,ageGuide} from './entry-age-chart.js'
import {ageReport,ageCSV} from './entry-age-model.js'
import {createOutcomes} from './insights-model.js'
import {icon as glyph} from './icons.js'
import {createPathModel,initial,entryRoutes} from './entry-paths-model.js'
import {companyDescription} from './company-selection.js'
import {draftOf,descriptions} from './finder-model.js'

const icon=k=>glyph(k,18)
const levels=[0,1,2,3,5]
const h=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=n=>n.toLocaleString('ja-JP'),count=a=>fmt(a.length)+'件',pct=(x,n)=>n?(100*x/n).toFixed(1)+'%':'—',jid=j=>j.id
const uniq=(a,field)=>[...new Set(a.map(j=>j[field]))],terms=s=>s?s.split('、'):[]
const paths={work:['企業で初めて働く','企業就業','building-2'],free:['初めて独立する','独立・初受注','laptop'],both:['両方を比較','条件比較','layers'],ages:['新卒・中途の年代比較','年代比較','chart-bar']}
const axes=[['業界未経験可','業界未経験可',j=>j.rule==='open','業界未経験でも応募できる旨がある求人'],['リモート可','在宅可',j=>j.work!=='出社','一部リモートまたはフルリモート'],['日勤','日勤',j=>j.shift==='日勤','勤務帯が日勤と明示されている求人'],['転居なし','転居なし',j=>j.transfer==='なし','転居が不要と記載されている求人'],['必須資格の記載なし','必須記載なし',j=>!j.licenses,'必須のライセンス記載がない求人。資格不要の確約はありません'],['研修の記載あり','研修記載',j=>j.trained,'元の求人票に研修の記載があるもの。独立後に同じ研修を受けられるかは未確認です']]
const opts=(choices,s)=>choices.map(x=>{let [v,label]=Array.isArray(x)?x:[x,x];return `<option value="${h(v)}" ${String(v)===String(s)?'selected':''}>${h(label)}</option>`}).join('')
const tw=(k,t,style='')=>`<button type="button" data-act="${h(k)}" class="${style}">${t}</button>`
const chip=t=>`<span class="chip">${h(t)}</span>`
const info=(txt,y=false)=>`<div class="info ${y?'warn':''}">${icon('info')}<div>${txt}</div></div>`
const title=(ico,text,right='')=>`<div class="flex"><h2>${icon(ico)}${h(text)}</h2>${right}</div>`
const card=body=>`<section class="card section">${body}</section>`
const blank=(txt='該当する求人がありません。勤務地や希望条件を広げてください。')=>`<div class="noresult">${txt}${tw('reset','条件をリセット','border')}</div>`
const keyShort=n=>n===0?'未経験':n===5?'5年以上':n+'年'
const yearsLabel=n=>+n===0?'職種経験不問':'必要経験 '+n+'年以下'
const commonKeys=[['職種別の募集','role'],['開発分野','field'],['業界別の募集','sector'],['地域別の募集','location'],['掲載企業','firm'],['技術・スキル','skills'],['ライセンス','licenses'],['在宅・出社','work'],['勤務時間帯','shift']]
const menus={
 ages:[['選考実績の比較'],['月別の実績表'],['集計方法']],
 work:[['企業就業の概要'],['新卒・中途','track'],['雇用形態・派遣','contract'],['研修・OJT','training'],['初めての担当業務','starter'],['提示年収','salary'],...commonKeys],
 free:[['初受注の概要'],['必要な実務経験','min'],['取引形態','path'],['商流・受注階層','chain'],['想定期間','months'],['案件の種類','project'],...commonKeys],
 both:[['参入条件の比較'],['経験年数と候補数'],['職種別の比較','role'],['需要スキル比較','skills'],['ライセンス比較','licenses'],['勤務地の比較','location'],['応募前の確認項目']]
}

export function createEntryPaths(data,{navigate,recount,monthName}){
 const model=createPathModel(data)
 const evidence=createOutcomes(data)
 let ageUI=ageState(),past,monthKey,searchFilters
 function outcomes(){
  if(!past){
   const read=track=>evidence.query(monthKey,searchFilters,{track,mode:'role',extra:j=>model.acceptRound(j,f)})
   past=ageReport(read('grad'),read('mid'))
  }
  return past
 }
 let route='both',section=0,shadow,rail,rows=[],period,place,scopeTags=[]
 let f={...initial},draft={...initial},all=[],work=[],free=[],groupFree=[]
 let modalRows=[],modalLabel='',modalRoute='work',pager=0
 const $=id=>['loc','sections'].includes(id)?rail.querySelector('#'+id):shadow.getElementById(id)
 const matching=list=>model.matching(list,f,route)
 const preview=list=>model.matching(list,draft,route)
 function activate(view){
  if(route!==entryRoutes[view]){section=0;showAll=false}
  route=entryRoutes[view]
  draft={...f}
 }
 function edit(el){
  const key=el.dataset.ep
  if(!Object.hasOwn(initial,key))return false
  draft[key]=el.type==='checkbox'?el.checked:el.value
  return true
 }
 function reset(){ageUI=ageState();draft={...initial};f={...initial};showAll=false}
 function commit(){f={...draft};showAll=false}
function selectF(k,t,choices,any='すべて'){
 return `<label>${h(t)}<select data-ep="${k}" id="f-${k}">${opts(any===null?choices:[['',any],...choices],f[k])}</select></label>`
}
const checkF=(k,t)=>`<label class="check"><input type="checkbox" data-ep="${k}" ${f[k]?'checked':''}>${t}</label>`
function controls(){
 return `<div class="ep-filter"><div class="ep-quick"><button type="button" data-ep-place="">全国</button><button type="button" data-ep-place="23211">豊田市</button></div>`+
(route!=='work'&&route!=='ages'?`<div class="filterset"> <h3 class="green">独立・初受注の条件</h3>${selectF('years','希望職種での実務経験',levels.map(n=>[n,keyShort(n)]),null)}${selectF('path','取引形態',['業務委託','SES','請負'])}</div>`:'')+
 (route!=='free'?`<div class="filterset"><h3 class="blue">企業就業の条件</h3>${route==='ages'?'':selectF('track','募集区分',[['grad','新卒'],['mid','中途']],'新卒・中途')}${selectF('contract','雇用形態',['正社員','契約社員','派遣社員'])}</div>`:'')+
 `<div class="filterset"><h3>共通の希望条件</h3>${checkF('open','業界経験も不問')}${checkF('home','リモート可')}${checkF('noCert','必須資格の記載なし')}</div>${route==='both'?'<p>該当求人は両方の重複を除いた件数です。</p>':''}</div>`
}
function context(){
 $('loc').innerHTML=icon('map-pin')+h(place)
 const shared=[...scopeTags,f.home&&'リモート可',f.open&&'業界経験も不問',f.noCert&&'必須資格の記載なし'].filter(Boolean)
 let extra=[]
 if(route!=='work'&&route!=='ages')extra.push('独立時の実務経験　'+keyShort(+f.years),f.path)
 if(route==='ages')extra.push(f.contract)
 else if(route!=='free')extra.push(({grad:'新卒',mid:'中途'})[f.track],f.contract)
 $('scope').innerHTML=`<strong>${icon('map-pin')}${h(place)}</strong><span>${h(period)}</span>${route==='ages'?'':`<span>共通条件 ${count(all)}</span>`}${shared.concat(extra).filter(Boolean).map(chip).join('')}<span class="flag">サンプル</span>`
}
function headingNav(){
 const links=Object.entries(paths).map(([k,[name,short,i]])=>`<button data-route="${k}" aria-pressed="${route===k}">${icon(i)}<span class="lg">${name}</span><span class="xs">${short}</span></button>`).join('')
 $('tabs').innerHTML=links
 const list=menus[route]
 $('sections').innerHTML=list.map(([name],i)=>`<button data-sec="${i}" aria-current="${section===i}"><span>${String(i+1).padStart(2,'0')}</span>${name}</button>`).join('')
 $('jump').innerHTML=opts(list.map(([name],i)=>[i,String(i+1).padStart(2,'0')+'  '+name]),section)
}
const current=k=>k==='work'?work:free
const txt=k=>k==='work'?'企業就業':'独立候補'
const median=a=>{const x=a.map(j=>j.salary).sort((a,b)=>a-b);return !a.length?'—':fmt((x[(x.length-1)>>1]+x[x.length>>1])/2)+'万円'}
function overview(k){
 const a=current(k),w=k==='work',name=w?'企業の未経験求人':'フリーランス受入候補',details=w?[['掲載企業',fmt(uniq(a,'firm').length)+'社'],['うち派遣社員',count(a.filter(j=>j.contract==='派遣社員'))]]:[['うち業務委託',count(a.filter(j=>j.path==='業務委託'))],['初受注の可否','未確認']]
 const subtitle=w?[({grad:'新卒',mid:'中途'})[f.track]||'新卒・中途',f.contract,'職種未経験可'].filter(Boolean).join('／'):[f.path||'受入可',yearsLabel(f.years)].join(' ・ ')
 return `<div class="card summary ${k}"><h2>${icon(paths[k][2])}${name}</h2><div class="small">${h(subtitle)}</div><div class="stats"><div class="num">${fmt(a.length)}<small>件</small></div>${tw('list:'+k,(w?'求人':'候補')+'を見る','')}</div><div class="submetrics">${details.map(d=>`<span>${d[0]}<strong>${d[1]}</strong></span>`).join('')}</div></div>`
}
function radar(){
 const a=[work,free],colors=['#245ed7','#008377']
 const pos=(i,r)=>[184+Math.sin(i*Math.PI/3)*r,162-Math.cos(i*Math.PI/3)*r]
 const polygon=values=>axes.map((_,i)=>pos(i,values[i]*108).join(',')).join(' ')
 const values=a.map(items=>axes.map(([,,test])=>items.length?items.filter(test).length/items.length:0))
 const chart=`<svg role="img" aria-label="6つの募集条件に該当する求人の割合。数値は比較表に掲載" viewBox="0 0 368 324">
 ${[1,.8,.6,.4,.2].map((r,k)=>`<polygon points="${polygon(axes.map(()=>r))}" fill="${k%2?'white':'#f5f8fd'}" stroke="#cbd9e8"/>`).join('')}
 ${axes.map(([,name],i)=>{const [x,y]=pos(i,108),[tx,ty]=pos(i,145);return `<path d="M184 162L${x} ${y}" stroke="#cbd9e8"/><text text-anchor="middle" fill="#344c6a" font-size="15" font-weight="550" x="${tx}" y="${ty+5}">${name}</text>`}).join('')}
 ${[20,40,60,80,100].map(v=>`<text x="179" y="${162-v*1.08+4}" font-size="12" text-anchor="end" fill="#566980">${v}</text>`).join('')}
 ${values.map((vals,k)=>!a[k].length?'':`<g fill="${colors[k]}" stroke="${colors[k]}"><polygon fill-opacity=".095" stroke-linejoin="round" stroke-width="2.8" ${k?'stroke-dasharray="7 4"':''} points="${polygon(vals)}"/>${vals.map((v,i)=>{const [x,y]=pos(i,v*108);return k?`<rect x="${x-3.5}" y="${y-3.5}" width="7" height="7" rx="1"/>`:`<circle cx="${x}" cy="${y}" r="4"/>`}).join('')}</g>`).join('')}</svg>`
 const table=axes.map(([name,,test],i)=>`<tr><td>${i+1}</td><td>${name}</td>${a.map((list,k)=>`<td>${list.length?tw('axis:'+k+':'+i,pct(list.filter(test).length,list.length),k?'green':'blue'):'—'}</td>`).join('')}</tr>`).join('')
 return card(title('chart-column','募集条件の比較','<div class="legend"><i class="blue">企業就業</i><i class="green">独立候補</i></div>')+
 (!work.length&&!free.length?blank():`<div class="radarrow"><figure>${chart}</figure><div class="tables"><table class="comparetable"><thead><tr><th>№</th><th>比較項目</th><th class="blue">企業就業</th><th class="green">独立候補</th></tr></thead><tbody>${table}</tbody></table></div></div><p class="note">各グループの求人に占める割合（0〜100%）です。表の数値から求人を確認できます。研修などの条件は元の求人票に基づき、独立後の待遇は要確認です。</p>`))
}
function overlap(){
 const ids=new Set(free.map(j=>j.id))
 return work.filter(j=>ids.has(j.id))
}
function experience(){
 const n=levels.map(y=>groupFree.filter(j=>j.min<=y).length)
 const extra=n[1]-n[0],max=Math.max(...n,1)
 return card(title('chart-bar','実務経験を積むと独立候補はどう変わる？',chip('同じ月の求人で比較'))+
 (groupFree.length?`<p class="intro">職種未経験で <b>${fmt(n[0])}件</b>、実務経験が1年なら <b>${fmt(n[1])}件</b>。${extra?'経験年数を満たす候補が <b class="green">'+fmt(extra)+'件</b> 増えます。':'経験1年までの候補数は同じです。'}</p>
 <div class="chart">${levels.map((y,i)=>`<button type="button" class="barrow" data-yr="${y}" aria-pressed="${+f.years===y}"><span>${keyShort(y)}</span><span class="bar"><i style="width:${100*n[i]/max}%"></i></span><b>${fmt(n[i])}件</b></button>`).join('')}</div>
 <div class="flex">${tw('list:free',keyShort(+f.years)+'の候補 '+count(free)+'を見る','border')}${extra?tw('plus','1年で増える候補だけを見る','link'):''}</div>
 <p class="note">横棒を選ぶと独立時の経験年数を変更できます。職種の最低経験年数で絞った試算で、将来の受注数や契約成立を予測するものではありません。</p>`:blank()))
}
function guide(k){
 const workMode=k==='work',intro=workMode?'雇用主と実際の配属先を確認し、最初に担当する仕事と研修内容を照らし合わせましょう。':'実務経験と、個人で受注した経験は別の条件です。初回契約の可否を発注者に確認しましょう。'
 const topics=workMode?['雇用主は派遣元・就業先・自社のどこか','配属先の業務と、最初の3か月で任される作業','質問できる担当者と研修中の給与、待機中の扱い','出社頻度、勤務時間帯、転居を伴う異動']:['個人との直接契約や受注実績ゼロでの応募は可能か','必要な実務経験と、提出する成果物・ポートフォリオ','報酬額、手数料、支払日、検収と修正の範囲','稼働日数、契約期間、更新・終了の条件']
 return card(title(paths[k][2],workMode?'初就業の前に聞くこと':'初受注の前に聞くこと')+'<p class="intro">'+intro+'</p><ul class="list">'+topics.map(t=>'<li>'+t+'</li>').join('')+'</ul>'+tw('list:'+k,'該当する求人を確認','link'))
}
function getLabels(j,key){
 switch(key){
 case 'track':return [j.grad&&'新卒',j.mid&&'中途'].filter(Boolean)
 case 'location':return [f.city?j.place:f.pref?j.city:j.pref]
 case 'skills':return terms(j.skills)
 case 'licenses':return terms(j.licenses)
 case 'months':return [j.months+'か月']
 case 'min':return [j.min===0?'職種経験不問':j.min+'年以上']
 case 'salary':return [Math.floor(j.salary/100)*100+'万円台']
 default:return [j[key]]
 }
}
function grouped(list,key){
 const map=new Map()
 for(const j of list)for(const k of new Set(getLabels(j,key))){if(!map.has(k))map.set(k,[]);map.get(k).push(j)}
 return map
}
function groupData(){
 const key=menus[route][section][1]
 const w=grouped(route==='free'?[]:work,key),p=grouped(route==='work'?[]:free,key)
 const names=[...new Set([...w.keys(),...p.keys()])]
 return names.map(n=>[n,w.get(n)||[],p.get(n)||[]]).sort((a,b)=>b[1].length+b[2].length-a[1].length-a[2].length||a[0].localeCompare(b[0],'ja'))
}
let charts=[],showAll=false
function chartSection(){
 const [name,key]=menus[route][section],compare=route==='both',k=route==='free'?2:1
 charts=groupData()
 const display=showAll?charts:charts.slice(0,12)
 const max=charts[0]?.[k].length||1
 const where=key==='location'?(f.city?'市区町村の中で、区や町がある場合は細分して表示。':f.pref?'市区町村ごとに集計。':'都道府県ごとに集計。'):''
 let groupNote=key==='licenses'?'必須と記載されたライセンスごとの集計です。歓迎のみは含みません。':key==='skills'?'求人票に記載されたスキルを集計。必須と歓迎の区別はしていません。':key==='track'?'新卒と中途の両方を募集する求人は各区分に含みます。':key==='months'?'元求人に紐づく案件の想定期間です。個人の契約期間は要確認です。':key==='salary'?'求人の提示年収を100万円ごとに分類。未経験入社時の給与は別途確認が必要です。':key==='firm'?'掲載企業の集計です。派遣先・発注者とは異なる場合があります。':''
 let body=compare?`<div class="tables"><table><thead><tr><th>№</th><th>${key==='licenses'?'必須ライセンス':name.replace('の比較','').replace('比較','')}</th><th class="blue">企業就業</th><th class="green">独立候補</th></tr></thead><tbody>${display.map(([n,...groups],i)=>`<tr><td>${i+1}</td><td>${h(n)}</td>${groups.map((a,j)=>`<td>${a.length?tw('group:'+i+':'+(j+1),count(a),j?'green':'blue'):'0件'}<small>${pct(a.length,j?free.length:work.length)}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>`:
 `<div class="${k===1?'jobs':'jobs freelancer'}">${display.map((d,i)=>`<button class="barrow" data-act="group:${i}:${k}"><span>${h(d[0])}</span><span class="bar"><i style="width:${100*d[k].length/max}%;background:${k===1?'var(--blue)':'var(--green)'}"></i></span><b>${count(d[k])}</b></button>`).join('')}</div>`
 return card(title('chart-bar',name,chip(charts.length+'項目'))+`<p class="intro">${where}${groupNote} 件数から対象の求人を確認できます。</p>`+
 (charts.length?body:blank(key==='licenses'&&(work.length+free.length)?'該当範囲に必須ライセンスの記載がありません。':'該当する項目がありません。'))+
 (charts.length>12?`<div class="actionline">${tw('all',showAll?'上位12項目に戻す':'すべての項目を見る（'+charts.length+'件）','border')}</div>`:'')+
 `<p class="note">${compare?'割合の分母はそれぞれのグループの求人件数です。':''}${['skills','licenses','track'].includes(key)?'複数の項目に該当する求人があります。':''}</p>`)
}
function examples(k){
 const a=current(k),w=k==='work'
 const facts=w?[['研修記載あり',j=>j.trained],['派遣社員',j=>j.contract==='派遣社員'],['業界経験も不問',j=>j.rule==='open'],['日勤・リモート可',j=>j.shift==='日勤'&&j.work!=='出社']]:
 [['業務委託',j=>j.path==='業務委託'],['職種経験不問',j=>j.min===0],['リモート可',j=>j.work!=='出社'],['必須資格の記載なし',j=>!j.licenses]]
 charts=facts.map(([n,p])=>[n,w?a.filter(p):[],w?[]:a.filter(p)])
 return card(title('search',w?'企業求人を条件から探す':'初受注前に確認したい条件')+
 '<div class="criteria">'+charts.map(([n,x,y],i)=>`<button data-act="group:${i}:${w?1:2}"><strong>${n}</strong><span class="fcount ${w?'blue':'green'}">${count(w?x:y)} <small>${pct((w?x:y).length,a.length)}</small></span></button>`).join('')+'</div>'+
 `<p class="note">${w?'企業就業の提示年収中央値は '+median(work)+' です。未経験者の初年度給与は要確認です。':'受入候補を元求人の記載から集計しています。発注額・手取り・初回の成約率は未確認です。'}</p>`)
}
function render(){
 if(route!=='ages')({all,work,free,groupFree}=model.calculate(rows,f))
 context();headingNav()
 if(route==='ages'){
  $('view').innerHTML=section===2?ageGuide():'<div class="ec-root"></div>'
  if(section!==2)mountAgeChart($('view').querySelector('.ec-root'),outcomes(),ageUI,{page:section})
  document.getElementById('live').textContent=period+'、'+place+'、新卒・中途の年代比較、'+menus.ages[section][0]
  return
 }
 let page=''
 if(route==='both'){
  if(section===0){
   const shared=overlap()
   page=`<div class="pair">${overview('work')}${overview('free')}</div>`+
    info(`独立候補は、フリーランス受入可で必要な職種経験を満たす求人です。初受注の可否は個別に確認してください。 ${shared.length?tw('common','両方に該当する'+count(shared)+'を確認','link'):'同じ求人の重複はありません。'}`)+radar()+experience()
  }else if(section===1)page=experience()+info('企業就業は職種未経験から応募できる求人に固定しています。年数を変えると独立候補のみが変わります。')
  else if(section===6)page=guide('work')+guide('free')
  else page=chartSection()
 }else{
   const w=route==='work'
   page=overview(route)
   if(!section){
    if(w)page+=info('職種未経験の求人にも、業界経験が必要なものがあります。業界も初めてなら検索条件の「業界経験も不問」を選んでください。')+examples(route)+guide(route)
    else page+=info('初受注が可能かは未確認です。SES・請負の候補を含みます。取引形態で「業務委託」に絞ることもできます。',true)+experience()+examples(route)+guide(route)
   }else{
    if(w&&section===1&&!f.track)page+='<div class="ec-root"></div>'
    page+=chartSection()
   }
 }
 $('view').innerHTML=page+`<div class="flex">${tw('guide',icon('book-open')+' 集計条件と指標の見方','link')}${tw('filter',icon('sliders-horizontal')+' 検索条件を変える','border')}</div>`
 const chart=$('view').querySelector('.ec-root')
 if(chart)mountAgeChart(chart,outcomes(),ageUI,{compact:true})
 document.getElementById('live').textContent=period+'、'+place+'、'+menus[route][section][0]+(route==='free'?'':'。企業求人'+count(work))+(route==='work'?'':'。独立候補'+count(free))
}
function guidePanel(){
 modal('集計条件と指標の見方',`<div class="explain"><p>${h(period)}のサンプルデータです。共通条件に該当する${count(all)}を、求人番号ごとに1件として数えます。比較時の検索結果は両方の重複を除いた件数です。</p>
 <h3 class="blue">企業で初めて働く</h3><p>職種経験が不問で、新卒または中途の募集区分がある求人です。両方に該当する場合も1件です。派遣社員の数は雇用形態による集計で、掲載企業と実際の配属先は一致しない場合があります。</p>
 <h3 class="green">初めて独立する</h3><p>フリーランスの受入が可能で、必要な職種経験が選択した実務年数以下の求人を候補にします。受注歴の要件は未確認です。元求人には取引形態が業務委託、SES、請負のものが含まれます。初回の受注可否、報酬額、手数料は別途確認してください。</p>
 <h3>比較表の読み方</h3><p>各割合 ＝ 条件に該当する求人件数 ÷ 各グループの求人件数 × 100。求人が0件のときは「—」と表示します。外側ほど該当割合が高く、採用・契約の確率や適性の点数は表しません。両方に該当する求人は各グループに1件ずつ含みます。CSVも同じ数え方で、求人番号から重複を確認できます。</p>
 <ul class="list">${axes.map(([n,,,memo])=>`<li><b>${n}</b>　${memo}</li>`).join('')}</ul>
 <h3>データの範囲</h3><p>元の募集条件が未確認の場合は、該当項目の分子に含めません。実務年数による比較は同じ月の求人を使った試算です。勤務地はサンプルにある市区町村のみ選択できます。勤務地などの共通条件は他の分析にも引き継ぎます。参入条件はこの3画面で共有します。</p></div>`)
}
function modal(title,html){
 $('dtitle').textContent=title;$('dbody').innerHTML=html
 if(!$('popup').open)$('popup').showModal()
 $('popup').scrollTop=0
 $('popup').querySelector('[data-act="close"]').focus()
}
function showList(list,k,label){
 modalRows=list;modalRoute=k;modalLabel=label;pager=0
 listPage()
}
function listPage(){
 const n=8,total=Math.ceil(modalRows.length/n)
 const body=modalRows.slice(n*pager,n*pager+n).map((j,i)=>`<button class="record" data-act="job:${n*pager+i}"><span><b>${h(j.title)}</b>　${chip(modalRoute==='free'?j.path:j.contract)}<span class="desc">${jid(j)} ・ ${h(j.firm)}　${h(j.place)}</span><span class="desc">${j.min?'職種経験 '+j.min+'年以上':'職種未経験可'} ｜ ${h(j.work)} ｜ ${h(j.skills)}</span></span>${icon('chevron-right')}</button>`).join('')
 modal(modalLabel+'　'+count(modalRows),`<div class="small">${h(period)}　架空の求人です。求人名を選ぶと詳しい条件を確認できます。</div>`+
 (body||blank())+`<div class="page flex">${tw('prev','前へ','border')}<span>${total?pager+1:0} / ${total} ページ</span>${tw('next','次へ','border')}</div>`)
 $('dbody').querySelector('[data-act=prev]').disabled=!pager
 $('dbody').querySelector('[data-act=next]').disabled=pager+1>=total
}
function detail(j){
 const both=modalRoute==='both',w=modalRoute!=='free'
 const facts=[['掲載企業',j.firm],['勤務地',j.pref+' '+j.place],['職種',j.role],['業界',j.sector],['職種経験',j.min?j.min+'年以上':'未経験可'],['業界経験',({open:'未経験可',required:'経験必須',unknown:'未確認'})[j.rule]],['勤務形態',j.shift+' ・ '+j.work],['転居',j.transfer],['スキル',j.skills],['必須ライセンス',j.licenses||'記載なし'],['歓迎ライセンス',j.plus||'記載なし']]
 if(w)facts.push(['雇用・募集区分',j.contract+' ・ '+getLabels(j,'track').join('／')],['研修',j.training],['提示年収',j.salary+'万円'],['最初に担当する仕事の例',j.starter,true],['準備しておきたいこと',j.basics,true])
 if(!w||both)facts.push(['取引形態・商流',j.path+' ・ '+j.chain],['案件の想定期間',j.months+'か月'],['個人での初受注の可否','未確認'],['個人の契約単価','未確認'])
 modal(j.title,`<div class="flex">${tw('back','一覧に戻る','link')}<span class="small">架空求人 ${jid(j)}</span></div><p class="small">${w&&!both?'企業で初めて働く':'独立条件は元の企業求人をもとに確認してください。'}</p><div class="detailgrid">${facts.map(([name,val,wide])=>`<div class="${wide?'wide':''}"><b>${name}</b>${h(val)}</div>`).join('')}</div>`)
}
function csv(){
 if(route==='ages')return saveRows(ageCSV(outcomes(),place,ageUI.visible),'未経験参入_年代比較_'+place+'_'+monthKey+'_サンプル.csv')
 const lines=[['サンプル・対象月','集計先','求人番号','掲載企業','就業地','職種','求人名','職種経験（年以上）','業界経験','勤務帯','在宅勤務','転居','スキル','必須資格','歓迎資格','雇用形態','研修','取引形態','初受注可否']]
 for(const k of (route==='both'?['work','free']:[route]))for(const j of current(k))lines.push(['架空 '+period,txt(k),jid(j),j.firm,j.pref+j.place,j.role,j.title,j.min,({open:'未経験可',required:'必須',unknown:'未確認'})[j.rule],j.shift,j.work,j.transfer,j.skills,j.licenses,j.plus,k==='work'?j.contract:'',j.training,k==='free'?j.path:'',k==='free'?'未確認':''])
 saveRows(lines,'未経験参入_'+paths[route][1]+'_'+place+'_'+period+'_架空求人.csv')
}
function saveRows(lines,filename){
 const url=URL.createObjectURL(new Blob(['\ufeff'+lines.map(r=>r.map(t=>'"'+String(t).replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}

function closePanel(){if($('popup').open)$('popup').close()}
function goto(n){
 section=n;showAll=false;render();window.scrollTo(0,0)
}
function click(e){
 const el=e.target.closest('button')
 if(!el){if(e.target.id==='popup')closePanel();return}
 const d=el.dataset
 if(d.route){
  if(d.route===route)return goto(0)
  return navigate(Object.keys(entryRoutes).find(k=>entryRoutes[k]===d.route))
 }
 if(d.sec!==undefined){goto(+d.sec);return}
 if(d.yr!==undefined){
  const from=el.getBoundingClientRect().top
  f.years=draft.years=d.yr
  document.querySelector('#filters [data-ep="years"]').value=d.yr
  render();recount()
  const after=shadow.querySelector('[data-yr="'+d.yr+'"]')
  if(after){after.focus({preventScroll:true});window.scrollBy(0,after.getBoundingClientRect().top-from)}
  return
 }
 if(!d.act)return
 const [k,i,v]=d.act.split(':')
 if(k==='list')showList(current(i),i,txt(i))
 if(k==='axis'){const t=+i?'free':'work';showList(current(t).filter(axes[+v][2]),t,txt(t)+' ・ '+axes[+v][0])}
 if(k==='group')showList(charts[+i][+v],+v===1?'work':'free',(+v===1?'企業就業':'独立候補')+' ・ '+charts[+i][0])
 if(k==='job')detail(modalRows[+i])
 if(k==='prev') {pager--;listPage()}
 if(k==='next') {pager++;listPage()}
 if(k==='back')listPage()
 if(k==='close')closePanel()
 if(k==='plus')showList(groupFree.filter(j=>j.min===1),'free','実務1年で加わる候補')
 if(k==='common')showList(overlap(),'both','両方に該当する求人')
 if(k==='all'){showAll=!showAll;render();if(!showAll)window.scrollTo(0,0)}
 if(k==='guide')guidePanel()

 if(k==='reset')document.querySelector('#filters [data-jf="reset"]').click()
 if(k==='filter'){
  const trigger=document.querySelector('#filters .jf-launch')
  if(trigger?.getClientRects().length)trigger.click()
  else {
   const aside=document.querySelector('#filters aside')
   aside.scrollTop=0
   aside.querySelector('[data-ep]').focus()
  }
 }
}
function draw(analysis,month,filters){
 monthKey=month;searchFilters=filters;past=null
 rows=analysis.rows
 period=monthName(month)+'末'
 const common=draftOf(filters)
 const {place:places,...tags}=descriptions(data,common)
 place=places.length>2?places.slice(0,2).join('・')+' ほか'+(places.length-2)+'地域':places.join('・')||'全国'
 scopeTags=[companyDescription(data,common),common.q,...Object.values(tags).flat()].filter(Boolean)
 if(scopeTags.length>4)scopeTags=[...scopeTags.slice(0,4),'ほか'+(scopeTags.length-4)+'条件']
 f.pref=common.locations.length>0&&new Set(common.locations.map(x=>x.slice(0,2))).size===1
 f.city=common.locations.length===1&&common.locations[0].length>2
 const content=document.querySelector('#content')
 const host=document.createElement('div')
 host.className='ep-main'
 content.replaceChildren(host)
 // Keep chart, dialog and responsive table styles local to the analysis surface.
 shadow=host.attachShadow({mode:'open'})
 shadow.innerHTML=`<link rel="stylesheet" href="./entry-paths.css"><link rel="stylesheet" href="./entry-age-chart.css">
<div class="tabs" id="tabs"></div>
<div class="mobilebar"><select aria-label="分析メニュー" id="jump"></select></div>
<div id="scope"></div><div id="view"></div>
<dialog id="popup" aria-labelledby="dtitle"><div class="dh"><h2 id="dtitle"></h2><button aria-label="閉じる" data-act="close"><i data-icon="x"></i></button></div><div id="dbody"></div></dialog>

`
 shadow.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
 rail=document.createElement('aside')
 rail.className='ep-rail'
 rail.innerHTML=`<div class="ep-title"><h2>${icon('layers')}参入分析メニュー</h2><div>表示モード <strong id="loc"></strong></div></div>
  <nav id="sections" aria-label="参入分析メニュー"></nav><a href="#entry">${icon('chart-column')}新卒・中途の詳細分析</a>`
 document.querySelector('main').prepend(rail)
 $('jump').onchange=e=>goto(+e.target.value)
 rail.onclick=click
 shadow.addEventListener('click',click)
 render()
 return ()=>{
  closePanel();rail.remove();host.remove()
  rows=all=work=free=groupFree=charts=modalRows=[]
  past=searchFilters=rail=shadow=null
 }
}
return {activate,controls,edit,reset,commit,matching,preview,draw,csv,
 languageRows:()=>matching(rows),caption:()=>paths[route][0]}
}
