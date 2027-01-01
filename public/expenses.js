import {states,titles,clock,formatDate,routeCost,routeMinutes,legTotal,yen,fileInfo,daysToKeep,isCommute,expenseLabel,monthlyQuote,claimMinutes} from './expense-model.js'
import {expenseCall,localTrial,fileLimit} from './expense-store.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'
const status='ApplicationStatusPage'
const list='ApplicationListPage',details='ApplicationDetailPage',review='ApplicationReviewPage',payments='PaymentManagementPage',people='ApplicantManagementPage',master='MasterManagementPage',report='ReportPage'
export {btn,main,box,tag,description,fileLabel,sampleDocument,taskbar}
const fileLabel={receiptFile:'領収書',routeFile:'経路検索結果'}
const btn=(k,t,id='',style='')=>`<button type="button" data-action="${k}" data-id="${h(id)}" class="${style}">${t}</button>`
const main=(k,t,id)=>btn(k,t,id,'ex-primary')
const go=(p,t=titles[p])=>btn('go',t,p)
const tag=s=>`<span class="ex-tag" data-status="${s}">${states[s]}</span>`
const opts=(options,v)=>options.map(x=>`<option ${v===x?'selected':''} value="${h(x)}">${h(x)}</option>`).join('')
const box=(k,t,v='',type='text',required=false,attr='')=>{
 const common=`name="${k}" aria-label="${h(t)}" ${required?'required':''} ${attr}`
 const input=Array.isArray(type)?`<select class="form-select" ${common}>${opts(type,v)}</select>`:
 type==='area'?`<textarea class="form-control" rows="3" ${common}>${h(v)}</textarea>`:
 `<input class="form-control" type="${type}" ${common} value="${h(v)}" ${type==='number'?'min="0" step="1" inputmode="numeric"':type==='text'&&!attr.includes('maxlength=')?'maxlength="150"':''}>`
 return `<label class="ex-field input-group"><span class="input-group-text">${t}${required?'<b aria-hidden="true"> *</b>':''}</span>${input}</label>`
}
const pairs=items=>`<dl class="ex-pairs">${items.map(([k,v])=>`<div><dt>${k}</dt><dd>${h(v||'—')}</dd></div>`).join('')}</dl>`
const table=(heads,rows,empty='該当する記録はありません。')=>rows.length?
 `<div class="ex-scroll"><table><thead><tr>${heads.map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<p class="ex-empty">${empty}</p>`
