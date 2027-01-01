import {sampleMarkets,inMarket} from './stock-markets.js'
import {roles,industryFor,credential} from './job-facts.js'
import {mix,byId} from './sample-seed.js'
import {dateAt,endOf,snapshot,filterBase,skillById} from './model.js'
import {labelsFor,categories} from './skill-catalog.js'
import {spokenFor,spokenNames,entryRoll} from './spoken.js'
import {projectPhases} from './process-model.js'
import {metrics as m,summary,ranking,unique,avg,total,ratio,growth,loadRisk,isGrad} from './atlas-model.js'
import {staffing} from './status-model.js'
export const code=i=>'C'+String(i).padStart(3,'0')
export const orgId=id=>1+Math.floor((byId({id})-1)/4)*4
export const corp=(data,id)=>{
 const k=byId({id}),root=orgId(id),name=data.name('company',id),group=data.name('company',code(root)).replace('株式会社','')+'グループ'
 const employees=120+mix(k*11)%12700
 const markets=data.companyDirectory?.linked.get(id)?.markets??sampleMarkets(k),listed=inMarket(markets,'上場')
 return {name,id,k,root,group,employees,listed,markets,sector:industryFor({company:id}),english:'Sample IT '+id+' Ltd.',former:'旧'+name.replace('株式会社','')+'開発',number:'SAMPLE-'+String(k).padStart(13,'0'),ticker:listed?'S'+(1000+k):(markets.length?'非上場':'未設定'),scale:employees<1000?'1,000人未満':employees<5000?'1,000〜4,999人':'5,000人以上',it:Math.round(employees*(.08+mix(k)%36/100))}
}
export const division=j=>['業務システム事業部','デジタルサービス事業部','IT基盤事業部','技術研究事業部','製品開発事業部','デジタルサービス事業部','IT基盤事業部','品質保証事業部'][roles.indexOf(j.role)]
export const building=j=>j.site.includes('工場')?'工場':['本社','支店','営業所','研究所','開発センター'][mix(+j.city+byId({id:j.company}))%5]
export const product=j=>j.role==='モバイル'?'スマートフォンアプリ':j.role==='社内SE'&&byId(j)%3===0?'社内ITインフラ':m(j).type==='クラウド移行'?'クラウド基盤':j.role==='フロントエンド'&&byId(j)%3===0?'Webサービス':m(j).target
export const project=j=>m(j).project+'-'+j.dept
export const projects=a=>[...new Map(a.map(j=>[project(j),j])).values()]
export const phases='企画 技術調査 要件定義 基本設計 詳細設計 製造・プログラミング 単体テスト 結合テスト 総合テスト 受入テスト 評価・検証 導入・移行 環境構築 運用・保守 監視 障害対応 ヘルプデスク 仕様書・手順書作成 品質管理 プロジェクト管理'.split(' ')
// Split the existing eight work estimates. Preserve the full 1,000-unit allocation.
const assignments=new WeakMap()
export function distribution(j){
 if(assignments.has(j))return assignments.get(j)
 const v=Array(20).fill(0),program=!['インフラ','QA・テスト','社内SE'].includes(j.role)||byId(j)%4===0
 const pieces=[[0,1,2,19],[3,17],[4,17],program?[5,12]:[12],[6,10],[7,8,9,18],[11],[13,14,15,16]]
 projectPhases(j).forEach((x,i)=>{
  const targets=pieces[i],weights=targets.map(t=>1+mix(byId(j)+t*911)%9+(t===5?35:0))
  const sum=total(weights,x=>x)
  let left=x
  targets.forEach((t,index)=>{const val=index===targets.length-1?left:Math.floor(x*weights[index]/sum);v[t]+=val;left-=val})
 })
 assignments.set(j,v);return v
}
export const mainStages=j=>distribution(j).map((x,i)=>[phases[i],x]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0])
export const fixture=(j,i,n=100)=>mix(byId(j)*317+i)%n
export const siteKey=j=>mix(+j.city+byId({id:j.company})*131+Number(j.siteId.at(-1)))
export const venue=(j,n)=>mix(siteKey(j)+n)%100
export const shiftFacts=j=>({
 '日勤のみ':j.shift==='日勤','夜勤なし':j.shift==='日勤','交替勤務なし':['日勤','夜勤あり'].includes(j.shift),
 '転勤なし':j.transfer==='なし','転居不要':j.transfer==='なし'&&fixture(j,13)<88,'出張なし':fixture(j,14)<65,
 'リモートワーク':j.work!=='出社','自動車通勤':venue(j,1)<78,'原付50cc通勤':venue(j,2)<66,'原付二種通勤':venue(j,2)<72,
 '自動二輪通勤':venue(j,3)<65,'自転車通勤':venue(j,4)<80,'公共交通機関':!['自動車','通勤不要'].includes(m(j).transit),
 '駐車場':m(j).benefits.駐車場,'駐輪場':m(j).benefits.駐輪場,'送迎バス':m(j).benefits.通勤バス,
 '育児支援':m(j).benefits['産休・育休制度'],'教育研修制度':m(j).benefits.教育研修制度,'資格取得支援':m(j).benefits.資格取得支援,
 '未経験歓迎':j.minYears===0,'フリーランス受入':m(j).free,'紹介予定派遣':j.contract==='派遣社員'&&fixture(j,15)<22,
 '休日出勤':fixture(j,23)<20,'オンコール対応':fixture(j,24)<18,'土日祝休み':m(j).days.includes('土日祝休み'),
 'フレックス':m(j).time==='フレックス','国内出張':fixture(j,14)>=65,'海外出張':fixture(j,14)>=94
})
const extra={
 library:['ライブラリ','NumPy pandas jQuery OpenCV Redux'],sql:['SQL関連技術','PL/SQL T-SQL SQL性能改善 DDL'],
 webserver:['Webサーバー','Nginx Apache IIS'],appserver:['アプリケーションサーバー','Tomcat WildFly WebLogic'],
 infra:['インフラ','DNS DHCP 負荷分散 IaC'],cloud:['クラウド','AWS Azure GCP'],test:['テストツール','JUnit Selenium Playwright pytest'],
 erp:['ERP・SAP','SAP Oracle-ERP Dynamics365'],rpa:['RPA','UiPath WinActor Power-Automate'],low:['ノーコード・ローコード','kintone Power-Apps Mendix'],
 cad:['CAD・CAE','CATIA NX ANSYS'],car:['組込み・車載開発ツール','AUTOSAR MATLAB Simulink CANoe'],plc:['PLC・FA関連ツール','GX-Works TIA-Portal Sysmac-Studio'],
 bi:['データ分析・BIツール','Power-BI Tableau Looker'],ml:['AI・機械学習関連技術','PyTorch TensorFlow scikit-learn'],
 domain:['業界専門知識',''],spoken:['語学','']
}
export const genres=[...categories.map(x=>x.slice(0,2)),...Object.entries(extra).map(([k,v])=>[k,v[0]])]
export function tech(j,key){
 if(key==='domain')return [m(j).user]
 if(key==='spoken')return spokenFor(j).map(x=>spokenNames[x.id]).filter(Boolean)
 if(!extra[key])return labelsFor(j)[key]||[]
 const salt=Object.keys(extra).indexOf(key)*29
 if(fixture(j,201+salt)>=(['car','cad','plc'].includes(key)?j.role==='組み込み'?82:7:35))return []
 const list=extra[key][1].split(' ')
 return [list[fixture(j,219+salt,list.length)]]
}
export const primary=j=>skillById[j.primarySkill]?.name
export const req=(j,k)=>primary(j)===k||fixture(j,k.length+912)<54
export const deploy=(j,k)=>primary(j)===k||fixture(j,k.length+721)<74
export const reasons='大型プロジェクト受注 新規事業開始 事業拡大 新工場稼働 欠員補充 退職者発生 契約終了 納期の前倒し プロジェクト遅延 特定技術者不足 教育担当者不足 給与条件の不一致 案件単価の不一致 勤務地による採用困難 夜勤・交替勤務による採用困難'.split(' ')
export const cause=j=>!m(j).raise?reasons[4+fixture(j,33,3)]:reasons[fixture(j,32,reasons.length)]
export const issue=['問題なし','軽微な問題','注意が必要','複数の問題発生','重大な問題発生','超特大炎上警報']
export const incident=(c,j)=>{
 const post=c.live?.get(j.id)
 if(post?.alert?.incident!=null)return post.alert.incident
 const x=c.risk(j).months.at(-1)
 return x==null?null:x===0?0:x===1?1+fixture(j,91,3):4+fixture(j,91,2)
}
export const priority=(c,j)=>{const a=c.live?.get(j.id)?.alert;return a?Math.max(a.dispatch.level,a.free.level):0}
export function profileOf(a){
 const s=staffing(a)
 return {...s,lack:s.need?s.open/s.need*100:null,rate:s.need?s.filled/s.need*100:null}
}
export const stamp=(c,month)=>dateAt(endOf(c.month,month)).slice(0,7)
export const joinKind=j=>isGrad(j)?'新卒':entryRoll(j,1,10)?'中途':'未確認'
export const accepted=j=>Math.min(j.assigned,fixture(j,624,3))
export const hires=a=>total(a,accepted)
export function indicators(a,month,risk){
 const s=summary(a,month,risk),amount=f=>total(a.filter(f),j=>j.seats)
 return {...s,projects:projects(a).length,permanent:amount(j=>j.contract==='正社員'),fixed:amount(j=>j.contract==='契約社員'),agency:amount(j=>j.contract==='派遣社員'),freelance:amount(j=>m(j).free),gap:profileOf(a).open,shortage:profileOf(a).lack,
 hourly:s.monthly==null?null:s.monthly*10000/160,leave:avg(a,j=>m(j).leave),night:ratio(a,j=>j.shift==='夜勤あり'),shift:ratio(a,j=>j.shift==='交替勤務'),
 newHires:hires(a.filter(j=>!j.minYears)),gradHires:hires(a.filter(j=>joinKind(j)==='新卒')),midHires:hires(a.filter(j=>joinKind(j)==='中途')),
 cert:ratio(a,j=>m(j).benefits.資格取得支援),renew:ratio(a,j=>m(j).renewed),exit:avg(a,j=>m(j).turnover),
 internal:ratio(a,j=>m(j).path==='自社内開発'),external:ratio(a,j=>!['自社内開発','未確認'].includes(m(j).path))}
}
export function trend(c){
 if(c.stats)return c.stats
 const {rows:a,prev:b,year:y,month}=c,ids=new Set(b.map(j=>j.id)),kept=a.filter(j=>ids.has(j.id)).length
 return c.stats={s:{...indicators(a,month,c.risk),added:a.length-kept,lost:b.length-kept,mom:growth(a.length,b.length),yoy:growth(a.length,y.length),growth:growth(a.length,c.series.at(-4).length)},p:indicators(b,stamp(c,-1)),y:indicators(y,stamp(c,-12))}
}
export function matches(c,q){
 const {data}=c
 const org=new Map(data.companies.map(x=>[x.id,corp(data,x.id)]))
 const selection=q?.directory?new Set(q.directory.ids):null
 const checks=Object.entries(q||{}).filter(([,x])=>Array.isArray(x)?x.length:x!=='')
 if(!checks.length)return ()=>true
 return j=>checks.every(([k,v])=>{
  if(k==='checks')return v.every(x=>shiftFacts(j)[x])
  if(k==='mins')return m(j).minutes<=+v
  if(k==='ot')return j.overtime!=null&&j.overtime<=+v
  if(k==='holidays')return m(j).holiday>=+v
  if(k==='salary')return j.salary>=+v
  if(k==='unit')return m(j).unit>=+v
  if(k==='years')return j.minYears<=+v
  if(k==='gap')return profileOf([j]).lack>=+v
  if(k==='phase')return mainStages(j).includes(v)
  if(k==='cert')return j.must.includes(v)||j.nice.includes(v)
  if(k==='tag')return tech(j,q.genre||'language').includes(v)
  if(k==='genre')return true
  if(k==='hot')return priority(c,j)>=+v
  if(k==='incident')return (incident(c,j)??-1)>=+v
  if(k==='project')return project(j)===v
  if(k==='directory')return selection.has(j.company)
  if(k==='listed')return inMarket(org.get(j.company).markets,v)
  if(k==='keyword')return [org.get(j.company).name,j.title,j.site,j.task,j.dept,j.id,division(j),product(j)].join(' ').normalize('NFKC').toLowerCase().includes(v.normalize('NFKC').toLowerCase())
  const x=({building,division,product,field:j=>m(j).field,path:j=>m(j).path,user:j=>m(j).user})[k]?.(j)??org.get(j.company)[k]??j[k]
  return x===v
 })
}
export function makeContext(data,f,month,index,q,posts){
 const risk=loadRisk(month),live=new Map(posts.filter(p=>p.source&&p.alert).map(p=>[p.source,p]))
 const ctx={data,month,risk,f,live,q,day:endOf(month),enrich:index.enrich}
 const test=matches(ctx,q),result=index.query(f,month,test),rows=result.rows
 const company=f.company?corp(data,f.company):null
 const filtered=filterBase(data,{...f,role:''}).filter(j=>(!f.role||j.role===f.role)&&(!f.siteId||index.enrich(j).siteId===f.siteId)&&(!f.dept||index.enrich(j).dept===f.dept))
 const previous=offset=>snapshot(filtered,endOf(month,offset),f).map(index.enrich).filter(test)
 const series=Array.from({length:12},(_,i)=>i===11?rows:previous(i-11))
 const national=snapshot(data.postings,ctx.day,{}).map(index.enrich)
 const name=[company?.name||(f.companyScope?'対象企業 '+f.companyScope.ids.length+'社':q.directory||q.listed?'絞り込み対象企業':'登録企業全体'),f.city?data.name('city',f.city):f.pref?data.name('pref',f.pref):'',f.siteId?result.sites.get(f.siteId)?.site:'',f.dept].filter(Boolean).join(' ／ ')
 const ids=new Set(rows.map(j=>j.id))
 const alerts=posts.filter(p=>p.alert&&(p.source?ids.has(p.source):(!company||company.name===p.client)&&(!f.companyScope||f.companyScope.ids.some(id=>data.name('company',id)===p.client))&&(!f.siteId||p.terms.site===result.sites.get(f.siteId)?.site)&&(!f.dept||p.terms.dept===f.dept)&&(!f.pref||rows.some(j=>p.terms.city.includes(data.name('city',j.city))))))
 const source={companyId:f.company,siteId:f.siteId,department:f.dept,project:q.project,period:month,asOf:dateAt(ctx.day),updated:'2026-12-20 18:30 JST',scope:'所有者限定',type:'サンプルデータ',confidence:'試算',source:'架空の求人・企業申告・模擬アンケート',total:rows.length}
 return {...ctx,name,company,rows,result,alerts,source,series,prev:series.at(-2),year:previous(-12),national,history:series.map((list,i)=>({date:dateAt(endOf(month,i-11)),count:list.length}))}
}

export function profileForComparison(data,w,registered){
 const mine=w?.people?.find(p=>p.mine)
 if(!mine&&!registered){
   if(w?.people?.length)return {...w.people[0],demo:true}
   return {demo:true,name:'照合体験用プロフィール',area:'豊田市、刈谷市、名古屋市',role:'インフラ',day:'必須',max:60,stay:'必須',salary:400,ot:20,
    skills:[{name:'Linux',level:3,months:36},{name:'C#',level:2,months:12},{name:'Oracle',level:2,months:8},{name:'Excel VBA',level:2,months:8}],
    certs:'ITパスポート',history:[{start:'2023-01-01',end:'2024-12-31',role:'インフラ',tech:'Linux、Oracle'}]}
 }
 const p={name:registered?.displayName,skills:[],certs:'',history:[],...mine,mine:true}
 const area=registered?.city?data.name('city',registered.city):registered?.pref?data.name('pref',registered.pref):''
 return {...p,desired:registered?.role||p.desired,area:p.area||area,preference:registered?.skill?data.name('skill',registered.skill):'',contractPreference:registered?.contract||''}
}
