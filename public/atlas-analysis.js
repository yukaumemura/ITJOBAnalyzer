import {areaIndicators} from './area.js'
import {marketIndustry,metrics as m,mean,avg,ratio,over,lack,tableOf,ranking,summary,ledger,dimension,unique,median,total,growth,industries,fields,systems,labels,isGrad,bucket,empty as insufficient} from './atlas-model.js'
import {h,I,n,pc,fmt,pct,diff,empty,select,tools,button,badge,table,tiles,note,pair,ring,bars,radarComparison,treemap,stacked,line,divergence,tx,svg,color} from './atlas-charts.js'
import {rates,dateAt,endOf,skillStats,roles} from './model.js'
import {labelsFor,categories} from './skill-catalog.js'
import {slopes} from './market-viz.js'
import {byId,mix} from './sample-seed.js'

const tags=['製造業集積型','自動車産業特化型','半導体産業特化型','組込み開発特化型','Webサービス特化型','金融システム特化型','インフラ特化型','研究開発特化型','大手企業依存型','中小企業集積型','スタートアップ集積型','官公庁案件中心型','物流システム特化型','観光・サービス業特化型','医療システム特化型','複合産業型']
export function types(rows){
 const checks=[j=>industries.slice(0,10).includes(m(j).user),...[0,4].map(i=>j=>m(j).user===industries[i]),j=>j.role==='組み込み',j=>[13,14].includes(industries.indexOf(m(j).user)),j=>[16,17].includes(industries.indexOf(m(j).user)),j=>j.role==='インフラ',j=>m(j).lab,j=>m(j).big,j=>!m(j).big&&!m(j).startup,j=>m(j).startup,...[23,20,29,22].map(i=>j=>m(j).user===industries[i])]
 const results=checks.map((fn,i)=>({name:tags[i],share:ratio(rows,fn),limit:[35,17,9,26,11,12,20,15,52,56,15,9,10,7,9][i]})).filter(t=>t.share>=t.limit).sort((a,b)=>b.share/b.limit-a.share/a.limit)
 if(!results.length||ranking(rows,j=>m(j).user)[0]?.[1].length<rows.length*.17)results.push({name:tags.at(-1),share:null})
 return results
}
export function overview(c,u){
 const {s,p,y}=c.ledger??=ledger(c)
 const definitions=[
 ['projects','実案件数','件'],['sites','IT関連事業所数','拠点'],['added','新規求人（前月末比）','件'],['lost','求人終了など（前月末比）','件'],
 ['mom','求人件数・前月比','%'],['yoy','前年同月比','%'],['growth','求人成長率（3か月）','%'],['median','提示年収中央値','万円'],
 ['pay','平均提示年収','万円'],['monthly','平均月給（年収換算）','万円'],['cost','平均案件単価','万円/月'],['ot','平均残業時間','時間/月'],['holiday','平均年間休日数','日'],
 ['rookie','未経験歓迎求人率','%'],['grad','新卒採用求人率','%'],['mid','中途採用求人率','%'],['remote','リモートワーク可能率','%'],['full','フルリモート求人率','%'],
 ['lack','IT人材不足度','%'],['alerts','緊急募集案件数','件'],['newProject','新規プロジェクト比率','%'],['risk','開発炎上率','%'],['care','育児支援満足度','%'],
 ['train','教育研修制度充実度','点'],['welfare','福利厚生充実度','点'],['big','大手企業依存度','%'],['industry','特定業界依存度','%'],
 ['national','全国求人件数順位','位'],['inPref','都道府県内求人件数順位','位']]
 const helpIds={added:11,lost:12,median:25,rookie:21,full:24}
 const cards=definitions.map(([k,title,unit])=>{
   const help=helpIds[k]?`<button class="ix-info" data-act="indicators" data-id="${helpIds[k]}" aria-label="${h(title)}の説明と計算式">${I('info',15)}</button>`:''
   const delta=v=>s[k]==null||v==null?null:(unit==='%'||unit==='点'?s[k]-v:growth(s[k],v))
   const change=delta(p[k]),annual=delta(y[k]),sign=unit==='%'?'pt':unit==='点'?'点':'%'
   const label=change==null?(k==='industry'?s.major:k==='alerts'?'発令中の登録求人':k==='national'||k==='inPref'?'単一の地域を選択':'集計月基準'):
     '前月 '+diff(change,sign)+' ／ 前年 '+diff(annual,sign)
   const spark=change==null||annual==null?'':svg('前年同月・前月・当月',68,26,mini([y[k],p[k],s[k]]))
   return `<div ${k==='alerts'?'data-alert-total':''} data-tip="${h(title+'　'+label)}"><span>${h(title)}${help}</span><div><b>${k==='alerts'?'…':fmt(s[k],unit)}</b>${spark}</div><small>${change==null?'':change>0?'↗ ':change<0?'↘ ':''}${h(label)}</small></div>`
 })
 return `<div class="az-kpis">${cards.slice(0,4).join('')}</div><details class="card az-more" ${c.state.more?'open':''}><summary>すべての指標を見る　給与・人材不足・成長率など</summary><div class="az-kpis">${cards.slice(4).join('')}</div>
 ${note('折れ線は前年同月・前月・当月の3点比較です。求人件数順位は同じ単位の収録地域を比較し、同数は同順位です。年収は求人票の下限、月給は年収の12分の1。緊急募集は集計月とは別の現在の発令数です。')}</details>
 <div class="card az-insight">${rowSummary(c,s)}<button class="textBtn" data-tabgo="1">地域特性とSWOTを見る ${I('chevron-right',15)}</button>　<button class="textBtn" data-tabgo="7">20種類のマップを見る ${I('chevron-right',15)}</button></div>`
}
function mini(v){
 const max=Math.max(...v),min=Math.min(...v),y=x=>22-(x-min)*18/(max-min||1)
 return `<polyline points="3,${y(v[0])} 34,${y(v[1])} 64,${y(v[2])}" stroke="${v[2]>=v[1]?'#058b79':'#da7240'}" stroke-width="2.5" fill="none"/><circle cx="64" cy="${y(v[2])}" r="3" fill="#3566b9"/>`
}
function rowSummary(c,s){
 if(!s.n)return empty()
 const [role,list]=ranking(c.rows,j=>j.role)[0]
 return `<h2>${I('chart-no-axes-combined',20)}${h(c.name)}のIT市場</h2><div class="az-tags">${types(c.rows).map(x=>badge(x.name+(x.share==null?'':' '+pct(x.share)))).join('')}</div>
 <p>掲載企業は${n(s.firms)}社。発注元の業界で最も多いのは${h(s.major)}（${pct(s.industry)}）、職種では${h(role)}が${n(list.length)}件（${pc(list.length,s.n)}）です。前年同月は${n(c.year.length)}件で、現在は${n(s.n)}件です。</p>`
}
export function explain(c,u){
 const {s,p}=c.ledger??=ledger(c),base=c.region.nation?p:summary(c.national,c.month,c.risk)
 const ref=c.region.nation?'全国・前月':'全国・同月'
 const ind=tableOf(c,'user',industries),tech=tableOf(c,'field',fields),langs=tableOf(c,'language')
 const short=ranking(c.rows.filter(j=>over(j,c.day)),j=>j.role)
 const jobs=(filter,key)=>ranking(c.rows.filter(filter),dimension(c,key))[0]
 const best=items=>items.filter(x=>x.count).sort((a,b)=>b.count-a.count)[0]
 const weak=items=>items.filter(x=>x.nat&&x.name!=='業界不明').sort((a,b)=>(a.share-a.national)-(b.share-b.national)||a.count-b.count)[0]
 const gain=items=>items.filter(x=>x.count>x.last).sort((a,b)=>b.count-b.last-a.count+a.last)[0]
 const fall=items=>items.filter(x=>x.count<x.last).sort((a,b)=>a.count-a.last-b.count+b.last)[0]
 const stats=x=>x?h(x.name)+' '+x.count+'件（地域 '+pct(x.share)+' ／ 全国 '+pct(x.national)+'）':insufficient
 const trend=x=>x?h(x.name)+' '+x.last+'件 → '+x.count+'件（前年比 '+diff(x.yoy)+'）':'該当する変化なし'
 const lead=pair=>pair?[pair[0],n(pair[1].length)+'件',pair[1]]:['該当なし','—']
 const language=best(langs)
 const options=jobs(j=>j.minYears===0,'field'),freelance=jobs(j=>m(j).free,'field')
 const axes=[['未経験歓迎','rookie'],['リモート可','remote'],['教育研修','train','点'],['福利厚生','welfare','点'],['育児支援','care'],['交通利便性','access']]
 const traits=axes.map(([title,key,unit='%'],i)=>[i+1,title,s[key],base[key],unit])
 const gaps=axes.filter(([,k])=>s[k]!=null&&base[k]!=null).sort(([,a],[,b])=>s[b]-base[b]-(s[a]-base[a]))
 const edge=([key,k]=[])=>key?key+' '+fmt(s[k])+'（'+ref+' '+fmt(base[k])+'、差 '+diff(s[k]-base[k],'')+'）':insufficient
 const panels=[['強み','Strengths','green',edge(gaps.filter(([,k])=>s[k]>base[k])[0]),'主要業界　'+stats(best(ind)),'求人が多い分野　'+stats(best(tech))],
 ['弱み','Weaknesses','red',edge(gaps.filter(([,k])=>s[k]<base[k]).at(-1)),'構成の小さい業界　'+stats(weak(ind)),'手薄な分野　'+stats(weak(tech))],
 ['機会','Opportunities','blue','成長候補　'+trend(gain(ind)),'需要増の技術　'+trend(gain(langs)),'計画工場 '+unique(c.rows.filter(j=>m(j).newPlant),j=>j.siteId)+'拠点、研究開発施設 '+unique(c.rows.filter(j=>m(j).lab),j=>j.siteId)+'拠点。先行して必要技術を確認。'],
 ['脅威','Threats','orange','最大企業の求人比率 '+pct(s.dominant)+'（'+ref+' '+pct(base.dominant)+'）。撤退・発注減の影響を確認。','最大業界 '+pct(s.industry)+'。景気変動による投資縮小に注意。','需要減の技術　'+trend(fall(langs))]]
 const swot=`<div class="az-swot">${panels.map(([title,en,c,...lines])=>`<div class="${c}"><h3>${title} <small>${en}</small></h3>${lines.map(line=>`<p>${line===insufficient?'比較上の明確な差なし':line}</p>`).join('')}</div>`).join('')}</div>`
 const heads=['№','利用者','判断のポイント','名目','数値']
 const focus=[
  ['派遣元営業','長期掲載の多い業界に人材を提案',...lead(jobs(j=>over(j,c.day),'user'))],
  ['派遣元人事','長期掲載の多い職種で採用・育成',...lead(short[0])],
  ['派遣先企業','募集の長期化と要件を見直す','長期掲載率',pct(s.lack),null,'基準 '+pct(base.lack)],
  ['エンジニア','求人でよく使われる言語を習得',...lead(language&&[language.name,language.list]),language?'地域 '+pct(language.share)+' ／ 全国 '+pct(language.national):''],
  ['未経験者','経験不問の求人から探す',...lead(options)],
  ['フリーランス','受入可能な分野を確認',...lead(freelance)]]
 const rows=focus.map(([who,point,name,value,list,ref],i)=>[i+1,h(who),h(point),h(name),
   (list?u.link(name,list,value):'<strong>'+h(value)+'</strong>')+(ref?'<small>'+h(ref)+'</small>':'')])
 const csv=focus.map(([who,point,name,value,,ref],i)=>[i+1,who,point,name,value,ref||''])
 return u.card('地域特性の自動分析',rowSummary(c,s)+note('求人構成から複数タイプを判定しています。')+
  '<div class="az-decisions">'+table(heads,rows,'利用者別の判断のポイント')+'</div>',
  '統計ルールで自動作成。長期掲載は人材不足の参考値であり、採用実績ではありません。基準は'+ref+'です。',[[...heads,'比較値'],...csv])+
 u.card('地域別SWOT分析',swot,'業界・分野は同月の全国構成比と比較。増減は前年同月との比較です。開発計画は架空の例で、撤退・技術の陳腐化は想定リスクです。')+
 u.card('地域特性比較',radarComparison(traits,c.name,ref,'地域特性比較'),'教育研修と福利厚生は100点満点の充実度、その他は割合（%）です。', [['№','指標',c.name,ref],...traits.map(row=>row.slice(0,4))])+lqPanel(c,u)
}
function lqPanel(c,u){
 const key=c.state.lq,rows=tableOf(c,key,key==='field'?fields:key==='user'||key==='issuer'?industries:key==='role'?roles:[])
 rows.sort((a,b)=>(b.value??-1)-(a.value??-1))
 const heads=['分類','地域求人','地域構成比','全国構成比','LQ','評価']
 return u.card('地域産業特化係数（LQ）',tools(select('lq','分類',['user','issuer','role','language','field'].map(k=>[k,labels[k]]),key))+
 table(heads,rows.map(x=>[u.link(x.name,x.list),n(x.count),pct(x.share),pct(x.national),x.value==null?'—':x.value.toFixed(2),badge(x.label,x.value>=1.5?'green':x.value!=null&&x.value<.8?'red':'')])),
 '地域構成比 ÷ 全国構成比。3以上は地域を代表、2以上は非常に強い、1.5以上は強い、0.8以上は標準、0.5以上は少ない、それ未満は非常に少ない。地域・全国が10件未満、または全国の該当分野が3件未満ならデータ不足です。',[heads,...rows.map(x=>[x.name,x.count,x.share,x.national,x.value,x.label])])
}
export function industry(c,u){
 const key=c.state.industry,all=tableOf(c,key,industries),items=all.filter(x=>x.count)
 const labels1=['業界','掲載件数','実案件','募集人数','構成比','前年比','人材不足度','平均年収']
 const lines=all.map(x=>[x.name,x.count,unique(x.list,j=>m(j).project),total(x.list,j=>j.seats),pct(x.share),diff(x.yoy),pct(lack(x.list,c.day)),fmt(avg(x.list,j=>j.salary),'万円')])
 const top=u.items(items.map(x=>[x.name,x.list]),6)
 const rest=items.slice(6).flatMap(x=>x.list)
 if(rest.length)top.push(['ほかの業界',rest.length,u.go('ほかの業界',rest)])
 const ctx=top.map(([k,v,a])=>[k,v,a])
 const track=items.find(x=>x.name===c.state.focusIndustry)||items[0]
 const vs=c.series.map(list=>list.filter(j=>marketIndustry(j,key)===track.name).length)
 const months=c.series.map((_,i)=>dateAt(endOf(c.month,i-11)).slice(5,7)+'月')
 return tools(select('industry','業界の基準',[['user','エンドユーザー業界'],['issuer','求人掲載企業の業界']],key))+
 pair(u.card('業界構成比',ring(ctx,'業界構成比'),'上位6業界と残りの業界の求人件数。区分を選択すると求人を表示します。',[['業界','件数'],...ctx.map(x=>x.slice(0,2))]),
 u.card('産業の集積状況',treemap(items.map(x=>[x.name,x.count,u.go(x.name,x.list)])),'面積は求人件数です。小さい区画はタップまたは下の一覧で確認できます。',[['業界','掲載件数'],...items.map(x=>[x.name,x.count])]))+
 u.card('雇用形態と業界別の推移',tools(select('focusIndustry','対象業界',items.map(x=>x.name),track.name))+stacked(u.items(ranking(track.list,j=>j.contract)))+line(track.name,vs,months),'積み上げ棒は雇用形態の構成比。折れ線は過去12か月の月末求人件数です。',[['月末',track.name],...c.region.history.map((x,i)=>[x.date,vs[i]])],track.count)+
 u.card('業界別IT案件分布（33業界）',table(labels1,lines.map((x,i)=>[u.link(x[0],all[i].list),...x.slice(1)])),'実案件は同一拠点・同名・同じ開発対象・同じ120日区間の掲載を名寄せした推定値です。人材不足度は60日以上の掲載率です。',[labels1,...lines])
}
export function fieldsPage(c,u){
 const t=tableOf(c,'field',fields),products=tableOf(c,'target',systems)
 const heads=['開発分野','件数','構成比','全国構成比','県内構成比','前月比','前年比','必要経験・平均','年収中央値','人材不足度']
 const data=t.map(x=>[x.name,x.count,pct(x.share),pct(x.national),pct(x.pref),diff(x.mom),diff(x.yoy),fmt(avg(x.list,j=>j.minYears),'年'),fmt(median(x.list.map(j=>j.salary)),'万円'),pct(lack(x.list,c.day))])
 const roleGroups=ranking(c.rows,j=>j.role)
 const levels=roleGroups.map(([name,list])=>[name,list.length,u.go(name,list),ranking(list,j=>m(j).field).map(([k,l])=>[k,l.length,u.go(k,l)])])
 return pair(u.card('職種と開発分野',ring(levels,'職種と分野のサンバースト',true),'内側は職種、外側は開発分野。扇形の角度が件数を示します。'),
 u.card('開発対象システムランキング',bars(u.items(products.map(x=>[x.name,x.list]),6))+'<details><summary>全31種類の順位と求人を見る</summary>'+table(['順位','製品・システム','件数'],products.map((x,i)=>[x.count?i+1:'—',u.link(x.name,x.list),n(x.count)]))+'</details>','案件を選んで掲載中の求人一覧を開けます。',[['開発対象','件数'],...products.map(x=>[x.name,x.count])]))+
 u.card('開発分野別の需要（40分野）',table(heads,data.map((line,i)=>[u.link(line[0],t[i].list),...line.slice(1)])),'県内構成比は単一の都道府県内を選択した場合に表示します。年収は求人の下限。比較元が0件の場合は「—」です。',[heads,...data])
}
export function techPage(c,u){
 const key=c.state.genre,stats=ranking(c.rows,dimension(c,key))
 const tags=stats.map(([s,list],i)=>`<button ${u.go(s,list)} data-tip="${h(s)} ${n(list.length)}件" style="font-size:${.9+1.15*Math.sqrt(list.length/stats[0][1].length)}rem;color:${color(i%3)}">${h(s)}</button>`).join('')
 return tools(select('genre','技術ジャンル',categories.map(x=>x.slice(0,2)),key))+
 pair(u.card('技術の記載件数',bars(u.items(stats,10)),'同じ求人で同じ技術は1回だけ数えます。割合は対象求人全体が分母です。',[['技術','件数','構成比'],...stats.map(([s,list])=>[s,list.length,pc(list.length,c.rows.length)])]),
 u.card('技術キーワード',tags?'<div class="az-cloud">'+tags+'</div>':empty(),'文字が大きいほど記載が多い技術です。選択すると該当求人を開けます。'))+
 heatmap(c,u)+slopes(c.rows,c.prev,key==='framework'?'framework':'language',c.month)
}
export function heatmap(c,u){
 const {vertical,horizontal}=c.state,options=['user','issuer','role','city','company','target','field','language','framework','os','engine','hosting','phase','license','years','pay','scarcity','risk','allSkills'].map(k=>[k,labels[k]])
 const left=dimension(c,vertical),top=dimension(c,horizontal)
 const list=ranking(c.rows,left),cols=ranking(c.rows,top)
 if(c.state.hrow>=list.length)c.state.hrow=0
 if(c.state.hcol>=cols.length)c.state.hcol=0
 const start=Math.min(c.state.hrow,Math.max(0,Math.floor((list.length-1)/12)*12)),offset=Math.min(c.state.hcol,Math.max(0,Math.floor((cols.length-1)/10)*10))
 const visible=cols.slice(offset,offset+10),subset=list.slice(start,start+12)
 const peak=Math.max(1,...subset.map(([,r])=>r.length))
 const heads=[labels[vertical]+' ＼ '+labels[horizontal],...visible.map(x=>x[0])]
 const csv=[heads],lines=subset.map(([name,rows])=>{
   const by=bucket(rows,top)
   csv.push([name,...visible.map(([label])=>by.get(label)?.length||0)])
   return [h(name),...visible.map(([label])=>{
     const jobs=by.get(label)||[],k=jobs.length,v=Math.sqrt(k/peak),desc=name+' × '+label
     return `<button class="az-cell" ${u.go(desc,jobs)} data-tip="${h(desc)}　${n(k)}件 ／ 行の${pc(k,rows.length)}" style="background:rgba(35,101,217,${.035+.965*v});color:${v>.58?'#fff':'#123766'}" ${k?'':'disabled'}>${n(k)}</button>`
   })]
 })
 return u.card('業界とITスキルの相関ヒートマップ',tools(select('vertical','縦軸',options,vertical),select('horizontal','横軸',options,horizontal),button('swap','軸を交換'))+
 '<div class="az-touch-info" role="status"></div>'+(visible.length?table(heads,lines):empty())+tools(...[...list.length>12?[button('hrow','次の行'),'行 '+(start+1)+'〜'+(start+subset.length)+' / '+list.length]:[],...cols.length>10?[button('hcol','次の列'),'列 '+(offset+1)+'〜'+(offset+visible.length)+' / '+cols.length]:[]]),
 'スマホではタップで詳細を確認し、「この求人を見る」で移動できます。濃い青ほど重なる求人が多いことを示します。数値は求人件数で、相関係数ではありません。各セルから該当求人を表示できます。行・列の末尾で先頭に戻ります。',csv)
}

