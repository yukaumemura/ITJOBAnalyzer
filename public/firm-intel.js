import {h,n,fmt,pct,pc,diff,empty,badge,table,pair,tools,note,select,button,svg,tx,color,bars,line,avg,ratio,ranking,unique,total,m,growth,summary,projects,product,division,profileOf,primary,mainStages,corp,jump,at,co,site,top,ask,grid,brief,timeline} from './firm-common.js'
import {trend,orgId,code,fixture,tech} from './firm-model.js'
import {radarComparison,dumbbell,divergence} from './atlas-charts.js'
import {lq} from './atlas-model.js'
import {industryFor} from './job-facts.js'
import {dateAt,endOf,snapshot} from './model.js'
import {mix} from './sample-seed.js'
export const measures=[
 ['n','求人総数','件','openings'],['projects','募集中のプロジェクト','件','workload'],['seats','募集人数','人','openings'],['shortage','IT人材不足度','%','gap'],
 ['added','新規掲載','件','openings'],['lost','掲載終了等','件','openings'],['permanent','正社員募集','人','openings'],['fixed','契約社員募集','人','openings'],
 ['agency','派遣エンジニア募集','人','trade'],['freelance','フリーランス受入可能枠','人','trade'],['gap','未充足の募集枠','人','gap'],['urgent','緊急募集（Lv.4以上）','件','urgent'],['alarms','超特大炎上警報発令中','件','urgent'],['mom','求人数の前月比','%','openings'],['yoy','求人数の前年同月比','%','future'],['growth','求人成長率（3か月）','%','future'],
 ['pay','平均提示年収','万円','pay'],['median','提示年収中央値','万円','pay'],['monthly','月給換算','万円','pay'],['hourly','時給換算','円','pay'],['cost','平均案件単価','万円/月','pay'],['ot','月平均残業','時間','conditions'],['holiday','平均年間休日','日','conditions'],['leave','有休取得率','%','conditions'],['remote','リモート可能率','%','conditions'],['full','フルリモート率','%','conditions'],['night','夜勤あり','%','conditions'],['shift','交替勤務','%','conditions'],
 ['rookie','未経験歓迎求人率','%','entry'],['newHires','未経験者受入実績','人','entry'],['gradHires','新卒採用実績','人','entry'],['midHires','中途採用実績','人','entry'],['train','教育研修充実度','点','education'],['cert','資格取得支援あり','%','education'],['care','育児支援満足度','%','benefits'],['welfare','福利厚生充実度','点','benefits'],['renew','契約更新率','%','trade'],['exit','離職率','%','review'],['risk','開発炎上率','%','workload'],['internal','IT内製比率','%','products'],['external','IT外部委託比率','%','trade']]
