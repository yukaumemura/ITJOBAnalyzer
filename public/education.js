import {courseFields,courseSections,maxCourses,samplePrograms} from './education-model.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'
import {tokyo} from './work-model.js'

const fact=(label,value)=>`<div><dt>${label}</dt><dd>${value&&value!=='未確認'?h(value):'<span class="ed-muted">未確認</span>'}</dd></div>`
const chip=(icon,text)=>`<span>${I(icon,15)}${h(text||'未確認')}</span>`
export function courseList(list=[],{first=false,sample=false,label='教育・研修制度',empty=false}={}){
  if(!list?.length&&!empty)return ''
  return `<section class="ed-list">
    <div class="ed-title">${I('book-open',19)}<h3>${h(label)}</h3><span>${list.length}件</span>${sample?'<small>サンプル</small>':''}</div>
    ${list.map((c,i)=>`<details class="ed-course" ${first&&i===0?'open':''}>
      <summary><span class="ed-stage">${h(!c.stage||c.stage==='未確認'?'区分未確認':c.stage)}</span><strong>${h(c.name)}</strong>
      <span class="ed-chips">${chip('clock-3',c.duration)}${chip('users','派遣社員 '+(c.dispatch||'未確認'))}</span>${I('chevron-down',18)}</summary>
      <div class="ed-body"><div class="ed-about"><b>研修内容・身につくスキル</b><p>${h(c.content||'未確認')}</p></div>
        <dl class="ed-facts">${courseFields.filter(([key])=>!['name','stage','content'].includes(key)).map(([key,label])=>fact(label,c[key])).join('')}</dl>
      </div></details>`).join('')||'<p class="ed-muted">研修の登録はありません。制度の有無は未確認です。</p>'}
  </section>`
}

function input(c,[key,label,type,limit,hint]){
  const value=c[key]||''
  const attrs=`data-ed-key="${key}" ${limit?'maxlength="'+limit+'"':''} ${hint?'placeholder="'+hint+'"':''}`
  const control=Array.isArray(type)
    ?`<select ${attrs}>${type.map(x=>`<option ${x===value?'selected':''}>${x}</option>`).join('')}</select>`
    :type==='area'?`<textarea rows="3" ${attrs}>${h(value)}</textarea>`
    :`<input type="${type}" ${attrs} value="${h(value)}" ${key==='name'?'required pattern=".*\\S.*"':''} ${type==='date'?'max="'+tokyo()+'"':''}>`
  return `<label class="${type==='area'?'ed-wide':''}"><span>${label}${key==='name'?' <em>必須</em>':''}</span>${control}</label>`
}
function editRow(c={},open=false){
  return `<details class="ed-row" ${open?'open':''}><summary>${I('chevron-down',17)}<strong>${h(c.name||'新しい研修')}</strong></summary>
    ${courseSections.map(([title,fields])=>`<div class="ed-section"><b>${title}</b><div class="ed-fields">${fields.map(f=>input(c,f)).join('')}</div></div>`).join('')}
    <button type="button" data-ed-remove>この研修を削除</button></details>`
}
export function editCourses(list=[]){
  return `<section class="ed-editor">
    <div class="ed-title">${I('book-open',19)}<h3>教育・研修制度</h3></div>
    <p class="ed-muted">研修名を押すと編集できます。空欄は「未確認」と表示します。個人情報や機密情報は入力しないでください。</p>
    <div data-ed-list>${list.map(c=>editRow(c)).join('')}</div>
    <div class="ed-actions"><button class="secondary" type="button" data-ed-add>${I('plus',16)}研修を追加</button>
    <span aria-live="polite" data-ed-count></span></div>
  </section>`
}
export function collectCourses(form){
  return [...form.querySelectorAll('.ed-row')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-ed-key]')].map(el=>[el.dataset.edKey,el.value.trim()])))
}
export function bindCourses(form){
  const root=form.querySelector('.ed-editor'),list=root.querySelector('[data-ed-list]'),add=root.querySelector('[data-ed-add]')
  function count(){
    const n=list.querySelectorAll('.ed-row').length
    root.querySelector('[data-ed-count]').textContent=`${n} / ${maxCourses} 件`
    add.disabled=n>=maxCourses
    for(const button of root.querySelectorAll('[data-ed-undo]'))button.disabled=add.disabled
  }
  add.onclick=()=>{
    if(add.disabled)return
    list.insertAdjacentHTML('beforeend',editRow({},true))
    list.lastElementChild.querySelector('input').focus()
    count()
  }
  list.addEventListener('input',ev=>{
    if(ev.target.dataset.edKey==='name')ev.target.closest('details').querySelector('strong').textContent=ev.target.value.trim()||'新しい研修'
  })
  list.addEventListener('invalid',ev=>{ev.target.closest('details').open=true},true)
  list.addEventListener('click',ev=>{
    const del=ev.target.closest('[data-ed-remove]')
    if(!del)return
    const row=del.closest('details'),undo=document.createElement('button')
    undo.type='button';undo.className='textBtn';undo.dataset.edUndo=''
    undo.textContent=`「${row.querySelector('strong').textContent}」の削除を取り消す`
    undo.onclick=()=>{undo.replaceWith(row);count();row.querySelector('summary').focus()}
    row.replaceWith(undo);count();undo.focus()
  })
  count()
}

