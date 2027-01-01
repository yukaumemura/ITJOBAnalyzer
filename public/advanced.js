import {jobLicensePredicate} from './job-licenses.js'
import {industryFor,sectors,attributes} from './job-facts.js'
import {mix,byId} from './sample-seed.js'
import {phases,projectPhases} from './process-model.js'
import {projectRecord} from './job-history.js'
import {safe as esc} from './locations.js'

const list=values=>values.map(v=>[v,v])
const row=(key,title,options,single=false)=>({key,title,options,single})
const limit=(values,unit)=>values.map(n=>[String(n),n===0?'残業なし':n+unit+'以内'])
const chains=['自社開発','元請け','二次請け','三次請け以降','未確認']
const channels=['自社内開発','受託開発','SES','派遣','未確認']
const methods=['スクラム','カンバン','アジャイル（その他）','ウォーターフォール','ハイブリッド','未確認']
const sizes=['1〜5人','6〜10人','11〜30人','31〜50人','51人以上']
const durations=['3か月以内','4〜6か月','7〜12か月','1年超']
const budgets=['500万円未満','500万〜1,000万円未満','1,000万〜5,000万円未満','5,000万円以上','未確認']
const transports=['電車・バス','自動車','バイク・原付','自転車','徒歩','通勤不要']
const schedules=['日勤','交替勤務','夜勤あり','未確認']
const rests=['土日祝休み','完全週休2日制','年間休日120日以上','シフト制']
export const topics=[
  ['開発工程','案件ごとに、想定工数が多い上位2工程を主な担当工程として扱います。',[
    row('phase','主な担当工程',list(phases))]],
  ['残業時間','求人票にある月間の目安で絞ります。未確認の求人は時間指定に含めません。',[
    row('hours','月間残業の上限',[...limit([0,10,20,30],'時間'),['unknown','残業時間が未確認']],true)]],
  ['契約・商流','業務の提供形態と発注元からの位置を別々に選べます。雇用形態は「雇用条件」で指定できます。',[
    row('channel','業務の提供形態',list(channels)),row('chain','商流',list(chains))]],
  ['通勤条件','片道時間は架空の出発地点からの例です。実際の自宅からの所要時間は算出していません。',[
    row('transit','通勤手段',list(transports)),row('minutes','片道の目安',limit([15,30,40,45,60,90],'分'),true),
    row('parking','駐車場',list(['駐車場あり','駐車場なし','未確認']),true)]],
  ['開発手法','「アジャイル」にはスクラム、カンバン、その他のアジャイルを含めます。',[
    row('method','開発手法',list(['アジャイル',...methods]))]],
  ['プロジェクト規模','人数はプロジェクト全体の体制です。予算と期間は架空の設定です。',[
    row('size','チームの人数',list(sizes)),row('duration','案件の期間',list(durations)),row('budget','プロジェクトの予算',list(budgets))]],
  ['開発状況','各集計月までの6か月で、14日以上の遅延または重大障害のあった月の割合です。記録のない月は除きます。',[
    row('risk','開発炎上率の上限',[['0','0%'],['20','20%以下'],['40','40%以下'],['high','40%超'],['unknown','記録なし']],true),
    row('incident','期間中の状況',list(['納期遅延あり','重大障害あり','遅延・障害なし']))]],
  ['休日・勤務時間','休日と希望条件は選んだ項目すべてを満たす求人を表示します。勤務帯が未確認の求人は除外条件に含めません。',[
    row('days','休日',list(rests)),row('shift','勤務帯',list(schedules)),
    row('avoid','希望条件',list(['夜勤なし','交替勤務なし'])),row('time','勤務時間',list(['8時〜17時','9時〜18時','10時〜19時','フレックス','シフト勤務']))]],
  ['業界','求人の勤務先の業界です。複数選ぶと、いずれかに該当する求人を表示します。',[
    row('sector','勤務先の業界',list(sectors))]]
]
const fields=topics.flatMap(t=>t[2])
export const advancedLabels=a=>fields.flatMap(f=>(a?.[f.key]||[]).map(v=>{
  const label=f.options.find(o=>o[0]===v)?.[1]
  return label?(f.single||label==='未確認'?f.title+'・':'')+label:''
}).filter(Boolean))
export const cleanAdvanced=a=>Object.fromEntries(Object.entries(a||{}).filter(([,v])=>v?.length))
export const hasHistory=a=>a?.risk?.length||a?.incident?.length
export function historyPredicate(a,month){
  if(!hasHistory(a))return null
  const [y,m]=month.split('-').map(Number)
  const dates=Array.from({length:6},(_,i)=>new Date(Date.UTC(y,m-6+i,1)).toISOString().slice(0,7))
  return j=>{
    const p=projectRecord(j,dates),v=a.risk?.[0]
    if(v&&(v==='unknown'?!!p.observed:p.rate==null||(v==='high'?p.rate<=40:p.rate>Number(v))))return false
    return !a.incident?.length||a.incident.some(k=>k==='遅延・障害なし'?p.rate===0:p.months.some(z=>z&(k==='納期遅延あり'?1:2)))
  }
}

