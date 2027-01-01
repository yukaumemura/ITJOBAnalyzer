// All numbers, names and workplace rules refer to fictional sample records.
export const engineers=[
 {id:'E01',name:'森田 拓海',role:'組込み・FA',history:'車載機器の制御ソフトと評価を担当。実装から結合テストまで経験。',skills:['C','C++','Python','C#','Linux','Git','CAN / CAN-FD','AUTOSAR','MATLAB','STM32','Qt'],phases:['詳細設計','実装・構築','単体テスト','結合・総合テスト'],certs:['基本情報技術者','応用情報技術者','普通自動車第一種免許'],areas:['愛知県','岐阜県','三重県'],minutes:60,hour:2600,remote:'不問',current:2500},
 {id:'E02',name:'吉田 結衣',role:'インフラ監視・未経験',history:'訓練環境でログ確認とネットワークの一次切り分けを学習。IT実務は未経験。',skills:['Linux','Windows','SQL','Shell Script','Python','PowerShell','Excel','AWS'],phases:['運用・保守','単体テスト'],certs:['ITパスポート','CCNA'],areas:['愛知県'],minutes:45,hour:1900,remote:'一部以上',current:1700,junior:true},
 {id:'E03',name:'石川 陽介',role:'Web開発',history:'Webサービスの基本設計、画面実装、テスト自動化とリリースを担当。',skills:['JavaScript','TypeScript','React','Next.js','Vue.js','Java','PHP','Python','SQL','Git','Docker','AWS','MySQL','PostgreSQL','HTML','CSS'],phases:['要件定義','基本設計','詳細設計','実装・構築','単体テスト','結合・総合テスト','リリース'],certs:['基本情報技術者','Java Silver','AWS Cloud Practitioner'],areas:['東京都','神奈川県','千葉県','埼玉県'],minutes:60,hour:3100,remote:'一部以上',current:2900},
 {id:'E04',name:'河合 葵',role:'クラウド基盤',history:'社内基盤のクラウド移行と監視設計、保守手順の整備を担当。',skills:['AWS','Azure','GCP','Linux','Python','Go','PowerShell','Docker','Kubernetes','Terraform','Git','Bash','PostgreSQL','SQL'],phases:['要件定義','基本設計','実装・構築','結合・総合テスト','リリース','運用・保守'],certs:['CCNA','応用情報技術者','基本情報技術者'],areas:['大阪府','兵庫県','京都府'],minutes:50,hour:2900,remote:'不問',current:2700},
 {id:'E05',name:'関口 直',role:'業務系・金融',history:'金融システムの移行設計、バッチ保守、総合テストを担当。',skills:['COBOL','Java','C#','SQL','JCL','Oracle','Linux','JP1','Python','VBA','Excel','DB2'],phases:['要件定義','基本設計','詳細設計','実装・構築','結合・総合テスト','運用・保守'],certs:['基本情報技術者','日商簿記2級'],areas:['東京都','愛知県'],minutes:70,hour:2800,remote:'不問',current:2600}
]
export const chainNames=['エンド直請け','1次請け','2次請け','3次請け以降']
export const normalize=v=>String(v).normalize('NFKC').toLowerCase().replace(/\s/g,'')
export const unique=arr=>[...new Set(arr)]
const pct=(a,b)=>b?Math.round(a/b*100):null
const bound=n=>Math.max(0,Math.min(100,Math.round(n)))
export const gradeOf=n=>n===null?'未判定':n>=85?'S':n>=70?'A':n>=55?'B':n>=40?'C':'D'
export function evaluateSite(jobs,months,checks,areaRate){
 const avg=items=>items.length?items.reduce((a,b)=>a+b,0)/items.length:null
 const overtime=avg(jobs.map(j=>j.overtime).filter(Number.isFinite))
 const axes=[overtime===null?null:bound(100-2*overtime),bound(avg(jobs.map(j=>Math.min(5,j.modern)))*20),
   pct(jobs.filter(j=>j.renewed).length,jobs.length),checks]
 const value=axes.includes(null)?null:bound(avg(axes))
 const chain=chainNames.map(name=>jobs.filter(j=>j.depth===name).length)
 const total=chain.reduce((a,b)=>a+b,0)
 const outsourced=jobs.filter(j=>chainNames.indexOf(j.depth)>=2&&j.delegated).length
 const down=pct(outsourced,total)
 const risk=down===null?'確認待ち':months>=10&&down>=40?'高':months>=10||down>=30?'注意':'低'
 const hour=Math.round(avg(jobs.map(j=>j.hour)))
 return {value,grade:gradeOf(value),axes,chain,total,down,risk,months,rate:pct(months,12),overtime,outsourced,hour,areaRate,gap:hour-areaRate}
}
export function matchPerson(p,j){
 const sk=p.self?null:new Set(p.skills.map(normalize)),ce=p.self?null:new Set(p.certs.map(normalize))
 const has=p.has||((name,kind)=>kind==='工程'?p.phases.includes(name):(kind==='資格'?ce:sk).has(normalize(name)))
 const styleItems=p.self?(j.styles||[]).map(n=>[n,'手法']):[]
 const extras=p.self?(j.tools||[]).map(k=>p.skillKeys.get(k)).filter(n=>n&&!j.must.includes(n)&&!j.nice.includes(n)):[]
 const terms=[
   {name:'必須スキル',weight:40,items:j.must.map(n=>[n,'スキル'])},
   {name:styleItems.length?'工程・手法・案件':'担当工程',weight:25,items:[...j.phases.map(n=>[n,'工程']),...styleItems]},
   {name:'歓迎スキル・資格',weight:15,items:[...[...j.nice,...extras].map(n=>[n,'スキル']),...j.certs.map(n=>[n,'資格'])]},
   {name:'希望条件',weight:20,items:p.self?p.conditions(j):[
      ['通勤圏','条件',j.mode==='フルリモート'||(p.areas.includes(j.pref)&&Number.isFinite(j.minutes)&&j.minutes<=p.minutes)],
      ['時給','条件',j.hour>=p.hour],
      ['リモート','条件',p.remote==='不問'||j.mode==='フルリモート'||(p.remote==='一部以上'&&j.mode==='ハイブリッド')]]}
 ]
 for(const t of terms){
   t.items=t.items.map(([name,kind,ok])=>({name,kind,ok:ok??has(name,kind)}))
   t.hit=t.items.filter(x=>x.ok).length
   t.points=t.items.length?t.hit/t.items.length*t.weight:p.self?0:t.weight
 }
 const raw=terms.reduce((n,t)=>n+t.points,0)
 const score=Math.round(raw)
 const needs=unique(j.requiredCerts.filter(n=>!has(n,'資格')))
 const missing=terms[0].items.length-terms[0].hit
 const ready=!missing&&!needs.length&&(!p.junior||j.starter)&&terms[3].hit===terms[3].items.length&&terms[1].hit===terms[1].items.length
 const labels=[]
 if(p.self&&ready)labels.push('必須条件クリア')
 else if(ready)labels.push('必須条件クリア（即提案OK）')
 if(!p.self&&!ready&&j.hour>p.current&&score>=50&&(missing||terms[1].hit<terms[1].items.length||needs.length))labels.push('ストレッチ案件（単価UP）')
 if(j.starter)labels.push('未経験ポテンシャル枠')
 const advice=terms.slice(0,3).flatMap(t=>t.items.filter(v=>!v.ok).map(v=>({...v,add:Math.round(raw+t.weight/t.items.length)-score}))).sort((a,b)=>b.add-a.add)
 return {score,terms,labels,advice,needs,ready}
}
export function proposal(p,j,m,sheet=false){
 const hit=m.terms[0].items.filter(v=>v.ok).map(v=>v.name)
 const phases=m.terms[1].items.filter(v=>v.ok&&v.kind==='工程').map(v=>v.name)
 if(sheet)return ['匿名スキルシート',p.role,p.history,'','【保有スキル】',p.skills.join('、')||'未登録','【担当工程】',p.phases.join('、')||'未登録',...(p.self?['【開発手法・案件スタイル】',p.styles.join('、')||'未登録']:[]),'【保有資格】',p.certs.join('、')||'未登録','', '【案件との一致】',hit.concat(phases).join('、')||'要確認',p.self?'※定型の選択項目のみ掲載。求人はサンプルです。':'※架空のサンプルです。'].join('\n')
 const gaps=unique([...m.terms[0].items.filter(v=>!v.ok).map(v=>v.name),...m.needs])
 return ['件名　'+j.title+'に関する技術提案','', 'ご担当者様','','お世話になっております。ご相談の業務に対応するスキル構成をご案内します。',p.history,
   '必須スキルとの一致　'+(hit.join('、')||'現時点で確認できていません。'),
   '対応可能な工程　'+(phases.join('、')||'詳細を確認中です。'),
   gaps.length?'事前に確認が必要な項目　'+gaps.join('、'):'必須スキル・資格を確認済みです。',
   p.junior&&!j.starter?'実務未経験のため、必要な経験の範囲をご相談ください。':'',
   '担当範囲と受け入れ体制について、お打ち合わせいただけますと幸いです。','よろしくお願いいたします。','',p.self?'※登録項目とサンプル求人による文例です。':'※架空データによる文例です。'].join('\n')
}
const DAY=86400000
const stamp=date=>Date.parse(date+'T00:00:00Z')
export const jpToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())
export const addDays=(date,n)=>new Date(stamp(date)+n*DAY).toISOString().slice(0,10)
export const daysTo=(target,base)=>(stamp(target)-stamp(base))/DAY
export function personalLimit(start,exempt){
 if(!start||exempt||!Number.isFinite(stamp(start)))return null
 const d=new Date(stamp(start))
 d.setUTCFullYear(d.getUTCFullYear()+3)
 return d.toISOString().slice(0,10)
}
export function alertFor(days,renewal=false){
 if(!Number.isFinite(days))return ['未確認','gray']
 const label=days<0?Math.abs(days)+'日超過':days===0?'本日':'あと'+days+'日'
 const tier=days<=14?0:days<=30?1:days<=45?2:3
 return [label+(renewal?'　'+['契約書締結','単価交渉','本人意思確認',''][tier]:''),['red','amber','blue','green'][tier]]
}
export const transitDefaults=()=>({method:'train',days:16,pass:13800,fare:490,km:36,price:12,fuel:170,efficiency:15,parking:4400,route:'自宅 〜 勤務先'})
export const payDefaults=()=>({billMode:'時給',payMode:'時給',bill:4100,pay:2500,hours:160,employer:15,employee:14.5,tax:22000,linked:true,travel:0})
export function travelCost(x){
 if(!Number.isInteger(x.days)||x.days<0||x.days>31)return null
 if(x.method==='train'){
   if(![x.pass,x.fare].every(n=>Number.isFinite(n)&&n>=0))return null
   const rides=x.fare*2*x.days
   const pass=x.pass>0&&x.pass<=rides
   return {value:pass?x.pass:rides,formula:pass?'定期代を適用':'往復運賃 × 出社日数',rides}
 }
 if(![x.km,x.parking].every(n=>Number.isFinite(n)&&n>=0))return null
 if(x.method==='fuel'&&(!Number.isFinite(x.fuel)||!Number.isFinite(x.efficiency)))return null
 const rate=x.method==='fuel'?x.fuel/x.efficiency:x.price
 if(!Number.isFinite(rate)||rate<0||x.method==='fuel'&&x.efficiency<=0)return null
 return {value:Math.round(x.km*rate*x.days+x.parking),rate,formula:'往復距離 × 円/km × 出社日数 ＋ 月極駐車場代'}
}
export function margin(pay,linked){
 const trip=pay.linked?linked:pay.travel
 if(![trip,pay.bill,pay.pay,pay.hours,pay.employer,pay.employee,pay.tax].every(n=>Number.isFinite(n)&&n>=0)||pay.hours>744||pay.employer>100||pay.employee>100)return null
 const revenue=Math.round(pay.bill*(pay.billMode==='時給'?pay.hours:1))
 const wage=Math.round(pay.pay*(pay.payMode==='時給'?pay.hours:1))
 const expense=Math.round(wage*pay.employer/100)
 const deduction=Math.round(wage*pay.employee/100)
 const profit=revenue-wage-expense-trip
 return {revenue,wage,expense,deduction,trip,profit,grossRate:revenue?profit*100/revenue:null,marginRate:revenue?(revenue-wage)*100/revenue:null,net:wage-deduction-pay.tax}
}