const taskbar=(...items)=>`<div class="ex-actions">${items.filter(Boolean).join('')}</div>`
const text=t=>`<p class="ex-hint">${t}</p>`
const totals=rows=>`<div class="ex-total"><span>${rows.length} 区間</span><span>合計移動時間 <b>${clock(routeMinutes(rows))}</b></span><strong>${yen(routeCost(rows))}</strong></div>`
const pending=a=>['submitted','under_review'].includes(a.status)
function download(blob,name){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=name
 const menu=document.querySelector('dialog.ex-app[open]')||document.querySelector('.ex-history')
 link.dataset.expenseDownload='local'
 menu.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function sampleDocument(key,rows,monthly=false,days=''){
 const paper=document.createElement('canvas')
 paper.width=720;paper.height=260
 const c=paper.getContext('2d')
 c.fillStyle='#f1f8f8';c.fillRect(0,0,paper.width,paper.height)
 c.fillStyle='#087a73';c.fillRect(0,0,9,paper.height)
 c.font='bold 25px sans-serif';c.fillText((monthly?'通勤費':'面接交通費')+'申請　／　'+fileLabel[key]+'の添付テスト',36,54)
 c.fillStyle='#15354a';c.font='22px sans-serif'
 c.fillText(rows.length+' 区間　　　'+clock(claimMinutes({kind:monthly?'commute':'interview',routes:rows}))+'　　　'+yen(monthly?monthlyQuote(rows,days).amount:routeCost(rows)),36,115)
 c.fillStyle='#9e342b';c.font='bold 21px sans-serif'
 c.fillText('サンプル資料　・　証明書や領収書として使用できません',36,209)
 return fileInfo({name:'テスト用'+fileLabel[key]+'.png',data:paper.toDataURL('image/png').split(',')[1]},fileLimit)
}
function downloadFile(f){
 const bytes=Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))
 download(new Blob([bytes],{type:f.type}),f.name)
}
function downloadReport(rows){
 const data=[['申請番号','申請種別','氏名','派遣会社','面接日','通勤対象月','通勤日数','案件先企業名','支店名／工場名','勤務地','応募求人','申請日時','審査状況','移動時間（分）','時間の集計単位','申請金額','支給予定額','支給方法','支給日時','支給額'],
  ...rows.map(a=>[a.applicationId,expenseLabel(a),a.applicantName,a.staffingCompanyName,a.interviewDate,a.targetMonth,a.days,a.client,a.branch,a.workplace,a.jobTitle,formatDate(a.appliedAt),states[a.status],claimMinutes(a),isCommute(a)?'片道':'面接1回',a.requestedAmount,a.approvedAmount,a.paymentMethod,formatDate(a.payment?.at),a.payment?.amount])]
 const quote=v=>{const raw=String(v??'');return '"'+(/^\s*[-=+@]/.test(raw)?"'":'')+raw.replaceAll('"','""')+'"'}
 download(new Blob(['\ufeff'+data.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'交通費申請.csv')
}
function history(a){
 return a.history?.length?'<h3>審査履歴</h3>'+table(['日時','状況','担当者','コメント・支給予定額'],a.history.slice().reverse().map(r=>[h(formatDate(r.at)),tag(r.status),h(r.by),h([r.comment,r.amount!=null?yen(r.amount):''].filter(Boolean).join('　'))])):''
}
function monthlyDetails(a){
 const quote=monthlyQuote(a.routes,a.days)
 const dist=r=>r.km===''||r.km==null?'—':h(String(r.km))+' km'
 const cost=r=>monthlyQuote([r],a.days).amount
 const km=a.routes.reduce((sum,r)=>sum+Number(r.km||0),0)
 const legs=table(['出発地・到着地','移動手段・区分','乗車区間・経路','片道時間','片道距離','片道運賃','1か月定期代','月額'],a.routes.map(r=>[
  h(r.departurePoint)+' → '+h(r.arrivalPoint),h(r.transportationType||'未設定')+' ・ '+h(r.tripUnset?'未設定':r.trip),
  h(r.boardingSection)+'<br>往路　'+h(r.outboundRoute)+(r.trip==='往復'?'<br>復路　'+h(r.returnRoute):''),
  h(r.travelTime||'—'),dist(r),yen(r.oneWayFare),yen(r.pass),yen(cost(r))]))
 const distance=a.routes.every(r=>r.km!==''&&r.km!=null)?'<span>片道距離 '+Math.round(km*100)/100+' km</span>':''
 return legs+`<div class="ex-total"><span>${a.routes.length} 区間</span>${distance}<span>合計移動時間（片道） <b>${clock(claimMinutes(a))}</b></span><strong>月額 ${yen(quote.amount)}</strong></div>`
}
function description(a,preview=false){
 const rows=a.routes||[]
 const visit=isCommute(a)?[['通勤対象月',a.targetMonth],['月の通勤日数',a.days===''?'—':a.days+' 日'],['案件先企業名',a.client],['支店名／工場名',a.branch],['勤務地',a.workplace]]:
  [['応募求人名',a.jobTitle],['面接日時',[a.interviewDate,a.interviewStartTime].join(' ')],['面接先',[a.client,a.branch,a.interviewLocation].filter(Boolean).join('　')],['面接担当者',a.interviewerName]]
 return `<div class="ex-between"><h3>${expenseLabel(a)}　${h(a.applicationId||'申請番号は送信時に発行します')}</h3>${preview?'':tag(a.status)}</div>
 ${pairs([['申請者氏名',a.applicantName],['派遣会社名',a.staffingCompanyName],['メールアドレス',a.email],['電話番号',a.phoneNumber],...visit,['案件担当営業名',a.sales],['申請日',formatDate(a.appliedAt)]])}
 <h3>申請経路</h3>
 ${isCommute(a)?monthlyDetails(a):table(['出発地・到着地','交通機関・区分','乗車区間・経路','片道時間','片道金額','往復金額','金額'],rows.map(r=>[h(r.departurePoint)+' → '+h(r.arrivalPoint),h(r.transportationType||'未設定')+' ・ '+h(r.tripUnset?'未設定':r.trip),h(r.boardingSection)+'<br>往路　'+h(r.outboundRoute)+(r.trip==='往復'?'<br>復路　'+h(r.returnRoute):''),h(r.travelTime||'—'),yen(r.oneWayFare),r.trip==='往復'?yen(r.roundTripFare):'—',yen(legTotal(r))]))+totals(rows)}
 ${pairs([['申請金額',yen(a.requestedAmount)],['支給予定額',yen(a.approvedAmount)],['支給方法',a.paymentMethod],['振込先',a.bankAccount],['管理者コメント',a.adminComment],['承認者名',a.approverName],['承認日時',formatDate(a.approvedAt)],['支給日時',formatDate(a.payment?.at)],['備考',a.note]])}
 <h3>添付ファイル</h3><div class="ex-files">${a.files?.map(f=>preview?h(fileLabel[f.key]+'　'+f.name):btn('file',I('file-text',16)+h(fileLabel[f.key]+'　'+f.name),f.ref)).join(' ')||'添付なし'}</div>${preview?'':history(a)}`
}
export function historyFor(session,monthly){
 const items=session.items.filter(a=>isCommute(a)===monthly)
 const ids=new Set(items.map(a=>a.applicationId))
 return {...session,items,notifications:session.notifications.filter(n=>ids.has(n.applicationId))}
}
// Applicant history is a full My Page section. Only the review tools open a dialog.
export function openExpenses({me,monthly=false,admin=false,canReview=false,initialPage,requestId,onClose,mount,onEdit,onCancel,replaceWarning}){
 if(!mount&&(!admin||document.querySelector('dialog.ex-app')))return
 const dialog=mount||document.createElement('dialog')
 if(!mount){
  dialog.className='ex-app';dialog.setAttribute('aria-labelledby','ex-title');document.body.append(dialog)
 }
 const active=()=>mount?mount.isConnected:dialog.open
 const role=admin
 const historyTitle=monthly?'通勤費申請履歴':titles[status]
 let category=''
 let session=null,page='',busy=false,selected='',message='',filter='',query='',month=''
 const adminActor=me.desk==='boss'?'boss':'hr'
 const current=()=>session?.items.find(x=>x.applicationId===selected)
 const actor=()=>role?{key:adminActor,desk:adminActor,name:adminActor==='boss'?'派遣元責任者':'派遣元・人事'}:me
 const showError=msg=>{
  const el=dialog.querySelector('[role=alert]')
  if(el){el.textContent=msg;el.hidden=false;el.scrollIntoView({block:'nearest'})}
 }
 async function call(action,data={},id=''){
  const who=actor()
  const res=await expenseCall({desk:who.desk,actor:who.key,operatorName:who.name,action,id,data,revision:session?.revision})
  session=role?res:historyFor(res,monthly)
  return res
 }
 function nav(target,notice=''){message=notice;page=target;render()}
 const closeButton=role?`<button type="button" data-action="close" aria-label="交通費申請を閉じる">${I('x',23)}</button>`:''
 const suspended=()=>session.applicants.some(a=>a.actor===me.key&&a.suspended)
 async function openPage(target){
  page=''
  dialog.dataset.page='loading'
  dialog.innerHTML=`<header><h2 id="ex-${role?'title':'history-title'}">${role?'面接交通費・通勤費の審査':historyTitle}</h2>${closeButton}</header>
   <div class="ex-body"><p class="ex-hint" role="status">申請情報を読み込んでいます…</p></div>`
  try{
   await call('open')
   if(!active())return
   selected='';resetFilters()
   if(role&&requestId&&session.items.some(a=>a.applicationId===requestId)){
    selected=requestId;requestId='';nav(details)
   }else if(role)nav([list,payments,people,master,report].includes(target)?target:list)
   else nav(status,suspended()?'受付停止中です。管理者にご確認ください。':'')
  }catch(error){
   if(!active())return
   const expired=[401,423].includes(error.status)||role&&error.status===403
   dialog.querySelector('.ex-body').innerHTML=`<p role="alert">${h(error.message||'申請情報を読み込めませんでした。')}</p>
     ${taskbar(role&&btn('close','閉じる'),expired?(role?'<a href="/?page=admin">管理者ログイン</a>':'<a href="#login">マイページにログイン</a>'):main('retry','再読み込み',target||''))}`
  }
 }
 function filtered(){
  return session.items.filter(a=>(!filter||a.status===filter)&&(!month||(a.targetMonth||a.interviewDate)?.startsWith(month))&&
   (!category||category===(isCommute(a)?'commute':'interview'))&&
   [a.applicationId,expenseLabel(a),a.applicantName,a.client,a.branch,a.workplace,a.jobTitle,a.staffingCompanyName].join(' ').toLowerCase().includes(query.toLowerCase().trim()))
 }
 function filters(){
  const byKind=role?`<select name="category" aria-label="申請種別"><option value="">すべての申請</option><option value="interview" ${category==='interview'?'selected':''}>面接交通費</option><option value="commute" ${category==='commute'?'selected':''}>通勤費</option></select>`:''
  return `<div class="ex-filters"><input type="search" name="q" aria-label="申請を検索" placeholder="番号・氏名・会社・${monthly?'勤務地':'求人名'}" value="${h(query)}">${byKind}
   <select aria-label="審査状況" name="filter"><option value="">すべての状況</option>${Object.entries(states).filter(([k])=>!role||k!=='draft').map(([k,v])=>`<option value="${k}" ${filter===k?'selected':''}>${v}</option>`).join('')}</select>
   <input type="month" name="month" aria-label="${role?'面接月・通勤対象月':monthly?'通勤対象月':'面接月'}" value="${h(month)}">${btn('reset','クリア')}</div>`
 }
 function listing(rows){
  return table(['申請番号・申請者',role?'種別・対象日／月・案件先':monthly?'通勤対象月・勤務先':'面接日・面接先','申請金額','支給予定額','添付','審査状況','操作'],rows.map(a=>[
   h(a.applicationId)+'<br><b>'+h(a.applicantName||'氏名未設定')+'</b>'+(role?'':'<br><small>'+(a.appliedAt?'申請 ':'更新 ')+formatDate(a.appliedAt||a.updatedAt)+'</small>'),
   (role?'<b>'+expenseLabel(a)+'</b><br>':'')+h(a.targetMonth||a.interviewDate||'未設定')+'<br>'+h(a.client||'未設定')+
    (isCommute(a)?'<br><small>'+h([a.branch,a.workplace].filter(Boolean).join('　'))+'</small>':role||!a.jobTitle?'':'<br><small>'+h(a.jobTitle)+'</small>'),
    yen(a.requestedAmount),yen(a.approvedAmount),a.files.length+' 件',tag(a.status),btn('open','詳細',a.applicationId)
  ]),role?'該当する申請はありません。申請者が送信すると、この一覧に表示されます。':'該当する申請はありません。「新規申請」から作成できます。')
 }
 function applicantStatus(){
  const a=current()
  if(a)return taskbar(btn('backList','履歴一覧に戻る'),
   ['draft','returned','submitted','under_review'].includes(a.status)&&btn('cancelRequest','申請を取り消す',selected,'ex-danger'),
   !suspended()&&['draft','returned'].includes(a.status)&&main('resume',a.status==='returned'?'修正して再申請':'下書きを編集',selected))+description(a)
  return notifications()+filters()+'<div data-results>'+listing(filtered())+'</div>'
 }
 function notifications(){
  return session.notifications.length?`<details><summary>最新の通知　${h(session.notifications[0].label)}　${formatDate(session.notifications[0].at)}</summary>${session.notifications.slice(0,10).map(n=>text(h(n.applicationId)+'　'+h(n.label)+'　'+formatDate(n.at))).join('')}</details>`:''
 }
 function reportView(){
  const rows=filtered()
  const sums=rows.reduce((o,a)=>({claim:o.claim+Number(a.requestedAmount||0),approved:o.approved+Number(a.approvedAmount||0),paid:o.paid+Number(a.payment?.amount||0)}),{claim:0,approved:0,paid:0})
  return `<div class="ex-metrics">${[['申請件数',rows.length+' 件'],['申請金額',yen(sums.claim)],['承認累計',yen(sums.approved)],['支給済み',yen(sums.paid)]].map(([label,value])=>`<div>${label}<b>${value}</b></div>`).join('')}</div>`+listing(rows)
 }
 function adminView(){
  const a=current()
  if(page===list)return notifications()+filters()+'<div data-results>'+listing(filtered())+'</div>'
  if(page===details)return description(a)+taskbar(go(list,'一覧へ'),pending(a)&&main('go','審査する',review),a.status==='approved'&&main('go','支給管理へ',payments))
  if(page===review)return `<div class="ex-review"><h3>${h(a.applicantName)}　申請額 ${yen(a.requestedAmount)}</h3>
    ${box('approvedAmount','支給予定額（円）',a.requestedAmount,'number',false,'max="'+a.requestedAmount+'"')}
    ${box('comment','管理者コメント','','area',false,'maxlength="500" placeholder="差し戻し・却下の場合は理由を入力"')}
    ${taskbar(go(details,'詳細へ戻る'),a.status==='submitted'&&btn('judge','確認中にする','under_review'),btn('judge','差し戻し','returned'),btn('judge','却下','rejected','ex-danger'),main('judge','承認する','approved'))}</div>`+description(a)
  if(page===payments){
   const rows=session.items.filter(x=>['approved','paid'].includes(x.status))
   return text('承認済みの申請を支給済みに変更できます。試作の記録のみで、送金は行いません。')+table(['申請者・申請番号','支給方法','支給予定額','状況','支給処理'],rows.map(x=>[expenseLabel(x)+'　'+h(x.targetMonth||x.interviewDate||'')+'<br>'+h(x.applicantName)+'<br>'+btn('open',h(x.applicationId),x.applicationId,'ex-text'),h(x.paymentMethod)+'<br>'+h(x.bankAccount),yen(x.approvedAmount),tag(x.status),x.payment?formatDate(x.payment.at):main('pay','支給済みに登録',x.applicationId)]))
  }
  if(page===people)return text('受付停止中は新規申請と再申請ができません。過去の申請は引き続き確認できます。')+
   table(['氏名','派遣会社','連絡先','申請数','受付'],session.applicants.map(p=>[h(p.applicantName),h(p.staffingCompanyName),h(p.email)+'<br>'+h(p.phoneNumber),session.items.filter(r=>r.actor===p.actor).length+' 件',btn('toggle',p.suspended?'受付を再開':'受付を停止',p.actor)]))
  if(page===master)return text('追加した項目は新しい申請の選択肢に反映されます。既存の記録は保持されます。')+
   [['type','交通機関',session.types],['company','派遣会社',session.companies]].map(([k,label,values])=>`<h3>${label}</h3><div class="ex-filters">${box(k,label+'名','')}${main('master','追加',k)}</div>
    <div class="ex-chips">${values.map((v,i)=>btn('unmaster',h(v)+' ×',k+'-'+i)).join('')||'登録なし'}</div>`).join('')
  if(page===report)return `<div class="ex-between"><h3>面接月・通勤対象月別の集計</h3>${main('export','CSV出力')}</div>`+filters()+'<div data-results>'+reportView()+'</div><details><summary>操作履歴</summary>'+table(['日時','操作担当','操作','申請番号'],session.logs.map(l=>[formatDate(l.at),h(l.name),h(l.action),h(l.applicationId)]))+'</details>'
 }

 function render(){
  const tabs=role?'<nav aria-label="交通費申請メニュー">'+[list,payments,people,master,report].map(k=>`<button type="button" data-action="menu" data-id="${k}" ${k===page||k===list&&[details,review].includes(page)?'aria-current="page"':''}>${titles[k]}</button>`).join('')+btn('refresh','再読込','','ex-text')+'</nav>':''
  const tools=role?closeButton:'<div class="ex-files">'+btn('refresh',I('rotate-ccw',16)+'再読込')+
    (localTrial||canReview?btn('reviewDesk','審査画面へ'):'')+(!suspended()?main('new',I('plus',16)+'新規申請'):'')+'</div>'
  dialog.dataset.page=page
  dialog.innerHTML=`<header><h2 id="ex-${role?'title':'history-title'}">${role?titles[page]:historyTitle}</h2>${tools}</header>${tabs}
    <div class="ex-body"><p role="alert" hidden></p>${message?'<p class="ex-ok" role="status">'+h(message)+'</p>':''}
    <form autocomplete="off" novalidate>${role?adminView():applicantStatus()}</form>
    <footer>${localTrial?'このブラウザーに保存されます。共有端末では「試し方」から試作データを消去できます。':'申請と審査はログイン中の会員の試作環境内で完結します。'}申請データは最終更新から${daysToKeep}日後、次回の利用時に整理されます。</footer></div>`
  message=''
 }
 const val=k=>dialog.querySelector('form').elements.namedItem(k)?.value||''
 dialog.oninput=dialog.onchange=e=>{
  if(!['q','month','filter','category'].includes(e.target.name))return
  query=val('q');filter=val('filter');month=val('month');category=val('category')
  dialog.querySelector('[data-results]').innerHTML=page===report?reportView():listing(filtered())
 }
 function ask(label,button){
  return new Promise(resolve=>{
   const prompt=document.createElement('dialog')
   prompt.className='ex-ask'
   prompt.innerHTML=`<p>${h(label)}</p>${taskbar(btn('abort','戻る'),main('accept',button))}`
   document.body.append(prompt)
   prompt.onclick=e=>{if(e.target.closest('button'))prompt.close(e.target.closest('button').dataset.action)}
   prompt.onclose=()=>{resolve(prompt.returnValue==='accept');prompt.remove()}
   prompt.showModal()
  })
 }
 function resetFilters(){filter=query=month=category=''}
 async function act(k,id){
  if(k==='close'&&role)return dialog.close()
  if(k==='retry')return openPage(id)
  if(k==='refresh')return openPage(role?list:status)
  if(k==='reviewDesk'&&(localTrial||canReview))return openExpenses({me,admin:true,onClose:()=>{if(active())openPage(status)}})
  if(k==='menu'){resetFilters();selected='';nav(id);return}
  if(k==='new'||k==='resume'){
   if(suspended())throw Error('申請の受付が停止されています。')
   const saved=k==='resume'?current():null
   if(replaceWarning?.(saved)&&!await ask('編集中の'+(monthly?'通勤費':'面接交通費')+'を置き換えます。残す場合は「交通費」に戻って下書き保存してください。','置き換える'))return
   return onEdit(saved)
  }
  if(k==='reset'){resetFilters();render();return}
  if(k==='open'){selected=id;nav(role?details:status);mount?.scrollIntoView({block:'start'});return}
  if(k==='backList'){selected='';nav(status);return}
  if(k==='file'){
   const res=await call('readFile',{ref:id},selected)
   if(active())downloadFile(res.file);return
  }
  if(k==='go')return nav(id)
  if(k==='cancelRequest'){
   if(!await ask('この申請を取り消しますか？ 取消後も履歴を確認できます。','取り消す'))return
   await call('cancel',{},id);onCancel?.(id);nav(status,'取り消しました。');return
  }
  if(k==='judge'){
   const data={status:id,comment:val('comment'),approvedAmount:val('approvedAmount')}
   if(id==='approved'&&(!data.approvedAmount||+data.approvedAmount>current().requestedAmount))throw Error('支給予定額を申請金額以内で入力してください。')
   if(['rejected','returned'].includes(id)&&!data.comment.trim())throw Error('理由を管理者コメントに入力してください。')
   if(!await ask(current().applicantName+' さんの申請を「'+states[id]+'」に変更しますか？'+(id==='approved'?' 支給予定額 '+yen(data.approvedAmount):''),'確定する'))return
   await call('review',data,selected);nav(details,'審査状況を更新しました。');return
  }
  if(k==='pay'){
   const a=session.items.find(x=>x.applicationId===id)
   if(!await ask(a.applicantName+' さんの '+yen(a.approvedAmount)+' を支給済みとして記録しますか？ 実際の送金はありません。','支給済みにする'))return
   await call('paid',{},id);nav(payments,'支給済みに登録しました。');return
  }
  if(k==='toggle'){
   const p=session.applicants.find(x=>x.actor===id)
   if(!await ask(p.applicantName+' さんの申請受付を'+(p.suspended?'再開':'停止')+'しますか？','確定する'))return
   await call('toggle',{actor:id});nav(people,'受付状況を更新しました。');return
  }
  if(k==='master'||k==='unmaster'){
   const [kind,idx]=id.split('-'),remove=k==='unmaster'
   const name=remove?(kind==='type'?session.types:session.companies)[+idx]:val(kind)
   if(remove&&!await ask(name+' を選択肢から外しますか？','外す'))return
   await call('master',{kind,name,remove});nav(master,'マスタを更新しました。');return
  }
  if(k==='export'){if(!filtered().length)throw Error('出力対象の申請がありません。');downloadReport(filtered())}
 }
 dialog.onsubmit=e=>e.preventDefault()
 dialog.onclick=async e=>{
  const b=e.target.closest('[data-action]')
  if(!b||busy&&b.dataset.action!=='close')return
  busy=true
  dialog.setAttribute('aria-busy','true')
  try{await act(b.dataset.action,b.dataset.id)}
  catch(err){showError(err.message||'処理を完了できませんでした。')}
  finally{busy=false;dialog.removeAttribute('aria-busy')}
 }
 if(mount)return openPage(status)
 dialog.oncancel=e=>{e.preventDefault();if(!busy)act('close')}
 dialog.onclose=()=>{window.removeEventListener('hashchange',close);dialog.remove();onClose?.()}
 const close=()=>dialog.close()
 window.addEventListener('hashchange',close)
 dialog.showModal();openPage(initialPage)
}
