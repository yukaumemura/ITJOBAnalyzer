import {salesText} from './business-model.js'
import {findBriefing,reminder} from './briefing.js'
import {scheduleUI} from './calendar.js'
import {icon as I} from './icons.js'
const fmt=s=>s?.replace('T',' ')||'未定'
const meetTime=(slot,minutes)=>new Date(Date.parse(slot+':00Z')-minutes*60000).toISOString().slice(0,16)
const currentMinute=()=>new Date(Date.now()+32400000).toISOString().slice(0,16)
const nameOf=o=>o.path==='通常派遣'?'職場見学':'面接'
const statusOf=o=>o.status==='配属済'?o.status:o.plan.result?'結果通知済み':o.plan.pending?o.plan.pending.kind+'・回答待ち':o.plan.state?nameOf(o)+' '+o.plan.state:o.status==='希望'?'エントリー済み':o.status
export const ackBox=r=>r?.status==='条件付き外勤'?'<label class="pl-check"><input type="checkbox" required name="ack" value="yes">本人と外勤条件を確認しました</label>':''
export const pathCheck='<label class="pl-check"><input type="checkbox" name="verifiedPath" value="yes">選考ありの場合、募集区分と面接を行う雇用主を確認しました</label>'
export const paths=['通常派遣','紹介予定派遣','派遣元の自社採用']
export const scopeNote='通常派遣では、本人が希望した場合のみ職場見学・業務説明の日程を調整します。選考は紹介予定派遣と派遣元自身の採用に限ります。'

