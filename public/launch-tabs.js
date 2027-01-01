import {postingDay,postingHeat} from './calendar-model.js'
import {h,n,fmt,pct,pc,diff,empty,badge,tiles,table,pair,tools,note,select,svg,tx,color,bars,ring,line,stacked,avg,ratio,ranking,unique,total,m,growth,project,product,primary,co,at,site,top,chartData,grid,brief,cascade,timeline} from './firm-common.js'
import {gauge,radarComparison,dumbbell,divergence,treemap} from './atlas-charts.js'
import {genres,tech,phases,distribution} from './firm-model.js'
import {dateAt,endOf} from './model.js'
import {credential} from './job-facts.js'
import {fields as licenseFields,catalog as licensesByGrade} from './license-catalog.js'
import {key} from './gap-model.js'
import {courses,trained,entry as E,metrics,conditions,check,required,skill,simulation,aid} from './launch-model.js'
import {go,box,pages,columns,area,funnel,waterfall,quantiles,boxes,bubbles,matrix,flow} from './launch-plots.js'
const R=(a,fn)=>pct(ratio(a,fn)),yes=b=>b?'あり':'なし'
const mean=(a,fn,unit)=>fmt(avg(a,fn),unit),seats=a=>total(a,j=>j.seats)
const jump=(name,id)=>`<button class="az-link" data-act="firmStatus" data-id="${h(id)}">${h(name)} ›</button>`
const chosen=c=>c.rows.find(j=>j.id===c.state.pick)||c.rows[0]
const choose=c=>{
 const j=chosen(c),page=Math.floor(c.rows.indexOf(j)/100)
 return tools(c.rows.length>100?select('chunk','求人の範囲',Array.from({length:Math.ceil(c.rows.length/100)},(_,i)=>[i,(i*100+1)+'〜'+Math.min(c.rows.length,i*100+100)+'件']),page):'',select('pick','対象求人',c.rows.slice(page*100,page*100+100).map(v=>[v.id,[v.id,co(c,v.company),v.title].join('　')]),j.id))
}
const mapOf=(a,k)=>new Map(ranking(a,k))
function scope(c,u,by,label){
 const s=c.state,b=mapOf(c.all,by),g=mapOf(c.grad,by),d=mapOf(c.mid,by),past=mapOf(c.history,r=>by(r.j))
 const list=ranking(c.rows,by).map(([k,a])=>({k,a,base:b.get(k).length,grad:g.get(k)||[],mid:d.get(k)||[],train:ratio(a,trained),joined:total(past.get(k)||[],r=>r.counts[3])}))
 const sorts={'件数順':x=>x.a.length,'募集人数順':x=>seats(x.a),'研修率順':x=>x.train,'掲載割合順':x=>x.a.length/x.base,'過去の入社順':x=>x.joined}
 list.sort((a,b)=>sorts[s.sort](b)-sorts[s.sort](a))
 return box(label+'別の参入機会',tools(select('sort','並び順',Object.keys(sorts),s.sort))+
 pages(c,list,subset=>table([label,'対象求人','掲載割合','新卒','中途','募集','研修あり','過去の入社','年収下限平均','主な職種'],subset.map(({k,a,base,grad,mid,train,joined})=>[
 label==='企業'?jump(k,a[0].company):h(k),u.link(k,a,n(a.length)+'件'),pc(a.length,base),u.link(k+'・新卒',grad,n(grad.length)),u.link(k+'・中途',mid,n(mid.length)),fmt(seats(a),'人'),pct(train),fmt(joined,'人'),mean(a,j=>j.salary,'万円'),h(top(a,j=>j.role,2))
 ])))+note('掲載割合は同じ検索条件の全掲載に占める対象求人。新卒・中途列は各区分の参考件数で、併記求人を含みます。過去の入社は前月までの12か月間に募集が終了した選考の例です。'))
}
export function comparison(c,u){
 return box('新卒・中途の比較',table(['募集区分','対象求人','企業','募集人数','研修あり','初任給目安','年収下限平均','最多職種'],[['新卒',c.grad],['中途',c.mid],['重複を除いた合計',c.rows]].map(([k,a])=>[k,u.link(k,a,fmt(a.length,'件')),unique(a,j=>j.company)+'社',seats(a)+'人',R(a,trained),mean(a,j=>E(j).initial,'万円'),mean(a,j=>j.salary,'万円'),h(top(a,j=>j.role,1))]))+note('新卒と中途を併記した求人は '+n(c.mid.length+c.grad.length-c.rows.length)+'件。合計と各分析は求人IDで一意に集計します。'))
}
function kpis(c){
 const history=c.series.map(metrics)
 const cards=history.at(-1).map(([k,v,unit],i)=>{
  const seq=history.map(r=>r[i][1]),points=seq.slice(1).filter(Number.isFinite)
  const min=Math.min(...points),max=Math.max(...points)
  const relative=b=>b==null||v==null?'—':unit==='%'?diff(v-b,'pt'):diff(growth(v,b))
  const trend=points.length>1?svg(k,90,32,`<polyline points="${points.map((x,j)=>[3+j*84/(points.length-1),26-20*(x-min)/(max-min||1)]).join(' ')}" stroke="${color(i%4)}" stroke-width="2.5" fill="none"/>`):''
  return `<button data-lc="metric" data-v="${i}" data-tip="${k} 直近6か月の集計">${k}<div><strong>${fmt(v,unit)}</strong>${trend}</div><small>前月 ${relative(seq.at(-2))}　前年 ${relative(seq[0])}</small></button>`
 })
 return `<div class="fx-kpi">${cards.slice(0,4).join('')}</div>`+brief('勤務条件・育成・待遇・定着の28指標を見る',`<div class="fx-kpi">${cards.slice(4).join('')}</div>`)
}
function overview(c,u){
 const a=c.rows,series=c.series.slice(1),labels=series.map(v=>v.date.slice(-2)+'月')
 const hist=series.map(x=>[x.date,x.rows.length,x.seats,x.grad.length,x.mid.length]),csv=[['月','求人','募集人数','新卒','中途'],...hist]
 const counts=['応募','面接','内定','入社','配属'].map((k,i)=>[k,[...c.steps,c.assigned][i]])
 const grad=c.q.track==='grad',high=ratio(a,trained)
 const chips=[['研修あり',trained],['初月から実装',j=>E(j).program!=null&&E(j).program<=1],['希望職種に配属',j=>E(j).desired],['転勤なし',j=>j.transfer==='なし']]
 const split=grad?[['専攻不問',j=>E(j).major==='専攻不問'],['インターンあり',j=>E(j).intern],['集合研修',j=>trained(j)&&E(j).group]]:[['第二新卒可',j=>E(j).second],['通年入社',j=>E(j).monthly],['ブランク可',j=>E(j).blank]]
 const results=`<div class="fx-kpi lc-results">${[['入社実績',c.steps[3]],['配属人数の試算',c.assigned]].map(([name,v])=>`<button data-lc="figure" data-v="14">${name}<div><strong>${n(v)}人</strong></div><small>前月までの12か月に募集終了した求人</small></button>`).join('')}</div>`
 return kpis(c)+results+box('応募先を絞り込む',`<p>対象が最も多い職種は <b>${h(top(a,j=>j.role,1))}</b>。研修の記載がある求人は ${pct(high)}、初期配属で多い仕事は${h(top(a,j=>E(j).path[0],2))}です。</p>`+tools(...[...chips,...(c.state.compare?[]:split)].map(([k,fn])=>{const list=a.filter(fn);return u.link(k,list,k+' '+fmt(list.length,'件'))})))+
 pair(u.plot(6,'求人件数の推移',line('月末の求人件数',hist.map(x=>x[1]),labels),'直近6か月の月末に掲載中の求人。単位は件。',csv),u.plot(7,'募集人数の推移',area(hist.map(x=>x[2]),labels),'各月末の募集枠の合計人数。採用実績は下の選考結果で確認できます。',csv))+
 pair(u.plot(4,'募集区分ごとの掲載数',columns(hist.map((x,i)=>[labels[i],x[3],x[4]]),true),'青は新卒、緑は中途。両方に掲載される場合は各区分に計上します。単位は件。',csv),
 u.plot(14,'選考から初回配属まで',c.steps[0]?funnel(counts):empty('この条件の過去の選考実績はありません。'),'応募は延べ件数、入社は人数。配属は入社数を上限に充足人数から試算。個人の採用確率は算出しません。',[['段階','件数・人数'],...counts],dateAt(c.outcome.start)+' 〜 '+dateAt(c.outcome.stop)+' 終了分 '+c.history.length+'件',[]))+
 note('各カードから月別の数値を表示できます。研修期間と教育満足度の母数は研修ありの求人。完全未経験可は、職種・業界・実務経験・技術・資格を問わず、詳細欄に経験必須の記載もない求人です。初任給の目安は年収下限の14分の1。配属・定着は求人ごとの過去の受入例です。')
}
function employers(c,u){
 const by=j=>co(c,j.company),a=c.rows,g=ranking(a,by),[name,list]=g.find(([k])=>k===c.state.focus)||g[0]
 const tests=[trained,j=>E(j).mentor,j=>E(j).ojt,aid,j=>E(j).desired,j=>E(j).retention1]
 const labels=['研修','メンター','OJT','資格支援','希望配属','1年定着']
 const values=l=>tests.map(fn=>ratio(l,fn)),cur=values(list),all=values(a)
 const offices=ranking(list,j=>j.site),ss=c.series.slice(1)
 const trends=offices.map(([k,l])=>[k,l,ss.map(v=>v.rows.filter(j=>j.siteId===l[0].siteId).length)])
 const comparisons=labels.map((k,i)=>[i+1,k,cur[i],all[i],'%'])
 return u.plot(2,'未経験枠の多い企業',bars(u.items(g)),'求人件数の上位8社。企業名から該当求人に移動できます。',chartData(g))+
 u.plot(1,'育成体制の比較',tools(select('focus','企業',g.map(x=>x[0]),name),jump('特定企業ステータス',list[0].company),go('pin','企業比較に追加',list[0].company))+radarComparison(comparisons,name,'検索結果全体','育成体制の比較','選択企業'),'各条件に該当する求人の割合を、選択企業と検索結果全体で比較しています。',[['№','指標',name,'検索結果全体'],...comparisons.map(row=>row.slice(0,4))],list.length,list)+
 u.plot(30,name+'の拠点別推移',`<div class="fx-small">${trends.slice(0,6).map(([k,l,v])=>`<div>${u.link(k,l)}${line(k,v,ss.map(x=>x.date.slice(-2)))}${h(top(l,j=>j.dept))}</div>`).join('')}</div>`,'直近6か月の求人件数。現在の上位6拠点と主な部署。縦軸は拠点ごとに調整。',[['拠点',...ss.map(v=>v.date)],...trends.map(([k,,v])=>[k,...v])],list.length,list)+scope(c,u,by,'企業')
}
function places(c,u){
 const by=j=>at(c,j)
 return u.plot(24,'未経験者を受け入れる地域',`<div id="lc-geo"></div>`,'地図を拡大して市区町村・事業所・個別求人を確認できます。',chartData(ranking(c.rows,by)))+
 u.plot(25,'出発地点と通勤圏',`<div id="lc-travel"></div>`,'地図上で出発地点を指定し、交通手段と所要時間を変更します。通勤圏は概算です。')+scope(c,u,by,'市区町村')
}
function industries(c,u){
 const a=c.rows,s=c.state,by=j=>s.axis==='掲載企業'?m(j).issuer:m(j).user
 const g=ranking(a,by),all=mapOf(c.all,by),ids=new Set(a.map(j=>j.id))
 const rows=g.map(([k,l])=>[k,l,all.get(k).filter(j=>!ids.has(j.id))])
 return tools(select('axis','業界の基準',['掲載企業','エンドユーザー'],s.axis))+
 pair(u.plot(3,'業界別の募集人数',columns(g.slice(0,6).map(([k,a])=>[k,seats(a),0,u.go(k,a)]))+tools(...g.slice(0,6).map(([k,a],i)=>u.link(k,a,(i+1)+' '+k))),'求人数上位6業界の募集人数。',[['業界','人'],...g.map(([k,l])=>[k,seats(l)])]),u.plot(5,'全掲載のうち未経験で応募できる割合',rows.slice(0,5).map(([k,l,b])=>h(k)+stacked([['対象',l.length,u.go(k,l)],['その他',b.length,u.go(k+'・その他',b)]])).join(''),'同じ地域・検索条件の求人を業界別に100%として比較。',[['業界','対象','その他'],...rows.map(([k,l,b])=>[k,l.length,b.length])]))+scope(c,u,by,'業界')
}
function roles(c,u){
 const by=j=>j.role,g=ranking(c.rows,by),a=mapOf(c.grad,by),b=mapOf(c.mid,by)
 const points=g.map(([k])=>[k,ratio(a.get(k)||[],trained),ratio(b.get(k)||[],trained)]).filter(x=>x[1]!=null&&x[2]!=null)
 return pair(u.plot(18,'募集人数と研修の記載率',bubbles(g,u),'横は募集人数、縦は研修ありの割合、円の面積は求人件数。', [['職種','募集人数','研修率','求人'],...g.map(([k,l])=>[k,seats(l),ratio(l,trained),l.length])]),u.plot(27,'新卒と中途の研修率の差',points.length?dumbbell(points,'新卒','中途'):empty('両区分のデータがある職種はありません。'),'各区分で研修の記載がある求人の割合。両区分に求人がある職種だけを表示。',[['職種','新卒％','中途％'],...points]))+scope(c,u,by,'職種')
}
function sectors(c,u){
 const by=j=>m(j).field,g=ranking(c.rows,by)
 return u.plot(10,'開発分野の構成',treemap(u.items(g,40)),'面積は掲載求人の件数。各領域から求人票を開けます。',chartData(g))+scope(c,u,by,'開発分野')
}
function products(c,u){
 const by=j=>m(j).target,list=ranking(c.rows,j=>m(j).user)
 const branches=list.map(([k,a])=>[k,a.length,u.go(k,a),u.items(ranking(a,by),40)])
 return u.plot(13,'発注業界から開発対象を探す',ring(branches.slice(0,8),'業界と対象製品',true),'内側は求人上位8業界、外側は開発製品。割合の分母は上位業界内の求人数。',[['業界','製品','求人件数'],...branches.flatMap(([k,,,l])=>l.map(([p,n])=>[k,p,n]))])+scope(c,u,by,'開発対象')
}

