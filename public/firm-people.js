import {h,n,fmt,pct,pc,diff,empty,badge,tiles,table,pair,tools,note,select,button,svg,tx,color,bars,ring,line,stacked,avg,ratio,ranking,unique,total,m,growth,summary,project,projects,product,division,profileOf,primary,mainStages,corp,jump,at,co,site,top,ask,grid,brief,timeline,band,chartData,tagWords,cascade,rollup,yes} from './firm-common.js'
import {trend,fixture,tech,genres,req,deploy,venue,building,shiftFacts,phases,distribution,incident,priority,cause,issue,accepted,hires,joinKind} from './firm-model.js'
import {credential} from './job-facts.js'
import {dateAt,endOf} from './model.js'
import {gauge} from './atlas-charts.js'
import {trade as flows,salary} from './atlas-work.js'
import {childcareCard} from './company-insights.js'
import {career,key} from './gap-model.js'
const page=(c,u,key='job')=>{
 const a=c.rows,found=a.find(j=>j.id===c.state[key])||a[0],page=Math.floor(a.indexOf(found)/100)
 return [found,tools(a.length>100?select('pg-'+key,'求人範囲',Array.from({length:Math.ceil(a.length/100)},(_,i)=>[''+i,(i*100+1)+'〜'+Math.min(a.length,i*100+100)]),''+page):'',select(key,'確認する求人',a.slice(page*100,page*100+100).map(j=>[j.id,j.id+' ｜ '+j.site+'・'+j.title]),found.id),u.link(found.title,[found],'求人詳細へ'))]
}
const simulated=(keys,seed)=>keys.split(' ').map((k,i)=>[k,j=>fixture(j,seed+i)<(25+(i*19)%65)])
export function gap(c,u){
 const a=c.rows,z=profileOf(a),list=ranking(a,j=>j.role).sort((x,y)=>profileOf(y[1]).open-profileOf(x[1]).open)
 const rows=list.map(([k,b])=>{const f=profileOf(b);return [k,f.need,f.filled,f.open,f.rate]})
 return tools(jump('plan','人員計画・充足シミュレーション'),jump('urgent','緊急募集と改善状況'))+
 tiles([['必要人数',fmt(z.need,'人')],['確保済み',fmt(z.filled,'人')],['不足人数',fmt(z.open,'人')],['充足率',pct(z.rate)]])+
 pair(u.plot(13,'IT人材不足度',gauge(z.lack).replaceAll('長期掲載率','未充足率'),'必要人数に対する未充足枠の割合。開発の問題は含みません。',[['必要','確保','不足','不足率'],[z.need,z.filled,z.open,z.lack]]),
 u.plot(14,'職種別の人員充足率',bars(rows.map(([k,t,f,o,r],i)=>[k,r,u.go(k,list[i][1]),f+' / '+t+'人 残り'+o+'人']),'%',100),'確保済み人数 ÷ 必要人数。下部の所属人材分析から提案候補を確認できます。',[['職種','必要','確保','不足','充足率'],...rows]))+
 u.card('職種別の要員と緊急度',table(['職種','必要','確保済み','不足','充足率','最高緊急度','必要な技術'],list.map(([k,b])=>{
   const h=profileOf(b),v=Math.max(...b.map(j=>priority(c,j)))
   return [u.link(k,b),h.need+'人',h.filled+'人',h.open+'人',pct(h.rate),c.alertError?'未確認':v?'Lv.'+v:'発令なし',top(b,primary)]
 })),'掲載月の求人と人員の記録に、発令中の緊急度を併記。最新の増員状況は緊急募集タブで確認できます。')+
 pair(band(c,u,ranking(a,cause),'募集が必要になった理由'),band(c,u,ranking(a,primary),'不足枠のある主な言語'))+
 u.card('拠点・部署の人員配置',table(['部署','必要','確保','不足','主な不足職種','必要な技術','不足理由'],ranking(a,j=>j.dept).map(([k,b])=>{const z=profileOf(b);return [u.link(k,b),z.need,z.filled,z.open,top(b,j=>j.role),top(b,primary),top(b,cause,1)]})),'確保済み人数と募集枠を合算して必要人数を算出。発令中の募集は別途、警報の最新申告を参照してください。')
}
export function urgent(c,u){
 const a=c.rows, levels=['未確認',...issue],group=levels.map((k,i)=>[i?k+'（Lv.'+(i-1)+'）':k,a.filter(j=>(incident(c,j)??-1)===i-1)])
 const [j,toolsHtml]=page({...c,rows:[...a].sort((x,y)=>priority(c,y)-priority(c,x)||(incident(c,y)??-1)-(incident(c,x)??-1))},u,'watch')
 const p=c.live.get(j.id),v=p?.alert,s=profileOf([j]),level=incident(c,j),risk=level>=1,g=shiftFacts(j)
 const n1=v?.secured??(p?null:s.filled),n2=p?.terms.count??s.need
 return '<div id="fx-urgent"></div>'+(c.alertError?empty('現在の緊急募集情報を取得できませんでした。'):c.alerts.length?u.card('発令中の募集と充足状況',table(['案件','勤務先','募集','確保','不足','充足率','開発状況','期限'],c.alerts.map(({terms:t,alert:v})=>[h(t.title),h(t.site),t.count,fmt(v.secured,'人'),fmt(v.secured==null?null:t.count-v.secured,'人'),v.secured==null?'未確認':pc(v.secured,t.count),v.incident==null?'未確認':'Lv.'+v.incident,h(v.until)])),'人員は発行者の申告を更新するたびに再計算。',[],c.alerts.length+'件'): '')+note('緊急度は募集側の申告、開発状況は案件側の記録です。開発上の問題だけでは募集を発令しません。通知はこの試作内に限ります。')+
 pair(u.card('開発状況 ｜ Lv.0〜5',bars(u.items(group)),'開発状況の最新月。未記録は未確認としています。',chartData(group)),u.card('緊急募集 ｜ Lv.1〜5',table(['募集区分','派遣','フリーランス'],['将来の増員予定','通常募集','優先募集','緊急募集','超特大緊急募集'].map((k,i)=>['Lv.'+(i+1)+' '+k,...['dispatch','free'].map(x=>total(c.alerts.filter(p=>p.alert[x].level===i+1),p=>p.alert[x].count)+'人')])),'警報が有効な発行求人の希望人数。通常求人の人数は含みません。'))+
 u.card('案件の問題と改善状況',toolsHtml+grid([['企業と勤務先',co(c,j.company)+' ／ '+at(c,j)+' '+j.site],['部署・プロジェクト',j.dept+' ／ '+j.title],['開発状況',issue[level]||'未確認'],['問題発生日時',v?.occurred||(risk?dateAt(j.from)+' 09:00（例）':'—')],['原因',v?.cause||(risk?cause(j):'—')],['現在の問題点',v?.situation||(risk?'工程の再調整が必要':'記録なし')],['必要職種・経験',j.role+' ／ '+j.minYears+'年以上'],['スキル',top([j],x=>tech(x,'language'))],['必要・確保・不足',n2+'人 ／ '+fmt(n1,'人')+' ／ '+fmt(n1==null?null:n2-n1,'人')],['人員充足率',n1==null?'未確認':pc(n1,n2)],['派遣・フリーランス',p?v.dispatch.count+'人・'+v.free.count+'人':'未発令'],['希望着任日・募集期限',p?p.terms.start+' ／ '+v.until:'未設定'],['月額単価',c.permissions?m(j).unit+'万円':'企業限定'],['残業見込み・休日出勤',fmt(j.overtime,'時間')+' ／ '+(v?.weekend||yes(g.休日出勤))],['改善計画',v?.plan||(risk?'担当の再配置と週次レビュー':'—')],['改善進捗',v?.progress!=null?pct(v.progress):risk?pct(fixture(j,440)):'—'],['解除予定',v?.due||v?.until||'未設定'],['最終更新',p?.updated||c.source.asOf]])+jump('gap','所属エンジニアを照合')+'　<a href="#jobHistory">警報・求人発行履歴</a>','発令中は登録情報を優先。それ以外は架空案件の想定例です。',[],1,[j])+
 u.card('オファー前の候補確認',candidate(c,j),'スキルの一致を参考に、経験・稼働予定と本人の希望を別途確認してください。自動送信はしません。',[],1,[j])
}
function candidate(c,j){
 const names=tech(j,'language'), people=c.candidates||[]
 const list=people.map(p=>[p,names.filter(k=>p.skills.some(t=>t.level>=2&&key(t.name)===key(k)))]).filter(x=>x[1].length)
 const free=['A','B','C','D','E'].map((v,i)=>['フリーランス '+v+'（例）',names.filter((k,t)=>fixture(j,723+i+t)<48)]).filter(x=>x[1].length)
 return table(['候補','一致した技術'],[...list.map(([p,v])=>[h(p.name),h(v.join('・'))]),...free.map(([p,v])=>[p,h(v.join('・'))])])+note('所属人材は閲覧可能な範囲のみ。フリーランスは架空の候補です。')
}
export function trade(c,u){
 const a=c.rows,agents=a.filter(j=>j.contract==='派遣社員')
 return flows(c,u)+grid([['派遣受入',profileOf(agents).filled+'人'],['派遣元取引企業',unique(agents,j=>fixture(j,80,13))+'社'],['フリーランス受入例',profileOf(a.filter(j=>m(j).free)).filled+'人'],['直接雇用実績例',hires(agents.filter(j=>fixture(j,87)<14))+'人'],['協力会社を募集',n(a.filter(j=>m(j).path==='請負').length)+'件']])+
 (c.permissions?u.card('発注元から勤務先まで',table(['案件','顧客・発注元例','受注階層','派遣元例','派遣先・勤務先','契約'],a.slice(0,40).map(j=>[u.link(j.title,[j]),h(m(j).user)+'事業者'+(fixture(j,13,8)+1),m(j).chain,j.contract==='派遣社員'?'派遣元'+(fixture(j,80,13)+1):'—',h(co(c,j.company)+' '+j.site),m(j).path])),'企業向けの模擬取引。先頭40件。'):'')
}
export function pay(c,u){
 const a=c.rows,s=trend(c).s,heads=['職種','最小','第1四分位','中央値','第3四分位','最大']
 const ot=c.state.box==='ot',unit=ot?'時間':'万円',subject=ot?'月間残業':'提示年収'
 const list=ranking(a.filter(j=>!ot||j.overtime!=null),j=>j.role),qt=list.map(([k,b])=>{const v=b.map(j=>ot?j.overtime:j.salary).sort((x,y)=>x-y);return [k,...[0,.25,.5,.75,1].map(z=>{const i=(v.length-1)*z;return v[Math.floor(i)]+(v[Math.ceil(i)]-v[Math.floor(i)])*(i%1)})]})
 const x=v=>130+445*(v/Math.max(1,...qt.map(r=>r[5])))
 const graph=svg(subject+'の分布',665,qt.length*36+20,qt.map(([k,l,q,r,t,m],i)=>{
 const y=20+i*36;return `<g ${u.go(k,list[i][1])} data-tip="${k} ${[l,q,r,t,m].join(' / ')}${unit}">${tx(2,y+4,k,'start')}<path d="M${x(l)} ${y}H${x(m)}" stroke="#5281be" stroke-width="3"/><rect x="${x(q)}" y="${y-10}" width="${x(t)-x(q)}" height="20" fill="#a0c5ff"/><path d="M${x(r)} ${y-13}v26" stroke="#17479e" stroke-width="4"/>${tx(651,y+5,n(r)+unit,'end')}</g>`
 }).join(''))
 return salary(c,u).replace(/<button class="secondary" data-tabgo=.*$/,'')+
 u.plot(15,'職種別の'+subject+'分布',tools(select('box','表示指標',[['salary','提示年収'],['ot','月間残業']],c.state.box))+(qt.length?graph:empty('残業時間の記載がありません'))+brief('五数要約（'+unit+'）',table(heads,qt)),'ひげは最小・最大、箱は中央50%、濃線が中央値。年収は提示下限額を使用し、残業時間は未確認を除外。',[heads,...qt],total(list,([,b])=>b.length))+
 grid([['最低・最高提示額',Math.min(...a.map(j=>j.salary))+'〜'+Math.max(...a.map(j=>j.salary))+'万円'],['基本給の試算（月給の8割）',fmt(s.monthly*.8,'万円')],['時給換算（月160時間）',fmt(s.hourly,'円')],['フリーランス案件（月）',fmt(avg(a.filter(j=>m(j).free),j=>m(j).unit),'万円')],['派遣契約（月）',fmt(avg(a.filter(j=>j.contract==='派遣社員'),j=>m(j).unit),'万円')]])+
 rollup(c,u,'待遇・手当の記載率',[...['昇給制度','賞与','住宅補助'].map(k=>[k,j=>m(j).benefits[k]]),...simulated('資格手当 役職手当 残業手当 通勤手当 退職金制度',841)])
}
export function conditions(c,u){
 const a=c.rows,s=trend(c).s
 return grid([['平均残業',fmt(s.ot,'時間')],['最大残業',fmt(a.some(j=>j.overtime!=null)?Math.max(...a.map(j=>j.overtime||0)):null,'時間')],['年間休日',fmt(s.holiday,'日')],['有給取得率',pct(s.leave)],['夜勤あり',pct(s.night)],['交替勤務',pct(s.shift)],['出社頻度（週・想定）',fmt(avg(a,j=>j.work==='出社'?5:j.work==='一部リモート'?3:0),'日')]])+
 pair(rollup(c,u,'勤務条件の構成',Object.keys(shiftFacts(a[0])).filter(k=>/夜勤|交替|日勤|転勤|転居|出張|休日|オンコール|フレックス|リモート|休み/.test(k)).map(k=>[k,j=>shiftFacts(j)[k]])),band(c,u,ranking(a,j=>j.shift),'シフト別の求人'))+
 u.card('勤務時間の例',table(['シフト','始業〜終業','休憩','実働','平均残業'],ranking(a,j=>j.shift).map(([k,b])=>[u.link(k,b),k==='未確認'?'未確認':k==='日勤'?'9:00〜18:00':'8:00〜17:00／20:00〜翌5:00','60分','8時間',fmt(avg(b,j=>j.overtime),'時間')])),'日勤／夜勤の勤務時間は例です。求人で個別にご確認ください。')
}
export function benefits(c,u){
 const a=c.rows
 return childcareCard(a,c.month,c.name)+pair(rollup(c,u,'福利厚生の整備率',Object.keys(m(a[0]).benefits).map(k=>[k,j=>m(j).benefits[k]])),rollup(c,u,'両立支援・健康管理',[['在宅勤務',j=>j.work!=='出社'],...simulated('子どもの看護等休暇 社内託児所 保育料補助 家族手当 介護休業 急な早退への対応 通院への配慮 健康診断 メンタルヘルス支援',860)]))+
 u.card('利用実績と復職',table(['雇用形態','育休対象例','育休取得率','取得者の復職率'],ranking(a,j=>j.contract).map(([k,b])=>{const eligible=b.filter(j=>shiftFacts(j).育児支援),used=eligible.filter(j=>fixture(j,20)<67);return [u.link(k,b),eligible.length+'人',pct(ratio(eligible,j=>fixture(j,20)<67)),pct(ratio(used,j=>fixture(j,23)<84))]})),'1求人に1人の模擬回答を仮定。回答なしは「—」です。')
}
export function education(c,u){
 const a=c.rows
 return tools(jump('award','ライセンスの内訳'),jump('entry','未経験者の初期業務'))+
 pair(rollup(c,u,'受講できる研修',simulated('新入社員研修 中途採用者研修 未経験者研修 IT基礎研修 プログラミング研修 インフラ研修 セキュリティ研修 業界専門知識研修 OJT メンター制度 eラーニング 外部研修',910)),
 rollup(c,u,'資格支援と研修対象',[['資格取得費用補助',j=>shiftFacts(j).資格取得支援],...simulated('資格取得報奨金 毎月の資格手当 資格による昇給 派遣社員の受講可 フリーランスの受講可 キャリアチェンジ',934)]))+
 grid([['標準研修期間（想定）',fmt(avg(a,j=>fixture(j,79,8)+1),'週間')],['場所','配属拠点・オンライン'],['研修中給与の例','基本給を支給'],['費用負担の例','指定研修は企業負担']])
}
export function entry(c,u){
 const a=c.rows,novices=a.filter(j=>!j.minYears)
 const items=[['新卒未経験者',j=>joinKind(j)==='新卒'],['中途未経験者',j=>joinKind(j)==='中途'],...simulated('IT業界未経験者 職種未経験者 異業種転職者 文系出身者 職業訓練修了者 独学経験者 ブランクのある経験者 実務経験が浅い人材',957)]
 const tasks='テスト・評価 データ入力 手順書作成 マニュアル作成 ヘルプデスク キッティング サーバー監視 ネットワーク監視 Excel-VBAによる業務改善 既存プログラム修正 開発補助 設計補助 製品評価 品質管理補助'.split(' ')
 return '<button class="secondary" data-st="entry">未経験から求人を探す</button>'+pair(u.card('受入対象と採用実績',table(['対象','経験不問の掲載','採用実績例'],items.map(([k,f])=>{const b=novices.filter(f);return [u.link(k,b),b.length+'件',hires(b)+'人']})),'募集方針と採用実績を分けています。区分の重複あり。'),band(c,u,ranking(novices,j=>tasks[fixture(j,904,tasks.length)]),'未経験者が最初に担当する仕事'))+
 u.card('職種別の育成経路',timeline([['入社〜1か月','基本操作・情報管理',top(novices,primary)+'の基礎演習'],['2〜3か月','担当者と作業',top(novices,j=>j.task)],['4〜6か月','担当工程へ',top(novices,mainStages)]]),'担当業務と主な工程をもとにした例です。実際の配属は案件ごとに異なります。')
}
import {currentLicenses,split} from './work-model.js'
function checks(c,j,p){
 const b=shiftFacts(j),ans=[],location=at(c,j),s=c.state
 const add=(label,chosen,actual,ok)=>ans.push([label,chosen||'未指定',actual||'未確認',chosen==null||chosen===''||chosen==='指定なし'?4:!actual||actual==='未確認'?1:ok?0:2])
 add('希望勤務地',p.area,location,split(p.area).some(v=>location.includes(v)))
 add('希望職種',p.desired||p.role,j.role,(p.desired||p.role||'').includes(j.role))
 add('希望雇用形態',p.contractPreference,j.contract,p.contractPreference===j.contract)
 add('希望技術',p.preference,tech(j,'language').join('・'),tech(j,'language').includes(p.preference))
 add('年収',p.salary?fmt(p.salary,'万円'):'',fmt(j.salary,'万円'),j.salary>=p.salary)
 add('通勤時間（試算）',p.max?fmt(p.max,'分以内'):'',fmt(m(j).minutes,'分'),m(j).minutes<=p.max)
 add('通勤手段',s.transport,s.transport?yes(b[s.transport]):m(j).transit,b[s.transport])
 add('日勤・夜勤',p.day,j.shift,b.夜勤なし)
 add('交替勤務なし',p.day,j.shift,b.交替勤務なし)
 add('転勤なし',p.stay,j.transfer,b.転勤なし)
 add('転居不要',p.stay,j.transfer==='未確認'?'未確認':yes(b.転居不要),b.転居不要)
 add('出張なし',s.trip,yes(b.出張なし),b.出張なし)
 add('残業上限',p.ot==null?'':p.ot+'時間',j.overtime==null?'':j.overtime+'時間',j.overtime<=p.ot)
 add('希望休日',s.off,[...m(j).days].join('・')||'未確認',m(j).days.includes(s.off))
 add('希望する開発工程',s.preferred,mainStages(j).join('・'),mainStages(j).includes(s.preferred))
 add('在宅勤務',p.remote,j.work,(p.remote||'').replace('完全在宅','フルリモート')===j.work)
 return ans
}
const labels=['🟢 条件一致','🟡 要確認','🔴 条件不一致','🔵 追加学習候補','⚪ 情報未登録']
export function fit(c,u){
 const [j,toolbar]=page(c,u),s=c.state,p=c.personal||{skills:[],history:[],certs:''}
 const profile=career({...p,certs:currentLicenses(p,c.today)},c.today)
 const skills=[...new Set(['language','framework','engine','os','cloud','office'].flatMap(k=>tech(j,k)))]
 const matrix=skills.map(k=>{
  const x=profile.tech.get(key(k)),must=req(j,k)
  return [k,must?'必須':'歓迎',x?.used?'経験あり '+x.months+'か月':x?'学習経験':'未登録',x?.used?0:!c.personal?4:must?1:3]
 })
 const certs=[...j.must,...j.nice].map(k=>[credential[k],j.must.includes(k)?'必須ライセンス':'歓迎ライセンス',profile.certs.has(key(credential[k]))?'登録あり':'未登録・期限要確認',profile.certs.has(key(credential[k]))?0:!c.personal?4:j.must.includes(k)?1:3])
 const body=r=>r.map(([k,t,v,i])=>[h(k),h(t),h(v),labels[i]])
 const b=checks(c,j,p),bins=[0,1,2,3,4,5].map(i=>[i+'年'+(i===5?'以上':''),c.rows.filter(j=>Math.min(j.minYears,5)===i)])
 const hist=svg('必要な実務経験年数',540,210,bins.map(([k,a],i)=>{
  const y=171-145*a.length/Math.max(1,...bins.map(x=>x[1].length))
  return `<g data-tip="${k} ${a.length}件" ${u.go(k,a)}><rect x="${i*87+9}" y="${y}" height="${171-y}" width="86" fill="#4784ea"/>${tx(52+i*87,y-6,n(a.length))}${tx(52+i*87,192,k)}</g>`
 }).join(''))
 const hits=[],miss=[],uncertain=[]
 for(const r of c.rows){
  const t=checks(c,r,p)
  if(t.some(v=>v[3]===2))miss.push([r,t.filter(x=>x[3]===2).map(x=>x[0]).join('、')])
  else if(!t.some(v=>v[3]===0)||t.some(v=>v[3]===1))uncertain.push(r)
  else hits.push(r)
 }
 const sum=total(c.rows,j=>j.seats),funnel=[['応募',sum*4],['面談',sum*2],['合意',sum+Math.floor(sum*.2)],['就業',sum]]
 return toolbar+note('照合対象　'+h(c.personal?(p.mine?'登録したプロフィールと職務経歴':p.name+'（サンプル）'):'未登録・未取得')+'　<a href="#member">マイページへ</a>')+
 u.plot(28,'マイページとのスキル照合',table(['スキル・資格','企業要求','登録経験','判定'],body([...matrix,...certs]))+grid([['活かせる経験',matrix.filter(x=>!x[3]).map(x=>x[0]).join('・')||'要確認'],['追加学習の候補',matrix.filter(x=>x[3]).map(x=>x[0]).join('・')||'なし'],['業務知識',m(j).user],['関連経験',j.minYears+'年以上'],['語学',tech(j,'spoken').join('・')||'未確認'],['期待する行動','進捗共有、手順の記録とチームへの相談']]),'登録した職歴・スキルと有効な資格を照合します。未登録は未経験を意味しません。',[],1,[j])+
 tools(select('transport','希望の通勤手段',['','自動車通勤','自転車通勤','原付50cc通勤','原付二種通勤','公共交通機関'].map(x=>[x,x||'指定なし']),s.transport),select('trip','出張なし',[['','指定なし'],'必須'],s.trip),select('off','希望休日',[['','指定なし'],'土日祝休み','年間休日120日以上'],s.off),select('preferred','希望する開発工程',[['','指定なし'],...phases],s.preferred))+
 u.card('勤務条件と応募前の確認事項',table(['項目','希望','募集内容','判定'],body(b))+tools(u.link('勤務条件一致',hits,'指定条件に一致 '+hits.length+'件'),u.link('要確認',uncertain,'要確認 '+uncertain.length+'件'),u.link('希望条件外',miss.map(x=>x[0]),'条件外 '+miss.length+'件'))+brief('条件外の理由（先頭50件）',table(['求人','条件'],miss.slice(0,50).map(([r,v])=>[u.link(r.title,[r]),v]))),'勤務条件で照合し、スキルは別に確認します。採用確率は算出しません。通勤は拠点別の仮の時間です。',[],1,[j])+
 pair(u.plot(16,'実務経験年数の分布',hist,'掲載件数。5年以上はまとめて表示。',chartData(bins)),u.card('応募から就業まで',funnel.map(([k,v])=>`<div class="fx-funnel" style="width:${100*v/(4*sum)}%" data-tip="${k} ${n(v)}人">${k} ${n(v)}人</div>`).join(''),'募集枠を基に作った流れの例。個人の合否予測はしません。',[['段階','人数'],...funnel]))+
 pair(u.card('直接雇用 ｜ 採用面接の例',grid([['書類選考・面接','書類あり、面接'+(1+fixture(j,74,3))+'回'],['面接官','人事・配属責任者ほか '+(2+fixture(j,78,3))+'人'],['筆記・適性検査',yes(fixture(j,80)<45)+'・'+yes(fixture(j,81)<60)],['コーディング・作品提出',yes(fixture(j,82)<50)+'・'+yes(fixture(j,83)<35)],['よくある質問',primary(j)+'で工夫したこと、障害発生時の報告方法'],['結果連絡・オンライン',(fixture(j,84,7)+2)+'日以内 ／ '+yes(fixture(j,85)<50)],['配属','希望を確認後に担当部門と調整']]),'直接雇用時の選考例です。'),u.card('派遣 ｜ 職場見学',grid([['確認する業務',j.task],['見学先',j.site+'・'+j.dept],['確認事項','実際の工程、指揮命令者、勤務時間、入館経路、研修の範囲']])+'<a href="#calendar">日程を確認</a>','勤務内容・環境を確認するための見学です。'))
}
export function review(c,u){
 const [j,ctl]=page(c,u,'review'),a=c.rows
 const metrics=[['業務内容',j=>fixture(j,113)<84],['担当工程',j=>fixture(j,114)<80],['使用技術',j=>tech(j,'language').every(k=>deploy(j,k))],['勤務時間',j=>fixture(j,115)<90],['教育支援',j=>fixture(j,116)<77]]
 const score=b=>avg(b,j=>ratio(metrics,([,fn])=>fn(j)))
 const bad=metrics.filter(([,f])=>!f(j)).map(x=>x[0])
 return pair(rollup(c,u,'求人票と実務の一致度',metrics,'配属後の模擬回答で募集時と一致した割合です。'),rollup(c,u,'派遣社員・フリーランスへの支援',simulated('初日の案内 相談窓口 定例面談 手順書の整備 質問しやすさ 設備利用 キャリア相談',151)))+
 u.card('配属先による違い',table(['部署','一致度','契約更新','離職率例','長期掲載'],ranking(a,j=>j.dept).map(([k,b])=>[u.link(k,b),pct(score(b)),pct(ratio(b,j=>m(j).renewed)),pct(avg(b,j=>m(j).turnover)),pct(ratio(b,j=>c.day-j.from>=59))])),'各項目の単純平均。実在企業の評価ではありません。')+
 u.card('応募前の注意点と改善履歴',ctl+grid([['一致度',pct(score([j]))],['要確認',bad.join('、')||'差異の申告なし'],['配属後の相談先',j.dept+'・派遣元営業'],['確認事項',j.transfer==='なし'?'業務範囲・研修期間':'転勤・出張と勤務範囲']])+timeline([[dateAt(j.from),'掲載',j.title],[c.source.asOf,bad.length?'相違点の確認':'確認済み',bad.length?'就業条件の再確認と求人票の更新を依頼':'次の定期確認を予定']]),'求人記載と模擬アンケートを照合した改善例です。',[],1,[j])
}
