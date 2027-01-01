import {staffDesks,contexts,topics,responses} from '../public/briefing-model.js'

export function briefingView(w,desk){
  if(!staffDesks.includes(desk))return undefined
  return w.people.map(p=>({
    id:p.id,name:p.name,role:p.role,record:w.portal?.briefings?.[p.id]??null,
    prefs:[p.area&&'希望地域 '+p.area,p.max!=null&&'片道 '+p.max+'分以内',
      p.day==='必須'&&'日勤のみ',p.stay==='必須'&&'転居なし',p.desired&&'希望業務 '+p.desired].filter(Boolean)
  }))
}

// The actor and time come from the current desk. No remarks, employer flags,
// risk labels, or other fields from the form are copied into the record.
export function saveBriefing(w,me,id,d,at,check){
  check(staffDesks.includes(me.desk),'派遣元の担当者だけが記録できます。',403)
  check(w.people.some(p=>p.id===id),'所属エンジニアを確認してください。',404)
  check(contexts.includes(d.briefContext),'入社時の状況を選択してください。')
  const records=w.portal.briefings??={}
  const previous=records[id]
  const actor={at,by:me.name}
  const items={}
  let changed=d.briefContext!==(previous?.context??contexts[0])
  for(const [k] of topics){
    const v=d['brief_'+k],old=previous?.items[k]
    check(responses.includes(v),'各項目の確認状況を選択してください。')
    if(v!==(old?.value??responses[0]))changed=true
    if(v!==responses[0])items[k]=old?.value===v?old:{value:v,...actor}
  }
  if(!changed)return
  const hasItems=Object.keys(items).length>0
  if(!hasItems&&d.briefContext===contexts[0]){
    delete records[id]
    return
  }
  records[id]={context:d.briefContext,items,first:hasItems?previous?.first||actor:undefined,updated:actor}
}