export function planning({state,desk,modal,btn,esc,field,tag,row,panel,empty,editForm,save,nav,render,workBtn,initial}){
  let intro=initial||'',member='',filter='すべて'
  const sales=desk==='sales',eng=desk==='engineer',hr=desk==='hr',boss=desk==='boss'
  const data=()=>state().planning
  const person=id=>data().members?.find(p=>p.id===id)
  const offer=id=>data().intros?.find(o=>o.id===id)
  const action=(k,t,id='',cls='secondary',icon)=>btn('pl-'+k,t,id,cls,icon)
  const link=(k,t,id)=>action(k,t,id,'pt-text')
  const primary=(k,t,id,icon)=>action(k,t,id,'primary',icon)
  const hint=t=>`<p class="pl-hint">${esc(t)}</p>`
  const title=t=>`<h3>${esc(t)}</h3>`
  const stack=(...items)=>`<div class="pl-stack">${items.join('')}</div>`
  const actions=(...items)=>`<div class="pt-actions pl-buttons">${items.join('')}</div>`
  const pairs=items=>`<dl class="pl-pairs">${items.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)||'未確認'}</dd></div>`).join('')}</dl>`
  const note=t=>t?`<p class="pl-note">${esc(t)}</p>`:''
  const ruleText=r=>r?[r.status,r.state!=='承認'?r.state:'',r.condition,'再確認期限 '+r.until].filter(Boolean).join(' ／ '):'個別の外勤条件は未登録です。'
  const needs=o=>eng&&o.status==='案内中'||o.plan.pending&&o.plan.pending.by!==state().me.key
  const tabs=section=>section('calendar','カレンダー',I('calendar-days',17))+
    '<div class="es-nav es-schedule" id="es-calendar-menu" data-calendar-menu></div>'+
    (eng||sales?section('offers',sales?'案件オファー':'案件オファー・求人紹介履歴',I('briefcase-business',17),data().intros.filter(needs).length):'')+
    (hr||boss||sales||eng?section('review','外勤・配属確認',I('badge-check',17),boss?data().members.filter(p=>p.reviews?.[0]?.state==='承認待ち').length:0):'')
  function events(){
    const list=[...data().calendar.map(e=>({...e,kind:'個人'})),...state().tasks.map(e=>({...e,kind:'業務'}))]
    for(const o of data().intros||[]){
      const {fixed,guide:g,pending,result}=o.plan
      const add=(value,kind,label,detail='')=>list.push({date:value.slice(0,10),time:value.slice(11),title:label+' ／ '+o.details.title,kind,note:detail,offer:o.id})
      for(const s of pending?.slots||[])add(s,'候補',nameOf(o),pending.by===state().me.key?'相手の回答待ち':'回答してください')
      if(fixed){
        if(g)add(meetTime(fixed,g.minutes),'集合','待ち合わせ',g.meet)
        add(fixed,'確定',nameOf(o),g?.venue)
      }
      if(result)add(result.at,'通知','合否発表')
      else if(g?.due)add(g.due,'予定','合否発表予定',g.method)
    }
    if(hr||boss)for(const p of data().members)if(p.rule)list.push({date:p.rule.until,kind:'業務',title:'配属条件の再確認 ／ '+p.name,review:p.id})
    return list
  }
  function switchPanel(label,body,tool=''){
    return `<section class="pl-navigation card">${row(`<div><h2>${label}</h2>${note(body)}</div>`,tool)}</section>`
  }
  const schedule=scheduleUI({state,events,btn,editForm,save,render,workBtn})
  function calendarPage(tab){
    return schedule.page(tab,{waiting:(data().intros||[]).filter(needs).length})
  }
  function offerList(){
    const items=data().intros||[]
    const body=items.map(o=>`<article class="sc-offer">
      <div class="pt-row">${tag(statusOf(o))}<time>${esc(o.date)}</time></div>
      ${title(o.details.title)}
      ${note([o.details.client,sales?person(o.person)?.name:salesText(o.details.owner,o.details.office),o.plan.fixed&&fmt(o.plan.fixed)].filter(Boolean).join(' ／ '))}
      <div class="pt-actions">${action('open','求人詳細・日程を確認',o.id)}
      ${o.status==='辞退'?'':primary('registerMeeting','面談を登録',o.id,'calendar-days')}</div></article>`).join('')
    modal('案件オファーリスト',`<div class="pt sc-offers">
      <p>${esc(state().me.name)}　${items.length}件</p>
      ${body||empty('現在、この会員に表示できる案件オファーはありません。')}
      ${sales||eng?actions(action('open','案件オファー・求人紹介履歴へ')):''}</div>`,true)
    const list=document.querySelector('#dialog .sc-offers')
    list.onclick=e=>{
      const el=e.target.closest('[data-pt]')
      if(!el)return
      const {pt,id}=el.dataset
      list.closest('dialog').close()
      if(pt==='pl-registerMeeting')return schedule.editor(null,true,offer(id))
      if(pt==='pl-open')actionHandler(pt,id)
    }
  }
  function offers(){
    const o=offer(intro)
    if(o)return detail(o)
    const list=data().intros||[]
    const filters={
      'すべて':list,
      '要回答':list.filter(needs),
      'エントリー済み':list.filter(x=>x.status==='希望'),
      '日時確定':list.filter(x=>x.plan.fixed&&!x.plan.result&&x.plan.fixed>=currentMinute()),
      '辞退':list.filter(x=>x.status==='辞退')
    }
    const items=filters[filter]||list
    const choices=Object.entries(filters).map(([name,group])=>action('filter',name+' '+group.length,name,filter===name?'pl-active':'pt-text')).join('')
    return switchPanel('案件オファー',sales?'担当案件を選んでエンジニアに紹介し、回答と日程を確認できます。':'求人内容と担当営業を確認して、エントリーや日程の相談ができます。',
      action('calendar','カレンダーを開く')+(sales&&data().orders.length?primary('invite','オファーを作成','','plus'):''))+
      panel('求人紹介履歴',actions(choices)+
      (items.map(x=>`<article class="pl-offer">${row(tag(statusOf(x))+tag(x.path),'<time>'+esc(x.date)+'</time>')}
        ${title(x.details.title)}${note([sales?person(x.person)?.name:salesText(x.details.owner,x.details.office),x.details.client,x.details.city,x.plan.fixed?fmt(x.plan.fixed):''].filter(Boolean).join(' ／ '))}
        ${actions(action('open','求人詳細・日程を確認',x.id,needs(x)?'primary':'secondary'))}</article>`).join('')||
        empty(list.length?'該当する紹介はありません。':sales?'受注済みの案件を選んで、本人に直接オファーできます。':'営業からのオファーが届くと、ここに表示されます。'))+
      (sales?actions(workBtn('受注案件を管理','jobs'))+(data().orders.length?'':note('紹介できる空き枠のある担当案件がありません。')):'')+hint('本人限定の試作です。担当を切り替えて動作を確認できます。実在する人の情報は入力しないでください。メールは送信されません。'),
      '')
  }
  function detail(o){
    const {details:j,plan:p,id}=o,visit=o.path==='通常派遣',what=nameOf(o),g=p.guide
    const header=panel('求人詳細',row(tag(statusOf(o))+tag(o.path),esc(o.date)+' 紹介')+title(j.title)+note(o.note)+
      pairs([['企業・勤務先',[j.client,j.site].filter(Boolean).join(' ／ ')],['勤務地',j.city],['交通',j.transit],['業務内容',j.task],['必須スキル',j.skills],['資格',j.certs||'指定なし'],['研修・支援',[j.training,j.support].filter(Boolean).join(' ／ ')],['勤務条件',[j.shift,j.remote,j.mode].filter(Boolean).join(' ／ ')],['想定年収',j.salary!=null?j.salary+'万円':''],['月間残業',j.ot!=null?j.ot+'時間':''],['案件期間',j.start+' 〜 '+j.end],['担当営業',salesText(j.owner,j.office)],['紹介先',person(o.person)?.name]])+
      (o.replied?note(o.replied+'　'+(o.status==='辞退'?'辞退':'エントリー')+'　'+o.response):'')+
      (sales?actions(workBtn('案件・配属を確認','detail',j.id)):''),
      link('open','紹介履歴に戻る',''),'pl-job')
    let controls=''
    const pending=p.pending,mine=pending?.by===state().me.key
    const active=o.status==='希望'&&!p.result&&p.state!=='中止'
    if(o.status==='案内中'){
      controls=hint(visit?'エントリーで営業に参画希望を伝えます。職場見学は任意です。':'エントリー後に面接の詳細と候補日時を確認できます。')+
        (eng?actions(primary('enter','エントリーする',id),action('decline','辞退する',id)):note('本人の回答を待っています。'))
    }else if(o.status==='辞退')controls=hint('この求人は辞退済みです。')
    else if(visit&&!p.consent)controls=hint('通常派遣のため、職場見学と業務説明は本人の希望に応じて行います。採用選考は行いません。')+
      (eng&&active?actions(primary('visit','職場見学を希望する',id)):'')
    else {
      controls=(visit?hint('本人希望による見学と業務説明です。選考はありません。'):hint(o.path==='派遣元の自社採用'?'派遣元自身の採用面接です。':'紹介予定派遣の採用面接です。'))+
        row(title(p.fixed?fmt(p.fixed)+' 開始':p.state==='中止'?'中止しました':p.state==='延期'?'延期・日程再調整':'日時未定'),p.fixed?link('day','カレンダーで確認',p.fixed.slice(0,10)):'')+
        (pending?`<div class="pl-request">${tag(pending.kind+' ／ '+(mine?'相手の回答待ち':'要回答'))}${note(pending.note)}
          ${pending.slots.map(s=>title(fmt(s))).join('')}${actions(mine?action('withdraw','依頼を取り下げる',id):
          primary('accept',pending.kind==='日時提案'?'候補を選んで確定':'承諾する',id)+action('reject','見送る',id))}
          ${p.fixed?note('相手が承諾するまで元の確定日時は有効です。'):''}</div>`:'')+
        (active&&!mine?actions(action('proposal',pending?'別の日時を提案':p.fixed?'日時変更を提案':'候補日時を提案',id),
          pending||p.fixed?action('postpone','延期を相談',id):'',action('cancel','中止を相談',id)):'')+
        (active&&sales?actions(action('guide',what+'の詳細を登録・編集',id)):'' )+
        (g?pairs([['待ち合わせ',g.meet],['集合時間',p.fixed?fmt(meetTime(p.fixed,g.minutes)):'開始の'+g.minutes+'分前'],['最寄り駅',g.station],['バス停',g.stop],['会場・参加方法',g.venue],['当日の連絡先',g.contact],[what+'内容',g.agenda],['持ち物・備考',g.note||'指定なし'],
          ...visit?[]:[['筆記試験',[g.exam,g.examDetail].filter(Boolean).join(' ／ ')],['よく聞かれる質問',g.questions],['面接官',g.count+'人 ／ '+g.roles],['合否発表予定',p.state==='中止'?'中止':(g.due||'未定')+' ／ '+g.method]]]):hint('当日の詳細は担当営業が登録すると表示されます。'))+
        (p.result?`<div class="pl-request">${title('選考結果　'+p.result.verdict)}${note(p.result.at+'　'+p.result.body)}</div>`:'')+
        (sales&&active&&!visit&&g&&p.fixed&&!pending?(p.fixed<=currentMinute()?actions(primary('result','選考結果を通知',id)):note('面接開始時刻を過ぎると、実施を確認して選考結果を通知できます。')):'')
    }
    controls=`<div class="pl-mobile">${link('open','紹介履歴に戻る','')}${title(j.title)}${note([j.client,sales?person(o.person)?.name:salesText(j.owner,j.office),o.path].join(' ／ '))}${link('job','求人内容を読む',id)}</div>`+controls
    if(sales)controls=reminder(findBriefing(state(),o.person),btn('bf-edit','説明状況を確認・更新',o.person))+controls
    const history=p.history.map(e=>`<article class="pl-history"><small>${esc(e.at+'　'+e.by)}</small><b>${esc(e.title)}</b>${note(e.body)}</article>`).join('')
    return `<div class="pl-duo">${header}${stack(panel(o.status==='案内中'?'オファーへの回答':what+'・日程調整',controls),history?panel('調整履歴',history):'')}</div>`
  }
  function reviews(){
    const people=data().members||[],p=eng?people[0]:person(member)
    const list=eng?'':panel('外勤・配属確認',hint('試作のため架空の情報を使ってください。派遣先の画面には表示されません。')+hint(sales?'個別の条件を確認し、必要な場合は人事に相談してください。':'本人と確認した業務上の事実と支援策を記録し、責任者が期限付きで判断します。')+
      '<div class="pl-review-list">'+people.map(x=>`<article class="pl-history">${row('<b>'+esc(x.name)+'</b>',sales?'':action('member','確認する',x.id,x.id===member?'pl-active':'secondary'))}${note(ruleText(x.rule))}</article>`).join('')+'</div>')
    if(sales||!p)return list
    const items=eng?p.own||[]:p.reviews||[],r=items[0]
    const buttons=(hr&&r?.state!=='承認待ち'?primary('review',r?'再確認を申請':'確認を申請',p.id):'')+
      (boss&&r?.state==='承認待ち'?primary('judge','承認・差し戻し',p.id):'')+(eng&&r?primary('opinion','意見・訂正を申し出る',p.id):'')
    const record=panel(eng?'自分の勤務条件':esc(p.name),hint(ruleText(p.rule))+items.map(x=>`<article class="pl-history">${row(tag(x.state),'<small>'+esc(x.at)+'</small>')}
      ${pairs([['確認区分',x.status],['業務上の条件',x.condition],['支援・研修',x.support],['解除・見直し基準',x.release],['再確認期限',x.until],
      ...eng?[]:[['事実の確認日',x.observed],['確認した事実',x.fact],['業務への影響',x.impact],['本人の意見',x.opinion],['責任者の判断',x.decided?x.decided+'　'+x.reason:'確認待ち']]])}
      ${x.opinions.map(a=>note(a.at+'　本人からの申し出　'+a.note)).join('')}</article>`).join(''),buttons)
    return eng?record:`<div class="pl-duo">${list}<div class="pl-focus">${record}</div></div>`
  }
  const required=(k,label,v='',type='text',max=180)=>field(k,label,v,type,'required',max)
  const area=(k,t,v='',max=300)=>required(k,t,v,'area',max)
  const optional=(k,t='補足・相談事項',v='',max=400)=>field(k,t,v,'area','',max)
  function createOffer(){
    const {orders,members,intros}=data()
    if(!orders.length){nav('offers');return}
    const salesRep=state().me
    const form=editForm('オファーを作成',note('担当営業　'+salesText(salesRep.name,salesRep.office))+hint('受注済みで空きのある担当案件を、選んだ本人のお知らせに届けます。')+
      field('job','受注案件','',orders.map(x=>[x.id,x.title+' ／ '+x.client]))+
      field('person','紹介するエンジニア','',[['','本人を選択'],...members.map(x=>[x.id,x.name])])+
      '<div class="pl-rule" aria-live="polite"></div>'+
      field('path','募集区分',paths[0],paths)+hint(scopeNote)+pathCheck+
      optional('note','本人へのメッセージ','',500),'invite','','オファーを送る',()=>{filter='すべて';intro=data().intros[0].id})
    const refresh=()=>{
      const f=form.elements,j=orders.find(x=>x.id===f.job.value),m=person(f.person.value)
      const blocked=!m?'宛先を選んでください。':j.conflicts.includes(m.id)?'必須の勤務条件が一致しません。':
        intros.some(x=>x.person===m.id&&x.job===j.id&&['希望','案内中'].includes(x.status))?'紹介済みです。':
        m.rule?.blocked?'人事・責任者の確認が必要です。':''
      form.querySelector('.pl-rule').innerHTML=hint([j.city,j.site,j.shift,j.skills,j.certs&&'資格　'+j.certs,m?ruleText(m.rule):'',blocked].filter(Boolean).join('　'))+ackBox(m?.rule)+reminder(findBriefing(state(),m?.id))
      form.querySelector('[type=submit]').disabled=!!blocked
      f.verifiedPath.required=f.path.value!==paths[0]
      f.verifiedPath.parentElement.hidden=!f.verifiedPath.required
    }
    form.onchange=e=>{if(['job','person','path'].includes(e.target.name))refresh()}
    refresh()
  }
  function actionHandler(k,id){
    const w=state(),o=offer(id),p=o?.plan,g=p?.guide||{},what=o?nameOf(o):'',visit=what==='職場見学'
    if(k==='pl-offerList')return offerList()
    if(k.startsWith('pl-lv-')||['pl-day','pl-month','pl-dispatch','pl-event','pl-delete','pl-clear'].includes(k))return schedule.act(k.slice(3),id)
    const edit=(t,html,action,submit,after)=>editForm(t,html,action,id,submit,after)
    switch(k.slice(3)){
      case 'calendar':return nav('calendar')
      case 'todo':intro='';filter='要回答';return nav('offers')
      case 'open':intro=id;if(!id)filter='すべて';return nav('offers')
      case 'job':return document.querySelector('.pl-job')?.scrollIntoView({block:'start'})
      case 'member':member=id;nav('review');return document.querySelector('.pl-focus')?.scrollIntoView({block:'nearest'})
      case 'filter':filter=id;return render()
      case 'invite':return createOffer()
      case 'enter':case 'decline':{
        const yes=k==='pl-enter'
        return edit(yes?'エントリーの確認':'辞退の確認',title(o.details.title)+hint(salesText(o.details.owner,o.details.office)+' に回答を伝えます。')+
          `<input type="hidden" name="status" value="${yes?'希望':'辞退'}">`+optional('response','営業へのメッセージ','',300),'respond',yes?'エントリーする':'辞退する')
      }
      case 'visit':return edit('職場見学を希望',hint('任意の職場見学と業務説明を希望することを担当営業に伝えます。'),'visitRequest','希望を伝える')
      case 'guide':{
        const form=edit(what+'の詳細',reminder(findBriefing(w,o.person))+hint('保存すると本人に通知します。駅やバス停がない場合は「なし」と入力してください。')+
          required('meet','待ち合わせ場所',g.meet)+field('minutes','集合は開始の何分前か',g.minutes??15,'number','min="0" max="240" required')+
          required('station','最寄り駅・出口',g.station)+required('stop','最寄りバス停',g.stop)+
          required('venue','会場・オンライン参加方法',g.venue)+required('contact','当日の連絡先・同行者',g.contact)+area('agenda',what+'内容・当日の流れ',g.agenda,600)+
          (visit?'':title('選考情報')+field('exam','筆記試験の有無',g.exam||'未定',['未定','あり','なし'])+
           optional('examDetail','筆記試験の詳細・所要時間',g.examDetail)+field('count','面接官の人数',g.count??1,'number','min="1" max="50" required')+
           area('roles','面接官の役職・担当',g.roles)+area('questions','よく聞かれる面接の質問',g.questions,600)+
           field('due','合否発表予定日（未定なら空欄）',g.due,'date')+required('method','合否の連絡方法',g.method||'マイページのお知らせ'))+
          optional('note','持ち物・備考',g.note,500),'planDetails','保存して本人に通知')
        if(!visit){
          const update=()=>{const f=form.elements;f.examDetail.required=f.exam.value==='あり';f.examDetail.parentElement.hidden=f.exam.value==='なし'}
          form.onchange=update;update()
        }
        return form
      }
      case 'proposal':case 'postpone':case 'cancel':{
        const kind=({'pl-proposal':'日時提案','pl-postpone':'延期','pl-cancel':'中止'})[k]
        return edit(what+'の'+kind,(sales?reminder(findBriefing(w,o.person)):'')+`<input type="hidden" name="kind" value="${kind}">`+
          hint((p.pending?'相手の提案に対する新しい提案を送ります。':'')+'承諾されるまで、確定済みの日程は変わりません。')+
          (kind==='日時提案'?hint('日本時間で候補を1〜4件入力してください。')+Array.from({length:4},(_,i)=>field('slot'+(i+1),'候補日時 '+(i+1),'','datetime-local',i?'':'required')).join('')+
          optional('note'):area('note','理由・相談事項','',400)),'planRequest','相手に送る')
      }
      case 'accept':case 'reject':case 'withdraw':{
        const answer=({'pl-accept':'承諾','pl-reject':'見送り','pl-withdraw':'取り下げ'})[k]
        return edit(p.pending.kind+'の'+answer,`<input type="hidden" name="answer" value="${answer}">`+hint(p.pending.note)+
          (answer==='承諾'&&p.pending.slots.length?field('choice','確定する日時（日本時間）','',p.pending.slots.map(s=>[s,fmt(s)])):hint(what+'の'+p.pending.kind+'について「'+answer+'」と回答します。'))+
          optional('note','回答メッセージ'),'planAnswer',answer+'を送信')
      }
      case 'result':return edit('選考結果を本人に通知',hint('正式に決まった結果を本人に送ります。送信後の変更はできません。')+
        field('verdict','選考結果','',[['','選択してください'],'合格','不合格'])+area('body','本人への連絡・今後の流れ','',500)+
        '<label class="pl-check"><input name="confirm" value="yes" type="checkbox" required>面接の実施と正式な結果を確認しました</label>','planResult','結果を通知する')
      case 'review':return edit('外勤・配属確認の申請',title(person(id).name)+hint('業務上必要な事実と支援策に限定してください。申請から承認まで外勤の紹介・配属を保留します。')+
        field('status','確認区分','外勤要審査',['外勤可能','条件付き外勤','外勤要審査','外勤一時保留','社内業務推奨'])+
        field('observed','事実の確認日',w.today,'date','required max="'+w.today+'"')+
        area('fact','業務要件と確認した事実','',400)+area('impact','具体的な業務への影響')+area('opinion','本人の意見・確認状況')+
        area('support','支援・研修内容（本人に表示）')+area('release','解除・見直し基準（本人に表示）')+
        area('condition','必要な勤務条件（本人・承認後の営業に表示）','',200)+required('until','再確認期限','','date'),'reviewRequest','責任者に申請')
      case 'judge':return edit('配属条件を確認',title(person(id).name)+hint(person(id).reviews[0].status+' ／ '+person(id).reviews[0].condition)+
        field('state','判断','',[['','選択してください'],'承認','差し戻し'])+area('reason','判断の根拠・人事への連絡'),'reviewJudge','判断を記録する')
      case 'opinion':return edit('人事・責任者へ確認',area('note','意見・訂正を希望する内容','',500),'reviewOpinion','申し出る')
    }
  }
  return {tabs,calendarPage,schedule,events,needs,statusOf,view:t=>t==='offers'?offers():reviews(),action:actionHandler,
    reset:()=>{schedule.reset();intro=member='';filter='すべて'},clear:t=>{if(t==='offers')intro='';if(t==='review')member=''}}
}
