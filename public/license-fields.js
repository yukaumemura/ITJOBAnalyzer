import {licenseState,licenseList} from './work-model.js'
import {lookupLicense,normalize} from './license-catalog.js'
import {pickLicenses,stars} from './license-picker.js'
import {safe as esc} from './locations.js'

const terms=['未確認','期限あり','無期限']
const fieldNames=['name','earned','renewed','term','until']
export const licenseNote='有効期限の当日まで照合に使います。残り30日以内は更新の目安を表示します。'
export function licenseRows(list,today){
  return list.map(item=>{
    const state=licenseState(item,today)
    const severity=state==='期限切れ'?'expired':state==='本日まで'||state.startsWith('あと')?'warn':state==='未確認'?'':'ok'
    const ref=lookupLicense(item.name)
    const detail=ref?`<div class="lic-info">${normalize(item.name).includes(normalize(ref.grade))?'':esc(ref.grade)+'　'}${stars(ref.stars)}　<a target="_blank" rel="noopener noreferrer" href="${esc(ref.home)}">${esc(ref.institution)}</a></div>`:''
    return [`<strong>${esc(item.name)}</strong>${detail}`,esc(item.earned||'—'),esc(item.renewed||'—'),esc(item.until||item.term),`<span class="sf-state ${severity}">${esc(state)}</span>`]
  })
}
export const licenseTitles=['ライセンス名','取得日','最終更新日','有効期限','状態']
function nameField(key,name){
  const known=!!lookupLicense(name)
  const field=known?`<div class="sf-field"><span>ライセンス名</span><strong class="lic-value">${esc(name)}</strong>
    <input type="hidden" name="${esc(key)}" data-lic="name" value="${esc(name)}"></div>`:
    `<label class="sf-field"><span>ライセンス名</span><input name="${esc(key)}" data-lic="name" type="text" required maxlength="150" value="${esc(name)}" placeholder="一覧にない資格・検定の名称"></label>`
  return field+'<button type="button" data-lic-change>'+ (known?'一覧から変更':'一覧から選択')+'</button>'
}
export function licenseFields(item,today,sheet=false){
  const prefix=sheet?'lic-'+crypto.randomUUID()+'-':''
  const entry=(k,t,attrs)=>`<label class="sf-field"><span>${t}</span><input name="${prefix+k}" data-lic="${k}" value="${esc(item[k]||'')}" ${attrs}></label>`
  const dates='type="date" min="1900-01-01" max="'+today+'"'
  return `<div class="sf-license ${sheet?'sf-sheet':''}">
    <div class="lic-name">${nameField(prefix+'name',item.name||'')}</div>
    ${entry('earned','取得日',dates)}
    ${entry('renewed','最終更新日',dates)}
    <label class="sf-field"><span>有効期限の区分</span><select data-lic="term" name="${prefix}term">${terms.map(t=>`<option ${item.term===t?'selected':''}>${t}</option>`).join('')}</select></label>
    ${entry('until','有効期限','type="date" min="1900-01-01" max="2199-12-31" '+(item.term==='期限あり'?'required':'disabled'))}
    ${sheet?'<button type="button" data-lic-delete>行を削除</button>':''}
  </div>`
}
function editorBody(items,today){
  return `<div data-license-list>${items.map(x=>licenseFields(x,today,true)).join('')}</div>
    <div class="lic-adds"><button type="button" data-lic-add>＋ ライセンスを追加</button></div>`
}
export function licenseEditor(person,today){
  return `<fieldset><legend>ライセンスと有効期限</legend><p>${licenseNote}</p>${editorBody(licenseList(person),today)}</fieldset>`
}
export function licenseBatch(names,today){
  return `<div class="lic-batch"><p>取得日と更新日は任意です。有効期限がある場合は「期限あり」を選び、証明書の満了日を入力してください。</p>${editorBody(names.map(name=>({name})),today)}</div>`
}
export function bindLicenses(form,today,owned=[]){
  function existing(except){
    return owned.concat(Array.from(form.querySelectorAll('[data-lic=name]')).filter(x=>x!==except).map(x=>x.value).filter(Boolean))
  }
  form.addEventListener('change',e=>{
    if(e.target.dataset.lic!=='term')return
    const input=e.target.closest('.sf-license').querySelector('[data-lic=until]')
    input.disabled=e.target.value!=='期限あり'
    input.required=!input.disabled
  })
  form.addEventListener('click',e=>{
    if(e.target.hasAttribute('data-lic-delete'))e.target.closest('.sf-license').remove()
    if(e.target.hasAttribute('data-lic-add')){
      const list=form.querySelector('[data-license-list]')
      pickLicenses({held:existing(),confirm:'選択を反映',onPick:names=>{
        list.insertAdjacentHTML('beforeend',names.map(name=>licenseFields({name},today,true)).join(''))
        const added=list.children[list.children.length-names.length]
        added.scrollIntoView({block:'nearest'})
        added.querySelector('input:not([type=hidden])').focus({preventScroll:true})
      }})
    }
    if(e.target.hasAttribute('data-lic-change')){
      const node=e.target.closest('.lic-name'),field=node.querySelector('[data-lic=name]')
      pickLicenses({single:true,held:existing(field),current:field.value,confirm:'選択を反映',onPick:([name])=>{
        node.innerHTML=nameField(field.name,name)
        node.querySelector('input:not([type=hidden]),button').focus()
      }})
    }
  })
}
export function readSheetLicenses(form,values){
  return Array.from(form.querySelectorAll('.sf-license'),node=>Object.fromEntries(fieldNames.map(k=>{
    const el=node.querySelector('[data-lic='+k+']')
    delete values[el.name]
    return [k,el.disabled?'':el.value]
  })))
}
