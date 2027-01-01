import {prefectures} from './business-model.js'

// Fictional test data, loaded only on explicit request. Never seed a member profile.
export const careerExample=Object.freeze({
 from:'2022-06',to:'2025-05',
 company:'株式会社サンプルリンク派遣（架空）',
 role:'社内ヘルプデスク・IT運用サポート',
 industry:'物流・倉庫',
 projectName:'物流拠点の業務PC・アカウント運用支援',workMode:'出社',
 detail:`【雇用形態・就業先】
・登録型派遣／架空の物流会社の情報システム部
【システム・案件概要】
・物流拠点の業務PC約300台と社内アカウントの運用支援
【担当工程】
・問い合わせ受付、障害の一次切り分け、復旧確認、手順書更新
【使用した開発・運用環境（OS・言語・ツール、オフィスソフト、フレームワーク、通信回線手段、クラウド、データベースソフト、IDE、AIツール、バージョン管理、ファイル転送ソフト等）】
・Windows 11、Microsoft 365、Teams、Excel、PowerShell、Active Directory、VPN、ServiceNow
【開発手法・案件スタイル】
客先常駐（SES・派遣）
【業務内容・工夫した点】
・PCのキッティング、アカウントのロック解除、VPN接続不良の調査を担当
・現象、確認手順、結果をチケットに記録し、未解決時は二次担当へ引き継ぎ
・頻出する質問をFAQにまとめ、月間の再問い合わせを20件から12件に削減
【自己研鑽・技術経験】
・職業訓練でLinuxの基本操作を習得。個人でPythonのログ集計ツールを作成`
})

export const careerDetails={
 workplace:['雇用形態・就業先','textarea',0,500],
 project:['システム・案件概要','textarea',0,500],
 phase:['担当工程','textarea',0,800],
 environment:['開発・運用環境','textarea',0,6000],
 style:['開発手法・案件スタイル','textarea',0,300],
 detail:['業務内容・工夫した点','textarea',0,500],
 learning:['自己研鑽・技術経験','textarea',0,500]
}

// Read legacy descriptions once. New records already have independent fields,
// including when a user deliberately leaves one of them blank.
export function splitCareer(row){
 if(!row.detail||Object.keys(careerDetails).some(k=>k!=='detail'&&Object.hasOwn(row,k)))return row
 const labels=new Map(Object.entries(careerDetails).map(([k,[label]])=>[label,k]))
 const parts=Object.fromEntries(Object.keys(careerDetails).map(k=>[k,[]]))
 let current='detail',found=false
 for(const line of row.detail.split(/\r?\n/)){
   const heading=line.match(/^\s*【([^】]+)】\s*(.*)$/)
   const name=heading?.[1].replace(/^(?:使用した)?開発・運用環境(?:（.*）)?$/,'開発・運用環境')
   if(labels.has(name)){
     found=true
     current=labels.get(name)
     if(heading[2])parts[current].push(heading[2])
   }else parts[current].push(line)
 }
 if(!found)return row
 return {...row,...Object.fromEntries(Object.entries(parts).map(([k,lines])=>[k,lines.join('\n').trim()]))}
}

// The original project stays at the top level so old careers need no migration.
export const projectLimit=50
export const projectKeys=['industry','projectName','workMode',...Object.keys(careerDetails)]
export const projectMeta=['clientName','projectFrom','projectTo']
export function careerProjects(career){
 return [career,...(career.additionalProjects||[])].map(splitCareer)
}
export function projectPeriodError(project,career){
 const start=project.projectFrom,end=project.projectTo
 const valid=s=>/^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(s)
 if((start&&!valid(start))||(end&&!valid(end)))return '案件の年月を確認してください。'
 if(end&&!start)return '案件の開始年月を入力してください。'
 if(end&&end<start)return '終了年月は開始年月以降にしてください。'
 if(start&&((career.from&&start<career.from)||(career.to&&(end||start)>career.to)))return '案件の期間は在籍期間内で指定してください。'
 return ''
}

