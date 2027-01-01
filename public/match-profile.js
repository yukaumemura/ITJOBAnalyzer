// This projection is never used by the staff directory or aggregate reports.
import {careerProjects} from './engineer-model.js'
import {selectionDraft,registrationName} from './career-skills.js'
import {skillKey,resolveSkillNames} from './career-skill-names.js'
import {licenseList,split} from './work-model.js'
import {licenseId} from './license-catalog.js'
import {aliasesMaster} from './career-selection-master.js'

const unique=(values,key=skillKey)=>[...new Map(values.filter(Boolean).map(v=>[key(v),v])).values()]
const sort=Intl.Collator('ja',{numeric:true,sensitivity:'base'}).compare
const qualification=new Map(Object.entries(aliasesMaster.qualification).map(([alias,name])=>[skillKey(alias),name]))
export const certKey=name=>licenseId(registrationName(qualification.get(skillKey(name))||name))
const wishFields=['pref','cities','limit','salary','shift','move','remote','duties','start','outside']
const phaseGroup={
 '基本設計（外部設計）':'基本設計','詳細設計（内部設計）':'詳細設計',
 '製造・コーディング（実装）':'実装・構築','インフラ構築（サーバ・NW・クラウド）':'実装・構築',
 '環境構築・ミドルウェア設定':'実装・構築','データ移行・マイグレーション':'実装・構築',
 '単体テスト（UT）':'単体テスト','結合テスト（IT）':'結合・総合テスト','システムテスト（ST・総合テスト）':'結合・総合テスト',
 '本番リリース・導入支援':'リリース','システム運用・監視':'運用・保守','システム保守・障害対応':'運用・保守',
 'ヘルプデスク・テクニカルサポート':'運用・保守','キッティング・IT資産管理':'運用・保守'
}
export const phaseKey=name=>phaseGroup[name]||phaseGroup[aliasesMaster.phase[name]]||name

function selections(kind,rows){
 // Parse grouped selections once across the member's saved workplaces. Also
 // accept a recognised token on a line that contains unrelated old notes.
 const text=rows.map(r=>r[kind]||'').join('\n')
 if(!text.trim())return []
 const draft=selectionDraft(kind,text)
 const names=draft.items().map(x=>x.name)
 if(draft.hasNotes)for(const line of text.split('\n')){
   if(line.startsWith('【'))continue
   for(const name of split(line.replace(/^\s*・/,''))){
     const item=draft.destination('',name)
     if(item.group)names.push(item.name)
     else if(kind==='phase'&&Object.values(phaseGroup).includes(name))names.push(name)
   }
 }
 return unique(names).sort(sort)
}
export function matchingProfile(w,me,today){
 if(!['engineer','freelance'].includes(me?.desk))return null
 const free=me.desk==='freelance'
 const person=free?w.portal.free:w.people.find(x=>'e:'+x.id===me.key)
 if(!person)return null
 const saved=free?{}:w.portal.engineerProfiles?.[person.id]||{}
 const employers=saved.careers||[]
 const rows=employers.flatMap(careerProjects)
 const skills=free?(person.sample?[]:unique(split(person.skills).flatMap(v=>resolveSkillNames(v)))):selections('environment',rows)
 const phases=selections('phase',rows),styles=selections('style',rows)
 // Do not copy the prepared test staff's initial example licences and wishes.
 const list=person.demo&&!person.licenses?[]:licenseList(person)
 const valid=list.filter(x=>(!x.until||x.until>=today)&&(!x.earned||x.earned<=today))
 const certs=unique(valid.map(x=>x.name),certKey).sort(sort)
 const fallback=free&&!person.sample?{remote:({'完全在宅':'フルリモート','一部在宅':'一部在宅','出社':'出社のみ'})[person.mode],fee:person.fee,start:person.start}:
   person.mine?{pref:person.area,limit:person.max,duties:person.desired}:{}
 const wishes=Object.fromEntries([...wishFields,'fee'].flatMap(k=>{
   const value=saved.wishes?.[k]??fallback[k]
   return value==null||value===''?[]:[[k,value]]
 }))
 return {desk:me.desk,skills,phases,styles,certs,wishes,count:employers.length,expired:list.length-valid.length}
}

