import {matchesRegistered,printable} from './personal-fit.js'
import {engineers,chainNames,normalize,unique,matchPerson,proposal,jpToday,addDays,daysTo,personalLimit,alertFor,transitDefaults,payDefaults,travelCost,margin} from './agency-suite.js'
export const desks={talent:'人材マッチング',dispatchdesk:'派遣業務管理'}
const symbols={
 clients:'M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2m-2 4h2m-2 4h2m7-3h.1m-.1 4h.1',
 talent:'M4 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m2 4 2 2 4-5',
 dispatchdesk:'M3 5h18v15H3ZM9 5V3h6v2m-6 5v6m6-6v3',
 pc:'M3 4h18v12H3zM12 16v4m-5 0h10',car:'M4 10l2-6h12l2 6m-17 0h18v8H3zM5 18v3m14-3v3M6 14h2m8 0h2',
 shirt:'M8 4a4 4 0 0 0 8 0l6 3-3 6-2-1v9H7v-9l-2 1-3-6Z',cup:'M3 8h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm14 1h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2',
 phone:'M6 2h12v20H6ZM11 18h2',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6', calendar:'M3 5h18v16H3zM7 2v6m10-6v6M3 11h18',
 pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',copy:'M8 8h13v13H8zM4 15H3V3h12v1',
}
const svg=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${symbols[k]}"/></svg>`
const h=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const n=(v,u='',d=0)=>Number.isFinite(v)?v.toLocaleString('ja-JP',{minimumFractionDigits:d,maximumFractionDigits:d})+u:'—'
const yen=v=>n(v,'円'),percent=v=>n(v,'%',1)
const btn=(act,text,id='',cls='',attr='')=>`<button type="button" data-bx="${act}" data-id="${h(id)}" class="bx-btn ${cls}" ${attr}>${h(text)}</button>`
const pill=(t,color='gray')=>`<span class="bx-pill ${color}">${h(t)}</span>`
const hint=t=>`<p class="bx-hint">${h(t)}</p>`
const options=(arr,value)=>arr.map(a=>{const [id,label]=Array.isArray(a)?a:[a,a];return `<option value="${h(id)}"${String(id)===String(value)?' selected':''}>${h(label)}</option>`}).join('')
const select=(key,title,arr,value)=>`<label>${h(title)}<select data-key="${key}">${options(arr,value)}</select></label>`
const input=(key,title,value,type='text',attrs='')=>`<label>${h(title)}<input type="${type}" name="${key}" value="${h(value)}" ${attrs}></label>`
const stat=(label,value,desc='',tone='')=>`<div class="bx-stat ${tone}"><span>${h(label)}</span><strong>${h(value)}</strong><small>${h(desc)}</small></div>`
const empty=t=>`<div class="bx-empty">${h(t)}</div>`
const hero=(title,extra='')=>`<div class="bx-line flex flex-wrap items-center justify-between"><h2>${h(title)}</h2>${extra}</div>`
const more=(name,txt)=>`<details><summary>${h(name)}</summary>${hint(txt)}</details>`
const grade=s=>pill(s.grade+'　'+n(s.value,'点'),({S:'green',A:'green',B:'blue',C:'amber',D:'red'})[s.grade])
const riskColor=r=>({'高':'red','注意':'amber','低':'green'})[r]
const who=id=>id==='self'?{id,name:'本人',current:0}:engineers.find(p=>p.id===id)
const alertText=(d,renew)=>pill(...alertFor(d,renew))
const stepNames=[['エントリー済','書類選考中','職場見学日程調整','結果待ち','内定・契約手続き'],['エントリー済','派遣元の社内確認','職場見学日程調整','本人の意思確認','契約手続き']]
const methods=['紹介予定派遣','通常派遣']
const staffTabs=['案件進捗・職場見学','稼働・契約更新','交通費精算','単価・粗利']
const entry=(job,site,p,kind,stage,i,date,month)=>({
 id:job.id+'-'+p.id+'-'+kind,jid:job.id,site:site.id,company:site.name,location:site.area,title:job.title,kind,stage,month,engineer:p.id,
 visit:addDays(date,i+1)+'T'+(i%2?'10:30':'14:00'),sales:i%2?'営業 B':'営業 A',
 note:i%2?'正面受付で入館証を受け取る。研修と引き継ぎ期間を確認。':'受付で担当者を呼び出す。開発体制と出社頻度を確認。'
})
function seed(sites,month,day){
 const cases=[],staff=[]
 for(let i=0;i<8;i++){
   const s=sites[i%sites.length],job=s.jobs.find(j=>j.role===['組み込み','インフラ','フロントエンド','データ・AI','バックエンド'][i%5])||s.jobs[0]
   cases.push(entry(job,s,engineers[i%5],i<5?0:1,i%5,i,day,month))
 }
 for(let i=0;i<5;i++){
   const site=sites[(i+2)%sites.length],job=site.jobs[0]
   const start=addDays(day,-[1055,400,998,696,865][i])
   staff.push({id:'S'+i,engineer:engineers[i].id,company:site.name,location:site.area,site:site.id,title:job.title,unit:['制御設計課','運用課','サービス開発課','基盤課','業務管理課'][i],
     from:start,renew:addDays(day,[10,25,41,76,100][i]),exempt:i===4,officeDue:addDays(day,[82,108,49,280,52][i]),
     travel:{...transitDefaults(),method:i%2?'train':'car',days:18-i,route:'自宅 〜 '+site.area},
     pay:{...payDefaults(),pay:engineers[i].current,bill:Math.round(job.unit*10000/160)}})
 }
 return {cases,staff}
}
export function businessWorkspace({host,storage,go,toast,storageKey='guest',openArea,openFirm,openCandidates,openDetail}){
 const sid='dispatch-demo-v1'+(storageKey==='guest'?'':'/'+storageKey)
 let mine=null,pendingPerson='',narrow=null
 let sites,offices,jobs,db,month,screen,chart,events,activeDialog,today=jpToday()
 let q='',sector='',area='',gradeFilter='',companyPage=0,chosen='',person='E01',scope='',needle='',jobPage=0,activeJob='',sub=0,kind=0,staffId='',custom=null
 let memo=null,stored=true
 const selected=()=>offices.get(chosen)
 const staff=()=>db.staff.find(s=>s.id===staffId)||db.staff[0]
 const candidate=()=>person==='self'?mine:custom||who(person)
 function persist(){
   try{if(!storage)throw Error();storage.setItem(sid,JSON.stringify(db));stored=true}catch{stored=false}
   const msg=host.querySelector('[data-save]')
   if(msg)msg.textContent=stored?'この端末に保存済み':'端末保存不可・画面内のみ'
 }
 function dialog(title,body,action){
   const d=document.createElement('dialog')
   d.className='bx bx-modal';d.setAttribute('aria-label',title)
   d.innerHTML=`<div class="bx-modalhead flex justify-between items-center"><h2>${h(title)}</h2>${btn('close','×','','flat','aria-label="閉じる"')}</div><div class="bx-modalbody">${body}</div>`
   d.onclick=e=>{const control=e.target.closest('[data-bx]');if(!control)return;if(control.dataset.bx==='close')d.close();else action?.(control.dataset.bx,d)}
   activeDialog=d;d.onclose=()=>{if(activeDialog===d)activeDialog=null;d.remove()}
   document.body.append(d);d.showModal();return d
 }
 function printText(title,text,sheet){
   dialog(title,`<div class="bx-sheet">${sheet?`<pre>${h(text)}</pre>`:`<textarea aria-label="推薦文" rows="14">${h(text)}</textarea>`}</div>
    <div class="bx-line flex items-center justify-between"><span role="status">個人名・社名は含みません</span>${btn(sheet?'print':'copy',sheet?'印刷・PDF保存':'推薦文をコピー','','bx-primary')}</div>`,async(action,d)=>{
     if(action==='print'){window.print();return}
     const input=d.querySelector('textarea')
     let done=false
     try{await navigator.clipboard.writeText(input.value);done=true}catch{input.select();try{done=document.execCommand('copy')}catch{}}
     d.querySelector('[role=status]').textContent=done?'コピーしました':'選択した文面を端末の操作でコピーしてください'
   })
 }
 function intro(){
   if(screen==='clients')return hint('上の検索条件に一致する求人を企業・市区町村別に集計しています。地域相場は同じ市区町村の全求人が対象です。')
   return `<div class="bx-line flex flex-wrap justify-between items-center bx-top"><h1>${desks[screen]}</h1>
     <div class="flex flex-wrap items-center bx-row">${pill(screen==='talent'&&candidate().self?'求人はサンプル':'架空データ','blue')}<span>${screen==='dispatchdesk'?'基準日 '+today:month.replace('-','年')+'月末'}</span>${screen==='dispatchdesk'?`<span data-save>${stored?'端末内の試算':'端末保存不可・画面内のみ'}</span>`:''}</div></div>`
 }
 function pager(total,page){
   return `<div class="bx-line bx-pages flex justify-between items-center">${btn('prev','前へ','','',page?'':'disabled')}<small>${n(page*8+1)}–${n(Math.min(page*8+8,total))} / ${n(total)}</small>${btn('next','次へ','','',(page+1)*8<total?'':'disabled')}</div>`
 }
 function companyList(){
   const result=sites.filter(s=>(!area||s.city===area||s.pref===area)&&(!sector||sector===s.sector)&&(!gradeFilter||s.grade===gradeFilter)&&normalize(s.name+s.area+s.issuer).includes(normalize(q)))
   if(!result.some(s=>s.id===chosen))chosen=result[companyPage*8]?.id||result[0]?.id||''
   if(!result.length)return empty('該当する企業がありません。条件をクリアして再検索できます。')
   companyPage=Math.min(companyPage,Math.floor((result.length-1)/8))
   const left=`<div class="bx-list bx-card"><h2>${n(unique(result.map(s=>s.company)).length,'社')} <small>${n(result.length,'地域拠点')}</small></h2>
   ${result.slice(companyPage*8,companyPage*8+8).map(s=>`<button type="button" class="bx-option" data-bx="office" data-id="${s.id}" aria-pressed="${s.id===chosen}">
    <strong>${h(s.name)}</strong><small>${h(s.area)}　·　${h(s.sector)}</small><span class="flex items-center justify-between">${grade(s)}<small>${n(s.jobs.length,'件')}</small></span></button>`).join('')}${pager(result.length,companyPage)}</div>`
   return `<div class="bx-split">${left}${officeCard(selected())}</div>`
 }
 function officeCard(s){
   const rules=[['pc','貸与PC',s.pc],['car','車通勤',s.car?'可':'要確認'],['pin','駐車場',s.parking?'あり':s.parking===false?'なし':'要確認'],['shirt','私服',s.casual?'可':'指定服'],['cup','社員食堂',s.cafe?'あり':'なし'],['phone','スマホ',s.phone?'持込可':'持込不可']]
   const diff=(s.gap>0?'+':'')+yen(s.gap)
   const ranks=['残業・稼働安定度','開発環境モダン度','定着・継続率','コンプラ・法令遵守度']
   return `<div class="bx-stack">
     <article class="bx-card">
      <div class="bx-line flex flex-wrap items-center justify-between"><div><small>${h(s.sector)}　／　${h(s.area)}</small><h2 class="bx-firm">${h(s.name)}</h2></div>${btn('match','この企業でマッチング',s.id,'bx-primary')}</div>
      <div class="bx-stats">${stat('開発環境健全度',s.value===null?'未判定':s.grade+'　'+s.value+'点','4項目の平均 / 100点')+stat('平均時給',yen(s.hour),n(s.jobs.length,'件')+'の提示年収から換算')+stat('地域相場との差',diff,'地域平均 '+yen(s.areaRate),s.gap<0?'amber':'green')+stat('炎上リスク',s.risk,'常時募集・委任状況から推定',riskColor(s.risk))}</div>
      <div class="bx-row flex flex-wrap">${openFirm?btn('firm','特定企業ステータス',s.id,'flat'):''}${openArea?btn('area','地域の相場を詳しく見る',s.id,'flat'):''}${btn('jobs','募集案件 '+s.jobs.length+'件',s.id,'flat')}</div>
     </article>
     <div class="bx-pair">
      <article class="bx-card"><h2>健全度の内訳</h2><div class="bx-radar"><canvas aria-label="開発環境の健全度レーダーチャート" role="img"></canvas></div>
      ${ranks.map((label,i)=>`<div class="bx-key flex items-center justify-between">${label}<b>${n(s.axes[i],'点')}</b></div>`).join('')}
      ${more('スコアの見方','残業は100点から月平均1時間につき2点減点。モダン度はCI・コンテナ・監視など求人ごとの導入数を5件で満点とし、継続率は更新ありの割合を使います。法令遵守度は架空の点検表の達成率です。4軸を均等に平均し、85・70・55・40点を境にS〜Dを表示します。欠測は未判定です。')}</article>
      <article class="bx-card"><h2>商流と募集状況</h2><div class="bx-bar flex">${s.chain.map((v,i)=>`<i style="width:${s.total?100*v/s.total:0}%;background:var(--b${i})"></i>`).join('')}</div>
       ${chainNames.map((name,i)=>`<div class="bx-key flex justify-between items-center"><span><i class="bx-swatch" style="background:var(--b${i})"></i>${name}</span><b>${s.chain[i]}件　${percent(s.total?s.chain[i]*100/s.total:null)}</b></div>`).join('')}
       ${hint('対象 '+s.total+'件。自社開発・商流未確認 '+(s.jobs.length-s.total)+'件を除外。')}
       <div class="bx-risk"><div class="bx-key flex justify-between items-center">常時募集率 <b>${s.months}/12か月　${s.rate}%</b></div>
       <div class="bx-key flex justify-between items-center">下流丸投げ比率 <b>${n(s.down,'%')}</b></div>
       ${pill('炎上リスク　'+s.risk,riskColor(s.risk))}</div>
       ${more('判定の根拠','直近12か月末に求人がある月数と、商流判明分で2次以降かつ一括委任フラグがある割合を使います。10か月以上かつ40%以上を高、10か月以上または30%以上を注意とします。架空の指標で、違法性や事故を判定するものではありません。')}</article>
     </div>
     <article class="bx-card"><h2>現場環境・社内ルール</h2><div class="bx-rules tw-grid">${rules.map(([k,label,value])=>`<div>${svg(k)}<small>${label}</small><strong>${value}</strong></div>`).join('')}</div>${hint('車通勤と駐車場は利用可能な求人がある場合に表示します。配属先ごとに確認してください。')}</article>
    </div>`
 }
 function radar(){
   const canvas=host.querySelector('canvas'),s=selected()
   if(!canvas)return
   if(!globalThis.Chart||!s){canvas.parentElement.hidden=true;return}
   chart=new globalThis.Chart(canvas,{type:'radar',data:{labels:['稼働安定','モダン度','定着・継続','法令遵守'],datasets:[{data:s.axes,backgroundColor:'#0096812a',borderColor:'#078174',borderWidth:2,pointBackgroundColor:'#067368',pointRadius:3}]},
   options:{animation:false,responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{r:{min:0,max:100,ticks:{display:false,stepSize:25},angleLines:{color:'#d0dede'},grid:{color:'#d0dede'},pointLabels:{font:{size:13,weight:600},color:'#345069'}}}}})
 }
 function clients(){
   const cities=[...new Map(sites.map(s=>[s.city,s.area])).entries()].sort((a,b)=>a[0].localeCompare(b[0]))
   const prefs=[...new Map(sites.map(s=>[s.pref,s.area.split(' ')[0]])).entries()].sort((a,b)=>a[0].localeCompare(b[0]))
   return `<div class="bx-card bx-filters">${input('find','企業名・地名',q,'search','placeholder="例　豊田市"')+select('sector','業種',[['','全業種'],...unique(sites.map(s=>s.sector))],sector)+select('area','エリア',[['','全国'],...prefs,...cities],area)+select('grade','健全度',[['','すべて'],'S','A','B','C','D','未判定'],gradeFilter)+btn('clear','条件をクリア')}</div>`
 }

 function matching(){
   const p=candidate()
   const choices=[...(mine?[['self','本人（マイページ）']]:[]),...engineers.map(e=>[e.id,'記入例　'+e.name+' ／ '+e.role])]
   const personSelect=select('person','対象エンジニア',choices,person)
   const scopeSelect=select('scope','案件の範囲',[['','全企業・全地域'],...(chosen?[[chosen,selected().name+' ／ '+selected().area]]:[])],scope)
   const search=input('keyword','案件・企業・スキル',needle,'search','placeholder="例　Python、豊田市"')
   const source=p.self?
     `<div class="bx-self">
       <div class="flex items-center justify-between flex-wrap bx-row"><strong>${svg('talent')}マイページから自動反映</strong>
       <div class="flex items-center flex-wrap bx-row">${p.desk==='engineer'?'<a href="?page=engineer&amp;section=education">学歴・職務経歴</a><a href="?page=engineer&amp;section=wishes">希望条件</a>':'<a href="#freelance">業務委託プロフィール</a>'}<a href="#licenses">ライセンス</a></div></div>
       <div class="bx-summary">${[['開発・運用環境',p.skills],['担当工程',p.phases],['開発手法・案件スタイル',p.styles],['保有資格',p.certs]].map(([t,a])=>`<span>${t} <b>${a.length}</b>件</span>`).join('')}</div>
       <div class="bx-preferences"><b>希望条件</b> ${p.labels.map(v=>pill(v,'green')).join('')||'未登録'}</div>
       ${p.expired?hint('期限切れなどの資格 '+p.expired+'件を照合から除外しました。'):''}
     </div>`:
     `<div class="bx-scope">記入例　${h(p.areas.join('・'))}　片道${p.minutes}分以内　希望時給 ${yen(p.hour)}　リモート ${h(p.remote)}${!mine?'　<a href="#member">マイページで本人の登録情報を確認</a>':''}</div>`
   return `<div class="bx-card bx-filters bx-mfilters">${personSelect+scopeSelect+search}
     ${p.self?btn('reload','再読み込み'):btn('prefs','希望条件を変更')}</div>${source}`
 }

 function matches(){
   const p=candidate()
   if(p.self&&!p.hasData)return empty('照合できる登録項目がありません。マイページで職務経歴・ライセンス・希望条件のいずれかを保存してください。記入例は「対象エンジニア」から選べます。')
   if(!memo||memo.person!==p||memo.scope!==scope){
     const src=scope?offices.get(scope).jobs.filter(j=>!narrow||narrow.has(j.id)):jobs
     const rows=src.map(job=>({job,score:matchPerson(p,job).score})).sort((x,y)=>y.score-x.score||y.job.hour-x.job.hour||x.job.id.localeCompare(y.job.id))
     memo={person:p,scope,rows}
   }
   const query=normalize(needle).split(/[、,]/).filter(Boolean)
   const list=query.length?memo.rows.filter(({job:j})=>{
     const s=offices.get(j.site),text=normalize([s.area,s.name,j.title,j.role,j.id,...j.must,...j.nice,...j.certs,...j.phases,...j.styles,...j.tools].join(' '))
     return query.every(t=>text.includes(t))
   }):memo.rows
   if(!list.length)return empty('該当案件がありません。キーワードや案件の範囲を変更してください。')
   jobPage=Math.min(jobPage,Math.floor((list.length-1)/8))
   const visible=list.slice(jobPage*8,jobPage*8+8)
   const active=(visible.find(v=>v.job.id===activeJob)||visible[0]).job
   activeJob=active.id
   const left=`<article class="bx-card bx-list"><h2>案件候補　${n(list.length,'件')}<small>適合率順</small></h2>
      ${visible.map(({job:j,score})=>{
        const s=offices.get(j.site),m=matchPerson(p,j)
        return `<button type="button" class="bx-option" data-bx="job" data-id="${j.id}" aria-pressed="${j===active}">
          <span class="flex justify-between items-center bx-row"><strong>${h(j.title)}</strong><b class="bx-percent">${score}%</b></span>
          <small>${h(s.name)}</small><small>${h(s.area)}　·　${yen(j.hour)}/時</small>
          ${m.labels.length?pill(m.labels[0],m.ready?'green':'blue'):''}</button>`
      }).join('')}${pager(list.length,jobPage)}</article>`
   return `<div class="bx-split">${left}${comparison(p,active,matchPerson(p,active))}</div>`
 }
 function comparison(p,j,m){
   const s=offices.get(j.site)
   const all=m.terms.flatMap(t=>t.items)
   const held=(items,kind)=>items.map(v=>pill(v,all.some(t=>t.kind===kind&&matchesRegistered(v,t))?'green':'gray')).join('')||'未登録'
   const need=items=>items.map(t=>pill((t.kind==='資格'&&j.requiredCerts.includes(t.name)?'必須資格　':'')+t.name,t.ok?'green':'outline')).join('')||'指定なし'
   const block=(label,tags)=>`<div class="bx-tagset"><h4>${h(label)}</h4>${tags}</div>`
   return `<div class="bx-stack">
    <article class="bx-card">
     <div class="bx-line flex items-center justify-between"><div><small>${h(s.name)}　／　${h(s.area)}　·　${j.id}</small><h2 class="bx-firm">${h(j.title)}</h2></div>
     <div class="bx-ring shrink-0" style="--progress:${m.score}%"><strong>${m.score}%</strong></div></div>
     ${hint(j.mode+'　／　'+(j.mode==='フルリモート'?'通勤不要':n(j.minutes,'分')+'（片道）')+'　／　時給換算 '+yen(j.hour)+'　／　月額単価 '+n(j.unit,'万円'))}
     ${m.labels.map((v,i)=>pill(v,i===0&&m.ready?'green':'blue')).join('')}
     ${p.junior&&!j.starter?pill('経験要件を要確認','amber'):''}
     <div class="bx-weights tw-grid">${m.terms.map(t=>`<div><span>${t.name}</span><strong>${n(t.points,'',1)} <small>/ ${t.weight}点</small></strong><div><i style="width:${100*t.points/t.weight}%"></i></div></div>`).join('')}</div>
     ${p.self?more('適合率の計算と提案基準','必須スキル40点、工程・開発手法・案件スタイル25点、歓迎スキル・資格15点、希望条件20点の合計です。各枠は一致率で配点します。求人に記載のある開発手法・案件スタイルを工程と併せて評価し、求人の使用ツールとの一致も歓迎スキルに含めます。希望条件は指定した比較可能な項目で判定します。未登録の枠に加点はありません。月給は年収の12分の1で換算します。フルリモートは通勤不要とし、転居不可は転勤なしの求人と照合します。開始日は求人側に記載がないため点数に含めません。'):more('適合率の計算と提案基準','各項目の一致数を対象数で割り、40・25・15・20点を配分します。指定なしは満点です。資格は必須・歓迎を合わせて15点の枠で数え、必須資格が不足する場合は即提案にしません。必須スキル・資格、工程、希望条件を満たした場合に即提案、50%以上で補う技術があり現時給を上回る案件はストレッチ、未経験可はポテンシャル枠です。経験年数や個別の就業条件は担当者が別途確認します。')}
    </article>
    <article class="bx-card">
     ${hero('スキル・条件の照合',pill('一致','green')+pill('不足・要確認','outline'))}
     <div class="bx-compare tw-grid">
      <div><h3>${h(p.name)}<small>${h(p.role)}</small></h3>
       ${block('開発・運用環境',held(p.skills,'スキル'))+block('担当工程',held(p.phases,'工程'))+(p.self?block('開発手法・案件スタイル',held(p.styles,'手法')):'')+block('保有資格',held(p.certs,'資格'))}
       ${p.self?hint('登録済みの情報で照合しています。職歴の自由記述や勤務先名は出力しません。'):hint(p.history)+hint('現在の時給　'+yen(p.current))}</div>
      <div><h3>案件の要件<small>${h(j.role)}</small></h3>
       ${block('必須スキル',need(m.terms[0].items))+block('担当工程',need(m.terms[1].items.filter(t=>t.kind==='工程')))+(p.self?block('開発手法・案件スタイル',need(m.terms[1].items.filter(t=>t.kind==='手法'))):'')+block('歓迎スキル・資格',need(m.terms[2].items))+block('条件一致',need(m.terms[3].items))}
      </div></div>
      <div class="bx-advice"><h3>適合率を上げるには</h3>
       ${m.advice.map(x=>`<div class="bx-key flex justify-between"><span>${h(x.kind)}　${h(x.name)}</span><b>+${x.add}pt　${m.score+x.add}%</b></div>`).join('')||hint('スキル・工程・資格はすべて一致しています。')}
       ${hint('それぞれ1項目だけを追加した場合の再計算です。通勤時間は架空の出発地からの目安です。')}</div>
      <div class="bx-line flex flex-wrap bx-actions">${(openDetail?btn('detail','求人詳細を見る'):'')+btn('sheet','匿名スキルシート出力')+btn('recommend','推薦文（営業コメント）自動生成')+btn('enqueue','案件進捗に追加','','bx-primary')+btn('company','特定企業ステータスを見る',j.site,'flat')}</div>
    </article></div>`
 }
 function preferences(){
   const p=candidate()
   const d=dialog('希望条件を変更',`<form class="bx-form">
     ${input('regions','通勤圏の都道府県（読点区切り）',p.areas.join('、'),'text','required maxlength="350"')}
     ${input('time','片道の上限（分）',p.minutes,'number','required min="0" max="600"')}
     ${input('income','希望時給（円）',p.hour,'number','required min="0" max="99999"')}
     ${select('remote','リモート',['不問','一部以上','フルリモートのみ'],p.remote)}
     <p role="alert"></p><button type="submit" class="bx-btn bx-primary">条件を反映</button></form>`)
   d.querySelector('form').onsubmit=e=>{
     e.preventDefault()
     const fields=e.target.elements,areas=unique(fields.regions.value.split(/[、,\s，]+/).filter(Boolean))
     if(!areas.length||areas.some(v=>!sites.some(s=>s.area.split(' ')[0]===v))){
       d.querySelector('[role=alert]').textContent='都道府県名を「愛知県、岐阜県」の形式で入力してください。';return
     }
     custom={...p,areas,minutes:+fields.time.value,hour:+fields.income.value,remote:d.querySelector('select').value}
     d.close();startMatches()
   }
 }
 function startMatches(){activeJob='';jobPage=0;paint()}
 function caseForm(record,adding=false){
   const d=dialog(adding?'案件進捗に追加':'職場見学・案件進捗を編集',`<form class="bx-form">
    <h3>${h(who(record.engineer).name+' ／ '+record.title)}</h3>${hint(record.company+'　'+record.location)}
    ${adding?select('kind','派遣区分',methods.map((name,i)=>[i,name]),record.kind):select('stage','進捗',stepNames[record.kind].map((name,i)=>[i,name]),record.stage)}
    ${input('visit','職場見学日時（未定の場合は空欄）',adding?'':record.visit,'datetime-local')}
    ${input('sales','同席営業',record.sales,'text','maxlength="40"')}
    <label>入館手続き・想定質問メモ<textarea name="note" rows="4" maxlength="800">${adding?'':h(record.note)}</textarea></label>
    ${hint('架空の情報でお試しください。通常派遣の職場見学は本人の希望に基づき、選考には使用しません。')}
    <button type="submit" class="bx-btn bx-primary">${adding?'進捗に登録':'変更を保存'}</button></form>`)
   d.querySelector('form').onsubmit=e=>{
     e.preventDefault()
     const inputs=e.target.elements,val=+d.querySelector('select').value
     if(adding){
       record.kind=val
       record.id=record.jid+'-'+record.engineer+'-'+val
       if(db.cases.some(c=>c.id===record.id)){
         d.close();kind=val;sub=0;go('dispatchdesk');toast('この区分・案件・担当者の組み合わせは登録済みです。');return
       }
       db.cases.unshift(record)
     }else record.stage=val
     Object.assign(record,{visit:inputs.visit.value,sales:inputs.sales.value.trim(),note:inputs.note.value.trim()})
     kind=record.kind;sub=0;persist();d.close()
     if(adding)go('dispatchdesk')
     else paint()
   }
 }
 function board(){
   const list=db.cases.filter(c=>c.kind===kind)
   return `<div class="bx-line flex flex-wrap items-center justify-between bx-toolbar">
     <div class="bx-switch flex">${methods.map((name,i)=>btn('kind',name,i,'','aria-pressed="'+(kind===i)+'"')).join('')}</div>
     ${btn('new','マッチングから追加','','bx-primary')}</div>
    ${hint(kind===0?'紹介予定派遣の選考と契約を管理します。通常派遣には別の進捗区分があります。':'派遣元での社内確認と本人の意思確認を記録します。本人が希望する見学だけを調整し、派遣先の事前選考には使用しません。')}
    <div class="bx-board tw-grid overflow-x-auto" tabindex="0" aria-label="案件進捗カンバン">${stepNames[kind].map((label,i)=>{
     const cards=list.filter(c=>c.stage===i)
     return `<section><h3 class="flex items-center justify-between">${label}${pill(cards.length)}</h3>
      ${cards.map(c=>`<article>
       <small>${h(c.company)}　／　${h(c.location)}</small><h4>${h(c.title)}</h4>
       <div class="bx-person flex items-center">${svg('talent')}${h(who(c.engineer).name)}</div>
       <div class="bx-when flex items-center">${svg('calendar')}${c.visit?h(c.visit.replace('T',' ')):'日時未定'}</div>
       <div>同席　${h(c.sales||'未定')}</div>
       <p class="bx-memo">${h(c.note||'メモなし')}</p>
       <div class="flex flex-wrap bx-row">${btn('editcase','編集',c.id,'flat')+btn('jumpjob','案件を確認',c.id,'flat')}</div>
       <div class="bx-navbuttons flex flex-wrap">${i?btn('backstage','戻す',c.id):''}${i<4?btn('advance','次へ進める',c.id,'bx-primary'):db.staff.some(w=>w.id===c.id)?btn('staffjump','稼働情報',c.id,'bx-primary'):btn('activate','稼働登録',c.id,'bx-primary')}</div>
      </article>`).join('')||empty('案件なし')}</section>`
    }).join('')}</div>`
 }
 function contractForm(s,newCard){
   const d=dialog(newCard?'稼働スタッフを登録':'契約情報の変更',`<form class="bx-form">
     <h3>${h(who(s.engineer).name)}　／　${h(s.company)}</h3>${hint(s.title+'　'+s.location)}
     ${input('unit','派遣先の組織単位（課・グループ）',s.unit,'text','required maxlength="64"')}
     ${input('since','同一組織での継続就業の起算日',s.from,'date','required min="1900-01-01" max="2096-12-31"')}
     ${input('renew','次回契約更新日',s.renew,'date','required min="1900-01-01" max="2099-12-31"')}
     ${select('exempt','期間制限の取扱い',[[0,'適用あり（継続就業）'],[1,'対象外と確認済み（無期雇用など）']],+s.exempt)}
     ${input('officeDue','事業所単位の抵触日（通知書で確認）',s.officeDue,'date','min="1900-01-01" max="2099-12-31"')}
     ${hint('異動や中断がある場合は、起算日・対象外の要件を確認して入力してください。更新日を変更しても起算日は変わりません。')}
     <p role="alert"></p><button type="submit" class="bx-btn bx-primary">契約情報を保存</button></form>`)
   d.querySelector('form').onsubmit=e=>{
     e.preventDefault()
     const t=e.target.elements
     if(!t.unit.value.trim()||t.renew.value<t.since.value){d.querySelector('[role=alert]').textContent='組織単位と起算日以降の更新日を指定してください。';return}
     Object.assign(s,{unit:t.unit.value.trim(),from:t.since.value,renew:t.renew.value,officeDue:t.officeDue.value,exempt:d.querySelector('select').value==='1'})
     if(newCard)db.staff.unshift(s)
     staffId=s.id;sub=1;persist();d.close();paint()
   }
 }
 function timeCell(target,renewal=false){
   return target?`<div>${h(target)}</div>${alertText(daysTo(target,today),renewal)}`:pill('要確認','amber')
 }
 function staffTable(){
   const due=s=>daysTo(s.renew,today)
   const count=(a,b)=>db.staff.filter(s=>due(s)>a&&due(s)<=b).length
   return `<div class="bx-card"><div class="bx-line flex flex-wrap items-center justify-between">${hero('更新・抵触日の確認')}${input('base','カウントダウン基準日',today,'date','min="1900-01-01" max="2099-12-31" required')}</div>
    <div class="bx-stats">${stat('稼働契約',n(db.staff.length,'件'),'契約ごとに集計')+stat('本人意思確認',n(count(30,45),'件'),'31〜45日','blue')+stat('単価交渉',n(count(14,30),'件'),'15〜30日','amber')+stat('契約書締結',n(count(-Infinity,14),'件'),'14日以内・超過含む','red')}</div>
    <div class="overflow-x-auto" tabindex="0"><table><thead><tr><th>スタッフ・組織単位</th><th>契約更新日</th><th>個人単位の抵触日（目安）</th><th>事業所単位の抵触日</th><th>操作</th></tr></thead>
     <tbody>${[...db.staff].sort((a,b)=>due(a)-due(b)).map(s=>{
       const limit=personalLimit(s.from,s.exempt)
       return `<tr class="${s===staff()?'bx-current':''}"><th>${h(who(s.engineer).name)}<small>${h(s.company+' ／ '+s.unit)}</small></th>
       <td>${timeCell(s.renew,true)}</td><td>${s.exempt?pill('対象外'):timeCell(limit)}<small>起算 ${h(s.from)}</small>${limit&&s.renew>=limit?pill('更新前に要確認','red'):''}</td>
       <td>${s.exempt?pill('この契約は対象外'):timeCell(s.officeDue)}${!s.exempt&&s.officeDue&&s.renew>=s.officeDue?pill('更新前に要確認','red'):''}</td>
       <td><div class="flex flex-wrap bx-row">${btn('contract','契約を編集',s.id)+btn('travel','交通費',s.id,'flat')+btn('pay','粗利',s.id,'flat')}</div></td></tr>`
     }).join('')}</tbody></table></div>
     ${hint('45・30・14日は社内の確認目安です。個人単位は同一組織で継続する場合の起算日から3年後を表示し、事業所単位は通知書の入力日を使います。無期雇用などの例外や期間の中断・異動は管理者が確認してください。')}
     <a class="bx-source" href="https://www.startup-roudou.mhlw.go.jp/qa/zigyonushi/pato/q3.html" target="_blank" rel="noopener">厚生労働省　派遣労働者の受入期間制限</a></div>`
 }
 const numeric=(key,label,v,max=100000000,step=1,min=0)=>input(key,label,v??'','number',`required min="${min}" max="${max}" step="${step}" data-number`)
 const pickStaff=s=>select('worker','スタッフと就業先',db.staff.map(w=>[w.id,who(w.engineer).name+' ／ '+w.company+' ／ '+w.location]),s.id)
 function travelForm(s){
   const x=s.travel
   return `<article class="bx-card"><div class="bx-form">${hero('月額交通費の試算')+pickStaff(s)}
    ${input('route','通勤ルート',x.route,'text','maxlength="100"')}
    <div class="bx-fields tw-grid">${select('method','通勤方法',[['train','電車・定期券'],['car','車・距離単価'],['fuel','車・燃費から算出']],x.method)+numeric('days','月の出社日数',x.days,31)}
      ${x.method==='train'?numeric('fare','片道運賃（円）',x.fare)+numeric('pass','1か月定期代（円）',x.pass):
      numeric('km','1日往復距離（km）',x.km,3000,0.1)+(x.method==='car'?numeric('price','ガソリン単価（円/km）',x.price,10000,0.01):numeric('fuel','ガソリン価格（円/L）',x.fuel,10000,0.1)+numeric('efficiency','燃費（km/L）',x.efficiency,1000,0.1,0.1))+numeric('parking','月極駐車場代（円）',x.parking)}
    </div>${hint(x.method==='train'?'往復運賃 × 出社日数と定期代の安い方を採用。定期代が0円なら都度精算します。':'月極駐車場代は出社0日でも加算します。燃費で計算する場合は円/Lをkm/Lで割ります。')}</div>
    <div data-total aria-live="polite"></div>${btn('pay','粗利計算を開く',s.id,'bx-primary')}</article>`
 }
 function payrollForm(s){
   const x=s.pay
   const choose=(k,label)=>select(k,label,['時給','月額'],x[k])
   return `<article class="bx-card"><div class="bx-form">${hero('単価・粗利のリアルタイム計算')+pickStaff(s)}
     <div class="bx-fields tw-grid">${choose('billMode','請求単位')+numeric('bill','派遣先請求単価（円）',x.bill)+choose('payMode','給与単位')+numeric('pay','スタッフ支払給与（円）',x.pay)+numeric('hours','月間稼働時間',x.hours,744,0.25)+numeric('tax','税金などの控除（月額・円）',x.tax)+numeric('employer','会社負担の保険料率（%）',x.employer,100,0.01)+numeric('employee','本人負担の保険料率（%）',x.employee,100,0.01)+select('linked','交通費',[[1,'交通費精算と連動'],[0,'手入力']],+x.linked)+(x.linked?stat('月額交通費',yen(travelCost(s.travel)?.value)):numeric('travel','手入力交通費（円）',x.travel))}</div>
     ${hint('時給と月額を切り替えると、稼働時間に基づき円単位で換算します。入力値・料率は架空の例です。')}</div></article>`
 }
 function totalTable(){
   return `<table><thead><tr><th>スタッフ・経路</th><th>出社</th><th>月額</th></tr></thead><tbody>${db.staff.map(s=>`<tr class="${s===staff()?'bx-current':''}"><td>${btn('travel',who(s.engineer).name,s.id,'flat')}<small>${h(s.travel.route)}</small></td><td>${n(s.travel.days,'日')}</td><td>${yen(travelCost(s.travel)?.value)}</td></tr>`).join('')}</tbody></table>`
 }
 function calc(){
   const s=staff(),trip=travelCost(s.travel),target=host.querySelector('[data-total]')
   if(sub===2){
     target.innerHTML=!trip?empty('入力値を確認してください。'):stat('月額交通費',yen(trip.value),trip.formula,'green')+hint(s.travel.method==='train'?'都度精算 '+yen(trip.rides)+' ／ 定期代 '+yen(s.travel.pass):'距離単価 '+n(trip.rate,'円/km',2))
     host.querySelector('[data-trips]').innerHTML=totalTable()
   }else{
     const m=margin(s.pay,trip?.value)
     target.innerHTML=!m?empty('空欄や入力範囲、交通費の設定を確認してください。'):
       `<div class="bx-stats bx-money">${stat('粗利額',yen(m.profit),'粗利率 '+percent(m.grossRate),m.profit<0?'red':'green')+stat('マージン率',percent(m.marginRate),'給与との差額 ÷ 請求額')+stat('手取り見込み',yen(m.net),'交通費を除く',m.net<0?'red':'')+stat('交通費込み支給見込み',yen(m.net+m.trip),'月額')}</div>
       ${[['請求額',m.revenue],['支払給与',m.wage],['保険料（会社負担）',m.expense],['交通費',m.trip],['保険料（本人負担）',m.deduction],['税金など',s.pay.tax]].map(([t,v])=>`<div class="bx-key flex justify-between">${t}<b>${yen(v)}</b></div>`).join('')}
       ${hint('粗利は請求額から給与・会社負担保険料・交通費を控除。手取りは給与から本人負担保険料と入力した税金などを控除。率は給与に一律適用し、その他の経費は含みません。実際の給与計算や法定公表用の集計には使用できません。')}`
   }
 }
 function dispatch(){
   const s=staff()
   return `<div class="bx-navbuttons flex flex-wrap">${staffTabs.map((name,i)=>btn('sub',name,i,'','aria-pressed="'+(i===sub)+'"')).join('')}</div>`+
    (sub===0?board():sub===1?staffTable():`<div class="bx-pair bx-calc">${sub===2?travelForm(s)+`<article class="bx-card"><h2>スタッフ別の月額交通費</h2><div class="overflow-x-auto" data-trips></div></article>`:payrollForm(s)+`<article class="bx-card"><h2>月間収支</h2><div data-total aria-live="polite"></div>${btn('travel','通勤ルートを編集',s.id,'flat')}</article>`}</div>`)
 }

 function paintList(){
   chart?.destroy();chart=null
   host.querySelector('[data-results]').innerHTML=screen==='clients'?companyList():matches()
   if(screen==='clients')radar()
 }
 function paint(){
   chart?.destroy();chart=null
   host.innerHTML=`<div class="bx bx-shell">${intro()}${screen==='dispatchdesk'?dispatch():(screen==='clients'?clients():matching())+'<div data-results></div>'}${hint('試作用の架空データです。実在する方の個人情報や機密事項は入力しないでください。')}</div>`
   if(screen!=='dispatchdesk')paintList()
   else if(sub>=2)calc()
 }
 function change(e){
   const el=e.target,k=el.dataset.key,v=el.value,s=screen==='dispatchdesk'?staff():null
   switch(k){
    case 'sector':sector=v;break
    case 'area':area=v;break
    case 'grade':gradeFilter=v;break
    case 'person':person=v;custom=null;startMatches();return
    case 'scope':scope=v;startMatches();return
    case 'worker':staffId=v;paint();return
    case 'method':s.travel.method=v;persist();paint();return
    case 'linked':s.pay.linked=!!+v;persist();paint();return
    case 'billMode':case 'payMode':{
      const field=k==='billMode'?'bill':'pay'
      if(!s.pay.hours){el.value=s.pay[k];toast('単位を換算するには月間稼働時間を入力してください。');return}
      if(s.pay[k]!==v&&s.pay[field]!=null)s.pay[field]=Math.round(s.pay[field]*(v==='時給'?1/s.pay.hours:s.pay.hours))
      s.pay[k]=v;persist();paint();return
    }
    default:if(el.name==='base'&&el.validity.valid){today=v;paint()}return
   }
   scope=chosen='';companyPage=0;paintList()
 }
 function edit(e){
   const el=e.target
   if(el.name==='find'){q=el.value;companyPage=0;scope=chosen='';paintList();return}
   if(el.name==='keyword'){needle=el.value;jobPage=0;activeJob='';paintList();return}
   if(screen!=='dispatchdesk'||sub<2)return
   const obj=sub===2?staff().travel:staff().pay
   if(el.name==='route')obj.route=el.value
   else if(el.hasAttribute('data-number')&&Object.hasOwn(obj,el.name))obj[el.name]=el.validity.valid?el.valueAsNumber:null
   else return
   persist();calc()
 }
 function startJob(j){
   narrow=null;memo=null;chosen=scope=j.site;activeJob=needle=j.id;jobPage=0
   go('talent')
 }
 function click(e){
   const b=e.target.closest('[data-bx]')
   if(!b||b.disabled)return
   const id=b.dataset.id,act=b.dataset.bx,j=jobs.find(x=>x.id===activeJob),p=candidate(),c=db?.cases.find(x=>x.id===id)
   switch(act){
    case 'office':scope=chosen=id;jobPage=0;activeJob=needle='';paintList();break
    case 'clear':scope=area=gradeFilter=sector=q=chosen='';companyPage=0;paint();break
    case 'area':return openArea(selected())
    case 'firm':return openFirm(selected())
    case 'prev':case 'next':{
     const d=act==='prev'?-1:1
     if(screen==='clients'){companyPage+=d;chosen=''}else{jobPage+=d;activeJob=''}
     paintList();host.querySelector('[data-results]').scrollIntoView({block:'start'});break
    }
    case 'match':return openCandidates(offices.get(id))
    case 'jobs':{
     const s=selected()
     dialog(s.name+'　募集案件',s.jobs.map(job=>`<div class="bx-key flex flex-wrap items-center justify-between"><div><strong>${h(job.title)}</strong><small>${h(job.id+'　'+job.mode+'　'+yen(job.hour)+'/時')}</small></div>${btn('single','適合率を確認',job.id)}</div>`).join(''))
     activeDialog.addEventListener('click',e=>{const item=e.target.closest('[data-bx=single]');if(!item)return;activeDialog.close();openCandidates(s,s.jobs.find(job=>job.id===item.dataset.id))});break
    }
    case 'company':return openFirm(offices.get(id),'clients')
    case 'detail':return openDetail(j.id)
    case 'job':activeJob=id;paintList();break
    case 'prefs':return preferences()
    case 'reload':return go('talent')
    case 'sheet':case 'recommend':{
     const sheet=act==='sheet'
     return printText(sheet?'匿名スキルシート':'推薦文（営業コメント）',proposal(printable(p),j,matchPerson(p,j),sheet),sheet)
    }
    case 'enqueue':
     return caseForm(entry(j,offices.get(j.site),p,kind,0,0,today,month),true)
    case 'sub':sub=+id;paint();break
    case 'kind':kind=+id;paint();break
    case 'new':scope=needle=activeJob='';jobPage=0;go('talent');break
    case 'advance':case 'backstage':
     c.stage=Math.min(4,Math.max(c.stage+(act==='advance'?1:-1),0));persist();paint()
     host.querySelector('[data-bx=editcase][data-id="'+CSS.escape(c.id)+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'})
     break
    case 'editcase':return caseForm(c)
    case 'jumpjob':{
     const found=jobs.find(job=>job.id===c.jid)
     if(!found)return toast('この案件は現在の集計月に掲載されていません。登録月 '+c.month+' をご確認ください。')
     pendingPerson=c.engineer;custom=null;startJob(found);break
    }
    case 'activate':{
     const job=jobs.find(job=>job.id===c.jid)
     return contractForm({id:c.id,engineer:c.engineer,company:c.company,location:c.location,site:c.site,title:c.title,unit:'',from:today,renew:addDays(today,90),exempt:false,officeDue:'',
       travel:{...transitDefaults(),route:'自宅 〜 '+c.location},pay:{...payDefaults(),bill:job?Math.round(job.unit*10000/160):4100,pay:job?.hour??who(c.engineer).current}},true)
    }
    case 'contract':return contractForm(db.staff.find(x=>x.id===id))
    case 'travel':case 'pay':case 'staffjump':staffId=id;sub=act==='pay'?3:act==='travel'?2:1;paint();break
   }
   if(['office','job'].includes(act)){
     const section=host.querySelector('.bx-stack')
     if(section&&section.getBoundingClientRect().top>innerHeight*.8)section.scrollIntoView({block:'start'})
   }
 }
 return {mount(page,feed,period,context,profile=null){
   if(page==='talent'){
     mine=profile
     person=pendingPerson&&pendingPerson!=='self'?pendingPerson:mine?'self':'E01'
     if(!pendingPerson)activeJob=''
     pendingPerson='';memo=null;custom=null;jobPage=0
     if(context){narrow=context.ids?new Set(context.ids):null}
   }
   screen=page
   if(sites!==feed){
     sites=feed;month=period;offices=new Map(sites.map(s=>[s.id,s]));jobs=sites.flatMap(s=>s.jobs);memo=null
     if(!offices.has(chosen))chosen=sites[0]?.id||''
     if(!offices.has(scope))scope=''
   }
   if(!sites.length){host.innerHTML=empty('該当月のデータはありません。');return}
   if(!db&&page!=='clients'){
     try{
       const prior=JSON.parse(storage?.getItem(sid)||'null')
       if(Array.isArray(prior?.cases)&&prior?.staff?.length&&Array.isArray(prior.staff)&&[...prior.cases,...prior.staff].every(c=>who(c.engineer)))db=prior
     }catch{stored=false}
     if(!db){db=seed(sites,month,today);persist()}
   }
   if(context){
     sector=gradeFilter=q='';needle=activeJob=context.job||''
     companyPage=jobPage=0
     area=context.city||context.pref||''
     const match=sites.find(s=>(!area||s.city===area||s.pref===area)&&(!context.company||s.company===context.company))
     chosen=match?.id||sites[0].id
     if(!match)area=''
     if(context.company&&match)q=match.name
     scope=page==='talent'&&context.company&&match?match.id:''
     if(page==='talent'&&area&&!scope)needle=(match?.area||'').split(' ').slice(0,context.city?2:1).join(' ')
   }
   if(page==='talent'&&scope)chosen=scope
   if(page==='clients'&&chosen&&scope&&chosen!==scope)scope=''
   if(page==='clients'&&chosen&& !area&&!q&&!sector&&!gradeFilter)companyPage=Math.floor(sites.findIndex(s=>s.id===chosen)/8)
   if(page==='talent'&&chosen&&area&&selected()?.city!==area&&selected()?.pref!==area)chosen=''
   events=new AbortController()
   for(const [name,fn] of [['click',click],['change',change],['input',edit]])host.addEventListener(name,fn,{signal:events.signal})
   paint()
   return ()=>{events.abort();chart?.destroy();chart=null;activeDialog?.close();mine=null;memo=null;custom=null}
 }}
}
