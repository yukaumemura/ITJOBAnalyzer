import {ageReport} from './entry-age-model.js'
import {locationName} from './finder-model.js'
import {languageById} from './programming-languages.js'
import {snapshot,filterBase,dateAt,endOf} from './model.js'
import {credential} from './job-facts.js'
import {trackMatch} from './entry-model.js'
import {metrics as m,avg,unique,ratio,total,childcare,loadRisk} from './atlas-model.js'
import {primary,fixture as f,shiftFacts,tech,profileForComparison} from './firm-model.js'
import {key,career} from './gap-model.js'
import {currentLicenses,split} from './work-model.js'

export const tabs=['総合ステータス','参入しやすい企業','参入しやすいエリア','参入しやすい業界','参入しやすい職種','参入しやすい開発分野','開発製品・システム分析','初期配属・担当業務','開発工程分析','ITスキル・開発環境','ライセンス・語学','学歴・専攻・学習経験','教育研修・育成体制','選考・応募条件','給与・待遇・昇給','労働環境・通勤条件','派遣・SES・配属分析','定着・離職・注意事項','キャリアパス・将来性','マイページ照合・比較']
export const plots=[null,...'レーダーチャート 横棒グラフ 縦棒グラフ 積み上げ棒グラフ 100％積み上げ棒グラフ 折れ線グラフ 面グラフ 円グラフ ドーナツグラフ ツリーマップ ヒートマップ サンキーダイアグラム サンバーストチャート ファネルチャート ウォーターフォールチャート 箱ひげ図 ヒストグラム バブルチャート パレート図 ゲージチャート ガントチャート ロードマップ ネットワーク図 地域別求人マップ 等時間圏地図 カレンダーヒートマップ ダンベルチャート 発散棒グラフ スキルマトリックス スモールマルチプル'.split(' ').map((t,i)=>[t,[2,2,4,1,4,1,1,8,9,6,10,19,7,1,16,15,12,5,10,13,13,19,19,3,3,14,5,18,20,2][i]])]
export const features='参入機会の比較 求人条件の矛盾チェック 初期配属の移り変わり キャリアチェンジ経路 スキル習得による求人増加 派遣元の育成力 勤務条件を維持できる求人 未経験受入マップ 教育担当者の不足 研修と配属の一致 職業訓練の効果 資格取得の効果 プログラミング実施率 配属後アンケート 入社後のギャップ 技術の属人化 緊急案件への配属 面接準備支援 キャリア停滞の確認 人事・営業の育成計画'.split(' ').map((t,i)=>[t,[2,14,8,19,20,17,16,3,13,13,12,11,9,18,18,10,18,14,19,13][i]])
export const courses={'Web開発':['TypeScript','JavaScript','HTML','CSS','React'],'組み込み':['C','C++','Linux'],'業務アプリ':['C#','Oracle','SQL','Excel VBA'],'クラウド運用':['AWS','Linux','Python'],'データ分析':['Python','SQL','Excel']}
export const defaults=()=>({tab:1,compare:false,filters:{},page:0,sort:'件数順',axis:'掲載企業',focus:'',sector:'',tech:'language',licenseField:'',layer:'0',mode:'5',limit:'60',point:null,origin:'',pick:'',metric:'提示年収',course:'Web開発',skills:[],certs:[],languages:[],conditions:['日勤のみ','交替勤務なし','転居不要','原付50cc通勤','片道60分以内'],group:'企業',map:'受入分布',phase:'',plans:[],answers:[],saved:[],practice:[]})
const schools=['学歴不問','高卒以上','専門・短大以上','大卒以上','大学院卒']
const majors=['専攻不問','文系可','理工系','情報系']
const learn=['学習不問','独学可','授業・研究','職業訓練','スクール','作品あり']
const past=['製造・検査','事務・経理','営業・販売','物流','接客','運用・保守','ヘルプデスク','他職種']
const first=['開発補助','テスト・評価','運用・監視','ヘルプデスク','資料作成','研修・待機','非IT業務']
const pay=['同額支給','減額あり','未確認']
const cache=new WeakMap()
export const trained=j=>!!j.training&&!['未確認','なし'].includes(j.training)
export const aid=j=>m(j).benefits.資格取得支援
export const skill=j=>languageById.get(j.practiceLanguage)?.name||primary(j)||j.basics
export const required=j=>j.must.map(k=>credential[k])
export function entry(j){
 if(cache.has(j))return cache.get(j)
 const r=(k,n=100)=>f(j,5100+k,n),one=(k,list)=>list[r(k,list.length)]
 const train=trained(j),weeks=train?(j.training.includes('2週間')?2:j.training.includes('3か月')?13:4):0,mentor=r(2)<(train?81:34),matching=train&&r(3)<78
 const start=r(4)<35?'開発補助':one(5,first),program=start==='開発補助'?r(6,5):r(7)<52?3+r(8,34):null
 const stalled=program===null&&r(9)<65
 const path=[start,...[6,12,36,60].map(t=>program!=null&&program<=t?t>=36?j.role+'・設計':j.role+'・実装':stalled?start:t>=36?'運用設計・リーダー':t>=12?'品質管理':start)]
 const drop=r(10),writing=r(11)<44,portfolio=r(12)<23,requireTech=r(13)<48||portfolio
 const study=requireTech?one(14,learn.slice(1)):learn[0],previous=one(15,past),school=one(16,schools),major=one(17,majors)
 const practical=j.industryRule==='open'&&j.minYears===0&&r(18)<76
 const conflict=j.minYears===0&&r(19)<7
 const staff=r(20,5),trainees=1+r(21,16)
 const result={weeks,mentor,matching,program,path,stalled,writing,portfolio,requireTech,study,previous,school,major,practical,conflict,staff,trainees,
  before:train&&r(22)<37,ojt:r(23)<71,paid:train?one(24,pay):'研修未確認',team:r(25)<70,shift:r(26)<24,
  wait:r(27)<61?0:r(28,47)+1,desired:!['非IT業務','研修・待機'].includes(start)&&r(29)<84,independent:1+r(30,18),
  retention1:drop>=13,retention3:drop>=28,early:drop<5,satisfaction:train?55+r(31,46):null,
  initial:Math.round(j.salary*10/14)/10,intern:r(32)<43,second:r(33)<47,alumni:r(34)<51,blank:r(35)<40,
  change:r(36)<60,development:r(37)<68,contractPay:r(38)<78,monthly:r(39)<62,bonus:r(40,6)*1000,
  reassign:r(41)<39,raise:1+r(42,8),urgent:r(43)<9,spoken:r(44)<19?tech(j,'spoken')[0]||'':'',
  cohort:one(49,['2027年卒','2028年卒','両年度対象']),support:r(45)<61,group:r(46)<70,weekday:r(47)<84,studyHours:requireTech?40+r(48,10)*20:0}
 cache.set(j,result)
 return result
}
export const conditions=['日勤のみ','夜勤なし','交替勤務なし','転勤なし','転居不要','原付50cc通勤','自動車通勤','公共交通機関','土日祝休み','駐車場','駐輪場','送迎バス','片道30分以内','片道60分以内','片道90分以内']
export const check=(j,k)=>k.startsWith('片道')?m(j).minutes<=parseInt(k.slice(2)):shiftFacts(j)[k]
export const extra=[
 ['採用区分',{'第二新卒':(j,x)=>x.second,'既卒':(j,x)=>x.alumni,'インターンあり':(j,x)=>x.intern,'通年入社':(j,x)=>x.monthly}],
 ['未経験区分',{'完全未経験':(j,x)=>x.practical&&!x.requireTech&&!x.conflict&&!j.must.length,'IT業界未経験':j=>j.industryRule==='open','職種未経験':j=>j.minYears===0,'開発未経験':(j,x)=>x.development,'実務未経験':(j,x)=>x.practical,'使用技術未経験':(j,x)=>!x.requireTech,'ブランクあり':(j,x)=>x.blank,'第二新卒':(j,x)=>x.second,'キャリアチェンジ':(j,x)=>x.change}],
 ['学歴',schools,'school'],['専攻',majors,'major'],['学習経験',learn,'study'],['前職の受入例',past,'previous'],['初期配属',first,x=>x.path[0]],
 ['プログラミング',{'初月から':(j,x)=>x.program!=null&&x.program<=1,'1年以内':(j,x)=>x.program!=null&&x.program<=12,'実装記録なし':(j,x)=>x.program==null}],
 ['教育研修',{'研修あり':trained,'入社前研修':(j,x)=>x.before,'集合研修':(j,x)=>x.group&&trained(j),'メンターあり':(j,x)=>x.mentor,'OJTあり':(j,x)=>x.ojt}],
 ['研修中の待遇',pay,'paid'],['資格取得',{'取得支援あり':aid,'必須ライセンスなし':j=>!j.must.length}],
 ['配属条件',{'希望職種':(j,x)=>x.desired,'チーム配属':(j,x)=>x.team,'社内勤務':j=>m(j).path==='自社内開発'}],
 ['派遣条件',{'派遣':j=>m(j).path==='派遣','SES':j=>m(j).path==='SES','待機中の給与あり':(j,x)=>x.contractPay&&['派遣','SES'].includes(m(j).path)}],
 ['選考条件',{'筆記なし':(j,x)=>!x.writing,'作品不要':(j,x)=>!x.portfolio,'要確認条件あり':(j,x)=>x.conflict||j.industryRule==='unknown'}],
 ['経験条件',{'業界・職種とも不問':j=>j.industryRule==='open'&&!j.minYears,'同業界が必須':j=>j.industryRule==='required','必須技術なし':(j,x)=>!x.requireTech}],
 ['新卒の募集年度',{'2027年卒':(j,x)=>j.graduate&&x.cohort!=='2028年卒','2028年卒':(j,x)=>j.graduate&&x.cohort!=='2027年卒'}],
 ['キャリア',{'3年以内に設計':(j,x)=>x.path[3].includes('・設計'),'配属変更例あり':(j,x)=>x.reassign,'再教育あり':(j,x)=>x.support}]
]
export const options=i=>Array.isArray(extra[i][1])?extra[i][1]:Object.keys(extra[i][1])
export function matches(j,filters){
 return Object.entries(filters).every(([i,k])=>{
   const [,set,get]=extra[i],x=entry(j)
   return get?(typeof get==='function'?get(x):x[get])===k:set[k](j,x)
 })
}
export function splitTracks(list,q,s){
 const all=!q.sector&&!Object.keys(s.filters).length?list:list.filter(j=>(!q.sector||j.industry===q.sector)&&matches(j,s.filters))
 const mid=all.filter(j=>trackMatch(j,'mid',q.mode)),grad=all.filter(j=>j.graduate)
 const rows=s.compare?all.filter(j=>j.graduate||trackMatch(j,'mid',q.mode)):q.track==='grad'?grad:mid
 return {rows,all,mid,grad}
}
export function model(data,input,s,evidence,enrich){
 const {month,filters,q,day,source}=input,all=filterBase(data,filters)
 const series=[-12,-5,-4,-3,-2,-1,0].map(i=>{
   const d=endOf(month,i),list=i===0?source:snapshot(all,d,filters).map(enrich)
   const a=splitTracks(list,q,s)
   return {...a,date:dateAt(d).slice(0,7),day:d,seats:total(a.rows,j=>j.seats)}
 })
 const recent=series.at(-1),history=[]
 const collect=track=>evidence.query(month,filters,{...q,track,extra:j=>matches(enrich(j),s.filters),record:(j,counts)=>history.push({j:enrich(j),track,counts})})
 const outcome=collect(q.track)
 let cohorts=null
 if(s.compare){
  const other=collect(q.track==='grad'?'mid':'grad')
  cohorts=q.track==='grad'?ageReport(outcome,other):ageReport(other,outcome)
 }
 const steps=[0,1,2,3].map(i=>total(history,r=>r.counts[i]))
 const assigned=total(history,r=>Math.min(r.counts[3],r.j.assigned))
 const name=filters.more?.locations?.map(id=>locationName(data,id)).join('、')||[data.name('pref',filters.pref),data.name('city',filters.city)].filter(Boolean).join('')||'全国'
 return {data,month,day,q,filters,series,...recent,name:name+'  /  '+(s.compare?'新卒・中途比較':q.track==='grad'?'新卒':'中途'),region:{city:filters.city},last:series[0].rows,history,steps,assigned,outcome,cohorts,state:s,
   personal:profileForComparison(data),today:dateAt(day),alerts:[],risk:loadRisk(month),
   source:{source:'架空の求人・企業申告・配属例',asOf:dateAt(day),updated:dateAt(day),period:month,scope:'試作・非公開',confidence:'サンプルデータ'}}
}
export function metrics({rows:a,date,day}){
 const t=a.filter(trained),salaries=a.map(j=>j.salary).sort((a,b)=>a-b),i=a.length/2
 const R=fn=>ratio(a,j=>fn(entry(j),j)),A=fn=>avg(a,j=>fn(entry(j),j))
 return [
  ['未経験歓迎求人',a.length,'件'],['募集人数',total(a,j=>j.seats),'人'],['掲載企業',unique(a,j=>j.company),'社'],['事業所',unique(a,j=>j.siteId),'拠点'],
  ['完全未経験可',R((x,j)=>extra[1][1].完全未経験(j,x)),'%'],['IT業界未経験可',R((x,j)=>j.industryRule==='open'),'%'],['職種未経験可',R((x,j)=>j.minYears===0),'%'],['実務経験不問',R(x=>x.practical),'%'],
  ['当月の新規掲載',a.filter(j=>dateAt(j.from).startsWith(date)).length,'件'],['入社前研修',R(x=>x.before),'%'],['入社後研修',ratio(a,trained),'%'],['研修期間',avg(t,j=>entry(j).weeks),'週'],
  ['OJTあり',R(x=>x.ojt),'%'],['メンターあり',R(x=>x.mentor),'%'],['資格取得支援',ratio(a,aid),'%'],['研修中の給与維持',ratio(t,j=>entry(j).paid==='同額支給'),'%'],
  ['希望職種への配属',R(x=>x.desired),'%'],['教育満足度',avg(t,j=>entry(j).satisfaction),'点'],['独り立ちまで',A(x=>x.independent),'か月'],['平均初任給の目安',A(x=>x.initial),'万円'],
  ['平均提示年収',A((x,j)=>j.salary),'万円'],['年収下限の中央値',a.length?(salaries[Math.floor(i)]+salaries[Math.ceil(i)-1])/2:null,'万円'],['平均残業',A((x,j)=>j.overtime),'時間'],['年間休日',A((x,j)=>m(j).holiday),'日'],
  ['日勤',R((x,j)=>j.shift==='日勤'),'%'],['転勤なし',R((x,j)=>j.transfer==='なし'),'%'],['リモート可',R((x,j)=>j.work!=='出社'),'%'],['育児支援満足度',childcare(a,date),'%'],
  ['1年定着',R(x=>x.retention1),'%'],['3年定着',R(x=>x.retention3),'%'],['試用期間中の退職',R(x=>x.early),'%'],['平均待機期間',A(x=>x.wait),'日']
 ]
}
export function simulation(c,plus=[]){
 const p=c.personal,record=career(p,c.today)
 const base=new Set([...record.tech.keys(),...split(currentLicenses(p,c.today)).map(key)])
 const after=new Set([...base,...plus.map(key)])
 const needs=j=>[...new Set([...(entry(j).requireTech?[skill(j)]:[]),...required(j),entry(j).spoken].filter(Boolean))]
 const missing=(j,set=after)=>needs(j).filter(x=>!set.has(key(x)))
 const pass=(j,set)=>!missing(j,set).length&&!entry(j).conflict
 const before=c.rows.filter(j=>pass(j,base)),added=c.rows.filter(j=>!pass(j,base)&&pass(j,after))
 return {record,base,after,needs,missing,before,added}
}
