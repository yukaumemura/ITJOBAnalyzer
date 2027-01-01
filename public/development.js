import {pickerLink} from './language-ui.js'
import {waitChart,cohortChart} from './operations-viz.js'
import {states,certificates,steps,placementPreferences,historyFor,courseChoices,assess,opportunities,afterTraining,standbyInfo} from './development-model.js'
import {split,day} from './work-model.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'

const yen=v=>v==null?'未計算':v.toLocaleString('ja-JP')+'円'
const tag=(v,tone='')=>`<span class="dv-tag ${tone}">${h(v)}</span>`
const button=(action,label,id='',style='outline-primary',icon='')=>`<button type="button" class="btn btn-${style}" data-w="${action}" data-id="${h(id)}">${icon?I(icon,17):''}${h(label)}</button>`
const heading=(title,caption='',tools='')=>`<div class="dv-heading"><div><h2>${h(title)}</h2>${caption?`<p>${h(caption)}</p>`:''}</div><div class="dv-actions">${tools}</div></div>`
const section=(body,cls='')=>`<section class="card dv-box ${cls}">${body}</section>`
const empty=msg=>`<div class="dv-empty">${h(msg)}</div>`
const options=(arr,value)=>arr.map(item=>{
  const [key,name]=Array.isArray(item)?item:[item,item]
  return `<option value="${h(key)}" ${key===value?'selected':''}>${h(name)}</option>`
}).join('')
const select=(key,title,items,value)=>`<label class="dv-select"><span>${title}</span><select class="form-select" aria-label="${h(title)}" name="${key}">${options(items,value)}</select></label>`
const text=(key,label,value='',type='text',attrs='',col='col-md-6')=>{
  const v=h(value),name=`name="${key}" ${attrs}`
  return `<label class="col-12 ${col}"><span class="form-label">${label}${attrs.includes('required')?'<em>必須</em>':''}</span>${
    Array.isArray(type)?`<select class="form-select" ${name}>${options(type,value)}</select>`:
    type==='area'?`<textarea rows="2" class="form-control" ${name}>${v}</textarea>`:
    `<input class="form-control" type="${type}" ${name} value="${v}">`}${key==='skills'?pickerLink():''}</label>`
}
const fact=(k,v)=>`<div><dt>${h(k)}</dt><dd>${h(v||'未確認')}</dd></div>`
const metrics=list=>`<div class="dv-totals">${list.map(([title,value,caption])=>`<div><span>${title}</span><strong>${h(value)}</strong><small>${h(caption)}</small></div>`).join('')}</div>`
const tone=s=>s==='修了'||s==='経験あり'||s==='条件一致'?'ok':s==='中止'||s==='必須条件外'?'quiet':s==='受講中'||s==='研修候補あり'?'':'check'
const pageSize=5
function paged(rows,idx,render,where){
  const count=Math.ceil(rows.length/pageSize)
  const n=Math.min(idx,Math.max(0,count-1))
  const link=(label,i,disabled)=>`<li class="page-item ${disabled?'disabled':''}"><button type="button" class="page-link" data-w="dvPage" data-id="${i}" ${disabled?'disabled':''}>${label}</button></li>`
  return rows.slice(n*pageSize,n*pageSize+pageSize).map(render).join('')+(count>1?
    `<ul class="pagination" aria-label="${where}のページ送り">${link('前へ',n-1,n===0)}<li class="page-item"><span class="page-link" aria-current="page">${n+1} / ${count}</span></li>${link('次へ',n+1,n+1===count)}</ul>`:'')
}
const jobTitle=j=>j.title+' ・ '+j.client
const jobLink=j=>`<button type="button" data-w="detail" data-id="${h(j.id)}" class="dv-job">${h(j.title)}</button>`
const labelFor=j=>j.stage==='受注'?'受注済':'受注前'
const fieldsForDate='min="2000-01-01" max="2099-12-31"'
const noData='該当する記録がありません。'