export function mountCatalog(root,id,company,modal,toast){
  const url='/api/work?role=hr&board=education&org='+encodeURIComponent(id)
  let state
  async function request(change){
    const res=await fetch(url,{cache:'no-store',...change?{method:'POST',headers:{'Content-Type':'application/json','x-itja-request':'work'},body:JSON.stringify({...change,revision:state.revision})}:{}})
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error('ログイン状態をご確認ください。')
    const data=await res.json()
    if(!res.ok)throw Error(data.message||'研修情報を保存できませんでした。')
    return data
  }
  function render(){
    const sample=state.programs==null,programs=state.programs??samplePrograms(id)
    root.innerHTML=`<div class="ed-tools"><div><h2>企業共通の教育・研修制度</h2><p class="ed-muted">${sample?'架空の研修例です。':'このアカウントで保存した企業別のメモです。'}拠点や雇用形態によって対象が異なります。実際の受講条件は各求人の担当者にご確認ください。</p></div>
      ${state.member?'<button class="secondary" data-ed-edit>教育・研修制度を編集</button>':'<a class="secondary" href="#register">会員登録して編集</a>'}</div>
      ${courseList(programs,{first:true,sample,empty:true,label:'研修一覧'})}
      ${!sample?'<button class="textBtn" data-ed-reset>サンプルに戻す</button>':''}`
    function open(reset){
      modal(reset?'サンプルに戻す':'教育・研修制度の編集',`<form id="ed-catalog"><strong>${h(company)}</strong>
      ${reset?'<p>この企業の研修メモを削除し、サンプルに戻します。元に戻せません。</p>':
        '<p>この企業の分析画面だけに保存します。求人票とマイページの登録内容には反映されません。</p>'+editCourses(programs)}
      <p class="ed-error" role="alert"></p><div class="ed-actions"><button type="button" data-act="close" class="secondary">キャンセル</button>
      <button class="primary" type="submit">${reset?'サンプルに戻す':'研修を保存'}</button></div></form>`,!reset)
      const form=document.querySelector('#ed-catalog')
      if(!reset)bindCourses(form)
      const dialog=form.closest('dialog')
      dialog.scrollTop=0
      form.onsubmit=async ev=>{
        ev.preventDefault()
        const submit=form.querySelector('button[type=submit]'),msg=form.querySelector('[role=alert]')
        if(submit.disabled)return
        submit.disabled=true
        try{
          state=await request({action:reset?'resetPrograms':'savePrograms',data:reset?{}:{programs:collectCourses(form)}})
          if(!root.isConnected)return
          render()
          if(form.isConnected)dialog.close()
          toast(reset?'研修のサンプルに戻しました。':'この企業の研修を保存しました。')
        }catch(err){msg.textContent=err.message;msg.scrollIntoView({block:'nearest'})}
        finally{submit.disabled=false}
      }
    }
    if(state.member)root.querySelector('[data-ed-edit]').onclick=()=>open(false)
    if(!sample)root.querySelector('[data-ed-reset]').onclick=()=>open(true)
  }
  async function load(){
    root.textContent='研修情報を読み込んでいます…'
    try{
      state=await request()
      if(root.isConnected)render()
    }catch(err){
      root.innerHTML=`<p role="alert">${h(err.message)}</p><button class="secondary">再読み込み</button>`
      root.querySelector('button').onclick=load
    }
  }
  load()
}
