import {agencyPrograms} from '../public/education-model.js'
import {states,certificates,steps,standbyInfo,opportunities,placementPreferences} from '../public/development-model.js'
import {norm,day} from '../public/work-model.js'

export function developmentView(w,who){
  const live=w.portal?.promo
  const provider=live?{name:live.company,programs:live.programs||[]}:
    {name:'三河テックパートナーズ（架空）',programs:agencyPrograms(),sample:true}
  const trainingLog=(w.trainingLog||[]).filter(r=>!who||r.person===who)
  return who?{trainingLog,provider}:{trainingLog,provider,standby:w.standby||{}}
}

// Keep sample values tied to the dates in the original fixture, even when the demo is reopened later.
export function prepareDevelopment(w,today){
  const demo=w.people.find(p=>p.id==='E04'&&p.demo&&p.name==='テスト会員 D')
  const anchor=w.jobs.find(j=>j.id==='J01'&&j.demo)?.start
  if(!demo||!anchor||w.placements.some(a=>a.person===demo.id))return
  // Only the untouched, explicitly marked sample has a pre-confirmed preference.
  const example=w.standby?.E04
  if(example?.sample&&example.since===day(anchor,54)&&!example.redeploy){
    Object.assign(example,{previousEnd:day(example.since,-1),redeploy:'希望する'})
  }
  if(w.standby||w.trainingLog)return
  const t=day(anchor,60)
  if(t>today)return
  w.standby={E04:{since:day(t,-6),previousEnd:day(t,-7),redeploy:'希望する',daily:12000,extra:3000,step:'本人に相談',owner:'営業A',follow:day(t,2),sample:true}}
  w.trainingLog=[{id:'demo-course',person:demo.id,name:'Linux 運用の復習',org:'社内研修（架空）',
    status:'修了',start:day(t,-5),end:day(t,-3),skills:'Linux',result:'演習合格',certificate:'取得済み',reference:'DEMO-01',sample:true}]
}

function link(value,ensure){
  if(!value)return ''
  let u
  try{u=new URL(value)}catch{}
  ensure(u&&u.protocol==='https:'&&!u.username&&!u.password&&!/\s/.test(value)&&/^https:\/\//i.test(value),'修了証のリンクは https:// で始まるURLを指定してください。')
  return u.href
}
export function updateDevelopment(w,p,action,d,t,rules){
  const {ensure,req,txt,choice,date,number,find,strings}=rules
  if(action==='standby'){
    const row=standbyInfo({...w,today:t},p)
    ensure(row,'稼働中のため待機登録はできません。')
    const since=date(d.since)
    ensure(since<=t&&since>=row.earliest,'待機開始日は前の配属が終わった翌日から本日までで指定してください。')
    const candidate=txt(d.candidate??'',60)
    if(candidate)ensure(!row.next&&opportunities({...w,today:t},p).some(x=>x.j.id===candidate),'候補案件の期間・条件・空き枠を確認してください。')
    const money=v=>v==null||v===''?null:number(v,0,100000000)
    const redeploy=choice(d.redeploy??'未確認',placementPreferences)
    const previousEnd=row.prior?.end||(d.previousEnd?date(d.previousEnd):'')
    ensure(!previousEnd||previousEnd<since,'前回の派遣契約終了日は待機開始日より前にしてください。')
    ensure(redeploy!=='希望する'||previousEnd,'別案件への派遣を希望する場合は前回の契約終了日を確認してください。')
    const item={since,previousEnd,redeploy,daily:money(d.daily),extra:money(d.extra),step:choice(d.step,steps),
      ...strings(d,'owner',80),...strings(d,'note',500),follow:d.follow?date(d.follow):'',candidate}
    ensure(!item.follow||item.follow>=since,'次回対応日は待機開始日以降にしてください。')
    ;(w.standby??={})[p.id]=item
    return
  }
  const all=w.trainingLog??=[]
  const mine=all.filter(l=>l.person===p.id)
  if(action==='removeTraining'){
    const row=find(mine,d.key)
    w.trainingLog=all.filter(l=>l!==row)
    return
  }
  const old=d.key?find(mine,d.key):null
  const status=choice(d.status,states)
  const start=date(d.start),end=d.end?date(d.end):''
  ensure(!end||end>=start,'終了日は開始日以降にしてください。')
  ensure(status!=='受講中'||start<=t,'受講中の開始日は本日以前にしてください。')
  ensure(status!=='修了'||(end&&end<=t),'修了した研修には本日以前の修了日を入力してください。')
  const name=req(d.name,120)
  ensure(!mine.some(x=>x!==old&&norm(x.name)===norm(name)&&x.start===start),'開始日と研修名が同じ記録があります。既存の履歴を編集してください。')
  const certificate=choice(d.certificate||'未確認',certificates)
  ensure(certificate!=='取得済み'||status==='修了','修了証を取得済みにする場合は受講状況を修了にしてください。')
  const item={id:old?.id||crypto.randomUUID(),person:p.id,name,start,end,status,certificate,
    ...strings(d,'org result reference',150),...strings(d,'skills',240),...strings(d,'note',500),
    url:link(txt(d.url??'',600),ensure),updated:t}
  if(old)all[all.indexOf(old)]=item
  else all.unshift(item)
}
