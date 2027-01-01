import {accountMenu,accessPages,adminPages,accessView,bindAccess,completedView} from './access-pages.js'
import {calendarPages} from './calendar-model.js'
import {bindDisclosure,marketMenu} from './market.js'
import {pickerLink} from './language-ui.js'
import {boardPages,jobPages} from './publication.js'
import {catalog} from './viz-core.js'
import {demoChart} from './sample-viz.js'
import {completion} from './operations-viz.js'
import {memberGroups,typesFor,profileDesk,typeForDesk,typeName,providerRoles,departmentName} from './member-types.js'
import {bell,preference,remember,routeNames,homeFor} from './portal-model.js'
import {icon as I} from './icons.js'
import {roles,contracts,skills} from './model.js'

const $=sel=>document.querySelector(sel)
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const act=(key,text,cls='',value='',attr='')=>`<button type="button" data-member="${key}" data-value="${esc(value)}" class="${cls}" ${attr}>${text}</button>`
const providerDepartments=providerRoles.map(r=>({id:r.department,name:r.name}))
const detail={
  company:{title:'企業',icon:'building-2',audience:'派遣元・派遣先',features:['地域別の人材需要を分析','同じ条件で企業を比較'],area:'採用エリア',role:'募集職種',skill:'求めるスキル',contract:'募集する雇用形態'},
  engineer:{title:'エンジニア',icon:'code-xml',audience:'フリーランス・派遣元所属社員',features:['希望条件に合う求人を検索','未経験可の仕事や研修を比較'],area:'希望勤務地',role:'希望職種',skill:'活かしたいスキル',contract:'希望する雇用形態'}
}
const keys=memberGroups.map(g=>g.id)
const label=(k)=>detail[k].title+'プロフィール'
const tag=k=>`<span class="mb-tag ${k}">${I(detail[k].icon,17)}${label(k)}</span>`
const blank=()=>({displayName:'',pref:'',city:'',role:'',skill:'',contract:''})

