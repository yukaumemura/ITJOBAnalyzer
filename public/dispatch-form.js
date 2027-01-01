import {safe as h} from './locations.js'
import {attendanceMethods,meetingPlatforms} from './calendar-model.js'
import {icon as I} from './icons.js'

const choice=(key,label,items,current,show=true,empty='')=>`<label class="sc-field" ${show?'':'hidden'}>
  <span>${label}</span><select name="${key}" aria-label="${label}" required ${show?'':'disabled'}>
   ${empty?`<option value="">${empty}</option>`:''}${items.map(v=>`<option ${v===current?'selected':''}>${h(v)}</option>`).join('')}
  </select></label>`
const dependent=(key,label,value,show,max)=>`<label class="sc-field" ${show?'':'hidden'}><span>${label}</span>
 <input name="${key}" aria-label="${label}" required maxlength="${max}" value="${h(value)}" ${show?'':'disabled'}></label>`

export function participationFields(e,venue){
 const online=e.attendance==='オンライン'
 return choice('attendance','参加方法',attendanceMethods,e.attendance)+venue+
  dependent('visitCompany','訪問先企業名',e.visitCompany,e.attendance==='企業先訪問',180)+
  choice('platform','利用ツール',meetingPlatforms,e.platform,online,'選択してください')+
  dependent('platformOther','その他のツール名',e.platformOther,online&&e.platform==='その他',80)
}
export function engineerFields(e,members){
 return `<div class="sc-engineer">
  <label class="sc-field"><span>エンジニア名</span>
   <input type="text" name="engineerName" aria-label="エンジニア名" maxlength="180" value="${h(e.engineerName)}" ${e.freeFarmId?'readonly':''}>
  </label>
  <input type="hidden" name="freeFarmId" value="${h(e.freeFarmId)}">
  <button type="button" class="sc-unlink" ${e.freeFarmId?'':'hidden'}>選択解除</button>
  ${members?`<button type="button" class="sc-choose-member" aria-expanded="false" aria-controls="sc-farm" aria-label="フリーファームリスト">${I('users',16)}フリーファームリスト<span>${members.length}人</span></button>`:''}
 </div>
 ${members?`<section class="sc-farm" id="sc-farm" hidden aria-label="フリーファームリスト">
   <div class="sc-farm-head"><strong>フリーファームリスト</strong><button type="button" class="sc-fold">閉じる</button></div>
   <small>契約が終了し、別案件への派遣を希望している方のうち、次の配属が未決定の方を表示します。</small>
   <div class="sc-find"><input type="search" aria-label="候補者を検索" placeholder="氏名・会員番号・所属・職種で検索"><span role="status"></span></div>
   <div class="sc-members"></div>
  </section>`:''}`
}
export function bindDispatch(form,offers,members,own){
 const field=key=>form.elements.namedItem(key)
 const by=s=>form.querySelector(s)
 const method=field('attendance'),platform=field('platform'),company=field('visitCompany')
 const link=field('linkedOffer'),name=field('engineerName'),identifier=field('freeFarmId')
 const picker=by('.sc-choose-member'),panel=by('.sc-farm'),clear=by('.sc-unlink')
 const selectedOffer=()=>offers.find(o=>o.id===link.value)
 const show=(el,on)=>{
   el.disabled=!on
   el.closest('label').hidden=!on
 }
 let autoCompany=''
 function participation(){
   const visit=method.value==='企業先訪問',online=method.value==='オンライン'
   show(company,visit)
   show(platform,online)
   show(field('platformOther'),online&&platform.value==='その他')
   if(visit&&(!company.value||company.value===autoCompany)){
     autoCompany=selectedOffer()?.details.client||''
     company.value=autoCompany
   }
 }
 method.onchange=platform.onchange=participation
 participation()
 const selectMember=member=>{
   identifier.value=member?.id||''
   name.value=member?.name||''
   name.readOnly=!!member
   clear.hidden=!member
 }
 clear.onclick=()=>{selectMember(null);name.focus()}
 if(picker){
   const search=by('.sc-find input'),results=by('.sc-members')
   const normal=s=>s.normalize('NFKC').toLowerCase().trim()
   const draw=()=>{
     const terms=normal(search.value).split(/\s+/)
     const offer=selectedOffer()
     const matches=members.filter(m=>{
       if(offer&&offer.person!==m.id)return false
       const text=normal([m.name,m.number,m.agency,m.role].join(' '))
       return terms.every(term=>text.includes(term))
     })
     by('.sc-find span').textContent=matches.length+'人'
     const hint=own?'本人の情報のみ表示します。':offer?'関連オファーの対象者だけを表示します。指定なしに戻すと全候補を確認できます。':'登録・変更は「待機エンジニア管理」の「待機情報を編集」から行えます。'
     results.innerHTML=matches.map(m=>`<button type="button" class="sc-member" data-member="${h(m.id)}">
        <span><strong>${h(m.name)}</strong>${m.sample?'<em>サンプル</em>':''}<small>${h(m.number)}　${h(m.role)}</small></span>
        <span>${h(m.agency)}<small>契約終了　${h(m.previousEnd)}</small></span><b>選択 ${I('chevron-right',14)}</b>
       </button>`).join('')+(matches.length?'':'<div class="sc-no-match">該当するエンジニアはいません。</div>')+`<small>${hint}</small>`
   }
   const toggle=open=>{
     panel.hidden=!open
     picker.setAttribute('aria-expanded',String(open))
     if(open){search.value='';draw();search.focus()}
     else picker.focus({preventScroll:true})
   }
   picker.onclick=()=>toggle(panel.hidden)
   by('.sc-fold').onclick=()=>toggle(false)
   search.oninput=draw
   search.onkeydown=ev=>{if(ev.key==='Enter')ev.preventDefault()}
   results.onclick=ev=>{
     const el=ev.target.closest('[data-member]')
     const member=el&&members.find(m=>m.id===el.dataset.member)
     if(member){selectMember(member);toggle(false);name.focus()}
   }
   link.addEventListener('change',()=>{
     const offer=selectedOffer()
     if(identifier.value&&offer&&offer.person!==identifier.value)selectMember(null)
     if(!panel.hidden)draw()
   })
 }
 link.addEventListener('change',participation)
}
export const onlineTool=e=>e.platform==='その他'?e.platformOther:e.platform
export function attendanceLabel(e){
 const detail=e.attendance==='企業先訪問'?e.visitCompany:onlineTool(e)
 return [e.attendance,detail,e.venue].filter(Boolean).join(' ／ ')
}
