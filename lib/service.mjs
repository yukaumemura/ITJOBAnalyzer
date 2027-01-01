import {requestStages} from '../public/operations-model.js'
import {validatePrograms} from './education.mjs'
import {samplePrograms} from '../public/education-model.js'
import {day,norm} from '../public/work-model.js'
import {locations} from './locations.mjs'
import {afterWork} from './portal.mjs'
import {publicPosts,validateAlert} from './alerts.mjs'
import {brief,activeAlert,priority} from '../public/publication.js'
const uid=()=>crypto.randomUUID()
const now=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,16).replace('T',' ')
function check(ok,message='入力内容を確認してください。',code=400){
  if(!ok)throw Object.assign(new Error(message),{code})
}
function allow(ok){check(ok,'この画面では操作できません。',403)}
function text(s,n=120,required=false){
  s=s??''
  check(typeof s==='string'&&s.trim().length<=n&&(!required||s.trim())&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s),'必須項目と入力文字数を確認してください。')
  return s.trim()
}
const pick=(s,list)=>{check(list.includes(s),'選択項目を確認してください。');return s}
const need=(s,n=120)=>text(s,n,true)
const categories=['操作方法','会員登録・ログイン','求人・派遣の依頼','データの誤り','不具合','ご意見・その他']
export function tickets(w,operator){
  const items=w.support??=[]
  const change=({action,id,data:d})=>{
    const at=now(),body=need(d.body,1600)
    if(action==='ticket'){
      allow(!operator)
      items.unshift({id:uid(),no:'Q-'+String(items.length+1).padStart(5,'0'),title:need(d.title,90),category:pick(d.category,categories),
        page:text(d.page,90),status:'受付済み',updated:at,thread:[{body,at,operator:false}]})
      return
    }
    const item=items.find(x=>x.id===id)
    check(item,'お問い合わせが見つかりません。',404)
    allow(action===(operator?'answer':'followup'))
    item.status=operator?pick(d.status,['対応中','回答済み','解決済み']):'受付済み'
    item.updated=at
    item.thread.push({operator,at,body})
    items.splice(items.indexOf(item),1)
    items.unshift(item)
  }
  return {change,view:()=>({items,categories,operator})}
}

