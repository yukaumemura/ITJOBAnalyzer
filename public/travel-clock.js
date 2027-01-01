import {icon} from './icons.js'

// The API stores elapsed hours and minutes, including journeys over a day.
// Only the native time control is limited to 00:00–23:59.
const pad=n=>String(n).padStart(2,'0')
export function durationText(hours,minutes){
 if((hours??'')===''&&(minutes??'')==='')return ''
 return pad(Number(hours||0))+':'+pad(Number(minutes||0))
}
export function durationCell(prefix,label,item){
 const text=durationText(item.hours,item.minutes),long=Number(item.hours)>=24
 const stored=key=>`<input type="hidden" name="${prefix}${key}" value="${(item[key]??'')===''?'':Number(item[key])}">`
 return `${stored('hours')}${stored('minutes')}<div class="eg-line input-group eg-travel-time">
   <input type="time" lang="ja" class="form-control" data-duration step="60" value="${long?'':text}" aria-label="${label}の片道移動時間" ${long?'hidden':''}>
   <time data-elapsed aria-hidden="true">${text||'--:--'}</time>
   <button type="button" class="eg-endpoint" data-eg="travelClock" aria-label="${label}の移動時間を選択" title="片道の移動時間を選択" aria-haspopup="dialog">${icon('clock-3',18)}</button>
 </div>`
}
export function syncDuration(row,item,label){
 const input=row.querySelector?.('[data-duration]')
 if(!input)return
 const text=durationText(item.hours,item.minutes),long=Number(item.hours)>=24
 const out=row.querySelector('[data-elapsed]')
 const button=row.querySelector('[data-eg="travelClock"]')
 input.hidden=long
 if(!input.validity.badInput&&input.value!==(long?'':text))input.value=long?'':text
 if(out.textContent!==(text||'--:--'))out.textContent=text||'--:--'
 input.setAttribute('aria-label',label+'の片道移動時間')
 button.setAttribute('aria-label',label+'の移動時間を選択'+(long?'（'+text+'）':''))
}
export function writeDuration(row,value,notify){
 const [hours,minutes]=value?value.split(':').map(Number):['','']
 for(const [k,v] of [['hours',hours],['minutes',minutes]]){
   const target=row.querySelector('[name$="-'+k+'"]')
   target.value=v
   notify({target})
 }
}
const hand=(angle,radius)=>`--angle:${angle}deg;--radius:${radius}%`
export function openTravelClock(button,modal,apply){
 const row=button.closest('tr')
 const read=k=>Number(row.querySelector('[name$="-'+k+'"]').value||0)
 const field=(part,title,max)=>`<label><input type="number" inputmode="numeric" required min="0" max="${max}" value="${pad(read(part))}" data-part="${part}" aria-label="移動時間（${title}）">${title}</label>`
 modal('片道の移動時間',`<form class="eg-clock">
   <div class="eg-clock-values">${field('hours','時間',168)}${field('minutes','分',59)}</div>
   <div class="eg-clock-face" role="group"></div>
   <p class="eg-clock-note">時計の数字を押すか、上の欄に直接入力できます。</p>
   <div class="eg-clock-actions"><button type="button" data-clear-time>クリア</button>
    <button type="button" data-act="close" class="secondary">キャンセル</button>
    <button class="primary" type="submit">設定</button></div>
 </form>`)
 const form=document.querySelector('#dialog .eg-clock')
 const face=form.querySelector('.eg-clock-face')
 const fields=Array.from(form.querySelectorAll('[data-part]'))
 const [hours,minutes]=fields
 let current=hours
 function paint(){
   const hour=current===hours,n=Number(current.value),inner=hour&&n>=12
   const angle=hour?n%12*30:n*6
   const radius=inner?25:41
   face.setAttribute('aria-label',hour?'時間を選択':'分を選択')
   fields.forEach(el=>el.closest('label').classList.toggle('active',el===current))
   const dots=Array.from({length:hour?24:12},(_,i)=>{
     const v=hour?i:i*5
     return `<button type="button" data-tick="${v}" aria-pressed="${n===v}" aria-label="${v}${hour?'時間':'分'}" style="${hand((i%12)*30,i>=12?25:41)}">${pad(v)}</button>`
   }).join('')
   face.innerHTML=`<i style="${hand(angle,radius)}" aria-hidden="true"></i>`+dots
   minutes.setCustomValidity(+hours.value===168&&+minutes.value>0?'移動時間は168時間以内で入力してください。':'')
 }
 for(const input of fields){
   input.onfocus=()=>{current=input;input.select();paint()}
   input.oninput=paint
   input.onblur=()=>{if(input.value!==''&&input.validity.valid)input.value=pad(+input.value)}
 }
 face.onclick=e=>{
   const tick=e.target.closest('[data-tick]')
   if(tick)current.value=pad(+tick.dataset.tick)
   else if(current===minutes&&e.detail){
     // Any point between the five-minute marks can select a single minute.
     const r=face.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
     if(Math.hypot(x,y)<r.width*.16)return
     minutes.value=pad((Math.round(Math.atan2(x,-y)*30/Math.PI)+60)%60)
   }else return
   if(current===hours){current=minutes;paint();face.querySelector('button[aria-pressed=true],button[data-tick="0"]')?.focus({preventScroll:true});return}
   else form.querySelector('button[type=submit]').focus({preventScroll:true})
   paint()
 }
 function finish(value){
   form.closest('dialog').close()
   if(row.isConnected)apply(row,value)
 }
 form.querySelector('[data-clear-time]').onclick=()=>finish('')
 form.onsubmit=e=>{e.preventDefault();finish(durationText(hours.value,minutes.value))}
 paint()
}
