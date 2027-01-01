import {certKey,phaseKey} from './match-profile.js'
import {skillKey} from './career-skill-names.js'
import {aliasesMaster,phaseMaster,styleMaster,qualificationMaster,detailsMaster} from './career-selection-master.js'
import {skillMaster} from './career-skills-master.js'
import {catalog} from './license-catalog.js'
const methodNames={'アジャイル（その他）':'アジャイル（全般）','ハイブリッド':'ハイブリッド型','スクラム':'スクラム（Scrum）','カンバン':'カンバン（Kanban）'}
const types={'新規開発':'新規開発（0→1）','既存システム改修':'機能追加・エンハンス','保守運用':'保守開発・バグ改修','マイグレーション':'リプレイス・移行','クラウド移行':'リプレイス・移行'}
const channels={'自社内開発':'自社サービス開発','受託開発':'受託開発','SES':'客先常駐（SES・派遣）','派遣':'客先常駐（SES・派遣）'}
export const jobStyles=m=>[m.method==='未確認'?'':methodNames[m.method]||m.method,types[m.type],channels[m.channel]].filter(Boolean)
const tokens=t=>String(t||'').split(/[、,，\s／\/;；]+/).filter(Boolean)
const specified=v=>v!==''&&v!=null&&!['指定なし','相談可','不問','全国','応相談'].includes(v)
const checks=[
 ['pref','希望都道府県',v=>v,j=>j.pref,(j,v)=>tokens(v).some(x=>x===j.pref||x===j.pref.replace(/[都府県]$/,''))],
 ['cities','希望市区町村',v=>v,j=>j.cityName,(j,v)=>tokens(v).some(x=>x===j.cityName||x===j.pref+j.cityName||x===j.cityName?.replace(/[市区町村]$/,''))],
 ['limit','片道',v=>v+'分以内',j=>j.minutes+'分',(j,v)=>Number.isFinite(j.minutes)&&j.minutes<=+v],
 ['remote','リモート',v=>v,j=>j.mode,(j,v)=>v==='出社のみ'?j.mode.startsWith('出社')||j.mode==='客先常駐':v==='フルリモート'?j.mode===v:['ハイブリッド','フルリモート'].includes(j.mode)],
 ['salary','希望月給',v=>Number(v).toLocaleString('ja-JP')+'円',j=>j.monthly.toLocaleString('ja-JP')+'円',(j,v)=>j.monthly>=+v],
 ['fee','希望月額単価',v=>Number(v).toLocaleString('ja-JP')+'円',j=>j.unit+'万円',(j,v)=>j.unit*10000>=+v],
 ['shift','勤務帯',v=>v,j=>j.shift,(j,v)=>v==='日勤のみ'?j.shift==='日勤':v==='シフト制'?j.time==='シフト勤務':v==='夜勤のみ'?j.shift==='夜勤のみ':j.shift===v],
 ['move','転居',v=>v,j=>j.transfer==='未確認'?'要確認':'転勤'+j.transfer,j=>j.transfer==='なし'],
 ['duties','興味のある業務',v=>v,j=>j.role,(j,v)=>tokens(v).some(x=>skillKey([j.title,j.role,j.field,j.type,...j.phases,...j.must,...j.nice].join(' ')).includes(skillKey(x)))],
 ['role','希望職種',v=>v,j=>j.role,(j,v)=>j.role===v],
 ['contract','雇用形態',v=>v,j=>j.contract,(j,v)=>j.contract===v]
]
const safeNames=groups=>new Set(groups.flatMap(g=>g.skills))
const safeSkills=safeNames(skillMaster),safePhases=safeNames(phaseMaster),safeStyles=safeNames(styleMaster)
const safeCerts=new Set([...catalog.flatMap(c=>[c.name,c.caption]),...Object.values(detailsMaster).flat(),...safeNames(qualificationMaster),...Object.keys(aliasesMaster.qualification)])
export function printable(p){
 if(!p.self)return p
 return {self:true,role:'本人の登録情報',history:'マイページの登録項目から作成',
   skills:p.skills.filter(s=>safeSkills.has(s)),phases:p.phases.filter(s=>safePhases.has(s)),
   styles:p.styles.filter(s=>safeStyles.has(s)),certs:p.certs.filter(s=>safeCerts.has(s))}
}
export function personalCandidate(profile,defaults={}){
 const wishes={...profile.wishes}
 if(!wishes.pref&&!wishes.cities){
   if(defaults.pref)wishes.pref=defaults.pref
   if(defaults.city)wishes.cities=defaults.city
 }
 if(defaults.role)wishes.role=defaults.role
 if(defaults.contract)wishes.contract=defaults.contract
 const rules=checks.filter(([k])=>specified(wishes[k])&&(k!=='move'||wishes.move==='不可'))
 const labels=rules.map(([k,label,format])=>label+'　'+format(wishes[k]))
 if(wishes.shift==='夜勤のみ')labels.push('夜勤専従の可否は要確認')
 if(wishes.start)labels.push('希望開始 '+wishes.start+'（求人側は要確認）')
 if(wishes.move&&wishes.move!=='不可')labels.push('転居 '+wishes.move)
 if(wishes.outside)labels.push('スカウトの希望外条件 '+wishes.outside)
 const styles=new Set(profile.styles)
 if(styles.has('アジャイル（全般）'))for(const method of ['スクラム（Scrum）','カンバン（Kanban）'])styles.add(method)
 const keys={スキル:new Set(profile.skills.map(skillKey)),工程:new Set(profile.phases.map(phaseKey)),手法:styles,資格:new Set(profile.certs.map(certKey))}
 function has(name,kind){
   return !!keys[kind]?.has(kind==='資格'?certKey(name):kind==='スキル'?skillKey(name):name)
 }
 return {...profile,id:'self',self:true,name:'本人',skillKeys:new Map(profile.skills.map(n=>[skillKey(n),n])),role:profile.desk==='freelance'?'フリーランス':'マイページの職務経歴',
   wishes,labels,has,hasData:!!(profile.skills.length||profile.phases.length||profile.styles.length||profile.certs.length||rules.length),
   conditions:j=>rules.map(([k,label,format,actual,test])=>{
     const remote=j.mode==='フルリモート'&&['pref','cities','limit'].includes(k)
     return [label+'　'+format(wishes[k])+' ／ '+(remote?'通勤不要':actual(j)),'条件',remote||test(j,wishes[k])]
   })}
}
export function matchesRegistered(value,item){
 if(!item.ok)return false
 if(item.kind==='工程')return phaseKey(value)===item.name
 if(item.kind==='資格')return certKey(value)===certKey(item.name)
 if(item.kind==='手法'&&value==='アジャイル（全般）')return ['スクラム（Scrum）','カンバン（Kanban）','アジャイル（全般）'].includes(item.name)
 return skillKey(value)===skillKey(item.name)
}

