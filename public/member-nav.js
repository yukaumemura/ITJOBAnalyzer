import {icon as I} from './icons.js'
import {memberGroups,typeForDesk,providerRoles} from './member-types.js'

export function memberNav(desk){
  const current=typeForDesk(desk)
  const groups=memberGroups.map(g=>`<optgroup label="${g.name}">${g.types.map(({id,name})=>
    `<option value="${id}"${id===current?' selected':''}>${name}</option>`).join('')}</optgroup>`).join('')
  return `<label for="es-desk">会員画面を切り替える</label>
    <div class="pt-pick"><select id="es-desk" name="memberDesk">${groups}</select>${I('chevron-down',17)}</div>`
}

export function officePicker(desk,pick){
  if(typeForDesk(desk)!=='provider')return ''
  return pick('officeRole','派遣元の担当',providerRoles.map(r=>[r.id,r.name]),desk==='agency'?'sales':desk)
}

export function salesScope(desk){
  if(desk!=='sales'&&desk!=='agency')return ''
  return `<div class="es-scope" role="group" aria-label="営業の集計範囲">
    <a href="#sales"${desk==='sales'?' aria-current="page"':''}>個人実績</a>
    <a href="#agency"${desk==='agency'?' aria-current="page"':''}>チーム集計</a>
  </div>`
}

const link=(target,label,icon)=>`<a href="#${target}">${I(icon,18)}${label}</a>`
export function memberActions(desk,{btn,attendance,active}){
  const client=desk==='client',free=desk==='freelance',eng=desk==='engineer'
  const provider=typeForDesk(desk)==='provider'
  const work=(label,tab,icon)=>btn('work',label,tab+'|','pt-text',icon)
  const group=client?'求人管理':provider?'案件・社員管理':free?'プロフィール・キャリア':'勤怠・キャリア'
  const items=[
    client&&link('publish','派遣先の求人管理','briefcase-business'),
    provider&&link('agencyInbox','派遣元の受信箱','file-text'),
    attendance,
    free&&btn('profile','業務委託プロフィール','','pt-text','user-round'),
    eng&&work('スキルシート','people','users'),
    desk==='hr'&&work('人材・経歴','people','users'),
    desk==='agency'&&work('担当者名簿','directory','users'),
    (desk==='sales'||desk==='boss')&&work('担当案件を開く','jobs','clipboard-list'),
    (provider||eng)&&work('研修・受講履歴','training','book-open'),
    provider&&work('待機エンジニア管理','standby','users'),
    client?link('chappy','求人相談','messages-square'):link('chappy','キャリア・待遇比較','git-compare-arrows')
  ].filter(Boolean).join('')
  const settings=link('settings',active?'プロフィール設定':'プロフィール登録','sliders-horizontal')
  const management=free?'':`<a href="#work" data-pt="manage">${I('briefcase-business',18)}案件・派遣管理</a>`
  return `<div class="es-heading">${group}</div>${items}<div class="es-heading">管理・設定</div>${management}${settings}`
}
