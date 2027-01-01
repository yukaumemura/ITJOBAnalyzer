import {withWeekdays} from './weekday-view.js'
import {safe as h} from './locations.js'
import {dateLabel} from './calendar-model.js'
import {holidays,announcedThrough} from './jp-holidays.js'
import {leaveKinds,leaveUnits,punchLabel,leavePeriod,scopeName} from './leave-model.js'

const range=x=>dateLabel(x.start)+(x.start===x.end?'':' 〜 '+dateLabel(x.end))
const selected=(a,b)=>a===b?' checked':''
const radio=(name,items,current)=>items.map(([key,label])=>
  `<label><input type="radio" name="${name}" value="${h(key)}" required${selected(key,current)}><span>${h(label)}</span></label>`).join('')
const field=(name,title,type,value='',attrs='')=>`<label class="sc-field"><span>${title}</span><input type="${type}" name="${name}" value="${h(value)}" ${attrs}></label>`
const dates=x=>`<div class="sc-fields">
  ${field('start','開始日','date',x.start,'required min="2000-01-01" max="2099-12-31"')}
  ${field('end','終了日','date',x.start===x.end?'':x.end,'min="2000-01-01" max="2099-12-31"')}
  </div><small data-days-tip>1日だけの場合は終了日を空欄にしてください。連続する期間には土日・休日も含まれます。</small>`
