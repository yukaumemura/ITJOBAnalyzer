import {leaveUI} from './calendar-leave.js'
import {announcedThrough} from './jp-holidays.js'
import {icon as I} from './icons.js'
import {railFields,bindRail} from './calendar-rail.js'
import {monthShift} from './portal-model.js'
import {dateLabel,weekday,timeLabel,supplies,priorities,priorityOf,supplyLabel,orderProblem,periodProblem,historyRows,byTime,startOf,meetingKinds,meetingStates,isDispatch,meetingPreset} from './calendar-model.js'
import {safe as h} from './locations.js'
import {participationFields,engineerFields,bindDispatch,onlineTool,attendanceLabel} from './dispatch-form.js'

const options=(rows,v)=>Object.entries(rows).map(([k,name])=>`<option value="${k}" ${k===v?'selected':''}>${name}</option>`).join('')
const field=(e,k,name,type='text',max=180)=>`<label class="sc-field"><span>${name}</span><input type="${type}" name="${k}" aria-label="${name}" value="${h(e[k])}" maxlength="${max}" ${k==='title'?'required':''}></label>`
const railNote=e=>e.railCompany||e.railLine||e.railStation?`<small>最寄り　${h([e.railCompany,e.railLine,e.railStation].filter(Boolean).join(' ／ '))}</small>`:''
const priorityBadge=e=>`<span class="sc-badge" data-priority="${priorityOf(e)}">優先度 ${priorities[priorityOf(e)]}</span>`
const pickField=(key,label,items,value)=>`<label class="sc-field"><span>${label}</span><select required aria-label="${label}" name="${key}">${options(Object.fromEntries(items.map(x=>[x,x])),value)}</select></label>`
function dispatchFields(e,offers,members){
 const linked=offers.find(o=>o.id===e.linkedOffer)
 return `<input type="hidden" name="category" value="dispatch">
 <div class="sc-fields sc-dispatch-fields">
  <label class="sc-field sc-link-offer"><span>関連オファー</span><select aria-label="関連オファー" name="linkedOffer">
    <option value="">指定なし</option>${e.linkedOffer&&!linked?`<option value="${h(e.linkedOffer)}" selected>以前の関連オファー</option>`:''}
    ${offers.map(o=>`<option value="${h(o.id)}" ${e.linkedOffer===o.id?'selected':''}>${h([o.date,o.details.title,o.details.client].join(' ／ '))}</option>`).join('')}
  </select></label>
  ${pickField('meetingKind','面談の種類',meetingKinds,e.meetingKind)}
  ${pickField('meetingState','実施状況',meetingStates,e.meetingState)}
  ${field(e,'project','案件名')}${field(e,'salesRep','担当営業')}
  ${participationFields(e,field(e,'venue','会場'))}
  ${engineerFields(e,members)}
 </div><small>自分のカレンダーに保存します。先方への通知やオファーの日程変更は行いません。</small>`
}
export function scheduleForm(e,offers=[],members,history=[]){
 return `<div class="sc-form">
  <p>${isDispatch(e)?'派遣面談・打ち合わせ情報':'通常予定'} <small>日本時間</small></p>
  ${isDispatch(e)?dispatchFields(e,offers,members):''}
  <div class="sc-fields">
   ${field(e,'title','予定名','text',80)}
   <label class="sc-field sc-date"><span>日付</span><input aria-label="日付" type="date" name="date" required min="2000-01-01" max="2099-12-31" value="${h(e.date)}"><output aria-live="polite" aria-label="曜日">${weekday(e.date)}</output></label>
   ${field(e,'meetTime','集合時間','time')}${field(e,'meetPlace','集合場所')}
   ${railFields(e,history)}
   ${field(e,'time','開始予定時刻','time')}${field(e,'endTime','終了予定時刻','time')}
   ${field(e,'companion','同行者')}${field(e,'destination','行き先')}
   ${field(e,'contactName','行き先担当者名')}${field(e,'resultPlan','結果公開予定','text',120)}
   <label class="sc-field"><span>優先順位</span><select name="priority" aria-label="優先順位">${options(priorities,priorityOf(e))}</select></label>
   <small>予定名と日付は必須です。時刻をすべて空欄にすると終日になります。</small>
  </div>
  <fieldset><legend>持ち物</legend><div class="sc-items">${supplies.map(item=>`<label><input name="supplies" type="checkbox" value="${item}" ${e.supplies?.includes(item)?'checked':''}>${item}</label>`).join('')}
   <input type="text" aria-label="その他の持ち物" name="otherSupply" maxlength="120" value="${h(e.otherSupply)}" placeholder="その他の持ち物"></div>
  </fieldset>
  <label class="sc-field sc-memo"><span>備考</span><textarea aria-label="備考" maxlength="500" name="note" rows="2">${h(e.note)}</textarea></label>
 </div>`
}
export function scheduleUI({state,events,btn,editForm,save,render,workBtn}){
 let day='',filters={},mode='calendar',originDay='',showHits=false
 function clearFilters(){
   if(originDay)day=originDay
   filters={}
   originDay=''
   showHits=false
 }
 const button=(k,label,id='',style='secondary',icon)=>btn('pl-'+k,label,id,style,icon)
 const leave=leaveUI({state,button,editForm,selectDay(date){clearFilters();day=date},render:()=>render(mode,{keepMenu:true})})
 const offers=()=>state().planning.intros||[]
 const meetings=()=>mode==='dispatchHistory'
 const registered=()=>all().filter(e=>isDispatch(e)===meetings())
 const all=()=>state().planning.calendar
 const editTitle=e=>button('event',e.title,e.id,'pt-text sc-name')
 const remove=e=>button('delete','削除',e.id,'sc-delete')
 function editor(item,dispatch=false,offer){
   const w=state(),date=day||w.today
   const preset=o=>meetingPreset(o,w.me,w.planning.members?.find(x=>x.id===o.person)?.name,date)
   const record=item||(offer?preset(offer):dispatch?{date,category:'dispatch'}:{date})
   const meeting=isDispatch(record)
   const label=meeting?(item?'派遣面談・打ち合わせを編集':'派遣面談打ち合わせ登録'):(item?'予定を編集':'通常予定登録')
   const form=editForm(label,scheduleForm(record,offers(),w.planning.freeFarm,all()),'calendarSave',item?.id||'',item?'更新する':'登録する',d=>{
     if(!item)clearFilters()
     day=d.date
     if(mode!=='calendar'&&meeting!==meetings())location.hash=meeting?'dispatchHistory':'calendarHistory'
   })
   bindRail(form,all())
   const input=form.elements.namedItem('date')
   input.oninput=()=>{form.querySelector('output').textContent=weekday(input.value)}
   if(meeting)bindDispatch(form,offers(),w.planning.freeFarm,w.me.desk==='engineer')
   if(meeting&&!item){
     // Fill only untouched fields, including when switching to another offer.
     let previous=offer?preset(offer):{date,meetingState:meetingStates[0],meetingKind:meetingKinds[0]}
     form.elements.namedItem('linkedOffer').onchange=ev=>{
       const selected=offers().find(o=>o.id===ev.target.value)
       const values=selected?preset(selected):{date,meetingState:meetingStates[0],meetingKind:meetingKinds[0]}
       for(const key of new Set([...Object.keys(previous),...Object.keys(values)])){
         const el=form.elements.namedItem(key)
         if(!el||el.readOnly||['category','linkedOffer'].includes(key))continue
         if(!el.value||el.value===previous[key])el.value=values[key]||''
       }
       previous=values
       input.oninput()
     }
   }
   form.addEventListener('submit',e=>{
     const text=orderProblem(Object.fromEntries(new FormData(form)))
     if(text){
       e.preventDefault()
       e.stopImmediatePropagation()
       const error=form.querySelector('.pt-error')
       error.textContent=text
       error.scrollIntoView({block:'nearest'})
     }
   },true)
   if(!meeting)form.querySelector('[name=title]').focus({preventScroll:true})
 }
 function eventDetails(e){
   const mine=e.kind==='個人'
   const info=mine?[[ '面談の種類',e.meetingKind],['実施状況',e.meetingState],['案件名',e.project],['参加方法',e.attendance],['訪問先企業名',e.visitCompany],['利用ツール',onlineTool(e)],['会場',e.venue],['エンジニア名',e.engineerName],['担当営業',e.salesRep],['集合場所',e.meetPlace],['鉄道会社名',e.railCompany],['路線名',e.railLine],['最寄り駅名',e.railStation],['同行者',e.companion],['行き先',e.destination],['行き先担当者',e.contactName],
     ['持ち物',supplyLabel(e)],['結果公開予定',e.resultPlan],['備考',e.note]]:[['詳細',e.note]]
   const action=e.offer?button('open','求人詳細・日程を開く',e.offer):e.review?button('member','確認記録を開く',e.review):e.tab?workBtn('関連する記録を開く',e.tab,e.id):mine?button('event','編集',e.id)+remove(e):''
   return `<article class="sc-detail"><div class="pt-row"><strong>${h(e.title)}</strong>${mine?priorityBadge(e):`<span class="pt-tag">${h(e.kind)}</span>`}</div>
    <time>${h(timeLabel(e))}</time><dl>${info.filter(([,v])=>v).map(([k,v])=>`<div><dt>${k}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>
    <div class="pt-actions">${action}${e.linkedOffer&&offers().some(o=>o.id===e.linkedOffer)?button('open','関連オファー',e.linkedOffer):''}</div></article>`
 }
 function sidebarSearch(history){
   const wide=typeof window==='undefined'||window.matchMedia('(min-width:941px)').matches
   const placeholder=meetings()?'予定名・企業名・駅名など':history?'予定名・駅名・行き先など':'予定名・駅名・路線名など'
   const choose=(name,label,values,value=filters[name])=>`<label><span>${label}</span><select name="${name}" aria-label="${label}">${options(values,value)}</select></label>`
   const date=(k,name)=>`<label class="sc-bound"><span>${name}</span><input type="date" name="${k}" aria-label="対象${name}" min="2000-01-01" max="2099-12-31" value="${h(filters[k])}"></label>`
   return `<details class="sc-plan-filter" ${wide?'open':''}>
    <summary>${I('search',16)}予定検索${I('chevron-down',16)}</summary>
    <form class="sc-search-form" aria-label="予定検索">
     <input type="search" name="keyword" aria-label="${history?'予定を検索':'予定のキーワード'}" placeholder="${placeholder}" value="${h(filters.query)}">
     ${!history||meetings()?choose('state','実施状況',{'':'すべて',...Object.fromEntries(meetingStates.map(x=>[x,x]))}):''}
     <fieldset><legend>対象期間</legend>
      ${choose('range','期間の指定',{'':'すべて',future:'今日以降',past:'過去の予定',dates:'日付指定'},filters.from||filters.to?'dates':filters.range)}
      ${date('from','開始日')}${date('to','終了日')}
      <p class="sc-search-error" role="alert"></p></fieldset>
     ${choose('priority','優先順位',{'':'すべて',...priorities})}
     ${choose('sort','並び順',{oldest:'日付の古い順',date:'日付の新しい順',priority:'優先順位の高い順'},filters.sort||(history?'date':'oldest'))}
     <div class="sc-find-actions"><button type="button" data-pt="pl-clear">リセット</button><button type="submit">${I('search',16)}検索</button></div>
    </form>
   </details>`
 }
 function monthHits(rows){
   return `<details class="card sc-hits" ${showHits?'open':''}>
     <summary>検索結果　${rows.length}件 <span>${({oldest:'日付の古い順',date:'日付の新しい順',priority:'優先順位の高い順'})[filters.sort]}</span></summary>
     <div class="sc-hit-list">${rows.map(e=>`<button type="button" data-pt="pl-day" data-id="${h(e.date)}">
       <time>${dateLabel(e.date)}　${h(startOf(e)||'終日')}</time>
       <span>${h(e.title)}${railNote(e)}</span>
       ${e.kind==='個人'?priorityBadge(e):`<span class="pt-tag">${h(e.kind)}</span>`}
       ${I('chevron-right',16)}</button>`).join('')||'<p class="pt-empty">条件に合う予定はありません。</p>'}</div>
   </details>`
 }
 function monthView(){
   const today=state().today
   day||=today
   const month=day.slice(0,7),m=Number(month.slice(5)),year=month.slice(0,4)
   const offset=new Date(month+'-01T00:00Z').getUTCDay(),last=new Date(Date.UTC(+year,m,0)).getUTCDate()
   const matches=originDay?historyRows(events(),today,filters):null
   const list=(matches?[...matches]:events()).sort(byTime),dates=new Map()
   for(const item of list){
     if(!dates.has(item.date))dates.set(item.date,[])
     dates.get(item.date).push(item)
   }
   const selected=dates.get(day)||[],next=list.filter(x=>x.date>day).slice(0,5)
   const marks=leave.month(year),selectedDetails=marks(day).details+selected.map(eventDetails).join('')
   const cell=i=>{
     const date=month+'-'+String(i).padStart(2,'0'),items=dates.get(date)||[]
     const special=marks(date)
     const text=h(dateLabel(date)+'　予定'+items.length+'件'+(special.text?'　'+special.text:''))
     return `<div class="sc-day ${special.national?'lv-holiday':''} ${date===today?'sc-today':''} ${date===day?'sc-selected':''}">
      <button type="button" class="sc-date-open" data-pt="pl-day" data-id="${date}" aria-label="${text}" aria-pressed="${date===day}">
       <b>${i}<span class="sc-dow">（${weekday(date)[0]}）</span></b>${items.length?`<small>${items.length}件</small>`:''}</button>
      ${special.chips}
      ${items.slice(0,2).map(e=>{
       const mine=e.kind==='個人'
       const name=[startOf(e),e.title].filter(Boolean).join(' ')
       return `<button type="button" class="sc-chip${isDispatch(e)?' sc-visit':''}" data-priority="${mine?priorityOf(e):'work'}" data-pt="pl-${mine?'event':'day'}" data-id="${h(mine?e.id:date)}" title="${h(name)}">${isDispatch(e)?'面談 · ':''}${h(name)}</button>`
      }).join('')}
      ${items.length>2?button('day','ほか'+(items.length-2)+'件',date,'sc-more'):''}
     </div>`
   }
   const controls=(month>'2000-01'?button('month','前月',monthShift(month,-1)+'-01','secondary','chevron-left'):'')+button('month','今月',today)+(month<'2099-12'?button('month','翌月',monthShift(month,1)+'-01','secondary','chevron-right'):'')
   return `${leave.panel()}${matches?monthHits(matches):''}<section class="card sc-month"><div class="pt-row"><h2>${year}年 ${m}月</h2><div class="pt-actions">${controls}</div></div>
    <div class="sc-grid" style="--sc-weeks:${Math.ceil((offset+last)/7)}">${Array.from('日月火水木金土',s=>`<strong>${s}</strong>`).join('')}${'<i></i>'.repeat(offset)}${Array.from({length:last},(_,i)=>cell(i+1)).join('')}${'<i></i>'.repeat((7-(offset+last)%7)%7)}</div>
    <div class="sc-key"><span>日付を選ぶと下に詳細を表示します。<a href="https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" target="_blank" rel="noopener noreferrer">祝日・休日（内閣府）</a>${+year>announcedThrough?'　この年の祝日は予測です。':''}</span><span class="lv-key"><span data-mark="national">祝日</span><span data-mark="provider">派遣元休</span><span data-mark="client">派遣先休</span><span data-mark="pending">申請中</span><span data-mark="approved">承認・記録</span></span><div>${Object.keys(priorities).map(priority=>priorityBadge({priority})).join('')}<span class="sc-badge" data-priority="work">業務・面談</span></div></div>
   </section>
   <div class="sc-lower"><section class="card pt-panel sc-selection"><div class="pt-row"><h2>${dateLabel(day)}の予定</h2><div class="pt-actions lv-actions">${leave.dayTools()}${button('event','この日に登録','','secondary','plus')}</div></div>
    ${selectedDetails||'<p class="pt-empty">この日の予定はありません。</p>'}</section>
    <section class="card pt-panel"><h2>翌日以降の予定</h2>${next.map(e=>button('day',dateLabel(e.date).slice(5)+'　'+[startOf(e),e.title].filter(Boolean).join(' '),e.date,'sc-next')).join('')||'<p class="pt-empty">予定はありません。</p>'}</section>
   </div>`
 }
 function results(){
   const records=registered(),rows=historyRows(records,state().today,filters)
   if(!rows.length)return `<p class="pt-empty">${records.length?'条件に合う予定はありません。':meetings()?'派遣面談の記録はありません。「派遣面談打ち合わせ」から登録できます。':'通常予定はありません。「通常予定登録」から追加できます。'}</p>`
   return `<div class="sc-history-list"><table><caption>該当する予定 ${rows.length}件</caption>
    <thead><tr>${['日付・時刻','予定名',meetings()?'参加方法・会場／集合場所':'集合場所・行き先','優先順位','操作'].map(x=>'<th scope="col">'+x+'</th>').join('')}</tr></thead>
    <tbody>${rows.map(e=>`<tr><td><strong>${dateLabel(e.date)}</strong><small>${h(timeLabel(e))}</small></td>
     <th scope="row">${editTitle(e)}${isDispatch(e)?`<small>${h(e.meetingKind)} · ${h(e.meetingState)}</small>${e.project?'<small>'+h(e.project)+'</small>':''}${e.engineerName?'<small>'+h(e.engineerName)+'</small>':''}`:''}${e.updatedAt?`<small>更新 ${h(e.updatedAt)}</small>`:''}</th>
     <td>${isDispatch(e)?`${h(attendanceLabel(e)||'未定')}${e.meetPlace?'<small>集合　'+h(e.meetPlace)+'</small>':''}${e.destination?'<small>行き先　'+h(e.destination)+'</small>':''}`:`${h(e.meetPlace||'—')}<small>行き先　${h(e.destination||'—')}</small>`}${railNote(e)}</td>
     <td><select aria-label="${h(e.title)}の優先順位" title="${dateLabel(e.date)} ${h(e.title)}の優先順位" data-priority="${priorityOf(e)}" data-sc-rank="${h(e.id)}">${options(priorities,priorityOf(e))}</select></td>
     <td><div class="pt-actions">${button('event','編集',e.id,'secondary','file-text')+remove(e)}</div></td></tr>`).join('')}</tbody></table></div>`
 }
 function historyView(){
   return `<section class="card pt-panel sc-history"><div class="sc-results" aria-live="polite">${results()}</div></section>`
 }
 function menu(){
   const link=(id,title,icon)=>`<a href="#${id}" ${mode===id?'aria-current="page"':''}>${I(icon,17)}<span>${title}</span></a>`
   return button('event','通常予定登録','','pt-text','plus')+
     button('dispatch','派遣面談打ち合わせ','','pt-text','calendar-days')+
     button('offerList','オファー確認','','pt-text','briefcase-business')+
     link('calendarHistory','予定履歴','clock-3')+
     link('dispatchHistory','派遣面談打ち合わせ履歴','file-text')+
     sidebarSearch(mode!=='calendar')
 }
 function page(view,{waiting=0}={}){
   const next=view===true?'calendarHistory':view||'calendar'
   if(mode!==next)clearFilters()
   mode=next
   const history=mode!=='calendar'
   const caption=meetings()?'登録した派遣面談・打ち合わせの予定名を選ぶと、日時や実施状況を更新できます。':history?'登録した通常予定を検索し、予定名から内容を修正できます。':'日付を選んで予定や勤怠を登録できます。'
   return `<div class="sc-page sc-main">
     <div class="pt-row sc-heading">
       <p>${caption}</p>
       <div class="pt-actions">
        ${history?'':leave.tools()}
        ${waiting?button('todo','要回答 '+waiting+'件'):''}
        <button type="button" class="secondary" data-open-search>${I('search',16)}予定検索</button>
        ${button(meetings()?'dispatch':'event',meetings()?'面談登録':'予定登録','','primary','plus')}
       </div>
     </div>
     ${history?historyView():monthView()}
    </div>`
 }
 function mount(root,rail){
   const form=root.querySelector('.sc-search-form')
   const error=form.querySelector('.sc-search-error')
   const list=root.querySelector('.sc-results')
   const field=name=>form.elements.namedItem(name)
   root.querySelector('[data-open-search]').onclick=()=>{
     rail.show()
     form.closest('details').open=true
     field('keyword').focus({preventScroll:true})
     form.scrollIntoView({block:'nearest'})
   }
   const readFilters=()=>{
     const {from,to,sort,priority,keyword,range,state=''}=Object.fromEntries(new FormData(form))
     return {from,to,sort,priority,query:keyword,range:from||to?'dates':range,state}
   }
   // Keep live history filtering and the explicit search button on the same criteria.
   const updateHistory=()=>{
     if(!list||!form.checkValidity())return
     const next=readFilters()
     error.textContent=periodProblem(next)
     if(error.textContent)return
     filters=next
     list.innerHTML=results()
   }
   form.oninput=e=>{
     const name=e.target.name
     if(name==='from'||name==='to'){
       field('range').value=field('from').value||field('to').value?'dates':''
       error.textContent=''
     }
     if(name==='keyword')updateHistory()
   }
   form.onchange=e=>{
     const {name,value}=e.target
     if(name==='range'){
       if(value==='dates')field('from').focus()
       else field('from').value=field('to').value=''
       error.textContent=''
     }
     if(name!=='keyword')updateHistory()
   }
   form.onsubmit=e=>{
     e.preventDefault()
     const next=readFilters()
     error.textContent=periodProblem(next)
     if(error.textContent){field('to').focus();return}
     filters=next
     if(mode==='calendar'){
       originDay||=day||state().today
       const rows=historyRows(events(),state().today,filters)
       day=rows[0]?.date||filters.from||filters.to||originDay
       showHits=true
     }
     rail.hide()
     render()
     const result=root.querySelector('.sc-hits, .sc-results')
     result?.scrollIntoView({block:'nearest'})
   }
   if(!list)return
   list.onchange=async e=>{
     const el=e.target,id=el.dataset.scRank
     if(!id)return
     const old=all().find(x=>x.id===id)
     if(!old)return
     el.disabled=true
     await save({action:'calendarPriority',id,data:{priority:el.value}})
     if(el.isConnected){el.disabled=false;el.value=priorityOf(old)}
   }
 }
 function act(k,id){
   if(k.startsWith('lv-'))return leave.act(k.slice(3),id,day||state().today)
   const e=id&&all().find(x=>x.id===id)
   if(k==='dispatch')return editor(null,true)
   if(k==='clear'){clearFilters();render();return}
   if(k==='month'||k==='day'){
     showHits=false;day=id;render(mode,{keepMenu:true})
     if(k==='day')document.querySelector('.sc-selection')?.scrollIntoView({block:'nearest'})
     return
   }
   if(k==='event'&&(!id||e))return editor(e)
   if(k==='delete'&&e)return editForm('予定を削除',`<p>${dateLabel(e.date)}の「${h(e.title)}」を削除します。この操作は取り消せません。</p>`,'calendarDelete',id,'削除する')
 }
 return {page,menu,mount,act,editor,openRequest:leave.openRequest,selectDay(date){clearFilters();day=date},reset(){clearFilters();day='';leave.reset()}}
}