function spark(numbers){
 if(!numbers.every(Number.isFinite))return ''
 const low=Math.min(...numbers),span=Math.max(...numbers)-low||1
 return svg('前年同月、前月、当月',86,30,`<polyline fill="none" stroke="#3573dd" stroke-width="2.8" stroke-linejoin="round" points="${numbers.map((v,i)=>[4+39*i,25-20*(v-low)/span]).join(' ')}"/>`)
}
export function general(c,u){
 const {s,p,y}=trend(c)
 const cards=measures.map(([k,t,unit,tab])=>{
  const delta=x=>unit==='%'||unit==='点'?x!=null&&s[k]!=null?diff(s[k]-x,unit==='%'?'pt':'点'):'—':diff(growth(s[k],x))
  const info=p[k]==null?'':`前月 ${delta(p[k])} ／ 前年 ${delta(y[k])}`
  return `<button data-st="tab" data-val="${tab}" data-tip="${t}　${info}"><span>${t}</span><div><strong ${['urgent','alarms'].includes(k)?'data-fx-active="'+k+'"':''}>${['urgent','alarms'].includes(k)?'確認中':fmt(s[k],unit)}</strong>${spark([y[k],p[k],s[k]])}</div><small>${info||'詳細を確認'}</small></button>`
 })
 return `<div class="fx-kpi">${cards.slice(0,4).join('')}</div>`+
 brief('全41指標　募集・待遇・企業評価の詳細',`<div class="fx-kpi">${cards.slice(4).join('')}</div>`+note('折れ線は前年同月・前月・当月の3点。実績は架空の人員記録です。1求人の必要人数は配置済みと未充足枠の合計。フリーランス枠は重複あり。給与は下限を12か月・月160時間で換算。'))+
 u.card('企業と現場の特徴',narrative(c,u)+tools(jump('research','企業研究とSWOT'),jump('sites','配属先の違い'),jump('matrix','技術需要'),jump('fit','経験と条件を照合')),'求人・人員記録からルールで集計した考察です。重複掲載の可能性がある案件は、拠点、部署、案件名、開発対象、掲載時期で推定します。')
}
function peers(c,kind='sector'){
 const {company:x,rows:a,national}=c
 const ids=new Set(a.map(j=>j.city)),prefs=new Set(a.map(j=>j.pref)),sectors=new Set(a.map(industryFor))
 if(!x&&['group','scale','rival'].includes(kind))return []
 return national.filter(j=>{
   if(kind==='national')return true
   if(x&&j.company===x.id)return false
   if(kind==='city')return ids.has(j.city)
   if(kind==='pref')return prefs.has(j.pref)
   if(kind==='group')return orgId(j.company)===x.root
   if(kind==='scale')return corp(c.data,j.company).scale===x.scale
   if(kind==='rival')return industryFor(j)===x.sector&&corp(c.data,j.company).scale===x.scale
   return sectors.has(industryFor(j))
 })
}
function narrative(c,u){
 const a=c.rows,stats=trend(c).s
 const flags=[['自社製品開発型',j=>m(j).path==='自社内開発',25],['自社サービス開発型',j=>m(j).issuer==='SaaS',30],['受託開発型',j=>['請負','業務委託'].includes(m(j).path),20],['客先常駐型',j=>['SES','派遣'].includes(m(j).path),35],['SIer型',j=>m(j).issuer==='SIer',30],['SES型',j=>m(j).path==='SES',20],['IT人材派遣型',j=>j.contract==='派遣社員',20],['製造業IT特化型',j=>['自動車・部品','電機・半導体','機械・設備'].includes(industryFor(j)),40],['組込み開発特化型',j=>j.role==='組み込み',24],['インフラ特化型',j=>j.role==='インフラ',20],['Webサービス特化型',j=>/Web|SaaS/.test(m(j).user),15],['半導体特化型',j=>m(j).user==='半導体',12],['研究開発型',j=>m(j).lab,15],['IT内製化推進型',j=>m(j).path==='自社内開発',30],['外部委託中心型',j=>!['自社内開発','未確認'].includes(m(j).path),65],['DX推進型',j=>m(j).dx,25],['AI導入推進型',j=>m(j).ai,10],['レガシーシステム刷新型',j=>m(j).legacy,18],['海外共同開発型',j=>tech(j,'spoken').some(k=>k!=='日本語'),40]]
 const tags=flags.map(([k,f,t])=>[k,ratio(a,f),t]).filter(([,x,t])=>x>=t).map(([k,x])=>badge(k+' '+pct(x))).join('')
 const [target,list]=ranking(a,product)[0],roles=ranking(a,j=>j.role).sort((a,b)=>profileOf(b[1]).open-profileOf(a[1]).open)
 return `<div class="az-tags">${tags||badge('複合型')}</div><p>${h(c.name)}では ${u.link(target,list)} が ${list.length}件（${pc(list.length,a.length)}）。主な開発技術は ${h(top(a,primary))} です。募集枠は ${u.link(roles[0][0],roles[0][1])} が最多で ${profileOf(roles[0][1]).open}人。${stats.n}件のうち長期掲載は ${pct(stats.lack)} です。</p>`
}
function related(c,id){
 return `<button class="az-link" data-firm="${id}">${h(co(c,id))}</button>`
}
function family(c,u){
 const x=c.company
 if(!x){
  const groups=ranking(c.rows,j=>corp(c.data,j.company).group)
  return u.plot(26,'企業グループと事業部',ask('企業を選ぶと沿革・グループの構成・主要拠点を表示します。')+'<div class="fx-org"><b>登録企業の構成</b>'+groups.slice(0,4).map(([k,b])=>'<div>'+h(k)+'<div>'+[...new Set(b.map(j=>j.company))].map(id=>related(c,id)).join('')+'</div></div>').join('')+'</div>','求人の多い上位4グループの模擬構成です。')
 }
 const ids=Array.from({length:4},(_,i)=>code(x.root+i))
 const rows=c.national.filter(j=>j.company===x.id)
 const hq=ranking(rows,j=>at(c,j))[0]?.[0],headcount=total(ids,id=>corp(c.data,id).employees)
 const year=1960+x.k%54
 const about=grid([['正式名',x.name],['英文表記',x.english],['旧社名',x.former],['法人番号（模擬）',x.number],['創業 ／ 設立',year+'年4月1日 ／ '+(year+2)+'年4月1日'],['代表者','架空代表 '+x.id],['資本金',n(Math.round(x.employees*1.3))+'百万円'],['単体 ／ グループ',n(x.employees)+'人 ／ '+n(headcount)+'人'],['IT部門',n(x.it)+'人'],['本社所在地の想定',hq],['上場市場・証券コード',x.listed?x.markets.join('・')+' ／ '+x.ticker:x.ticker],['業界・業種',x.sector+' ／ '+top(rows,j=>m(j).issuer,1)],['主力製品・サービス',top(rows,product)],['事業内容・収益源の想定',top(rows,j=>m(j).path,2)+'による'+top(rows,j=>m(j).field,2)],['主要取引先','非公開'],['主要競合（同業例）',top(peers(c),j=>co(c,j.company))],['国内募集拠点 ／ 海外拠点',unique(rows,j=>j.siteId)+'拠点 ／ 未確認'],['企業理念・経営方針',x.sector+'の業務改善を技術で支援'],['中期計画',top(rows,primary,2)+'人材の育成とシステム刷新'],['公式・採用・IRサイト','架空企業のため未登録'],['企業紹介・採用動画','未登録']])
 const tree=`<div class="fx-org"><b>${h(x.group)}</b><div>親会社　${related(c,ids[0])}</div><div>${ids.slice(1).map((id,i)=>'<span>'+['子会社','子会社','関連会社'][i]+'<br>'+related(c,id)+'</span>').join('')}</div><div>${ranking(c.rows,division).map(([k,a])=>'<span>'+h(k)+'<br>'+u.link(k,a,top(a,j=>j.dept))+'</span>').join('')}</div></div>`
 return u.plot(26,'企業グループと事業部',tree+brief('企業基本情報・事業方針',about),'組織関係は架空の例です。企業名で分析対象を、部署名で求人を確認できます。',[['関係','企業名'],...ids.map((id,i)=>[['親会社','子会社','子会社','関連会社'][i],co(c,id)])])
}
const axes=[['リモート','remote'],['研修','train'],['育児支援','care'],['福利厚生','welfare'],['未経験歓迎','rookie'],['内製','internal']]
function trends(c,key=primary){
 const now=new Map(ranking(c.rows,key)),past=new Map(ranking(c.year,key))
 return [...new Set([...now.keys(),...past.keys()])].map(k=>[k,now.get(k)?.length||0,past.get(k)?.length||0]).sort((a,b)=>(b[1]-b[2])-(a[1]-a[2]))
}
export function research(c,u){
 const a=c.rows,b=c.company?peers(c):c.prev,s=trend(c).s,ref=c.company?'同業他社':'全体の前月',base=summary(b,c.company?c.month:dateAt(endOf(c.month,-1)).slice(0,7))
 base.internal=ratio(b,j=>m(j).path==='自社内開発')
 const gap=axes.filter(([,k])=>s[k]!=null&&base[k]!=null).sort(([,k],[,v])=>s[v]-base[v]-s[k]+base[k])
 const edge=([k,v]=[],sign)=>k&&(s[v]-base[v])*sign>0?k+' '+fmt(s[v])+'（'+ref+' '+fmt(base[v])+'）':'該当差なし'
 const inc=trends(c),up=inc.find(x=>x[1]>x[2]),down=inc.slice().reverse().find(x=>x[1]<x[2])
 const show=x=>x?x[0]+' '+x[2]+'件から'+x[1]+'件':'明確な変化なし'
 const panels=[['強み','green',edge(gap[0],1),'主力分野　'+top(a,product,2)],['弱み','red',edge(gap.at(-1),-1),'未充足 '+pct(s.shortage)+'。育成・配置を確認'],['機会','blue','前年比で増加　'+show(up),'DX関連 '+pct(ratio(a,j=>m(j).dx))+'。研修と新規投資を検討'],['脅威','orange','前年比で減少　'+show(down),'最大業界 '+s.major+' に '+pct(s.industry)+'。発注減による影響を確認']]
 const showLead=(rows,fn)=>{const e=ranking(rows,fn)[0];return e?u.link(e[0],e[1],e[0]+' '+e[1].length+'件'):'データ不足'}
 const focus=[['派遣先担当者','人員確保の優先部署を検討',showLead(a.filter(j=>j.seats>1),j=>j.dept)],['派遣営業','受入枠の多い技術を提案',showLead(a.filter(j=>j.contract==='派遣社員'),primary)],['人事','長期掲載の職種を点検',showLead(a.filter(j=>c.day-j.from>=59),j=>j.role)],['エンジニア','経験を積める開発分野',showLead(a,j=>m(j).field)],['未経験者','経験年数不問の業務',showLead(a.filter(j=>!j.minYears),j=>j.task)],['フリーランス','業務委託の受入候補',showLead(a.filter(j=>m(j).free),product)],['応募前の確認','勤務時間や体制を質問',showLead(a.filter(j=>j.shift!=='日勤'||j.overtime==null),j=>j.dept)]]
 const radarData=axes.map(([k,v],i)=>[i+1,k,s[v],base[v],['train','welfare'].includes(v)?'点':'%'])
 const target=c.company?.name||'対象企業全体'
 return u.card('企業特性の自動分析',narrative(c,u)+grid([['IT部門の主な役割',top(a,j=>m(j).field)],['経験できる工程',top(a,mainStages)],['需要増加の候補',show(up)],['需要縮小の候補',show(down)],['育成・習得に役立つ技術',top(a,primary)],['分析根拠',c.source.asOf+'の掲載情報・人員申告例']])+table(['立場','判断ポイント','該当求人'],focus),'役割別の考察はサンプル求人から自動集計。企業の実際の技術力や収益性を示すものではありません。')+
 u.plot(2,'企業別SWOT分析',`<div class="az-swot">${panels.map(([k,cls,x,y])=>`<div class="${cls}" data-tip="${h(x)}"><h3>${k}</h3><p>${h(x)}</p><p>${h(y)}</p></div>`).join('')}</div>`,'統計に基づく考察。割合は%、研修・福利厚生は100点満点。比較対象は'+ref+' '+n(b.length)+'件です。',[['分類','比較','考察'],...panels.map(([k,cl,x,y])=>[k,x,y])])+
 u.plot(1,'働き方と育成制度の比較',radarComparison(radarData,target,ref,'働き方と育成制度の比較','対象企業'),'研修・福利厚生は100点満点の充実度、その他は割合（%）です。未確認の値は「—」で表示します。',[['№','指標',target,ref],...radarData.map(r=>r.slice(0,4))])+family(c,u)
}
export function finance(c,u){
 const {span,account,money}=c.state,x=c.company
 const all=x?[x]:[...new Set(c.rows.map(j=>j.company))].map(id=>corp(c.data,id))
 const yearly=Array.from({length:+span},(_,i)=>{
  const y=Number(c.month.slice(0,4))-span+i,t=y-2016
  const cohort=account==='group'?[...new Set(all.map(x=>x.root))].flatMap(r=>Array.from({length:4},(_,i)=>corp(c.data,code(r+i)))):all
  const base=cohort.reduce((acc,z)=>{
   const emp=Math.round(z.employees*(1-(9-t)*(z.k%6-1)*.012)),sales=Math.round(emp*(10+z.k%17)*(.94+mix(y+z.k)%13/100))
   const profit=Math.round(sales*(2+mix(z.k*y)%14)/100)
   return [sales,profit,profit*.95,profit*.66,sales*.9,sales*(.3+z.k%5*.09),sales*.045,sales*.07,sales*.035,sales*.018,emp,emp*.12,emp*.025,sales*.016].map((v,k)=>(acc[k]||0)+Math.round(v))
  },[])
  const listed=x?.listed,market=listed?Math.round((1000+x.k*22)*(1+.04*t)):null
  return [y+'年度',...base,base[0]?base[1]/base[0]*100:null,base[4]?base[5]/base[4]*100:null,market,listed?Math.round(market*x.employees/60):null]
 })
 const keys='売上高 営業利益 経常利益 当期純利益 総資産 純資産 研究開発費 設備投資 IT投資 DX投資 従業員数 IT部門人員 IT求人件数 新規事業投資 営業利益率 自己資本比率 株価 時価総額'.split(' ')
 const k=+money,unit=i=>i===10||i===11?'人':i===12?'件':i===14||i===15?'%':i===16?'円':'百万円'
 const headers=['年度',...keys.map((k,i)=>k+'（'+unit(i)+'）')]
 const xs=yearly.map(x=>x[0].slice(2,4)+'年'),values=yearly.map(x=>x[k+1])
 return (!x?ask('企業未選択時は対象各社の合計を表示します。株価と時価総額は上場企業を指定してください。'):'')+
 tools(select('span','表示期間',[1,3,5,10].map(n=>[n,n+'年']),span),select('account','決算区分',[['single','単体'],['group','連結（グループ）']],account),select('money','指標',keys.map((k,i)=>[i,k]),money))+
 u.plot(8,keys[k]+'の推移（'+unit(k)+'）',values.every(v=>v==null)?empty('上場市場が未設定、非上場、または企業未選択です。'):pair(line(keys[k],values,xs,unit(k)),bars(yearly.map((x,i)=>[x[0],values[i]]),unit(k)))+note('金額は百万円単位。株価は円単位です。'),'前年度までの模擬決算。各年度の全社値で、職種・部署での按分はしません。株価・時価総額は選択企業単体です。',[headers,...yearly],all.length+'社・'+span+'年')+
 u.card('決算・人員・投資の明細',table(headers,yearly.map(([k,...a])=>[k,...a.map(v=>v==null?'非公開':fmt(v))]))+jump('future','新工場・研究所の建設計画を見る'),'過年度のIT求人は企業別の年次想定で、月末掲載数とは異なります。',[headers,...yearly])
}

