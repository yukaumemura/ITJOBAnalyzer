import {postingDay,postingHeat} from './calendar-model.js'
import {metrics as m,avg,ratio,over,lack,ranking,summary,dimension,unique,total,riskRate,isGrad} from './atlas-model.js'
import {h,n,pc,fmt,pct,empty,select,tools,badge,table,tiles,note,pair,ring,bars,gauge,stacked,tx,svg,color,phaseRadar} from './atlas-charts.js'
import {companyPhases,phases,phaseText} from './process-model.js'
import {childcareCard} from './company-insights.js'
import {dateAt,endOf} from './model.js'
import {signal} from './urgent.js'
const count=(rows,key)=>ranking(rows,key).map(([k,v])=>[k,v.length])
const company=(c,id)=>c.data.name('company',id)
export function projects(c,u){
 const {projectBy,projectKey}=c.state,groups=ranking(c.rows,dimension(c,projectBy))
 const rows=groups.find(([k])=>k===projectKey)?.[1]||c.rows
 const selectBar=tools(select('projectBy','切り口',[['user','業界'],['company','企業'],['role','職種']],projectBy),
 select('projectKey','対象',[['','すべて'],...groups.map(([k,a])=>[k,k+'（'+n(a.length)+'件）'])],projectKey),u.link('プロジェクト',rows,'求人を見る'))
 const data=[...new Map(rows.map(j=>[m(j).project,j])).values()]
 const period=companyPhases(data),parts=period.map((v,i)=>[phases[i],v]),base='推定実案件 '+n(data.length)+'件'
 const series=['新規開発','既存システム改修','保守運用','マイグレーション','クラウド移行'].map(x=>[x,j=>m(j).type===x])
 series.push(['DX推進',j=>m(j).dx],['レガシー',j=>m(j).legacy],['AI導入',j=>m(j).ai],['長期（1年超）',j=>m(j).months>12],['短期（3か月以内）',j=>m(j).months<=3],['増員募集',j=>m(j).raise],['欠員補充',j=>!m(j).raise])
 const bins=series.map(([k,fn])=>[k,ratio(data,fn),u.go(k,rows.filter(fn))])
 const linked=new Map(rows.map(j=>[j.id,m(j).project]))
 const alerts=c.alerts.filter(p=>p.source&&linked.has(p.source))
 const urgent=unique(alerts,p=>linked.get(p.source))
 const risk=riskRate(data,c.risk),delay=riskRate(data,c.risk,true)
 const summaryRows=[
  ['プロジェクト数',n(data.length)+'件','求人掲載 '+n(rows.length)+'件から重複を除外'],
  ['平均チーム人数',fmt(avg(data,j=>m(j).size),'人'),'1案件あたりのチーム人数'],
  ['平均期間',fmt(avg(data,j=>m(j).months),'か月'),'1案件あたりのプロジェクト期間'],
  ['緊急募集率',c.loading?'集計中':c.alertError?'未確認':pc(urgent,data.length),
   c.loading?'緊急募集の情報を取得中':c.alertError?'緊急募集の情報を取得できませんでした':'発令中の緊急募集に該当する案件 '+n(urgent)+'件'],
  ['開発炎上率',pct(risk),'直近6か月の開発状況から集計'],
  ['納期遅延率',pct(delay),'直近6か月の納期の記録から集計']
 ].map((row,i)=>[i+1,...row])
 const heads=['№','内容','数値','備考']
 const overview=u.card('プロジェクト概要',
   '<div class="az-project-summary">'+table(heads,summaryRows,'プロジェクト概要')+'</div>',
   '',[heads,...summaryRows],n(rows.length)+'件の求人掲載')
 const phaseTable=table(['工程','担当割合'],parts.map(([name,v])=>[name,phaseText(v)]),'開発工程別の担当割合')
 const breakdown=u.card('開発工程の担当比率',
   '<div class="az-phase"><div class="az-phase-layout">'+phaseTable+phaseRadar(parts)+'</div></div>',
   '案件ごとに各工程の工数が占める割合を求め、全案件を同じ重みで平均しています。',
   [['工程','比率（%）'],...parts.map(([k,v])=>[k,v/10])],base)
 return selectBar+overview+
 '<div class="az-project-charts">'+pair(breakdown,
 u.card('案件の特徴と募集理由',bars(bins,'%',100),'案件の代表求人で判定。技術・期間・募集理由は重複します。',[['特徴','割合（%）'],...bins.map(x=>x.slice(0,2))],base))+'</div>'+
 u.card('プロジェクト規模',stacked(count(data,j=>m(j).size<=5?'5人以下':m(j).size<=10?'6〜10人':m(j).size<=30?'11〜30人':m(j).size<=50?'31〜50人':'51人以上')),'チーム人数帯ごとの案件構成比。規模と期間はサンプルの階級内で補間。',[],base)
}
export const level=p=>Math.max(p.alert.dispatch.level,p.alert.free.level)
export function matchAlerts(c,items){
 const keys=new Set(c.rows.map(j=>j.id)),places=new Set(c.rows.map(j=>c.data.name('city',j.city)))
 const firms=new Set(c.rows.map(j=>company(c,j.company)))
 return items.filter(p=>p.alert&&(p.source?keys.has(p.source):
   (c.region.nation||[...places].some(k=>p.terms.city.includes(k)))&&(!(c.f.company||c.f.companyScope)||firms.has(p.client))))
 .sort((a,b)=>level(b)-level(a))
}
function bulletin(c,p,u){
 const j=c.rows.find(x=>x.id===p.source),t=p.terms,a=p.alert
 const cells=[['企業名',p.client],['事業所・工場',t.site],['勤務地',t.city],['必要職種',a.role||j?.role||t.role],['必要スキル',t.skills],['必要経験',fmt(Number(t.years),'年')],['必要人数',t.count+'人'],['確保済み',a.secured==null?null:a.secured+'人'],['残り不足',a.secured==null?null:Math.max(0,t.count-a.secured)+'人'],['募集期限',a.until],['希望着任日',t.start],['案件単価',c.permissions?(j?m(j).unit+'万円/月（試算）':null):'企業会員限定'],['プロジェクト状況',a.situation||'未確認'],['最終更新',p.updated]]
 return `<article class="az-post"><h3>${h(t.title)}</h3>${signal(a)}${tiles(cells.map(([k,v])=>[k,v||'未確認']))}${p.example?u.link(t.title,[j],'元のサンプル求人を確認'):`<button class="secondary" data-post-open="${h(p.id)}">求人詳細を確認</button>`}</article>`
}
function previewAlert(c,u,j){
  const a=m(j),count=j.seats,secured=Math.min(count-1,a.staff),rest=Math.floor(count/3)
  const t={role:j.role,skills:j.skills.map(k=>c.names[k]).join('・'),years:j.minYears,title:j.title,city:dimension(c,'city')(j),site:j.site,count,start:dateAt(c.day+22)}
  const example={role:j.role,reason:'次期リリースの作業体制を増強するため',situation:'進行中（募集の緊急度とは別に管理）',until:dateAt(c.day+14),secured,dispatch:{count:count-rest,level:5},free:{count:rest,level:rest?4:0}}
  return '<details class="az-example"><summary>警報の表示例を確認する（架空・通知なし）</summary>'+note('この地域の求人を使った例です。警報は発令されず、集計にも含まれません。')+bulletin(c,{example:true,client:company(c,j.company),source:j.id,terms:t,alert:example,updated:dateAt(c.day)+' 12:00'},u)+'</details>'
}
export function shortage(c,u){
 const data=c.rows.filter(j=>over(j,c.day)),groups=ranking(data,j=>j.role)
 const rows=[...c.rows].sort((a,b)=>b.seats-m(b).staff-(a.seats-m(a).staff)||a.from-b.from).slice(0,20)
 const guide=['🟢 将来の増員予定','🟡 通常募集','🟠 優先募集','🔴 緊急募集','🚨 超特大緊急募集']
 return pair(u.card('IT人材不足度',gauge(lack(c.rows,c.day))+u.link('60日以上の長期掲載',data,n(data.length)+'件の長期掲載'),'掲載60日以上の割合を代理指標として使用。実際の炎上とは独立しています。'),
 u.card('長期掲載の多い職種',bars(u.items(groups)),'掲載60日以上の求人数。',[['職種','件数'],...groups.map(([k,a])=>[k,a.length])]))+
 u.card('超特大炎上警報｜発令中の求人',tools(...guide.map((x,i)=>badge('Lv.'+(i+1)+' '+x)), '<a href="#status">特定企業ステータスで設定 →</a>')+
 (c.alertError?empty('登録求人を確認できませんでした。'):c.alerts.map(p=>bulletin(c,p,u)).join('')||empty('この条件で発令中の警報はありません。')+previewAlert(c,u,rows[0])),
 '現在発令中の警報を募集レベル順に表示。求人一覧の先頭と派遣元・営業のお知らせに連動します。外部送信なし。手入力の案件は勤務地と企業名で照合します。',[],c.alerts.length+'件・登録求人')+
 u.card('不足人数の試算｜上位20件',table(['企業・事業所','案件・職種','必要','確保済み','不足','開発炎上率'],rows.map(j=>[h(company(c,j.company))+'<br>'+h(j.site),u.link(j.title,[j])+'<br>'+h(j.role),j.seats+'人',m(j).staff+'人',(j.seats-m(j).staff)+'人',pct(c.risk(j).rate)])),'架空の要員計画を用いた試算です。警報の発令や通知は行いません。')
}
export function offices(c,u){
 const firms=ranking(c.rows,j=>j.company)
 const list=firms.slice(0,10),sum=c.rows.length,peak=list[0][1].length
 let cumulative=0,points=[]
 const series=list.map(([id,a],i)=>{
   const x=54+i*47,y=197-160*a.length/peak
   cumulative+=a.length
   const yy=197-160*cumulative/sum
   points.push([x,yy])
   return `<g ${u.go(company(c,id),a)} data-tip="${h(company(c,id))} ${n(a.length)}件・累積${pc(cumulative,sum)}"><rect x="${x-15}" y="${y}" width="30" height="${197-y}" fill="#3b79e7" rx="3"/>${tx(x,y-6,n(a.length))}${tx(x,216,i+1+'位')}</g>`
 }).join('')
 const graph=svg('掲載件数と累積シェア',552,228,series+`<polyline points="${points.join(' ')}" stroke="#e7892a" fill="none" stroke-width="3" pointer-events="none"/>`+points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#e7892a" data-tip="累積 ${pct((197-y)*100/160)}"/>`).join('')+tx(546,39,'100%','end')+tx(546,198,'0%','end'))
 return '<div id="az-map-host"></div>'+pair(u.card('企業別の集中度｜パレート図',graph,'青い棒は上位10社の求人件数。オレンジは全求人に対する累積比率です。',[['企業','求人件数'],...firms.map(([id,a])=>[company(c,id),a.length])]),
 u.card('求人企業・事業所',table(['企業名','事業所','求人数'],list.map(([id,a],i)=>[`${i+1}. <button class="az-link" data-act="firmStatus" data-id="${id}">${h(company(c,id))}</button>`,unique(a,j=>j.siteId)+'拠点',u.link(company(c,id),a,n(a.length)+'件')])),'企業名から企業の分析画面、求人数から求人詳細へ進めます。'))
}

import {funnel} from './viz-core.js'
function routeChart(c,u,network=false){
 const tiers=['自社開発','元請け','二次請け','三次請け','四次請け以上','未確認']
 let offset=0
 const r=tiers.map(t=>c.rows.filter(j=>m(j).chain===t))
 const links=tiers.map((k,i)=>{
   const a=r[i],wide=108*a.length/c.rows.length,x=100+offset+wide/2,y=17+34*i+offset+wide/2
   offset+=wide
   const line=network?1+Math.sqrt(wide):wide
   return `<g ${u.go(k,a)} data-tip="${k} ${n(a.length)}件"><path d="M42 ${network?158:x} C105 ${network?158:x} 112 ${y} 186 ${y} H329 C412 ${y} 421 ${network?158:x} 474 ${network?158:x}" fill="none" stroke="${color(i)}" stroke-opacity=".46" stroke-width="${line}"/>
   ${network?`<circle cx="180" cy="${y}" r="${4+Math.sqrt(wide)}" fill="${color(i)}"/>`:''}<rect x="194" y="${y-17}" width="138" height="34" rx="7" fill="white" stroke="${color(i)}"/>${tx(263,y+5,k+' '+n(a.length))}</g>`
 }).join('')
 return svg(network?'商流ネットワーク':'商流のサンキー図',525,313,links+[42,474].map((x,i)=>`${network?`<circle cx="${x}" cy="158" r="19" fill="#2364ce"/>`:`<rect x="${x-7}" y="100" width="14" height="108" rx="6" fill="#2364ce"/>`}${tx(x,50,i?'エンジニア':'発注元')}`).join(''))
}
function firmGraph(c,u){
 const rows=ranking(c.rows,j=>j.company).slice(0,6)
 return svg('発注分野から受注企業、エンジニアまで',540,300,rows.map(([id,list],i)=>{
 const user=ranking(list,j=>m(j).user)[0][0],y=26+49*i,k=company(c,id)
 return `<g ${u.go(k,list)} data-tip="${h(user+' → '+k)} ${n(list.length)}件"><path d="M155 ${y}H218 L432 ${y} L512 148" stroke="${color(i)}" stroke-width="3" opacity=".42" fill="none"/><circle cx="155" cy="${y}" fill="${color(i)}" r="6"/><circle cx="218" cy="${y}" fill="${color(i)}" r="${6+8*list.length/rows[0][1].length}"/>${tx(147,y+4,user.slice(0,11),'end')}<rect x="235" y="${y-16}" width="186" height="31" fill="white"/>${tx(239,y+4,k.slice(0,14),'start')}</g>`
 }).join('')+'<circle cx="512" cy="148" r="14" fill="#2666df"/>'+tx(498,118,'技術者'))
}
export function trade(c,u){
 const a=c.rows,rows=a.filter(j=>!m(j).renewed),groups=ranking(a,j=>m(j).chain)
 const heads=groups.map(([k,r])=>[k,unique(r,j=>j.company),r.length])
 const items=['SES','派遣','請負','業務委託','自社内開発','未確認'].map(k=>[k,ratio(a,j=>m(j).path===k),u.go(k,a.filter(j=>m(j).path===k))])
 return tiles([['エンドユーザー企業',unique(a,j=>m(j).user+'-'+j.city)+'社','業界と市区町村から推定'],['フリーランス受入率',pct(ratio(a,j=>m(j).free))],['平均案件単価',fmt(avg(a,j=>m(j).unit),'万円/月'),'集計値のみ'],['契約更新率',pct(ratio(a,j=>m(j).renewed))],['平均契約期間',fmt(avg(a,j=>m(j).months),'か月')],['待機エンジニア',n(total([...new Map(a.map(j=>[j.city,j])).values()],j=>Math.round(m(j).supply*.1)))+'人','模擬供給人数の10%']])+
 pair(u.card('商流別の求人分布',routeChart(c,u),'サンキー図。発注元から掲載企業の受注階層を経由する求人の流れです。線幅は掲載件数を示します。',[['受注階層','企業数','掲載件数'],...heads]),
 u.card('取引ネットワーク',c.permissions?firmGraph(c,u):routeChart(c,u,true),c.permissions?'発注業界 → 受注企業上位6社 → 技術者の架空取引例。':'発注元とエンジニアの間の受注階層。円の大きさは件数。社別の取引例・単価は企業プロフィール限定です。'))+
 pair(u.card('受注階層別の企業数',table(['受注階層','企業数','求人件数'],heads),'各階層に同じ会社が重複する場合があります。'),u.card('契約形態',bars(items,'%',100),'全掲載求人に占める構成比。'))+
 u.card('契約終了理由',bars(u.items(ranking(rows,j=>m(j).reason))),'未更新の契約のみ。掲載1件につき契約1件の想定です。',[],rows.length)+
 (c.permissions?u.card('企業向け｜取引関係と単価の試算',table(['発注業界','受注企業','階層','月額単価'],a.slice(0,25).map(j=>[m(j).user,h(company(c,j.company)),m(j).chain,m(j).unit+'万円'])),'先頭25件の架空の取引例です。実際の契約は参照していません。'):'')
}
const values=c=>(c.ledger?.s||summary(c.rows,c.month,c.risk))
export function salary(c,u){
 const s=values(c),rows=c.rows
 const limits=[0,300,400,500,600,700,800,900,1000]
 const bins=limits.map((v,i)=>[i?v+'〜':'300未満',rows.filter(j=>j.salary>=v&&j.salary<(limits[i+1]||Infinity))])
 const peak=Math.max(...bins.map(x=>x[1].length))
 const hist=svg('提示年収の度数分布',618,240,bins.map(([k,a],i)=>{
   const y=200-159*a.length/peak
   return `<g data-tip="${k}万円 ${n(a.length)}件" ${u.go(k+'万円',a)}><rect x="${8+i*67}" y="${y}" width="65" height="${200-y}" fill="${a.length===peak?'#2668e4':'#88b2fa'}"/>${tx(41+i*67,y-6,n(a.length))}${tx(41+i*67,223,k)}</g>`
 }).join(''))
 const jobs=ranking(rows,j=>j.role),csv=jobs.map(([k,a])=>[k,Math.round(avg(a,j=>j.salary)),a.length])
 return tiles([['平均提示年収',fmt(s.pay,'万円')],['中央値',fmt(s.median,'万円')],['月給換算',fmt(s.monthly,'万円')],['平均案件単価',fmt(s.cost,'万円/月')]])+
 pair(u.card('提示年収ヒストグラム',hist,'横軸は年収下限（万円）、縦軸は掲載件数。最後の階級は1,000万円以上。',[['年収帯（万円）','件数'],...bins.map(([k,a])=>[k,a.length])]),
 u.card('職種別・平均提示年収',bars(csv.map(([k,v],i)=>[k,v,u.go(k,jobs[i][1])]),'万円'),'賞与や個別の手当は加算していません。',[['職種','平均下限（万円）','件数'],...csv]))+
 '<button class="secondary" data-tabgo="0" data-box>総合ステータスで年収の箱ひげ図を見る</button>'
}
export function working(c,u){
 const a=c.rows,s=values(c)
 const group=[['夜勤あり',j=>j.shift==='夜勤あり'],['交替勤務',j=>j.shift==='交替勤務'],['土日祝休み',j=>m(j).days.includes('土日祝休み')],['フレックスタイム',j=>String(m(j).time).includes('フレックス')],['リモート可能',j=>j.work!=='出社'],['フルリモート',j=>j.work==='フルリモート']]
 function rates(title,defs){
  const values=defs.map(([k,fn])=>[k,ratio(a,fn),u.go(k,a.filter(fn))])
  return u.card(title,bars(values,'%',100),'求人票で各条件に該当する割合。未確認を含む全掲載件数が分母です。',[['制度・条件','割合（%）'],...values.map(x=>x.slice(0,2))])
 }
 return tiles([['平均年収',fmt(s.pay,'万円')],['年収中央値',fmt(s.median,'万円')],['月平均残業',fmt(s.ot,'時間')],['平均年間休日',fmt(s.holiday,'日')],['有休取得率',pct(avg(a,j=>m(j).leave))],['離職率',pct(avg(a,j=>m(j).turnover))],['契約更新率',pct(ratio(a,j=>m(j).renewed))],['福利厚生充実度',fmt(s.welfare,'点')]])+
 pair(rates('勤務時間・働き方',group),rates('待遇・制度・施設',Object.keys(m(a[0]).benefits).map(k=>[k,j=>m(j).benefits[k]])))+
 childcareCard(a,c.month,c.name)
}
export function education(c,u){
 const a=c.rows,novice=a.filter(j=>j.minYears===0),trained=novice.filter(j=>m(j).benefits.教育研修制度),final=trained.filter(j=>m(j).benefits.資格取得支援)
 const stages=['求人総数','未経験歓迎','研修あり','資格支援もあり'],counts=[a.length,novice.length,trained.length,final.length]
 const start=endOf(c.month,-1)+1,days=Array.from({length:c.day-start+1},(_,i)=>a.filter(j=>j.from===start+i))
 const peak=Math.max(1,...days.map(r=>r.length))
 const cal=`<div class="az-cal">${'日月火水木金土'.split('').map(k=>'<b>'+k+'</b>').join('')}${days.map((r,i)=>`<button ${u.go(dateAt(start+i)+'掲載',r)} data-tip="${dateAt(start+i)}・${n(r.length)}件" style="${!i?'grid-column:'+(new Date(dateAt(start)).getUTCDay()+1)+';':''}${postingHeat(dateAt(start+i),r.length/peak)}">${postingDay(dateAt(start+i))}<b>${n(r.length)}</b></button>`).join('')}</div>`
 return tiles([['未経験歓迎',pc(novice.length,a.length)],['新卒採用',pct(ratio(a,isGrad))],['研修制度充実度',fmt(avg(a,j=>m(j).training),'点')],['研修と資格支援',n(final.length)+'件']])+
 pair(u.card('未経験からの求人の絞り込み',funnel(stages,counts)+tools(u.link('未経験・研修・資格支援',final,'資格支援もあり'),u.link('研修ありの未経験求人',trained,'該当求人を見る'),'<a href="#entry">未経験参入へ →</a>'),'上の条件に次の条件を加えた件数。選考の通過率ではありません。',[['条件','件数'],...stages.map((k,i)=>[k,counts[i]])]),
 u.card('新規掲載カレンダー',cal,'月末に掲載中の求人を掲載開始日で集計。下段は件数。色が濃いほど掲載件数が多い日です。',[['掲載日','件数'],...days.map((r,i)=>[dateAt(start+i),r.length])]))+'<div id="az-training"></div>'
}