const sampleAgencies=['東海テックスタッフ（架空）','三河ITパートナーズ（架空）','中部エンジニアサービス（架空）']
const unique=arr=>[...new Set(arr.filter(Boolean))]
const entry=name=>({name,paused:false,read:false})
const base=()=>({target:Array(10).fill(null),mode:'客先常駐',shift:'未確認',remote:'未確認',transfer:'未確認',training:'未確認'})
function sample(t){
  return [
    ['P001','車載システムの評価支援','高岡工場','テスト、Excel','試験項目に沿って実機を操作し、結果を記録します。','発行中',2],
    ['P002','社内ヘルプデスク','本社','Windows','パソコンの初期設定と問い合わせの一次対応を担当します。','下書き',1],
    ['P003','工場ネットワーク運用','元町工場','Linux、ネットワーク','ログの確認、障害の切り分け、手順書の更新を行います。','停止中',1]
  ].map(([id,title,site,skills,task,status,count],i)=>{
    const client='三河モビリティ（架空）',at=day(t,-i-1)+' 10:00'
    return {id,client,status,demo:true,version:i===1?0:1,updated:at,terms:{...base(),title,client,city:'愛知県豊田市',site,task,skills,count,start:day(t,14),end:day(t,105),shift:'日勤',remote:'出社',years:i===2?1:0,training:'OJT 1か月',contact:'受入担当B'},
      targets:sampleAgencies.slice(0,i===0?2:1).map(name=>({...entry(name),issuedAt:at})),withdrawn:[],history:[{at,action:status,note:'サンプル'}]}
  })
}
function names(values){
  check(Array.isArray(values)&&values.length<=30,'発行先は30社まで選択できます。')
  const list=values.map(s=>need(s,100))
  check(new Set(list.map(norm)).size===list.length,'同じ派遣会社が複数回指定されています。')
  return list
}
function terms(raw,client,job,partial){
  check(raw&&typeof raw==='object'&&!Array.isArray(raw))
  const input={...base(),...raw,client,title:need(raw.title),owner:'',salary:null,target:base().target}
  const empty={}
  if(partial){
    for(const key of ['city','task','start','end','count']){
      if(input[key]==null||input[key]===''){
        empty[key]=''
        input[key]=({city:'未入力',task:'未入力',start:'2000-01-01',end:'2099-12-31',count:1})[key]
      }
    }
  }
  const validated=job(input)
  check(validated.beginners==null||!input.count||empty.count===''||validated.beginners<=validated.count,'未経験者の受入枠は募集人数以内にしてください。')
  return {...validated,...empty}
}
function statusFor(p,a){
  if(!a||p.status==='削除済み'||p.status==='下書き')return '取り下げ'
  if(p.status==='発注済み')return p.awarded===a.name?'受注':'募集終了'
  return a.paused||p.status==='停止中'?'停止中':'発行中'
}
function inboxItem(p,name,today){
  const a=p.targets.find(x=>x.name===name),status=statusFor(p,a)
  const result={id:p.id,client:p.client,version:p.version,status,updated:p.updated,demo:p.demo}
  if(status==='取り下げ')return result
  return {...result,alert:status==='発行中'?activeAlert(p,today):null,terms:p.terms,issuedAt:a.issuedAt,firstReplyAt:a.firstReplyAt,read:a.read,reply:a.reply,jobId:status==='受注'?p.jobId:undefined}
}
export function jobBoard(w,{side,scope,organization,contact,today,job}){
  const management=side==='client'
  const board=w.board??={posts:sample(today),clients:[],agencies:[]}
  const sites=management?locations(w,board,{check,text,need,pick,allow,today}):null
  board.education??=[]
  const clients=unique([organization,...board.clients,...(board.locations||[]).map(l=>l.client),...w.contacts.filter(c=>['client','lead'].includes(c.role)).map(c=>c.company),...w.jobs.filter(j=>!j.internalOnly||j.proposal).map(j=>j.client),...board.posts.map(p=>p.client),...board.education.map(x=>x.org)])
  const agencies=unique([...sampleAgencies,...board.agencies,...(w.portal?.reps||[]).map(r=>r.office?.company),w.portal?.organizations?.provider?.name,...w.contacts.filter(c=>['sales','hr'].includes(c.role)).map(c=>c.company),...w.jobs.map(j=>j.agency),...w.people.map(p=>p.agency)])
  const list=contact?[contact.company]:management?clients:agencies
  let org=scope||list[0]
  allow(list.includes(org))
  let focus=''
  const stored=()=>board.education.find(x=>x.org===org)
  const demo=()=>org==='三河モビリティ（架空）'&&!stored()
  const current=()=>stored()?.programs??(demo()?samplePrograms('C007').slice(0,2):[])
  function view(){
    const items=management?board.posts.filter(p=>p.client===org):
      board.posts.filter(p=>(p.status!=='下書き'&&p.targets.some(r=>r.name===org))||p.withdrawn.includes(org)).map(p=>inboxItem(p,org,today)).sort((a,b)=>priority(b.alert)-priority(a.alert))
    return {items,org,stages:management?requestStages(w.jobs.filter(j=>j.client===org&&(!j.internalOnly||j.proposal)),w.placements||[],today,true):undefined,programs:management?current():undefined,programSample:management&&demo(),locations:sites?.forOrg(org),organizations:list,agencies:management?agencies:undefined,focus}
  }
  function change({action,id,data:d}){
    const at=now()
    if(['saveLocation','archiveLocation','restoreLocation'].includes(action)){
      allow(management)
      return sites.change(org,action,id,d,at)
    }
    if(action==='savePrograms'){
      allow(management)
      const programs=validatePrograms(d.programs,today)
      board.education=board.education.filter(x=>x.org!==org)
      board.education.push({org,programs})
      return
    }
    if(action==='addClient'){
      allow(management&&!contact)
      const name=need(d.name,80)
      check(!clients.some(c=>norm(c)===norm(name)),'登録済みの企業です。')
      board.clients.unshift(name);clients.unshift(name);org=name
      return
    }
    const fromMarket=action==='issueAlert'
    if(fromMarket){
      allow(management&&!contact&&!id)
      const company=need(d.company,80)
      org=clients.find(x=>norm(x)===norm(company))||company
      if(!clients.includes(org)){board.clients.push(org);clients.push(org)}
      const source=need(d.source,60)
      check(!board.posts.some(x=>x.client===org&&x.source===source&&['発行中','停止中'].includes(x.status)&&x.terms.end>=today),'発行済みの案件です。「求人操作」から修正・更新や再掲載ができます。')
      check(d.alert,'募集の緊急度を設定してください。')
      action='issue'
    }
    const p=board.posts.find(x=>x.id===id)
    const log=(x,action,note='')=>{
      x.updated=at;focus=x.id
      x.history.unshift({at,action,note,title:x.terms.title,version:x.version})
      board.posts.splice(board.posts.indexOf(x),1);board.posts.unshift(x)
    }
    function broadcast(x,value){
      const alert=validateAlert(value,x.terms,today,{check,need})
      for(const name of agencies){
        if(!x.targets.some(a=>a.name===name))x.targets.push({...entry(name),issuedAt:at})
      }
      x.withdrawn=x.withdrawn.filter(name=>!x.targets.some(a=>a.name===name))
      x.alert=alert;x.alertId=uid();x.alertReads=[];x.alertAt=at
      log(x,'超特大炎上警報',brief(alert)+'　期限 '+alert.until+'　'+alert.reason+'　発行先 '+x.targets.filter(a=>!a.paused).length+'社（個別停止を除く）')
    }
    if(['saveDraft','issue','edit'].includes(action)){
      allow(management)
      if(id)allow(p?.client===org)
      const draft=action==='saveDraft'
      if(action==='edit')allow(p&&['発行中','停止中'].includes(p.status))
      else allow(!p||p.status==='下書き')
      if(d.locationId==='keep')allow(p?.terms.location)
      const location=d.locationId==='keep'?p.terms.location:d.locationId?sites.snapshot(org,d.locationId):null
      const data=terms(location?{...d.terms,city:location.city,site:location.name}:d.terms,org,job,draft)
      if(location)data.location=location
      // Keep the original terms unless the client explicitly attaches an updated copy.
      const policy=d.educationMode??(p?.terms.programs?'keep':'none')
      check(['keep','latest','none'].includes(policy),'添付する研修情報を選択してください。')
      if(policy==='keep'){
        allow(p?.terms.programs)
        data.programs=p.terms.programs
        data.programSample=p.terms.programSample
      }else if(policy==='latest'){
        data.programs=current()
        data.programSample=demo()
      }
      check(!d.alert||Array.isArray(d.targets??[]))
      const destinations=d.alert&&!draft?unique([...agencies,...names((d.targets??[]).filter(name=>!agencies.includes(name)))]):names(d.targets)
      check(draft||destinations.length,'派遣会社を1社以上選んでください。')
      check(draft||data.end>=today,'終了日が過ぎている求人は発行できません。')
      for(const name of destinations){
        const same=agencies.find(s=>norm(s)===norm(name))
        check(!same||same===name,'発行先の名称が登録済みの企業と重複しています。')
        if(!same){agencies.push(name);board.agencies.push(name)}
      }
      const x=p||{id:uid(),client:org,version:0,targets:[],withdrawn:[],history:[]}
      if(!p)board.posts.push(x)
      const sent=x.status&&x.status!=='下書き'
      if(sent){
        const removed=x.targets.filter(a=>!destinations.includes(a.name)).map(a=>a.name)
        x.withdrawn=unique([...x.withdrawn,...removed])
        if(removed.length)log(x,'発行先から除外',removed.join('、'))
      }
      const paused=x.targets.filter(a=>a.paused).map(a=>a.name)
      x.targets=destinations.map(name=>({...entry(name),...(!draft?{issuedAt:at}:{}),paused:!!sent&&paused.includes(name)}))
      if(!draft)x.withdrawn=x.withdrawn.filter(s=>!destinations.includes(s))
      if(fromMarket){x.source=need(d.source,60);x.demo=true}
      x.terms=data
      x.status=draft?'下書き':sent&&x.status==='停止中'?'停止中':'発行中'
      if(!draft)x.version++
      if(x.status==='発行中'&&x.targets.every(a=>a.paused))x.status='停止中'
      if(!draft&&!d.alert&&x.alert){delete x.alert;log(x,'警報解除')}
      log(x,draft?'下書き保存':sent?'修正 第'+x.version+'版':'発行 第'+x.version+'版',destinations.join('、'))
      if(!draft&&d.alert)broadcast(x,d.alert)
      return
    }
    check(p,'求人が見つかりません。',404)
    if(!management){
      const a=p.targets.find(a=>a.name===org)
      allow(a&&statusFor(p,a)==='発行中')
      if(action==='readJob'){a.read=true;log(p,'確認済み',org);return}
      allow(action==='replyJob')
      check(p.terms.end>=today,'勤務終了日を過ぎています。')
      const result=pick(d.result,['対応可','辞退'])
      a.read=true
      a.firstReplyAt??=a.reply?.at||at
      a.reply={result,owner:need(d.owner,60),note:text(d.note,400),at}
      log(p,result,org)
      return
    }
    allow(p.client===org)
    const on=p.status==='発行中',off=p.status==='停止中'
    if(action==='setAlert'||action==='clearAlert'){
      allow(on&&p.terms.end>=today)
      if(action==='setAlert')broadcast(p,d.alert)
      else{
        allow(p.alert)
        delete p.alert
        log(p,'警報解除','通常掲載を継続')
      }
      return
    }
    if(action==='pause'||action==='resume'){
      const pause=action==='pause'
      allow(pause?on:off)
      check(pause||p.terms.end>=today,'終了日を更新してから再開してください。')
      p.status=pause?'停止中':'発行中'
      if(!pause&&p.targets.every(a=>a.paused))p.targets.forEach(a=>a.paused=false)
      log(p,p.status,text(d.reason,300))
    }else if(action==='remove'){
      allow(on||off||p.status==='下書き')
      if(on||off)p.withdrawn=unique([...p.withdrawn,...p.targets.map(a=>a.name)])
      delete p.alert
      p.status='削除済み'
      log(p,'削除',text(d.reason,300))
    }else if(action==='restore'){
      allow(p.status==='削除済み')
      p.status='下書き';p.targets=p.targets.map(a=>entry(a.name))
      log(p,'下書きに復元')
    }else if(action==='pauseOne'||action==='resumeOne'||action==='award'){
      allow(on)
      const target=p.targets.find(a=>a.name===d.agency)
      allow(target)
      if(action!=='award'){
        const pause=action==='pauseOne'
        allow(pause!==target.paused)
        check(pause||p.terms.end>=today,'勤務終了日を更新してください。')
        target.paused=pause
        if(p.targets.every(a=>a.paused))p.status='停止中'
        log(p,pause?'個別停止':'個別再開',target.name)
        return
      }
      allow(!target.paused&&target.reply?.result==='対応可')
      check(p.terms.end>=today,'勤務終了日を過ぎています。')
      const j={...job(p.terms),receivedOn:target.issuedAt?.slice(0,10)||'',location:p.terms.location,programs:p.terms.programs,programSample:p.terms.programSample,agency:target.name,owner:target.reply.owner,stage:'受注',id:uid(),publication:p.id,
        proposal:{count:p.terms.count,start:p.terms.start,plan:target.reply.note||'教育計画を別途相談'},reply:'発注を確定',demo:!!p.demo}
      w.jobs.unshift(j);p.jobId=j.id;p.awarded=target.name;p.status='発注済み'
      log(p,'発注確定',target.name)
      afterWork(w,{action:'order',id:j.id},today,'client')
    }else check(false,'操作を確認してください。')
  }
  return {change,view,bulletins:()=>({items:publicPosts(board.posts,today),agencyCount:agencies.length})}
}
