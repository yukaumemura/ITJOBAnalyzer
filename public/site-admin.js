import {icon as I} from './icons.js'
import {safe as esc} from './locations.js'
import {expenseCall} from './expense-store.js'
import {states,yen,expenseLabel} from './expense-model.js'
import {openExpenses} from './expenses.js'

const me={desk:'hr',key:'hr'}
const tools=[
 ['ApplicationListPage','申請一覧・審査','clipboard-list'],
 ['PaymentManagementPage','支給管理','wallet'],
 ['ApplicantManagementPage','申請者管理','users'],
 ['MasterManagementPage','マスタ管理','database'],
 ['ReportPage','集計・CSV出力','chart-column-big']
]
const siteLinks=[
 ['#adminSupport','お問い合わせ対応','circle-question-mark'],
 ['#jobOps','求人管理','briefcase-business'],
 ['#jobHistory','求人発行履歴','file-text'],
 ['#work','案件・派遣管理','building'],
 ['https://review.example.invalid/monitor-inbox','モニターレビュー','external-link']
]
const symbol=(name)=>`<span class="sa-ico">${I(name,21)}</span>`
export function adminSummary(items){
 const pending=items.filter(a=>['submitted','under_review'].includes(a.status))
 const unpaid=items.filter(a=>a.status==='approved')
 const paid=items.filter(a=>a.status==='paid')
 return {pending,unpaid,paid}
}
function summary(items){
 const {pending,unpaid,paid}=adminSummary(items)
 const stats=[['審査待ち・確認中',pending,0],['支給待ち',unpaid,1],['支給済み',paid,1]]
 return `<div class="sa-metrics">${stats.map(([name,rows,i])=>`<button type="button" data-expense="${tools[i][0]}">
  <span>${name}</span><strong>${rows.length}<small> 件</small></strong>
  <span>${yen(rows.reduce((n,r)=>n+Number(i?r.approvedAmount:r.requestedAmount),0))}</span></button>`).join('')}</div>
  <div class="sa-queue"><h3>審査が必要な申請</h3>${pending.length?pending.slice(0,5).map(a=>`<button type="button" data-expense="ApplicationListPage" data-request="${esc(a.applicationId)}"><span>${esc(a.applicantName)}<small>${expenseLabel(a)}　${esc(a.applicationId)}</small></span><span>${esc(a.client)}<small>${esc(a.targetMonth||a.interviewDate)}</small></span><b>${yen(a.requestedAmount)}</b><em>${states[a.status]}</em></button>`).join(''):'<p>現在、審査が必要な申請はありません。</p>'}</div>`
}
export function mountAdmin(root,account){
 if(!account?.siteAdmin)return
 root.innerHTML=`<div class="sa-home">
  <div class="sa-header"><div><div class="sa-owner">${I('shield-check',18)}サイト管理者　${esc(account.adminId)}</div><h1>サイト管理</h1></div>
  <div><a href="#adminSettings">管理者ID・パスワード変更</a><a href="#adminLogout">管理者ログアウト</a></div></div>
  <div class="sa-layout">
   <section class="card sa-panel"><header><h2>面接交通費・通勤費</h2><button type="button" data-reload>${I('rotate-ccw',16)}更新</button></header>
    <div data-overview aria-live="polite"></div>
    <nav class="sa-tools" aria-label="面接交通費・通勤費の管理">${tools.map(([id,label,ico])=>`<button type="button" data-expense="${id}">${symbol(ico)}${label}</button>`).join('')}</nav>
    <p class="sa-note">本体の試作用申請を表示しています。支給済みの登録で実際の送金は行われません。</p>
   </section>
   <section class="card sa-panel"><h2>サイト運営</h2>
    <nav class="sa-links" aria-label="サイト運営">${siteLinks.map(([href,label,ico])=>`<a href="${href}" ${href.startsWith('https:')?'target="_blank" rel="noopener noreferrer"':''}>${symbol(ico)}${label}</a>`).join('')}</nav>
    <p class="sa-note">モニター版の申請は各端末に保存されます。届いた感想は「モニターレビュー」から確認できます。</p>
   </section>
  </div>
 </div>`
 const overview=root.querySelector('[data-overview]'),reload=root.querySelector('[data-reload]')
 async function refresh(){
  if(!overview.isConnected||reload.disabled)return
  reload.disabled=true
  if(!overview.childElementCount)overview.textContent='申請を確認しています…'
  try{
   const result=await expenseCall({desk:me.desk,actor:me.key,action:'open'})
   if(overview.isConnected)overview.innerHTML=summary(result.items)
  }catch(err){
   if(overview.isConnected)overview.innerHTML=`<p role="alert">${esc(err.message)} ${[401,403,423].includes(err.status)?'<a href="#admin" data-reauth>ログインを確認</a>':''}</p>`
  }finally{reload.disabled=false}
 }
 root.onclick=event=>{
  const button=event.target.closest('button')
  if(event.target.closest('[data-reauth]'))location.reload()
  if(button===reload)refresh()
  if(button?.dataset.expense)openExpenses({me,admin:true,initialPage:button.dataset.expense,requestId:button.dataset.request,onClose:refresh})
 }
 refresh()
}
