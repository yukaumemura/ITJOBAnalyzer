import {icon} from './icons.js'
import {addressDigits,fields,birthText} from './engineer-model.js'

// School dates allow 2100. Employment dates end at 2099.
export const graduationMaxYear=fields.schools.outYear[3]
export function historyMonthValue(year,month,maxYear=2099){
 const digits=addressDigits(year)
 if(!/^\d{4}$/.test(digits)||Number(digits)<1900||Number(digits)>maxYear||
   !Number.isInteger(month)||month<1||month>12)return ''
 return digits+'-'+String(month).padStart(2,'0')
}

// Keep an old record with only a year or a month intact until the user
// confirms a full date or clears it. Never fill in an unknown month on save.
export function graduationParts(field){
 const [outYear='',month='']=(field.dataset.partial??field.value).split('-')
 return {outYear,outMonth:month?String(Number(month)):''}
}

export function birthValue(year,month,day,today){
 const ym=historyMonthValue(year,month,Number(today.slice(0,4)))
 if(!ym||ym>today.slice(0,7))return ''
 if(!day)return ym
 const limit=new Date(Date.UTC(Number(ym.slice(0,4)),month,0)).getUTCDate()
 const value=ym+'-'+String(day).padStart(2,'0')
 return Number.isInteger(+day)&&+day>=1&&+day<=limit&&value<=today?value:''
}

