import {mark} from './company-logo.js'
import {icon as I} from './icons.js'
import {typeName,groupForDesk} from './member-types.js'
import {memberNav,salesScope} from './member-nav.js'

const escapeText=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
// The employer is the affiliation. A dispatch destination or a customer is not.
export function affiliation(w){
  const {desk,office}=w.me
  if(desk==='freelance')return {company:'フリーランス',logo:false}
  const registered=w.organization?.name?.trim()||''
  const employer=(desk==='engineer'?w.engineer?.contract?.employer:desk==='sales'?office?.company:'')?.trim()||''
  const same=!employer||!registered||employer.normalize('NFKC')===registered.normalize('NFKC')
  return {company:employer||registered||'所属企業未登録',logo:same}
}
// The desktop rail and the mobile menu share a single set of controls and photo editors.
export function memberLayout({desk,name,memberNumber,chooser,office,tabs,actions,companyMenu,content,brand=affiliation({me:{desk}})}){
  const group=groupForDesk(desk)
  const team=desk==='agency'
  const accountLabel=group.name+'会員'+(group.id==='company'?'（'+typeName(desk)+'）':'')
  return `<div class="es-shell">
    <aside id="es-rail" class="es-sidebar" aria-label="${typeName(desk)}${group.id==='company'?'企業':''}のマイページ">
      <div class="es-brand">
        ${brand.logo?mark():`<span class="biz-mark" aria-hidden="true">${I(desk==='freelance'?'briefcase-business':'building-2',26)}</span>`}
        <div class="es-company-name">${escapeText(brand.company)}</div>
        <button type="button" class="es-close" aria-label="メニューを閉じる">${I('x',21)}</button>
      </div>
      <div class="es-body">
        <div class="es-person">
          <div class="es-identity">
            <div class="es-avatar" aria-hidden="true">${team?I('users',38):escapeText(Array.from(name||'')[0]||'人')}</div>
            <strong>${escapeText(name)}</strong>
            <span>${accountLabel}</span>
            <span class="es-number"><span class="sr">会員番号　</span>${escapeText(memberNumber||'未発行')}</span>
          </div>
          ${team||group.id==='engineer'?'':'<div data-portraits role="group" aria-label="顔写真"></div>'}
        </div>
        <div class="es-switch">
          ${memberNav(desk)}
          ${office}${salesScope(desk)}${chooser}
        </div>
        <div role="navigation" aria-label="マイページメニュー" class="es-nav">
          <div class="es-heading">会員情報管理</div>
          ${tabs}
          ${desk==='client'?'<div class="es-nav es-branches" data-branch-menu></div>':''}
          ${companyMenu}
          ${actions}
        </div>
        <div class="es-note">${I('shield-check',16)}本人限定の試作・サンプルを含みます</div>
      </div>
    </aside>
    <dialog class="es-drawer" aria-label="マイページメニュー"></dialog>
    <div class="es-main">
      <div class="es-title">
        <button type="button" class="es-open" aria-haspopup="dialog" aria-controls="es-rail">${I('menu',19)}メニュー</button>
        <h1>マイページ</h1>${I('chevron-right',17)}<span class="es-page"></span>
      </div>
      ${content}
    </div>
  </div>`
}

export function bindMemberRail(root,scrollTop){
  const shell=root.querySelector('.es-shell')
  const rail=shell.querySelector('.es-sidebar')
  const drawer=shell.querySelector('.es-drawer')
  const open=shell.querySelector('.es-open')
  const close=rail.querySelector('.es-close')
  const active=()=>rail.querySelector('[data-pt=tab][aria-current="page"],[data-calendar-menu] a[aria-current="page"]')
  shell.querySelector('.es-page').textContent=active()?.querySelector('.es-label')?.textContent||'概要'
  function restoreScroll(){
    const current=active()
    rail.scrollTop=scrollTop
    if(!current||!rail.clientHeight||(!scrollTop&&current.dataset.id==='home'))return
    const offset=current.getBoundingClientRect().top-rail.getBoundingClientRect().top
    if(offset<0||offset+current.offsetHeight>rail.clientHeight){
      rail.scrollTop+=offset-rail.clientHeight/2
    }
  }
  restoreScroll()
  const compact=matchMedia('(max-width: 940px)')
  const hide=()=>{
    if(!drawer.open)return
    scrollTop=rail.scrollTop
    drawer.close()
    shell.prepend(rail)
    compact.removeEventListener('change',hide)
    if(!compact.matches)restoreScroll()
  }
  function show(){
    if(!compact.matches||drawer.open)return
    drawer.append(rail)
    drawer.showModal()
    compact.addEventListener('change',hide)
    close.focus({preventScroll:true})
    restoreScroll()
  }
  open.onclick=show
  drawer.oncancel=e=>{e.preventDefault();hide()}
  drawer.onclick=e=>{if(e.target===drawer)hide()}
  // Close before opening the attendance, photo or company dialog.
  rail.addEventListener('click',e=>{
    if(e.target.closest('[data-vr-reset]'))return
    if(e.target.closest('a,button:not([type=submit])'))hide()
  },true)
  rail.addEventListener('change',e=>{
    if(e.target.matches('select')&&!e.target.closest('.sc-search-form,[data-vr-rail]'))hide()
  })
  function calendar(title,history,entering){
    rail.querySelectorAll('[data-pt=tab][aria-current]').forEach(el=>el.removeAttribute('aria-current'))
    const parent=rail.querySelector('[data-pt=tab][data-id=calendar]')
    parent.setAttribute('aria-controls','es-calendar-menu')
    parent.setAttribute('aria-expanded','true')
    if(!history)parent.setAttribute('aria-current','page')
    shell.querySelector('.es-page').textContent=title
    if(entering&&rail.clientHeight){
      scrollTop=rail.scrollTop
      restoreScroll()
    }
  }
  return {show,hide,calendar}
}