function placement(c,u){
 const a=c.rows,g=ranking(a,j=>E(j).path[0]),j=chosen(c),x=E(j)
 return pair(u.plot(8,'初期配属の内訳',ring(u.items(g),'初期配属',false,true),'求人ごとに過去の配属例を1件ずつ集計。実際の配属を保証するものではありません。',chartData(g)),
 box('最初の仕事とその後',choose(c)+grid([['募集職種',j.role],['最初の作業例',j.starter],['実装開始',x.program==null?'記録なし':x.program+'か月目'],['希望職種',x.desired?'一致':'希望外'],['配属変更例',yes(x.reassign)],['待機',x.wait+'日']])+u.link(j.title,[j])))+
 box('担当業務の変化',pages(c,a,list=>table(['求人','初回','半年','1年','3年','5年'],list.map(j=>[u.link(j.title,[j],j.id),...E(j).path.map(h)]))))+
 box('配属時に確認すること',tools(...[['希望外配属',j=>!E(j).desired],['非IT業務',j=>E(j).path[0]==='非IT業務'],['実装へ異動',j=>E(j).program>0&&E(j).path[0]!=='開発補助']].map(([k,fn])=>{const part=a.filter(fn);return u.link(k,part,k+' '+pc(part.length,a.length))})))
}
function stages(c,u){
 const a=c.rows,g=phases.map((k,i)=>[k,a.filter(j=>distribution(j)[i]>0)]).sort((a,b)=>b[1].length-a[1].length)
 const first=ranking(a,j=>phases[distribution(j).indexOf(Math.max(...distribution(j)))])
 return pair(u.plot(9,'担当割合が最大の工程',ring(u.items(first,20),'主な工程'),'20工程のうち各案件の最大工程を1つ集計。同率は工程順。',chartData(first)),
 box('プログラミング実施率',tiles([['実装工程あり',R(a,j=>distribution(j)[5]>0),'案件の作業構成'],['配属後1年以内',R(a,j=>E(j).program!=null&&E(j).program<=12),'初回実装の例'],['未実施・記録なし',R(a,j=>E(j).program==null),'配属例']])+note('案件に実装工程がある場合も、本人が担当する時期は異なります。')))+
 box('工程ごとの担当範囲',table(['工程','担当求人','掲載割合','平均工程比率','主なツール'],g.map(([k,l])=>[h(k),u.link(k,l,fmt(l.length,'件')),pc(l.length,a.length),mean(l,j=>distribution(j)[phases.indexOf(k)]/10,'%'),h(top(l,skill))])))
}
import {lettersBar} from './language-ui.js'
import {languageSearch} from './programming-languages.js'
function technology(c,u){
 const a=c.rows,get=j=>tech(j,c.state.tech),g=ranking(a,get),heat=matrix(a,j=>j.role,get,u)
 return tools(select('tech','ITスキルのジャンル',genres,c.state.tech))+
 u.plot(11,'職種別のスキル需要',heat.html,'各セルは求人件数。行内で該当率が高いほど濃い色で表示します。',heat.csv)+
 u.plot(19,'上位技術と累積シェア',g.length?cascade(g,u)+tools(...g.slice(0,10).map(([k,l],i)=>u.link(k,l,(i+1)+' '+k))):empty(),'棒は記載件数、線は延べ記載数に対する累積構成比。',chartData(g))+
 box('技術ごとの指導体制と属人化',pages(c,g,list=>table(['技術','記載求人','必須例','指導者なし','指導者1名','2名以上'],list.map(([k,l])=>[u.link(k,l),n(l.length),n(l.filter(j=>E(j).requireTech&&skill(j)===k).length),...[0,1,2].map(i=>{const part=l.filter(j=>Math.min(2,E(j).staff)===i);return u.link(k+'・指導者',part,fmt(part.length,'件'))})])))+note('指導者が1名の案件では、不在時の質問先も確認しましょう。'))
}
function chips(s,k,list){
 return `<div class="lc-chips">${[...new Set([...s[k],...list])].map(v=>`<label><input type="checkbox" data-check="${k}" value="${h(v)}" ${s[k].includes(v)?'checked':''}>${h(v)}</label>`).join('')}</div>`
}
function effect(c,u,list,title){
 const {before,added}=simulation(c,list)
 return tiles([['現在一致',fmt(before.length,'件'),'登録内容'],['追加後',fmt(before.length+added.length,'件'),'条件一致'],['増加',fmt(added.length,'件'),'新たに一致']])+tools(u.link('現在一致',before,'現在一致する求人'),u.link(title,added,'新たに一致する求人'),go('tab','マイページ照合へ',20))+note((c.personal.demo?'体験用プロフィール':'登録プロフィール')+'と技術・必須ライセンス・語学の照合。経験年数や選考結果は含みません。矛盾のある求人は除きます。')
}
function licenses(c,u){
 const a=c.rows,s=c.state,l=ranking(a,j=>tech(j,'spoken'))
 const options=[['','すべての分野'],...licenseFields.map(g=>[g.key,g.title])]
 const pool=licensesByGrade.filter(r=>!s.licenseField||r.key===s.licenseField)
 return tools(select('licenseField','ライセンスの分野',options,s.licenseField||''))+
 box('ライセンスの取得効果',chips(s,'certs',pool.map(x=>x.caption))+effect(c,u,s.certs,'ライセンスの追加'))+
 box('必須と歓迎の内訳',table(['ライセンス','必須求人','歓迎求人','取得支援','月額手当の例'],pool.map(({id:k,caption:v})=>{
   const req=a.filter(j=>j.must.includes(k)),nice=a.filter(j=>j.nice.includes(k)),all=[...req,...nice]
   return [h(v),u.link(v+' 必須',req,fmt(req.length,'件')),u.link(v+' 歓迎',nice,fmt(nice.length,'件')),R(all,aid),mean(all,j=>E(j).bonus,'円')]
 }))+go('qual','ライセンスを活かせる企業'))+
 box('業務で使う語学',chips(s,'languages',l.map(x=>x[0]))+effect(c,u,s.languages,'語学を追加')+bars(u.items(l)))
}
function education(c,u){
 const a=c.rows,by=j=>E(j).independent,range=['1〜3','4〜6','7〜9','10〜12','13〜15','16〜18'].map((k,i)=>[k,a.filter(j=>Math.floor((by(j)-1)/3)===i)])
 const course=c.state.course
 const info=c.q.track==='grad'||c.state.compare?box('新卒の募集年度・受入体制',table(['卒業年度','募集','専攻不問','集合研修','インターン','初任給目安'],ranking(c.grad,j=>E(j).cohort).map(([k,l])=>[k,u.link(k,l,n(l.length)+'件'),R(l,j=>E(j).major==='専攻不問'),R(l,j=>E(j).group&&trained(j)),R(l,j=>E(j).intern),mean(l,j=>E(j).initial,'万円')]))+note('両年度対象の求人は独立した行に集計します。')):''
 const mid=c.q.track==='mid'||c.state.compare?box('中途の前職と学び直し',table(['前職の例','受入求人','通年入社','再教育あり','事前学習の目安','主な転向先'],ranking(c.mid,j=>E(j).previous).map(([k,l])=>[k,u.link(k,l,n(l.length)+'件'),R(l,j=>E(j).monthly),R(l,j=>E(j).support),mean(l,j=>E(j).studyHours,'時間'),h(top(l,j=>j.role,2))]))):''
 return info+mid+pair(box('応募時の学歴・専攻条件',['school','major','study'].map((k,i)=>`<h3>${['学歴','専攻','学習経験'][i]}</h3>`+bars(u.items(ranking(a,j=>E(j)[k])))).join('')),
 u.plot(17,'独り立ちまでの月数',columns(range.map(([k,l])=>[k,l.length,0,u.go(k+'か月',l)]))+note('平均 '+mean(a,by,'か月')),'横軸は配属からの月数を3か月ごとに集計、縦軸は求人件数です。',chartData(range)))+
 box('職業訓練による変化',tools(select('course','訓練コース',Object.keys(courses),course),go('learn','照合に追加する'))+note('習得を仮定する技術　'+h(courses[course].join('、')))+effect(c,u,courses[course],course)+table(['訓練例','想定時間','新たに一致','主な職種'],Object.entries(courses).map(([k,list])=>{
 const {added}=simulation(c,list)
 return [k,list.length*40+'時間',u.link(k,added,fmt(added.length,'件')),h(top(added,j=>j.role))]
 })))
}
function training(c,u){
 const a=c.rows,t=a.filter(trained),s=c.state,r=ratio(t,j=>E(j).matching),short=a.filter(j=>E(j).trainees>E(j).staff*4)
 const planner=s.plans.length?s.plans:[['導入研修',1,10],['OJT',11,30],['フォロー面談',31,31],['初回配属',32,60]].map(([name,l,r])=>({name,start:dateAt(c.day+l),end:dateAt(c.day+r)}))
 const dates=planner.flatMap(p=>[Date.parse(p.start),Date.parse(p.end)]),min=Math.min(...dates),max=Math.max(...dates)+86400000
 return pair(u.plot(20,'研修内容と初回配属の一致',gauge(r).replaceAll('長期掲載率','研修と初回配属の一致率')+tools(u.link('研修と配属に差',t.filter(j=>!E(j).matching),'配属に差がある求人')),'研修がある求人のうち、初回の担当業務と研修内容が一致する配属例。',[['研修あり','一致率'],[t.length,r]],t.length,t),
 box('教育担当者の不足',tiles([['要確認',fmt(short.length,'件'),'指導者1名あたり4名超または不在'],['受講者数',mean(a,j=>E(j).trainees,'人'),'1案件平均'],['指導者数',mean(a,j=>E(j).staff,'人'),'1案件平均']])+u.link('指導体制の確認',short,'指導体制を確認する求人')))+
 u.plot(21,'人事・営業の育成計画',note(s.plans.length?'このブラウザに保存した共通計画':'表示中は研修日程の例です。予定を追加すると自分の計画に切り替わります。')+
 `<div class="lc-gantt">${planner.map((p,i)=>`<div data-tip="${h(p.name+' '+p.start+' 〜 '+p.end)}"><span>${h(p.name)}<small>${h(p.start)} 〜 ${h(p.end)}</small></span><i><b style="background:${color(i)};left:${100*(Date.parse(p.start)-min)/(max-min)}%;width:${100*(Date.parse(p.end)+86400000-Date.parse(p.start))/(max-min)}%"></b></i>${s.plans.length?tools(go('plan','編集',i),go('deletePlan','削除',i)):''}</div>`).join('')}</div>`+
 tools(go('plan','予定を追加','',true),go('ics','カレンダー用に保存')),'日程はこの端末内の試作用です。予定は終日で、終了日を含みます。',[['予定','開始','終了'],...planner.map(x=>[x.name,x.start,x.end])],planner.length+'件の予定',[])+
 box('研修制度の内訳',table(['研修','求人','給与同額','OJT','メンター','配属一致','満足度'],ranking(t,j=>j.training).map(([k,l])=>[u.link(k,l),n(l.length),R(l,j=>E(j).paid==='同額支給'),R(l,j=>E(j).ojt),R(l,j=>E(j).mentor),R(l,j=>E(j).matching),mean(l,j=>E(j).satisfaction,'点')])))
}
export const questions=(c,j)=>[c.q.track==='grad'?'研究・授業で工夫したことをまとめる':'前職の経験を活かせる作業を説明する',j.role+'を希望する理由を整理する',j.basics+'の学習例を用意する',E(j).writing?'筆記試験の範囲を確認する':'面接日時と持ち物を確認する',E(j).portfolio?'作品と担当範囲を用意する':'最初の担当業務を確認する','研修中の給与と配属先の変更条件を確認する']
function selection(c,u){
 const a=c.rows,j=chosen(c),x=E(j),g=mapOf(a,j=>dateAt(j.from)),start=endOf(c.month,-1)+1,days=Array.from({length:c.day-start+1},(_,i)=>dateAt(start+i))
 const max=Math.max(1,...days.map(k=>g.get(k)?.length||0))
 const conflict=a.filter(j=>E(j).conflict),unknown=a.filter(j=>j.industryRule==='unknown')
 return pair(u.plot(26,'新規求人の掲載日',`<div class="fx-days">${'日月火水木金土'.split('').map(x=>'<b>'+x+'</b>').join('')}${days.map((k,i)=>{const l=g.get(k)||[];return `<button ${u.go(k,l)} ${l.length?'':'disabled'} data-tip="${k} ${l.length}件" style="${!i?'grid-column:'+(new Date(k).getUTCDay()+1)+';':''}${postingHeat(k,l.length/max)}">${postingDay(k)}<b>${n(l.length)}件</b></button>`}).join('')}</div>`,'月末に掲載中の求人のうち当月掲載開始分。色が濃いほど件数が多い日です。',[['日付','新規'],...days.map(k=>[k,g.get(k)?.length||0])]),
 box('求人条件の矛盾チェック',tiles([['経験必須の併記',n(conflict.length)+'件','募集と詳細に差'],['業界経験未確認',n(unknown.length)+'件','条件の明記なし']])+tools(u.link('経験条件の確認',conflict,'要確認の求人'),u.link('条件未確認',unknown,'未確認の求人'))+note('未経験可の募集に実務経験必須との補足がある例を抽出。詳細は試作用の補足条件です。')))+
 box('面接・職場見学の準備',choose(c)+grid([['募集',j.title],['経験条件',x.conflict?'未経験可と経験必須の併記あり':j.industryRule==='required'?'同業界経験が必要':j.industryRule==='unknown'?'業界経験は未確認':'業界経験不問'],['学歴・専攻',x.school+'・'+x.major],['学習条件',x.study],['技術の必須例',x.requireTech?skill(j):'なし'],['学習候補',skill(j)],['語学の必須例',x.spoken||'なし'],['確認先',m(j).path==='派遣'?'派遣元での選考・派遣先の職場見学':'採用企業'],['筆記試験',yes(x.writing)],['作品提出',x.portfolio?'必要':'不要'],['配属候補',j.site+'・'+j.dept]])+
 `<div class="lc-list">${questions(c,j).map((k,i)=>`<label><input type="checkbox" data-check="practice" value="${j.id+i}" ${c.state.practice.includes(j.id+i)?'checked':''}>${h(k)}</label>`).join('')}</div>`+note('チェックはこのブラウザに保存します。')+u.link(j.title,[j]))
}


