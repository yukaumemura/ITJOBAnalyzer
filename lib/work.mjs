import {matchingProfile} from '../public/match-profile.js'
import {hasAdminAccess} from './admin-access.mjs'
import {personalVehicles,photoIds,getVehiclePhoto,readVehicleUpload,saveWithPhotos} from './vehicle-photos.mjs'
import {readLicenses,staffRegister} from './staff.mjs'
import {readOffice,officeFor} from './business.mjs'
import {briefingView,saveBriefing} from './briefing.mjs'
import {clearance,checkAssignment,paths} from './planning.mjs'
import {prepareDevelopment,developmentView,updateDevelopment} from './development.mjs'
import {catalogService,validatePrograms} from './education.mjs'
import {genders,unrecorded} from '../public/work-search.js'
import {tickets,jobBoard} from './service.mjs'
import {stamp,preparePortal,deskActor,deskData,providerDrivingStats,matchingApplications,changePortal,afterWork} from './portal.mjs'
import {rolesMap,day,tokyo,available,compare,currentLicenses,licenseList,norm} from '../public/work-model.js'
const uid=()=>crypto.randomUUID()
const send=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
function ensure(ok,message='入力内容を確認してください。',code=400){
  if(!ok)throw Object.assign(new Error(message),{code})
}
const allow=(ok)=>ensure(ok,'この担当では操作できません。',403)
const fields=(o,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,o[k]]))
const find=(list,id)=>{const item=list.find(e=>e.id===id);ensure(item,'対象が見つかりません。',404);return item}
const txt=(s,max=120)=>{ensure(typeof s==='string'&&s.trim().length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s),'文字数・入力形式を確認してください。');return s.trim()}
const req=(s,n)=>{const v=txt(s,n);ensure(v,'必須項目を入力してください。');return v}
const number=(v,min=0,max=99999)=>{ensure(Number.isInteger(v)&&v>=min&&v<=max,'数値が範囲外です。');return v}
const date=v=>{ensure(typeof v==='string'&&/^20\d\d-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&day(v,0)===v,'日付を確認してください。');return v}
function replyBy(value,end){
  if(value===''||value==null)return ''
  const due=date(value)
  ensure(due<=end,'更新の回答期限は配属の終了日以前にしてください。')
  return due
}
const choice=(v,options)=>{ensure(options.includes(v),'選択肢を確認してください。');return v}
const marks=v=>{ensure(Array.isArray(v)&&v.length===10);return v.map(i=>i==null?null:number(i,1,5))}
function strings(o,keys,n=150){return Object.fromEntries(keys.split(' ').map(k=>[k,txt(o[k]??'',n)]))}
function nums(o,keys){return Object.fromEntries(keys.split(' ').map(k=>[k,o[k]==null||o[k]===''?null:number(o[k])]))}
function person(d,today,prev){
  const skills=d.skills||[]
  ensure(Array.isArray(skills)&&skills.length<=50,'技術は50件まで登録できます。')
  for(const [rule,key] of Object.entries({commute:'max',overtime:'ot',pay:'salary',areaRule:'area',modeRule:'mode',remoteRule:'remote'})){
    if(d[rule]==='必須')ensure(d[key]!=null&&String(d[key]).trim()!=='','「必須」の条件には基準値や希望する内容も入力してください。')
  }
  const old=licenseList(prev)
  let licenses=d.licenses??old
  if(d.licenses===undefined&&d.certs!==undefined&&d.certs!==prev?.certs){
    licenses=licenseList({certs:txt(d.certs,150)}).map(x=>{
      const prior=old.find(y=>norm(y.name)===norm(x.name))
      return prior?{...prior,name:x.name}:x
    })
  }
  return {...readLicenses(licenses,today),...strings(d,'role area travel mode remote station transport desired study status language contract site education preferredHours trips teamStyle industry portfolio'),
    ...strings(d,'remarks',600),...nums(d,'years max ot salary'),name:req(d.name,50),available:d.available?date(d.available):'',
    ...Object.fromEntries('commute day stay overtime pay areaRule modeRule remoteRule'.split(' ').map(k=>[k,choice(d[k]||'指定なし',['必須','希望','指定なし'])])),
    skills:skills.map(s=>({name:req(s.name,60),months:number(s.months,0,900),last:s.last?number(s.last,1970,2099):null,level:number(s.level,1,5),evidence:txt(s.evidence||'',150)})),self:marks(d.self)}
}
function job(d){
  const start=date(d.start),end=date(d.end)
  ensure(end>=start,'終了日は開始日以降にしてください。')
  return {...strings(d,'site dept contact owner shift transfer remote industry mode skills training manager chain command environment amenities transit entry system flag deadline'),...strings(d,'certs nice',4096),...strings(d,'support',600),
    ...nums(d,'years ot team salary walk beginners mentors'),task:req(d.task,600),title:req(d.title),client:req(d.client),city:req(d.city),count:number(d.count,1,1000),start,end,target:marks(d.target)}
}
export function seed(today){
  const jobs=[
    ['J01','生産管理システムの運用保守','三河モビリティ（架空）','愛知県豊田市','元町工場','Linux、Oracle','',2,3,'社内SE'],
    ['J02','工場ネットワーク監視','東海デバイス（架空）','愛知県刈谷市','刈谷センター','Linux、ネットワーク','CCNA',2,8,'インフラ'],
    ['J03','車載ソフトのテスト支援','三河モビリティ（架空）','愛知県豊田市','高岡工場','テスト、Excel VBA','',1,7,'QA・テスト'],
    ['J04','物流クラウド開発','中部リンク（架空）','愛知県名古屋市','名駅オフィス','Python、AWS','AWS 認定 SAA',1,10,'バックエンド'],
    ['J05','ヘルプデスク一次対応','西三河精機（架空）','愛知県岡崎市','岡崎第2工場','Windows','',1,4,'サポート']
  ].map(([id,title,client,city,site,skills,certs,count,team,dept],i)=>({
    id,title,client,city,site,skills,certs,count,team,dept,receivedOn:day(today,i<3?-70:-2),owner:'営業A',contact:'受入担当B',industry:i===3?'物流':'製造',
    shift:i===1?'交替勤務':'日勤',transfer:'なし',remote:i===3?'一部在宅':'出社',years:i===0?1:0,ot:10+i*2,salary:380+i*20,
    training:i===3?'なし':'OJT 1か月',nice:'手順書作成',task:['監視ログの調査と問い合わせ対応','一次切り分けと復旧手順の更新','テスト実施と結果の記録','クラウド機能の改修','PC設定と問い合わせの一次受付'][i],
    mode:'客先常駐',command:'派遣先の現場責任者',chain:'派遣元と派遣先の直接契約',amenities:'食堂、駐輪場',transit:'最寄り駅から徒歩15分',walk:15,beginners:1,mentors:1,
    support:'手順書あり・初月は先輩と作業',flag:'未確認',target:[2,2,4,3,4,3,4,3,2,3],
    start:day(today,i<3?-60:14),end:day(today,[21,42,12,104,90][i]),stage:['受注','受注','受注','受付済','依頼中'][i],demo:true,
    ...(i<3?{candidateOn:day(today,-66),proposal:{count,start:day(today,-60),plan:'初月の教育と定期フォローを実施'}}:{})
  }))
  const people=[
    ['E01','テスト会員 A','Linux、Oracle、Excel VBA、テスト、C#','基本情報技術者','社内SE'],
    ['E02','テスト会員 B','ネットワーク、Linux、Windows','CCNA','インフラ'],
    ['E03','テスト会員 C','テスト、Excel VBA、Windows','','QA・テスト'],
    ['E04','テスト会員 D','Python、AWS、Linux、Oracle','','バックエンド']
  ].map(([id,name,names,certs,role],i)=>({id,name,role,certs,years:3,status:'待機中',day:i===1?'指定なし':'必須',stay:'必須',mode:'客先常駐',modeRule:'希望',area:'愛知県',areaRule:'希望',
    max:60,commute:'必須',transport:'公共交通・バイク',desired:'業務改善と開発',ot:20,overtime:'希望',self:[2,2,4,3,4,3,4,3,2,3],verified:[null,null,3,3,4,null,4,null,null,null],proof:'研修課題・運用記録（架空）',checked:day(today,-60),
    skills:names.split('、').map((name,k)=>({name,months:36-6*k,last:+today.slice(0,4),level:k<2?4:3,evidence:'保守プロジェクト'})),
    history:[{id:'H01',title:'社内基盤の保守',industry:'製造',start:day(today,-650),end:day(today,-120),role:'運用メンバー',tasks:'調査、監視、報告',tech:names,result:'手順を標準化'}],
    travelTimes:{J01:45,J02:55,J03:35,J04:60,J05:50},demo:true}))
  const placements=jobs.slice(0,3).map((j,i)=>({id:'A0'+(i+1),job:j.id,person:people[i].id,start:j.start,end:j.end,owner:j.owner,closed:false,renewals:[],meetings:[],intent:{}}))
  placements[0].meetings.push({id:'M01',date:day(today,2),time:'14:00',kind:'本人面談',method:'オンライン',participants:'営業A、本人',agenda:'現在の負担と更新希望を確認',status:'予定',by:'sales'})
  placements[1].meetings.push({id:'M02',date:day(today,-4),time:'10:30',kind:'派遣先面談',method:'訪問',participants:'営業A、受入担当B',agenda:'研修の進捗',status:'実施済',memo:'手順の確認を継続する',next:day(today,5),by:'sales'})
  return {jobs,people,placements,offers:[],contacts:[],events:[]}
}

