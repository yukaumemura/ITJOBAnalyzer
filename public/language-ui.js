import {programming,languageById,letters,source39,languageSearch,techKey} from './programming-languages.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'
export function sourceNote(){
 return `<p class="pl-source">言語名の出典　<a href="${source39}" target="_blank" rel="noopener noreferrer">日本語版Wikipedia「プログラミング言語一覧」</a>（2026年11月26日版・A〜Z）　<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ja" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>　各執筆者の一覧から名称を整理し、別名を追加。求人統計は架空のサンプルです。</p>`
}
export function lettersBar(letter,attr,selected=[]){
 const active=new Set(selected.map(id=>languageById.get(id)?.letter))
 return `<div class="pl-alpha" role="group" aria-label="プログラミング言語の頭文字">${['',...letters].map(k=>`<button type="button" aria-pressed="${letter===k}" ${attr}="${k}" class="${active.has(k)?'pl-has':''}">${k||'すべて'}</button>`).join('')}</div>`
}
export const pickerLink=(kind='many')=>`<button type="button" class="pl-open" data-pl-pick="${kind}" aria-haspopup="dialog">${I('code-xml',15)}言語を選ぶ A〜Z</button>`
const normalizeList=text=>text.split(/[、,，\n]/).map(t=>t.trim()).filter(Boolean)
export function enableLanguageInputs(){
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-pl-pick]')
  if(!b)return
  const input=b.closest('label').querySelector('input,textarea,select')
  if(!input||input.disabled||input.readOnly)return
  e.preventDefault();e.stopPropagation()
  const single=b.dataset.plPick!=='many',isId=b.dataset.plPick==='id'
  let values=isId?[languageById.get(input.value)?.name].filter(Boolean):normalizeList(input.value)
  let letter='',term=''
  const dlg=document.createElement('dialog')
  dlg.className='pl-picker';dlg.setAttribute('aria-label','プログラミング言語を選択')
  dlg.innerHTML=`<div class="pl-pick-head"><div class="pl-line"><h2>プログラミング言語</h2><button type="button" aria-label="キャンセル" data-pl-dismiss>${I('x',21)}</button></div><input type="search" class="pl-query" placeholder="言語名・略称を検索" aria-label="言語名・略称を検索"><div class="pl-alphabet"></div></div><div class="pl-choices"></div><div class="pl-foot"><p role="status"></p><button type="button" class="secondary" data-pl-dismiss>キャンセル</button><button type="button" class="primary" data-pl-put>入力欄に反映</button></div>`
  document.body.append(dlg)
  const query=dlg.querySelector('input'),choices=dlg.querySelector('.pl-choices'),info=dlg.querySelector('[role=status]')
  const fill=keep=>{
   const y=keep?choices.scrollTop:0
   const list=languageSearch(term,letter)
   const ids=programming.filter(item=>values.some(s=>techKey(s)===techKey(item.name))).map(x=>x.id)
   dlg.querySelector('.pl-alphabet').innerHTML=lettersBar(letter,'data-pl-start',ids)
   choices.innerHTML=`<div class="pl-grid">${list.map(item=>`<button type="button" data-pl-id="${item.id}" aria-pressed="${ids.includes(item.id)}"><b>${ids.includes(item.id)?'✓':item.letter}</b>${h(item.name)}</button>`).join('')}</div>`+sourceNote()
   choices.scrollTop=y
   info.textContent=list.length+'件 ／ '+(single?values[0]||'1言語を選択':values.length+'項目を選択中')
  }
  query.oninput=()=>{term=query.value;letter='';fill()}
  dlg.onclick=ev=>{
    const control=ev.target.closest('button')
    if(!control)return
    const d=control.dataset
    if('plDismiss' in d)return dlg.close()
    if('plStart' in d){letter=d.plStart;query.value=term='';fill()}
    if(d.plId){
      const {name}=languageById.get(d.plId)
      values=single?[name]:values.some(v=>techKey(v)===techKey(name))?values.filter(v=>techKey(v)!==techKey(name)):[...values,name]
      fill(true)
      choices.querySelector('[data-pl-id="'+d.plId+'"]').focus({preventScroll:true})
    }
    if('plPut' in d){
      const value=isId?programming.find(x=>x.name===values[0])?.id:values.join('、')
      if(single&&!value){info.textContent='言語を選択してください。';return}
      if(input.maxLength>=0&&value.length>input.maxLength){info.textContent='入力上限は'+input.maxLength+'文字です。言語を減らしてください。';return}
      input.value=value
      input.dispatchEvent(new Event('input',{bubbles:true}))
      input.dispatchEvent(new Event('change',{bubbles:true}))
      dlg.close()
    }
  }
  dlg.onclose=()=>{dlg.remove();input.focus({preventScroll:true})}
  fill();dlg.showModal();query.focus()
 },true)
}
