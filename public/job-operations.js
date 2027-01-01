import {norm} from './work-model.js'
import {icon as I} from './icons.js'
import {safe as h} from './locations.js'
import {activeAlert} from './publication.js'

// Only search the client board already scoped to this member and organisation.
export const operationFilters=['一覧','発行中','停止中','期間終了','下書き','発注済み','削除済み']
export const operationSorts=['更新が新しい順','勤務終了が近い順','求人名順']
export function operationStatus(p,today){
  return p.status==='発行中'&&p.terms.end&&p.terms.end<today?'期間終了':p.status
}
export function matchesPosting(p,query){
  const terms=String(query).normalize('NFKC').trim().split(/\s+/).map(norm).filter(Boolean)
  if(!terms.length)return true
  const t=p.terms
  const fields=[p.id,p.source,p.client,t.title,t.task,t.city,t.site,t.dept,t.contact,t.skills,t.certs,
    t.nice,t.start,t.end,t.shift,t.remote,...p.targets.map(v=>v.name)].filter(Boolean).map(norm)
  return terms.every(term=>fields.some(field=>field.includes(term)))
}
export function operationResults(items,today,query,filter,order){
  const count=Object.fromEntries(operationFilters.map(s=>[s,0]))
  const rows=[]
  for(const p of items){
    if(!matchesPosting(p,query))continue
    const status=operationStatus(p,today)
    count[status]++
    if(status!=='削除済み')count['一覧']++
    if(filter==='一覧'?status!=='削除済み':filter===status)rows.push(p)
  }
  const end=p=>p.terms.end||'9999-12-31'
  rows.sort((a,b)=>order==='求人名順'?a.terms.title.localeCompare(b.terms.title,'ja'):
    order==='勤務終了が近い順'?end(a).localeCompare(end(b)):b.updated.localeCompare(a.updated))
  return {count,rows}
}
export function operationButtons(p,today,act,withDetails=true){
  const detail=withDetails?act(p,'details','詳細・履歴','secondary'):''
  if(p.status==='発注済み'||p.jobId)return detail+(p.jobId?act(p,'work','案件を開く','primary'):'')
  if(p.status==='削除済み')return detail+act(p,'restore','下書きに復元','secondary','rotate-ccw')
  const draft=p.status==='下書き',live=p.status==='発行中',expired=p.terms.end&&p.terms.end<today
  if(!(draft||live||p.status==='停止中'))return detail
  const edit=act(p,'edit',draft?(p.version?'編集・再発行':'編集・発行'):live&&expired?'更新・再掲載':'修正・更新','primary')
  const listing=draft||expired?'':live?act(p,'pause','一時停止','secondary'):act(p,'resume','再掲載','secondary op-resume')
  return detail+edit+listing+act(p,'remove','削除','secondary sv-danger op-remove')
}

export function operationSearch({org,search,order,button}){
  return `<section class="card op-search">
    <div class="op-org"><div class="w-actions">${I('building-2',19)}<strong>派遣先企業</strong>${org}
      ${button('addClient','企業を追加','','textBtn','plus')}</div>
      ${button('reload','再読み込み','','textBtn','rotate-ccw')}</div>
    <form role="search" aria-label="自社の求人を検索" class="op-find">
      <label class="sv-search">${I('search',18)}<input type="search" aria-label="求人を検索" name="query" value="${h(search)}" placeholder="求人名・求人ID・勤務地など" autocomplete="off" maxlength="160"></label>
      <button type="submit" class="primary">検索</button>
      ${button('resetOps','条件をクリア','','textBtn')}
    </form>
    <p class="op-hint">スキルや発行先でも検索できます。複数の条件はスペースで区切ってください。</p>
    <div class="sv-tabs" role="group" aria-label="掲載状況"></div>
  </section>
  <div class="op-sort"><h2 id="op-count" role="status"></h2><label class="w-pick">
    <select data-op-sort aria-label="求人の並び順">${operationSorts.map(s=>`<option ${s===order?'selected':''}>${s}</option>`).join('')}</select>${I('chevron-down',16)}</label></div>
  <div id="sv-list"></div>`
}

export function operationCard(p,today,{badge,signal,actions}){
  const t=p.terms,status=operationStatus(p,today)
  const targets=p.targets
  const meta=[t.city,t.site,t.dept].filter(Boolean).join(' · ')||'勤務地未定'
  const dates=[t.start||'未定',t.end||'未定'].join(' 〜 ')
  const issued=['発行中','停止中','期間終了'].includes(status)
  const targetText=p.awarded?'発注先　'+p.awarded:issued?
    '発行先 '+targets.length+'社　確認済み '+targets.filter(a=>a.read).length+'社　回答 '+targets.filter(a=>a.reply).length+'社'+(targets.some(a=>a.paused)?'　個別停止 '+targets.filter(a=>a.paused).length+'社':''):
    status==='下書き'?'発行先 '+targets.length+'社を選択中':'削除済み'
  const hint=p.jobId||p.status==='発注済み'?'発注確定後の求人は変更できません。案件の内容は「案件を開く」で確認できます。':
    status==='削除済み'?'再発行するには、下書きに復元して内容と発行先を確認してください。':
    status==='停止中'&&t.end<today?'勤務期間が終了しました。「修正・更新」で勤務終了日を変更してから再掲載してください。':
    status==='期間終了'?'現在は掲載されていません。「更新・再掲載」で勤務終了日を延長すると再掲載されます。':''
  return `<article class="card op-card" tabindex="-1" data-post-id="${h(p.id)}" aria-label="${h(t.title)}">
    <div class="op-top"><div>${badge(status)}${p.demo?'<small>サンプル</small>':''}
      <small class="op-id">求人ID　${h(p.id)}</small></div>
      <small>${p.version?'第'+p.version+'版　':''}最終更新　${h(p.updated)}</small></div>
    <h3>${h(t.title)}</h3>
    <div class="op-facts"><span>${I('map-pin',16)}${h(meta)}</span><span>${I('users',16)}${t.count?h(t.count)+'人':'人数未定'}</span><span>${I('calendar-days',16)}${h(dates)}</span></div>
    ${signal(activeAlert(p,today))}
    ${hint?`<p class="op-hint">${hint}</p>`:''}
    <div class="op-actions"><strong>${h(targetText)}</strong><div class="w-actions">${actions(p)}</div></div>
  </article>`
}