function saveRegistration(w,id,d,t){
  if(!('gender' in d||'age' in d))return
  const prev=staffRegister(w)[id]||{}
  const gender='gender' in d?choice(d.gender,['',...genders]):prev.gender||''
  const age='age' in d?(d.age===null||d.age===''?null:number(d.age,0,120)):prev.age??null
  const checked=age===null?'':age===prev.age?prev.checked||'':t
  ;(w.register??={})[id]={gender,age,checked,sample:!!prev.sample&&prev.age===age&&prev.gender===gender}
}

const internal=r=>['sales','hr'].includes(r)
const customer=r=>['client','lead'].includes(r)
const seeMeeting=(r,m)=>internal(r)||m.kind==='三者面談'||(customer(r)?m.kind==='派遣先面談':m.kind==='本人面談')
const visibleJob=j=>!j.internalOnly||!!j.proposal
export function project(w,r,who,scope){
  if(customer(r)){
    const jobs=w.jobs.filter(j=>visibleJob(j)&&j.client===scope)
    const allowed=new Set(jobs.map(j=>j.id))
    w={...w,jobs,placements:w.placements.filter(a=>allowed.has(a.job))}
  }
  if(internal(r)){const {portal,board,support,register,education,trainingLog,standby,...work}=w;return {...work,briefings:briefingView(w,r),offerReps:Object.fromEntries(w.jobs.map(j=>[j.id,w.portal?.reps?.find(x=>x.name===j.owner)?.key||'s:0'])),clearances:Object.fromEntries(w.people.map(p=>[p.id,clearance(w,p.id,tokyo())])),register:staffRegister(w),...developmentView(w)}}
  const mine=w.offers.filter(o=>o.person===who)
  const placements=w.placements.filter(p=>customer(r)||p.person===who).map(p=>({
    ...fields(p,'id job person start end owner closed'),
    meetings:p.meetings.filter(m=>seeMeeting(r,m)).map(m=>{const {privateNote,...visible}=m;return visible}),
    intent:customer(r)?{client:p.intent.client}:{engineer:p.intent.engineer},
    renewals:p.renewals.filter(n=>n.type==='派遣契約').map(n=>fields(n,'type decision date start end'))
  }))
  const relevant=new Set([...placements,...mine].map(p=>p.job))
  return {...(r==='engineer'?developmentView(w,who):{}),people:customer(r)?[]:w.people.filter(p=>p.id===who),
    jobs:w.jobs.filter(j=>customer(r)||relevant.has(j.id)).map(j=>{
      const {salary,reply,candidateOn,...shared}=j
      return customer(r)?{...shared,reply}:{...shared,salary,office:officeFor(w.portal,j.owner)}
    }),
    placements,offers:customer(r)?[]:mine,contacts:[],events:[]}
}
function change(w,role,who,b,t,contact){
  const {action,id,data:d={}}=b
  ensure(d&&typeof d==='object'&&!Array.isArray(d))
  const staff=internal(role),sales=role==='sales',client=customer(role),personal=role==='engineer'
  const event=(type,title)=>w.events.unshift({date:t,by:role,name:contact,type,title})
  const briefing=pid=>{
    allow(staff)
    preparePortal(w,t)
    saveBriefing(w,{desk:role,name:contact},pid,d,stamp(),ensure)
  }
  if(action==='briefing'){
    briefing(id)
  }else if(action==='contact'){
    allow(staff)
    const item={id:id||uid(),role:choice(d.role,Object.keys(rolesMap)),name:req(d.name,50),company:req(d.company),dept:txt(d.dept||'')}
    if(item.role==='sales')Object.assign(item,readOffice(d))
    if(id){
      const existing=find(w.contacts,id)
      if(existing.role==='sales'&&item.role!=='sales'){
        for(const k of ['pref','branch','district'])delete existing[k]
        const rep=w.portal?.reps?.find(x=>x.contactId===id)
        if(rep)delete rep.office
      }
      Object.assign(existing,item)
    }else w.contacts.push(item)
    event('担当者登録',item.name)
  }else if(action==='job'){
    allow(sales||client||role==='hr')
    const j=job(d)
    if(d.programs!==undefined){j.programs=validatePrograms(d.programs,t);j.programSample=false}
    if(staff)j.agency=txt(d.agency||'')
    if(client)j.salary=null
    if(id){
      const old=find(w.jobs,id)
      allow(staff||old.stage==='依頼中')
      ensure(!w.placements.some(p=>p.job===id)&&!old.proposal,'提案後は条件を固定します。別の依頼として登録してください。')
      if(client)j.salary=old.salary
      if(old.client!==j.client||old.city!==j.city||old.site!==j.site)delete old.location
      Object.assign(old,j)
    }else w.jobs.unshift({...j,id:uid(),receivedOn:t,internalOnly:!client,stage:client?'依頼中':'受付済'})
    event(id?'案件編集':client?'依頼登録':'案件受付',j.title)
  }else if(action==='candidateDate'){
    allow(staff)
    const j=find(w.jobs,id)
    const value=d.candidateOn?date(d.candidateOn):''
    ensure(!value||(value<=t&&(!j.receivedOn||value>=j.receivedOn)),'依頼日から本日までの日付を指定してください。')
    j.candidateOn=value
    event('候補者の社内提案日を記録',j.title)
  }else if(['receive','plan','order','decline','invite'].includes(action)){
    const j=find(w.jobs,id)
    if(action==='receive'){
      allow(sales&&j.stage==='依頼中')
      j.stage='受付済';j.owner=req(d.owner);event('依頼受付',j.title)
    }else if(action==='plan'){
      allow(sales&&['受付済','再調整'].includes(j.stage))
      j.proposal={count:number(d.count,1,j.count),start:date(d.start),plan:choice(d.plan,['初月の教育と定期フォローを実施','週次の進捗確認','常駐チームで支援','教育計画を別途相談'])}
      ensure(j.proposal.start>=j.start&&j.proposal.start<=j.end,'提案日は案件の開始日から終了日の間で指定してください。')
      j.stage='提案中';event('体制提案',j.title)
    }else if(action==='order'||action==='decline'){
      allow((sales||role==='client')&&j.stage==='提案中')
      j.stage=action==='order'?'受注':'再調整';j.reply=req(d.reply,300);event(j.stage,j.title)
    }else{
      allow(sales&&j.stage==='受注')
      const p=find(w.people,d.person)
      ensure(!w.offers.some(o=>o.person===p.id&&o.job===j.id&&['案内中','希望'].includes(o.status)),'既に案内済みです。')
      ensure(available({...j,count:j.proposal.count},w.placements,t)>0&&j.end>=t,'受注枠または案件期間を確認してください。')
      const test=compare(p,j,p.travelTimes[j.id],t)
      ensure(!test.hard.length,'必須の勤務条件が一致しません。')
      checkAssignment(w,p.id,t,d,ensure)
      const path=choice(d.path||paths[0],paths)
      ensure(path===paths[0]||d.verifiedPath==='yes','実際の募集区分と選考主体を確認してください。')
      w.offers.unshift({job:id,person:p.id,id:uid(),status:'案内中',date:t,by:contact,path,note:txt(d.note||'',500)})
      event('本人に案件を案内',j.title+' ／ '+p.name)
    }
  }else if(['training','removeTraining','standby'].includes(action)){
    allow(staff||(personal&&id===who&&action!=='standby'))
    const p=find(w.people,id)
    updateDevelopment(w,p,action,d,t,{ensure,req,txt,choice,date,number,find,strings})
    event(action==='standby'?'待機情報を更新':action==='training'?'受講履歴を保存':'受講履歴を削除',p.name)
  }else if(action==='mine'){
    allow(personal&&!w.people.some(p=>p.mine))
    const item=person(d,t)
    w.people.unshift({...item,id:uid(),mine:true,history:[],travelTimes:{}})
    event('本人シート作成',item.name)
  }else if(['person','history','travel','verify'].includes(action)){
    allow(staff||(personal&&id===who))
    if(action==='person'){
      const item=person(d,t,id?find(w.people,id):null)
      if(staff)item.agency=txt(d.agency||'')
      if(id)Object.assign(find(w.people,id),item)
      else w.people.unshift({...item,id:uid(),history:[],travelTimes:{}})
      if(staff)saveRegistration(w,id||w.people[0].id,d,t)
      if(staff&&'briefContext' in d)briefing(id||w.people[0].id)
      event('スキルシート更新',item.name)
    }else{
      const p=find(w.people,id)
      if(action==='history'){
        const item={...strings(d,'industry tech role team process'),...strings(d,'tasks result',600),title:req(d.title),start:date(d.start),end:date(d.end)}
        ensure(item.end>=item.start,'期間を確認してください。')
        if(d.key)Object.assign(find(p.history,d.key),item)
        else p.history.unshift({...item,id:uid()})
      }else if(action==='travel'){
        find(w.jobs,d.job)
        allow(staff||w.offers.some(o=>o.person===id&&o.job===d.job))
        p.travelTimes[d.job]=number(d.minutes,0,1000)
      }else{
        allow(staff)
        p.verified=marks(d.verified);p.proof=req(d.proof,300);p.checked=t
      }
      event('経歴・条件更新',p.name)
    }
  }else if(action==='respond'||action==='assign'){
    const o=find(w.offers,id),j=find(w.jobs,o.job),p=find(w.people,o.person)
    if(action==='respond'){
      allow((sales||(personal&&who===p.id))&&o.status==='案内中')
      o.status=choice(d.status,['希望','辞退']);o.response=txt(d.response||'',300);o.replied=t
      event('本人意向を記録',j.title)
    }else{
      allow(staff&&o.status==='希望'&&j.stage==='受注')
      checkAssignment(w,p.id,t,d,ensure)
      const plan=w.portal?.plans?.[o.id]
      ensure(!plan?.pending,'日程の相談を完了してください。')
      ensure(!o.path||o.path===paths[0]||plan?.result?.verdict==='合格','面接の合格通知後に配属を確定してください。')
      const start=date(d.start),end=date(d.end)
      ensure(start>=j.proposal.start&&end<=j.end&&end>=start&&end>=t,'受注期間内の有効な配属期間を指定してください。')
      ensure(!w.placements.some(a=>a.person===p.id&&a.start<=end&&a.end>=start),'この期間は他の配属と重複しています。')
      ensure(available({...j,count:j.proposal.count},w.placements,t)>0,'受注枠がありません。')
      const result=compare(p,{...j,start},p.travelTimes[j.id],t)
      ensure(!result.hard.length&&!result.unknown.length&&!result.cert.length&&!result.study.length,'勤務条件、必要技術、経験、資格、未確認項目を解消してから配属してください。')
      w.placements.unshift({id:uid(),job:j.id,person:p.id,owner:req(d.owner),start,end,replyBy:replyBy(d.replyBy,end),closed:false,renewals:[],meetings:[],intent:{}})
      o.status='配属済';event('配属確定',j.title+' ／ '+p.name)
    }
  }else if(action==='deadline'){
    allow(staff)
    const a=find(w.placements,id)
    ensure(!a.closed,'終了決定済みです。')
    a.replyBy=replyBy(d.replyBy,a.end)
    event('更新回答期限を変更',find(w.jobs,a.job).title)
  }else if(['meeting','intent','renew'].includes(action)){
    const a=find(w.placements,id),j=find(w.jobs,a.job)
    allow(!personal||a.person===who)
    if(action==='meeting'){
      const m={...strings(d,'participants method'),...strings(d,'memo tasks',700),agenda:req(d.agenda,350),date:date(d.date),time:req(d.time),next:d.next?date(d.next):'',
        kind:choice(d.kind,['本人面談','派遣先面談','三者面談','派遣元内部']),status:choice(d.status,['予定','実施済','延期','中止']),by:role}
      allow(seeMeeting(role,m))
      ensure(/^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)&&m.date>=a.start&&(!m.next||m.next>=m.date),'配属開始日以降の面談日時と次回日を確認してください。')
      ensure(m.status!=='実施済'||(m.date<=t&&m.memo),'実施済みの面談には実施日と記録が必要です。')
      if(staff)m.privateNote=txt(d.privateNote||'',700)
      if(d.key){
        const old=find(a.meetings,d.key)
        allow(staff||(old.by===role&&old.kind===m.kind))
        Object.assign(old,m)
      }else a.meetings.push({...m,id:uid()})
      event(m.kind+'・'+m.status,j.title)
    }else if(action==='intent'){
      const side=choice(d.side,['engineer','client'])
      allow(staff||(personal&&side==='engineer')||(role==='client'&&side==='client'))
      ensure(!a.closed,'終了決定済みです。')
      a.intent[side]={decision:choice(d.decision,['継続希望','終了希望','相談中']),reason:req(d.reason,500),date:t,by:role}
      event('更新意向',j.title)
    }else{
      const type=choice(d.type,['派遣契約','雇用契約'])
      allow(type==='派遣契約'?staff:role==='hr')
      const n={type,decision:choice(d.decision,['更新','更新なし','保留']),reason:req(d.reason,600),category:choice(d.category,['業務継続','業務完了','予算・体制変更','本人希望','就業条件の調整','確認待ち','その他']),follow:txt(d.follow||'',350),date:t,by:role,contact}
      if(type==='派遣契約'){
        ensure(!a.closed,'終了決定済みです。')
        n.intent=structuredClone(a.intent);n.previous=a.end;n.previousReplyBy=a.replyBy||''
        if(n.decision==='更新'){
          ensure(['engineer','client'].every(s=>a.intent[s]?.decision==='継続希望'),'双方の継続希望を確認してください。')
          n.start=day(a.end,1);n.end=date(d.end)
          ensure(n.end>=n.start,'新しい終了日は現在の終了日の翌日以降にしてください。')
          ensure(!w.placements.some(x=>x!==a&&x.person===a.person&&x.start<=n.end&&x.end>=n.start),'別の配属と期間が重複します。')
          a.end=n.end;a.replyBy='';a.intent={}
          if(j.end<n.end)j.end=n.end
        }
        if(n.decision==='更新なし')a.closed=true
      }else if(n.decision==='更新'){n.end=date(d.end);ensure(n.end>=t,'雇用契約の終了日を確認してください。')}
      a.renewals.unshift(n);event(type+'・'+n.decision,j.title)
    }
  }else ensure(false,'操作を確認してください。')
  w.events=w.events.slice(0,150)
}