export function development({state,form,redraw,choose}){
  let page=0,filter='',sort='days',list=[],lastPerson='',screen=''
  const reset=()=>{page=0;filter='';sort='days';list=[];lastPerson='';screen=''}
  function start(key,id){
    if(screen!==key||lastPerson!==id){reset();screen=key;lastPerson=id}
  }
  function related(c,candidates){
    const leads=afterTraining(candidates,c)
    return `<div class="dv-after"><b>修了後に検討できる案件</b>${leads.length?leads.map(({j,ordered,remain,targets,start})=>
      `<div>${jobLink(j)} ${tag(labelFor(j),ordered?'ok':'quiet')}<p>${h(j.city)} ・ ${h(targets.join('、'))}の実務確認${remain.length?' ／ ほかに '+h(remain.join('、')):''}${c.end&&c.end>=start?' ／ 開始日の調整が必要':''}</p></div>`).join(''):'<p>空き枠と勤務条件を合わせると、現在候補はありません。</p>'}</div>`
  }
  function program(c,index,candidates){
    const terms=[c.duration||'期間未確認',c.cost||'費用未確認']
    return `<article class="dv-course">
      <div class="dv-line"><span>${tag(c.origin)} ${tag(c.dispatch==='対象'?'派遣社員も対象':c.dispatch==='条件付き'?'条件付き':'対象者を確認',c.dispatch==='対象'?'ok':'check')} ${c.sample?tag('サンプル','quiet'):''}</span>
        ${button('dvPlan','受講予定に追加',index,'outline-primary btn-sm','plus')}</div>
      <h3>${h(c.name)}</h3><p>${h(c.org)} ・ ${h(terms.join(' ／ '))}</p>
      <div class="dv-chips">${(c.targets||split(c.skills)).map(s=>tag(s,'skill')).join('')}${c.targets&&!c.skills?tag('説明文から推定','quiet'):''}</div>
      ${c.content?`<p class="dv-copy">${h(c.content)}</p>`:''}
      ${related(c,candidates)}
      <details><summary>受講条件・申込方法</summary><dl class="dv-facts">${[['対象者',c.audience],['時期',c.timing],['形式・会場',c.format],['勤務時間',c.hours],['給与',c.pay],['補助',c.subsidy],['修了基準',c.evaluation],['申し込み',c.apply]].map(a=>fact(...a)).join('')}</dl></details>
    </article>`
  }
  function skillView(v,j,p){
    const checks=[...v.hard.map(x=>x+'（必須条件外）'),...v.unknown.map(x=>x+'を確認'),...v.cert.map(x=>x+'が必要'),...v.study.filter(n=>!v.missing.some(m=>m.name===n)),...v.soft.map(x=>x+'（希望）')]
    return `<div class="dv-match">
      <div class="dv-line"><h3>${jobLink(j)}</h3>${tag(v.label,tone(v.label))}</div>
      <p>${h(j.client)} ・ ${h(j.city)} ・ ${h(j.stage)}</p>
      <div class="dv-progress"><span>実務レベル2以上</span><b>${v.total?v.filled+' / '+v.total+' 技術':'技術指定なし'}</b></div>
      ${v.total?`<div class="progress" role="progressbar" aria-label="必須技術の一致数" aria-valuenow="${v.filled}" aria-valuemin="0" aria-valuemax="${v.total}"><div class="progress-bar" style="width:${v.filled*100/v.total}%"></div></div>`:''}
      ${v.skills.map(m=>`<div class="dv-skill"><div><strong>${h(m.name)}</strong><small>${h([m.skill?'レベル'+m.skill.level+' ・ '+m.skill.months+'か月':'',m.trained?.name||m.pending?.name].filter(Boolean).join(' ／ '))}</small></div>${tag(m.state,tone(m.state))}</div>`).join('')}
      ${j.years?`<p>必要経験 ${j.years}年 ／ 本人 ${p.years==null?'未登録':p.years+'年'}</p>`:''}
      ${checks.length?`<div class="dv-caution">${h(checks.join(' ・ '))}</div>`:''}
      ${j.training&&j.training!=='未確認'?`<p>案件の研修欄　${h(j.training)}</p>`:''}
      <p>修了後も、実務経験・資格・就業条件を個別に確認してください。</p>
      ${v.underway.length||v.completed.length?button('dvLog','該当者の受講履歴を見る','','outline-primary btn-sm'):''}
    </div>`
  }
  function historyItem(item,candidates){
    return `<article class="dv-history">
      <div class="dv-line"><div>${tag(item.status,tone(item.status))} ${item.sample?tag('サンプル','quiet'):''} <small>${h(item.start)} 〜 ${h(item.end||'終了日未定')}</small></div>
      <div class="dv-actions">${button('dvEdit','編集',item.id,'outline-primary btn-sm')}${button('dvRemove','削除',item.id,'outline-danger btn-sm')}</div></div>
      <h3>${h(item.name)}</h3><p>${h(item.org||'実施機関未登録')}</p>
      <dl class="dv-facts">${fact(item.status==='修了'?'取得スキル':'学習項目',item.skills)}${fact('試験結果',item.result)}${fact('修了証',[item.certificate,item.reference].filter(Boolean).join(' ・ '))}</dl>
      ${item.url?`<a class="dv-job" href="${h(item.url)}" rel="noreferrer noopener" target="_blank">修了証を開く（別タブ）</a>`:''}
      ${item.status!=='中止'&&item.skills&&afterTraining(candidates,item).length?related(item,candidates):''}
      ${item.note?`<p class="dv-copy">${h(item.note)}</p>`:''}
    </article>`
  }
  function training(){
    const {w,p,j,jobs,personal}=state()
    start('training',p.id)
    const log=historyFor(w,p),filtered=log.filter(l=>!filter||l.status===filter)
    const v=j?assess(w,p,j,log):null
    const candidates=opportunities(w,p,jobs)
    const offered=courseChoices(w,p,j)
    list=v?.suggestions||[]
    const other=offered.filter(c=>!list.some(x=>x.org===c.org&&x.name===c.name&&x.origin===c.origin))
    const suggested=list.length
    list.push(...other)
    const choices=(personal?'':select('pid','エンジニア',w.people.map(e=>[e.id,e.name]),p.id))+(jobs.length?select('job','照合する案件',jobs.map(job=>[job.id,job.title+'（'+job.stage+'）']),j?.id):'')
    return `<div class="bs17 dv" id="dv-training">${section(
      heading('研修と人材マッチング',p.name+'　'+(p.role||'職種未登録'),button('dvNew','受講履歴を追加','','primary','plus')+button('personView','スキルシート',p.id))+
      `<div class="dv-filters">${choices}</div>
      <div class="dv-columns"><div>${v?skillView(v,j,p):empty(personal?'案内された案件があると、必要な技術を照合できます。':'照合できる担当案件がありません。')}</div>
      <div><div class="dv-line"><h3>不足スキルに合う研修　${suggested}件</h3>${personal?'':'<a href="#promo" class="dv-job">派遣元の研修制度</a>'}</div>
      ${suggested?list.slice(0,suggested).map((c,i)=>program(c,i,candidates)).join(''):empty(!v?'案件を選択すると、研修候補を表示します。':!v.missing.length?'実務レベル2以上の技術がそろっています。':v.missing.every(m=>m.trained||m.pending)?'受講履歴に記録済みです。進捗や実務レベルをご確認ください。':'該当する研修がありません。研修の対象スキルや派遣社員の受講条件を確認してください。')}
      ${other.length?`<details class="dv-all"><summary>ほかの研修制度を見る（${other.length}件）</summary>${other.map((c,i)=>program(c,suggested+i,candidates)).join('')}</details>`:''}
      <p>派遣元の掲載分と求人添付の研修を照合します。対象外は除き、条件付き・未確認は区別しています。</p></div></div>`)}
      ${cohortChart(w)}
      ${section(heading('研修受講履歴',p.name+'　全'+log.length+'件 ・ 修了 '+log.filter(x=>x.status==='修了').length+'件',select('dvFilter','受講状況',[['','すべて'],...states],filter))+
        (filtered.length?paged(filtered,page,item=>historyItem(item,candidates),'研修受講履歴'):empty(log.length?noData:'まだ履歴がありません。研修候補または「受講履歴を追加」から登録できます。')),'dv-log')}
    </div>`
  }

  function standbyRow(row){
    const {p,entry,days,cost,since,active,next,state:mode,leads,freeFarm}=row
    const {w}=state()
    const chosen=leads.find(r=>r.j.id===entry.candidate)
    const shown=[...new Set([chosen,...leads].filter(Boolean))]
    const urgency=entry.follow&&entry.follow<=w.today
    const lead=({j,v,ordered,seats,start})=>`<div class="dv-lead">
      <div class="dv-line"><span>${jobLink(j)} ${chosen?.j.id===j.id?tag('選択中'):''}</span>${tag(ordered?'受注済・空き'+seats+'人':'受注前','quiet')}</div>
      <p>${h(j.city)} ／ ${h(start)}から ・ ${h(v.label)}</p>
      ${v.study.length||v.cert.length||v.unknown.length||v.soft.length?`<small>${h([...v.study,...v.cert,...v.unknown.map(x=>x+'未確認'),...v.soft.map(x=>x+'（希望）')].join(' ・ '))}</small>`:''}
      <div class="dv-actions">${button('dvCheck', 'スキル照合',p.id+'|'+j.id,'outline-secondary btn-sm')}${button('dvLead','研修を確認',p.id+'|'+j.id,'outline-primary btn-sm')}</div>
    </div>`
    return `<article class="dv-wait">
      <div class="dv-group"><div class="dv-chips">${tag(mode,mode==='配属決定'?'ok':'')} ${p.demo?tag('サンプル','quiet'):''}</div>
      <h3>${h(p.name)}</h3><p>${h([p.role,p.agency].filter(Boolean).join(' ／ '))}</p>
      <div class="dv-chips">${p.skills.filter(s=>s.level>=2).map(s=>tag(s.name,'skill')).join('')}</div>
      <p>就業可能日　${h(p.available||'要相談')}</p>
      <p>別案件への派遣希望　${h(entry.redeploy||'未確認')}</p>
      ${freeFarm?tag('フリーファームリスト掲載中','ok'):''}
      ${active.length?`<p>受講中　${h(active.map(l=>l.name).join('、'))}</p>`:''}
      <div class="dv-actions">${button('dvWait','待機情報を編集',p.id,'primary btn-sm')}${button('dvFor','受講履歴',p.id,'outline-primary btn-sm')}</div></div>
      <div class="dv-group">
      <div class="dv-amount"><strong>${days==null?'日数未確認':days+'日'}</strong><strong>${yen(cost)}</strong></div>
      <p>${since?h(since)+' から'+(!entry.since?'（前の配属の翌日）':''):'待機開始日を入力してください。'}</p>
      <p>日額 ${entry.daily==null?'未入力':yen(entry.daily)} ／ 追加 ${yen(entry.extra||0)}</p>
      <div class="dv-next">${tag(entry.step||'対応未設定','quiet')} ${h(entry.owner||'担当未設定')}
      <p class="${urgency?'dv-due':''}">次回対応　${h(entry.follow||'未設定')}${urgency?(entry.follow===w.today?'（本日）':'（期限超過）'):''}</p>
      ${entry.note?`<p class="dv-copy">${h(entry.note)}</p>`:''}</div></div>
      <div class="dv-group"><h3>${next?'次の配属先':'次回配属候補'}</h3>
      ${next?`<p>${h(next.start)}から</p>${button('follow','配属予定を確認',next.id,'outline-primary btn-sm')}`:
        (entry.candidate&&!chosen?'<p class="dv-due">選択した案件は現在の候補外です。条件と担当範囲をご確認ください。</p>':'')+
        (shown.length?lead(shown[0])+(shown.length>1?`<details><summary>ほかの候補（${shown.length-1}件）</summary>${shown.slice(1).map(lead).join('')}</details>`:''):empty('条件に合う空き枠がありません。'))}
      </div>
    </article>`
  }
  function waiting(){
    start('standby','')
    const {w,jobs}=state()
    const rows=w.people.map(p=>standbyInfo(w,p)).filter(Boolean)
    const waiting=rows.filter(r=>r.waiting),known=waiting.filter(r=>r.cost!=null)
    const amount=known.reduce((n,r)=>n+r.cost,0)
    const due=waiting.filter(r=>r.entry.follow&&r.entry.follow<=w.today).length
    const filtered=rows.filter(r=>!filter||filter==='due'&&r.entry.follow&&r.entry.follow<=w.today||filter===r.state)
    filtered.sort((a,b)=>sort==='follow'?(a.entry.follow||'9999').localeCompare(b.entry.follow||'9999'):(b[sort]??-1)-(a[sort]??-1))
    return `<div class="bs17 dv">${section(heading('待機エンジニア管理',w.today+' 時点 ・ 派遣元の営業と人事用'+(rows.some(r=>r.p.demo)?' ・ サンプルを含む':''),button('tab','人材・経歴','people'))+
      metrics([['待機人数',waiting.length+'人','未配属の研修中・配属決定を含む'],['最長待機',waiting.some(r=>r.days!=null)?Math.max(...waiting.map(r=>r.days||0))+'日':'未確認','開始日未確認 '+waiting.filter(r=>r.days==null).length+'人'],['待機費用の合計',known.length?yen(amount):waiting.length?'未計算':'0円',known.length+'人分 ・ 未計算 '+(waiting.length-known.length)+'人'],['本日までの対応',due+'人','次回対応日が本日以前']])+
      `<details class="dv-help"><summary>日数・費用と配属候補の見方</summary><p>開始日と本日を含む暦日数 × 1日あたりの費用 ＋ 追加費用で試算します。日額・開始日が不明な人は合計から除きます。配属中は一覧から外れ、前の配属が終わると翌日から数えます。</p><p>全員の未配属状況を表示し、次の案件は担当範囲内で探します。期間満了・満員・辞退済み・必須の勤務条件外を除き、受注済みを優先します。受注前の案件や確認が必要な条件も表示します。</p></details>`)+
      waitChart(filtered)+
      section(heading('未配属の一覧',filtered.length+'人 ／ 全'+rows.length+'人',select('dvFilter','状態',[['','すべて'],'待機中','研修中','配属決定','就業相談中',['due','本日までの対応']],filter)+select('dvSort','並び順',[['days','待機日数が長い順'],['cost','費用が高い順'],['follow','次回対応が早い順']],sort))+
        (filtered.length?paged(filtered,page,r=>standbyRow({...r,leads:r.next?[]:opportunities(w,r.p,jobs)}),'未配属の一覧'):empty(rows.length?noData:'現在、未配属のエンジニアはいません。')),'dv-log')}</div>`
  }
  function editCourse(l={},course){
    const {p,w}=state()
    const record=course?{name:course.name,org:course.org,skills:course.skills||course.targets?.join('、'),note:[course.duration,course.cost].filter(Boolean).join(' ／ ')}:l
    const f=form(l.id?'受講履歴を編集':course?'受講予定に追加':'受講履歴を追加',
      `<p><b>${h(p.name)}</b>　本人と派遣元の営業・人事が確認できます。${course?'研修への申し込みは行いません。':''}</p>
      <div class="row g-3">
        ${text('name','研修名',record.name,'text','required maxlength="120"','')}
        ${text('org','実施機関',record.org,'text','maxlength="150"')}
        ${text('status','受講状況',record.status||states[0],states,'required')}
        ${text('start','開始日',record.start||w.today,'date','required '+fieldsForDate)}
        ${text('end','終了予定日・修了日',record.end,'date',fieldsForDate)}
        ${text('skills','学習項目・取得スキル',record.skills,'text','maxlength="240" placeholder="例　Java、SQL"','')}
        ${text('result','試験結果・評価',record.result,'text','maxlength="150" placeholder="例　実技合格、85点"')}
        ${text('certificate','修了証',record.certificate,certificates)}
        ${text('reference','修了証番号',record.reference,'text','maxlength="150"')}
        ${text('url','修了証リンク',record.url,'url','maxlength="600" placeholder="https://"')}
        ${text('note','メモ',record.note,'area','maxlength="500"','')}
      </div><div class="form-text">複数の技術は「、」で区切ってください。修了証は番号やリンクを記録できます。個人情報やアクセスキーを含むURLは入力しないでください。</div>`,
      'training',p.id,'履歴を保存',d=>({...d,key:l.id}),()=>{filter='';page=0;redraw('.dv-log')})
    const fields=f.elements
    function validate(){
      const completed=fields.status.value==='修了'
      fields.end.required=completed
      fields.end.max=completed?w.today:'2099-12-31'
      fields.end.min=fields.start.value||'2000-01-01'
      fields.start.max=['受講中','修了'].includes(fields.status.value)?w.today:'2099-12-31'
      fields.end.closest('label').querySelector('span').innerHTML=completed?'修了日<em>必須</em>':'終了予定日・修了日'
    }
    fields.status.onchange=fields.start.onchange=validate
    validate()
  }
  function editStandby(p){
    const {w,jobs}=state()
    const {entry,since,next,earliest,prior,previousEnd}=standbyInfo(w,p)
    const items=opportunities(w,p,jobs).map(({j})=>[j.id,jobTitle(j)+'（'+labelFor(j)+'）'])
    form('待機情報を編集',`<p><b>${h(p.name)}</b>　派遣元の営業と人事だけに表示します。</p>
      <div class="row g-3">
      ${text('since','待機開始日',since||w.today,'date',`required min="${earliest||'2000-01-01'}" max="${w.today}"`)}
      ${text('owner','担当者',entry.owner,'text','maxlength="80"')}
      ${text('previousEnd','前回の派遣契約終了日',previousEnd,'date',`min="2000-01-01" max="${day(w.today,-1)}" ${prior?'readonly':''}`)}
      ${text('redeploy','別案件への派遣希望',entry.redeploy||'未確認',placementPreferences)}
      <div class="col-12 form-text">${prior?'終了日は直近の配属記録から表示しています。':'派遣契約の終了を確認できた場合だけ、待機開始日より前の終了日を入力してください。'}本人の希望を確認したうえで「希望する」を選ぶと、次の配属が決まるまで面談登録のフリーファームリストに表示されます。</div>
      ${text('daily','1日あたりの費用（円）',entry.daily,'number','min="0" max="100000000" placeholder="未入力なら未計算"')}
      ${text('extra','追加費用の合計（円）',entry.extra,'number','min="0" max="100000000" placeholder="例　研修費や交通費"')}
      ${next?'':text('candidate','次回配属の第一候補',entry.candidate,[['','未選択'],...items],'','')}
      ${text('step','対応状況',entry.step,steps)}
      ${text('follow','次回対応日',entry.follow,'date',fieldsForDate)}
      ${text('note','対応メモ',entry.note,'area','maxlength="500"','')}</div>
      <div class="form-text">候補を選んでも、本人への案内や配属の確定は行いません。追加費用は1回分として加算します。</div>`,
      'standby',p.id,'待機情報を保存',d=>d,()=>{filter='';page=0;redraw('.dv-log')})
  }
  function action(key,id){
    const {w,p}=state()
    switch(key){
      case 'dvLog':filter='';page=0;return redraw('.dv-log')
      case 'dvPage':page=Number(id);return redraw('.dv-log')
      case 'dvFor':return choose(id)
      case 'dvCheck':return choose(...id.split('|'),'match')
      case 'dvLead':return choose(...id.split('|'))
      case 'dvMatch':return choose(id,state().j.id)
      case 'dvWait':return editStandby(w.people.find(x=>x.id===id))
      case 'dvPlan':return editCourse({},list[+id])
      case 'dvNew':return editCourse()
      case 'dvEdit':return editCourse(historyFor(w,p).find(l=>l.id===id))
      case 'dvRemove':{
        const item=historyFor(w,p).find(l=>l.id===id)
        return form('受講履歴を削除',`<p>${h(p.name)} の「${h(item.name)}」（${h(item.start)}開始）を削除します。この操作は元に戻せません。</p>`,'removeTraining',p.id,'削除する',()=>({key:id}),()=>redraw('.dv-log'))
      }
    }
  }
  function change(k,value){
    if(k==='dvSort')sort=value
    else filter=value
    page=0
    redraw('.dv-log')
  }
  return {training,waiting,action,change,reset}
}