// Sample contract, schedule and commute fields are reproducible for a vacancy ID.
export function details(j){
  const seed=byId(j)*719
  const pick=(n,arr)=>arr[mix(seed+n)%arr.length]
  const channel=j.contract==='派遣社員'?'派遣':pick(1,['自社内開発','受託開発','SES','未確認'])
  const chain=channel==='自社内開発'?'自社開発':channel==='未確認'?'未確認':pick(2,chains.slice(1,4))
  const transit=j.work==='フルリモート'?'通勤不要':pick(3,transports.slice(0,5))
  const minutes=transit==='通勤不要'?0:pick(4,[10,15,20,30,40,45,60,75,90].slice(0,transit==='徒歩'?4:9))
  const parking=transit==='通勤不要'?'通勤不要':pick(5,['駐車場あり','駐車場なし','未確認'])
  const time=j.shift==='日勤'?pick(6,['8時〜17時','9時〜18時','10時〜19時','フレックス']):j.shift==='未確認'?'未確認':'シフト勤務'
  const days=time==='シフト勤務'?['シフト制']:mix(seed+7)%3?rests.slice(0,2):['完全週休2日制']
  if(mix(seed+8)%2)days.push('年間休日120日以上')
  return {channel,chain,transit,minutes,parking,time,days,shift:j.shift,sector:industryFor(j),
    method:pick(9,methods),size:pick(10,sizes),duration:pick(11,durations),budget:pick(12,budgets)}
}
export function mainPhases(j){
  return projectPhases(j).map((value,i)=>({value,i})).sort((a,b)=>b.value-a.value||a.i-b.i).slice(0,2).map(x=>phases[x.i])
}
export function advancedPredicate(data,a){
  const keys=Object.keys(a).filter(k=>a[k]?.length&&!['risk','incident'].includes(k))
  if(!keys.length)return null
  const licenses=jobLicensePredicate(a)
  const hours=a.hours?.[0],mins=a.minutes?.[0]
  return raw=>{
    if(a.sector&&!a.sector.includes(industryFor(raw)))return false
    if(a.phase&&!mainPhases(raw).some(k=>a.phase.includes(k)))return false
    if(keys.every(k=>k==='phase'||k==='sector'))return true
    const j=raw.must?raw:attributes(data,raw)
    if(hours&&(hours==='unknown'?j.overtime!=null:j.overtime==null||j.overtime>Number(hours)))return false
    if(licenses&&!licenses(j))return false
    if(a.avoid?.some(x=>j.shift==='未確認'||(x==='夜勤なし'?j.shift!=='日勤':j.shift==='交替勤務')))return false
    const x=details(j)
    if(mins&&x.minutes>Number(mins))return false
    if(a.days?.some(v=>!x.days.includes(v)))return false
    if(a.method&&!a.method.some(v=>v===x.method||v==='アジャイル'&&methods.slice(0,3).includes(x.method)))return false
    return ['channel','chain','transit','parking','size','duration','budget','shift','time'].every(k=>!a[k]||a[k].includes(x[k]))
  }
}
export function detailPairs(j){
  const x=details(j)
  return [['主な担当工程',mainPhases(j).join('・')],['開発手法',x.method],['契約・商流',x.channel+' / '+x.chain],
    ['プロジェクト規模',x.size+' / '+x.duration+' / '+x.budget],['勤務時間・休日',x.time+' / '+x.days.join('・')],
    ['通勤条件（例）',x.minutes?x.transit+'・片道'+x.minutes+'分 / '+x.parking:'通勤不要']]
}
export function advancedPanel(d,i){
  const a=d.advanced
  const nav=topics.map(([name,,items],index)=>{
    const count=items.reduce((n,t)=>n+(a[t.key]?.length||0),0)
    return `<button type="button" data-topic="${index}" aria-pressed="${i===index}">${name}${count?`<b>${count}</b>`:''}</button>`
  }).join('')
  const options=topics.map(([name,,items],idx)=>{
    const count=items.reduce((n,t)=>n+(a[t.key]?.length||0),0)
    return `<option value="${idx}" ${idx===i?'selected':''}>${name}${count?'（'+count+'）':''}</option>`
  }).join('')
  const [title,hint,items]=topics[i]
  return `<div class="jf-geo advanced"><div class="jf-regions" aria-label="詳細条件の項目">${nav}</div>
    <label class="ar-topic">詳細条件の項目<select name="advTopic">${options}</select></label>
    <div class="jf-page"><h3>${title}</h3><p class="jf-hint">${hint}</p>
    ${items.map(({key,title,options,single})=>`<fieldset><legend>${title}</legend><div class="jf-options">
      ${(single?[['','指定なし'],...options]:options).map(([v,label])=>`<label class="jf-check">
      <input type="${single?'radio':'checkbox'}" data-advanced="${key}" name="ad-${key}" value="${esc(v)}" ${v?a[key]?.includes(v)?'checked':'':a[key]?.length?'':'checked'}>
      <span>${esc(label)}</span></label>`).join('')}
    </div></fieldset>`).join('')}
    <button class="textBtn" type="button" data-clear-topic>${title}をクリア</button>
    <p class="jf-hint">サンプル求人の設定です。項目をまたいで選ぶと、すべての条件を満たす求人に絞ります。</p></div></div>`
}
export function changeAdvanced(a,el){
  const key=el.dataset.advanced,v=el.value
  if(el.type==='radio')a[key]=v?[v]:[]
  else a[key]=el.checked?[...(a[key]||[]),v]:(a[key]||[]).filter(x=>x!==v)
  if(!a[key]?.length)delete a[key]
}
