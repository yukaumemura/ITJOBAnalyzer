import {jobLicenseLink} from './license-picker.js'
import {pickerLink} from './language-ui.js'
import {operationFilters,operationSorts,operationStatus,operationResults,operationButtons,operationCard,operationSearch,matchesPosting} from './job-operations.js'
import {jobPages,activeAlert} from './publication.js'
import {boardFocus,signal,hotFields,setupFields,readAlert} from './urgent.js'
import {responseChart,stageChart,pareto} from './operations-viz.js'
import {courseList,editCourses,bindCourses,collectCourses} from './education.js'
import {types,access,policies,facilities,locationSummary,facts,locationDetails} from './locations.js'
import {commute} from './career.js'
import {icon as I} from './icons.js'
import {reviewPost} from './post-review.js'
import {openWork} from './portal-model.js'
import {norm,day} from './work-model.js'

const e=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(action,label,id='',style='secondary',icon='',agency='')=>`<button type="button" class="${style}" data-sv="${action}" data-id="${e(id)}" data-company="${e(agency)}">${icon?I(icon,17):''}${e(label)}</button>`
const options=(list,val)=>list.map(s=>`<option ${val===s?'selected':''}>${e(s)}</option>`).join('')
const field=(k,label,value='',kind='text',must=false,max=150,placeholder='',wide=false)=>{
  const attrs=`name="${k}" ${must?'required':''}`, hint=`placeholder="${e(placeholder)}"`
  const input=Array.isArray(kind)?`<select ${attrs}>${options(kind,value)}</select>`:
    kind==='area'?`<textarea rows="${max>600?6:3}" ${attrs} maxlength="${max}" ${hint}>${e(value)}</textarea>`:
    `<input type="${kind}" ${attrs} value="${e(value)}" ${hint} ${kind==='number'?`min="${k==='count'?1:0}" max="${max}" step="1"`:`maxlength="${max}"`}>`
  return `<label class="w-field ${wide?'w-full':''}"><span>${label}${must?'<b>必須</b>':''}</span>${input}${k==='skills'?pickerLink():jobLicenseLink(k)}</label>`
}
const badge=status=>`<span class="w-badge ${['発行中','対応可','回答済み','受注'].includes(status)?'green':['停止中','対応中','辞退','期間終了'].includes(status)?'orange':['発注済み','解決済み'].includes(status)?'violet':['下書き','取り下げ','募集終了','削除済み'].includes(status)?'sv-gray':''}">${e(status)}</span>`
const row=(l,r)=>`<div class="w-row"><div>${l}</div><div class="w-actions">${r}</div></div>`
const alertBox='<div data-alert role="alert" hidden></div>'
const submit=label=>`<button type="submit" class="primary">${label}</button>`
const cancel=button('close','キャンセル','','textBtn')
const muted=s=>`<p>${e(s)}</p>`
const formData=f=>Object.fromEntries(new FormData(f))
const pick=(list,val,name)=>`<label class="w-pick"><select aria-label="${name}" data-org>${options(list,val)}</select>${I('chevron-down',16)}</label>`
const detailFields={city:'勤務地',site:'工場・事業所',dept:'配属部署',contact:'担当者',shift:'勤務時間・交替制',remote:'出社・在宅',skills:'必須スキル',certs:'必須ライセンス',nice:'歓迎条件',years:'実務経験（年）',beginners:'未経験枠（人）',training:'研修',ot:'残業（月間・時間）',transit:'交通アクセス',support:'補足・就業環境'}
function summary(t){
  return `<div class="sv-over"><h2>${e(t.title)}</h2>${muted([t.count?t.count+'人':'人数未定',(t.start||'未定')+' 〜 '+(t.end||'未定')].join('　'))}<div class="sv-pre">${e(t.task||'仕事内容は未入力です。')}</div><dl class="w-data">${Object.entries(detailFields).filter(([k])=>t[k]!=null&&t[k]!=='').map(([k,name])=>`<div><dt>${name}</dt><dd>${e(t[k])}</dd></div>`).join('')}</dl>${locationSummary(t.location)}${courseList(t.programs,{sample:t.programSample,label:'派遣先の教育・研修制度（求人添付）'})}</div>`
}
const linkClient='<a href="#publish" class="secondary">派遣先の求人管理</a>',linkAgency='<a href="#agencyInbox" class="secondary">派遣元の受信箱</a>'
const lastOrg={}
let nextLocation=''

