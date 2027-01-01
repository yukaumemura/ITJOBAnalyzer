import {contexts,responses,topics} from './briefing-model.js'
import {icon as I} from './icons.js'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const advice={
  process:['派遣経験者に毎回、面接の基本から教え直すことは避けます。通常派遣の職場見学では、当日の流れや業務の説明に絞ります。','今回の流れで、事前に確認したいことはありますか？'],
  location:['「派遣だから、希望に合わない仕事や勤務地に飛ばされても当然」とは言わないでください。勤務地・業務・通勤条件の違いを具体的に伝え、本人の意向を確認します。','ご希望は片道60分以内ですね。今回は片道75分の見込みです。ほかの案件を探しましょうか？'],
  clothes:['容姿の批評や主観的な身だしなみの指摘はしません。安全・衛生上の決まりや現場で必要な服装だけを具体的に伝えます。','工場見学では安全靴が必要です。当日は貸し出しがあります。'],
  experience:['トヨタ関連企業などでの勤務経験をすでに聞いている場合、求人紹介や面談のたびに聞き直しません。以前の勤務先を理由に、説明や指導の要否を決めつけないでください。','前回のお話と経歴書を確認しました。今回の業務に関して、補足したいことはありますか？']
}
const intro='派遣経験のある中途入社者には、初回に「どの点を詳しくご案内しましょうか」と希望を確認し、次の担当者に引き継いでください。'
const caution='同じ注意を重ねたり、希望を軽視したりすると、信頼を損ねて入社承諾後の辞退につながるおそれがあります。'
const clarify='本人が再説明を希望した項目は改めて説明します。案件ごとの条件、変更点、安全上の注意は毎回伝えてください。'
const when=x=>x?esc(x.at)+'　'+esc(x.by):''
const summary=x=>x?.prefs?.length?`<p class="bf-prefs"><b>登録中の希望</b> ${esc(x.prefs.join(' ／ '))}</p>`:''
const status=(x,k)=>x?.record?.items[k]?.value||responses[0]
function badge(x,k){
  const v=status(x,k)
  return `<span class="bf-badge bf-state-${responses.indexOf(v)}">${esc(v)}</span>`
}
export function briefLabel(x){
  const items=Object.values(x?.record?.items||{})
  if(items.some(i=>i.value===responses[3]))return '再説明の希望あり'
  return items.length?'初回確認 '+items.length+' / '+topics.length:'初回説明を確認'
}
export function findBriefing(w,id){
  return w.briefings?.find(x=>x.id===id)
}

// This reminder is only rendered by staff forms. It is never a message or a form value.
export function reminder(x,button=''){
  if(!x)return ''
  const r=x.record
  const grouped=responses.slice(1).map(v=>topics.filter(([k])=>status(x,k)===v).map(([,t])=>t))
  return `<aside class="bf-alert" aria-label="派遣元の担当者への注意">
    <div class="bf-heading">${I('messages-square',19)}<strong>派遣元内限定　初回説明の重複に注意</strong></div>
    <div class="bf-staff">${esc(x.name)}${r?.context&&r.context!==contexts[0]?' ／ '+esc(r.context):''}${r?.updated?'　'+when(r.updated):''}</div>
    <p>派遣経験者に面接の基本を何度も教え直したり、トヨタ関連企業などでの勤務歴を聞き直したりしないでください。「派遣だから希望外でも当然」という発言や、容姿への指摘はしないでください。</p>
    ${grouped.map((items,i)=>items.length?`<p class="${i===2?'bf-wanted':''}"><b>${responses[i+1]}</b>　${items.join('、')}</p>`:'').join('')||'<p>初回は、本人がどの説明を希望するか確認します。</p>'}
    ${summary(x)}
    <p>今回の業務・勤務地と希望との差、変更点、安全上のルールは具体的に伝えてください。</p>
    <p>${caution}</p>
    <details><summary>項目ごとの伝え方</summary>${topics.map(([k,t])=>`<p><b>${t}</b>　${advice[k][0]}</p>`).join('')}</details>
    ${button}
  </aside>`
}
export function briefFields(x,field){
  return `<div class="bf-edit">${x?.name?`<strong>${esc(x.name)}</strong>`:''}
    <p>${intro}</p>
    <p>面接の基本は希望があるときに説明します。「派遣だから希望外でも当然」といった発言、容姿への指摘、トヨタ関連企業などでの勤務歴の聞き直しはしないでください。${caution}</p>
    ${field('briefContext','入社時の状況',x?.record?.context||contexts[0],contexts)}
    ${topics.map(([k,t])=>field('brief_'+k,t,status(x,k),responses)).join('')}
    <p>本人に確認できた項目だけを記録します。未確認に戻すと、その項目の記録は消えます。派遣元の担当者名と記録日時が自動で入ります。</p>
    </div>`
}
export function briefPage(w,selected,{btn,panel,pick}){
  const list=w.briefings
  if(!list)return ''
  const x=findBriefing(w,selected)||list[0]
  const lead=`<aside class="bf-intro">
    <div class="bf-heading">${I('messages-square',21)}<strong>初回に確認し、担当が替わっても同じ注意を繰り返さない</strong></div>
    <p>${intro}${caution}</p><p>${clarify}</p></aside>`
  if(!x)return panel('初回説明・引き継ぎ',lead+'<p>所属エンジニアを登録すると、説明状況を引き継げます。</p>')
  const selector=pick('briefPerson','所属エンジニア',list.map(p=>[p.id,p.name+' ／ '+(p.role||'職種未登録')]),x.id)
  const record=x.record
  const cards=topics.map(([k,t])=>{
    const item=record?.items[k]
    return `<section class="bf-topic"><div class="bf-headline"><h3>${t}</h3>${badge(x,k)}</div>
      ${item?`<p class="bf-by">${when(item)}</p>`:''}
      <p>${advice[k][0]}</p><div class="bf-example"><b>伝え方の例</b>${advice[k][1]}</div></section>`
  }).join('')
  return panel('初回説明・引き継ぎ',lead+
    `<div class="bf-headline bf-person"><div><label>所属エンジニア ${selector}</label>
      <p>${record?'入社時の状況　'+esc(record.context):'まだ初回説明の記録がありません。'}</p>
      ${record?.first?`<p>初回記録　${when(record.first)}</p>`:''}</div>
      ${btn('bf-edit',record?'説明状況を更新':'初回説明を記録',x.id,'primary')}</div>
      ${summary(x)}<div class="bf-topics">${cards}</div>
      <p class="bf-foot">人事・営業・派遣元責任者向け。本人や派遣先への通知、求人の照合、外勤・配属の判定には使いません。試作には架空の情報だけを入力してください。</p>`,
    '<span class="pt-tag">派遣元内限定</span>','bf-page')
}