export const engineerMenu=[
  ['basic','本人基本情報','user-round'],
  ['address','住所・連絡先','map-pin'],
  ['vehicles','乗り物情報','car'],
  ['commute','交通費','map'],
  ['education','学歴・職務経歴','book-open'],
  ['skills','ITスキル・開発経験','code-xml'],
  ['licenses','ライセンス','badge-check'],
  ['courses','職業訓練・研修','clipboard-list'],
  ['contract','就業・契約情報','building-2'],
  ['wishes','希望条件・スカウト','sliders-horizontal']
]
// Personal addresses are not part of shared company or team screens.
export function profileSections(desk){
 if(desk==='engineer')return engineerMenu
 if(desk==='boss')return [['vehicleRegister','乗り物情報','car'],['vehiclePolicy','乗り物の利用設定','sliders-horizontal']]
 if(desk==='client')return [['vehicleInbox','通勤・駐輪・駐車許可申請','car'],['vehiclePolicy','乗り物の利用設定','sliders-horizontal']]
 if(desk==='hr')return [['vehicleChecks','乗り物情報','car'],['vehiclePolicy','乗り物の利用設定','sliders-horizontal']]
 if(desk==='agency')return [['vehiclePolicy','乗り物の利用設定','car']]
 if(desk==='freelance')return engineerMenu.filter(([id])=>id==='basic'||id==='address'||id==='vehicles')
 if(desk==='sales')return engineerMenu.filter(([id])=>id==='address'||id==='vehicles')
 return []
}
export const skillGroups=[
 ['プログラミング言語',['C#','Python','Java','JavaScript','TypeScript','VB.NET','C++']],
 ['フレームワーク',['Django','FastAPI','React','Vue.js','.NET']],
 ['OS・インフラ',['Linux','Windows Server','AWS','Azure','ネットワーク']],
 ['DB・ツール',['Oracle','PostgreSQL','SQL Server','Git','Docker','Excel VBA']],
 ['工程・管理',['要件定義','基本設計','詳細設計','開発','テスト','運用保守']]
]
export const licenseGroups=[
 ['IT・情報処理',['ITパスポート試験','基本情報技術者試験','応用情報技術者試験','情報処理安全確保支援士']],
 ['クラウド・インフラ',['AWS Certified Cloud Practitioner','AWS Certified Solutions Architect – Associate','LinuC レベル1','CCNA']],
 ['プログラミング・DB',['Python 3 エンジニア認定基礎試験','Oracle認定 Javaプログラマ Silver','ORACLE MASTER Bronze']],
 ['オフィス・ビジネス',['MOS Excel','日商簿記検定','TOEIC L&R']],
 ['運転・その他',['普通自動車第一種運転免許','原動機付自転車免許','第二種電気工事士']]
]
export const levels=['学習中','実務経験あり','独力で対応可能','指導可能','専門家']
const travel=['徒歩','自転車','バイク','原付','自動車','バス','普通電車','新幹線','飛行機','船','電車','地下鉄','タクシー','その他']
const buildingTypes=['一戸建て','マンション','アパート','社宅・寮','その他']
export const buildingDetails={
 homeBuilding:'homeType',homeRoom:'homeType',
 buildingName:'building',room:'building',
 emergencyBuilding:'emergencyType',emergencyRoom:'emergencyType'
}
export const isHouse=value=>value==='一戸建て'||value==='一軒家'
const contactMethods=['メール','携帯電話','固定電話','その他電話','SMS','FAX']
export function contactFullName(basic){
 const full=[basic?.family,basic?.given].map(part=>part?.trim()).filter(Boolean).join(' ')
 return full||basic?.display?.trim()||''
}
export const emergencyRelations=[
 '父','母','親','配偶者','夫','妻','パートナー','兄','姉','弟','妹','子','息子','娘','祖父','祖母','孫',
 '義父','義母','義兄','義姉','義弟','義妹','伯父','伯母','叔父','叔母','いとこ','甥','姪','その他の親族',
 '同居人','友人','知人','職場の関係者','後見人','その他'
]
export const contactRows=[
 ['名前','contactName','emergencyName'],
 ['メールアドレス','email','emergencyEmail'],
 ['携帯電話番号','mobile','emergencyMobile'],
 ['その他電話番号','phone','emergencyPhone'],
 ['FAX','fax','emergencyFax'],
 ['希望連絡方法','contact','emergencyContact'],
 ['続柄',null,'emergencyRelation']
]
const scout=['受け付ける','受け付けない']
const year=['number',1900,2100],month=['number',1,12],minutes=['number',0,10080]
const tripField=['交通区分',['片道','往復']]
export const fields={
 basic:{
  family:['姓'],given:['名'],familyKana:['姓（フリガナ）'],givenKana:['名（フリガナ）'],
  role:['職種'],birth:['生年月日','date'],gender:['性別',['男性','女性','否回答']],display:['表示名'],handle:['ユーザー名'],
  status:['現在の就業ステータス',['就業中','待機中','フリー探索中','案件決定済み','休職中','研修中','退職予定','離職中']],
  scout:['スカウト受付',scout],sharing:['プロフィールの共有',['非公開','所属企業のみ','承認済みの企業のみ']]
 },
 address:{
  zip:['郵便番号','zip'],pref:['都道府県',prefectures],city:['市区町村','addressLine'],town:['町域・大字名','addressLine'],aza:['小字・通り名等（任意）','addressLine'],street:['丁目・番地・号','addressLine'],
  building:['建物種類',buildingTypes],buildingName:['現住所の建物名','addressLine'],room:['現住所のお部屋番号'],
  moved:['現住所・転居地住所の転居年月日','date'],
  emergencySame:['実家住所と緊急連絡先者の住所と連絡先は一緒','checkbox'],
  same:['実家住所と現住所が同じ','checkbox'],homeZip:['実家郵便番号','zip'],homePref:['実家都道府県',prefectures],
  homeCity:['実家市区町村','addressLine'],homeTown:['実家の町域・大字名','addressLine'],homeAza:['実家の小字・通り名等（任意）','addressLine'],homeStreet:['実家の丁目・番地・号','addressLine'],homeBuilding:['実家建物名','addressLine'],homeRoom:['実家のお部屋番号'],
  homeType:['実家の建物種類',buildingTypes],
  emergencyZip:['緊急連絡先者の郵便番号','zip'],emergencyPref:['緊急連絡先者の都道府県',prefectures],
  emergencyCity:['緊急連絡先者の市区町村','addressLine'],emergencyTown:['緊急連絡先者の町域・大字名','addressLine'],emergencyAza:['緊急連絡先者の小字・通り名等（任意）','addressLine'],emergencyStreet:['緊急連絡先者の丁目・番地・号','addressLine'],
  emergencyType:['緊急連絡先者の建物種類',buildingTypes],emergencyBuilding:['緊急連絡先者の建物名','addressLine'],emergencyRoom:['緊急連絡先者のお部屋番号'],
  email:['本人のメールアドレス','email'],mobile:['本人の携帯電話番号','tel'],
  phone:['本人のその他電話番号','tel'],fax:['本人のFAX','tel'],contact:['本人の希望連絡方法',[...contactMethods,'サイト内メッセージ']],
  emergencyName:['緊急連絡先者の名前'],emergencyEmail:['緊急連絡先者のメールアドレス','email'],
  emergencyMobile:['緊急連絡先者の携帯電話番号','tel'],emergencyPhone:['緊急連絡先者のその他電話番号','tel'],
  emergencyFax:['緊急連絡先者のFAX','tel'],emergencyContact:['緊急連絡先者の希望連絡方法',contactMethods],
  emergencyRelation:['緊急連絡先者の続柄',emergencyRelations]
 },
 stops:{
  base:['出発地住所区分',['自宅','転勤先','実家住所','派遣元企業','派遣先企業','その他','現住所・転居地']],origin:['出発地'],type:['交通機関種別',['最寄り駅','最寄りバス停','最寄り空港','最寄り港','その他']],
  operator:['交通事業者'],line:['路線名'],name:['乗降地'],by:['移動手段',travel],
  hours:['移動時間（時間）','number',0,168],minutes:['移動時間（分）','number',0,59]
 },
 interviewVisit:{client:['案件先企業名'],branch:['支店名／工場名'],date:['面接日時','datetime-local'],sales:['案件担当営業名']},
 interviewLegs:{
  from:['出発地'],to:['到着地'],by:['移動手段',travel],operator:['交通事業者'],line:['路線'],flight:['便名'],
  hours:['移動時間（時間）','number',0,168],minutes:['移動時間（分）','number',0,59],
  trip:tripField,fee:['運賃（円）','number',0,10000000]
 },
 routes:{
  from:['出発地'],to:['到着地'],by:['移動手段',travel],operator:['交通事業者'],line:['路線'],flight:['便名'],trip:tripField,
  hours:['移動時間（時間）','number',0,168],minutes:['移動時間（分）','number',0,59],
  km:['距離（km）','number',0,50000,0.01],fee:['片道運賃','number',0,10000000],pass:['1か月定期代','number',0,10000000]
 },
 commuteBudget:{
  days:['月の通勤日数（日）','number',0,31]
 },
 skills:{
  name:['スキル名','text',0,60],level:['習熟度',levels],
  years:['経験年数','number',0,75],months:['経験月数','number',0,11],
  last:['最終使用年','number',1970,2099],evidence:['使用経験・実績']
 },
 schools:{
  degree:['学校区分',['中学校卒業','高等学校卒業','高等専門学校卒業','専門学校卒業','短期大学卒業','大学卒業','大学院修了','その他']],
  school:['学校名'],faculty:['学部'],department:['学科'],major:['選考'],
  inYear:['入学年',...year],inMonth:['入学月',...month],
  outYear:['卒業年',...year],outMonth:['卒業月',...month],graduation:['卒業区分',['卒業','修了','卒業見込み','在学中','中途退学']]
 },
 trainingSchools:{
  from:['入校年月','month'],to:['修了・退校年月','month'],
  school:['職業訓練校名'],course:['訓練科・コース名'],
  status:['受講状況',['受講予定','受講中','修了','中途退校','中止']],
  skills:['習得スキル','textarea',0,1000],
  content:['訓練内容','textarea',0,1000],result:['成果','textarea',0,1000]
 },
 careers:{
  from:['入社年月','month'],to:['退社年月','month'],company:['会社名'],role:['職種・業務'],
  industry:['該当業界'],projectName:['担当案件名'],workMode:['勤務形態',['出社','一部リモート','フルリモート']],...careerDetails
 },
 education:{
  judge:['就業ステータス設定',['自動判定','手動設定']],employment:['現在の就業状況',['就業中','離職中','在学中','休職中','未就業']]
 },
 contract:{
  form:['現在の雇用形態',['正社員','契約社員','無期雇用派遣','有期雇用派遣','パート・アルバイト','その他']],
  employer:['所属企業・雇用元'],department:['自社所属部署'],mode:['現在の勤務形態',['労働派遣','自社勤務','受託開発','客先常駐','在宅勤務','待機中','その他']],
  host:['派遣・常駐先企業'],hostDept:['派遣・常駐先部署'],renewal:['契約更新予定',['確認中','更新予定','更新なし','未定']],
  start:['契約開始日','date'],end:['契約終了日','date'],returnPlan:['自社帰任予定',['未定','あり','なし']],returnDate:['自社帰任予定日','date'],
  next:['次回案件決定状況',['未定','探索中','調整中','決定','希望なし']],nextHost:['次回参画先企業'],
  nextDate:['次回参画開始日','date'],resign:['退職予定日','date']
 },
 wishes:{
  pref:['希望都道府県'],cities:['希望市区町村'],limit:['通勤上限（片道・分）',...minutes],
  shift:['希望勤務形態',['日勤のみ','夜勤のみ','交替勤務','シフト制','相談可','指定なし']],
  move:['転居可否',['可','不可','相談可']],remote:['リモート',['希望','フルリモート','一部在宅','相談可','出社のみ']],
  salary:['希望月給（円）','number',0,100000000],start:['希望開始時期','date'],duties:['興味のある業務'],
  scout:['スカウト受信',scout],outside:['希望外条件',['事前相談','受け付ける','受け付けない']]
 }
}
// Mobile numbers are personal, even when the address, other phone and fax are shared.
export const sharedPhones={emergencyPhone:'phone',emergencyFax:'fax'}
export const sharedEmergency={
 emergencyZip:'homeZip',emergencyPref:'homePref',emergencyCity:'homeCity',emergencyTown:'homeTown',emergencyAza:'homeAza',
 emergencyStreet:'homeStreet',emergencyType:'homeType',emergencyBuilding:'homeBuilding',emergencyRoom:'homeRoom',
 ...sharedPhones
}
export function samePhoneText(phone){
 return phone?.trim()?'本人と同じ（'+phone.trim()+'）':'本人と同じ（未入力）'
}
export const addressLineLimit=300
export function addressDigits(value){
 return value.replace(/[０-９]/g,n=>String(n.charCodeAt(0)-0xff10))
}
export function addressPartValues(value){
 const text=addressDigits(value.trim())
 if(!text)return ['','','']
 if(/^\d+$/.test(text))return ['',text,'']
 // Three explicit components are unambiguous. Keep two-part strings in free text.
 const separated=text.match(/^(\d+)(?:丁目|[-－−ー])(\d+)[-－−ー](\d+)$/)
 if(separated)return separated.slice(1)
 const parts=text.match(/^(?:(\d+)丁目)?(?:(\d+)番地?)?(?:(\d+)号)?$/)
 return parts?parts.slice(1).map(n=>n||''):null
}
export function streetFromParts([chome,lot,unit]){
 return addressDigits((chome?chome+'丁目':'')+(lot?lot+(unit?'番':'番地'):'')+(unit?unit+'号':''))
}
// Only older clients posted current-address fields alone when the addresses matched.
export const legacyHomeFields={homeZip:'zip',homePref:'pref',homeCity:'city',homeTown:'town',homeAza:'aza',homeStreet:'street',homeType:'building',homeBuilding:'buildingName',homeRoom:'room'}
// Only the member's private profile is editable from the dashboard.
export const overviewFields={basic:['family','given','display','role','birth'],contract:['employer','department','host','end']}
export function birthText(value){
 if(!value)return ''
 const [year,month,day]=value.split('-')
 return year+'年'+month+'月'+(day?day+'日':'')
}
export function ageOn(birth,today){
 if(!birth||!today||birth>today)return ''
 // Without the day the exact age may be unknown during the birth month.
 if(birth.length===7&&birth.slice(5)===today.slice(5,7)){
   const age=Number(today.slice(0,4))-Number(birth.slice(0,4))
   const last=new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7),0)).getUTCDate()
   return age&&Number(today.slice(8))<last?(age-1)+'〜'+age:age
 }
 return +today.slice(0,4)- +birth.slice(0,4)-(today.slice(5)<birth.slice(5)?1:0)
}
// The expense sheets use the short railway name. Bus and ferry names
// containing 名鉄, and the shared calendar catalog, stay unchanged.
export function transportOperator(value=''){
 const key=value.normalize('NFKC').replace(/\s/g,'')
 return /^(?:株式会社)?名古屋鉄道(?:株式会社)?(?:\(名鉄\))?$/.test(key)?'名鉄':value
}
export const sheetActions={stops:'selectedStops',interviewLegs:'selectedInterviewLegs',routes:'selectedRoutes'}
export function totals(rows){
 const sum=k=>rows.reduce((n,v)=>n+(Number(v[k])||0),0)
 return {km:Math.round(sum('km')*100)/100,fee:rows.reduce((n,r)=>n+(r.by==='徒歩'?0:Number(r.fee)||0),0),minutes:sum('hours')*60+sum('minutes'),count:rows.length}
}
const entered=v=>v!==''&&v!=null
const money=v=>entered(v)&&Number.isSafeInteger(+v)&&+v>=0&&+v<=10000000
export function legFare(r){
 if(r.by==='徒歩'||r.by==='自転車'&&!entered(r.fee))return 0
 if(!money(r.fee)||!tripField[1].includes(r.trip))return null
 return Number(r.fee)*(r.trip==='往復'&&!r.roundTripTotal?2:1)
}
export function interviewCost(legs){
 const amounts=legs.map(interviewLegForEntry).map(legFare)
 return {amounts,total:amounts.includes(null)?null:amounts.reduce((sum,n)=>sum+n,0)}
}
// Original interview rows stored the route/flight in the only transport text
// field, named operator. Commuting rows already stored the operator there.
export function interviewLegForEntry(row){
 if(!row||typeof row!=='object'||Array.isArray(row))return row
 if(!Object.hasOwn(row,'line')&&row.operator)row={...row,operator:'',line:row.operator}
 if(row.by==='徒歩')row={...row,fee:'',roundTripTotal:false}
 if(row.trip==='片道×2')return {...row,trip:'往復'}
 if(row.trip==='片道のみ')return {...row,trip:'片道'}
 // A previously entered return-ticket price already covers both directions.
 if(row.trip==='往復合計')return {...row,trip:'往復',roundTripTotal:entered(row.fee)}
 return row
}
// Read the former per-profile multiplier once. Never multiply an old
// round-trip ticket again or change the amount when editing another row.
export function savedCommuteRoutes(profile){
 const routes=profile.routes||[]
 if(profile.commuteTripVersion===2)return routes
 const convert=profile.commuteBudget?.single!=='入力額のまま'
 return routes.map(row=>{
   if(row.trip==='片道のみ')return {...row,trip:'片道'}
   if(row.trip==='片道'&&convert)return {...row,trip:'往復'}
   if(row.trip==='往復'&&entered(row.fee))return {...row,roundTripTotal:true}
   return row
 })
}
export function asCommute(legs){
 return legs.map(interviewLegForEntry).map(({from,to,by,operator,line,flight='',fee,trip,roundTripTotal,hours,minutes})=>({
   from,to,by,operator,line,flight,fee,trip,
   ...(entered(hours)||entered(minutes)?{minutes:Number(hours||0)*60+Number(minutes||0)}:{}),
   ...(roundTripTotal?{roundTripTotal:true}:{})
 }))
}
export function commuteCost(routes,budget={}){
 const days=entered(budget.days)?Number(budget.days):null
 const validDays=Number.isInteger(days)&&days>=0&&days<=31
 const unavailable=reason=>({day:null,monthly:null,withPass:null,reason})
 if(!routes.length)return unavailable('最初の行に通勤経路と金額を入力すると計算できます。')
 let day=0,uncovered=0,passes=0,hasPass=false
 for(const r of routes){
  if(r.by==='徒歩')continue
  const fare=legFare(r)
  if(entered(r.pass)){
   if(!money(r.pass))return unavailable('1か月定期代を確認してください。')
   hasPass=true
   passes+=Number(r.pass)
  }else{
   if(fare===null)return unavailable('1か月定期代、または交通区分と片道運賃を入力してください。無料区間は0円です。')
   uncovered+=fare
  }
  // A fare is needed for the comparison, but not to add fixed monthly amounts.
  if(fare===null)day=null
  else if(day!==null)day+=fare
 }
 const monthly=day===null||(!validDays&&day>0)?null:day*(days??0)
 const withPass=hasPass&&(validDays||uncovered===0)?passes+uncovered*(days??0):null
 const reason=withPass==null&&monthly==null?'都度払いの区間があるため、月の通勤日数を0〜31日で入力してください。':''
 return {day,monthly,withPass,reason}
}
export function graduationYearError(value){
 if(value==null||value==='')return ''
 const [,,min,max]=fields.schools.outYear
 return /^[0-9]{4}$/.test(value)&&value>=min&&value<=max?'':`卒業年は西暦4桁（${min}〜${max}年）で入力してください。`
}
// Existing profiles store one school alongside the employment settings.
// Training history is independent of both work experience and the course log.
export function trainingSchoolFromCourse(course){
 return {
   school:course.org||'',course:course.name,from:course.start.slice(0,7),
   to:['修了','中途退校','中止'].includes(course.status)?(course.end||'').slice(0,7):'',
   status:course.status,skills:course.skills||'',content:'',result:course.result||''
 }
}
export function trainingPeriodError({from,to}){
 return from&&to&&to<from?'修了・退校年月は入校年月以降にしてください。':''
}
export function schoolRows(education={}){
 if(Array.isArray(education.schools))return education.schools
 const first=Object.fromEntries(Object.keys(fields.schools).map(k=>[k,education[k]??'']))
 return Object.values(first).some(Boolean)?[first]:[]
}
// Stops and commutes persist total minutes. Drafts already contain both fields.
export function splitDuration(item){
 if(Object.hasOwn(item,'hours')||!entered(item.minutes))return item
 return {...item,hours:Math.floor(item.minutes/60),minutes:item.minutes%60}
}
export function employed(profile,today){
 const c=profile.contract
 if(profile.education.judge==='手動設定')return profile.education.employment||''
 if(c.resign&&c.resign<today)return '離職中'
 if(profile.basic.status==='休職中')return '休職中'
 if(c.employer||profile.careers.some(row=>row.from&&row.from<=today.slice(0,7)&&(!row.to||row.to>=today.slice(0,7)))||
    ['就業中','待機中','研修中','退職予定'].includes(profile.basic.status))return '就業中'
 if(schoolRows(profile.education).some(row=>row.graduation==='在学中'))return '在学中'
 return profile.careers.length||profile.basic.status==='離職中'?'離職中':'未就業'
}
export function completeness(profile,licenses){
 const rate=items=>Math.round(100*items.filter(Boolean).length/items.length)
 const {basic:b,address:a,skills:s,careers:c}=profile
 const residence=a.same?[a.homeZip,a.homePref,a.homeCity,a.homeStreet]:[a.zip,a.pref,a.city,a.street]
 const rows=[
  ['本人基本情報',rate([b.family,b.given,b.familyKana,b.givenKana,b.birth,b.display,b.handle,b.status]),'basic'],
  ['住所・連絡先',rate([...residence,a.mobile,a.email,a.contact]),'address'],
  ['ITスキル・経験',rate([s.length,s.some(v=>v.level),s.some(v=>v.months>0),s.some(v=>v.evidence)]),'skills'],
  ['ライセンス',rate([licenses.length,licenses.some(v=>v.earned),licenses.some(v=>v.term!=='未確認')]),'licenses'],
  ['職務経歴',rate([c.length,c.some(v=>v.company),c.some(v=>v.role),c.flatMap(careerProjects).some(v=>Object.keys(careerDetails).some(k=>v[k]))]),'education']
 ]
 return {rows,percent:Math.round(rows.reduce((sum,v)=>sum+v[1],0)/rows.length)}
}