function openMonth(field,today){
 const birthday=field.name==='birth'
 const maxYear=Number((birthday?today:field.max).slice(0,4))
 const dialog=document.createElement('dialog')
 dialog.className='eg-month-picker'
 dialog.setAttribute('aria-label',field.getAttribute('aria-label')+'を選択')
 dialog.innerHTML=`<div class="eg-month-year">
   <button type="button" data-step="-1" aria-label="前年">${icon('chevron-left')}</button>
   <label><input aria-label="西暦年" type="text" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="西暦4桁" autofocus>年</label>
   <button type="button" data-step="1" aria-label="翌年">${icon('chevron-right')}</button>
 </div>
 <div role="alert" hidden>西暦4桁（1900〜${maxYear}年）で入力してください。</div>
 <div class="eg-month-grid" role="group" aria-label="月">
   ${Array.from({length:12},(_,i)=>`<button type="button" data-month="${i+1}">${i+1}月</button>`).join('')}
 </div>
 ${birthday?`<div class="eg-birth-detail">
   <label>日（任意）<select aria-label="生まれた日"><option value="">指定しない</option>${Array.from({length:31},(_,i)=>`<option value="${i+1}">${i+1}日</option>`).join('')}</select></label>
   <output aria-live="polite"></output>
 </div>`:''}
 <div class="eg-month-actions">
   <button type="button" data-clear>削除</button>
   <button type="button" data-now>今月</button>
   <button type="button" data-cancel>キャンセル</button>
   <button type="button" data-confirm>決定</button>
 </div>`
 const year=dialog.querySelector('input')
 const error=dialog.querySelector('[role=alert]')
 const date=dialog.querySelector('select')
 const result=dialog.querySelector('output')
 const yearMessage=error.textContent
 const months=dialog.querySelectorAll('[data-month]')
 let month
 function updateYear(){
   year.value=addressDigits(year.value).replace(/[^0-9]/g,'')
   const valid=!!historyMonthValue(year.value,month,maxYear)
   dialog.querySelector('[data-step="-1"]').disabled=!valid||year.value==='1900'
   dialog.querySelector('[data-step="1"]').disabled=!valid||Number(year.value)===maxYear
   year.removeAttribute('aria-invalid')
   error.hidden=true
   if(birthday){
     const ym=historyMonthValue(year.value,month,maxYear)
     for(const b of months)b.disabled=year.value===today.slice(0,4)&&Number(b.dataset.month)>Number(today.slice(5,7))
     for(const option of date.options)option.disabled=!!(ym&&option.value&&!birthValue(year.value,month,option.value,today))
     const value=birthValue(year.value,month,date.value,today)
     result.textContent=value?birthText(value):!ym?'西暦4桁を入力':ym>today.slice(0,7)?'月を選び直してください':'日を選び直してください'
     date.removeAttribute('aria-invalid')
   }
 }
 function setMonth(value){
   month=value
   for(const b of months)b.setAttribute('aria-pressed',Number(b.dataset.month)===value)
 }
 function selectDate(date){
   year.value=date.slice(0,4)
   setMonth(Number(date.slice(5,7)))
   updateYear()
 }
 function commit(value){
   dialog.close()
   if(field.dataset.partial){
     delete field.dataset.partial
     field.readOnly=false
     field.type='month'
   }else if(field.value===value)return
   field.value=value
   if(birthday)field.parentElement.querySelector('[data-birth-value]').textContent=birthText(value)||'年月を選択'
   field.dispatchEvent(new Event('input',{bubbles:true}))
   field.dispatchEvent(new Event('change',{bubbles:true}))
 }
 function confirm(){
   const value=historyMonthValue(year.value,month,maxYear)
   if(birthday&&value){
     const selected=birthValue(year.value,month,date.value,today)
     if(selected)return commit(selected)
     error.hidden=false
     if(value>today.slice(0,7)){
       error.textContent='今月以前の月を選択してください。'
       year.focus()
     }else{
       error.textContent='有効な日を選ぶか「指定しない」にしてください。'
       date.setAttribute('aria-invalid','true')
       date.focus()
     }
     return
   }
   if(value)return commit(value)
   error.textContent=yearMessage
   year.setAttribute('aria-invalid','true')
   error.hidden=false
   year.focus()
   year.select()
 }
 if(birthday){
   date.value=String(Number(field.value.slice(8))||'')
   date.onchange=updateYear
 }
 year.oninput=e=>{if(!e.isComposing)updateYear()}
 year.oncompositionend=updateYear
 year.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing){e.preventDefault();confirm()}
 }
 dialog.onclick=e=>{
   if(e.target===dialog){
     const r=dialog.getBoundingClientRect()
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
     return
   }
   const b=e.target.closest('button')
   if(!b)return
   const data=b.dataset
   if(data.step){year.value=String(Number(year.value)+Number(data.step));updateYear()}
   else if(data.month){setMonth(Number(data.month));updateYear()}
   else if('now' in data)selectDate(today)
   else if('clear' in data)commit('')
   else if('cancel' in data)dialog.close()
   else if('confirm' in data)confirm()
 }

 // The table clips overflowing cells. Place the dialog in the top layer, anchored
 // to the row, and keep it reachable when the on-screen keyboard opens.
 const anchor=field.parentElement
 const viewport=window.visualViewport
 function position(){
   const r=anchor.getBoundingClientRect()
   const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0
   const right=x+(viewport?.width||innerWidth)-8,bottom=y+(viewport?.height||innerHeight)-8
   dialog.style.maxHeight=(bottom-y-8)+'px'
   const height=dialog.offsetHeight
   const top=r.bottom+5+height<=bottom?r.bottom+5:r.top-height-5
   dialog.style.left=Math.max(x+8,Math.min(r.left,right-dialog.offsetWidth))+'px'
   dialog.style.top=Math.max(y+8,Math.min(top,bottom-height))+'px'
 }
 if(field.dataset.partial){
   const {outYear,outMonth}=graduationParts(field)
   selectDate((outYear||today.slice(0,4))+'-'+(outMonth||today.slice(5,7)))
 }else selectDate(field.value||today)
 document.body.append(dialog)
 if(anchor.getBoundingClientRect().bottom+310>innerHeight)anchor.scrollIntoView({block:'center',behavior:'instant'})
 dialog.showModal()
 position()
 year.select()
 const observer=new ResizeObserver(position)
 observer.observe(dialog)
 window.addEventListener('scroll',position,true)
 window.addEventListener('resize',position)
 viewport?.addEventListener('resize',position)
 viewport?.addEventListener('scroll',position)
 dialog.onclose=()=>{
   observer.disconnect()
   window.removeEventListener('scroll',position,true)
   window.removeEventListener('resize',position)
   viewport?.removeEventListener('resize',position)
   viewport?.removeEventListener('scroll',position)
   dialog.remove()
 }
}

export function bindHistoryMonths(view,today){
 const selector='.eg-history-card input[type="month"],.eg-history-card input[data-partial]'
 // Delegate so additional schools, employers and renumbered rows work identically.
 function open(event){
   const trigger=event.target.closest(selector+',.eg-month-open,[data-birth-open]')
   if(!trigger)return
   event.preventDefault()
   const field=trigger.hasAttribute('data-birth-open')?trigger.nextElementSibling:
     trigger.matches('input')?trigger:trigger.previousElementSibling
   openMonth(field,today)
 }
 view.addEventListener?.('click',open)
 view.addEventListener?.('keydown',e=>{
   if(e.target.matches(selector)&&
     (e.key==='Enter'||e.key===' '||e.key==='F4'||(e.key==='ArrowDown'&&e.altKey)))open(e)
 })
}
