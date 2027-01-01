import {dateLabel as fullDay} from './calendar-model.js'
import {day,diff} from './work-model.js'
import {responses,cohorts,waitStats,categoriesOf,profileStats} from './operations-model.js'
import {h,n,pc,no,foot,legend,blue,green,orange,slate,svg,text,panel,grid,scroll,summary,select,dots,pairLegend,paginate,repaint,hist,funnel,heat} from './viz-core.js'

const members='表示中の記録'
const tag=items=>items.some(x=>x.demo||x.sample)?'サンプルを含む':members
export function responseChart(items,client,mode='calendar'){
 const {bins,pending,missing,total}=responses(items,client,mode==='weekday')
 const known=total-pending-missing
 const unit=mode==='weekday'?'平日':'暦日'
 return panel(8,summary([['送付先ごとの依頼',n(total)+'件'],['初回回答済み',n(known+missing)+'件'],['未回答',n(pending)+'件']])+
  (known?hist(['当日','翌日','2〜3日','4日以上'],bins):no('日数を計算できる回答がありません。'))+
  foot(`求人の発行・再発行から最初の回答までを${unit}で集計。未回答と受信日未記録の回答${missing}件は棒の集計に含めません。${mode==='weekday'?'土日を除き、祝日は含みます。同じ週末内は0日です。':''}`),
  tag(items),select('mode','日数の数え方',[['calendar','暦日'],['weekday','平日のみ']],mode))
}
export function stageChart(stages,month='',step='team'){
 const hasCandidates=stages.some(x=>x.candidate)
 const internal=hasCandidates&&step==='candidate'
 const field=internal?'candidate':'counts'
 const rows=stages.filter(x=>!month||x.month===month)
 const counts=[0,1,2,3].map(i=>rows.reduce((s,x)=>s+(x[field]?.[i]||0),0))
 const started=rows.reduce((s,x)=>s+x.started,0)
 return panel(9,(counts[0]?funnel(['依頼',internal?'候補者提案':'体制提案','面談実施','就業開始'],counts):no('この依頼月の案件がありません。'))+
  foot(`${internal?'「案件詳細」で記録した候補者の社内提案日を使用します。':''}同じ依頼月の案件を1案件1件で集計。各段階は前の条件も満たす件数です。面談は閲覧できる実施済みの記録を使用し、実施順は問いません。就業開始済みの全${started}件のうち、${started-counts[3]}件は前段階の記録がそろっていません。`),tag(rows),
  (hasCandidates?select('step','提案の区分',[['team','体制提案'],['candidate','候補者提案（社内）']],step):'')+select('month','依頼月',[['','全期間'],...new Set(stages.map(x=>x.month))],month))
}
export function gantt(items,jobs,today,lead='30',page=0){
 const dueFor=a=>a.closed?null:(a.replyBy||day(a.end,-Number(lead)))
 const list=items.slice().sort((a,b)=>(dueFor(a)||a.end).localeCompare(dueFor(b)||b.end))
 if(!list.length)return panel(10,no('表示中の配属記録はありません。'),members)
 const min=[today,...list.flatMap(x=>[x.start,dueFor(x)||x.start,...x.meetings.filter(m=>m.status!=='中止').map(m=>m.date)])].sort()[0]
 const max=[today,...list.flatMap(x=>[x.end,...x.meetings.filter(m=>m.status!=='中止').map(m=>m.date)])].sort().at(-1)
 const span=Math.max(1,diff(max,min)+1)
 const pos=date=>Math.max(0,Math.min(100,diff(date,min)*100/span))
 const {rows,pager}=paginate(list,page,8)
 const times=Array.from({length:5},(_,i)=>day(min,Math.round((span-1)*i/4)))
 const body=rows.map(a=>{
   const title=jobs.find(j=>j.id===a.job)?.title||'配属案件'
   const due=dueFor(a),label=a.replyBy?'回答期限':'回答目安'
   const meetings=a.meetings.filter(m=>m.status!=='中止')
   const dates=meetings.map(m=>h(fullDay(m.date).slice(5)+' '+m.kind+'（'+m.status+'）')).join('、')
   return `<div class="vz-band"><div><b>${h(title)}</b> <small>${h(a.owner||'担当未設定')}</small></div>
    <div class="vz-time"><span style="left:${pos(a.start)}%;width:${(diff(a.end,a.start)+1)*100/span}%"></span>
    <i style="left:${pos(today)}%" title="今日"></i>
    ${meetings.filter(m=>m.date>=min&&m.date<=max).map(m=>`<b style="left:${pos(m.date)}%" title="${h(m.date+' '+m.kind)}"></b>`).join('')}
    ${due&&due>=min?`<em style="left:${pos(due)}%" class="${a.replyBy?'vz-firm':''}" title="${label} ${h(due)}"></em>`:''}</div>
    <small>${h(a.start)} 〜 ${h(a.end)}　${due?label+' '+h(due):'更新なし'}${dates?'　面談 '+dates:''}</small></div>`
 }).join('')
 return panel(10,legend([blue,'配属期間'],[green,'面談'],['#922bb0','回答期限'],[orange,'回答目安'],['#47617c','今日'])+scroll(`<div class="vz-ruler">${times.map(d=>`<span>${d}</span>`).join('')}</div>${body}`,'配属と面談の時系列',660)+pager+
  foot('回答期限は派遣元の「契約更新」で設定できます。表示できる期限がない場合のみ、満了日から計算した目安を表示します。'),tag(jobs),select('lead','更新確認',[['14','満了14日前'],['30','満了30日前'],['45','満了45日前'],['60','満了60日前']],lead))
}
export function staffed(items){
 const acc=new Map()
 for(const r of items){
   if(!acc.has(r.role))acc.set(r.role,{need:0,filled:0,gap:0})
   const v=acc.get(r.role)
   for(const k of ['need','filled','gap'])v[k]+=r[k]
 }
 const max=Math.max(1,...[...acc.values()].map(v=>v.need))
 const body=[...acc].map(([role,x])=>[role,`<div class="vz-stack" style="width:${x.need*100/max}%"><i style="width:${x.filled*100/x.need}%;background:${green}"></i><i style="flex:1;background:#ffd6a6"></i></div>`,n(x.need),n(x.filled),n(x.gap),pc(x.filled,x.need)])
 return panel(11,(body.length?legend([green,'配属済み'],['#ffd6a6','未充足'])+grid(['部署・職種','必要枠','必要','確保','不足','充足率'],body,'必要人数と充足率',570):no('募集枠がありません。'))+
   foot('終了前の案件の募集人数と、本日時点の配属実績を比較します。兼務者は開始日の早い配属先で1人として数えます。'),tag(items))
}
export function waitChart(rows){
 const waiting=rows.filter(r=>r.waiting&&!r.next)
 const stats=waitStats(waiting.map(r=>r.days))
 return panel(12,summary([['配属先未決定',waiting.length+'人'],['中央値',stats.median==null?'—':n(stats.median)+'日'],['90パーセンタイル',stats.p90==null?'—':n(stats.p90)+'日']])+
   (waiting.length>stats.missing?hist(['1〜7日','8〜14日','15〜21日','22〜28日','29日以上'],stats.bins,'人'):no('日数が分かる待機者はいません。'))+
   foot(`待機開始日を含む暦日数。配属決定済みと開始日未記録の${stats.missing}人は分布から除いています。90パーセンタイルは短い順に並べて90%に達する日数です。`),tag(rows.map(r=>r.p)))
}
export function cohortChart(w){
 const rows=cohorts(w)
 const body=rows.map(({m,count,unknown,cells})=>[m,count+'人',...cells.map(c=>c==null?'<span class="vz-future">未経過</span>':`<span title="${c}人 / ${count}人">${heat(100*c/count)}</span>`),unknown+'人'])
 return panel(13,(body.length?grid(['修了月','修了者','当月','1か月','2か月','3か月','4か月','5か月','6か月','技術未記録'],body,'修了後の経過月別の累計配属率',795):no('修了した研修はありません。'))+
  foot('同月に複数の研修を修了した人は1人にまとめます。修了日以降に研修スキルと案件の必須技術が1つ以上一致する配属を開始した割合です。閲覧可能な履歴を使い、未来の月は集計しません。'),tag(w.trainingLog||[]))
}
export function matchChart(person,free,idx='0'){
 const offers=person?.items||[],j=offers[+idx]
 const pay=free?free.fee:person?.salary
 const a=free?['希望月額','円']:['希望年収','万円']
 const entries=[[a[0],a[1],pay,j?.salary],['片道通勤','分',person?.max,j?.travel],['月間残業','時間',person?.ot,j?.ot]]
 return panel(14,(offers.length?select('offer','比較する案件',[...offers.map((o,i)=>[i,o.title]),['other','直接入力']],idx):'')+
   pairLegend('希望条件','案件条件')+`<div class="vz-match">${entries.map(([label,u,a,b],i)=>`<div><strong>${label}（${u}）</strong><label>希望<input aria-label="${label}の希望" type="number" inputmode="decimal" min="0" step="any" placeholder="未設定" value="${h(a??'')}"></label><label>案件<input aria-label="${label}の案件条件" type="number" inputmode="decimal" min="0" step="any" placeholder="未確認" value="${h(b??'')}"></label><div class="vz-rowout"></div></div>`).join('')}</div>`+
   foot('案件の値から希望を引いた差です。通勤と残業の希望は上限です。入力はこの画面内でのみ使い、登録内容は変わりません。'),'条件の試算')
}
export function bindMatch(node,person,free){
 repaint(node,({offer})=>matchChart(person,free,offer))
 function update(){
   node.querySelectorAll('.vz-match > div').forEach((row,i)=>{
     const [a,b]=[...row.querySelectorAll('input')].map(x=>x.value&&x.validity.valid?x.valueAsNumber:null)
     const out=row.querySelector('.vz-rowout')
     out.innerHTML=dots(a,b,Math.max(1,a,b)*1.1)+(a!=null&&b!=null?`<b>${b>a?'+':''}${n(b-a)}${[free?'円':'万円','分','時間'][i]}</b>`:'')
   })
 }
 node.oninput=update
 node.addEventListener('change',update)
 update()
}
export function completion(account,w,live){
 const bars=[]
 const add=(key,num,total)=>bars.push(`<div class="vz-progress"><span>${key}</span><div class="vz-stack"><i style="background:${blue};width:${total?100*num/total:0}%"></i></div><b>${n(num)} / ${n(total)}　${pc(num,total)}</b></div>`)
 add('会員登録',account?.member?1:0,1)
 for(const type of ['company','engineer']){
   const fields=profileStats(type==='company',live?.type===type?live.data:account?.profiles?.[type])
   add(type==='company'?'企業の必須項目':'エンジニアの必須項目',fields.num,fields.total)
 }
 if(w){
   const msgs=w.messages.filter(m=>m.to===w.me.key)
   add('受信通知の既読',msgs.filter(x=>x.read).length,msgs.length)
 }
 return panel(16,bars.join('')+foot('本人の登録状況を表示します。任意項目は含みません。使う会員区分だけ登録できます。'+(w?'既読率は現在の役割が受信した通知・メッセージが対象です。':'受信通知の既読率はお知らせで確認できます。')),'本人のみ')
}
export function pareto(rows){
 const parts=categoriesOf(rows)
 const width=Math.max(525,parts.length*102+95),interval=(width-98)/parts.length
 const x=i=>52+(i+.5)*interval,y=p=>187-p*1.54
 const body=parts.length?legend([blue,'件数（左軸）'],[orange,'累積割合（右軸）'])+scroll(svg(width,231,'理由別の件数と累積割合', [0,25,50,75,100].map(v=>`<path d="M51 ${y(v)}H${width-50}" stroke="#e5edf7"/>`+text(width-46,y(v)+5,v+'%','start')+(Number.isInteger(parts[0].count*v/100)?text(42,y(v)+5,n(parts[0].count*v/100),'end'):'')).join('')+
  parts.map(({name,count},i)=>`<rect x="${x(i)-26}" y="${y(100*count/parts[0].count)}" width="52" height="${154*count/parts[0].count}" rx="3" fill="#6ea2f6"/>`+text(x(i),177,n(count),'middle','#092960')+text(x(i),212,name,'middle','#324664',13)).join('')+
  `<polyline points="${parts.map((v,i)=>x(i)+','+y(v.pc)).join(' ')}" stroke="${orange}" stroke-width="3" fill="none"/>`+
  parts.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v.pc)}" r="4" fill="${orange}"/>`+text(x(i),y(v.pc)-9,n(v.pc)+'%','middle','#934410')).join('')), '理由別の件数と累積割合',width):no('現在の表示範囲に投稿はありません。')
 return panel(17,body+foot('現在の一覧を理由別に集計します。件数が少ない内容でも緊急度は個別に確認してください。氏名や本文は図に出しません。'),n(rows.length)+'件')
}
export function promoChart(counts,external=false,video=true,link=true){
 const labels=['ページ表示',...(video?[external?'動画を開く':'動画再生']:[]),...(link?['求人閲覧']:[])]
 const data=[counts[0],...(video?[counts[1]]:[]),...(link?[counts[2]]:[])]
 return panel(15,funnel(labels,data,'回')+foot('このタブで上から順に進んだ回数です。同じ表示中の重複操作は除きます。外部の動画や求人はリンクを開いた時点で数えます。'+(video?'':' 動画は未登録です。')+(link?'':' 求人リンクは未登録です。')),'このタブ')
}