function compensation(c,u){
 const a=c.rows,k=c.state.metric,types={'提示年収':[j=>j.salary,'万円'],'初任給':[j=>E(j).initial,'万円'],'研修期間':[j=>E(j).weeks||null,'週']},[get,unit]=types[k]
 const list=quantiles(ranking(a,j=>j.role),get),heads=['職種','最小','第1四分位','中央値','第3四分位','最大']
 return tiles([['月額初任給',mean(a,j=>E(j).initial,'万円'),'年収下限 ÷ 14'],['賞与制度',R(a,j=>m(j).benefits.賞与),'求人割合'],['昇給制度',R(a,j=>m(j).benefits.昇給制度),'求人割合'],['昇給率の例',mean(a.filter(j=>m(j).benefits.昇給制度),j=>E(j).raise,'%'),'制度ありの平均']])+
 u.plot(16,'職種別の分布',tools(select('metric','指標',Object.keys(types),k))+(list.length?boxes(list,unit)+brief('集計値を表示',table(heads,list)):empty()),'ひげは最小〜最大、箱は中央50%、中央線と右の数値は中央値。単位は'+unit+'。年収は求人票の下限、研修期間は記載ありのみ。',[heads,...list])+
 scope(c,u,j=>j.contract,'雇用形態')
}
function commute(c,u){
 const s=c.state,rows=c.rows
 const list=[['対象求人',rows]]
 for(const k of s.conditions)list.push([k,list.at(-1)[1].filter(j=>check(j,k))])
 const last=list.at(-1)[1]
 return u.plot(15,'勤務条件を維持すると残る求人',chips(s,'conditions',conditions)+waterfall(list,u)+tools(u.link('勤務条件が一致',last,'すべて一致 '+n(last.length)+'件'),go('clearConditions','指定を解除'),go('tab','等時間圏を確認',3)),'青は絞り込み前、オレンジは各条件で除かれる件数。所要時間は求人のモデル通勤例で、出発地点からの試算はエリアで確認できます。',[['適用した条件','残り','除外'],...list.map(([k,l],i)=>[k,l.length,i?list[i-1][1].length-l.length:0])])+
 box('勤務条件と福利厚生',table(['条件','一致した求人','構成比','平均残業'],[...conditions.slice(0,12),'育児支援','フレックス','資格取得支援'].map(k=>{
 const list=rows.filter(j=>check(j,k))
 return [k,u.link(k,list,n(list.length)+'件'),pc(list.length,rows.length),mean(list,j=>j.overtime,'時間')]
 })))
}
function agencies(c,u){
 const a=c.rows.filter(j=>['派遣','SES'].includes(m(j).path)),s=c.state
 const g=ranking(a,j=>s.group==='企業'?co(c,j.company):site(c,j))
 return box('派遣元・SES企業の育成体制',tools(select('group','集計対象',['企業','拠点'],s.group))+
 tiles([['対象求人',fmt(a.length,'件'),'派遣・SES'],['チーム配属',R(a,j=>E(j).team),'求人割合'],['平均待機期間',mean(a,j=>E(j).wait,'日'),'受入例'],['待機中も給与あり',R(a,j=>E(j).contractPay),'一部支給含む']])+
 pages(c,g,subset=>table([s.group,'求人','研修','指導者あり','希望職種配属','待機中の給与','待機日数','配属変更','主な商流'],subset.map(([k,l])=>[jump(k,l[0].company),u.link(k,l,n(l.length)+'件'),R(l,trained),R(l,j=>E(j).staff>0),R(l,j=>E(j).desired),R(l,j=>E(j).contractPay),mean(l,j=>E(j).wait,'日'),R(l,j=>E(j).reassign),h(top(l,j=>m(j).chain,1))])))+note('掲載企業を派遣元・SESの窓口としたシミュレーション。派遣先への実際の受入実績は未接続です。'))+
 scope(c,u,j=>m(j).path,'契約経路')
}
function retention(c,u){
 const a=c.rows,ref=c.all,keys=[['1年定着',j=>E(j).retention1],['3年定着',j=>E(j).retention3],['試用中の退職',j=>E(j).early],['希望外配属',j=>!E(j).desired],['研修と業務の差',j=>trained(j)&&!E(j).matching],['単独配属',j=>!E(j).team]]
 const diffRows=keys.map(([k,fn])=>[k,ratio(a,fn)-ratio(ref,fn)])
 const urgent=a.filter(j=>E(j).urgent||c.alerts.some(p=>p.source===j.id)),unassisted=urgent.filter(j=>!E(j).mentor)
 const answers=c.state.answers.filter(v=>a.some(j=>v.id===j.id)),j=chosen(c)
 return pair(u.plot(28,'入社後のギャップと定着',divergence(diffRows,'pt')+table(['項目','対象','全掲載'],keys.map(([k,fn])=>[u.link(k,a.filter(fn)),R(a,fn),R(ref,fn)])),'同じ検索範囲の全掲載との差。左は低い割合、右は高い割合です。各求人1件の配属例に基づきます。',[['項目','差（pt）'],...diffRows]),
 box('緊急案件への配属',tiles([['緊急の配属例',fmt(urgent.length,'件'),'過去例・サイト内警報'],['メンター不在',fmt(unassisted.length,'件'),'緊急のうち'],['希望外配属',R(urgent,j=>!E(j).desired),'緊急のうち']])+tools(u.link('緊急配属',urgent,'緊急の求人'),u.link('メンター未配置',unassisted,'要フォロー'))+note('緊急度は人手の必要性を表します。開発の炎上判定とは別に集計します。')))+
 box('配属後アンケート',choose(c)+`<form id="lc-survey" class="lc-form">${['配属は希望と一致','研修が役立った','相談相手がいる'].map((k,i)=>`<label>${k}<select name="a${i}"><option>はい</option><option>いいえ</option><option>未確認</option></select></label>`).join('')}<button class="primary">回答を記録</button></form>`+
 note('対象は '+h(j.id)+'。匿名の練習用回答はこのブラウザだけに保存し、上のサンプル集計とは分けます。')+
 (answers.length?table(['求人','希望一致','研修効果','相談相手','管理'],answers.map(v=>[h(v.id),...v.options.map(h),go('erase','削除',v.uid)])):empty('この範囲の回答はまだありません。')))
}
function paths(c,u){
 const a=c.rows,j=chosen(c),x=E(j),grad=!c.state.compare&&c.q.track==='grad',from=grad?j=>E(j).major:j=>E(j).previous,to=j=>j.role
 const stalled=a.filter(j=>E(j).stalled)
 const counts=get=>[['出発点','職種','求人'],...ranking(a,get).flatMap(([k,l])=>ranking(l,to).map(([t,b])=>[k,t,b.length]))]
 return u.plot(12,(grad?'専攻':'前職')+'からIT職種への経路',flow(a,from,to,u),'帯の太さは受入例の件数。上位8区分を表示します。比較表示では前職例を使用します。',counts(from))+
 u.plot(22,'入社から5年後までの担当例',choose(c)+timeline(['初回','半年','1年','3年','5年'].map((t,i)=>[t,x.path[i],[j.starter,j.basics,skill(j)+'の活用','資格候補　'+(required(j).join('、')||'求人票で指定なし'),'育成担当への希望を確認'][i]]))+tools(u.link('同じ職務が続く例',stalled,'3年以上同じ業務が続く例 '+fmt(stalled.length,'件')),go('tab','学習計画を考える',12)),'選択した求人の想定例。異動・昇進の確約や評価ではありません。同じ業務の継続時は本人の希望を確認します。',[['初期','半年','1年','3年','5年'],x.path],1,[j])+
 u.plot(23,'技術から広がる職種',flow(a,skill,to,u,true),'左は主な技術、右は募集職種。件数が多い組み合わせほど太い線で表示します。',counts(skill))
}
function fit(c,u){
 const a=c.rows,s=c.state,p=c.personal,skills=[...new Set([...s.skills,...(s.letter?languageSearch('',s.letter).map(x=>x.name):ranking(a,j=>tech(j,'language')).slice(0,12).map(x=>x[0]))])]
 const sim=simulation(c,[...s.skills,...s.certs,...s.languages])
 const g=ranking(a,sim.needs).slice(0,16)
 const csv=g.map(([k,l])=>[k,l.length,sim.base.has(key(k))?'登録あり':'未登録',sim.after.has(key(k))?'一致':'未登録',top(l,j=>j.role,2)])
 const labels=['項目','必要な求人','登録済み','取得後','主な職種']
 const saved=s.saved.map(id=>a.find(j=>j.id===id)).filter(Boolean),j=chosen(c)
 return box('スキル習得で増える求人',note((p.demo?'体験用プロフィール':'マイページの登録内容')+'　'+h([...sim.record.tech.values()].map(x=>x.name).join('・')||'技術未登録'))+
 lettersBar(s.letter||'','data-lc-letter').replace('すべて','上位')+chips(s,'skills',skills)+brief('ライセンス・語学も追加',chips(s,'certs',Object.values(credential))+chips(s,'languages',ranking(a,j=>tech(j,'spoken')).map(x=>x[0])))+
 effect(c,u,[...s.skills,...s.certs,...s.languages],'学習後の条件一致')+tools(go('clearSkills','仮の習得条件をクリア'),go('tab','職業訓練の効果',12)))+
 u.plot(29,'保有スキル・ライセンスと求人条件',table(labels,csv.map(([k,v,b,d,r],i)=>[h(k),u.link(k,g[i][1],n(v)+'件'),badge(b),d==='一致'?'<strong class="lc-ok">一致</strong>':'未登録',h(r)])),'必須の記載が多い上位16項目。資格は期限切れを除外。選択した内容はマイページに書き込みません。',[labels,...csv])+
 box('気になる求人の比較',choose(c)+tools(go('saveJob',s.saved.includes(j.id)?'比較から外す':'比較に追加',j.id),go('clearJobs','比較をクリア'))+
 table(['求人','企業','不足する項目','経験条件','勤務','提示年収','研修','確認'],[j,...saved.filter(v=>v!==j)].map(v=>[u.link(v.title,[v],v.id),jump(co(c,v.company),v.company),h(sim.missing(v).join('、')||'なし'),E(v).conflict?'経験必須の併記あり':v.industryRule==='required'?'同業界経験必須':'職種不問',h(v.shift),v.salary+'万円',h(v.training),go('review','準備へ',v.id)]))+note('先頭は選択中の求人です。比較に追加したうち、現在の検索条件に合う求人を並べます。'))
}
export const panels=[null,overview,employers,places,industries,roles,sectors,products,placement,stages,technology,licenses,education,training,selection,compensation,commute,agencies,retention,paths,fit]