export function startService(root,account,{page,modal,toast,notices,onUpdate,branchMenu}){
  const help=page==='contact'||page==='adminSupport',branches=page==='branches',client=page==='publish'||Object.hasOwn(jobPages,page)||branches,dialog=document.querySelector('#dialog')
  const ops=page==='jobOps'
  let order=operationSorts[0],editId='',opFocus=''
  let mode=page==='adminSupport'&&account.siteAdmin?'operator':help?'support':client?'client':'agency',w,busy=false,filter='すべて',search=''
  if(client&&boardFocus.client){lastOrg.client=boardFocus.client;delete boardFocus.client}
  const active=()=>root.isConnected
  const find=id=>w.items.find(v=>v.id===id)
  function failure(message){
    const box=(dialog.open?dialog:root.querySelector('#op-edit:not([hidden])')||root).querySelector('[data-alert]')
    if(!box)return toast(message)
    box.hidden=false
    box.textContent=message
    box.scrollIntoView({block:'nearest'})
  }
  async function update(change=null,message='',org=lastOrg[mode]||'',next=mode){
    if(busy||!active())return
    busy=true
    const qs=new URLSearchParams({role:client?'client':'sales',board:next,org})
    const panel=dialog.open?dialog:root
    panel.setAttribute('aria-busy','true')
    try{
      const res=await fetch('/api/work?'+qs,{cache:'no-store',...change?{method:'POST',headers:{'Content-Type':'application/json','x-itja-request':'work'},body:JSON.stringify({...change,revision:w.revision})}:{}})
      if(!res.headers.get('content-type')?.includes('application/json'))throw Error('ログイン状態をご確認ください。')
      const result=await res.json()
      if(!active())return
      if(!res.ok){
        if(res.status===409){
          pop('ほかの画面で更新されました','最新の内容を読み込むと、入力中の内容が消えます。必要な項目を控えてから再読み込みしてください。<div class="sv-bar">'+cancel+button('reload','最新の内容を読み込む','','primary')+'</div>')
          return
        }
        throw Error(result.message)
      }
      if(dialog.open)dialog.close()
      if(ops){
        if(!w||w.org!==result.org){
          filter='一覧';search='';order=operationSorts[0]
          const requested=boardFocus.operation
          delete boardFocus.operation
          const selected=requested&&result.items.find(x=>x.id===requested)
          if(selected){
            search=selected.id
            if(selected.status==='削除済み')filter=selected.status
          }
        }
        const changed=result.items.find(x=>x.id===result.focus)
        if(changed){
          const status=operationStatus(changed,result.today)
          if(filter!=='一覧'||status==='削除済み')filter=status
          // A corrected title may no longer match the previous words. Keep the saved job visible.
          if(!matchesPosting(changed,search))search=changed.id
          opFocus=changed.id
        }
      }else if(!w||w.org!==result.org||change||next!==mode){filter=change?.action==='remove'?'削除済み':'すべて';search=''}
      mode=next;w=result;lastOrg[mode]=w.org
      onUpdate?.(w)
      if(help)renderHelp()
      else if(branches)renderBranches()
      else if(client&&nextLocation){
        const id=nextLocation;nextLocation=''
        editor(null,id)
      }else if(page==='jobNew'&&(!change||change.action==='addClient'))editor()
      else if(page==='jobNew'){
        toast(message)
        boardFocus.client=w.org
        boardFocus.operation=w.focus
        location.hash='jobOps'
        notices()
        return
      }else renderBoard()
      if(message)toast(message)
      if(change&&client)notices?.()
      if(help&&change)ticket(w.items[0])
      if(['pauseOne','resumeOne'].includes(change?.action))details(find(w.focus))
      if(!ops&&change&&['issue','edit','saveDraft'].includes(change.action))window.scrollTo(0,0)
    }catch(err){
      if(!active())return
      if(!w)root.innerHTML=alertBox+button('reload','もう一度読み込む')
      const select=(branchMenu||root).querySelector('[data-org]')
      if(select&&w)select.value=w.org
      failure(err.message||'読み込めませんでした。')
    }finally{busy=false;panel.removeAttribute('aria-busy')}
  }
  const save=(action,id,data,message)=>update({action,id,data},message,w.org)
  function pop(title,body,handler,wide=false){
    modal(title,`<div class="wk sv">${handler?'<form>':''}${body}${alertBox}${handler?'</form>':''}</div>`,wide)
    const box=dialog.querySelector('.sv')
    box.onclick=handle
    if(handler)box.querySelector('form').onsubmit=ev=>{ev.preventDefault();if(!busy)handler(formData(ev.target))}
    dialog.scrollTop=0
    box.closest('.modalContent').scrollTop=0
  }
  const heading=(title,description,actions)=>`<div class="w-top">${row(`<a href="#member" class="w-back">マイページ</a><h1>${title}</h1>`,actions)}${muted(description)}</div>`
  const notice=msg=>`<div class="sv-note">${I('database',17)}<span>${msg}</span></div>`
  function renderHelp(){
    const operator=w.operator
    const history=`<section class="card sv-box">${row('<h2>お問い合わせ履歴　'+w.items.length+'件</h2>',button('reload','更新','','textBtn'))}
      ${w.items.length?w.items.map(x=>`<button class="sv-ticket" data-sv="ticket" data-id="${e(x.id)}">
        <span>${badge(x.status)} <small>${e(x.no)}　${e(x.category)}</small></span><strong>${e(x.title)}</strong>
        <small>${e(x.updated)}　${x.thread.length}件のやり取り</small></button>`).join(''):'<div class="sv-empty">'+I('file-text',28)+'<strong>お問い合わせはまだありません</strong><p>送信後、ここで回答を確認できます。</p></div>'}</section>`
    root.innerHTML=(page==='adminSupport'?'<a href="#admin" class="w-back">サイト管理に戻る</a>':'')+heading(operator?'お問い合わせ対応':'お問い合わせ',operator?'履歴から問い合わせを選び、回答と対応状況を登録します。':'ご質問や不具合のご連絡を受け付けます。回答はこのページの履歴で確認できます。',operator?'':'<a class="secondary" href="#adminSupport">'+I('shield-check',18)+'管理者として回答</a>')+
      notice('本人限定の試作です。送信内容はこのサイト内に保存されます。外部の窓口やメールには届きません。')+alertBox+
      (operator?history:`<div class="sv-help"><form id="sv-new" class="card sv-box"><h2>新しいお問い合わせ</h2>
      <div class="w-grid">${field('category','種類','',w.categories,true)}${field('page','対象のページ','','text',false,90,'例　派遣先の求人管理')}
      ${field('title','件名','','text',true,90,'例　求人の発行先を変更したい',true)}
      ${field('body','お問い合わせ内容','','area',true,1600,'操作した手順や、お困りの内容を記入してください。',true)}</div>
      <p>パスワード・個人情報・社外秘の情報は入力しないでください。</p>
      <div class="sv-bar">${submit('内容を確認')}</div></form><aside>${history}
      <section class="card sv-box"><h2>よくあるご質問</h2>
        <details><summary>派遣会社へ求人を出すには？</summary><p>会員登録後、<a href="#publish">派遣先の求人管理</a>で「新規求人を作成」を選び、発行先にチェックします。</p></details>
        <details><summary>求人を一時停止するには？</summary><p>求人の「停止」で全社への募集を止めます。1社だけなら「詳細・発行先」で対象の会社を選びます。</p></details>
        <details><summary>個別の職場の改善相談は？</summary><p>派遣元や派遣先へのご意見は<a href="#voice">相談・改善投稿</a>をご利用ください。</p></details>
      </section></aside></div>`)
    root.insertAdjacentHTML('beforeend',pareto(w.items))
    const form=root.querySelector('#sv-new')
    if(form)form.onsubmit=ev=>{
      ev.preventDefault()
      const d=formData(form)
      pop('お問い合わせ内容の確認',`<p>${e(d.category)}　${e(d.page)}</p><h3>${e(d.title)}</h3><div class="sv-over sv-pre">${e(d.body)}</div><p>この試作サイト内に記録されます。</p><div class="sv-bar">${cancel}${submit('送信する')}</div>`,()=>save('ticket','',d,'お問い合わせを受け付けました。'))
    }
  }
  function ticket(item){
    const op=w.operator
    pop(item.no+'　'+(op?'回答を登録':'お問い合わせ詳細'),`${badge(item.status)}　${e(item.category)}　${e(item.page)}
      <h3 class="sv-sub">${e(item.title)}</h3>
      ${item.thread.map(x=>`<div class="sv-post ${x.operator?'sv-reply':''}"><small>${x.operator?'運営（試作）':'利用者'}　${e(x.at)}</small><div class="sv-pre">${e(x.body)}</div></div>`).join('')}
      <div class="w-grid">${op?field('status','対応状況','回答済み',['対応中','回答済み','解決済み'],true):''}
      ${field('body',op?'回答':'追加の質問','','area',true,1600,'個人情報や機密情報は書かないでください。',true)}</div>
      <div class="sv-bar">${button('close','閉じる','','secondary')}${submit(op?'回答を登録':'質問を追加')}</div>`,d=>save(op?'answer':'followup',item.id,d,op?'回答を登録しました。':'質問を追加しました。'))
  }

  const local=id=>w.locations.find(l=>l.id===id)
  function renderBranches(){
    const active=w.locations.filter(l=>!l.archived)
    branchMenu.innerHTML=`<div class="es-heading">支店・工場管理</div>
      <div class="es-switch"><span>派遣先企業</span>
        <label class="pt-pick"><select aria-label="派遣先企業" data-org>${options(w.organizations,w.org)}</select>${I('chevron-down',16)}</label>
      </div>
      ${button('addClient','企業を追加','','pt-text','plus')}
      ${button('newLocation','支店・工場を追加','','pt-text','building-2')}
      ${button('editPrograms','教育・研修制度を編集','','pt-text','book-open')}`
    branchMenu.onclick=handle
    branchMenu.querySelector('[data-org]').onchange=ev=>update(null,'',ev.target.value)
    root.innerHTML=alertBox+`<section class="card sv-box sv-scope">
      <h2>${e(w.org)}</h2>
      <div class="vz-requests">${stageChart(w.stages||[])}</div>
      <div class="ed-client">
        <div class="ed-tools"><strong>企業共通の教育・研修制度</strong></div>
        ${courseList(w.programs,{sample:w.programSample,empty:true})}
        <p>求人作成時に添付できます。支店・工場独自の研修は各拠点に登録してください。発行済みの求人には自動反映されません。</p>
      </div>
      <div class="loc-tools"><h2>登録拠点 <span>${active.length}か所</span></h2>
        <label class="sv-search">${I('search',17)}<input type="search" aria-label="拠点を検索" placeholder="拠点名・住所・最寄り駅"></label>
        <label><input type="checkbox" data-closed> 利用停止中も表示</label></div>
      <p>既存の案件・求人にある拠点も表示しています。未確認の項目は「編集」から登録できます。</p>
      </section><div class="loc-grid" aria-live="polite"></div>
      <p>本人限定の試作です。実在する企業の非公開情報や個人情報は入力しないでください。</p>`
    const req=root.querySelector('.vz-requests')
    req.onchange=e=>{req.innerHTML=stageChart(w.stages||[],e.target.value)}
    const search=root.querySelector('input[type=search]'),closed=root.querySelector('[data-closed]')
    function show(){
      const list=w.locations.filter(l=>(closed.checked||!l.archived)&&norm([l.name,l.type,l.city,l.address,l.station,l.roles].join(' ')).includes(norm(search.value)))
      root.querySelector('.loc-grid').innerHTML=list.map(l=>`<article class="card sv-box loc-card">
        ${row(`<div class="loc-title">${l.demo?badge('サンプル'):''}${badge(l.archived?'利用停止中':l.type)} <h2>${e(l.name)}</h2></div>`,l.archived?button('restoreLocation','利用再開',l.id):button('editLocation','編集',l.id,'secondary','sliders-horizontal'))}
        <div class="loc-address">${I('map-pin',17)}<span>${e(l.city)}${e(l.address||'（詳細住所は未確認）')}</span></div>
        <p>最寄り駅　${e(l.station||'未確認')}${l.minutes!=null&&l.minutes!==''?'　／　バス '+e(l.minutes)+'分':''}</p>
        ${facts(l)}
        <details><summary>通勤条件・研修・確認日</summary>${locationDetails(l)}</details>
        <div class="loc-meta">${l.demo?'架空の入力例　／　':''}${l.imported?'案件・求人から取込':'更新 '+e(l.updated)}${l.asOf?'　／　確認 '+e(l.asOf):''}</div>
        ${l.archived?'':`<div class="loc-footer">${button('archiveLocation','利用停止',l.id,'textBtn')}${button('travel','通勤試算',l.id,'secondary')}${button('makeJob','求人を作成',l.id,'primary','plus')}</div>`}
        </article>`).join('')||'<div class="card sv-box sv-empty">'+(w.locations.length?'表示できる拠点がありません。検索条件や利用停止中の拠点をご確認ください。':'この企業の拠点は未登録です。「支店・工場を追加」から入力してください。')+'</div>'
    }
    search.oninput=closed.onchange=show
    show()
  }
  function locationForm(l={}){
    const f=(k,label,kind='text',max=120,hint='',wide=false,must=false)=>field(k,label,l[k],kind,must,max,hint,wide)
    const section=(title,body)=>`<h3 class="loc-section">${title}</h3><div class="w-grid">${body}</div>`
    pop(l.id?'支店・工場を編集':'支店・工場を追加',
      '<strong>'+e(w.org)+'</strong>'+section('基本情報',
        f('type','拠点種別',types)+f('name','支店・工場名','text',150,'例　豊田南工場',false,true)+
        f('city','都道府県・市区町村','text',120,'例　愛知県豊田市',false,true)+f('address','住所（町名・番地・建物名）','text',200,'例　サンプル町1-2 製造棟'))+
      section('交通・駐車設備',Object.entries(facilities).map(([k,name])=>f(k,name,access)).join('')+
        f('station','最寄り駅','text',120,'例　最寄駅 東口')+f('walk','駅から徒歩（分）','number',360)+
        f('stop','通勤バスの乗り場')+f('minutes','バス乗車時間（分）','number',360)+
        f('bus','通勤バスの時刻・料金・利用条件','area',400,'例　平日 7時台に3便、要事前申請',true)+
        f('notes','駐車料金・通勤の注意点','area',400,'例　原付は指定区画、車は月額制',true))+
      section('未経験者の採用・受け入れ方針',f('grad','新卒・未経験',policies)+f('mid','中途・未経験',policies)+
        f('roles','対象職種・必要な資格や条件','area',300,'例　評価補助、Excelの基本操作',true)+
        f('training','研修・受入体制','area',400,'例　入社後1か月は指導員と実機評価',true)+f('asOf','情報確認日','date'))+
      '<p>不明な情報は空欄・未確認のまま保存できます。ここでの変更は発行済みの求人に自動反映されません。</p><div class="sv-bar">'+cancel+submit('拠点を保存')+'</div>',
      d=>save('saveLocation',l.id||'',d,'拠点を保存しました。'),true)
    const el=dialog.querySelector('form').elements
    el.asOf.max=w.today
    el.shuttle.onchange=()=>{
      for(const k of ['stop','minutes','bus']){
        el[k].disabled=el.shuttle.value==='なし'
        el[k].closest('label').hidden=el[k].disabled
      }
    }
    el.shuttle.onchange()
  }
  function linkLocation(form,selected,t){
    const select=form.elements.locationId,city=form.elements.city,site=form.elements.site
    const available=w.locations.filter(l=>!l.archived)
    const old=t.location
    const manual={city:city.value,site:site.value}
    if(old)select.add(new Option('前回の拠点情報を維持','keep'))
    available.forEach(l=>select.add(new Option(l.name+' ／ '+l.city,l.id)))
    select.value=selected|| (old?'keep':'')
    let last=''
    const sync=()=>{
      if(!last){manual.city=city.value;manual.site=site.value}
      const id=select.value,l=id==='keep'?old:local(id)
      city.readOnly=site.readOnly=!!l
      city.value=l?l.city:manual.city
      site.value=l?l.name:manual.site
      form.querySelector('.loc-preview').innerHTML=(l?locationSummary(l):'')+(id==='keep'?'<p>登録済みの拠点を選び直すと、最新の情報に更新できます。</p>':'')
      last=id
    }
    select.onchange=sync
    sync()
  }
  function renderOperations(){
    const org=pick(w.organizations,w.org,'派遣先企業')
    const links='<a class="secondary" href="#jobHistory">'+I('clock-3',16)+'求人発行履歴</a><a class="primary" href="#jobNew">'+I('plus',17)+'求人新規</a>'
    root.innerHTML=heading('求人操作','自社の求人を検索して、内容の修正・更新や掲載状況の変更ができます。',links)+
      alertBox+'<div id="op-board">'+operationSearch({org,search,order,button})+
      notice('本人限定の試作です。発行先の受信箱もこのサイト内のサンプルです。外部の企業には送信されません。')+'</div><div id="op-edit" hidden></div>'
    root.querySelector('[data-org]').onchange=ev=>update(null,'',ev.target.value)
    const input=root.querySelector('[type=search]')
    input.oninput=()=>{search=input.value;list()}
    root.querySelector('.op-find').onsubmit=ev=>{
      ev.preventDefault()
      search=input.value
      list()
      input.blur()
    }
    root.querySelector('[data-op-sort]').onchange=ev=>{order=ev.target.value;list()}
    list()
    if(opFocus){
      const current=[...root.querySelectorAll('[data-post-id]')].find(el=>el.dataset.postId===opFocus)
      opFocus=''
      if(current){
        current.focus({preventScroll:true})
        current.scrollIntoView({block:'nearest'})
      }
    }
  }
  function operationList(){
    const {count,rows}=operationResults(w.items,w.today,search,filter,order)
    root.querySelector('.sv-tabs').innerHTML=operationFilters.map(s=>`<button type="button" data-sv="filter" data-id="${s}" aria-pressed="${filter===s}">${s}<span>${count[s]}</span></button>`).join('')
    root.querySelector('#op-count').innerHTML='該当求人 <b>'+rows.length+'</b> 件'+(filter==='一覧'?'<small>削除済みを除く</small>':'')
    const deleted=filter==='一覧'&&count['削除済み']>0
    const fallback=deleted?button('filter','削除済みの求人を見る','削除済み'):(search||filter!=='一覧')?button('resetOps','絞り込みを解除'):'<a class="primary" href="#jobNew">求人新規</a>'
    root.querySelector('#sv-list').innerHTML=rows.map(p=>operationCard(p,w.today,{badge,signal,actions})).join('')||
      `<div class="card sv-empty">${I('briefcase-business',30)}<strong>該当する求人はありません</strong>${fallback}</div>`
  }
  function renderBoard(){
    if(ops)return renderOperations()
    const label=client?'派遣先企業':'受信する派遣会社'
    const manage=Object.hasOwn(jobPages,page)
    const linkOps='<a href="#jobOps" class="secondary">求人操作</a>'
    const actions=manage?'<a href="#jobs" class="secondary">求人一覧</a>'+linkOps+'<a href="#jobNew" class="primary">求人新規</a>':client?'<a class="secondary" href="#client">支店・工場情報</a>'+linkOps+linkAgency+button('new','新規求人を作成','','primary','plus'):linkClient+'<a href="#work" class="primary">案件・派遣管理</a>'
    const descriptions={jobHistory:'発行・修正・警報・掲載休止・削除・派遣元からの回答を新しい順に表示します。'}
    root.innerHTML=heading(jobPages[page]||(client?'派遣先の求人管理':'派遣元の受信箱'),descriptions[page]||(client?'派遣会社を選んで求人を発行し、回答を確認して発注します。':'派遣先から届いた求人ごとに、対応の可否と担当者を回答します。'),actions)+
      `<section class="card sv-box sv-scope">${row(`<div class="w-actions">${I('building-2',20)}<strong>${label}</strong>${pick(w.organizations,w.org,label)}${client?button('addClient','企業を追加','','textBtn','plus'):''}</div>`,button('reload','更新','','secondary'))}
      ${notice('本人限定の試作です。発行中の求人は自分の求人一覧と発行先の受信箱に表示されます。実際の企業には送信されません。')}</section>
      ${alertBox}<section class="card sv-box"><div class="sv-tools"><div class="sv-tabs"></div>
      <label class="sv-search">${I('search',17)}<input type="search" aria-label="求人を検索" placeholder="求人名・勤務地・企業名" value="${e(search)}"></label></div>
      <div id="vz-response"></div><div id="sv-list" aria-live="polite"></div></section>`
    root.querySelector('[data-org]').onchange=ev=>update(null,'',ev.target.value)
    root.querySelector('input[type=search]').oninput=ev=>{search=ev.target.value;list()}
    list()
  }
  function list(){
    if(ops)return operationList()
    const statuses=client?['すべて','発行中','下書き','停止中','発注済み','削除済み']:['すべて','未回答','回答済み','停止中','受注','募集終了','取り下げ']
    const pool=w.items.filter(p=>norm([p.id,p.terms?.title,p.terms?.city,p.terms?.site,p.client,...(p.targets||[]).map(a=>a.name)].join(' ')).includes(norm(search)))
    if(page==='jobHistory'){
      const entries=pool.flatMap(p=>p.history.map(x=>({...x,p}))).sort((a,b)=>b.at.localeCompare(a.at))
      const events=['すべて','発行・修正','警報','停止・再開','削除・復元']
      const pattern=[/.*/,/発行|修正/,/警報/,/停止|再開|発行中/,/削除|復元/]
      const byEvent=i=>entries.filter(x=>pattern[i].test(x.action))
      const index=Math.max(0,events.indexOf(filter))
      root.querySelector('.sv-tabs').innerHTML=events.map((s,i)=>`<button data-sv="filter" data-id="${s}" aria-pressed="${index===i}">${s}<span>${byEvent(i).length}</span></button>`).join('')
      root.querySelector('#sv-list').innerHTML=byEvent(index).map(x=>`<div class="pub-event"><time>${e(x.at)}</time><div><b>${e(x.action)}</b>　${e(x.title||x.p.terms.title)}
        <small>求人ID　${e(x.p.id)}${x.version?'　·　第'+x.version+'版':''}</small>${x.note?muted(x.note):''}</div><div class="w-actions">${act(x.p,'details','求人詳細')}${act(x.p,'operate','求人操作')}</div></div>`).join('')||'<div class="sv-empty">該当する履歴はありません。</div>'
      return
    }
    const group=s=>pool.filter(p=>s==='すべて'?p.status!=='削除済み':s==='未回答'||s==='回答済み'?p.status==='発行中'&&!!p.reply===(s==='回答済み'):p.status===s)
    root.querySelector('.sv-tabs').innerHTML=statuses.map(s=>`<button data-sv="filter" data-id="${s}" aria-pressed="${filter===s}">${s}<span>${group(s).length}</span></button>`).join('')
    const matches=group(filter)
    const box=root.querySelector('#vz-response')
    const redraw=()=>{box.innerHTML=responseChart(matches,client,box.querySelector('select')?.value)}
    if(!jobPages[page]){redraw();box.onchange=redraw}
    root.querySelector('#sv-list').innerHTML=matches.map(card).join('')||`<div class="sv-empty">${I('briefcase-business',30)}<strong>該当する求人はありません</strong>${client&&!search&&filter==='すべて'?button('new','新規求人を作成','','primary','plus'):''}</div>`
  }
  const act=(p,k,t,c='secondary',icon='',a='')=>button(k,t,p.id,c,icon,a)
  function actions(p,includeDetail=true){
    if(ops)return operationButtons(p,w.today,act,includeDetail)
    if(p.status==='取り下げ'||page==='jobHistory')return ''
    if(p.status==='削除済み')return (includeDetail?act(p,'details','詳細'):'')+act(p,'restore','下書きに復元')
    let s=includeDetail?act(p,'details',client?'詳細・発行先':'詳細'):''
    if(p.jobId)return s+act(p,'work','案件を開く','primary')
    if(!client)return s+(p.status==='発行中'?(!p.read?act(p,'readJob','確認済みにする'):'')+act(p,'replyJob',p.reply?'回答を変更':'回答する','primary'):'')
    const draft=p.status==='下書き',live=p.status==='発行中'
    return s+act(p,'edit',draft?'編集・発行':'修正',draft?'primary':'secondary')+(draft?'':act(p,live?'pause':'resume',live?'停止':'再開'))+act(p,'remove','削除','textBtn sv-danger')
  }
  function card(p){
    const t=p.terms
    const when=p.version?'第'+p.version+'版　':''
    const stats=client?(p.awarded?'発注先　'+p.awarded:p.targets.length+'社'+(p.status==='下書き'?'を選択中':p.status==='削除済み'?'':'に発行　確認済み '+p.targets.filter(x=>x.read).length+'社　回答 '+p.targets.filter(x=>x.reply).length+'社'+(p.status==='発行中'&&p.targets.some(a=>a.paused)?'　個別停止 '+p.targets.filter(x=>x.paused).length+'社':''))):p.client
    return `<article class="sv-item">${signal(activeAlert(p,w.today))}${row(`<div class="w-actions">${badge(p.status)}${p.demo?'<small>サンプル</small>':''}${!client&&t?(p.reply?badge(p.reply.result):p.status==='発行中'?badge(p.read?'確認済み':'未確認'):''):''}
      <h3>${e(t?.title||'派遣先が求人を取り下げました')}</h3>${!client?'<small>'+e(p.client)+'</small>':''}</div>`,`<small>${when}更新　${e(p.updated)}</small>`)}
      ${t?`<div class="sv-line">${[t.city||'勤務地未定',t.site,t.count?t.count+'人':'人数未定',t.shift,(t.start||'未定')+' 〜 '+(t.end||'未定')].filter(Boolean).map(v=>`<span>${e(v)}</span>`).join('')}</div>`:''}
      ${row(`<strong class="sv-stat">${e(stats)}</strong>`,actions(p))}</article>`
  }

  const targetChoice=(name,on)=>`<label><input name="targets" type="checkbox" value="${e(name)}" ${on?'checked':''}>${e(name)}</label>`
  function reviewMarkup(d,targets,id){
    const {issues,duplicates}=reviewPost(d,targets,w.items,id,w.today)
    return `<div class="cp-review"><div class="w-row"><strong>求人票チェック</strong><span>確認点 ${issues.length}件　重複候補 ${duplicates.length}件</span></div>
      ${duplicates.map(x=>`<div class="sv-post"><b>重複候補 ・ ${e(x.status)}　${e(x.title)}</b><p>${e(x.site)}　${e(x.from)} 〜 ${e(x.to)}　共通の発行先 ${x.shared}社</p></div>`).join('')}
      ${issues.map(([title,body])=>`<p><strong>${e(title)}</strong>　${e(body)}</p>`).join('')}
      <small>入力内容と、自社の発行済み求人の勤務地・期間・求人名を端末内で照合します。重複候補は自動で削除・統合しません。</small></div>`
  }
  function editor(p,locationId=''){
    const t=p?.terms||{start:day(w.today,14),end:day(w.today,104),count:1}
    const sent=p&&p.status!=='下書き'
    const input=(k,type='text',limit=150,hint='')=>field(k,detailFields[k],t[k],type,false,limit,hint)
    const section=(n,title)=>`<h2 class="sv-section"><span>${n}</span>${title}</h2>`
    const creating=page==='jobNew'
    const previous=p?.alert?.until>=w.today?p.alert:null
    const editorHost=ops?root.querySelector('#op-edit'):root
    if(ops){
      editId=p.id
      root.querySelector('#op-board').hidden=true
      editorHost.hidden=false
    }
    editorHost.innerHTML=(ops?`<div class="card sv-box op-edit-title">${row('<div class="w-actions">'+badge(operationStatus(p,w.today))+'<strong>'+e(w.org)+'</strong></div>',button('back','検索結果に戻る'))}
      <h2>${sent?'求人内容を修正':'下書きを編集'}</h2><small>求人ID　${e(p.id)}${p.version?'　·　第'+p.version+'版':''}</small></div>`:
      heading(creating?jobPages.jobNew:!p?'新規求人を作成':sent?'発行済み求人を修正':'下書きを編集','派遣先企業　'+w.org,button('back',creating?'求人管理に戻る':'一覧に戻る')))+
      (creating?`<section class="card sv-box"><div class="w-actions"><strong>派遣先企業</strong>${pick(w.organizations,w.org,'派遣先企業')}${button('addClient','企業を追加','','textBtn','plus')}</div></section>`:'')+
      `<form id="sv-editor">
      <section class="card sv-box"><div class="w-row">${section(1,'募集内容')}<button type="button" class="secondary" id="sv-review">${I('list-checks',17)}求人票チェック</button></div>
      <div class="w-grid">${field('title','求人名',t.title,'text',true,120,'例　工場ネットワークの運用補助',true)}
      <label class="w-field w-full"><span>登録済みの支店・工場</span><select name="locationId"><option value="">拠点を選択せず手入力</option></select></label>
      <div class="loc-preview w-full"></div>
      ${field('city','勤務地（都道府県・市区町村）',t.city,'text',true,120,'例　愛知県豊田市')}${input('site','text',150,'例　元町工場')}
      ${field('task','仕事内容',t.task,'area',true,600,'担当する作業や使用するツールを記入してください。',true)}
      ${field('count','募集人数（人）',t.count,'number',true,1000)}${input('shift','text',150,'例　日勤 9時〜18時、交替なし')}
      ${field('start','勤務開始日',t.start,'date',true)}${field('end','勤務終了日',t.end,'date',true)}
      ${input('skills','text',150,'例　Linux、Excel')}${input('certs','text',4096,'例　CCNA、普通自動車免許')}
      </div>
      <label class="w-field w-full"><span>派遣先の教育・研修制度</span><select name="educationMode">
        ${t.programs?.length?'<option value="keep">前回添付した内容を維持</option>':''}
        ${w.programs?.length?`<option value="latest" ${!p?'selected':''}>現在の企業共通制度を添付（${w.programs.length}件）</option>`:''}
        <option value="none" ${p&&!t.programs?.length?'selected':''}>添付しない</option></select></label>
      <div class="ed-preview"></div>
      <p>添付した内容は発行先の派遣会社に表示されます。制度の登録・編集は「派遣先担当者」の「支店・工場情報」から行えます。</p>
      <details><summary>追加の勤務条件・未経験枠・担当者</summary><div class="w-grid">
      ${input('dept')}${input('contact')}${input('remote')}${input('ot','number',999)}${input('years','number',100)}${input('beginners','number',1000)}
      ${input('nice','text',4096)}${input('training')}${input('transit')}${input('support','area',600)}</div></details></section>
      <section class="card sv-box">${section(2,'発行先の派遣会社')}
        <label class="hot-check"><input type="checkbox" id="issue-hot" ${previous?'checked':''}>${I('triangle-alert',18)}超特大炎上警報を付ける</label>
        <fieldset id="issue-options">${hotFields(w.today,t.count,t.end,previous)}</fieldset>
        <p>通常発行は1社以上を選択してください。警報を付けると全社が発行先に加わります。下書き保存時には警報は発令されません。</p>
        <div class="sv-targets">${w.agencies.map(name=>targetChoice(name,p?.targets.some(a=>a.name===name))).join('')}</div>
        <div class="w-actions sv-add"><input id="sv-add" maxlength="100" aria-label="追加する派遣会社名" placeholder="一覧にない派遣会社名">${button('append','発行先に追加','','secondary','plus')}</div>
        ${notice(sent?'修正すると全社の確認と回答がリセットされ、外した宛先には取り下げと表示されます。停止中の募集は自動で再開されません。':'下書きは求人名だけで保存できます。発行後は選択した派遣会社の試作用受信箱に届きます。')}
        ${alertBox}
        <div class="sv-bar">${button('back','キャンセル','','textBtn')}${sent?'':'<button type="submit" class="secondary" formnovalidate value="draft">下書き保存</button>'}${submit(sent?'修正内容を確認':'発行内容を確認')}</div>
      </section></form>`
    const form=root.querySelector('#sv-editor')
    if(creating)root.querySelector('[data-org]').onchange=ev=>update(null,'',ev.target.value)
    const hot=form.querySelector('#issue-hot'),opts=form.querySelector('#issue-options')
    setupFields(opts)
    hot.onchange=()=>{
      opts.hidden=opts.disabled=!hot.checked
      if(hot.checked&&!previous){
        opts.querySelector('[data-hot=dispatch]').value=form.elements.count.value||1
        const end=form.elements.end.value
        if(end&&end<opts.querySelector('[data-hot=until]').value)opts.querySelector('[data-hot=until]').value=end
      }
      for(const cb of form.querySelectorAll('[name=targets]')){
        if(hot.checked){cb.dataset.before=cb.checked;cb.checked=true}
        else if(cb.dataset.before)cb.checked=cb.dataset.before==='true'
        cb.disabled=hot.checked
      }
    }
    hot.onchange()
    linkLocation(form,locationId,t)
    const attachment=()=>{
      const mode=form.elements.educationMode.value
      return mode==='none'?{}:mode==='keep'?{programs:t.programs,programSample:t.programSample}:{programs:w.programs,programSample:w.programSample}
    }
    const showCourses=()=>{
      const copy=attachment()
      form.querySelector('.ed-preview').innerHTML=courseList(copy.programs,{sample:copy.programSample,label:'添付する研修'})
    }
    form.elements.educationMode.onchange=showCourses
    showCourses()
    form.querySelector('#sv-review').onclick=()=>{
      const fd=new FormData(form)
      const job=Object.fromEntries(fd)
      job.location=job.locationId==='keep'?t.location:local(job.locationId)
      pop('発行前の確認',reviewMarkup(job,fd.getAll('targets'),p?.id)+'<div class="sv-bar">'+button('close','編集に戻る','','primary')+'</div>',null,true)
    }
    form.querySelector('#sv-add').onkeydown=ev=>{if(!ev.isComposing&&ev.key==='Enter'){ev.preventDefault();append()}}
    form.addEventListener('invalid',ev=>{const parent=ev.target.closest('details');if(parent)parent.open=true},true)
    form.onsubmit=ev=>{
      ev.preventDefault()
      const fd=new FormData(form),targets=fd.getAll('targets'),asDraft=ev.submitter?.value==='draft'
      if(hot.checked)targets.splice(0,targets.length,...[...form.querySelectorAll('[name=targets]')].map(el=>el.value))
      if(!String(fd.get('title')).trim())return form.elements.title.reportValidity()&&failure('求人名を入力してください。')
      if(form.querySelector('#sv-add').value.trim())return failure('入力した派遣会社を「発行先に追加」するか、入力欄を空にしてください。')
      if(!targets.length&&!asDraft)return failure('発行先の派遣会社を選んでください。')
      fd.delete('targets')
      const terms=Object.fromEntries(fd)
      for(const x of form.querySelectorAll('[type=number][name]'))terms[x.name]=x.value===''?'':Number(x.value)
      const selected=terms.locationId
      delete terms.locationId
      if(selected)terms.location=selected==='keep'?t.location:local(selected)
      const educationMode=terms.educationMode
      delete terms.educationMode
      const change={terms,targets,locationId:selected,educationMode},id=p?.id||''
      if(hot.checked&&!asDraft){
        change.alert=readAlert(opts)
        if(!change.alert.reason)return failure('募集理由を入力してください。')
        if(change.alert.dispatch.count+change.alert.free.count!==terms.count)return failure('派遣とフリーランスの合計を募集人数に合わせてください。')
        if(change.alert.until>terms.end)return failure('警報期限を勤務終了日までにしてください。')
      }
      if(asDraft)return save('saveDraft',id,change,'下書きに保存しました。')
      if(terms.end<terms.start||terms.end<w.today)return failure('終了日は開始日以降かつ本日以降にしてください。')
      if(terms.beginners>terms.count)return failure('未経験枠は募集人数以内にしてください。')
      const removed=sent?p.targets.filter(a=>!targets.includes(a.name)).map(a=>a.name):[]
      pop(sent?'修正内容の確認':'発行内容の確認',`<h3>${e(w.org)} から ${targets.length}社へ</h3>
        <div class="sv-pre">${targets.map(e).join('、')}</div>
        ${removed.length?'<p class="sv-danger">取り下げ　'+removed.map(e).join('、')+'</p>':''}
        ${previous&&!change.alert?notice('修正と同時に警報を解除します。'):signal(change.alert)}${summary({...terms,...attachment()})}
        ${reviewMarkup(terms,targets,id)}
        ${notice(sent?'確認と回答はリセットされます。停止中の募集は停止を維持します。':'試作用の受信箱に求人を発行します。実際の企業には送信されません。')}
        <div class="sv-bar">${cancel}${submit(sent?(ops?'更新を確定':'修正を確定'):'求人を発行')}</div>`,()=>save(sent?'edit':'issue',id,change,sent?'求人を修正しました。':'求人を発行しました。'),true)
    }
    if(ops)editorHost.scrollIntoView({block:'start'})
    else window.scrollTo(0,0)
  }
  function append(){
    const input=root.querySelector('#sv-add'),name=input.value.trim()
    if(!name)return failure('派遣会社名を入力してください。')
    const found=[...root.querySelectorAll('[name=targets]')].find(x=>norm(x.value)===norm(name))
    if(found)found.checked=true
    else root.querySelector('.sv-targets').insertAdjacentHTML('beforeend',targetChoice(name,true))
    input.value=''
    root.querySelector('#sv-editor [data-alert]').hidden=true
  }

  const reply=r=>r?`<div class="sv-post">${badge(r.result)}　${e(r.owner)}　<small>${e(r.at)}</small><div class="sv-pre">${e(r.note)}</div></div>`:''
  function destination(p,a){
    const live=p.status==='発行中'
    const state=p.awarded?p.awarded===a.name?'受注':'募集終了':p.status==='削除済み'||p.status==='下書き'?'未配信':a.paused||p.status==='停止中'?'停止中':a.read?'確認済み':'未確認'
    return `<div class="sv-dest">${row(`<strong>${e(a.name)}</strong>　${badge(state)}`,live?
      act(p,a.paused?'resumeOne':'pauseOne',a.paused?'この会社だけ再開':'この会社だけ停止','secondary','',a.name)+
      (!a.paused&&a.reply?.result==='対応可'?act(p,'award','この会社に発注','primary','',a.name):''):'')}
      ${reply(a.reply)}</div>`
  }
  function details(p){
    const list=client?`<h3 class="sv-sub">発行先と回答　${p.targets.length}社</h3>
      ${p.targets.map(a=>destination(p,a)).join('')}
      ${p.awarded?muted('発注は確定済みです。以降の管理は「案件を開く」から行います。'):''}
      <details><summary>変更履歴（${p.history.length}）</summary>
      ${p.history.map(x=>`<div class="sv-log"><small>${e(x.at)}</small><b>${e(x.action)}</b><span>${e(x.note)}</span></div>`).join('')}</details>`:reply(p.reply)
    pop(client?'求人詳細・発行先':'受信した求人',`${badge(p.status)}　${e(p.client)}${signal(activeAlert(p,w.today))}${summary(p.terms)}${p.terms.location?button('jobTravel','この拠点の通勤試算',p.id):''}${list}
      <div class="sv-bar">${button('close','閉じる')}${actions(p,false)}</div>`,null,true)
  }
  function confirmChange(p,k,a){
    const allPaused=p.targets?.every(x=>x.paused)
    const prompts={
      remove:['求人を削除','削除済みに移し、発行済みなら募集を取り下げます。復元後は下書きになり、再発行が必要です。'],
      restore:['下書きに復元','回答はリセットされ、発行先を選び直して再発行できます。'],
      pause:[ops?'一時停止する':'求人を停止','すべての派遣会社からの新規回答と、発注の受付を停止します。'],
      resume:[ops?'再掲載する':'求人を再開',allPaused?'個別停止もすべて解除し、全社で募集を再開します。':'募集を再開します。個別に停止している会社は停止を維持します。'],
      pauseOne:['この会社だけ停止','選択した派遣会社からの回答を停止します。全社が停止すると求人全体も停止中になります。'],
      resumeOne:['この会社だけ再開','選択した派遣会社からの回答を再開します。'],
      award:['発注を確定','募集人数'+p.terms.count+'人分をこの1社に発注し、他社への募集を終了します。案件・派遣管理に受注を登録します。確定後はこの求人を修正・削除できません。']
    }
    const [label,desc]=prompts[k]
    pop(label,`<h3>${e(p.terms.title)}</h3>${ops?'<p class="op-id">'+e(w.org)+'　求人ID　'+e(p.id)+'</p>':''}${a?'<strong>'+e(a)+'</strong>':''}${muted(desc)}
      ${['pause','remove','resume'].includes(k)?field('reason','理由（社内の変更履歴用）','','area',false,300):''}
      <div class="sv-bar">${cancel}<button type="submit" class="primary ${k==='remove'?'sv-red':''}">${label}</button></div>`,d=>save(k,p.id,{...d,agency:a},label.replace(/する$/,'')+'しました。'))
  }
  function handle(ev){
    const b=ev.target.closest('[data-sv]')
    if(!b||busy||!active())return
    const {sv:k,id,company:a}=b.dataset,p=find(id)
    switch(k){
      case 'editPrograms':{
        pop('教育・研修制度の編集','<strong>'+e(w.org)+'</strong>'+editCourses(w.programs)+'<div class="sv-bar">'+cancel+submit('研修を保存')+'</div>',
          ()=>save('savePrograms','',{programs:collectCourses(form)},'派遣先の研修を保存しました。'),true)
        const form=dialog.querySelector('.sv form')
        bindCourses(form)
        return
      }
      case 'newLocation':return locationForm()
      case 'editLocation':return locationForm(local(id))
      case 'makeJob':nextLocation=id;location.hash='publish';return
      case 'jobTravel':return commute(modal,p.terms.location)
      case 'travel':return commute(modal,local(id))
      case 'archiveLocation':return pop('拠点の利用を停止',muted(local(id).name+' を新規求人の候補から外します。発行済みの求人はそのまま残ります。')+'<div class="sv-bar">'+cancel+submit('利用を停止する')+'</div>',()=>save(k,id,{},'利用を停止しました。「利用停止中も表示」から再開できます。'))
      case 'restoreLocation':return save(k,id,{},'利用を再開しました。')
      case 'reload':return update()
      case 'close':return dialog.close()
      case 'ticket':return ticket(p)
      case 'resetOps':
        search='';filter='一覧';order=operationSorts[0]
        renderOperations()
        return root.querySelector('[type=search]').focus()
      case 'operate':
        boardFocus.client=w.org
        boardFocus.operation=id
        location.hash='jobOps'
        return
      case 'filter':
        filter=id;list()
        if(ops)root.querySelector('.sv-tabs [aria-pressed=true]')?.focus({preventScroll:true})
        return
      case 'back':return pop('編集を終了','保存していない内容は失われます。<div class="sv-bar">'+cancel+button('discard','保存せず戻る','','secondary')+'</div>')
      case 'discard':
        dialog.close()
        if(ops){opFocus=editId;return renderOperations()}
        if(page==='jobNew'){location.hash='publish';return}
        renderBoard()
        return window.scrollTo(0,0)
      case 'append':return append()
      case 'new':case 'edit':dialog.close();return editor(p)
      case 'details':return details(p)
      case 'work':dialog.close();return openWork(client?'client':'sales','detail',p.jobId,'','',client?w.org:'')
      case 'readJob':return save(k,id,{},'確認済みにしました。')
      case 'addClient':return pop('派遣先企業を追加',field('name','派遣先企業名','','text',true,80,'例　豊田情報工業（架空）')+'<p>この試作内で切り替えられる派遣先を追加します。</p><div class="sv-bar">'+cancel+submit('追加する')+'</div>',d=>save(k,'',d,'派遣先企業を追加しました。'))
      case 'replyJob':return pop('派遣先への回答',`<h3>${e(p.client)}　${e(p.terms.title)}</h3>${summary(p.terms)}
        <div class="w-grid">${field('result','回答',p.reply?.result,['対応可','辞退'],true)}
        ${field('owner','営業担当者',p.reply?.owner||account.member.displayName,'text',true,60)}
        ${field('note','連絡事項・受入計画',p.reply?.note,'area',false,400,'個人情報は含めず、教育計画や確認事項を記入してください。',true)}</div>
        <p>対応可は募集人数全員分の回答です。このサイト内の派遣先に共有します。</p>
        <div class="sv-bar">${cancel}${submit('回答を送信')}</div>`,d=>save(k,id,d,'回答を記録しました。'),true)
      default:if(p)confirmChange(p,k,a)
    }
  }
  root.onclick=handle
  update()
}
