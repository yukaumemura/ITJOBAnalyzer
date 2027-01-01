import {icon as I} from './icons.js'
import {safe as esc} from './locations.js'
import {rolesMap} from './work-model.js'
import {activeSearch,genders,unrecorded} from './work-search.js'

const stages={
 jobs:['進捗','依頼中','受付済','提案中','再調整','受注','満了'],
 people:['稼働状況','稼働中','待機中','開始前','研修中','就業相談中'],
 follow:['配属状況','稼働中','開始前','終了予定','期間満了'],
 directory:['担当区分',...Object.values(rolesMap)]
}
export const suggestions=items=>items.map(text=>`<option value="${esc(text)}"></option>`).join('')
const control=(title,body,cls='')=>`<label class="ws-field ${cls}"><span>${title}</span>${body}</label>`
const choose=(key,title,values,current)=>control(title,`<select name="${key}" aria-label="${title}"><option value="">すべて</option>${values.map(s=>`<option ${s===current?'selected':''} value="${esc(s)}">${esc(s)}</option>`).join('')}</select>`)
const input=(key,title,value,hint,list='',cls='')=>control(title,`<input type="search" name="${key}" maxlength="150" aria-label="${title}" placeholder="${hint}" value="${esc(value)}" ${list?'list="'+list+'"':''}>`,cls)
const age=(key,side,value)=>`<input type="text" inputmode="numeric" name="${key}" aria-label="年齢の${side}" placeholder="${side}" maxlength="3" value="${esc(value)}">`
const titles={jobs:'案件検索',people:'人材検索',follow:'配属検索',renew:'契約検索',directory:'担当者検索'}
export function searchPanel(tab,staff,f,areas){
 const people=tab==='people',directory=tab==='directory',attributes=staff&&!directory
 const [title,...options]=stages[tab==='renew'?'follow':tab]
 const name=people?'名前（表示名）':directory||!staff?'担当者名':'名前（配属者・担当者）'
 const hint=directory?'所属・部署・担当区分':people?'職種・技術・資格・経歴':'案件名・企業・工場・技術・資格'
 return `<form class="card ws-panel" id="work-search" role="search" aria-label="${titles[tab]}" autocomplete="off">
   <div class="ws-head"><h2>${I('search',18)}${titles[tab]}</h2><div id="ws-count" role="status" aria-live="polite"></div></div>
   <div class="ws-fields ${directory?'ws-dir':attributes?'ws-admin':'ws-basic'}">
   ${input('q','キーワード',f.q,hint,'','ws-q')}
   ${input('name',name,f.name,staff&&!directory?'例　会員 A':'名前を入力','','ws-name')}
   ${choose('state',title,options,f.state)}
   ${directory?'':input('pref','派遣先の都道府県',f.pref,'例　愛知県','ws-pref')+input('city','派遣先の市区町村',f.city,'例　豊田市','ws-city')}
   ${attributes?choose('gender','性別',[...genders,unrecorded],f.gender)+control('年齢（歳）',`<span class="ws-range">${age('min','下限',f.min)}<span>〜</span>${age('max','上限',f.max)}</span>`,'ws-age'):''}
   </div>
   <datalist id="ws-pref">${suggestions(areas.prefs)}</datalist><datalist id="ws-city">${suggestions(areas.cities)}</datalist>
   <div class="ws-bottom"><p>空白で区切ると、すべての語を含む記録を検索できます。${attributes?'<br>性別・年齢は派遣元の名簿情報です。'+(people?'地域は配属履歴を対象にします。':'指定時は配属履歴のみ検索します。'):''}</p>
   <div class="ws-buttons"><button type="button" data-w="clearSearch" class="secondary">${I('rotate-ccw',16)}リセット</button>
   <button type="submit" class="primary">${I('search',16)}検索</button></div></div>
   <div id="ws-error" role="alert"></div></form>`
}
export function searchCount(tab,filter,{results,total,err}){
 const unit=tab==='people'?'人':tab==='directory'?'名':'件'
 return err?'入力を確認':`${activeSearch(filter)?'検索結果':'全'} <strong>${results.length}</strong> ${unit}${activeSearch(filter)?' ／ '+total+unit:''}`
}
