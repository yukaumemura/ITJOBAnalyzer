import {jobCity} from './wards.js'
import {entryRoll,primaryUsage,spokenText} from './spoken.js'
import {matchTool} from './dashboard-model.js'
import { matchesPath } from './qualification-model.js'
import { roles, group, filterBase, snapshot } from './model.js'
import {findCertificates} from './credential-catalog.js'
import {exactLanguages} from './programming-languages.js'
import {attributes,credential,searchable} from './status-model.js'

// Fixture only. Each attribute is explicit and stable across monthly snapshots.
// Production reads these fields from the vacancy and worksite, never from a candidate's identity.
import {sectors,industryFor,entryCohort} from './job-facts.js'
export {sectors}
export const languages = {
  daily:'日本語で日常会話・手順書の読解', report:'日本語での報告書作成',
  client:'日本語での顧客対応', english:'英語で業務可', unknown:'未確認'
}
export const routes = {
  all:'中途求人すべて', role:'職種未経験可', industry:'業界未経験可', both:'どちらも未経験可'
}
export const facets = {
  training:'研修あり', daytime:'日勤のみ', noRequired:'必須ライセンスの記載なし',
  multi:'多言語研修あり', paperwork:'在留手続きの相談可'
}
const starters=[
  ['既存APIにテストデータを送り、結果を記録する','ログからエラー箇所を探し、先輩と修正する'],
  ['画面の表示と入力チェックを確認する','既存画面の文言とレイアウトを修正する'],
  ['手順書に沿って監視アラートを切り分ける','サーバーの稼働ログを確認し、日報を作る'],
  ['集計データの欠損・重複をチェックする','前日分のデータを整形し、集計結果を照合する'],
  ['実機にテストデータを入力し、動作ログを取る','試験手順に沿ってセンサーの出力値を記録する'],
  ['テスト端末で再現手順を確認する','既存アプリの画面遷移と表示を検証する'],
  ['PCの初期設定とアカウント登録を行う','社内の問い合わせを受け付け、対応手順を更新する'],
  ['テスト仕様書に沿って操作し、不具合を報告する','テストの実行結果と期待値を照合する']
]
const basics = [
  'HTTPの基礎とSQLの読み書き','HTMLとCSSの基礎','IPアドレスとLinuxの基本操作',
  '表計算ソフトでの集計とデータ整理','制御の基礎と試験手順の読解','スマートフォンの基本操作と検証記録の作成',
  'PCの基本設定と問い合わせ内容の整理','表計算ソフトでの記録と手順書の読解'
]
export function entryFacts(j) {
  const roll=(salt,n)=>entryRoll(j,salt,n)
  const r=roles.indexOf(j.role)
  const industry=industryFor(j)
  const {industryRule,career}=entryCohort(j)
  const language=primaryUsage(j)
  const multi=j.training==='未確認'?'未確認':['英語の研修資料','英語・中国語の手順書','通訳付き研修','未確認','未確認','日本語のみ'][roll(4,6)]
  const paperwork=['相談可','相談可','未確認','未確認','相談窓口なし'][roll(5,5)]
  return {industry,industryRule,language,multi,paperwork,
    career,
    starter:starters[r][roll(6,2)], basics:basics[r]}
}
// The two recruiting tracks can overlap. A graduate flag comes from the fixture,
// never from the applicant's age. Only this illustrated subset accepts new graduates.
export function joinEntry(j){
  const facts=entryFacts(j)
  const {graduate}=entryCohort(j)
  return {...j,...facts,graduate}
}
export const trackLabel=j=>j.graduate?(j.career==='mid'?'新卒・中途':'新卒'):(j.career==='mid'?'中途採用':'未確認')
export const trackMatch=(j,track,mode)=>track==='grad'?j.graduate===true:modeMatch(j,mode)
export const requirements = j=>j.must.map(id=>credential[id]).join('、')||'記載なし'
export const preferredCredentials = j=>(j.nice||[]).map(id=>credential[id]).join('、')||'記載なし'
export const roleRule = j=>j.minYears===0?'職種未経験可':j.minYears==null?'職種経験は未確認':`職種経験 ${j.minYears}年以上`
export const sectorRule = j=>({open:'業界未経験可',required:'同業界の経験必須',unknown:'業界経験は未確認'})[j.industryRule]
export const multilingual = j=>['英語の研修資料','英語・中国語の手順書','通訳付き研修'].includes(j.multi)
export const modeMatch = (j,k)=>j.career==='mid' &&
  (k==='all'||(k==='role'&&j.minYears===0)||(k==='industry'&&j.industryRule==='open')||
    (k==='both'&&j.minYears===0&&j.industryRule==='open'))