// Never collect a viewer identifier, URL, or video contents. The counter lasts for this tab session.
const promoMemory=new Map()
export function mountPromo(content){
 const promo=content.querySelector('.co-promo')
 if(!promo)return
 let key=0
 for(const ch of promo.dataset.version)key=(key*31+ch.codePointAt(0))>>>0
 const id='itja-promo-v26-'+key
 let counts=promoMemory.get(id)||[0,0,0]
 try{
   const prev=JSON.parse(sessionStorage.getItem(id))
   if(Array.isArray(prev)&&prev.length===3&&prev.every(x=>Number.isSafeInteger(x)&&x>=0))counts=prev
 }catch{}
 const video=!!promo.querySelector('video')||!!promo.querySelector('[data-vz-video]')
 const jobs=promo.querySelector('[data-vz-jobs]')
 const slot=document.createElement('div')
 content.append(slot)
 const draw=()=>{
    promoMemory.set(id,counts)
    try{sessionStorage.setItem(id,JSON.stringify(counts))}catch{}
    slot.innerHTML=promoChart(counts,!!promo.querySelector('[data-vz-video]'),video,!!jobs)
 }
 let step=0
 function advance(k){if(step===k){counts[step++]++;draw()}}
 advance(0)
 if(!video)step=2
 promo.querySelector('video')?.addEventListener('play',()=>advance(1))
 promo.querySelector('[data-vz-video] a,.co-cap a')?.addEventListener('click',()=>advance(1))
 if(jobs?.tagName==='DETAILS')jobs.ontoggle=()=>{if(jobs.open)advance(2)}
 else jobs?.addEventListener('click',()=>advance(2))
}
