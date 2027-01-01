import {day} from '../public/work-model.js'
import {activeAlert,brief,routes,orderedAlerts} from '../public/publication.js'

// The recruitment request is explicitly supplied by the issuer, never inferred from overtime or delays.
export function validateAlert(value,terms,today,{check,need}){
  const until=need(value?.until,10)
  check(/^20\d\d-\d\d-\d\d$/.test(until)&&Number.isFinite(Date.parse(until))&&day(until,0)===until&&until>=today&&until<=terms.end,'警報の期限は本日から勤務終了日までで指定してください。')
  const result={until,reason:need(value.reason,240)}
  if(value.role)result.role=need(value.role,60)
  if(value.situation)result.situation=need(value.situation,180)
  for(const k of ['cause','weekend','plan'])if(value[k])result[k]=need(value[k],180)
  for(const [k,max] of [['incident',5],['progress',100]])if(value[k]!=null){
    check(Number.isInteger(value[k])&&value[k]>=0&&value[k]<=max,'開発状況と進捗率を確認してください。')
    result[k]=value[k]
  }
  for(const k of ['occurred','due'])if(value[k]){
    const t=need(value[k],16)
    check((k==='due'?/^20\d\d-\d\d-\d\d$/:/^20\d\d-\d\d-\d\dT\d\d:\d\d$/).test(t)&&Number.isFinite(Date.parse(t))&&day(t.slice(0,10),0)===t.slice(0,10),'問題発生日時と解除予定日を確認してください。')
    result[k]=t
  }
  if(value.secured!=null){
    check(Number.isInteger(value.secured)&&value.secured>=0&&value.secured<=terms.count,'確保済み人数を募集人数の範囲で指定してください。')
    result.secured=value.secured
  }
  let total=0
  for(const [id,label] of routes){
    const {count,level}=value[id]||{}
    check(Number.isInteger(count)&&count>=0&&count<=1000&&Number.isInteger(level)&&level>=0&&level<=5&&(count>0)===(level>0),label+'の募集人数と緊急度を確認してください。')
    result[id]={level,count}
    total+=count
  }
  check(total>0&&total===terms.count,'派遣とフリーランスの合計を求人の募集人数に合わせてください。')
  return result
}
export function publicPosts(posts,today){
  return posts.filter(p=>p.status==='発行中'&&p.terms.end>=today&&p.targets.some(a=>!a.paused)).map(p=>{
    const keys='title task city site dept shift remote skills certs nice years beginners training ot transit support count start end transfer environment'.split(' ')
    return {id:p.id,client:p.client,version:p.version,source:p.source,updated:p.updated,alert:activeAlert(p,today),
      terms:Object.fromEntries(keys.map(k=>[k,p.terms[k]]))}
  }).sort(orderedAlerts)
}
// Project live system notices from one source. Only per-recipient read markers are persisted.
export function urgentMail(w,me,today){
  if(!['sales','agency'].includes(me.desk))return []
  const rep=w.portal.reps.find(r=>r.key===me.key)
  const org=w.contacts.find(c=>c.role==='sales'&&c.id===rep?.contactId)?.company||rep?.office?.company
  return (w.board?.posts||[]).filter(p=>activeAlert(p,today)&&p.targets.some(a=>!a.paused&&(!org||a.name===org)))
    .sort(orderedAlerts).map(p=>{
      const {alert:a,terms:j}=p,id='hot-'+p.id+'-'+p.alertId
      const body=[p.client+' ／ '+[j.city,j.site,j.dept].filter(Boolean).join(' '),brief(a),'募集理由　'+a.reason,'警報期限　'+a.until,
        '業務　'+j.task,'勤務期間　'+j.start+' 〜 '+j.end,[j.shift,j.remote].filter(Boolean).join(' ／ '),
        j.skills&&'必須スキル　'+j.skills,j.years!=null&&'必要経験　'+j.years+'年',j.certs&&'必須ライセンス　'+j.certs,j.nice&&'歓迎条件　'+j.nice]
      return {post:p,notice:{id,thread:id,from:'system',to:me.key,at:p.alertAt,read:!!p.alertReads?.includes(me.key),bulletin:p.id,
        title:'【超特大炎上警報】'+j.title,body:body.filter(Boolean).join('\n')}}
    })
}
