import {postingDay,postingHeat} from './calendar-model.js'
import {h,n,fmt,pct,pc,diff,empty,badge,tiles,table,pair,tools,note,select,button,svg,tx,color,bars,ring,line,stacked,avg,ratio,ranking,unique,total,m,growth,summary,project,projects,product,division,profileOf,primary,mainStages,corp,jump,at,co,site,top,ask,grid,brief,timeline,band,chartData,tagWords,cascade,rollup,yes} from './firm-common.js'
import {trend,fixture,tech,genres,req,deploy,venue,building,shiftFacts,phases,distribution,incident,priority,cause,issue,accepted,hires,joinKind} from './firm-model.js'
import {credential} from './job-facts.js'
import {dateAt,endOf} from './model.js'
import {treemap} from './atlas-charts.js'
import {lq} from './atlas-model.js'
import {slopes} from './market-viz.js'
export function facilityFields(c,a){
 const j=a[0],k=shiftFacts(j),v=num=>venue(j,num),s=summary(a,c.month,c.risk),bus=k.送迎バス,city=c.data.name('city',j.city)
 return [['事業所・分類',site(c,j)+' ／ '+building(j)],['所在地','〒000-0000 '+at(c,j)+m(j).district+'（架空）'],['事業内容',top(a,j=>m(j).user)],['製造・開発対象',top(a,product)],['IT関連業務',top(a,j=>m(j).field)],['人員（うちIT）',fmt(v(34)*4+profileOf(a).need,'人')+'（'+profileOf(a).need+'人）'],['派遣受入・業務委託',profileOf(a.filter(j=>j.contract==='派遣社員')).filled+'人・'+profileOf(a.filter(j=>m(j).free)).filled+'人'],['主な技術',top(a,primary)],['未経験歓迎',pct(s.rookie)],['平均残業・開発炎上率',fmt(s.ot,'h')+'・'+pct(s.risk)],['最寄り駅',city+'中央駅 徒歩'+(v(5)%24+3)+'分'],['最寄りバス停',j.site+'前 徒歩'+(v(9)%8+1)+'分'],...Object.entries(k).slice(7,15).map(([x,t])=>[x,yes(t)]),['駐車料金／月',k.駐車場?fmt(v(12)%5*1000,'円'):'—'],['屋根付き駐輪場',yes(k.駐輪場&&v(10)<50)],['送迎バス・派遣利用',bus?'中央駅北口 7:20、8:10 ／ 予約可':'運行なし'],['建物までの徒歩', (k.駐車場?'駐車場から'+(v(14)%12+2)+'分、':'')+'正門から'+(v(15)%10+1)+'分'],['施設・設備', ['社員食堂','売店・コンビニ','自動販売機','休憩室','更衣室','ロッカー','制服・作業着','安全靴','冷暖房','クリーンルーム'].filter((l,i)=>i?v(51+i)<(i>5?42:82):m(j).benefits.社員食堂).join('・')||'未確認'],['作業姿勢',building(j)==='工場'?'立ち仕事あり':'座り仕事中心'],['入館・施設利用','初回に入館証を申請。派遣社員も共用施設を利用可'],['私物スマホ',v(20)<40?'ロッカーに保管':'指定区域で利用可']]
}
export function sites(c,u){
 const a=c.rows,list=ranking(a,j=>j.siteId),groups=list.map(([id,b])=>[site(c,b[0]),b]),s=c.state
 const chosen=list.find(([k])=>k===s.facility)||list[0]
 const isDept=s.bubbles==='dept',grouped=isDept?ranking(a,j=>j.dept):groups,label=isDept?'部署':'拠点'
 const value=b=>profileOf(b).open
 const view=grouped.slice().sort((x,y)=>value(y[1])-value(x[1])).slice(0,8),sum=value(view[0][1])
 const marks=svg(label+'別の募集規模',600,Math.ceil(view.length/4)*150,view.map(([k,b],i)=>{
  const x=75+(i%4)*150,y=56+Math.floor(i/4)*150
  return `<g ${u.go(k,b)} data-tip="${h(k)} ／ 求人 ${b.length}件・募集 ${profileOf(b).open}人"><circle cx="${x}" cy="${y}" r="${50*Math.sqrt(value(b)/sum)}" fill="${color(i)}" opacity=".9"/>${tx(x,y+4,value(b),'middle',value(b)/sum>.06?'white':'#142a41',16)}${tx(x,y+76,(isDept?k:b[0].site).slice(0,11))}</g>`
 }).join(''))
 const hist=list.slice(0,6).map(([id,b])=>[site(c,b[0]),c.series.map(a=>a.filter(j=>j.siteId===id).length)])
 return tools(select('facility','拠点の詳細',list.map(([k,b])=>[k,site(c,b[0])+' ／ '+at(c,b[0])]),chosen[0]),button('isolate-'+chosen[0],'この拠点を分析',true))+
 u.card('事業所・工場の通勤と職場環境',grid(facilityFields(c,chosen[1])),'施設、住所・時刻と交通条件はデモ用の架空例です。',[],chosen[1].length,chosen[1])+
 tools(select('bubbles','図の集計単位',[['dept','部署'],['site','事業所・工場']],s.bubbles))+
 pair(u.plot(3,label+'別の求人構成',treemap(u.items(grouped,15)),'上位15項目の面積は掲載件数に比例します。',chartData(grouped)),
 u.plot(21,label+'ごとの募集規模',marks,'上位8項目。円の面積は募集人数、タップで該当求人へ。',[[label,'募集人数'],...grouped.map(([k,a])=>[k,value(a)])]))+
 u.plot(19,'企業・工場・研究所の分布','<div id="fx-geo"></div>','地方名を押すとその地方だけを表示します。都道府県を選ぶと、該当する事業所・工場を求人件数の多い順に表示します。青が濃いほど値が大きく、薄いグレーは0件またはデータなしです。',chartData(groups))+
 u.plot(20,'交通手段と通勤時間','<div id="fx-travel"></div>','市区町村の代表点や指定地点からの距離と仮の速度による概算です。',chartData(groups))+
 u.plot(30,'主要拠点の12か月の推移','<div class="fx-small">'+hist.map(([k,t])=>'<div><strong>'+h(k)+'</strong>'+line(k,t,c.history.map(x=>x.date.slice(5,7)))+'</div>').join('')+'</div>','各月末の求人掲載数（件）。縦軸は拠点ごとに調整。',[['拠点',...c.history.map(x=>x.date)],...hist.map(([k,t])=>[k,...t])])+
 u.card('所在地別に確認',table(['企業・事業所','所在地','募集','求人','平均残業','未経験歓迎'],groups.map(([k,b])=>[u.link(k,b),h(at(c,b[0])),n(profileOf(b).open),b.length,fmt(avg(b,j=>j.overtime),'時間'),pct(ratio(b,j=>!j.minYears))])),'事業所名から求人へ移動できます。')
}
function calendar(c,u){
 const start=endOf(c.month,-1)+1,offset=new Date(start*86400000).getUTCDay()
 const list=Array.from({length:c.day-start+1},(_,i)=>[dateAt(start+i),c.rows.filter(j=>j.from===start+i)])
 const peak=Math.max(1,...list.map(x=>x[1].length))
 return u.plot(17,'新規掲載日カレンダー',`<div class="fx-days">${Array.from('日月火水木金土').map(d=>'<span>'+d+'</span>').join('')}${'<i></i>'.repeat(offset)}${list.map(([d,b])=>`<button ${u.go(d,b)} data-tip="${d} ${b.length}件" style="${postingHeat(d,b.length/peak)}">${postingDay(d)}<b>${b.length}件</b></button>`).join('')}</div>`,'月末まで掲載中の求人を開始日ごとに集計。色が濃いほど件数が多い日です。',chartData(list))
}
export function openings(c,u){
 const a=c.rows,s=trend(c).s,roles=ranking(a,j=>j.role),contract=ranking(a,j=>j.contract)
 const items=[['新規開発',j=>m(j).type==='新規開発'],['継続',j=>m(j).type!=='新規開発'],['増員',j=>m(j).raise],['欠員補充',j=>!m(j).raise],['緊急募集',j=>priority(c,j)>=4],['長期（12か月〜）',j=>m(j).months>=12],['短期（3か月以内）',j=>m(j).months<=3],['経験者限定',j=>j.minYears>0],['未経験歓迎',j=>j.minYears===0],['紹介予定派遣',j=>shiftFacts(j).紹介予定派遣],['フリーランス',j=>m(j).free],['在宅可',j=>shiftFacts(j).リモートワーク],['客先常駐',j=>['SES','派遣'].includes(m(j).path)],...['業務委託','請負','自社内開発'].map(k=>[k,j=>m(j).path===k]),...contract.map(([k])=>[k,j=>j.contract===k])]
 const group=ranking(a,({company,siteId,dept})=>({company:co(c,company),site:siteId,dept})[c.state.group])
 const head=['分類','求人件数','実案件数','募集人数'],row=([k,b])=>[u.link(k,b),u.link(k,b,n(b.length)+'件'),u.link(k,b,n(projects(b).length)+'件'),u.link(k,b,n(profileOf(b).open)+'人')]
 const delta=[['前月',0,c.prev.length],['新規',c.prev.length,s.added],['終了等',a.length,s.lost],['当月',0,a.length]],scale=146/(a.length+s.lost)
 const waterfall=svg('求人増減',500,220,delta.map(([k,y,v],i)=>`<g data-tip="${k} ${v}件"><rect x="${i*120+25}" y="${180-(y+v)*scale}" width="82" height="${v*scale}" fill="${['#5185df','#0b9982','#e36e51','#3363d1'][i]}"/>${tx(i*120+66,171-(y+v)*scale,(i===2?'−':'')+n(v))}${tx(i*120+66,204,k)}</g>`).join(''))
 return tiles([['掲載件数',fmt(a.length,'件')],['実案件数',fmt(projects(a).length,'件')],['募集中',fmt(s.seats,'人')],['対前月',diff(s.mom)]])+
 pair(u.plot(5,'職種別の求人構成',ring(u.items(roles),'求人'),'掲載件数（件）。',chartData(roles)),u.plot(7,'雇用形態別の募集人数',stacked(contract.map(([k,b])=>[k,profileOf(b).open,u.go(k,b)]))+table(['雇用形態','掲載','募集'],contract.map(([k,b])=>[u.link(k,b),b.length,profileOf(b).open+'人'])),'帯の幅が募集人数の構成比です。',[['雇用形態','募集人数'],...contract.map(([k,b])=>[k,profileOf(b).open])]))+
 pair(calendar(c,u),u.card('掲載開始・終了の増減',waterfall,'月末時点の求人IDの差。掲載終了等に条件変更を含みます。',[['状態','基準','件数'],...delta]))+
 pair(u.card('募集理由・契約別の内訳',table(head,items.map(([k,fn])=>row([k,a.filter(fn)]))),'単位ごとに集計。異なる条件には同じ求人を含む場合があります。'),u.card('組織ごとの内訳',tools(select('group','集計単位',[['company','企業'],['site','事業所'],['dept','部署']],c.state.group))+table(head,group.map(([k,b])=>row([c.state.group==='site'?site(c,b[0]):k,b]))),'掲載は求人ID、案件は企業・拠点と部署を含む案件識別子で集計。'))
}

