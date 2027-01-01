import {inLocations} from './wards.js'
import {dateAt,endOf,filterBase,snapshot,rates,roles,group} from './model.js'
import {mix,byId} from './sample-seed.js'
import {details,mainPhases} from './advanced.js'
import {credential} from './job-facts.js'
import {entryRoll} from './spoken.js'
import {labelsFor} from './skill-catalog.js'
import {projectRecord,period} from './dashboard-model.js'
import {survey} from './company-insights.js'

export const industries='自動車・輸送機器 航空宇宙 機械・FA機器 電気・電子機器 半導体 精密機器 鉄鋼・金属 化学・素材 食品製造 医薬品 IT・情報通信 通信キャリア SIer Webサービス SaaS ゲーム・エンターテインメント 銀行・金融 証券・保険 小売・流通 ECサイト 物流・運輸 鉄道・航空 医療・福祉 官公庁・自治体 教育・研究機関 建設・不動産 電力・ガス・水道 農林水産業 飲食・外食 観光・宿泊 人材派遣・人材紹介 その他 業界不明'.split(' ')
export const fields='Webシステム開発 Webサイト制作 フロントエンド開発 バックエンド開発 フルスタック開発 業務系システム開発 基幹システム開発 組込み・制御系開発 車載ソフトウェア 半導体ソフトウェア スマートフォンアプリ開発 ゲーム開発 AI・機械学習 生成AI データサイエンス データ分析 データエンジニアリング IoT ロボット制御 ネットワーク サーバー クラウド データベース サイバーセキュリティ インフラ設計・構築 運用・保守・監視 テスト・評価・検証 品質保証 社内SE ヘルプデスク キッティング ERP・SAP RPA・業務自動化 ノーコード・ローコード CAD・CAE関連開発 GIS・地理情報システム ITコンサルタント PM・PMO DX推進 IT事務・開発補助'.split(' ')
export const systems='生産管理システム 在庫管理システム 品質管理システム 販売管理システム 購買管理システム 受発注システム 物流管理システム 倉庫管理システム 配送管理システム 勤怠管理システム 人事給与システム 会計システム 顧客管理システム 基幹システム 工場設備監視システム 車載ECU カーナビゲーション 自動運転システム 画像認識・外観検査 ロボット制御システム 半導体製造装置 電子カルテ 医療機器 銀行勘定系システム 決済システム ECサイト 予約管理システム 自治体システム 鉄道運行管理システム 通信ネットワーク監視システム セキュリティ監視システム'.split(' ')
const areasByRole=[[0,3,3,3,4,5,6,22,31,36,37],[0,1,2,2,2,4,11,33],[19,20,21,21,22,23,24,25,25],[12,13,14,15,16,16,18,35,38],[7,7,8,9,17,18,34],[10,10,10,11,35],[5,6,25,28,28,29,30,31,32,33,36,37,38,39],[26,26,27,27,39]]
const products=[[0,1,3,4,5,6,7,8,9,10,11,12,13,21,23,24,25,26,27],[3,5,9,12,25,26,27],[14,28,29,30],[2,6,8,12,18,24],[14,15,16,17,18,19,20,22],[8,12,16,24,25,26],[0,1,2,4,9,10,11,13],[2,14,18,22,28]]
const sub=[[10,11,12,13,14,15,23,24,30],[0,0,0,1,6],[3,4,4,5,26],[20,20,21],[8,9,18,19,22,28,29,31,32],[16,16,17],[2,2,5,7,25,27]]
const cache=new WeakMap()
export const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null
export const avg=(rows,fn)=>mean(rows.map(fn).filter(Number.isFinite))
export function median(values){
  if(!values.length)return null
  const a=values.filter(Number.isFinite).sort((a,b)=>a-b)
  return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null
}
export const total=(rows,fn)=>rows.reduce((a,j)=>a+Number(fn(j)||0),0)
export const unique=(rows,fn)=>new Set(rows.map(fn)).size
export const ratio=(rows,fn)=>rates(rows.filter(fn).length,rows.length)
export const growth=(current,base)=>base>0&&current!=null?100*(current-base)/base:null
export function bucket(rows,fn){
  const map=new Map()
  for(const j of rows){
    const v=fn(j)
    for(const k of Array.isArray(v)?new Set(v):[v]){
      if(!k)continue
      if(!map.has(k))map.set(k,[])
      map.get(k).push(j)
    }
  }
  return map
}
export const sorted=m=>[...m].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'ja'))
export const ranking=(rows,fn)=>sorted(bucket(rows,fn))
export const rankOf=(rows,k,id)=>!id||!rows.length?null:(m=>m.has(id)?1+[...m.values()].filter(a=>a.length>m.get(id).length).length:null)(group(rows,k))
export const over=(j,d)=>d-j.from>=59
export const lack=(rows,d)=>ratio(rows,j=>over(j,d))
export const isGrad=j=>j.minYears===0&&entryRoll(j,2,8)<5&&byId(j)%5<3
export const sampleUnit=j=>Math.round(j.salary/10+14+mix(byId(j)*283+23)%21)
export function metrics(j){
  if(cache.has(j))return cache.get(j)
  const meta=details(j),{co,id,role,roll,pick,org,issuer,user,field,ai}=classify(j)
  const target=j.title.includes('ECサイト')?25:j.title.includes('予約')?26:field===6?13:field===8?pick(17,[15,16,17]):field===9?20:
    ({0:pick(6,[0,2,15,16,17]),4:20,16:23,19:25,20:pick(10,[6,7,8]),21:28,22:21,23:27})[user]??pick(9,products[role])
  const type=pick(11,['新規開発','新規開発','既存システム改修','既存システム改修','保守運用','マイグレーション','クラウド移行','保守運用'])
  const months=pick(12,[[1,2,3],[4,5,6],[7,9,12],[15,18,24,36]][['3か月以内','4〜6か月','7〜12か月','1年超'].indexOf(meta.duration)])
  const size=pick(13,[[2,3,4,5],[6,8,10],[12,18,24,30],[32,40,50],[60,80,110]][['1〜5人','6〜10人','11〜30人','31〜50人','51人以上'].indexOf(meta.size)])
  const path=meta.channel==='受託開発'?(roll(14)<42?'業務委託':'請負'):meta.channel
  const chain=meta.chain==='三次請け以降'?pick(15,['三次請け','四次請け以上']):meta.chain
  const big=co<=20,startup=!big&&mix(co+19)%6===0
  const location=+j.city*177+co*3+Number(j.siteId.slice(-1))
  const policy=(k,n)=>mix(co*37+k)%100<n,fac=(k,n)=>mix(location*89+k)%100<n
  const holiday=(meta.days.includes('年間休日120日以上')?120:meta.days.includes('土日祝休み')?114:105)+roll(21,6)
  const benefits={'昇給制度':policy(1,76),'賞与':policy(2,73),'住宅補助':policy(3,51),'社員寮':policy(4,26),'転居支援':policy(5,44),'産休・育休制度':policy(6,89),'時短勤務制度':policy(7,67),'介護休暇制度':policy(8,61),'資格取得支援':policy(9,64),'教育研修制度':!!j.training&&!['未確認','なし'].includes(j.training),'社員食堂':fac(1,49),'制服貸与':fac(2,45),'駐車場':meta.parking==='駐車場あり','駐輪場':fac(3,75),'通勤バス':fac(4,26)}
  const free=path==='業務委託'||(path==='SES'||path==='請負')&&roll(16)<48
  const project=[j.siteId,j.title,Math.floor(j.from/120),target].join('/')
  const data={...meta,issuer,user:industries[user],field:fields[field],target:systems[target],project,type,ai,months,size,path,chain,big,startup,free,holiday,benefits,
    raise:roll(18)<68,legacy:roll(19)<(field===6?63:18),dx:field===38||roll(20)<23,cloud:field===21||type==='クラウド移行',
    staff:roll(22,Math.max(1,j.seats+1)),leave:45+mix(co*91)%51,turnover:2+mix(co*337)%19,
    unit:sampleUnit(j),renewed:roll(24)<76,reason:pick(25,['期間満了','開発完了','予算見直し','本人希望','体制変更']),
    accessibility:meta.transit==='通勤不要'||meta.minutes<=30,
    training:(benefits.教育研修制度?50:0)+(benefits.資格取得支援?25:0)+(policy(44,55)?25:0),
    welfare:100*Object.values(benefits).filter(Boolean).length/Object.keys(benefits).length,
    lab:!j.site.includes('工場')&&fac(5,28),school:fac(6,12)&&!j.site.includes('工場'),newPlant:j.site.includes('工場')&&fac(7,5),
    district:'第'+(mix(location)%5+1)+'地区',park:j.site.includes('工場')?'工業団地 '+('ABC'[mix(location)%3]):'オフィス街',
    supply:mix(+j.city*193+org)%80+40}
  cache.set(j,data)
  return data
}
export function loadRisk(month){
 const dates=period(month),map=new WeakMap()
 return j=>{
   if(!map.has(j))map.set(j,projectRecord(j,dates))
   return map.get(j)
 }
}
export function riskRate(rows,lookup,delay=false){
  let obs=0,flags=0
  for(const row of rows){const p=lookup(row);obs+=p.observed;flags+=delay?p.months.filter(v=>v&1).length:p.flagged}
  return rates(flags,obs)
}
export function lq(a,n,b,all){
  if(n<10||all<10||b<3||!Number.isFinite(a)||a<0||b>all||a>n)return {value:null,label:'データ不足'}
  const value=a*all/(n*b)
  return {value,label:value>=3?'地域を代表する分野':value>=2?'非常に強い':value>=1.5?'強い':value>=.8?'標準':value>=.5?'少ない':'非常に少ない'}
}
export const nationwide=f=>{
  const out={...f,pref:'',city:'',more:{...f.more}}
  delete out.more.locations
  if(!Object.keys(out.more).length)delete out.more
  return out
}
export const labels={user:'エンドユーザー業界',issuer:'求人掲載企業の業界',role:'職種',field:'開発分野',target:'開発対象システム',city:'市区町村',company:'企業',language:'プログラミング言語',framework:'フレームワーク',os:'OS',engine:'データベース',hosting:'クラウド',phase:'開発工程',license:'必要ライセンス',years:'必要経験年数',pay:'年収帯',scarcity:'人材不足度',risk:'開発炎上率',allSkills:'ITスキル全般'}
export function dimension(ctx,k){
  const f={
    role:j=>j.role,city:j=>ctx.data.name('pref',j.pref)+ctx.data.name('city',j.city),company:j=>ctx.data.name('company',j.company),
    phase:mainPhases,license:j=>j.must.map(key=>credential[key]),years:j=>j.minYears+'年以上',
    pay:j=>Math.floor(j.salary/100)*100+'万円台',
    scarcity:j=>over(j,ctx.day)?'長期掲載':'掲載60日未満',
    risk:j=>{const r=ctx.risk(j).rate;return r==null?'未確認':!r?'0%':r<=20?'20%以下':r<=40?'40%以下':'40%超'},
    allSkills:j=>Object.values(labelsFor(j)).flat()
  }[k]
  return f||(['user','issuer','field','target'].includes(k)?j=>metrics(j)[k]:j=>labelsFor(j)[k]||[])
}
export function tableOf(ctx,key,include=[]){
  const fn=dimension(ctx,key)
  const [cur,national,pref,prior,annual]=[ctx.rows,ctx.national,ctx.prefRows,ctx.prev,ctx.year].map(rows=>bucket(rows,fn))
  return [...new Set([...cur.keys(),...include,...prior.keys(),...annual.keys()])].map(name=>{
    const list=cur.get(name)||[],count=list.length,nat=national.get(name)?.length||0,old=prior.get(name)?.length||0,last=annual.get(name)?.length||0
    return {name,list,count,nat,old,last,share:rates(count,ctx.rows.length),national:rates(nat,ctx.national.length),pref:rates(pref.get(name)?.length||0,ctx.prefRows.length),
      mom:growth(count,old),yoy:growth(count,last),...lq(count,ctx.rows.length,nat,ctx.national.length)}
  }).sort((a,b)=>b.count-a.count||b.nat-a.nat||a.name.localeCompare(b.name,'ja'))
}
export function reportContext({data,f,month,a,region,enrich,...callbacks}){
 const scope=nationwide(f),day=a.day,base=filterBase(data,scope)
 const rows=a.rows.map(enrich),national=region.nation?rows:snapshot(base,day,scope).map(enrich)
 const series=a.series,prev=series.at(-2).map(enrich),places=new Set(f.more?.locations),inArea=j=>(!f.pref||f.pref===j.pref)&&(!f.city||f.city===j.city)&&inLocations(places,j)
 const last=snapshot(base,endOf(month,-12),scope)
 const year=last.filter(inArea).map(enrich)
 const prefRows=region.pref?national.filter(j=>j.pref===region.pref):[]
 const risk=loadRisk(month)
 const name=region.name
 const ctx={...callbacks,name,month,day,series,rows,national,year,prev,prefRows,data,f,region,enrich,scope,risk,last,base,alerts:[],permissions:false,
   source:{source:'架空求人・企業情報・模擬アンケート',asOf:dateAt(day),updated:'2026-12-20T17:00:00+09:00',period:month,total:rows.length,confidence:'シミュレーション',scope:'所有者限定',type:'サンプルデータ'}}
 return ctx
}
export function childcare(rows,month){
 const s=survey(rows,month)
 return rates(s.answers[0].good,s.total)
}
export function summary(rows,month,lookup=loadRisk(month)){
  const day=endOf(month),n=rows.length
  const pay=avg(rows,j=>j.salary),md=metrics
  const firms=ranking(rows,j=>j.company),business=ranking(rows,j=>md(j).user)
  return {n,seats:total(rows,j=>j.seats),firms:firms.length,sites:unique(rows,j=>j.siteId),projects:unique(rows,j=>md(j).project),
   pay,median:median(rows.map(j=>j.salary)),monthly:pay==null?null:pay/12,cost:avg(rows,j=>md(j).unit),
   ot:avg(rows,j=>j.overtime),holiday:avg(rows,j=>md(j).holiday),rookie:ratio(rows,j=>j.minYears===0),grad:ratio(rows,isGrad),
   mid:ratio(rows,j=>entryRoll(j,1,10)!==0),remote:ratio(rows,j=>j.work!=='出社'),full:ratio(rows,j=>j.work==='フルリモート'),
   lack:lack(rows,day),newProject:ratio(rows,j=>md(j).type==='新規開発'),risk:riskRate(rows,lookup),care:childcare(rows,month),
   train:avg(rows,j=>md(j).training),welfare:avg(rows,j=>md(j).welfare),big:ratio(rows,j=>md(j).big),industry:rates(business[0]?.[1].length||0,n),major:business[0]?.[0],
   dominant:rates(firms[0]?.[1].length||0,n),hhi:n?total(firms,([,jobs])=>(jobs.length/n)**2)*10000:null,access:ratio(rows,j=>md(j).accessibility)}
}
export const empty='データ不足'
export function ledger(c){
 const s=summary(c.rows,c.month,c.risk),p=summary(c.prev,dateAt(endOf(c.month,-1)).slice(0,7)),y=summary(c.year,dateAt(endOf(c.month,-12)).slice(0,7))
 const key=c.region.city?'city':'pref',id=c.region.multi?'':c.region.city||c.region.pref
 return {s:{...s,added:c.region.flow.added,lost:c.region.flow.lost,mom:growth(s.n,p.n),yoy:growth(s.n,y.n),
    growth:growth(s.n,c.series.at(-4).length),national:rankOf(c.national,key,id),inPref:rankOf(c.prefRows,'city',c.region.city)},p,y}
}

function classify(j){
  const co=byId({id:j.company}),id=byId(j),role=roles.indexOf(j.role)
  const roll=(k,n=100)=>mix(id*283+k)%n, pick=(k,a)=>a[roll(k,a.length)], org=co%7
  const list=sub[(co*3+1)%7],issuer=industries[list[mix(co*31)%list.length]]
  let field=pick(2,areasByRole[role])
  if(j.title.includes('車載'))field=8
  if(j.title.includes('クラウド'))field=21
  if(j.title.includes('基幹'))field=6
  if(j.title.includes('スマホ'))field=10
  const ai=field===12||field===13||role===3&&roll(77)<41
  const user=field===8?0:field===9?4:roll(4)<37?industries.indexOf(issuer):
    role===4?pick(5,[0,0,2,3,4,5]):roll(8)<33?mix(+j.city)%industries.length:roll(7,industries.length)
  return {co,id,role,roll,pick,org,issuer,user,field,ai}
}
export function marketIndustry(j,key){
 const z=classify(j)
 return key==='user'?industries[z.user]:z.issuer
}