// Two small illustrations share the product's line and bar motifs.
function art(k){
  const company=k==='company'
  const shape=company?`<path fill="#fff" d="M76 103V40h39v63m0 0V19h48v84m0 0V53h35v50"/>
    <path d="M85 51h5m9 0h5M85 64h5m9 0h5M85 77h5m9 0h5M125 33h8m9 0h9m-26 13h8m9 0h9m-26 13h8m9 0h9m-26 13h8m9 0h9m22-6h5m8 0h3m-16 13h5m8 0h3M133 103V87h12v16"/>
    <rect fill="white" x="46" y="21" width="52" height="35" rx="6"/>
    <path d="m56 45 10-9 7 4 13-11M174 21c0 7 10 18 10 18s10-11 10-18a10 10 0 0 0-20 0z"/><circle cx="184" cy="21" r="3"/>`:
    `<rect x="69" y="27" width="120" height="69" rx="6" fill="#fff"/>
    <path d="M69 41h120M78 34h2m6 0h2m6 0h2m-44 62h153l-6 7H59z" fill="#fff"/>
    <path d="m112 56-13 11 13 10m30-21 13 11-13 10m-20 4 10-29" stroke-width="3.5"/>
    <rect x="166" y="13" width="43" height="39" rx="8" fill="#fff"/><path d="m177 33 7 7 14-16"/>
    <path d="M62 81Q41 81 42 63q20 0 20 18m0 0V56" />`
  return `<svg class="mb-art" viewBox="0 0 256 120" aria-hidden="true">
    <ellipse cx="129" cy="64" rx="102" ry="51" fill="currentColor" opacity=".08"/>
    <g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <g opacity=".38"><path d="M24 102h11m181 0h14M33 40h10m-5-5v10m172 19h12m-6-6v12"/><circle cx="54" cy="19" r="3"/><circle cx="225" cy="48" r="2"/></g>
    <path d="M45 103h164"/>${shape}</g></svg>`
}
export function createMembership(data,{apply,modal,toast,careerPage}){
  let account=null,phase='loading',kind='',draft={},error='',busy=false,conflict=false,serial=0
  let showCalendar=null
  let page='',justRegistered=false,afterSignup=''
  const activePage=()=>!!$('#mb-root')
  let unread=0,noticeSerial=0
  function refreshBell(n){
    ++noticeSerial
    unread=n
    header()
  }
  async function notices(){
    if(!account?.member)return
    const token=++noticeSerial
    const {desk,actor}=preference(account)
    try{
      const r=await fetch('/api/work?'+new URLSearchParams({desk,actor,summary:'1'}),{cache:'no-store'})
      if(r.ok){
        const v=await r.json()
        if(token===noticeSerial)refreshBell(v.unread)
      }
    }catch{}
  }
  bindDisclosure($('#help'),'account','#mb-link')
  function header(){
    const nav=$('#nav')
    const signedIn=!!account?.member&&!account.locked
    if(nav&&signedIn&&!nav.querySelector('#calendar-toggle'))nav.insertAdjacentHTML('beforeend',marketMenu(location.hash==='#calendarNew'?'calendar':location.hash.slice(1),'calendar'))
    if(nav&&!signedIn)nav.querySelectorAll('#calendar-toggle,#calendar-links').forEach(el=>el.remove())
    const node=$('#mb-nav')
    if(!node)return
    const button=node.querySelector('#mb-link')
    if(button?.getAttribute('aria-expanded')==='true'&&node.dataset.state===String(account?.member?.version))return
    node.dataset.state=String(account?.member?.version)
    node.innerHTML=(account?.member?
      `<a href="#inbox" class="pt-bell" title="お知らせ" aria-label="お知らせ 未読${unread}件">${bell(20)}${unread?`<b>${unread>99?'99+':unread}</b>`:''}</a>`:'')+
      accountMenu(account,location.hash.slice(1))
  }
  async function request(change,admin=false){
    const response=await fetch(admin?'/api/admin':'/api/member',change?{method:'POST',headers:{'content-type':'application/json','x-itja-request':admin?'admin':'membership'},body:JSON.stringify(change),cache:'no-store'}:{cache:'no-store'})
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('ログイン状態を確認するため、ページを再読み込みしてください。')
    const result=await response.json()
    if(!response.ok){
      const issue=new Error(result.message||'登録情報を確認できませんでした。')
      issue.code=response.status
      throw issue
    }
    const p=result.profiles?.company
    if(p){
      if(['派遣元・派遣営業','派遣営業','派遣元・営業管理'].includes(p.department))p.department='派遣元営業'
      if(['派遣先・人事','派遣先・現場責任者'].includes(p.department))p.department='派遣先担当者'
    }
    return result
  }
  async function load(){
    if(busy)return
    const current=++serial
    phase='loading';error='';conflict=false;draft={}
    if(activePage())render()
    try{
      let saved
      if(adminPages.includes(page)){
        // Only the header uses the My Page status. An absent/locked member
        // cannot suppress administrator setup or grant administrator access.
        const [member,admin]=await Promise.all([
          request().catch(()=>({member:null,profiles:{}})),
          request(null,true).then(status=>({...status,adminAllowed:true}),err=>{
            if(err.code===403)return {siteAdmin:false,adminAllowed:false}
            throw err
          })
        ])
        saved={...member,...admin}
      }else saved=await request()
      if(current!==serial)return
      account=saved
      if(!account.member){unread=0;++noticeSerial}
      phase=initialPhase()
    }catch(e){
      if(current!==serial)return
      account=null;phase=e.code===401?'expired':'error';error=phase==='expired'?'':e.message
    }
    header()
    if(!activePage()||!['portal','work'].includes(phase))notices()
    if(activePage()){
      render()
      if(phase==='choose'||phase==='portal')justRegistered=false
    }
  }
  function initialPhase(){
    if(adminPages.includes(page)){
      if(!account.siteAdmin)return 'access'
      return page==='admin'?'admin':page==='adminSupport'?'service':'access'
    }
    if(account.locked||accessPages.includes(page))return 'access'
    if(page==='contact'||(account.member&&boardPages.includes(page)))return 'service'
    if(['work','training','standby'].includes(page)&&account.member)return 'work'
    if(account.member&&['member','licenses','inbox','promo','voice',...Object.keys(calendarPages),'offers','review','briefing',...routeNames].includes(page))return 'portal'
    if(!account.member)return 'unregistered'
    return account.active?'home':'choose'
  }
  function mount(view){
    showCalendar=null
    afterSignup=view==='register'&&['training','standby','work','promo','voice',...routeNames,...boardPages].includes(page)?page:''
    page=view
    if(page!=='member')justRegistered=false
    $('#content').innerHTML='<div id="mb-root"></div>'
    if(busy){phase='loading';render()}
    else load()
  }
  const editing=()=>!!account?.profiles[kind]
  function step(n){
    const steps=[editing()?'プロフィールの編集':'プロフィールの入力','入力内容の確認']
    n--
    return `<ol class="mb-steps">${steps.map((v,i)=>`<li class="${i+1<=n?'on':''}" ${i+1===n?'aria-current="step"':''}><span>${i+1<n?I('check',15):i+1}</span>${v}</li>`).join('')}</ol>`
  }
  function identityArt(login){
    return `<svg class="mb-identity-art" viewBox="0 0 256 110" aria-hidden="true">
      <ellipse cx="128" cy="56" rx="106" ry="46" fill="#dfebff"/>
      <g fill="none" stroke="#8caef2" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
        <path d="M16 91h224M31 91V68h24v23m0 0V39h26v52m98 0V47h24v44m0-28h22v28M63 50h10m-10 9h10m-10 9h10m-10 9h10M187 57h8m-8 9h8m-8 9h8"/>
        <path d="M30 36h10m-5-5v10m171-12h9m-4-5v10"/>
        <g stroke="#205bd3" stroke-width="2.7" fill="white">
          <rect x="81" y="19" width="94" height="72" rx="9"/>
          <path d="M81 35h94m-84-8h2m6 0h2m6 0h2"/>
          <circle cx="128" cy="55" r="10" fill="#e9f1ff"/>
          <path d="M109 82c0-19 38-19 38 0" fill="#e9f1ff"/>
        </g>
        <circle cx="171" cy="77" r="18" fill="#1761e8" stroke="#fff" stroke-width="3"/>
        <path d="${login?'m163 77 5 5 10-11':'M164 77h14m-7-7v14'}" stroke="#fff" stroke-width="3"/>
      </g></svg>`
  }
  function authCard(title,copy,body,foot,login=false){
    return `<section class="card mb-auth">
      <div class="mb-auth-banner">${identityArt(login)}</div>
      <div class="mb-auth-body"><h1>${title}</h1><p class="mb-intro">${copy}</p>${body}</div>
      ${foot?`<div class="mb-foot">${foot}</div>`:''}
    </section>`
  }
  const loginLink='<a href="#login">ログイン</a>'
  const dashboardLink='<a href="#dashboard">特定エリアステータスへ戻る</a>'
  function identityPage(){
    if(phase==='expired'){
      return authCard('ログイン','もう一度ログインしてください。',
        `<a class="primary" target="_top" href="${esc(document.body.dataset.signin)}">ChatGPTでログイン</a>`,'',true)
    }
    const member=account.member
    if(phase==='rename'){
      return authCard('表示名の変更','マイページに表示する名前を変更します。',
        `<form id="mb-identity">
          <label for="mb-nickname">表示名<span class="mb-req">必須</span></label>
          <input type="text" id="mb-nickname" name="displayName" autocomplete="nickname" maxlength="40" required
            value="${esc(draft.displayName??member?.displayName??'')}" placeholder="ニックネームも使えます" aria-describedby="mb-hint">
          <p id="mb-hint">各プロフィールの表示名は変更されません。</p>
          <button type="submit" class="primary">${busy?'保存しています…':'変更を保存'}</button>
        </form>`,act('back','キャンセル','textBtn'))
    }
    if(phase==='unregistered'&&boardPages.includes(page))return authCard(jobPages[page]||(page==='publish'?'派遣先の求人管理':'派遣元の受信箱'),'会員登録をすると、派遣先からの求人発行と派遣会社の回答を、このサイト内で試せます。','<a class="primary" href="#register">新規会員登録</a>',loginLink)
    if(phase==='unregistered'&&['work','training','standby'].includes(page))return authCard('案件・派遣管理','会員登録後、マイページから案件・派遣管理を開けます。','<a class="primary" href="#register">新規会員登録</a>',loginLink)
    if(phase==='unregistered')return authCard('会員登録が必要です','このChatGPTアカウントはまだ登録されていません。登録するとマイページを使えます。','<a class="primary" href="#register">新規会員登録</a>',dashboardLink)
  }
  const updates=typeof BroadcastChannel==='function'?new BroadcastChannel('itja-page-lock'):null
  if(updates)updates.onmessage=()=>location.reload()
  const adminUpdates=typeof BroadcastChannel==='function'?new BroadcastChannel('itja-admin-lock'):null
  if(adminUpdates)adminUpdates.onmessage=()=>{if(adminPages.includes(page)&&activePage())location.reload()}
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  async function submitAccess(root,values){
    const {action}=values
    if(adminPages.includes(page)){
      const result=await request(values,true)
      adminUpdates?.postMessage('changed')
      if(!root.isConnected)return
      if(result.recoveryCode){
        root.innerHTML=completedView(action,result.recoveryCode,'admin')
        bindAccess(root)
        $('#live').textContent=root.querySelector('h1').textContent
        window.scrollTo(0,0)
        return
      }
      if(action==='adminChange'){
        toast('管理者IDを変更しました。')
        location.hash='admin'
        return
      }
      if(action==='adminLogout')location.replace('/?page=adminLogout')
      else await load()
      return
    }
    const result=await request(values)
    if(action==='lock'||action==='recover')updates?.postMessage('changed')
    if(action==='lock'){
      ++noticeSerial;account=null;unread=0
      location.replace('/?page=logout')
      return
    }
    if(!root.isConnected){await load();return}
    if(action==='unlock'){
      if(page==='login'){location.hash='member';return}
      return load()
    }
    const {recoveryCode,...saved}=result
    if(action==='register'){account=saved;justRegistered=true}
    else if(action==='recover'){
      account={...account,locked:false,protected:true}
      // Do not replace the once-only recovery code if refreshing the profile fails.
      request().then(saved=>{if(root.isConnected){account=saved;header()}}).catch(()=>{})
    }else account={...account,protected:true}
    header()
    root.innerHTML=completedView(action,recoveryCode,action==='register'&&afterSignup||'member')
    bindAccess(root)
    $('#live').textContent=root.querySelector('h1').textContent
    window.scrollTo(0,0)
  }
  function desk(){
    return `<a class="wk-entry card" href="#work"><span>${I('briefcase-business',24)}</span><div><b>案件・派遣管理</b><small>案件の受付、スキル照合、面談、契約更新を管理</small></div><strong>開く</strong></a>`
  }
  function memberHeader(){
    return `<a class="w-back" href="#member">マイページに戻る</a><div class="mb-heading"><h1>プロフィール設定</h1></div>
      <div class="mb-account card"><div class="mb-account-name">${I('user-round',20)}<strong>${esc(account.member.displayName)}</strong></div>
      <div class="mb-account-tools">${act('rename','表示名を変更','textBtn')}
      <a href="#password">パスワード変更</a><a href="#logout">ログアウト</a></div></div>`
  }
  function choice(){
    return `${memberHeader()}
    ${justRegistered?`<div class="mb-saved" role="status">${I('circle-check',20)}会員登録が完了しました。</div>`:''}
    ${desk()}<div class="mb-heading mb-optional"><h2>プロフィールを設定する<span>任意</span></h2><p>エンジニアと企業の両方を登録できます。各プロフィールでマイページの種類を選べます。</p></div>
    <div class="mb-choices">${keys.map(k=>{
      const d=detail[k]
      return `<article class="card mb-choice ${k}"><div class="mb-illustration">${art(k)}</div>
        <div class="mb-choice-text"><h2>${d.title}</h2><p>${d.audience}</p>
        <ul>${d.features.map(t=>`<li>${I('circle-check',17)}${t}</li>`).join('')}</ul>
        ${act('choose',label(k)+'を登録','primary',k)}</div></article>`
    }).join('')}</div>
    <p class="mb-later"><a href="#dashboard">あとで設定する</a></p>`
  }
  const options=(list,value,empty)=>`<option value="">${empty}</option>`+list.map(a=>{
    const id=a.id||a
    return `<option value="${esc(id)}" ${id===value?'selected':''}>${esc(a.name||a)}</option>`
  }).join('')
  const nameField=(id,title,example,limit)=>`<label>${title}<span class="mb-req">必須</span>
    <input autocomplete="off" name="${id}" type="text" maxlength="${limit}" placeholder="${example}" value="${esc(draft[id])}" required></label>`
  const select=(id,title,list,empty,required=false,disabled=false)=>`<label>${title}${required?'<span class="mb-req">必須</span>':''}
    <span class="mb-select"><select name="${id}" ${required?'required':''} ${disabled?'disabled':''}>${options(list,draft[id],empty)}</select>${I('chevron-down',16)}</span>${id==='skill'?pickerLink('id'):''}</label>`
  const cities=pref=>data.cities.filter(c=>c.pref===pref)
  function form(){
    const d=detail[kind]
    const company=kind==='company'
    const departments=[...providerDepartments]
    if(company&&draft.department&&!draft.department.startsWith('派遣先')&&!departments.some(d=>d.id===draft.department)){
      departments.push({id:draft.department,name:draft.department+'（登録済み）'})
    }
    return `<div class="mb-heading"><h1>${label(kind)}の${editing()?'編集':'登録'}</h1></div>${step(2)}
      <form id="mb-form" class="card mb-panel ${kind}">
      <h2>${I(d.icon,21)}基本情報</h2>
      <div class="mb-form-grid">
      ${select('pageType','マイページの種類',typesFor(kind),'選択してください',true)}
      ${company?select('department','派遣元の担当',departments,'選択してください',true)+nameField('organization','会社名','例　サンプル技研株式会社',80):''}
      <div class="mb-full">${nameField('displayName',company?'担当者の表示名':'表示名','ニックネームも使えます',40)}</div>
      </div>
      <h2>${I('sliders-horizontal',20)}${company?'採用・営業で使う検索条件':'希望する仕事の条件'}<small>任意</small></h2>
      <p>後から変更できます。指定しない項目はすべての求人が対象です。</p>
      <div class="mb-form-grid">
      ${select('pref',d.area+'（都道府県）',data.prefs,'全国')}
      ${select('city','市区町村',cities(draft.pref),draft.pref?'すべての市区町村':'先に都道府県を選択',false,!draft.pref)}
      ${select('role',d.role,roles,'すべての職種')}
      ${select('skill',d.skill,skills,'すべてのスキル')}
      ${select('contract',d.contract,contracts,'すべての雇用形態')}
      </div>
      <p class="mb-explain">${I('info',16)}<span>登録情報はご本人だけが閲覧できます。${company?'会社名は管理用の表示です。企業の認証や求人の公開は行いません。':'企業への情報提供や応募は行いません。'}</span></p>
      <div class="mb-actions">${act('back','キャンセル','secondary')}
      <button type="submit" class="primary">入力内容を確認</button></div></form>`
  }
  function rows(k,p){
    const d=detail[k]
    const location=[p.pref?data.name('pref',p.pref):'全国',p.city&&data.name('city',p.city)].filter(Boolean).join('　')
    const list=[
      ['マイページの種類',detail[k].title+' ／ '+typeName(profileDesk(k,p))],
      ...(k==='company'?[['会社名',p.organization]]:[]),
      ...(k==='company'&&profileDesk(k,p)!=='client'?[['派遣元の担当',departmentName(p.department)]]:[]),
      ['表示名',p.displayName],[d.area,location],[d.role,p.role||'指定なし'],[d.skill,p.skill?data.name('skill',p.skill):'指定なし'],[d.contract,p.contract||'指定なし']
    ]
    return `<dl class="mb-data">${list.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`
  }
  function confirm(){
    return `<div class="mb-heading"><h1>入力内容の確認</h1></div>${step(3)}
      <section class="card mb-panel ${kind}">${tag(kind)}${rows(kind,draft)}
      <p>この内容をログイン中のアカウントに保存します。</p>
      <div class="mb-actions">${act('revise','入力に戻る','secondary')}${act('save',editing()?'変更を保存':'この内容で登録','primary')}</div></section>`
  }
  function home(){
    const k=account.active, p=account.profiles[k],company=k==='company',other=company?'engineer':'company'
    const exists=!!account.profiles[other]
    return `${memberHeader()}
      ${phase==='success'?`<div class="mb-saved" role="status">${I('circle-check',20)}${label(k)}の登録が完了しました。</div>`:''}
      ${desk()}<div class="mb-layout"><section class="card mb-panel ${k}">
        <div class="mb-between">${tag(k)}${act('choose','登録情報を編集','textBtn',k)}</div>
        <h2 class="mb-name">${esc(company?p.organization:p.displayName)}</h2>
        ${rows(k,p)}
        ${company?`<a class="secondary biz-settings" href="#${profileDesk(k,p)}">${I('building-2',16)}企業情報・ロゴを管理</a>`:''}
        ${company?`<a class="secondary" href="#${p.department?.startsWith('派遣先')?'client':'promo'}">${I('book-open',16)}教育・研修制度を管理</a>`:''}
        <div class="mb-between"><p>登録情報は本人だけに表示されます。</p>${act('deleteAsk','プロフィールを削除','mb-muted',k)}</div>
      </section>
      <div class="mb-stack">
      <section class="card mb-panel ${k}"><h2>${I('sliders-horizontal',20)}登録条件を使う</h2>
      <p>保存した条件をサンプル求人に適用します。</p>
      ${act('go',I(company?'layout-dashboard':'briefcase-business',17)+(company?'求人動向を分析':'希望条件で求人を探す'),'primary',company?'dashboard':'jobs')}
      ${act('go',I(company?'columns-3':'layers',17)+(company?'企業を比較':'未経験から探す'),'secondary',company?'compare':'jobs')}</section>
      <section class="card mb-panel ${other}">${tag(other)}
        <p>${exists?typeName(profileDesk(other,account.profiles[other]))+' ／ '+esc(account.profiles[other].organization||account.profiles[other].displayName):detail[other].audience+'の方はこちらから追加できます。'}</p>
        ${act(exists?'switch':'choose',label(other)+(exists?'に切り替える':'を追加'),'secondary',other)}
      </section></div></div>`
  }
  function render(){
    if(!activePage())return
    if(phase==='admin'){
      const root=$('#mb-root')
      root.innerHTML='<p class="loading">管理画面を開いています…</p>'
      import('./site-admin.js').then(({mountAdmin})=>{if(root.isConnected)mountAdmin(root,account)})
        .catch(()=>{if(root.isConnected)root.innerHTML='<p role="alert">管理画面を読み込めませんでした。ページを更新してください。</p>'})
      return
    }
    if(phase==='service'){
      $('#mb-root').innerHTML='<div id="sv-root" class="wk sv"><p class="loading">読み込んでいます…</p></div>'
      const root=$('#sv-root')
      import('./service.js').then(({startService})=>{if(root.isConnected)startService(root,account,{page,modal,toast,notices})})
        .catch(()=>{root.textContent='ページを再読み込みしてください。'})
      return
    }
    if(phase==='portal'){
      $('#mb-root').innerHTML='<div id="pt-root" class="pt"><p class="loading">マイページを読み込んでいます…</p></div>'
      const root=$('#pt-root'),fresh=justRegistered
      import('./portal.js').then(({startPortal})=>{if(root.isConnected)showCalendar=startPortal(root,account,{page,fresh,modal,toast,refreshBell,notices,companies:data.companies,careerPage})})
        .catch(()=>{root.textContent='マイページを読み込めません。ページを再読み込みしてください。'})
      return
    }
    if(phase==='work'){
      $('#mb-root').innerHTML='<div id="wk-root" class="wk"><p class="loading">案件を確認しています…</p></div>'
      const root=$('#wk-root')
      import('./work.js').then(({startWork})=>{if(root.isConnected)startWork(root,account,{data,modal,toast,notices,page})})
        .catch(()=>{root.textContent='案件画面を読み込めません。ページを再読み込みしてください。'})
      return
    }
    const content=phase==='loading'?'<p class="loading">'+(adminPages.includes(page)?'管理者情報':'会員情報')+'を確認しています…</p>':
      phase==='error'?'':phase==='choose'?choice():phase==='form'?form():phase==='confirm'?confirm():
      phase==='access'?accessView(page,account,document.body.dataset.signout):
      ['expired','rename','unregistered'].includes(phase)?identityPage():home()
    $('#mb-root').innerHTML=`${account?.preview?'<p class="mb-preview">動作確認用の環境です。架空の情報を入力してください。</p>':''}
      ${content}
      ${error?`<div role="alert" class="mb-alert">${esc(error)} ${phase==='error'||conflict?act('retry','最新の内容を読み込む','textBtn'):''}</div>`:''}`
    if(phase==='access'){
      const root=$('#mb-root')
      bindAccess(root,values=>submitAccess(root,values))
    }
    if(phase==='unregistered'&&page!=='settings'){
      const id=catalog.findIndex(x=>x&&(x[0]===page||x[5]===page))
      if(id>=8&&id<=17){
        const holder=document.createElement('div')
        holder.className='vz-guest'
        holder.innerHTML='<p>会員登録前は架空のデータでグラフを確認できます。登録後は閲覧できる記録から集計します。</p><div></div>'
        $('#mb-root').append(holder)
        demoChart(holder.querySelector('div'),id)
      }
    }
    if((page==='settings'||page==='register'&&!account?.member)&&!account?.locked&&!['expired','loading','error'].includes(phase)){
      const host=document.createElement('div')
      $('#mb-root').append(host)
      const form=$('#mb-form')
      const progress=()=>{host.innerHTML=completion(account,null,form?{type:kind,data:Object.fromEntries(new FormData(form))}:null)}
      if(form){form.addEventListener('input',progress);form.addEventListener('change',progress)}
      progress()
    }
    $('#live').textContent=error||$('#mb-root h1')?.innerText||'会員情報を確認中'
    $('#mb-root').querySelectorAll('button').forEach(b=>{b.disabled=busy||(conflict&&b.dataset.member!=='retry')})
    if(busy)$('#live').textContent='保存しています'
    if($('#mb-identity')){
      const form=$('#mb-identity'), input=$('#mb-nickname')
      input.disabled=busy||conflict
      input.oninput=()=>input.setCustomValidity('')
      form.onsubmit=e=>{
        e.preventDefault()
        if(!input.value.trim()){
          input.setCustomValidity('空白以外の文字を入力してください。')
          input.reportValidity()
          return
        }
        draft={displayName:input.value.trim()}
        send('rename')
      }
    }
    if($('#mb-form')){
      const form=$('#mb-form')
      if(kind==='company'){
        const {pageType,department}=form.elements
        const sync=()=>{
          department.disabled=pageType.value!=='provider'
          department.closest('label').hidden=department.disabled
        }
        pageType.onchange=sync
        sync()
      }
      form.elements.pref.onchange=()=>{
        const pref=form.elements.pref.value
        form.elements.city.disabled=!pref
        form.elements.city.innerHTML=options(cities(pref),'',pref?'すべての市区町村':'先に都道府県を選択')
      }
      form.onsubmit=e=>{
        e.preventDefault()
        const profile={...blank(),...Object.fromEntries(new FormData(form))}
        if(kind==='company'){
          if(profile.pageType==='client')profile.department='派遣先担当者'
          // For existing company accounts the department is the source of truth.
          delete profile.pageType
        }
        for(const key of ['displayName','organization']){
          const input=form.elements[key]
          if(!input)continue
          profile[key]=profile[key].trim()
          if(!profile[key]){
            input.setCustomValidity('空白以外の文字を入力してください。')
            input.oninput=()=>input.setCustomValidity('')
            input.reportValidity()
            return
          }
        }
        draft=profile;phase='confirm';render();window.scrollTo(0,0)
      }
    }
  }
  async function send(action,k){
    if(busy||!account)return
    busy=true;error='';justRegistered=false;render()
    try{
      const change=action==='rename'?{action,displayName:draft.displayName,version:account.member.version}:
        {action,kind:k,revision:account.revision,...(['create','update'].includes(action)?{profile:draft}:{})}
      account=await request(change)
      phase=page==='settings'&&action==='create'?'success':initialPhase()
      if(['create','switch','update','remove'].includes(action)){
        const destination=homeFor(account)
        remember(account,destination,preference(account,destination).actor)
      }
      draft={}
      header()
      if(action!=='create')toast(({rename:'表示名を変更しました。',update:'登録情報を更新しました。',switch:'プロフィールを切り替えました。',remove:'プロフィールを削除しました。'})[action])
    }catch(e){
      if(phase==='loading')phase=initialPhase()
      if(e.code===401){account=null;phase='expired';error='';draft={};header()}
      else{error=e.message;conflict=e.code===409}
    }finally{
      busy=false
      if(activePage()){render();window.scrollTo(0,error?document.body.scrollHeight:0)}
    }
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-member]')
    if(!el||busy||!activePage())return
    const {member:action,value}=el.dataset
    error=''
    if(action==='retry')return load()
    if(!account?.member||page!=='settings')return
    justRegistered=false
    if(action==='rename'){draft={};phase='rename'}
    else if(action==='choose'){
      kind=value
      const saved=account.profiles[kind]
      const desk=saved?profileDesk(kind,saved):preference(account).desk
      const pageType=typesFor(kind).find(v=>v.id===typeForDesk(desk))?.id||''
      draft={...blank(),displayName:account.member.displayName,...saved,pageType}
      if(!saved&&pageType==='provider')draft.department=providerRoles.find(r=>r.id===(desk==='agency'?'sales':desk))?.department||''
      phase='form'
    }else if(action==='back'){phase=account.active?'home':'choose';draft={}}
    else if(action==='revise'){
      draft.pageType=typeForDesk(profileDesk(kind,draft))
      phase='form'
    }
    else if(action==='save')return send(editing()?'update':'create',kind)
    else if(action==='switch')return send('switch',value)
    else if(action==='go')return apply(account.profiles[account.active],value)
    else if(action==='deleteAsk'){
      modal(label(value)+'の登録を削除',`<p>このプロフィールと検索条件を削除します。元には戻せません。会員登録とほかのプロフィールは残ります。</p><div class="actions"><button class="secondary" data-act="close">キャンセル</button>${act('remove','削除する','primary mb-danger',value)}</div>`)
      return
    }else if(action==='remove'){$('#dialog').close();return send('remove',value)}
    else return
    render();window.scrollTo(0,0)
  })
  window.addEventListener('itja-publications',notices)
  function openCalendar(next){
    if(phase!=='portal'||!account?.member||account.locked||!showCalendar?.(next))return false
    page=next==='calendarNew'?'calendar':next
    document.querySelectorAll('#calendar-toggle,#calendar-links').forEach(el=>el.remove())
    header()
    return true
  }
  function providerDesk(){
    if(!account?.member||account.locked||account.active!=='company'||!account.profiles?.company)return ''
    const desk=profileDesk('company',account.profiles.company)
    return typeForDesk(desk)==='provider'?desk:''
  }
  async function savedSkills(){
    const current=account
    if(!current?.member||current.locked)return null
    const {desk,actor}=preference(current)
    if(!['engineer','sales','agency','boss','hr'].includes(desk))return null
    const r=await fetch('/api/work?'+new URLSearchParams({desk,actor,summary:'career'}),{cache:'no-store'})
    if(!r.ok)throw Error('職歴の照合結果を取得できませんでした。')
    const {profile}=await r.json()
    return current===account?profile:null
  }
  async function matchContext(withProfile){
    // Resolve the current member on every visit, including after a lock or account switch.
    const session=await request()
    if(!session.member||session.locked)return {key:'guest',locked:!!session.locked}
    const {desk,actor}=preference(session)
    const key=[session.member.version,desk,actor].join('/')
    if(!['engineer','freelance'].includes(desk))return {key}
    if(!withProfile)return {key}
    const response=await fetch('/api/work?'+new URLSearchParams({desk,actor,summary:'matching'}),{cache:'no-store'})
    if(!response.ok)throw Error('マイページの情報を取得できませんでした。')
    const {profile}=await response.json()
    if(!profile||profile.desk!==desk)throw Error('本人を確認できません。')
    const defaults=session.profiles?.engineer
    const filters=defaults&&profileDesk('engineer',defaults)===desk?{
      role:defaults.role,contract:defaults.contract,
      pref:defaults.pref&&data.name('pref',defaults.pref),city:defaults.city&&data.name('city',defaults.city)
    }:{}
    return {key,profile,filters}
  }
  return {header,load,mount,openCalendar,savedSkills,matchContext,providerDesk}
}
