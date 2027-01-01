import {agencies,analyze,marketNeeds,orderNeeds,shortages,license} from './gap-model.js'
import {split,norm} from './work-model.js'
import {icon} from './icons.js'
const h=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(a,t,n='',cl='pt-text')=>`<button class="${cl}" data-dg="${a}" data-idx="${n}">${h(t)}</button>`
const picker=(k,t,opts,sel)=>`<label>${t}<span class="pt-pick"><select aria-label="${t}" name="${k}">${opts.map(([v,s])=>`<option value="${h(v)}" ${sel===v?'selected':''}>${h(s)}</option>`).join('')}</select>${icon('chevron-down',16)}</span></label>`
const table=(labels,rows)=>rows.length?`<div class="pt-table"><table><thead><tr>${labels.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map((c,i)=>`<td data-label="${labels[i]}">${c}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`:'<div class="pt-empty">該当する記録はありません。</div>'
const list=s=>h(s.filter(Boolean).join('、')||'指定なし')
const required=j=>[j.years?'関連経験'+j.years+'年以上':'経験年数不問',...j.must,j.shift,j.remote].filter(Boolean).join(' ・ ')
const states=['条件一致','要確認','配置調整','要件不足']
const bar=x=>`<div class="dg-bar">${[x.ready,x.pending,x.blocked,x.missing].map(n=>`<i style="width:${100*n/x.seats}%"></i>`).join('')}</div><small>募集 ${x.seats}人分　条件一致 ${x.ready}人分</small>`
const card=(title,tools,body)=>`<section class="card pt-panel"><div class="pt-row"><h2>${title}</h2>${tools}</div>${body}</section>`
const duration=m=>m?Math.floor(m/12)+'年'+m%12+'か月':'期間未確認'
export async function showGap(root,ctx){
  const {data,rows,prefs:f,modal,filter,date}=ctx
  let w,r,org,parts,search='',type='技術'
  try{
    const res=await fetch('/api/work?analysis=1&role=hr',{cache:'no-store'})
    if(!res.ok)throw Error()
    w=await res.json()
  }catch{
    root.innerHTML='<div class="pt-empty">所属情報を取得できません。ログイン状態を確認してください。</div>'+button('retry','再試行')
    root.onclick=()=>showGap(root,ctx);return
  }
  if(!root.isConnected)return
  function draw(){
    const orders=!!f.orders,own=f.sample==='own',all=agencies(w,own)
    org=all.find(x=>x.name===f.org)||all[0]||{name:w.home,people:[],jobs:[]}
    f.org=org.name
    const clients=[...new Set(org.jobs.map(j=>j.client))].sort()
    if(!clients.includes(f.client))f.client=''
    const prompt=!orders&&!filter.company
    const needs=orders?orderNeeds(org.jobs.filter(j=>!f.client||j.client===f.client),w,f.stage==='all'):prompt?[]:marketNeeds(rows,w,data,f.tech==='all')
    r=analyze(org.people,needs,w)
    const hint=orders?w.today+' 時点の管理案件。募集人数から配属済みの枠を除外。':date+' 時点の架空の派遣求人と、'+w.today+' 時点の所属者を比較。受注状況は不明です。'
    const header=`<section class="card pt-panel"><div class="pt-row"><div class="dg-options"><button data-dg="market" aria-pressed="${!orders}">選択企業の求人</button><button data-dg="orders" aria-pressed="${orders}">派遣元の案件</button></div><div class="pt-actions">${button('help','計算方法')}${button('retry','再集計')}</div></div>
    <div class="dg-filters">${picker('org','所属派遣元',(all.length?all:[org]).map(x=>[x.name,x.name+'（'+x.people.length+'人）']),org.name)}
    ${orders?picker('client','派遣先企業',[['','すべての派遣先'],...clients.map(v=>[v,v])],f.client)+picker('stage','案件の範囲',[['order','受注済み'],['all','依頼・商談も含む']],f.stage):picker('tech','技術の照合条件',[['one','主な技術のみ'],['all','掲載技術すべて']],f.tech)}
    ${w.registered?picker('sample','所属者・管理案件',[['all','サンプルを含む'],['own','登録分のみ']],f.sample):''}
    <a class="secondary" href="${w.registered?'#work':'#register'}">${w.registered?'案件・人材の登録':'会員登録'}</a></div>
    <p>${h(hint)} ${!w.registered?'未登録のため、架空の所属者と案件を表示しています。':own?'所属者・管理案件は登録分のみです。':'架空の所属者・案件を含みます。'}</p></section>`
    root.classList.toggle('dg-orders',orders)
    const kpi=(iconName,t,n,small)=>`<div class="card pt-stat"><span>${icon(iconName,17)}${t}</span><strong>${n}<small> 人分</small></strong><small>${small}</small></div>`
    const summary=`<div class="pt-stats">${kpi('briefcase-business','対象の募集枠',r.seats,needs.length+'件の募集人数')}${kpi('badge-check','条件一致',r.ready,'所属 '+r.roster.length+'人から重複を除外')}${kpi('clock-3','確認後の追加余地',r.pending,'通勤・職種経験などが未確認')}${kpi('users','不足見込み',r.gap,'要件不足 '+r.missing+'人分・配置調整 '+r.blocked+'人分')}</div>`
    const message=prompt?'上の検索欄で企業を選択してください。':!org.people.length?'所属者が未登録のため、不足人数を推定できません。人材・経歴でスキルシートを登録してください。':!needs.length?'対象の募集枠はありません。分析条件をご確認ください。':''
    root.innerHTML=header+(message?'<section class="card pt-empty">'+message+'</section>':summary+recommend()+
      `<div class="dg-pair">${card('不足する人材の優先順',button('csv','集計CSV'),`<div class="dg-key">${states.map(t=>'<i>'+t+'</i>').join('')}</div>`+
        table(['職種・必要技術','募集枠の内訳','不足見込み'],r.profiles.map((x,i)=>[button('profile',x.label,i),bar(x),'<b>'+x.gap+'人分</b>'])))}
      ${card('要件別の不足','',`<div class="dg-options">${['技術','資格','免許'].map(t=>`<button data-dg="type" aria-pressed="${type===t}" data-idx="${t}">${t}</button>`).join('')}</div><div id="dg-parts"></div><p>同じ枠に複数の要件があるため合計できません。保有者には配属中の人を含みます。</p>`)}</div>`)+
      (r.roster.length?card('所属エンジニアの経験',`<div class="pt-search"><input type="search" name="person" aria-label="所属エンジニアを検索" value="${h(search)}" placeholder="表示名・技術・資格で検索"></div>`,'<div id="dg-list"></div>'):'')+
      '<p>条件一致と要確認の人数を募集枠から引いた値が不足見込みです。所属者の未登録スキルも要件不足に含まれます。採用確率は算出しません。</p>'
    if(!message){
      parts=shortages(r,type)
      root.querySelector('#dg-parts').innerHTML=table([type,'保有者','必須枠','不足枠'],parts.map((x,i)=>[button('part',x.name,i),x.have+'人',x.seats,x.gap]))
    }
    people()
    document.querySelector('#live').textContent=(orders?f.client||'すべての派遣先':data.name('company',filter.company))+'　所属'+org.people.length+'人　'+(message||'分析対象'+r.seats+'人分')
  }
  function recommend(){
    const p=r.profiles[0],x=p.list[0],j=x.j
    if(!p.gap)return '<section class="card pt-panel">'+(r.pending?'不足の確定前に、要確認の条件を照合してください。':'登録条件に照らして不足する枠はありません。')+'</section>'
    const reasons=[...new Set(x.eligible.filter(v=>v.rank===2).flatMap(v=>v.blocked))]
    return `<section class="card pt-panel dg-top"><div class="pt-row"><h2><span class="pt-tag">${p.missing?'要件不足':'配置調整'}</span>　${h(p.label)}　不足見込み <b>${p.gap}人分</b></h2>${button('profile','内訳を見る',0,'secondary')}</div>
    <div>${h([j.client,j.city,j.site,j.task,required(j)].filter(Boolean).join('　'))}</div><p>${x.missing?'代表的な募集条件です。未登録の経験を確認し、育成や追加採用を検討してください。':h('必須要件に合う人の制約　'+(reasons.join('、')||'他の募集枠と重複')+'。配置と勤務条件の調整をご検討ください。')}</p></section>`
  }
  function people(){
    const target=root.querySelector('#dg-list')
    if(!target)return
    target.innerHTML=table(['表示名・職種','職歴の合計','使用技術','ライセンス','詳細'],r.roster.flatMap(({p,tech,history},i)=>{
      const names=[...tech.values()].filter(x=>x.used).map(x=>x.name)
      if(!norm([p.name,p.role,p.certs,...names].join(' ')).includes(norm(search)))return []
      return [[h(p.name)+'<small>'+h(p.role)+'</small>',duration(history),names.length?list(names):'記録なし',h(p.certs||'記録なし'),button('person','根拠',i)]]
    }))
  }
  const dialog=(t,s)=>{
    modal(t,'<div class="pt dg-detail" style="--tone:#215ace">'+s+'</div>',true)
    const box=document.querySelector('#dialog')
    box.scrollTop=0
    box.querySelector('.dg-detail').onclick=act
  }
  function drill(p){
    dialog(p.label||p.name,table(['案件・拠点','必須条件','不足見込み / 募集枠','詳細'],p.list.map(x=>[h(x.j.title)+'<small>'+h(x.j.city+' '+(x.j.site||''))+'</small>',h([...x.j.tech,required(x.j)].join(' ・ ')),x.gap+' / '+x.seats,button('job','照合根拠',r.items.indexOf(x))])))
  }
  function act(e){
    const el=e.target.closest('[data-dg]')
    if(!el)return
    const {dg:a,idx:i}=el.dataset
    if(a==='retry')return showGap(root,ctx)
    if(a==='type'){type=i;return draw()}
    if(a==='market'||a==='orders'){f.orders=a==='orders';return draw()}
    if(a==='profile')return drill(r.profiles[i])
    if(a==='part')return drill(parts[i])
    if(a==='job'){
      const x=r.items[i],j=x.j
      return dialog(j.title,`<p>${h([j.client,j.city,j.site,j.stage,j.task].filter(Boolean).join('　'))}</p>
        <p>必須技術　${list(j.tech)}　必須ライセンス　${list(j.must.filter(s=>!license(s)))}　必須免許　${list(j.must.filter(license))}</p>
        <p>${h(required(j))}　${j.market?'求人サンプル':j.start+' 〜 '+j.end+'　受入 '+j.count+'人　配属済み '+j.filled+'人'}</p>
        <p>募集 ${x.seats}人分　条件一致 ${x.ready}　要確認 ${x.pending}　配置調整 ${x.blocked}　要件不足 ${x.missing}</p>`+
        table(['表示名','関連経験','個別の照合','不足・確認事項'],x.eligible.map(v=>[h(v.name),duration(v.experience),states[v.rank],h([...v.missing,...v.blocked,...v.unknown].join('、')||'なし')]))+'<p>個別に一致しても、全体では同じ人を1枠だけに数えます。</p>')
    }
    if(a==='person'){
      const {p,tech,history}=r.roster[i],certs=split(p.certs)
      return dialog(p.name+' ／ 照合根拠',`<p>${h(p.role)}　職歴合計 ${duration(history)}　資格　${h(certs.filter(x=>!license(x)).join('、')||'記録なし')}　免許　${h(certs.filter(license).join('、')||'記録なし')}</p><h3>技術別の開発・使用経験</h3>`+
        table(['技術','経験期間','最終使用年','記録'],[...tech.values()].map(x=>[h(x.name),duration(x.months),x.last||'未確認',x.history.length?'職歴あり':x.used?'自己申告':'学習中']))+
        '<h3>職歴</h3>'+table(['期間','業界','職種・工程','技術'],p.history.map(x=>[x.start+'〜'+x.end,h(x.industry),h([x.role,x.process].filter(Boolean).join('・')),h(x.tech)])))
    }
    if(a==='help')return dialog('不足見込みの計算方法','<h3>対象</h3><p>選択企業の求人では、派遣社員の募集人数を対象とし、歓迎ライセンスを除きます。派遣元の案件では、受注人数から期間内の配属を引きます。未受注を含める場合は依頼人数を使います。</p><h3>経験と必要条件</h3><p>職歴の重複日を除いて月数に換算します。必須技術はすべて必要です。学習のみの技術は除き、関連年数は必要技術ごとの使用月数、同職種の職歴、同職種の申告年数の最大値です。未記載の技術・資格は要件不足として扱うため、本人への確認が必要です。</p><h3>一人一枠で試算</h3><p>全募集が同時に必要と仮定し、条件一致の最大人数を計算します。未確認の必須条件を満たすと仮定した追加人数が要確認です。残った枠のうち、配属期間・勤務条件などの制約を外した場合だけ埋まる分が配置調整、残りが要件不足です。職種別の内訳は割り当ての一例です。辞退者の意思を尊重し、自動配属・案内は行いません。</p>')
    if(a==='csv'){
      const csv=[['所属派遣元','集計対象','職種・技術','募集枠',...states,'不足見込み'],...r.profiles.map(p=>[org.name,f.orders?f.client||'すべての派遣先':data.name('company',filter.company)+'（架空）',p.label,p.seats,p.ready,p.pending,p.blocked,p.missing,p.gap])]
        .map(row=>row.map(x=>'"'+String(x).replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='不足人材集計.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
    }
  }
  root.onclick=act
  root.onchange=e=>{if(e.target.tagName==='SELECT'){f[e.target.name]=e.target.value;draw()}}
  root.oninput=e=>{if(e.target.name==='person'){search=e.target.value;people()}}
  draw()
}