export function counts(list){
  const result={all:0,role:0,industry:0,both:0}
  for(const j of list)for(const key of Object.keys(routes))if(modeMatch(j,key))result[key]++
  return result
}
export function entryBase(list,q){
  return list.filter(j=>
    matchesPath(j,q.path)&&(!q.siteId||j.siteId===q.siteId)&&(!q.dept||j.dept===q.dept)&&
    (!q.sector||q.sector===j.industry)&&(!q.language||q.language===j.language)&&
    (!q.training||j.training!=='未確認')&&(!q.daytime||j.shift==='日勤')&&
    (!q.noRequired||j.must.length===0)&&(!q.multi||multilingual(j))&&
    (!q.paperwork||j.paperwork==='相談可'))
}
export function summarizeEntry(list, mode, by, track='mid'){
  const groups=group(list.filter(j=>track==='grad'?j.graduate:j.career==='mid'),by)
  return [...groups].map(([key,scope])=>{
    const match=scope.filter(j=>trackMatch(j,track,mode))
    return {key,all:scope.length,matched:match.length,rate:100*match.length/scope.length,
      trained:match.filter(j=>j.training!=='未確認').length,
      multilingual:match.filter(multilingual).length,advice:match.filter(j=>j.paperwork==='相談可').length,
      first:scope[0]}
  }).sort((a,b)=>b.matched-a.matched||b.all-a.all||a.key.localeCompare(b.key,'ja'))
}
export function entryColumns(j){
  return [
    ['募集区分',trackLabel(j)],
    ['勤務先の業界',j.industry],['職種経験',roleRule(j)],['業界経験',sectorRule(j)],
    ['最初に任される仕事',j.starter],['必要な基礎知識',j.basics],
    ['研修・教育',j.training],['語学',spokenText(j)],
    ['多言語研修',j.multi],['在留手続きの相談',j.paperwork]
  ]
}

// Share one text index across the listings, analytics and historical snapshots.
// Cache text only, not a full expanded job and tool collection for every past posting.
export function keywordIndex(data){
  const texts=new WeakMap(),labels=new Map()
  const normalize=label=>{
    if(!labels.has(label))labels.set(label,searchable(label))
    return labels.get(label)
  }
  const text=raw=>{
    if(!texts.has(raw)){
      const j=attributes(data,raw),facts=entryFacts(j)
      const fields=[j.title,j.role,data.name('company',j.company),data.name('pref',j.pref)+jobCity(data.name,j),
        j.site,j.dept,facts.industry,facts.starter,j.task,facts.basics,j.contract,j.work,j.training,spokenText(j),
        requirements(j),preferredCredentials(j),...j.skills.map(id=>data.name('skill',id))]
      texts.set(raw,j.id.toLowerCase()+'|'+fields.map(normalize).join('|'))
    }
    return texts.get(raw)
  }
  return query=>{
    const full=exactLanguages(query)
    const exams=!full.length&&query.trim()?findCertificates(query).flatMap(g=>g.entries):[]
    if(exams.length&&(exams.every(e=>e.baseId===exams[0].baseId)||exams.every(e=>e.short===exams[0].short))){
      const ids=exams.map(e=>e.id)
      return raw=>{
        const j=raw.must&&raw.nice?raw:attributes(data,raw)
        return ids.some(id=>j.must.includes(id)||j.nice.includes(id))
      }
    }
    const terms=(full.length?[query]:query.trim().split(/\s+/).filter(Boolean)).map(raw=>{
      const langs=exactLanguages(raw)
      if(langs.length)return j=>langs.some(lang=>j.skills.includes(lang.id))
      const word=searchable(raw),tool=matchTool(name=>normalize(name).includes(word))
      return j=>tool?.(j)||text(j).includes(word)
    })
    return j=>terms.every(test=>test(j))
  }
}

// The sidebar preview, cards, breakdowns and CSV all start with the same filtered list.
export function listingSearch(data,enrich){
  const cache=new WeakMap(),matcher=data.keywordTest||keywordIndex(data)
  const decorate=j=>{
    if(!cache.has(j))cache.set(j,joinEntry(enrich(j)))
    return cache.get(j)
  }
  return (postings,day,filters,options)=>{
    const {q='',...more}=filters.more||{}
    const filtered=filterBase({...data,postings},{...filters,more:Object.keys(more).length?more:null})
    let jobs=snapshot(filtered,day,filters)
    if(q.trim())jobs=jobs.filter(matcher(q))
    if(!options)return {matches:jobs,day,filters}
    const base=entryBase(jobs.map(decorate),options)
    const matches=base.filter(j=>trackMatch(j,options.track,options.mode))
    return {base,matches,day,filters,options:{...options},checks:more.checks||[]}
  }
}