function heat(c,u){
 const s=c.state,a=c.rows, axes={
 dept:['部署',j=>j.dept],plant:['工場',j=>building(j)==='工場'?site(c,j):'工場以外'],site:['事業所',j=>site(c,j)],role:['職種',j=>j.role],stage:['開発工程',mainStages],product:['開発製品',product],cert:['必要ライセンス',j=>j.must.length?j.must.map(k=>credential[k]):['指定なし']],years:['実務経験年数',j=>j.minYears+'年'],salary:['年収帯',j=>Math.floor(j.salary/100)*100+'万円台'],unit:['案件単価',j=>Math.floor(m(j).unit/10)*10+'万円台'],gap:['人材不足度',j=>Math.floor(profileOf([j]).lack/10)*10+'%台'],risk:['開発状況',j=>issue[incident(c,j)]||'未確認'],...Object.fromEntries(genres.map(([k,v])=>['g-'+k,[v,j=>tech(j,k)]]))}
 const choices=Object.entries(axes).map(([k,[v]])=>[k,v])
 const left=ranking(a,axes[s.ay][1]),right=ranking(a,axes[s.ax][1]),page=(d,v,size)=>Math.max(0,Math.min(+v,Math.ceil(d.length/size)-1))
 const group=(k,z)=>select(k,'表示範囲',Array.from({length:Math.max(1,Math.ceil(z.length/10))},(_,i)=>[String(i),i*10+1+'〜'+Math.min(z.length,i*10+10)]),String(page(z,s[k],10)))
 const cut=(d,k)=>d.slice(page(d,s[k],10)*10,page(d,s[k],10)*10+10)
 const x=cut(right,'px'),y=cut(left,'py'),sets=x.map(([,b])=>new Set(b)),cells=y.map(([,a])=>sets.map(v=>a.filter(j=>v.has(j))))
 const peak=Math.max(1,...cells.flat().map(v=>v.length)),heads=[axes[s.ay][0]+' × '+axes[s.ax][0],...x.map(([k])=>k)]
 const mat=table(heads,y.map(([k],i)=>[h(k),...cells[i].map((b,p)=>{
  const label=k+' × '+x[p][0],v=b.length/peak
  return `<button class="fx-cell" data-tip="${h(label)} ／ ${b.length}件・未充足 ${profileOf(b).open}人" style="background:rgba(29,91,207,${.04+.94*v});color:${v>.53?'white':'#19395d'}" ${u.go(label,b)} ${b.length?'':'disabled'}>${b.length}</button>`
 })]))
 return u.plot(9,'スキル組み合わせ・相関分析',tools(select('ay','縦軸',choices,s.ay),group('py',left),select('ax','横軸',choices,s.ax),group('px',right))+(x.length?mat:empty('該当する組み合わせがありません。軸を変更してください。')),'同一求人の併記件数。濃い青ほど多く、セルを選ぶと該当求人に移動します。',[heads,...y.map(([k],i)=>[k,...cells[i].map(t=>t.length)])])
}
export function techPage(c,u){
 const a=c.rows,k=c.state.tech,fn=j=>tech(j,k),list=ranking(a,fn),prev=new Map(ranking(c.prev,fn)),old=new Map(ranking(c.year,fn)),all=new Map(ranking(c.national,fn))
 const headers=['技術','求人','社内使用例','必須','歓迎','募集人数','経験目安','年収中央値','月額単価','未充足率','前月比','前年比','特化係数','主な併記技術','バージョン例','使用案件','登場率','必須率','歓迎率','習熟度の目安','使用拠点','担当部署','代表案件','担当工程','関連資格','平均提示年収','不足人数']
 const detail=list.map(([key,b])=>{
   const v=b.filter(j=>req(j,key)).length,s=summary(b,c.month,c.risk),z=lq(b.length,a.length,all.get(key)?.length||0,c.national.length)
   const used=b.filter(j=>deploy(j,key)),years=avg(b,j=>j.minYears)
   const version=({'Java':'17 ／ 21','C#':'11 ／ 12','Python':'3.11','TypeScript':'5.x','Node.js':'20','PostgreSQL':'15','MySQL':'8.0','Oracle':'19c','C++':'17'})[key]||'未確認'
   return [u.link(key,b),b.length,b.filter(j=>deploy(j,key)).length,v,b.length-v,s.seats,fmt(avg(b,j=>j.minYears),'年'),fmt(s.median,'万円'),fmt(s.cost,'万円'),pct(profileOf(b).lack),diff(growth(b.length,prev.get(key)?.length||0)),diff(growth(b.length,old.get(key)?.length||0)),z.value==null?z.label:z.value.toFixed(2)+' '+z.label.replace('地域','企業'),h(top(b,j=>['language','framework','engine','os'].flatMap(g=>tech(j,g)).filter(x=>x!==key))),version,projects(used).length,pc(b.length,a.length),pc(v,b.length),pc(b.length-v,b.length),years>=4?'自立・指導':years>=1?'実務経験':'基礎',h(top(used,j=>j.site,2)),h(top(used,j=>j.dept,2)),h(top(used,j=>j.title,2)),h(top(b,mainStages)),h(top(b,j=>j.must.map(k=>credential[k]),2)),fmt(s.pay,'万円'),profileOf(b).open+'人']
 })
 const kind=k==='framework'?k:'language',csv=chartData(list)
 return tools(select('tech','スキル分類',genres,k),button('jump-heat','組み合わせを分析'))+
 pair(u.plot(6,'技術別の求人需要',bars(u.items(list,10)),'求人票の記載数（件）。一つの求人に複数のスキルを含みます。',csv),
 u.plot(22,'需要の集中と累積構成比',list.length?cascade(list,u):empty(),'棒が上位項目の件数、線が当該分類内の累積比率です。',csv))+
 u.card('要求技術と実際の利用例',table(headers,detail),'社内使用は模擬申告ベース。特化係数は企業内掲載率を全国掲載率で割った値です。求人10件未満などは評価を保留。',[headers,...detail.map((r,i)=>[list[i][0],...r.slice(1)])])+
 heat(c,u)+pair(u.plot(24,'技術の順位変化',slopes(a,c.prev,kind,c.month),'前月と当月の言語またはフレームワークの件数順位。',[['技術','前月','当月'],...ranking(a,j=>tech(j,kind)).map(([k,b])=>[k,c.prev.filter(j=>tech(j,kind).includes(k)).length,b.length])]),
 u.plot(25,'開発現場のキーワード',list.length?tagWords(list,u):empty(),'文字の大きさは記載件数を示します。',csv))
}
export function products(c,u){
 const a=c.rows,by=ranking(a,product)
 const byDept=c.state.sun==='dept'
 const nodes=ranking(a,byDept?j=>j.dept:division).map(([key,b])=>[key,b.length,u.go(key,b),u.items(ranking(b,byDept?j=>j.title:product),200)])
 return pair(u.plot(12,byDept?'部署から案件へ':'事業部から開発製品へ',tools(select('sun','階層',[['dept','部署 → 案件'],['product','事業部 → 製品']],c.state.sun))+ring(nodes,'開発製品',true),'内側が組織、外側が案件・開発対象。扇形の大きさは掲載件数です。',[['組織','案件・製品','件数'],...nodes.flatMap(([k,v,attr,b])=>b.map(([l,t])=>[k,l,t]))]),band(c,u,by,'開発・保守対象の内訳'))+
 u.card('製品別の配属と必要な業務知識',table(['製品・システム','実案件','募集','主な技術','担当部署','主な工程','業務知識'],by.map(([k,b])=>[u.link(k,b),projects(b).length,profileOf(b).open+'人',top(b,primary),top(b,j=>j.dept),top(b,mainStages),top(b,j=>m(j).user)])),'同一案件の重複を除去し、業務知識は最終利用業界から集計しました。')
}
function pie(a,u){
 const list=phases.map((label,i)=>[label,avg(a,j=>distribution(j)[i])/10])
 let angle=0
 const chart=svg('工程別構成比',280,280,list.map(([k,v],i)=>{
  if(!v)return ''
  const pos=r=>[140+125*Math.sin(r),140-125*Math.cos(r)].join(' '),start=angle
  angle+=v*.02*Math.PI
  return `<path data-tip="${k} ${pct(v)}" ${u.go(k,a.filter(j=>distribution(j)[i]>0))} d="M140 140 L${pos(start)} A125 125 0 ${v>50?1:0} 1 ${pos(angle)}Z" fill="hsl(${i*137.5%360} 58% 47%)" stroke="white"/>`
 }).join(''))
 const legend=list.map(([k,v],i)=>`<span><i style="background:hsl(${i*137.5%360} 58% 47%)"></i>${k} ${pct(v)}</span>`).join('')
 return u.plot(4,'開発工程の内訳（20工程）',pair(chart,'<div class="az-legend">'+legend+'</div>'),'既存の工程別比率を細分化した想定工数です。求人ごとの比率を平均しています。',[['工程','比率（%）'],...list],a.length,a)
}
export function workload(c,u){
 const by={dept:j=>j.dept,site:j=>site(c,j),role:j=>j.role,product,method:j=>m(j).method,contract:j=>j.contract,project}
 const s=c.state,groups=ranking(c.rows,by[s.phaseBy]),a=groups.find(([k])=>k===s.part)?.[1]||c.rows
 const pr=projects(a),rate=(b,i)=>pct(avg(b,j=>distribution(j)[i]/10))
 const gantt=pr.slice(0,10).map(j=>[j.title,j.from,m(j).months])
 const origin=Math.min(...gantt.map(x=>x[1])),length=Math.max(...gantt.map(([,d,t])=>d-origin+t*30))
 const body=svg('案件開始と予定期間',740,30+36*gantt.length,gantt.map(([k,d,t],i)=>{
  const y=20+i*36,x=250+(d-origin)*420/length
  return `<g data-tip="${h(k)} ${dateAt(d)}から${t}か月" ${u.go(k,a.filter(j=>project(j)===project(pr[i])))}>${tx(4,y+6,k.slice(0,16),'start')}<rect x="${x}" y="${y-10}" width="${420*t*30/length}" height="21" rx="4" fill="${color(i)}"/>${tx(x+425*t*30/length+5,y+5,t+'月','start')}</g>`
 }).join('')+tx(250,24+36*gantt.length,dateAt(origin))+tx(667,24+36*gantt.length,dateAt(origin+length)))
 const code=j=>distribution(j)[5]>0
 return tools(select('phaseBy','分析単位',Object.entries({dept:'部署',site:'拠点',role:'職種',product:'開発製品',method:'開発手法',contract:'雇用形態',project:'案件ID'}),s.phaseBy),select('part','対象',[['','すべて'],...groups.map(([k])=>k)],s.part))+
 tiles([['実案件',pr.length+'件'],['平均期間',fmt(avg(pr,j=>m(j).months),'か月')],['平均チーム人数',fmt(avg(pr,j=>m(j).size),'人')],['開発炎上率',pct(summary(a,c.month,c.risk).risk)]])+
 pie(a,u)+u.card('正社員・派遣・フリーランスの担当工程',table(['工程','正社員','派遣社員','フリーランス受入'],phases.map((k,i)=>[k,...[a.filter(j=>j.contract==='正社員'),a.filter(j=>j.contract==='派遣社員'),a.filter(j=>m(j).free)].map(b=>rate(b,i))])),'契約区分ごとの想定工数比。フリーランス受入は他の区分と重なることがあります。',[],a.length,a)+
 pair(rollup(c,u,'実案件の特性',[...['新規開発','既存システム改修','保守運用','マイグレーション','クラウド移行'].map(k=>[k,j=>m(j).type===k]),['DX推進',j=>m(j).dx],['AI導入',j=>m(j).ai],['レガシー',j=>m(j).legacy],['製造あり',code],['製造なし',j=>!code(j)],['ウォーターフォール',j=>m(j).method==='ウォーターフォール'],['アジャイル',j=>/アジャイル|スクラム/.test(m(j).method)],['納期遅延',j=>fixture(j,83)<13],['中止',j=>fixture(j,84)<3]],'案件代表求人の構成比。遅延と中止は想定値。',pr),
 u.plot(18,'案件スケジュール',body,'上位10案件。掲載開始から予定期間を1か月30日で換算。',[['案件','開始','期間（月）'],...gantt.map(([k,d,t])=>[k,dateAt(d),t])],pr.length,a))+
 grid([['上流工程（企画〜詳細設計）',pct(avg(a,j=>total(distribution(j).slice(0,5),v=>v)/10))],['下流・運用工程',pct(avg(a,j=>total(distribution(j).slice(5),v=>v)/10))]])
}
