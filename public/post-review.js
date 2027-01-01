import {norm} from './work-model.js'
function similar(a,b){
 a=norm(a);b=norm(b)
 if(!a||!b)return false
 if(a===b)return true
 if(Math.min(a.length,b.length)<5)return false
 const pairs=s=>new Set(Array.from({length:s.length-1},(_,i)=>s.slice(i,i+2)))
 const x=pairs(a),y=pairs(b)
 const common=[...x].filter(p=>y.has(p)).length
 return 2*common/(x.size+y.size)>=.8
}
export function reviewPost(terms,targets,existing,id,today){
 const t=terms,issues=[],required={title:'求人名',city:'勤務地',task:'仕事内容',count:'募集人数',start:'勤務開始日',end:'勤務終了日'}
 const missing=Object.keys(required).filter(k=>!String(t[k]??'').trim()).map(k=>required[k])
 if(!targets.length)missing.push('派遣会社')
 if(missing.length)issues.push(['発行に必要な項目',missing.join('、')+'を入力・選択してください。'])
 if(t.end&&(t.end<today||t.start>t.end))issues.push(['勤務期間','終了日は本日以降、かつ開始日以降にしてください。'])
 if(t.count&&Number(t.beginners)>Number(t.count))issues.push(['人数','未経験枠が募集人数を超えています。'])
 if(t.beginners>0&&t.years>0)issues.push(['経験条件','実務経験年数と未経験枠の両方が設定されています。未経験者向けの条件を補足してください。'])
 if(t.location){
   const l=t.location
   if(!l.address)issues.push(['拠点の住所','町名・番地や建物名を確認してください。'])
   if(l.shuttle==='あり'&&(!l.station||!l.stop||!l.bus))issues.push(['通勤バス','最寄り駅・乗り場・時刻や利用条件を拠点情報で確認しましょう。'])
   if(t.beginners>0&&l.grad==='現在は対象外'&&l.mid==='現在は対象外')issues.push(['未経験者の受入枠','この拠点では新卒・中途ともに対象外です。今回の募集条件を派遣先に確認しましょう。'])
 }
 const unknown=k=>!norm(t[k])||['未確認','未定'].includes(norm(t[k]))
 if(unknown('site'))issues.push(['勤務地','工場・事業所名を記入し、配属先を区別できるようにしましょう。'])
 if(unknown('shift'))issues.push(['勤務時間','始業・終業時刻と夜勤・交替勤務の有無を確認してください。'])
 if(unknown('skills')||unknown('certs'))issues.push(['応募条件','必須スキル・必須ライセンスを明記し、必要がなければ「なし」と記入してください。'])
 if(t.beginners>0&&unknown('training'))issues.push(['受入体制','未経験者が最初に行う作業と、研修の期間や担当者を確認してください。'])
 const duplicates=existing.filter(p=>{
  const r=p.terms
  return p.id!==id&&['発行中','停止中','発注済み'].includes(p.status)&&r&&norm(t.city)===norm(r.city)&&
    (unknown('site')||!norm(r.site)||norm(t.site)===norm(r.site))&&t.start&&t.end&&t.start<=r.end&&t.end>=r.start&&similar(t.title,r.title)
 }).map(p=>({title:p.terms.title,status:p.status,site:p.terms.site,from:p.terms.start,to:p.terms.end,shared:p.targets.filter(a=>targets.includes(a.name)).length}))
 return {issues,duplicates}
}