const trackLabels=['1年前','3年前','5年前']
export function historyEstimate(rows,years){
 // Archived fixture weights, never reported as a measured historic observation.
 return Math.round(total(rows,j=>.58+(mix(+j.city*13+byId(j)*109+years)%74)/100-(years===5?.10:0)))
}
export function growthPage(c,u){
 const {s,y}=c.ledger??=ledger(c)
 const prior=new Set(c.year.map(j=>j.company)),current=new Set(c.rows.map(j=>j.company))
 const fresh=c.rows.filter(j=>!prior.has(j.company)),gone=c.year.filter(j=>!current.has(j.company))
 const industriesNow=tableOf(c,'user'),language=tableOf(c,'language')
 const sortedChanges=language.map(x=>[x.name,x.count-x.last]).sort((a,b)=>b[1]-a[1])
 const baselines=[y.n,historyEstimate(c.year,3),historyEstimate(c.year,5)]
 const long=baselines.map((v,i)=>[trackLabels[i],i?'モデル推計':'求人票サンプル',n(v),n(s.n),diff(growth(s.n,v))])
 const themes=[['DX','dx'],['AI','ai'],['クラウド','cloud'],['レガシー技術','legacy']]
 const themelines=themes.map(([name,key])=>{
   const f=rows=>rows.filter(j=>m(j)[key]).length
   return [name,f(c.year),f(c.rows),diff(growth(f(c.rows),f(c.year)))]
 })
 const i1=industriesNow.filter(x=>x.last>=3&&x.count>x.last).sort((a,b)=>b.count-b.last-a.count+a.last)[0]
 const delta=language.map(x=>[x.name,x.count,x.old,x.last,x.count>=5&&x.last>=5?Math.max(0,Math.round(x.count+(.7*(x.count-x.last)/12+.3*(x.count-x.old))*3)):null])
 const groups=delta.filter(x=>x[4]!=null).sort((a,b)=>(b[4]-b[1])-(a[4]-a[1]))
 const trend=up=>groups.filter(x=>up?x[4]>x[1]:x[4]<x[1]).slice(up?0:-3,up?3:undefined).map(x=>h(x[0])+' '+x[1]+'件 → '+x[4]+'件').join('、')||'十分な変化なし'
 const uniqueSite=pred=>unique(c.rows.filter(pred),j=>j.siteId)
 const tech=ranking(c.rows,dimension(c,'language')).slice(0,4)
 const xs=c.region.history.map(x=>x.date.slice(5,7)+'月')
 const values=tech.map(([k])=>c.series.map(rows=>rows.filter(j=>j.skills.some(id=>c.names[id]===k)).length))
 return u.card('求人の成長率と地域への進出',tiles([['新規IT企業進出の候補',unique(fresh,j=>j.company)+'社'],['IT企業撤退の候補',unique(gone,j=>j.company)+'社'],['新工場建設予定',uniqueSite(j=>m(j).newPlant)+'拠点'],['研究開発施設',uniqueSite(j=>m(j).lab)+'拠点']])+
 table(['比較時点','基準データ','過去の件数','当月件数','成長率'],long)+table(['関連需要','前年同月','当月','増減率'],themelines),
 '前年同月との掲載企業の差分は実際の進出・撤退を意味しません。工場計画は架空です。3年・5年前は前年の地域・職種別の模擬求人に固定の重みを掛けた参考推計で、実績ではありません。',[['比較時点','種別','過去件数','当月件数','増減率'],...long])+
 u.card('実績サンプル｜技術別の12か月推移',`<div class="az-small">${tech.map(([k],i)=>`<div><b>${h(k)}</b>${line(k,values[i],xs,'件',color(i))}</div>`).join('')}</div>`,
 '月末に掲載中の求人件数。対象言語は集計月の上位4つです。',[['月末',...tech.map(x=>x[0])],...c.region.history.map((x,i)=>[x.date,...values.map(v=>v[i])])])+
 pair(u.card('言語別の前年同月差',divergence(sortedChanges),'単位は件。右の青は増加、左の赤は減少です。',[['言語','前年差（件）'],...sortedChanges]),
 u.card('産業・企業への依存と人材供給',tiles([['大手企業依存度',pct(s.big)],['最大業界の構成比',pct(s.industry)],['企業集中度（HHI）',fmt(Math.round(s.hhi))],['IT人材供給力',fmt(avg(c.rows,j=>m(j).supply),'点')]]),
 'HHIは企業別シェアの二乗和（最大10,000）。供給力は求人100人分に対する候補者数の模擬指数で、実在人材の集計ではありません。'))+
 u.card('将来予測｜3か月後の技術需要シナリオ',`<div class="az-swot"><div class="blue"><h3>需要増の候補</h3><p>${trend(true)}</p></div><div class="orange"><h3>需要減の候補</h3><p>${trend(false)}</p></div></div><p>${i1?'成長業界候補は'+h(i1.name)+'。前年同月 '+i1.last+'件から '+i1.count+'件へ増加しています。':'業界の成長を判断できる件数がありません。'}</p>`,
 '前年同月差の月換算を70%、前月差を30%として3か月延長した試算です。前年・当月が各5件以上の言語のみ。予測を保証するものではありません。',[['言語','当月','前月','前年同月','3か月後の試算'],...delta])
}
export function comparison(c,u){
 const {data,state}=c,options=[['jp','全国平均'],['prefAvg','都道府県平均'],['cityAvg','市区町村平均'],...data.prefs.map(x=>[x.id,x.name]),...data.cities.map(x=>[x.id,data.name('pref',x.pref)+x.name])]
 const names=new Map(options)
 const now=c.national
 const byP=bucket(now,j=>j.pref),byC=bucket(now,j=>j.city)
 const summaries=c.comparisons??=new Map()
 const selection=[...new Set(['self',...state.compare])]
 const criterion=state.compareTheme
 const choices=criterion==='industry'?industries:criterion==='field'?fields:c.languages
 const term=choices.includes(state.compareItem)?state.compareItem:ranking(c.rows,dimension(c,{industry:'user',field:'field',language:'language'}[criterion]))[0]?.[0]||choices[0]
 const accessor=dimension(c,{industry:'user',field:'field',language:'language'}[criterion])
 const info=selection.map(id=>{
   const average=id==='cityAvg'||id==='prefAvg'
   const all=id==='jp'||average
   const rows=id==='self'?c.rows:all?now:(id.length===2?byP:byC).get(id)||[]
   let name=id==='self'?c.name+'（選択）':names.get(id)
   if(!summaries.has(id)){
     const values=summary(rows,c.month,c.risk)
     const last=id==='self'?c.year.length:all?c.last.length:c.last.filter(j=>j.pref===id||j.city===id).length
     values.grow=growth(rows.length,last)
     values.tech=ranking(rows,dimension(c,'language'))[0]?.[0]||'—'
     if(average)values.n=rows.length/(id==='cityAvg'?data.cities.length:data.prefs.length)
     summaries.set(id,values)
   }
   const s=summaries.get(id)
   const filtered=rows.filter(j=>[].concat(accessor(j)).includes(term))
   return {name,rows,id,s:{...s,share:rates(filtered.length,rows.length)},filtered,average}
 })
 const keys=[['n','求人件数','件'],['share',term,'％'],['pay','平均年収','万円'],['ot','平均残業','時間'],['lack','人材不足度','%'],['rookie','未経験歓迎','%'],['train','研修','点'],['care','育児支援','%'],['risk','炎上率','%'],['grow','前年比','%'],['access','交通利便性','%']]
 const k=keys.find(x=>x[0]===state.compareMetric)||keys[0]
 const lines=info.map(x=>[x.name,x.s.major||'—',x.s.tech,...keys.map(([key,,unit])=>fmt(x.s[key],unit))])
 const col=['地域','最多業界','最多言語',...keys.map(x=>x[1])]
 const selectionBar=tools(select('compareAdd','比較に追加',options.filter(x=>!selection.includes(x[0])),state.compareAdd),button('addRegion','追加',true),button('example','東海8市'),button('clearRegions','選択を解除'))
 const chips=`<div class="az-tags">${state.compare.map(id=>`<button class="az-tag" data-remove-area="${id}">${h(names.get(id))} ×</button>`).join('')}</div>`
 const base=info.find(x=>x.id==='jp')?.s||summary(now,c.month,c.risk)
 function insight(x){
   if(!x.rows.length)return '該当なし'
   const set=[['pay','給与',1,'万円'],['ot','残業',-1,'時間'],['rookie','未経験歓迎',1,'pt'],['train','研修',1,'点'],['risk','炎上率',-1,'pt'],['access','交通利便性',1,'pt'],['care','育児支援',1,'pt']]
   const vals=set.filter(([k])=>x.s[k]!=null&&base[k]!=null).map(([key,t,d,unit])=>({name:t+' '+diff(x.s[key]-base[key],unit),value:d*(x.s[key]-base[key])/(base[key]||1)})).sort((a,b)=>b.value-a.value)
   return [vals[0]?.value>.001?badge('強み　'+vals[0].name,'green'):'',vals.at(-1)?.value<-.001?badge('課題　'+vals.at(-1).name,'red'):''].join(' ')||'全国と同水準'
 }
 const geo=x=>x.id==='self'||x.average||x.id==='jp'?h(x.name):`<button class="az-link" data-locate="${x.id}">${h(x.name)} ${I('chevron-right',14)}</button>`
 return u.card('地域を並べて比較',selectionBar+chips+tools(select('compareTheme','構成比の種類',[['industry','業界'],['field','開発分野'],['language','プログラミング言語']],criterion),select('compareItem','比較項目',choices,term))+
 table(col,lines.map((x,i)=>[geo(info[i]),...x.slice(1).map(h)])),
 '勤務地以外の検索条件は共通です。全国平均は全国全体、県・市区町村平均の求人件数は収録47都道府県・162市区町村で割った値です。割合や平均値は対象求人・回答者で加重集計します。地域名で表示地域を変更できます。',[col,...lines])+
 u.card('指標別の比較と強み・課題',tools(select('compareMetric','比較する指標',keys.map(x=>x.slice(0,2)),k[0]))+
 (k[0]==='grow'?divergence(info.map(x=>[x.name,x.s.grow??0]),'%'):bars(info.map(x=>[x.name,x.s[k[0]]]),k[2]))+
 table(['地域','全国平均との差','該当求人'],info.map(x=>[geo(x),insight(x),x.average?'—':u.link(x.name,x.rows,n(x.rows.length)+'件',x.id)])),
 '比較できる指標のうち全国との差が相対的に大きいものを示します。残業時間と炎上率は低いほど良いと仮定しています。')+areaIndicators(c.region)
}