export async function workRequest(req,db,preview=false,bucket=undefined,adminEmail=undefined){
  try{
    const owner=preview?'local-demo':req.headers.get('oai-authenticated-user-id')?.trim()
    ensure(owner,'ログインが必要です。',401)
    const url=new URL(req.url)
    const r=choice(url.searchParams.get('role')||'sales',Object.keys(rolesMap))
    const board=url.searchParams.get('board')
    if(board==='operator')ensure(await hasAdminAccess(req,db,preview,adminEmail),'管理者ログインが必要です。',403)
    const help=board==='support'||board==='operator'
    if(board)allow(['support','operator','client','agency','education','bulletins','markets'].includes(board)&&!url.searchParams.has('analysis')&&!url.searchParams.has('desk'))
    const record=help?(await db.prepare('SELECT revision,content FROM dispatch_workspaces WHERE owner_id=?').bind(owner).first()||{revision:null}):await db.prepare(`SELECT w.revision,w.content,(SELECT company FROM member_accounts WHERE owner_id=u.id) AS company_profile FROM (SELECT ? AS id) u
      LEFT JOIN dispatch_workspaces w ON w.owner_id=u.id
      WHERE EXISTS(SELECT 1 FROM site_memberships WHERE owner_id=u.id)
        OR EXISTS(SELECT 1 FROM member_accounts WHERE owner_id=u.id)`).bind(owner).first()
    if(board==='markets'){
      allow(req.method==='GET'&&r==='sales'&&!url.searchParams.has('as'))
      const orgs=record?.content?JSON.parse(record.content).portal?.organizations:null
      const items=[]
      for(const type of ['provider','client']){
        const org=orgs?.[type]
        if(org?.name&&Array.isArray(org.markets))items.push({type,name:org.name,reading:org.reading||'',markets:org.markets})
      }
      return send({items,revision:record?.revision??null})
    }
    if(url.searchParams.get('analysis')==='1'){
      allow(internal(r)&&req.method==='GET'&&!url.searchParams.has('desk'))
      const today=tokyo(),w=record?.content?JSON.parse(record.content):seed(today)
      const company=record?await db.prepare('SELECT company FROM member_accounts WHERE owner_id=?').bind(owner).first():null
      return send({today,registered:!!record,home:JSON.parse(company?.company||'{}')?.organization||'自社（派遣元）',
        people:w.people.map(p=>({...fields(p,'id agency name role years status available day stay max commute area areaRule ot overtime salary pay mode modeRule remote remoteRule travelTimes demo'),certs:currentLicenses(p,today),
           skills:p.skills.map(s=>fields(s,'name level months last')),history:p.history.map(h=>fields(h,'start end role tech industry process'))})),
        jobs:w.jobs.map(j=>({...fields(j,'id title agency dept client city site task start end skills certs count years shift transfer remote mode salary ot stage demo'),proposal:j.proposal&&fields(j.proposal,'count start')})),
        placements:w.placements.map(a=>fields(a,'job person start end')),
        declined:w.offers.filter(o=>o.status==='辞退').map(o=>fields(o,'job person'))})
    }
    if(!record&&['education','bulletins'].includes(board)&&req.method==='GET')return send({member:false})
    ensure(record,'会員登録が必要です。',403)
    const today=tokyo(),w=record.content?JSON.parse(record.content):seed(today)
    if(!board)prepareDevelopment(w,today)
    let who=url.searchParams.get('who')||w.people.find(p=>p.mine)?.id||w.people[0].id
    if(r==='engineer')find(w.people,who)
    const contactId=url.searchParams.get('as')
    const contact=contactId?find(w.contacts,contactId):null
    if(contact)allow(contact.role===r)
    let service
    if(board==='bulletins'){
      allow(r==='client'&&!contact&&req.method==='GET')
      const snapshot=jobBoard(w,{side:'client',today,job}).bulletins()
      const account=await db.prepare('SELECT active FROM member_accounts WHERE owner_id=?').bind(owner).first()
      const profile=JSON.parse(record.company_profile||'{}')
      const ownStats=url.searchParams.get('drivingStats')==='1'&&account?.active==='company'&&!profile?.department?.startsWith('派遣先')
      const drivingStats=ownStats?providerDrivingStats(w,today,profile):undefined
      return send({...snapshot,canDetail:account?.active==='company',drivingStats,member:true,revision:record.revision,today})
    }
    if(help)service=tickets(w,board==='operator')
    else if(board==='education'){
      allow(internal(r)&&!contact)
      service=catalogService(w,url.searchParams.get('org'),today)
    }else if(board){
      allow(board==='client'?r==='client':r==='sales')
      const profile=board==='client'?await db.prepare('SELECT company FROM member_accounts WHERE owner_id=?').bind(owner).first():null
      const company=JSON.parse(profile?.company||'{}')
      service=jobBoard(w,{side:board,scope:url.searchParams.get('org'),organization:company?.department?.startsWith('派遣先')?company.organization:'',contact,today,job})
    }
    const clients=()=>customer(r)?contact?[contact.company]:[...new Set(w.jobs.filter(visibleJob).map(j=>j.client))]:[]
    let scope=customer(r)?contact?.company||url.searchParams.get('client')||clients()[0]:''
    if(customer(r)&&!service)allow(clients().includes(scope))
    const desk=url.searchParams.get('desk')
    if(desk)preparePortal(w,today)
    if(w.portal&&record.company_profile){
      const profile=JSON.parse(record.company_profile)
      const type=profile?.department?.startsWith('派遣先')?'client':'provider'
      // Retain profile defaults only for this request. Never copy account data into workspace JSON.
      Object.defineProperty(w.portal,'profileNames',{value:{[type]:profile?.organization}})
    }
    const me=desk?deskActor(w,desk,url.searchParams.get('actor')):null
    let revision=record.revision
    if(url.searchParams.get('summary')==='matching'){
      allow(req.method==='GET'&&me&&!service&&!contact&&['engineer','freelance'].includes(me.desk))
      return send({profile:matchingProfile(w,me,today),revision})
    }
    const personal=['engineer','freelance','sales'].includes(me?.desk)
    if(url.searchParams.has('vehiclePhoto')){
      allow(personal&&req.method==='GET'&&!service&&[null,'same-origin','none'].includes(req.headers.get('sec-fetch-site')))
      return await getVehiclePhoto(bucket,owner,me,personalVehicles(w,me),url.searchParams.get('vehiclePhoto'))
    }
    if(url.searchParams.has('vehicleGender')){
      allow(req.method==='GET'&&!service&&me?.desk==='client')
      const gender=url.searchParams.get('vehicleGender')
      ensure([...genders,unrecorded].includes(gender))
      return send({applications:matchingApplications(w,me,today,gender),revision})
    }
    if(req.method==='POST'){
      allow(req.headers.get('x-itja-request')==='work'&&req.headers.get('content-type')?.split(';')[0]==='application/json'&&[null,'none','same-origin'].includes(req.headers.get('sec-fetch-site')))
      const upload=personal&&req.headers.get('x-vehicle-photos')==='1'
      const raw=upload?await readVehicleUpload(req):await req.text()
      // Education can contain 50 schools and 50 careers with six multiline fields each.
      // Keep the original limits for transport and other requests.
      const engineerForm=me?.desk==='engineer'&&!service
      ensure(upload||raw.length<=(engineerForm?800000:50000),'入力が長すぎます。')
      let b
      try{b=JSON.parse(raw)}catch{ensure(false)}
      if(!upload&&raw.length>50000)ensure((b?.action==='engineerCommute'&&raw.length<=140000)||(b?.action==='engineerSection'&&b.id==='education'),'入力が長すぎます。')
      ensure(b&&typeof b==='object'&&b.revision===revision,'別の画面で変更されています。読み直してください。',409)
      const vehicleEdit=personal&&!service&&((b.action==='engineerSection'&&b.id==='vehicles')||['vehicleApply','parkingApply'].includes(b.action))
      const changes=b.vehiclePhotos
      if(upload||changes!==undefined){
        allow(vehicleEdit&&upload&&Array.isArray(changes))
        delete b.vehiclePhotos
        ensure(JSON.stringify(b).length<=50000,'入力が長すぎます。')
      }
      const before=vehicleEdit?photoIds(personalVehicles(w,me)):null
      if(service){
        ensure(b.data&&typeof b.data==='object'&&!Array.isArray(b.data))
        service.change(b)
      }else if(me&&['invite','respond'].includes(b.action)){
        if(b.action==='invite')allow(me.desk==='sales'&&deskData(w,me,today).planning.orders.some(j=>j.id===b.id))
        else allow(me.desk==='engineer')
        change(w,me.desk,me.key.slice(2),b,today,me.name)
        afterWork(w,b,today,me.desk)
      }else if(me&&['training','removeTraining'].includes(b.action)){
        allow(me.desk==='engineer')
        const pid=me.key.slice(2)
        change(w,'engineer',pid,{...b,id:pid},today,me.name)
      }else if(me)changePortal(w,me,b,today)
      else{
      if(customer(r)){
        if(b.action==='job'&&!b.id){
          if(contact)allow(b.data?.client?.trim()===scope)
        }else{
          const id=['intent','meeting'].includes(b.action)?find(w.placements,b.id).job:b.id
          allow(project(w,r,who,scope).jobs.some(j=>j.id===id))
          if(b.action==='job')allow(b.data?.client===scope)
        }
      }
      // Reserve the displayed numbers of existing members before prepending a new person.
      if(!b.id&&['mine','person'].includes(b.action))preparePortal(w,today)
      change(w,r,who,b,today,contact?.name||rolesMap[r])
      if(b.action==='mine')who=w.people[0].id
      if(customer(r)&&b.action==='job'&&!b.id)scope=w.jobs[0].client
      afterWork(w,b,today,r)
      }
      const commit=async()=>{
        const content=JSON.stringify(w),next=uid()
        ensure(new TextEncoder().encode(content).length<1550000,'試作版の保存容量に達しました。')
        const saved=revision?await db.prepare('UPDATE dispatch_workspaces SET content=?,revision=?,updated_at=CURRENT_TIMESTAMP WHERE owner_id=? AND revision=? RETURNING revision').bind(content,next,owner,revision).first():
          await db.prepare('INSERT INTO dispatch_workspaces(owner_id,revision,content) VALUES(?,?,?) ON CONFLICT(owner_id) DO NOTHING RETURNING revision').bind(owner,next,content).first()
        ensure(saved,'他の画面で変更されています。読み直してください。',409)
        return next
      }
      revision=vehicleEdit?await saveWithPhotos(bucket,owner,me,before,personalVehicles(w,me),changes||[],commit):await commit()
    }else ensure(req.method==='GET','未対応の操作です。',405)
    if(service)return send({...service.view(),revision,today})
    if(me){
      const result=deskData(w,deskActor(w,desk,me.key),today)
      if(url.searchParams.get('summary')==='career')return send({profile:result.careerStats?.profile??null,revision})
      if(url.searchParams.get('summary')==='1')return send({unread:result.unread,revision})
      return send({...result,today,revision})
    }
    // Only the owner can simulate different roles in this isolated, non-shared workspace.
    return send({...project(w,r,who,scope),clients:clients(),scope,hasMine:r==='engineer'&&w.people.some(p=>p.mine),revision,today,contact:contact?.name||'',role:r})
  }catch(e){
    return e.code&&Number.isInteger(e.code)&&e.code>=400&&e.code<500?send({message:e.message},e.code):send({message:'データを保存または取得できません。再度お試しください。'},503)
  }
}
