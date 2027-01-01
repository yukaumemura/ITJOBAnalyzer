import {registeredLanguages,languageById} from './programming-languages.js'
import {routes,urgency} from './publication.js'
import {icon as I} from './icons.js'
import {day,norm} from './work-model.js'
import {safe as h} from './locations.js'

const heading='超特大炎上警報'
const title=`<span class="hot-title">${I('triangle-alert',19)}${heading}</span>`
const levelText=(level)=>level?'Lv.'+level+' '+urgency[level]:urgency[0]
const fmtDate=date=>h(date).replaceAll('-','/')
const disclosure='本人限定の試作です。登録済みの全派遣元（個別停止中を除く）の受信箱と営業のお知らせに掲載します。外部への送信はありません。'
export const boardFocus={}
export function signal(a){
  if(!a)return ''
  return `<div class="hot-signal"><div>${title}<span>警報期限　${fmtDate(a.until)}</span></div>
    <div class="hot-routes">${routes.map(([id,label])=>{
      const {level,count}=a[id]
      return `<div><span>${label}</span><strong>${count}人</strong><span class="hot-level" data-level="${level}">${levelText(level)}</span></div>`
    }).join('')}</div><div class="hot-cause">募集理由　${h(a.reason)}</div><div>${h(a.role)} ${a.secured!=null?`確保済み ${a.secured}人 ／ 残り ${a.dispatch.count+a.free.count-a.secured}人`:""} ${h(a.situation)}</div>${a.incident!=null?`<div>開発状況 Lv.${a.incident}　${a.progress!=null?'改善進捗 '+a.progress+'%':''} ${a.due?'／ 解除予定 '+h(a.due):''}</div>`:''}</div>`
}
export function hotFields(today,count,end,previous){
  const until=previous?.until||(end&&end<day(today,7)?end:day(today,7))
  return `<div class="hot-fields">${routes.map(([id,label],i)=>{
    const size=previous?previous[id].count:i?0:count||1
    const level=previous?previous[id].level:size?5:0
    return `<div class="hot-pair"><b>${label}</b>
      <label>募集人数（人）<input aria-label="${label}の募集人数" data-hot="${id}" type="number" required min="0" max="1000" value="${size}"></label>
      <label>緊急度<select aria-label="${label}の緊急度" data-hot="${id}-level">${urgency.map((_,j)=>`<option value="${j}" ${j===level?'selected':''}>${levelText(j)}</option>`).join('')}</select></label></div>`
  }).join('')}
    <div class="hot-why"><label>募集理由<input data-hot="reason" required maxlength="240" placeholder="例　増員が必要なため" value="${h(previous?.reason)}"></label>
    <label>警報期限<input data-hot="until" type="date" min="${today}" required value="${h(until)}"></label></div>
    <div class="hot-why"><label>必要職種<input data-hot="role" maxlength="60" value="${h(previous?.role)}"></label><label>確保済み人数<input type="number" min="0" max="1000" data-hot="secured" value="${h(previous?.secured)}"></label></div>
    <label>プロジェクトの状況<input data-hot="situation" maxlength="180" placeholder="未確認の場合は空欄" value="${h(previous?.situation)}"></label>
    <details><summary>開発上の問題と改善状況を記録</summary>
    <label>開発状況（募集の緊急度とは独立）<select data-hot="incident"><option value="">未確認</option>${['問題なし','軽微な問題','注意が必要','複数の問題発生','重大な問題発生','超特大炎上警報'].map((s,i)=>`<option value="${i}" ${previous?.incident===i?'selected':''}>Lv.${i} ${s}</option>`).join('')}</select></label>
    ${[['occurred','問題発生日時','datetime-local'],['cause','問題の原因','text'],['plan','改善計画','text'],['weekend','休日出勤の可能性','text'],['progress','改善進捗率（%）','number'],['due','解除予定日','date']].map(([k,label,t])=>`<label>${label}<input data-hot="${k}" maxlength="180" type="${t}" ${t==='number'?'min="0" max="100"':''} value="${h(previous?.[k])}"></label>`).join('')}</details>
    <p>${disclosure} 期限後は通常掲載に戻ります。</p></div>`
}
export function readAlert(node){
  const val=id=>node.querySelector('[data-hot="'+id+'"]')?.value
  const result={reason:val('reason').trim(),until:val('until')}
  for(const k of ['occurred','cause','plan','weekend','progress','due','incident'])if(val(k)?.trim())result[k]=['progress','incident'].includes(k)?+val(k):val(k).trim()
  for(const k of ['role','situation','secured'])if(val(k).trim()) result[k]=k==='secured'?+val(k):val(k).trim()
  for(const [id] of routes){
    const count=+val(id)
    result[id]={count,level:count?+val(id+'-level'):0}
  }
  return result
}
export function setupFields(node){
  for(const [id] of routes){
    const num=node.querySelector('[data-hot="'+id+'"]')
    const level=node.querySelector('[data-hot="'+id+'-level"]')
    num.oninput=()=>{if(!+num.value)level.value=0;else if(!+level.value)level.value=5}
    level.onchange=()=>{if(!+level.value)num.value=0;else if(!+num.value)num.value=1}
  }
}
async function request(change,org){
  const q=new URLSearchParams({role:'client',board:change?'client':'bulletins'})
  if(org)q.set('org',org)
  const res=await fetch('/api/work?'+q,{cache:'no-store',...change?{method:'POST',headers:{'Content-Type':'application/json','x-itja-request':'work'},body:JSON.stringify(change)}:{}})
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error('ログイン状態を確認してください。')
  const w=await res.json()
  if(!res.ok)throw Error(w.message||'求人を読み込めませんでした。')
  return w
}
import {jobLicensePredicate,issuedLicenses} from './job-licenses.js'
const info={city:'勤務地',site:'拠点',dept:'部署',count:'募集人数（人）',skills:'必要スキル',years:'必要経験（年）',certs:'必須ライセンス',nice:'歓迎条件・ライセンス',shift:'勤務時間',remote:'出社・在宅',ot:'月の残業（時間）',start:'勤務開始日',end:'勤務終了日',training:'研修',nice:'歓迎条件',beginners:'未経験枠（人）',transit:'通勤',environment:'開発環境',support:'補足'}
function description(p){
  const t=p.terms
  return `<div class="hot-detail"><strong>${h(p.client)}　${p.source?h(p.source):''}</strong><h3>${h(t.title)}</h3><p>${h(t.task)}</p>
    <dl>${Object.entries(info).filter(([key])=>t[key]!=null&&t[key]!=='').map(([key,title])=>`<div><dt>${title}</dt><dd>${h(t[key])}</dd></div>`).join('')}</dl></div>`
}
function post(p,i,manage){
  const t=p.terms
  return `<article class="hot-post ${p.alert?'pinned':''}">
    ${signal(p.alert)}
    <div class="hot-bottom"><div><span>${h(p.client)}　·　${h(t.city)}　${h(t.site)}</span>
    <h3>${h(t.title)}</h3><p>${h([t.dept,t.skills,t.shift].filter(Boolean).join(' ／ '))}</p></div>
    <div class="hot-actions"><button class="secondary" data-open-post="${i}">求人詳細</button>${manage?`<button class="textBtn" data-modify="${i}">警報を変更</button><button class="textBtn" data-clear-post="${i}">解除</button>`:''}</div></div></article>`
}
function bindView(root,items,modal){
  for(const btn of root.querySelectorAll('[data-open-post]')){
    btn.onclick=()=>showPost(items[+btn.dataset.openPost],modal)
  }
}
function showPost(p,modal){
  modal('求人詳細',signal(p.alert)+description(p)+'<div class="hot-actions"><a class="secondary" href="#agencyInbox">派遣元の受信箱</a><a class="secondary" href="#jobHistory">求人発行履歴</a><a class="primary" href="#jobOps">求人操作</a></div>',true)
  for(const a of document.querySelectorAll('#dialog .hot-actions a'))a.onclick=()=>{
    boardFocus.client=p.client
    if(a.hash==='#jobOps')boardFocus.operation=p.id
    document.querySelector('#dialog').close()
  }
}
const bulletinRequests=new WeakMap()
export async function mountBulletins(root,{modal,advanced,companies}){
  const turn={}
  bulletinRequests.set(root,turn)
  root.innerHTML=''
  try{
    const {items:all}=await request()
    if(bulletinRequests.get(root)!==turn||!root.isConnected||!all?.length)return
    const matches=jobLicensePredicate(advanced)
    const items=all.filter(p=>(!companies||companies.has(p.client))&&(!matches||matches(issuedLicenses(p.terms))))
    if(!items.length)return
    const languages=items.map(p=>registeredLanguages(p.terms.skills))
    const ids=[...new Set(languages.flat().map(x=>x.id))].sort((a,b)=>languageById.get(a).name.localeCompare(languageById.get(b).name,'en'))
    root.innerHTML=`<div class="hot-list">${ids.length?`<label class="pl-live">派遣先の発行求人を言語で絞る<select><option value="">すべての言語</option>${ids.map(id=>`<option value="${id}">${h(languageById.get(id).name)}</option>`).join('')}</select></label>`:''}<div data-bulletins></div></div>`
    const draw=id=>{
      const visible=items.filter((_,i)=>!id||languages[i].some(x=>x.id===id))
      const box=root.querySelector('[data-bulletins]')
      const live=visible.filter(p=>p.alert).length
      box.innerHTML=`${live?`<div class="hot-heading"><h2>最優先の求人 <b>${live}件</b></h2><span>緊急度順 · 本人限定</span></div>${visible.slice(0,live).map((p,i)=>post(p,i,false)).join('')}`:''}
      ${visible.length>live?`<details class="card ins-method" ${id?'open':''}><summary>派遣先の発行求人　${visible.length-live}件</summary>${visible.slice(live).map((p,i)=>post(p,i+live,false)).join('')}</details>`:''}
      <p>発行求人にはライセンスの検索条件を適用します。その他の条件・集計月・件数・統計はサンプル求人のみが対象です。</p>`
      bindView(box,visible,modal)
    }
    draw('')
    const select=root.querySelector('.pl-live select')
    if(select)select.onchange=()=>draw(select.value)
    if(boardFocus.post){
      const p=items.find(p=>p.id===boardFocus.post)
      delete boardFocus.post
      if(p)showPost(p,modal)
    }
  }catch(err){if(root.isConnected&&bulletinRequests.get(root)===turn)root.textContent='発行求人を取得できません。'+err.message}
}
function fromSample(j,ctx,today){
  return {client:ctx.company,source:j.id,terms:{title:j.title,task:j.task,city:ctx.place(j),dept:j.dept,site:j.site,
    skills:ctx.skills(j),certs:ctx.certs(j),nice:ctx.preferred?.(j)||'',years:j.minYears,shift:j.shift,remote:j.work,ot:j.overtime,training:j.training,
    count:j.seats,start:day(today,7),end:day(today,97)}}
}
export async function mountUrgent(root,ctx){
  const {company,rows,toast,modal}=ctx
  const refresh=()=>ctx.updated?ctx.updated():mountUrgent(root,ctx)
  root.innerHTML=`<section class="card ins-card"><div class="ins-head"><h2>${title}</h2><span>人手不足による緊急募集</span></div><div class="hot-body" aria-live="polite">読み込み中…</div></section>`
  const box=root.querySelector('.hot-body')
  let w
  try{w=await request()}catch(err){box.textContent=err.message;return}
  if(!box.isConnected)return
  if(!w.member){
    box.innerHTML='<p>派遣とフリーランスの必要人数・緊急度（5段階）を案件ごとに設定できます。</p><a class="secondary" href="#register">会員登録して警報を設定</a>'
    return
  }
  const items=w.items.filter(p=>p.alert&&(!company||p.client===company))
  const current=items.length>1?`<div class="hot-totals">${routes.map(([key,name])=>{
    const count=items.reduce((sum,p)=>sum+p.alert[key].count,0)
    const level=Math.max(...items.map(p=>p.alert[key].level))
    return `<span>${name}　<b>${count}人</b>　${level?'最高 '+levelText(level):'募集なし'}</span>`
  }).join('')}</div>`:''
  box.innerHTML=`<div class="hot-bottom"><p>${items.length?'発令中 '+items.length+'件':'現在、発令中の警報はありません。'}　派遣・フリーランス別に人数と緊急度を指定できます。</p>
    <div class="hot-actions">${company?'<button class="primary" data-raise>案件を選んで警報を設定</button>':'<button class="secondary" data-st="picker" data-val="company">企業を選ぶ</button>'}
      ${w.items.length?'<button class="secondary" data-manage>発行済み求人の警報管理</button>':''}</div></div>
    ${current}${items.map((p,i)=>post(p,i,true)).join('')}
    <div class="hot-bottom"><small>人材募集の緊急度です。開発の遅延や障害の有無は示しません。</small><a href="#jobs" class="textBtn">求人一覧へ ${I('chevron-right',15)}</a></div>`
  bindView(box,items,modal)
  box.querySelector('[data-raise]')?.addEventListener('click',()=>{
    const linked=new Map(w.items.filter(p=>p.client===company&&p.source).map(p=>[p.source,p]))
    configure(rows.map(j=>linked.get(j.id)||fromSample(j,ctx,w.today)))
  })
  box.querySelector('[data-manage]')?.addEventListener('click',()=>configure(w.items))
  for(const btn of box.querySelectorAll('[data-modify]'))btn.onclick=()=>configure([items[+btn.dataset.modify]])
  for(const btn of box.querySelectorAll('[data-clear-post]'))btn.onclick=()=>confirmAlert(items[+btn.dataset.clearPost],null)
  function configure(posts){
    const choices=posts.map((p,i)=>{
      const t=p.terms
      const label=[p.client,p.source,t.title,t.site,t.dept,p.id?.slice(0,8)].filter(Boolean).join(' ／ ')
      return {key:norm([label,p.id,t.city,t.skills,t.task].join(' ')),html:`<option value="${i}">${p.alert?'【発令中】':''}${h(label)}</option>`}
    })
    modal(heading+'の設定',`<div class="hot-form">
      ${posts.length>1?'<label>案件を検索<input id="hot-search" placeholder="求人ID・会社名・拠点・スキルなど" type="search"></label>':''}
      <label>対象企業・案件<select id="hot-select"></select></label>
      <form id="hot-editor"></form></div>`,true)
    const select=document.querySelector('#hot-select'),form=document.querySelector('#hot-editor')
    const search=document.querySelector('#hot-search')
    function narrow(){
      const q=(search?.value||'').trim().split(/\s+/).map(norm)
      const options=choices.filter(c=>q.every(word=>c.key.includes(word)))
      const prev=select.value
      select.innerHTML=options.map(x=>x.html).join('')
      select.disabled=!options.length
      if(prev&&[...select.options].some(o=>o.value===prev))select.value=prev
      if(!options.length){form.innerHTML='<p>合致する案件がありません。検索語を変更してください。</p>';return}
      if(select.value!==prev)draw()
    }
    if(search)search.oninput=narrow
    function draw(){
      const p=posts[+select.value],t=p.terms
      form.innerHTML=`<p><b>${h(t.title)}</b>　${h(t.city)}　${h(t.skills)}　${p.id?'募集枠 '+t.count+'人':'選択したサンプル案件を緊急募集用の求人として新規発行します。'}</p>
      ${!p.id?`<div class="hot-dates"><label>勤務開始日<input type="date" required name="start" value="${t.start}"></label><label>勤務終了日<input type="date" required name="end" value="${t.end}"></label></div>`:''}
      ${hotFields(w.today,t.count,t.end,p.preFill||p.alert)}
      <p role="alert"></p><div class="hot-actions">${p.alert?'<button type="button" class="secondary" data-clear>警報を解除</button>':''}<button class="primary">周知内容を確認</button></div>`
      setupFields(form)
      form.querySelector('[data-clear]')?.addEventListener('click',()=>confirmAlert(p,null))
      form.onsubmit=ev=>{
        ev.preventDefault()
        const a=readAlert(form),count=a.dispatch.count+a.free.count
        const terms={...t,...Object.fromEntries(new FormData(form)),count}
        const warning=!a.reason?'募集理由を入力してください。':!count?'1人以上の募集人数を指定してください。':p.id&&count!==t.count?'合計を募集枠の'+t.count+'人に合わせてください。募集枠は「求人操作」の「修正・更新」から変更できます。':terms.start>terms.end||a.until>terms.end?'勤務終了日と警報期限を確認してください。':''
        if(warning){form.querySelector('[role=alert]').textContent=warning;return}
        confirmAlert({...p,terms},a)
      }
    }
    select.onchange=draw
    narrow()
  }
  function confirmAlert(p,alert){
    const action=!alert?'clearAlert':p.id?'setAlert':'issueAlert'
    modal(alert?'周知内容の確認':'警報の解除',`<div class="hot-form">
      ${alert?signal(alert)+`<p>${disclosure}（登録 ${w.agencyCount}社）</p>`:'<p>優先表示と営業への警報を終了します。求人と発行先は維持されます。</p>'}
      ${description(p)}<p role="alert"></p><div class="hot-actions"><button class="secondary" data-cancel>戻る</button>
      <button class="primary" data-send>${alert?'警報を発令して周知':'解除を確定'}</button></div></div>`,true)
    const dlg=document.querySelector('#dialog'),btn=dlg.querySelector('[data-send]')
    dlg.querySelector('[data-cancel]').onclick=()=>alert?configure([{...p,alert:p.alert,preFill:alert}]):dlg.close()
    btn.onclick=async()=>{
      btn.disabled=true
      try{
        await request({action,id:p.id||'',revision:w.revision,data:p.id?{alert}:{company:p.client,terms:p.terms,source:p.source,alert}},p.id?p.client:'')
        boardFocus.client=p.client
        window.dispatchEvent(new Event('itja-publications'))
        if(btn.isConnected)dlg.close()
        if(root.isConnected)refresh()
        toast(alert?'警報を発令し、派遣元と営業に周知しました。':'警報を解除しました。')
      }catch(err){
        if(!btn.isConnected)return
        btn.disabled=false
        const error=dlg.querySelector('[role=alert]')
        error.textContent=err.message
        if(err.message.includes('発行済みの案件')){
          const link=document.createElement('a')
          link.href='#jobOps'
          link.className='secondary'
          link.textContent='求人操作で確認'
          link.onclick=()=>{boardFocus.client=p.client}
          error.append(' ',link)
        }
      }
    }
  }
}
