import {icon as I} from './icons.js'
const links=[
  ['member','マイページ','user-round'],
  ['register','新規会員登録','user-round-plus'],
  ['login','ログイン','log-in'],
  ['admin','管理者ログイン','shield-check'],
  ['password','パスワード変更','key-round'],
  ['logout','ログアウト','log-out']
]
export const adminPages=['admin','adminSupport','adminSettings','adminRecover','adminLogout']
export const accessPages=['register','login','logout','password','recover']
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function accountMenu(account,view){
  const label=account?.member?'ログイン中':account?.locked?'ログアウト中':account?'未登録':'会員メニュー'
  const current=view==='recover'?'password':adminPages.includes(view)?'admin':view
  const name=account?.member?.displayName
  return `<button type="button" id="mb-link" class="registered" aria-expanded="false" aria-controls="account-links">${I('user-round',17)}マイページ${I('chevron-down',15)}</button>
    <div id="account-links" role="navigation" aria-label="会員メニュー" hidden>
      <div class="ac-status">${name?'<strong>'+esc(name)+'</strong>':''}<span>${label}</span></div>
      ${links.map(([id,text,icon])=>`<a href="#${id}" ${current===id?'aria-current="page"':''}>${I(icon,18)}${text}${current===id?I('check',16):''}</a>`).join('')}
    </div>`
}
const go=(key,text,cls='')=>`<a href="#${key}" class="${cls}">${text}</a>`
const registerLink=go('register','新規会員登録')
const loginLink=go('login','ログイン')
const adminLink=`<a class="ac-admin" href="#admin">${I('shield-check',18)}管理者ログイン</a>`
const toMember=go('member','マイページを開く','primary')
const signOut=path=>`<a target="_top" href="${esc(path)}">このサイトのChatGPT認証も終了する</a>`
function card(icon,title,copy,content,foot){
  return `<section class="ac-card card" aria-labelledby="ac-title">
    <div class="ac-body">
      <div class="ac-emblem">${I(icon,29)}</div>
      <h1 id="ac-title">${title}</h1>
      <p class="ac-lead">${copy}</p>
      ${content}
    </div>
    ${foot?`<div class="ac-foot">${foot}</div>`:''}
  </section>`
}
function secret(id,label,autocomplete='new-password',optional=false){
  return `<div class="ac-field"><label for="ac-${id}">${label}</label>
    <div class="ac-secret">
      <input type="password" name="${id}" id="ac-${id}" autocomplete="${autocomplete}" maxlength="256" ${optional?'':'required'} spellcheck="false" autocapitalize="off" ${id==='password'&&autocomplete==='new-password'?'aria-describedby="ac-rules"':''}>
      <button type="button" aria-label="${label}を表示" data-eye="${id}" aria-pressed="false">${I('eye',19)}</button>
    </div></div>`
}
const hint='<p id="ac-rules">12〜128文字。ChatGPTとは別のパスワードを設定してください。</p>'
const newFields=(signup=false)=>secret('password',signup?'マイページ専用パスワード':'新しいパスワード')+hint+secret('confirm',signup?'パスワード（確認用）':'新しいパスワード（確認用）')
const nickname=`<div class="ac-field"><label for="ac-user">表示名</label><input type="text" id="ac-user" autocomplete="nickname" name="displayName" maxlength="40" placeholder="ニックネームも使えます" required></div>`
function form(action,fields,label,other=''){
  return `<form method="post" data-access="${action}">${fields}
    <p class="ac-error" role="alert" hidden></p>
    <button class="primary" type="submit">${label}</button>${other}
  </form>`
}
const adminHome=go('admin','管理画面に戻る')
const backToLogin=go('login','会員ログインに戻る')
function adminIdField(id='',label='管理者ID'){
  return `<div class="ac-field"><label for="ac-admin-id">${label}</label>
    <input type="text" id="ac-admin-id" name="adminId" value="${esc(id)}" autocomplete="username" spellcheck="false" autocapitalize="none"
      minlength="4" maxlength="64" required aria-describedby="ac-id-hint">
    <p id="ac-id-hint">半角英数字・記号（. _ @ -）で4〜64文字。大文字と小文字を区別します。</p></div>`
}
const adminPassword=(change=false)=>secret('password',change?'新しいパスワード':'管理者パスワード','new-password',change)+
  '<p id="ac-rules">'+(change?'IDだけの変更なら、新しいパスワードと確認欄は空欄にします。':'')+'12〜128文字で、会員用とは異なるものを設定してください。</p>'+
  secret('confirm','パスワード（確認）','new-password',change)
