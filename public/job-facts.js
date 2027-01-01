import {mix,byId} from './sample-seed.js'
export const roles = [
  'バックエンド',
  'フロントエンド',
  'インフラ',
  'データ・AI',
  '組み込み',
  'モバイル',
  '社内SE',
  'QA・テスト',
]
export const sectors = ['IT・通信', '自動車・部品', '電機・半導体', '物流・運輸', '小売・サービス', '金融・保険', '機械・設備']
export const industryFor=j=>sectors[(Number(j.company.slice(1))*3+1)%sectors.length]
import {entryRoll} from './spoken.js'
// Share the same overlap rules between entry, status, sample fixtures and reports.
export function entryCohort(j,minYears=j.minYears){
  const industryRule=['open','open','open','open','open','required','required','unknown'][entryRoll(j,2,8)]
  return {industryRule,career:entryRoll(j,1,10)!==0?'mid':'unknown',
    graduate:minYears===0&&industryRule==='open'&&byId(j)%5<3}
}
export function conditions(j){
  const seed=byId(j)*37
  return {
    shift:j.work==='フルリモート'?'日勤':['日勤','日勤','日勤','日勤','交替勤務','夜勤あり','未確認'][mix(seed+11)%7],
    minYears:[0,0,1,1,2,3,5][mix(seed+12)%7],
    training:['OJT 1か月','導入研修 2週間','メンター同席 3か月','未確認'][mix(seed+16)%4],
    transfer:['なし','なし','なし','あり','未確認'][mix(seed+17)%5]
  }
}
// Synthetic attributes keyed by the canonical job ID. No live employer or candidate records.
import {examOptions,extraExams} from './exam-catalog.js'
import {spokenFor} from './spoken.js'
import {catalog,licenseOptions} from './license-catalog.js'
export const credentials=catalog.map(({id,caption:name,type,key:field})=>({id,name,type,field}))
export const credential=Object.fromEntries(credentials.map(c=>[c.id,c.name]))
const divisions = [
  'システム開発部',
  'サービス開発部',
  'IT基盤部',
  'データ活用部',
  '生産技術部',
  'サービス開発部',
  '情報システム部',
  '品質保証部',
]
const relevant = [
  ['db', 'aws'],
  ['aws', 'sec'],
  ['ccna', 'lin'],
  ['py', 'aws'],
  ['sec', 'test'],
  ['test', 'sec'],
  ['db', 'lin'],
  ['test', 'sec'],
]
// Supplemental examples by job family. Apply only to generated postings that
// already list credentials, without changing the existing no-requirement cohort.
const related=[
  ['sc','sa','dbsp','pm','aws-pro','aws-cp'],
  ['ip','sc','sa','pm','aws-cp','mos-PowerPoint'],
  ['nw','lin2','sc','sm','aws-pro','aws-cp'],
  ['dbsp','sa','st','aws-cp','mos-Excel-ex','mos-Access-ex'],
  ['es','pm','sc','mos-Excel','mos-Word'],
  ['sa','ip','sc','aws-cp','mos-PowerPoint'],
  ['st','au','sm','ip','mos-Outlook','mos-Word-ex','mos-Excel','mos-Access-ex','mos-Word'],
  ['au','es','ip','mos-Excel-ex','mos-Word','mos-Excel']
]
const operations = [
  'APIの設計・実装とコードレビュー',
  '画面実装とブラウザ検証',
  'ネットワーク監視・障害の一次対応',
  'データ整形と分析レポートの作成',
  '制御ソフト実装と実機評価',
  'アプリ改修と端末テスト',
  '業務ツール保守と社内問い合わせ対応',
  'テスト設計・実行と不具合報告',
]
export function sampleSiteKind(j){
  const role=roles.indexOf(j.role)
  if(j.work==='フルリモート')return 1
  return role===4||role===7?0:mix(byId(j)*37)%3
}
export function sampleWalk(j,siteKind=sampleSiteKind(j)){
  return j.work === 'フルリモート'
        ? 0
        : [5, 10, 15, 20, 25, null][mix((+j.city * 11 + siteKind) * 311 + Number(j.company.slice(1))) % 6]
}
export function attributes(data, j) {
  const seed = byId(j)
  const rand = (i, n) => mix(seed * 37 + i) % n
  const role = roles.indexOf(j.role)
  const place = data.name('city', j.city).replace(/[市区町村]$/, '')
  const siteKind = sampleSiteKind(j)
  const site = place + ['第1工場', '技術センター', '第2工場'][siteKind]
  const siteId = j.company + '-' + j.city + '-' + siteKind
  const dept = divisions[role]
  const must = [],
    nice = []
  const add = (id, required) => (required ? must : nice).push(id)
  if (rand(1, 10) < 8) add(relevant[role][rand(2, 2)], rand(3, 10) < 4)
  if (rand(4, 10) < 7) add(rand(5, 10) < 7 ? 'fe' : 'ap', rand(6, 10) < 3)
  if (j.work !== 'フルリモート') {
    if (rand(7, 10) < (siteKind === 1 ? 2 : 6)) add('car', rand(8, 10) < 5)
    if ([2, 4, 7].includes(role) && rand(9, 10) < 4)
      add(role === 2 ? 'radio' : 'electric', rand(10, 10) < 4)
  }
  // The added credentials follow a language actually present in the example.
  // No credentials are inferred for a real person or added to live vacancies.
  const {shift,minYears,training,transfer}=conditions(j)
  if(must.length||nice.length){
    if(rand(301,100)<24){
      const pool=related[role]
      const id=role===4&&j.work!=='フルリモート'&&!must.includes('electric')&&!nice.includes('electric')&&rand(302,5)===0?'electric1':pool[rand(303,pool.length)]
      add(id,must.length>=2&&rand(304,10)<5)
    }
    const addExam=(subject,salt,chance)=>{
      const options=examOptions(subject)
      if(!options)return
      if(rand(salt,100)<chance){
        const group=licenseOptions(options[rand(salt+1,options.length)])
        add(group[rand(salt+16,group.length)],must.length>0&&minYears>0&&rand(salt+2,100)<44)
      }else{
        const extra=extraExams(subject)
        if(extra&&rand(salt+20,100)<30)add(extra[rand(salt+21,extra.length)],must.some(id=>id!=='car')&&minYears>0&&rand(salt+22,100)<60)
      }
    }
    const primary=j.excelVba?'vba':j.skills.includes('lang-c')?'lang-c':j.skills.find(k=>examOptions(k))
    if(primary)addExam(primary,201,primary==='lang-c'?65:25)
    const speech=spokenFor(j).filter(s=>examOptions(s.id)).at(-1)?.id
    if(speech)addExam(speech,207,speech==='ja'?7:speech==='en'?32:64)
  }
  const overtime = [5, 10, 15, 20, 25, [null,null,0,30,35,45][rand(23,6)]][rand(13, 6)]
  const assigned = rand(14, 7)
  const targetDay = j.from + [30, 45, 60, 90, 120][rand(15, 5)]
  return {
    ...j,
    siteId,
    site,
    dept,
    must,
    nice,
    shift,
    minYears,
    overtime,
    assigned,
    targetDay,
    training,
    task: operations[role],
    primarySkill: j.skills[0],
    transfer,
    walk:sampleWalk(j,siteKind),
  }
}