export function future(c,u){
 const a=c.rows, y=+c.month.slice(0,4),s=trend(c).s, x=c.company
 const t=trends(c),lead=top(a,product,1),techs=top(a,primary,2)
 const pick=(sign)=>t.filter(([,v,p])=>(v-p)*sign>0).sort((x,y)=>sign*(y[1]-y[2]-x[1]+x[2])).slice(0,5).map(([k,v,p])=>k+'（'+p+'→'+v+'件）').join('、')||'明確な変化なし'
 const roadmap=[
 [y+'年度','掲載実績',lead+'が中心。DX関連 '+pct(ratio(a,j=>m(j).dx))+'、AI関連 '+pct(ratio(a,j=>m(j).ai))],
 [y+1+'年度','企業計画例 ｜ IT投資・人材育成',techs+' の研修拡充、DX推進とAI導入検証。'+lead+'の新製品を試作。'],
 [y+2+'年度','企業計画例 ｜ 事業・施設',at(c,a[0])+'周辺で'+(x?.k%2?'新研究所を検討。新工場は未定。':'新工場を検討。新研究所は未定。')+'海外事業の実証を計画。'],
 [y+3+'年度','企業計画例 ｜ システム刷新',m(a[0]).user+'向け新事業でクラウド移行、開発の内製化を検討。']]
 const clients=ranking(a,j=>m(j).user+'・取引先'+(1+fixture(j,47,3))),products=ranking(a,product)
 return grid([['前年同月比',diff(s.yoy)],['IT従業員数の前年比較（全社想定）',x?diff(Math.round(x.it*((mix(x.k)%16)-4)/100),'人'):'企業を選択'],['最大取引先への依存度',pc(clients[0][1].length,a.length)],['最大製品への依存度',pc(products[0][1].length,a.length)]])+
 u.plot(27,'実績と企業計画のロードマップ',timeline(roadmap),'サンプルの過去実績と、会社が発表する計画を想定した例です。実際の建設予定ではありません。',[['時期','区分','内容'],...roadmap])+
 u.card('将来予測 ｜ 公表計画とは別の推定',grid([['需要拡大の候補',pick(1)],['需要縮小の候補',pick(-1)],['不足懸念のある職種',top(a.filter(j=>j.seats>0),j=>j.role)],['技術更新の焦点',top(a.filter(j=>m(j).legacy),product)]] )+divergence(t.slice().sort((x,y)=>Math.abs(y[1]-y[2])-Math.abs(x[1]-x[2])).slice(0,10).map(([k,v,p])=>[k,v-p])),'主言語の前年同月からの掲載増減（件）と未充足枠による機械的な見通しです。実現を保証するものではありません。',[['主言語','今月','前年'],...t])
}
export function peersPage(c,u){
 const kinds=[['sector','同業他社'],['rival','競合企業'],['group','グループ企業'],['scale','同規模企業'],['city','同一市区町村'],['pref','都道府県平均'],['national','全国平均'],['custom','選択した企業']]
 const kind=c.state.compareBy, ids=c.state.companies||[],ref=kinds.find(([k])=>k===kind)[1]
 const rows=kind==='custom'?c.national.filter(j=>ids.includes(j.company)):peers(c,kind)
 const options=c.data.companies.filter(x=>!ids.includes(x.id)&&x.id!==c.f.company).map(x=>[x.id,co(c,x.id)])
 const panel=tools(select('compareBy','比較基準',kinds,kind),select('appendPeer','企業を追加',[['','選択してください'],...options],''),...ids.map(id=>button('remove-'+id,co(c,id)+' ×')))+note('比較先は同月の該当企業群の全求人をまとめて集計。全国平均には選択企業を含みます。同業は業界、競合は業界と企業規模で抽出します。')
 if(!rows.length)return panel+empty('比較条件に合う企業が見つかりません。企業を追加するか、比較基準を変更してください。')
 const s=trend(c).s,b=summary(rows,c.month,c.risk),list=ranking(rows,j=>j.company)
 b.internal=ratio(rows,j=>m(j).path==='自社内開発')
 const comp=axes.map(([l,k])=>[l,s[k],b[k]]).filter(x=>x.slice(1).every(Number.isFinite))
 const delta=comp.map(([k,v,w])=>[k,v-w]).sort((x,y)=>y[1]-x[1])
 const past=ranking(snapshot(c.data.postings,endOf(c.month,-12),{}),j=>j.company)
 const counts=new Map(past.map(([id,g])=>[id,g.length]))
 const heads=['企業・基準','求人','年収中央値','月残業','育児満足','教育研修','未経験歓迎','開発炎上','未充足','主な技術','募集人数','平均年収','年間休日','福利厚生','契約更新','離職率例','開発環境','開発工程','求人前年比','将来性の参考（新規開発）']
 function row(label,a){
   const prior=a===c.rows?c.year.length:total([...new Set(a.map(j=>j.company))],id=>counts.get(id)||0)
   const d=summary(a,c.month,c.risk);return [label,n(a.length),fmt(d.median,'万円'),fmt(d.ot,'h'),pct(d.care),fmt(d.train,'点'),pct(d.rookie),pct(d.risk),pct(profileOf(a).lack),h(top(a,primary,2)),d.seats,fmt(d.pay,'万円'),fmt(d.holiday,'日'),fmt(d.welfare,'点'),pct(ratio(a,j=>m(j).renewed)),pct(avg(a,j=>m(j).turnover)),h(top(a,j=>tech(j,'os'),2)),h(top(a,mainStages,2)),diff(growth(a.length,prior)),pct(d.newProject)]}
 return panel+pair(u.plot(23,'待遇・働き方の差',dumbbell(comp,'対象',ref),'対象と比較先を同じ0〜100の軸に配置。比率は％、制度の充実度は点。',[['指標','対象',ref],...comp],rows.length),
 u.plot(29,'比較基準からの差',divergence(delta,'pt')+note(delta.filter(x=>Math.abs(x[1])>=1).map(([k,d])=>k+'は'+ref+'より'+fmt(Math.abs(d),'pt')+(d>0?'高い':'低い')).join('。')||'大きな差はありません。'),'対象から比較先を引いた値。青がプラス、赤がマイナスです。',[['指標','差'],...delta]))+
 u.card('比較明細',table(heads,[row('分析対象',c.rows),row(ref,rows),...list.map(([id,a])=>row(related(c,id),a))]),'企業名でその企業を分析。比較先の前年比は当月掲載企業の前年実績から計算。新規開発比率は事業の方向性を考える参考値です。')
}
