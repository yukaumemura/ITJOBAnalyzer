import {fullDescription} from './finder-model.js'
import {benefits,commute,career} from './career.js'
import {icon as I} from './icons.js'
import {aims,answer,interpret,checks,matches} from './chappy-model.js'
import {fmt,monthName,snapshot,endOf,filterBase,summarize} from './model.js'
import {credential} from './status-model.js'
import {mountIoT} from './iot.js'
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const sparkIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M10 2C8 9 8 10 1 12c7 2 7 3 9 10 2-7 2-8 9-10-7-2-7-3-9-10Z"/><path d="M19 0q-.7 4-4 4.5Q18.3 5 19 9q.7-4 4-4.5Q19.7 4 19 0M19.5 15q-.5 3-3 3.5 2.5.5 3 3.5.5-3 3-3.5-2.5-.5-3-3.5"/></svg>'
const face=`<svg aria-hidden="true" width="46" height="46" viewBox="0 0 48 48"><rect x="1" y="1" width="46" height="46" rx="15" fill="#205bdd"/><path d="M24 9v7" stroke="white" stroke-width="2.5"/><circle cx="24" cy="9" r="3" fill="#91edfd"/><rect x="7" y="16" rx="9" width="34" height="22" fill="white"/><rect x="11" y="20" width="26" height="14" rx="7" fill="#14376f"/><g stroke="#85f1fc" stroke-linecap="round" stroke-width="3"><path d="M18 26v2M30 26v2"/></g></svg>`
const press=(k,t,id='',cls='')=>`<button type="button" class="${cls}" data-cp="${k}" data-value="${esc(id)}">${t}</button>`
const prompts=['豊田市で日勤の求人を探す','どんな資格が必要？','需要の高い言語は？','長期掲載が多い職種は？']
const pretty=(flags)=>Object.keys(checks).filter(k=>flags[k]).map(k=>checks[k]).concat(flags.cert?[credential[flags.cert]+'の記載']:[])
const counted=(a,b)=>`<div><span>${a}</span><strong>${fmt(b)}</strong></div>`
function tableBars(res){
 const max=Math.max(1,...res.bars.map(x=>x.value))
 return !res.bars.length?'':`<div class="cp-bars"><h3>${res.title}</h3>${res.bars.map(r=>`<div class="cp-bar">
  <div><span>${esc(r.name)}</span>${r.sub?' <small>'+esc(r.sub)+'</small>':''}</div>
  <span class="cp-track"><i style="width:${100*r.value/max}%"></i></span><b>${fmt(r.value)}${res.unit}</b></div>`).join('')}</div>`
}
export function scopeFor(data,a,filters,month,flags,enrich){
 const test=j=>matches(enrich(j),flags)
 const rows=a.rows.map(enrich).filter(j=>matches(j,flags))
 const d=endOf(month,-1)
 const prior=pretty(flags).length?summarize(snapshot(filterBase(data,filters),d,filters).filter(test),d):a.history.at(-2)
 const summary=summarize(rows,a.day)
 return {rows,day:a.day,summary,history:[prior,summary]}
}
function dataForAI(scope,aim,res){
 const s=scope.summary
 return {aim,total:s.postings,seats:s.vacancies,companies:s.firms,long:s.long,prior:scope.history[0].postings,
   bars:['pay','places','firms','certs'].includes(aim)?[]:res.bars.map(({name,value})=>({name,value}))}
}
import {mountWeekly,newAnswer} from './tracking-viz.js'
export function createStudio(data,{detail,toast,modal,enrich,setFilters}){
 let feedback=null
 let flags={},aim='trend',question='',selectedSite='',oldScope=''
 const reset=()=>{flags={};aim='trend';question='';selectedSite=''}
 const banner=()=>`<div class="cp-banner"><a href="#chappy">${sparkIcon}<strong>チャッピーAI</strong><span>今の条件で求人を分析</span></a><a href="#iot">${I('network',18)}現場IoT</a></div>`
 function mount(root,view,a,filters,month){
  const iot=view==='iot'
  root.innerHTML=`<div class="cp"><div class="cp-top"><div class="cp-tabs"><a href="#chappy" ${iot?'':'aria-current="page"'}>${sparkIcon}求人相談</a><a href="#iot" ${iot?'aria-current="page"':''}>${I('network',18)}現場IoT</a></div><span>${iot?'求人は架空のサンプルです。実測値とは別に表示します。':'求人はサンプルです。採用確率は算出しません。'}</span></div><div id="cp-body"></div></div>`
  const body=root.querySelector('#cp-body')
  const key=JSON.stringify([filters,month])
  if(iot){
    const conditions=pretty(flags)
    const dataset=conditions.length?{...a,rows:a.rows.filter(j=>matches(enrich(j),flags))}:a
    return mountIoT(body,{a:dataset,conditions,data,enrich,toast,modal,detail,initial:selectedSite,select:id=>{selectedSite=id}})
  }
  if(oldScope&&key!==oldScope)question=''
  oldScope=key
  let limit=4,ready=false,active=true,controller=null
  const scope=scopeFor(data,a,filters,month,flags,enrich)
  if(aim==='weekly')scope.priorWeek=snapshot(filterBase(data,filters),scope.day-7,filters).filter(j=>matches(enrich(j),flags))
  const s=scope.summary,result=answer(data,scope,month,aim)
  const area=[fullDescription(data,filters)].filter(Boolean)
  const tag=[monthName(month),...area.length?area:['全国'],...pretty(flags)].join(' ・ ')
  const payload=dataForAI(scope,aim,result)
  const sorted=scope.rows.slice().sort((x,y)=>y.from-x.from||x.id.localeCompare(y.id))
  const qs=sel=>body.querySelector(sel)
  const chips=(flags.cert?press('del-cert',I('x',15)+esc(credential[flags.cert]),'','cp-selected'):'')+Object.entries(checks).map(([k,label])=>`<button type="button" data-cp="toggle" data-value="${k}" aria-pressed="${!!flags[k]}">${I(flags[k]?'check':'plus',15)}${label}</button>`).join('')
  const topics=Object.entries(aims).map(([k,label])=>`<button type="button" data-cp="aim" data-value="${k}" aria-pressed="${aim===k}">${label}</button>`).join('')
  body.innerHTML=`<div class="cp-layout">
    <div class="cp-main">
     <section class="cp-block card cp-chat">
      <div class="cp-flex"><div class="cp-bot">${face}<div><h2>チャッピーAI</h2><span>サイト内分析 ・ サンプル求人</span></div></div>${press('how',I('info',17)+'分析方法','','cp-link')}</div>
      <form id="cp-ask"><div class="cp-compose"><input type="search" aria-label="求人について質問" maxlength="120" required autocomplete="off" placeholder="例　豊田市で日勤の求人は？"><button type="submit" class="primary">${sparkIcon}分析する</button></div>
      <div class="cp-examples">${prompts.map(t=>press('ask',t,t)).join('')}</div>
      <div class="cp-err" role="alert" hidden></div></form>
      <div class="cp-reply" aria-live="polite">${question?`<div class="cp-question">${esc(question)}</div>`:''}
      <div class="cp-kicker">${I('chart-column',17)} ${aims[aim]}</div>
      <h3 class="cp-answer">${esc(result.message)}</h3>
      <p class="cp-scope">${esc(tag)}</p>
      ${aim!=='jobs'?tableBars(result):''}
      ${result.note?'<p>'+esc(result.note)+'</p>':''}
      ${s.postings?'<div class="cp-run">'+press('results','該当求人を見る','','secondary')+press('copy',I('clipboard-list',16)+'相談文をコピー','','cp-link')+'</div>':press('clear','追加条件を外す','','secondary')}</div>
     <div id="vz-eval"></div></section>
     <div id="vz-week"></div>
     <section class="card cp-block"><h2>キャリア・勤務条件の比較</h2>
      <div class="cp-run">${press('career','スキル照合・キャリア相談','','secondary')}${press('commute','通勤試算','','secondary')}${press('benefits','派遣会社の待遇比較','','secondary')}</div>
      <p>入力内容はこの画面だけで使用します。</p></section>
     <section id="cp-results" class="card cp-block"></section>
    </div>
    <aside>
     <section class="card cp-block"><div class="cp-flex"><h2>対象の求人</h2>${press('clear','追加条件を解除','','cp-link')}</div>
     <div class="cp-counts">${counted('求人件数',s.postings)}${counted('募集人数',s.vacancies)}${counted('企業数',s.firms)}</div>
     <h3>追加の条件</h3><div class="cp-options">${chips}</div><p>求人相談と現場IoTに適用します。Linuxは基礎知識欄、IoTはセンサー制御の求人名で照合します。</p></section>
     <section class="card cp-block"><h2>分析する項目</h2><div class="cp-aims">${topics}</div></section>
     <section class="card cp-block"><h2>派遣先の求人票チェック</h2><p>求人を作成するときに、重複候補や勤務条件の記入漏れを確認できます。</p><a class="cp-link" href="#publish">派遣先の求人管理を開く</a></section>
     <section class="card cp-block"><div class="cp-flex"><h2>生成AIで補足</h2><span id="cp-connected">接続を確認中</span></div>
     <div id="cp-gpt"></div></section>
    </aside></div>`
  mountWeekly(qs('#vz-week'),qs('#vz-eval'),question?feedback:null)
  function jobs(){
   qs('#cp-results').innerHTML=`<div class="cp-flex"><h2>該当求人　${fmt(s.postings)}件</h2><small>掲載日の新しい順</small></div>${sorted.slice(0,limit).map(j=>{
     const r=j
     return `<article class="cp-job"><strong>${esc(r.title)}</strong><div>${esc(data.name('company',r.company))}　${esc(r.site)}</div>
       <p>${esc(r.task)} ・ ${r.shift} ・ 転勤${r.transfer} ・ ${r.seats}人</p><p>必須ライセンス　${esc(r.must.map(x=>credential[x]).join('、')||'記載なし')}</p>
       <div class="cp-flex"><div>${j.skills.map(id=>`<span class="cp-chip">${esc(data.name('skill',id))}</span>`).join('')}</div>
       <div class="cp-run">${press('sensor','拠点のIoT',j.id,'cp-link')}${press('job','求人詳細',j.id,'secondary')}</div></div></article>`
   }).join('')||'<p>条件を変更して再度検索してください。</p>'}${limit<s.postings?press('more','さらに表示','','secondary'):''}`
  }
  jobs()
  function connect(){
    if(!active)return
    qs('#cp-connected').textContent=ready?'OpenAI 接続設定あり':'OpenAI 未接続'
    qs('#cp-gpt').innerHTML=aim==='weekly'?'<p>週次比較はサイト内で集計します。</p>':ready?`<p>確認画面で選んだ集計情報だけをOpenAIへ送信します。API利用料が発生します。</p>${s.postings?press('gpt','送信内容を確認','','secondary'):''}`:
      `<p>検索と分析はこの端末で動きます。集計結果をChatGPTで相談するには、相談文をコピーして貼り付けてください。</p><div class="cp-run">${s.postings?press('copy','相談文をコピー','','cp-link'):''}<a class="cp-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPTを開く ${I('external-link',15)}</a></div>`
  }
  fetch('/api/chappy',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(x=>{ready=!!x?.ready;connect()}).catch(connect)
  async function gpt(){
    if(!active||!ready||controller)return
    controller=new AbortController()
    const out=qs('#cp-gpt')
    out.textContent='回答を生成しています…'
    try{
      const r=await fetch('/api/chappy',{method:'POST',headers:{'Content-Type':'application/json','x-itja-request':'chappy'},body:JSON.stringify({...payload,confirmed:true}),signal:controller.signal})
      const v=await r.json()
      if(!active)return
      out.innerHTML='<p class="cp-pre"></p><small>OpenAIによる補足です。数値は集計結果で確認してください。</small>'
      out.querySelector('p').textContent=r.ok?v.body:v.message
    }catch{if(active)out.textContent='回答を取得できません。サイト内の集計をご確認ください。'}
    finally{controller=null}
  }
  const packageText=()=>['ITジョブアナライズの架空求人です。「'+aims[aim]+'」について数字から読み取れることと、企業に確認すべき点を3つに整理してください。採用確率や個人の適性は推測しないでください。',tag,result.message,result.title,...result.bars.map(x=>x.name+'　'+fmt(x.value)+result.unit+(x.sub?' （'+x.sub+'）':'')),result.note].filter(Boolean).join('\n')
  function redraw(f=filters){
    oldScope=JSON.stringify([f,month])
    setFilters(f)
    root.querySelector('.cp-chat')?.scrollIntoView({block:'nearest'})
  }
  function ask(q){
   const next=interpret(data,q,filters,flags)
   if(next.error){const box=qs('.cp-err');box.textContent=next.error+' 以下の集計は変更していません。';box.hidden=false;return}
   feedback=newAnswer()
   question=q;aim=next.aim;flags=next.flags
   redraw(next.filters)
  }
  qs('#cp-ask').onsubmit=ev=>{ev.preventDefault();ask(ev.target.querySelector('input').value.trim())}
  body.onclick=async ev=>{
   const b=ev.target.closest('[data-cp]')
   if(!b)return
   const {cp:k,value:v}=b.dataset
   switch(k){
    case 'career':return career(modal,scope.rows,data,detail,tag)
    case 'benefits':return benefits(modal)
    case 'commute':return commute(modal)
    case 'more':limit+=10;jobs();break
    case 'results':qs('#cp-results').scrollIntoView({block:'start'});break
    case 'job':detail(v);break
    case 'sensor':selectedSite=enrich(a.rows.find(j=>j.id===v)).siteId;location.hash='iot';break
    case 'ask':ask(v);break
    case 'aim':aim=v;question='';redraw();break
    case 'del-cert':delete flags.cert;question='';redraw();break
    case 'clear':flags={};question='';redraw();break
    case 'toggle':flags[v]=!flags[v];if(flags[v]&&['first','grad'].includes(v))flags[v==='first'?'grad':'first']=false;question='';redraw();break
    case 'copy':
      try{await navigator.clipboard.writeText(packageText());toast('相談文をコピーしました。')}catch{modal('相談文をコピー','<textarea class="cp-copy" readonly rows="9">'+esc(packageText())+'</textarea>')}
      break
    case 'how':
      modal('チャッピーAIの分析方法',`<div class="cp"><h3>サイト内分析</h3><p>質問を2文字ずつに区切り、例文から学習した単語の重み（TF-IDF）で9つの分析項目に分類します。地名や技術名などは登録された語句と照合します。一般的な対話やすべての条件の解釈には対応していません。表示された条件を必ずご確認ください。</p><p>対象は月末掲載中の架空求人です。求人件数は求人IDの数、募集人数は募集枠の合計です。追加の条件は求人相談と現場IoTだけで有効です。勤務帯や転勤が未確認の場合は条件一致とみなしません。</p><h3>データの取り扱い</h3><p>質問は端末内だけで処理します。個人名や連絡先は入力しないでください。生成AIが接続済みのときも、確認操作なしで外部に送信しません。</p></div>`);break
    case 'gpt':
      if(!ready||!s.postings)return
      modal('OpenAIに送信する集計情報',`<div class="cp"><strong>${aims[aim]}</strong><p>当月 ${s.postings}件、前月 ${payload.prior}件、募集 ${s.vacancies}人、${s.firms}社、長期掲載 ${s.long}件</p><p>${esc(payload.bars.map(b=>b.name+' '+b.value+'件').join('、'))}</p><p>質問文・企業名・個人情報・IoTデータは送りません。API利用料が発生します。</p><button class="primary" id="cp-send">送信して補足を作成</button></div>`)
      document.querySelector('#cp-send').onclick=()=>{document.querySelector('#dialog').close();gpt()};break
   }
  }
  return ()=>{active=false;controller?.abort()}
 }
 return {mount,banner,reset}
}
