import {fields,catalog,matching,normalize,checkedOn,licenseId,lookupLicense} from './license-catalog.js'
import {parseJobLicenses,replaceJobLicenses} from './job-licenses.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'

const link=(url,caption,description)=>`<a href="${h(url)}" target="_blank" rel="noopener noreferrer" title="${h(description)}（新しいタブ）">${h(caption)}${I('external-link',13)}</a>`
export const stars=n=>`<span class="lic-stars" role="img" aria-label="難易度 5段階中${n}" title="5段階中${n}">${'★'.repeat(n)}<span>${'☆'.repeat(5-n)}</span></span>`
export function catalogTable(rows,owned,chosen,single=false,forJobs=false){
  if(!rows.length)return `<div class="lic-empty">${I('search',26)}<strong>表示するライセンスがありません</strong>分野やキーワードを変更してください。<button type="button" data-all>すべての分野を表示</button></div>`
  return `<table aria-label="ライセンス一覧"><thead><tr><th scope="col">選択</th><th scope="col">No.</th><th scope="col">検定名・略称</th><th scope="col">ライセンス名（正式名称）</th><th scope="col">等級</th><th scope="col">難易度</th><th scope="col">受験料金</th><th scope="col">実施機関</th></tr></thead>
    <tbody>${rows.map(x=>{
      const held=owned.has(normalize(x.name)),value=forJobs?x.id:x.no,active=chosen.has(value)
      return `<tr data-n="${x.no}" class="${held?'lic-held':''}">
        <td><input aria-label="${h(x.name)}${held?' 登録済み':''}" name="${forJobs?'certIds':'licOption'}" type="${single?'radio':'checkbox'}" value="${h(value)}" ${held?'disabled':''} ${active?'checked':''}></td>
        <td>${String(x.no).padStart(2,'0')}</td><td>${h(x.short)}</td>
        <th scope="row">${h(x.full)}${held?'<span class="lic-saved">登録済み</span>':''}</th>
        <td data-label="等級">${h(x.grade)}</td>
        <td data-label="難易度">${stars(x.stars)}</td>
        <td data-label="受験料金"><div>${link(x.url,x.fee,'受験案内')}${x.note?`<small>${h(x.note)}</small>`:''}</div></td>
        <td data-label="実施機関">${link(x.home,x.institution,'公式サイト')}</td></tr>`
    }).join('')}</tbody></table>`
}
const byNo=no=>catalog[no-1]
export function pickLicenses({held=[],onPick,single=false,current='',post='',selected=[],confirm='登録内容を確認'}){
  const owned=new Set(held.map(licenseId)),chosen=new Set(selected.map(x=>x.no))
  const initial=lookupLicense(current)
  if(initial)chosen.add(initial.no)
  let key=initial?.key||'',order='no',term=''
  const dialog=document.createElement('dialog')
  dialog.className='lic-picker'
  dialog.setAttribute('aria-labelledby','lic-title')
  const sections=[...new Set(fields.map(g=>g.section))]
  const menu=[{key:'',title:'すべての分野',icon:'layers'},{key:'chosen',title:'選択済み',icon:'badge-check'},...fields]
  const nav=group=>`<button type="button" data-field="${group.key}">${I(group.icon,17)}<span>${group.title}</span><small></small></button>`
  dialog.innerHTML=`<header><h2 id="lic-title">${I('badge-check',23)}${post?h(post):single?'ライセンスを変更':'ライセンスを追加'}</h2>
    <button type="button" class="lic-close" aria-label="閉じる" data-cancel>${I('x',20)}</button></header>
    <div class="lic-body">
    <nav aria-label="ライセンスの分野">${menu.slice(0,2).map(nav).join('')}${sections.map(section=>`<h3>${section}</h3>${fields.filter(g=>g.section===section).map(nav).join('')}`).join('')}</nav>
    <section class="lic-main">
      <div class="lic-tools"><label>${I('search',18)}<input type="search" aria-label="ライセンスを検索" placeholder="検定名・資格名・実施機関で検索" maxlength="90" autocomplete="off"></label>
      <div class="lic-mobile"><select aria-label="ライセンスの分野">${menu.map(g=>`<option value="${g.key}">${g.title}</option>`).join('')}</select>${I('chevron-down',15)}</div>
      <div><select aria-label="ライセンスの並び順" class="lic-order"><option value="no">番号順</option><option value="title">名前順</option><option value="easy">難易度が低い順</option><option value="hard">難易度が高い順</option></select>${I('chevron-down',15)}</div></div>
      <div class="lic-caption"><h3></h3><span role="status"></span><button data-all type="button">絞り込みを解除</button></div>
      <div class="lic-scroll" tabindex="0" role="region" aria-label="ライセンスの候補"></div>
      <p class="lic-explain">★は当サイト独自の5段階の目安です。料金は${checkedOn}確認時の一般料金例です。最新の条件は各実施機関でご確認ください。</p>
    </section></div>
    <div class="lic-bottom"><div class="lic-cart"><strong role="status"></strong><div></div><button type="button" data-clear>選択を解除</button></div>
    <div class="lic-buttons"><button type="button" data-manual>一覧にない場合は手入力</button><button type="button" class="secondary" data-cancel>キャンセル</button><button type="button" class="primary" data-confirm>${confirm}</button></div></div>`
  const $=s=>dialog.querySelector(s)
  const search=$('input[type=search]'),scroll=$('.lic-scroll'),mobile=$('.lic-mobile select')
  if(post)$('[data-manual]').remove()
  const remaining=post?catalog.length:single?1:Math.max(0,80-held.length)
  function cart(){
    const n=chosen.size
    $('.lic-cart strong').textContent=`${n}件選択中`
    $('.lic-cart div').innerHTML=[...chosen].map(no=>`<button type="button" data-undo="${no}" aria-label="${h(byNo(no).name)}を解除">${h(byNo(no).name)}${I('x',13)}</button>`).join('')
    $('[data-confirm]').disabled=(!n&&!post)||n>remaining
    $('[data-clear]').disabled=!n
    if(!post)$('[data-manual]').disabled=!single&&n>=remaining
    $('[data-field="chosen"] small').textContent=n
    if(n>remaining)$('.lic-cart strong').textContent=`追加できるのは${remaining}件までです`
  }
  function render(keep=false){
    const y=scroll.scrollTop
    const rows=matching(key,term,order,chosen)
    const all=matching('',term)
    for(const b of dialog.querySelectorAll('[data-field]')){
      const k=b.dataset.field
      b.setAttribute('aria-pressed',String(key===k))
      b.querySelector('small').textContent=k?all.filter(x=>x.key===k).length:all.length
    }
    mobile.value=key
    $('.lic-caption h3').textContent=menu.find(g=>g.key===key).title
    $('.lic-caption span').textContent=rows.length+'件'
    $('.lic-caption [data-all]').hidden=!key&&!term
    scroll.innerHTML=catalogTable(rows,owned,chosen,single)
    scroll.scrollTop=keep?y:0
    cart()
  }
  function choose(k){
    key=k
    if(key==='chosen'){search.value=term=''}
    render()
  }
  function finish(names){
    dialog.close()
    if(names)onPick(names)
  }
  function escape(){if(dialog.open)dialog.close()}
  dialog.addEventListener('close',()=>{window.removeEventListener('hashchange',escape);dialog.remove()},{once:true})
  window.addEventListener('hashchange',escape)
  search.oninput=()=>{term=search.value;render()}
  mobile.onchange=()=>choose(mobile.value)
  $('.lic-order').onchange=e=>{order=e.target.value;render()}
  dialog.addEventListener('change',e=>{
    if(e.target.name!=='licOption')return
    if(single)chosen.clear()
    const no=Number(e.target.value)
    if(e.target.checked)chosen.add(no)
    else chosen.delete(no)
    if(key==='chosen')render(true)
    else cart()
  })
  dialog.addEventListener('click',e=>{
    if(e.target.closest('a,input,select'))return
    const row=e.target.closest('[data-n]')
    if(row){row.querySelector('input').click();return}
    const b=e.target.closest('button')
    if(!b)return
    const a=b.dataset
    if('cancel' in a)finish()
    else if('field' in a)choose(a.field)
    else if('all' in a){term=search.value='';choose('')}
    else if('clear' in a){chosen.clear();render(true)}
    else if('undo' in a){chosen.delete(+a.undo);render(true)}
    else if('manual' in a)finish([...chosen].filter(()=>!single).map(no=>byNo(no).name).concat(''))
    else if('confirm' in a)finish([...chosen].map(no=>byNo(no).name))
  })
  document.body.append(dialog)
  render()
  dialog.showModal()
}

export const jobLicenseLink=k=>['certs','nice'].includes(k)?
  `<button type="button" class="pl-open" data-license-input="${k}" aria-haspopup="dialog">${I('badge-check',15)}${k==='certs'?'必須':'歓迎'}ライセンスを選ぶ</button>`:''
export function enableJobLicenses(){
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-license-input]')
    if(!button)return
    e.preventDefault()
    const input=button.closest('label')?.querySelector('input,textarea')
    if(!input||input.readOnly||input.disabled)return
    const selected=parseJobLicenses(input.value).rows
    pickLicenses({post:button.dataset.licenseInput==='certs'?'必須ライセンスを選択':'歓迎ライセンスを選択',selected,confirm:'入力欄に反映',onPick(names){
      input.value=replaceJobLicenses(input.value,names)
      input.dispatchEvent(new Event('input',{bubbles:true}))
      input.dispatchEvent(new Event('change',{bubbles:true}))
      input.focus()
    }})
  })
}