const note=(name,label,value,required=false)=>`<label class="sc-field sc-memo"><span>${label}</span><textarea maxlength="300" rows="2" name="${name}" ${required?'required':''}>${h(value)}</textarea></label>`
const box=body=>'<div class="sc-form lv-form">'+body+'</div>'
const stamp=x=>[x.at+' 登録',x.reviewedAt&&x.reviewedAt+' '+x.reviewer,x.withdrawnAt&&x.withdrawnAt+' 取下げ'].filter(Boolean).join('　／　')
const scopeTitle=x=>scopeName[x.scope]+'指定休'
const leaveTitle=x=>x.kind==='出張'?'出張　'+x.destination:x.kind+'　'+leavePeriod(x)
const period=x=>x.kind==='出張'&&x.time?dateLabel(x.start)+' '+x.time+' 出発 〜 '+dateLabel(x.end)+' '+x.until+' 帰着':range(x)
const tripInfo=x=>x.kind!=='出張'?'':`<dl class="lv-trip-info">${[
  ['用務・目的',x.purpose],['交通手段',x.transport],['宿泊先',x.lodging],
  ['概算費用',x.cost==null?'未入力':x.cost.toLocaleString('ja-JP')+' 円']
].filter(([,v])=>v).map(([k,v])=>`<div><dt>${k}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>`

const dayOffTitle=x=>scopeTitle(x)+'　'+x.label
const formOptions=values=>values.map(x=>[x,x])

export function travelFields(x,privateOnly){
  return box(`<small>${privateOnly?'自分のカレンダーに出張を記録します。':'この非公開サイト内で派遣元の人事・責任者に申請します。実際の勤務先には送信されません。'}</small>
    ${field('destination','出張先','text',x.destination,'required maxlength="150" placeholder="企業名・事業所名、所在地"')}
    ${note('purpose','用務・目的',x.purpose,true)}
    ${dates(x)}
    <div class="sc-fields">
      ${field('time','出発時刻','time',x.time)}
      ${field('until','帰着時刻','time',x.until)}
    </div>
    <small>出発・帰着時刻は日本時間で入力してください。両方空欄にすると終日の出張になります。</small>
    <div class="sc-fields">
      ${field('transport','交通手段','text',x.transport,'maxlength="100" placeholder="例　新幹線・在来線"')}
      ${field('cost','概算費用（円）','number',x.cost,'min="0" max="999999999" step="1" inputmode="numeric"')}
    </div>
    ${field('lodging','宿泊先','text',x.lodging,'maxlength="150"')}
    ${note('note','連絡事項',x.note)}`)
}
function bindTrip(form){
  const el=name=>form.elements.namedItem(name)
  const update=()=>{
    el('end').min=el('start').value||'2000-01-01'
    el('time').required=el('until').required=!!(el('time').value||el('until').value)
  }
  form.addEventListener('input',update)
  update()
}

export function leaveFields(x,privateOnly){
  return box(`<small>${privateOnly?'この会員のカレンダーだけに記録します。':'この非公開サイト内で派遣元の人事・責任者に申請します。実際の勤務先には送信されません。'}</small>
    <fieldset><legend>勤怠区分</legend><div class="lv-radios">${radio('kind',formOptions(leaveKinds),x.kind||leaveKinds[0])}</div></fieldset>
    ${dates(x)}
    <fieldset data-units><legend>取得単位</legend><div class="lv-radios">${radio('unit',formOptions(leaveUnits),x.unit||'終日')}</div></fieldset>
    <div class="sc-fields" data-hours>${field('time','開始時刻','time',x.time)}${field('until','終了時刻','time',x.until)}</div>
    ${note('note','理由・連絡事項',x.note)}
    <small>理由は任意です。病名などの詳しい個人情報は入力しないでください。日本時間で記録します。</small>`)
}

export function bindLeaveFields(form){
  const control=name=>form.elements.namedItem(name)
  function sync(){
    const punch=punchLabel(control('kind').value)
    const units=form.querySelector('[data-units]')
    units.hidden=units.disabled=!!punch
    const timed=!punch&&control('unit').value==='時間指定'
    const single=!!punch||control('unit').value!=='終日'
    const end=control('end'),start=control('start')
    end.closest('label').hidden=end.disabled=single
    end.min=start.value||'2000-01-01'
    start.previousElementSibling.textContent=single?'対象日':'開始日'
    form.querySelector('[data-days-tip]').hidden=single
    const time=control('time'),until=control('until')
    form.querySelector('[data-hours]').hidden=!punch&&!timed
    time.previousElementSibling.textContent=punch||'開始時刻'
    time.required=!!punch||timed
    time.disabled=!time.required
    until.required=timed
    until.closest('label').hidden=until.disabled=!timed
  }
  form.addEventListener('change',sync)
  sync()
}
function dayOffFields(x,info){
  const {scope,company,targets}=info
  const who=!scope?`<fieldset><legend>指定元</legend><div class="lv-radios">${radio('scope',Object.entries(scopeName),x.scope||'provider')}</div></fieldset>`:
    scope==='client'&&!company?`<label class="sc-field"><span>派遣先企業</span><select required name="company"><option value="">企業を選択</option>
      ${targets.map(s=>`<option value="${h(s)}" ${s===x.company?'selected':''}>${h(s)}</option>`).join('')}</select></label>`:
    `<p>${scopeName[scope]}指定休　${h(company)}</p>`
  const audience=!scope?'自分のカレンダーだけに記録します。会社の指定休は変更されません。':
    scope==='client'?'この企業への配属・契約期間に重なる日を、対象の社員に表示します。':'この派遣元の在籍メンバーに表示します。'
  return box(`${who}<small>${audience}</small>${field('label','休日名','text',x.label,'required maxlength="50" placeholder="例　年末年始休業"')}${dates(x)}`)
}

export function leaveUI({state,button,editForm,selectDay,render}){
  let expanded=false,highlight=''
  function openRequest(id){
    const l=info()
    const match=l&&[...l.own,...l.inbox].find(x=>x.id===id)
    if(!match)return false
    selectDay(match.start)
    expanded=true
    highlight=id
    return true
  }
  const info=()=>state().planning.leave
  const btn=(k,text,key='',style='secondary',icon)=>button('lv-'+k,text,key,style,icon)
  const canSet=l=>l.scope||l.member||l.ownOnly
  const trip=l=>l.apply||l.ownOnly?btn('trip',l.apply?'出張許可申請':'出張を記録','','secondary','briefcase-business'):''
  const add=l=>l.apply||l.ownOnly?btn('new',l.apply?'休暇・勤怠申請':'勤怠を記録','','secondary','clock-3'):''
  const off=l=>canSet(l)?btn('off',l.scope?scopeName[l.scope]+'指定休を設定':'指定休を記録'):''
  const listTitle=l=>l.apply?'申請一覧':'登録一覧'
  function dayTools(){
    const l=info()
    if(!l)return ''
    const pair=trip(l)+add(l)
    return (pair?'<div class="lv-apply-pair">'+pair+'</div>':'')+off(l)
  }
  function tools(){
    const l=info()
    if(!l)return ''
    const count=l.inbox.filter(x=>x.status==='申請中').length
    const label=expanded?'一覧を閉じる':listTitle(l)+(count?'（要確認 '+count+'）':'')
    return dayTools()+(canSet(l)||l.apply||l.own.length?btn('list',label,'','pt-text lv-toggle','file-text'):'')
  }
  const requestActions=(x,review)=>{
    if(review)return x.status==='申請中'?btn('accept','承認',x.id)+btn('return','差し戻し',x.id,'sc-delete'):''
    let html=''
    if(['申請中','差し戻し','本人記録'].includes(x.status))html+=btn('edit',x.status==='差し戻し'?'修正・再申請':'変更',x.id)
    if(x.status==='申請中'||x.private)html+=btn('cancel',x.private?'削除':'取り下げ',x.id,'sc-delete')
    return html
  }
  const when=(x,inList)=>inList?btn('date',period(x),x.start,'pt-text lv-date','calendar-days'):'<time>'+period(x)+'</time>'
  const requestRow=(x,review=false,inList=false)=>`<article class="lv-row"${inList&&highlight===x.id?' data-lv-focus tabindex="-1"':''}>
    <div><div class="lv-line"><strong>${review?h(x.name)+'（'+h(x.number)+'）　':''}${h(leaveTitle(x))}</strong>
      <span class="lv-tag" data-mark="${tone(x)}">${h(x.status)}</span></div>
      ${when(x,inList)}${tripInfo(x)}
      ${x.note?'<p>連絡事項　'+h(x.note)+'</p>':''}
      ${x.result?'<p>回答　'+h(x.result)+'</p>':''}
      <small>${h(withWeekdays(stamp(x)))}</small>
    </div><div class="pt-actions">${requestActions(x,review)}</div></article>`
  const offRow=(x,inList=false)=>`<article class="lv-row"><div><div class="lv-line">
      <span class="lv-tag" data-mark="${x.scope}">${scopeTitle(x)}</span><strong>${h(x.label)}</strong></div>
      ${when(x,inList)}${x.personal?'<small>本人の控え</small>':x.company?'<small>'+h(x.company)+'</small>':''}</div>
      ${x.editable?'<div class="pt-actions">'+btn('off','編集',x.id)+btn('remove','削除',x.id,'sc-delete')+'</div>':''}</article>`
  function panel(){
    const l=info()
    if(!expanded||!l)return ''
    const priority=x=>x.status==='申請中'?0:1
    const section=(title,rows)=>`<section><h3>${title}（${rows.length}件）</h3>${rows.join('')||'<p class="pt-empty">登録はありません。</p>'}</section>`
    return `<section class="card pt-panel lv-list" aria-label="${listTitle(l)}">
      ${l.reviewer?section('届いた申請',l.inbox.slice().sort((a,b)=>priority(a)-priority(b)).map(x=>requestRow(x,true,true))):''}
      ${l.apply||l.ownOnly||l.own.length?section(l.ownOnly?'自分の勤怠記録':'自分の申請',l.own.map(x=>requestRow(x,false,true))):''}
      ${section('会社指定休',l.days.slice().sort((a,b)=>b.start.localeCompare(a.start)).map(x=>offRow(x,true)))}
    </section>`
  }
  const tone=x=>x.status==='申請中'?'pending':x.status==='差し戻し'?'returned':x.status==='取下げ済み'?'past':'approved'
  function month(year){
    const l=info()
    const days=holidays(year),estimate=+year>announcedThrough
    return date=>{
      const hit=x=>x.start<=date&&date<=x.end
      const national=days.get(date),marks=[],rows=[]
      function mark(type,title,short){
        marks.push({type,title,short})
      }
      if(national){
        mark('national',national,'祝')
        rows.push(`<article class="lv-row"><div class="lv-line"><span class="lv-tag" data-mark="national">祝日・休日${estimate?'（予測）':''}</span><strong>${national}</strong></div></article>`)
      }
      const counted=new Set()
      for(const x of l?.days||[])if(hit(x)&&!counted.has(x.id)){
        counted.add(x.id)
        mark(x.scope,dayOffTitle(x),x.scope==='provider'?'元休':'先休')
        rows.push(offRow(x))
      }
      for(const x of l?.own||[])if(hit(x)){
        if(x.status!=='取下げ済み')mark(tone(x),x.kind+'・'+x.status+' '+(x.kind==='出張'?x.destination:leavePeriod(x)),x.kind.slice(0,2))
        rows.push(requestRow(x))
      }
      const pending=l?.inbox.filter(x=>hit(x)&&x.status==='申請中')||[]
      if(pending.length){
        mark('pending','要確認 '+pending.length+'件','確認')
        rows.push(...pending.map(x=>requestRow(x,true)))
      }
      return {national,details:rows.join(''),text:marks.map(x=>x.title).join('、'),
        chips:marks.map(x=>`<button type="button" class="lv-chip" data-mark="${x.type}" data-pt="pl-day" data-id="${date}" title="${h(x.title)}" aria-label="${h(x.title)}"><span>${h(x.title)}</span><span>${h(x.short)}</span></button>`).join('')}
    }
  }
  function act(action,id,date){
    const l=info()
    if(!l)return
    const x=l.own.find(r=>r.id===id)
    const offDay=l.days.find(r=>r.id===id&&r.editable)
    const review=l.inbox.find(r=>r.id===id&&r.status==='申請中')
    const focus=data=>{selectDay(data.start)}
    if(action==='list'){expanded=!expanded;highlight='';render();return}
    if(action==='date'){
      if(![...l.days,...l.own,...l.inbox].some(r=>r.start===id))return
      expanded=false
      highlight=''
      selectDay(id)
      render()
      globalThis.document?.querySelector('.sc-selection')?.scrollIntoView({block:'nearest'})
      return
    }
    if(action==='trip'||action==='edit'&&x?.kind==='出張'){
      const title=l.ownOnly?'出張を記録':x?'出張許可申請の変更':'出張許可申請'
      const submit=l.ownOnly?'保存する':x?.status==='差し戻し'?'再申請する':x?'変更を保存':'申請する'
      const form=editForm(title,travelFields(x||{start:date},l.ownOnly),'travelSubmit',id,submit,focus)
      bindTrip(form)
      return
    }
    if(action==='new'||action==='edit'&&x){
      const title=l.ownOnly?'勤怠を記録':x?'勤怠申請の変更':'休暇・勤怠申請'
      const submit=l.ownOnly?'保存する':x?.status==='差し戻し'?'再申請する':x?'変更を保存':'申請する'
      const form=editForm(title,leaveFields(x||{start:date},l.ownOnly),'leaveSubmit',id,submit,focus)
      bindLeaveFields(form)
      return
    }
    if(action==='cancel'&&x){
      const label=x.private?'削除':'取り下げ'
      return editForm((x.kind==='出張'?'出張':'勤怠')+(x.private?'記録':'申請')+'の'+label,box(`<p>${h(leaveTitle(x))}</p><time>${period(x)}</time>`),'leaveWithdraw',id,label+'を確定')
    }
    if(action==='off'&&(!id||offDay)){
      const form=editForm('会社指定休の'+(id?'編集':l.scope?'設定':'記録'),dayOffFields(offDay||{start:date},l),'dayOffSave',id,'保存する',focus)
      const start=form.elements.namedItem('start'),end=form.elements.namedItem('end')
      start.oninput=()=>{end.min=start.value||'2000-01-01'}
      start.oninput()
      return
    }
    if(action==='remove'&&offDay){
      return editForm('指定休を削除',box(`<p>${h(dayOffTitle(offDay))}</p><time>${range(offDay)}</time><small>${offDay.personal?'自分の控えを削除します。':'対象者のカレンダーからも削除します。'}</small>`),'dayOffDelete',id,'削除する')
    }
    if((action==='accept'||action==='return')&&review){
      const yes=action==='accept',label=yes?'承認':'差し戻し'
      return editForm((review.kind==='出張'?'出張許可申請':'勤怠申請')+'の'+label,box(`<p>${h(review.name)}　${h(leaveTitle(review))}</p><time>${period(review)}</time>${tripInfo(review)}
        <input type="hidden" name="decision" value="${yes?'承認済み':'差し戻し'}">${note('result',yes?'本人への連絡':'差し戻し理由','',!yes)}`),
        'leaveReview',id,yes?'承認する':'差し戻す')
    }
  }
  return {tools,dayTools,panel,month,act,openRequest,reset(){expanded=false;highlight=''}}
}
