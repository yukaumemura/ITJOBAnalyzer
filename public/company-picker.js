import {companySelection} from './company-selection.js'
import {icon as I} from './icons.js'
import {safe as h} from './locations.js'
import {fmt} from './model.js'
import {searchable,isToyota} from './status-model.js'
import {browseCompanies,indexCompany,kanaKeys,letters} from './company-index.js'
import {listingText,filterChoices,inMarket} from './stock-markets.js'

const optionName=v=>v==='上場'?'上場企業すべて':v
const marketGroup=(title,list)=>`<optgroup label="${title}">${list.map(v=>`<option value="${v}">${optionName(v)}</option>`).join('')}</optgroup>`
const ownerLabel=t=>t==='provider'?'派遣元':'派遣先'
const navButton=(k,label=k)=>`<button type="button" data-initial="${k}" aria-pressed="false"><span>${label}</span><small></small></button>`
export function openCompanyPicker({modal,rows,selected,market,scope,apply,warning,view='status'}){
 const entries=rows.map(indexCompany)
 const choices=new Map(entries.map(v=>[v.id,v]))
 const chosen=new Set((selected?[selected]:scope?.explicit?scope.ids:[]).filter(id=>choices.has(id)))
 const submitLabel=view==='compare'?'この条件で比較':view==='jobs'?'この条件で検索':'この条件で集計'
 let key=scope?.key||'',visible=[],showPicks=false
 const bar=`<div class="ci-controls"><label class="ci-query">${I('search',18)}<input id="st-query" maxlength="100" type="search" placeholder="企業名・旧社名・工場・法人番号・証券コード" aria-label="企業名を入力" autocomplete="off"></label>
  <label class="ci-market"><span>上場市場</span><select aria-label="上場市場の種類" id="ci-exchange">
  <option value="">すべての市場</option><option value="上場">上場企業すべて</option>
  ${marketGroup('東京証券取引所',filterChoices.slice(1,4))}${marketGroup('地方市場',filterChoices.slice(4,7))}
  ${marketGroup('その他',filterChoices.slice(7))}</select>${I('chevron-down',16)}</label></div>`
 modal('企業名を検索',`<div class="ci-root">
   <div class="ci-middle">
    <div class="ci-index" aria-label="頭文字から探す" role="group">
     ${navButton('','すべての企業')}
     <p>五十音</p><div class="ci-kana">${kanaKeys.map(k=>navButton(k)).join('')}</div>
     <p>英字</p><div class="ci-letters">${letters.map(k=>navButton(k)).join('')}</div>
     ${entries.some(v=>v.keys.includes('その他'))?navButton('その他'):''}
    </div>
    <div class="ci-main">${bar}
     <div class="ci-info"><span id="ci-total" role="status"></span><span class="ci-guide">${warning?'登録市場の取得に失敗したためサンプルを表示中です。':'複数選択可。チェックした企業を優先します。'}</span><button type="button" id="ci-bulk"></button></div>
     <div class="ci-options" id="st-options" role="group" aria-label="企業の候補"></div>
    </div>
   </div>
   <div class="ci-selection"><button type="button" id="ci-picked" aria-pressed="false"></button><span id="ci-current"></span><button type="button" id="ci-all">選択を解除</button></div>
   <div class="ci-foot"><button type="button" id="ci-reset">${I('rotate-ccw',16)}リセット</button>
    <span id="ci-n" role="status"></span><button type="button" class="primary" id="ci-apply">${I('search',17)}この条件で集計</button>
   </div></div>`,true)
 const dialog=document.querySelector('#dialog')
 dialog.classList.add('ci-dialog')
 dialog.scrollTop=0
 const $=selector=>dialog.querySelector(selector)
 const query=$('#st-query'),exchange=$('#ci-exchange'),list=$('#st-options')
 exchange.value=filterChoices.includes(market||scope?.market)?market||scope.market:''
 query.value=scope?.word||''
 const buttons=[...dialog.querySelectorAll('[data-initial]')]
 const sample=()=>visible.filter(v=>!v.privateOnly)
 function summary(){
   const items=[...chosen].map(id=>choices.get(id))
   const candidates=sample()
   const noCompare=view==='compare'&&!items.length&&!key&&!query.value.trim()&&!exchange.value
   const target=items.length?items:noCompare?[]:candidates
   const current=$('#ci-current'),picked=$('#ci-picked'),bulk=$('#ci-bulk')
   picked.textContent=showPicks?'候補に戻る':'選択中 '+items.length+'社'
   picked.title=showPicks?'会社の一覧に戻る':'選択した企業だけを表示'
   picked.setAttribute('aria-pressed',String(showPicks))
   picked.disabled=!items.length
   const names=items.map(v=>v.text.replace('株式会社',''))
   current.textContent=items.length?names.slice(0,3).join('、')+(items.length>3?' ほか'+(items.length-3)+'社':''):
     noCompare?'比較する企業を選択してください':[exchange.value&&optionName(exchange.value),key,'候補全体 '+candidates.length+'社'].filter(Boolean).join(' ／ ')
   current.title=names.join('、')||current.textContent
   bulk.disabled=!candidates.length
   bulk.textContent=candidates.length&&candidates.every(v=>chosen.has(v.id))?'表示中を解除':'表示中を全選択'
   $('#ci-all').disabled=!items.length
   $('#ci-apply').disabled=!target.length&&!noCompare
   $('#ci-n').innerHTML=`該当求人 <b>${fmt(target.reduce((sum,v)=>sum+v.amount,0))}</b> 件`
   $('#ci-apply').innerHTML=I('search',17)+(noCompare?'比較を解除':submitLabel)
 }
 function render(){
   const market=exchange.value,word=query.value
   const match=browseCompanies(entries,{key,market,query:word})
   const {counts,total}=match
   if(!chosen.size)showPicks=false
   const results=showPicks?[...chosen].map(id=>choices.get(id)):match.results
   visible=results
   for(const btn of buttons){
     const k=btn.dataset.initial,count=k?counts[k]:total
     btn.setAttribute('aria-pressed',String(!showPicks&&key===k))
     btn.querySelector('small').textContent=String(count)
     btn.classList.toggle('ci-none',!count)
     btn.title=(k||'すべての企業')+'　'+count+'社'
   }
   const alpha=letters.includes(key)
   $('#ci-total').textContent=showPicks?'選択中 '+chosen.size+'社':(key?key+(alpha?'（英字索引）':'')+'　':'')+'候補 '+results.length+'社'
   let html='',last=''
   const normalized=searchable(word)
   for(const v of results){
     const section=key||v.keys[0]
     if(!showPicks&&!key&&section!==last){
       html+=`<h3>${section}<small>${counts[section]}社</small></h3>`
       last=section
     }
     const site=normalized&&v.sites?.find(s=>searchable(s).includes(normalized))
     const details=[(alpha||/[a-zA-Z]/.test(word))&&v.english,site&&'拠点　'+site,v.hint].filter(Boolean)
     html+=`<label class="ci-company">
       ${v.privateOnly?`<button class="ci-personal" type="button" data-profile="${h(v.id)}" aria-label="${h(v.text)}の登録情報を表示">${I('building-2',17)}</button>`:`<input type="checkbox" name="ci-firm" value="${h(v.id)}" ${chosen.has(v.id)?'checked':''}>`}
       <span class="ci-title"><strong>${h(v.text)}</strong>${v.type?`<i>マイページ・${ownerLabel(v.type)}</i>`:''}
        <small>${h(details.join(' ／ '))}</small></span>
       <span class="ci-chips">${(v.markets.length?v.markets:['未設定']).map(m=>`<span class="${inMarket([m],'上場')?'ci-listed':''}">${h(m)}</span>`).join('')}</span>
       <b>${v.privateOnly?'未連携':fmt(v.amount)+'件'}</b></label>`
   }
   if(!results.length){
     html=`<div class="ci-empty">${I('search',23)}<strong>一致する企業がありません</strong>${key&&total?`<button type="button" data-ci-expand>すべての頭文字から探す（${total}社）</button>`:'<span>キーワードや上場市場を変更してください。</span>'}</div>`
   }
   if(view==='status'&&!results.length&&!key&&!market&&isToyota(word))html=`<div class="st-message"><b>トヨタ自動車の実データは未登録です。</b><p>愛知県豊田市の架空企業で操作を試せます。</p><button type="button" class="textBtn" data-st="toyota">クロスレイヤーの例を見る ${I('chevron-right',15)}</button></div>`
   list.innerHTML=html
   list.scrollTop=0
   summary()
 }
 const chooseKey=k=>{showPicks=false;key=k;render()}
 buttons.forEach(btn=>btn.onclick=()=>chooseKey(btn.dataset.initial))
 list.onclick=e=>{
   if(e.target.closest('[data-ci-expand]'))chooseKey('')
   const item=choices.get(e.target.closest('[data-profile]')?.dataset.profile)
   if(item?.privateOnly){
     modal('マイページの登録企業',`<div class="ci-profile"><h3>${h(item.text)}</h3><p>${ownerLabel(item.type)}　／　${h(listingText(item.markets))}</p><p>この会社に紐づくサンプル求人はありません。上場市場はマイページの企業情報で編集できます。</p><a class="secondary" href="#${item.type}">企業のマイページへ</a></div>`)
     return
   }
 }
 list.onchange=e=>{
   const box=e.target
   if(box.name!=='ci-firm')return
   if(box.checked)chosen.add(box.value)
   else chosen.delete(box.value)
   if(showPicks){
     const pos=list.scrollTop
     render()
     list.scrollTop=pos
   }else summary()
 }
 query.oninput=()=>chooseKey(key)
 query.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing){
     e.preventDefault()
     const rows=list.querySelectorAll('input')
     if(rows.length===1)rows[0].click()
     else if(rows.length)rows[0].focus()
   }
 }
 exchange.onchange=()=>chooseKey(key)
 $('#ci-picked').onclick=()=>{showPicks=!showPicks;render()}
 $('#ci-bulk').onclick=()=>{
   const rows=sample(),full=rows.every(v=>chosen.has(v.id))
   for(const v of rows)full?chosen.delete(v.id):chosen.add(v.id)
   render()
 }
 $('#ci-all').onclick=()=>{chosen.clear();render()}
 $('#ci-reset').onclick=()=>{
   chosen.clear();query.value='';exchange.value='';chooseKey('')
   $('.ci-index').scrollTo(0,0)
 }
 $('#ci-apply').onclick=()=>apply(companySelection(chosen,visible,{key,word:query.value,market:exchange.value}))
 render()
 if(chosen.size)list.querySelector(':checked')?.closest('label').scrollIntoView({block:'nearest'})
 if(!matchMedia('(pointer: coarse)').matches)query.focus({preventScroll:true})
}