function adminView(page,account){
  if(!account.adminAllowed)return card('lock-keyhole','管理者権限が必要です','この画面を開けるのはサイト所有者だけです。',backToLogin,'')
  if(!account.configured)return card('shield-check','管理者アカウントの初期設定','マイページの会員登録は不要です。',
    form('adminSetup',adminIdField()+adminPassword(),'設定して管理者ログイン'),backToLogin)
  if(page==='adminRecover')return card('key-round','管理者ID・パスワードの再設定','管理者用の復旧コードを入力して、IDとパスワードを設定し直します。以前の復旧コードは無効になります。',
    form('adminRecover',secret('code','管理者用復旧コード','off')+adminIdField('','新しい管理者ID')+adminPassword(),'管理者情報を再設定する'),go('admin','キャンセル'))
  if(page==='adminLogout')return account.siteAdmin?
    card('log-out','管理者ログアウト','管理画面からログアウトします。マイページのログイン状態は変わりません。',
      form('adminLogout','','管理者ログアウト'),adminHome):
    card('circle-check','管理者ログアウト済み','管理画面を開くには管理者IDとパスワードを入力してください。',go('admin','管理者ログイン','primary'),backToLogin)
  if(account.siteAdmin&&page==='adminSettings')return card('key-round','管理者ID・パスワード変更','変更内容を入力し、現在の管理者パスワードで確認してください。',
    form('adminChange',adminIdField(account.adminId)+secret('current','現在のパスワード','current-password')+adminPassword(true),'変更を保存する'),adminHome)
  return card('shield-check','管理者ログイン','サイト管理用のIDとパスワードを入力してください。',
    form('adminLogin',adminIdField()+secret('password','管理者パスワード','current-password'),'管理者ログイン',
      '<div class="ac-forgot">'+go('adminRecover','管理者ID・パスワードを忘れた方')+'</div>'),backToLogin)
}
export function accessView(page,account,signout){
  const name=esc(account.member?.displayName),back=go('dashboard','特定エリアステータスへ戻る')
  if(adminPages.includes(page))return adminView(page,account)
  if(page==='logout'){
    if(account.locked)return card('circle-check','ログアウトしました','マイページを開くには、もう一度ログインしてください。',go('login','ログイン画面へ','primary'),account.preview?back:signOut(signout))
    if(!account.member)return card('log-out','ログアウト','マイページにはログインしていません。',go('login','ログイン画面へ','primary'),account.preview?back:signOut(signout))
    const full=`<a class="primary" href="${esc(signout)}" target="_top">ログアウトする</a>`
    return card('log-out','ログアウト',name+' さんのマイページからログアウトします。登録したプロフィールや実績は残ります。',
      account.protected?form('lock','','ログアウトする'):account.preview?go('password','専用パスワードを設定する','primary'):full,go('member','キャンセル'))
  }
  if(page==='register'){
    if(account.member||account.locked)return card('circle-check','会員登録済みです','このChatGPTアカウントには、すでに会員情報があります。',
       account.locked?go('login','ログインする','primary'):toMember,account.locked?back:go('settings','プロフィール設定'))
    return card('user-round-plus','新規会員登録','ログイン中のChatGPTアカウントで登録します。エンジニアと企業のプロフィールは登録後に設定できます。',
       form('register',nickname+newFields(true),'会員登録を完了する'),'登録済みの方は '+loginLink)
  }
  if(!account.member&&!account.locked){
    const change=page==='password'||page==='recover'
    return card(change?'key-round':'log-in',change?'パスワード変更':'ログイン',
      'このChatGPTアカウントは未登録です。マイページを使うには、先に会員登録をしてください。',
      go('register','新規会員登録','primary')+(change?'':adminLink),
      account.preview?back:`別のアカウントをお使いの方は <a href="${esc(signout)}" target="_top">アカウントを切り替える</a>`)
  }
  if(page==='recover'&&account.protected){
    return card('key-round','パスワードの再設定','前回の設定時に保存した復旧コードを入力してください。再設定後は新しいコードが発行されます。',
       form('recover',secret('code','復旧コード','off')+newFields(),'パスワードを再設定する'),loginLink+' に戻る')
  }
  if(account.locked){
    const change=page==='password'
    return card('log-in',change?'パスワード変更の前にログイン':'ログイン','マイページ専用のパスワードを入力してください。',
      form('unlock',secret('password','マイページ専用パスワード','current-password'),'ログインする',
        '<div class="ac-forgot">'+go('recover','パスワードを忘れた方')+'</div>')+(change?'':adminLink),'初めての方は '+registerLink)
  }
  if(page==='password'||page==='recover'){
    const set=!account.protected
    return card('key-round',set?'パスワードの初回設定':'パスワード変更',set?'登録済みのプロフィールを引き継ぎ、次回から専用パスワードを使います。':'マイページ専用のパスワードを変更します。変更すると以前の復旧コードは使えなくなります。',
      form(set?'setPassword':'changePassword',(set?'':secret('current','現在のパスワード','current-password'))+newFields(),set?'パスワードを設定する':'パスワードを変更する',
        set?'':'<div class="ac-forgot">'+go('recover','現在のパスワードを忘れた方')+'</div>'),go('member','キャンセル'))
  }
  return card('circle-check','ログイン',name+' さんとしてログイン中です。',toMember+adminLink,
    account.protected?go('logout','ログアウト'):go('password','専用パスワードを設定する'))
}
export function completedView(action,code,destination='member'){
  const admin=action.startsWith('admin')
  const title=({adminSetup:'管理者アカウントを設定しました',adminChange:'管理者情報を変更しました',adminRecover:'管理者情報を再設定しました',register:'会員登録が完了しました',changePassword:'パスワードを変更しました',setPassword:'パスワードを設定しました',recover:'パスワードを再設定しました'})[action]
  return card('shield-check',title,admin?'ID・パスワードを忘れたときに使います。管理者用の復旧コードを安全な場所に保存してください。':'パスワードを忘れたときに使います。復旧コードを安全な場所に保存してください。',
    `<div class="ac-backup"><span>${admin?'管理者用の復旧コード':'復旧コード'}</span><code>${esc(code)}</code>
       <button type="button" class="secondary" data-copy-code>${I('copy',16)}コピーする</button>
       <p aria-live="polite">この画面を離れると再表示できません。</p></div>`+
    (admin?'<a href="/?page=admin" class="primary">管理画面を開く</a>':go(destination,destination==='member'?'マイページを開く':'元のページに戻る','primary')),'')
}
export function bindAccess(root,submit){
  const copy=root.querySelector('[data-copy-code]')
  if(copy)copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(root.querySelector('code').textContent)
      copy.nextElementSibling.textContent='コピーしました。安全な場所に保存してください。'}
    catch{copy.nextElementSibling.textContent='コードを選択してコピーしてください。'}
  }
  const node=root.querySelector('[data-access]')
  if(!node)return
  const err=node.querySelector('.ac-error')
  function problem(msg,input){
    err.textContent=msg;err.hidden=false
    if(input){input.setAttribute('aria-invalid','true');input.focus()}
  }
  node.oninput=e=>{err.hidden=true;e.target.removeAttribute('aria-invalid')}
  node.querySelectorAll('[data-eye]').forEach(button=>button.onclick=()=>{
    const input=node.elements.namedItem(button.dataset.eye)
    const show=input.type==='password'
    input.type=show?'text':'password'
    button.setAttribute('aria-pressed',String(show))
    button.setAttribute('aria-label',input.labels[0].textContent+(show?'を隠す':'を表示'))
    button.innerHTML=I(show?'eye-off':'eye',19)
  })
  node.onsubmit=async event=>{
    event.preventDefault()
    if(node.getAttribute('aria-busy')==='true')return
    const values=Object.fromEntries(new FormData(node)),action=node.dataset.access
    if('displayName' in values&&!values.displayName.trim())return problem('表示名を入力してください。',node.elements.displayName)
    if('adminId' in values&&!/^[A-Za-z0-9._@-]{4,64}$/.test(values.adminId))return problem('管理者IDは半角英数字と記号（. _ @ -）で4〜64文字にしてください。',node.elements.adminId)
    if(action==='adminChange'&&!values.password&&!values.confirm)delete values.confirm
    if('confirm' in values){
      const n=Array.from(values.password).length
      if(n<12||n>128||!values.password.trim())return problem('パスワードは12〜128文字で入力してください。',node.elements.password)
      if(values.confirm!==values.password)return problem('確認用のパスワードが一致しません。',node.elements.confirm)
      if(values.password===values.current)return problem('現在とは異なるパスワードを入力してください。',node.elements.password)
      delete values.confirm
    }
    node.setAttribute('aria-busy','true')
    const primary=node.querySelector('.primary'),label=primary.textContent
    primary.textContent='処理しています…'
    for(const input of node.elements)input.disabled=true
    err.hidden=true
    try{await submit({action,...values})}
    catch(e){
      for(const input of node.elements)input.disabled=false
      primary.textContent=label
      problem(e.message||'処理できませんでした。もう一度お試しください。')
      if(e.code===409||e.code===423){
        const retry=document.createElement('button')
        retry.type='button';retry.textContent='最新の状態を確認';retry.className='textBtn'
        retry.onclick=()=>location.reload();err.append(' ',retry)
      }
    }finally{node.removeAttribute('aria-busy')}
  }
}
