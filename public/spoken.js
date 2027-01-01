import {asiaIds,moreSpoken} from './asia.js'
import {mix,byId} from './sample-seed.js'

// The original entry-level fixture and all other views share the same primary usage.
export function entryRoll(job,salt,n){
  let x=Math.imul(byId(job)+salt*374761393,0x45d9f3b)
  x=Math.imul(x^(x>>>16),0x45d9f3b)
  return ((x^(x>>>16))>>>0)%n
}
export const primaryUsage=j=>['daily','report','english','daily','client','unknown','report','daily'][entryRoll(j,3,8)]
export const spokenNames={
  ja:'日本語',en:'英語',zh:'中国語',ko:'韓国語',vi:'ベトナム語',pt:'ポルトガル語',
  es:'スペイン語',fr:'フランス語',de:'ドイツ語',th:'タイ語',id:'インドネシア語',
  tl:'タガログ語',hi:'ヒンディー語',ru:'ロシア語',
  it:'イタリア語',nl:'オランダ語',pl:'ポーランド語',uk:'ウクライナ語',sv:'スウェーデン語',
  da:'デンマーク語',fi:'フィンランド語',no:'ノルウェー語',cs:'チェコ語',hu:'ハンガリー語',
  ro:'ルーマニア語',el:'ギリシャ語',bg:'ブルガリア語',hr:'クロアチア語',sr:'セルビア語',
  ar:'アラビア語',fa:'ペルシャ語',tr:'トルコ語',he:'ヘブライ語',ku:'クルド語',
  ms:'マレー語',my:'ミャンマー語',km:'クメール語',lo:'ラオス語',bn:'ベンガル語',
  ne:'ネパール語',ta:'タミル語',ur:'ウルドゥー語',mn:'モンゴル語',si:'シンハラ語',
  uz:'ウズベク語',kk:'カザフ語',yue:'広東語',te:'テルグ語',
  qu:'ケチュア語',gn:'グアラニー語',ay:'アイマラ語',ht:'ハイチ・クレオール語',
  ...moreSpoken,unknown:'語学は未確認'
}
// The same identifier may appear in multiple regions. It is selected only once.
export const languageGroups=[
  ['よく使われる言語',['ja','ko','ru','en','zh']],
  ['欧州圏',['en','fr','de','it','es','pt','ru','nl','pl','uk','sv','da','fi','no','cs','hu','ro','el','bg','hr','sr']],
  ['中東',['ar','fa','tr','he','ku']],
  ['アジア',asiaIds],
  ['南米・北米',['es','pt','en','fr','nl','qu','gn','ay','ht']],
  ['語学レベル',[]]
]
export const levels={written:'読み書き中心',daily:'日常会話',business:'ビジネス会話',advanced:'交渉・通訳'}
export const situations={read:'手順書・仕様書',message:'メール・チャット',report:'報告書作成',talk:'社内の会話',meeting:'会議・打ち合わせ',client:'顧客対応'}
const profiles=[
  {level:'written',uses:['read','message']},
  {level:'daily',uses:['talk','read']},
  {level:'written',uses:['report','message']},
  {level:'business',uses:['meeting','message']},
  {level:'business',uses:['client','meeting']},
  {level:'advanced',uses:['client','meeting','report']},
]
const unknown={id:'unknown',level:'',uses:[]}
const variants=Object.fromEntries(Object.keys(spokenNames).map(id=>[id,profiles.map(p=>({id,...p}))]))
const secondary=['en','en','en','en','en','en','zh','zh','zh','ko','ko','vi','vi','pt','pt','es','fr','de','th','id','tl','hi','ru']
const asiaExtras=Object.keys(moreSpoken)
const additional=Object.keys(spokenNames).filter(id=>id!=='unknown'&&id!=='ja'&&!secondary.includes(id)&&!asiaExtras.includes(id))
const cache=new WeakMap()
// These are fictional workplace requirements. Training languages are separate.
export function spokenFor(job){
  if(cache.has(job))return cache.get(job)
  const type=primaryUsage(job),seed=byId(job)*967
  let list
  if(type==='unknown')list=[unknown]
  else if(type==='english'){
    list=[variants.en[3+mix(seed)%3]]
    if(mix(seed+1)%2===0)list.push(variants.ja[1])
  }else{
    list=[variants.ja[type==='daily'?1:type==='report'?2:4]]
    if(mix(seed+2)%100<38){
      const id=secondary[mix(seed+3)%secondary.length]
      list.push(variants[id][mix(seed+4)%profiles.length])
    }
  }
  if(type!=='unknown'&&mix(seed+8)%100<14){
    const id=additional[mix(seed+9)%additional.length]
    list.push(variants[id][mix(seed+10)%profiles.length])
  }
  // Extend the fixture without changing any of the previously assigned languages.
  if(type!=='unknown'&&mix(seed+41)%100<5){
    const id=asiaExtras[mix(seed+42)%asiaExtras.length]
    list.push(variants[id][mix(seed+43)%profiles.length])
  }
  cache.set(job,list)
  return list
}

export const spokenKeys=['spoken','levels','situations']
const dictionaries={spoken:spokenNames,levels,situations}
export const spokenDescriptions=d=>spokenKeys.flatMap(k=>(d[k]||[]).map(id=>dictionaries[k][id]).filter(Boolean))
export const hasSpoken=f=>spokenKeys.some(k=>f?.[k]?.length)
export function spokenPredicate({spoken,levels,situations}){
  // A combination must be satisfied by one language on a multilingual vacancy.
  return j=>spokenFor(j).some(x=>
    (!spoken?.length||spoken.includes(x.id))&&(!levels?.length||levels.includes(x.level))&&
    (!situations?.length||x.uses.some(k=>situations.includes(k))))
}
export const spokenText=(j,brief=false)=>spokenFor(j).map(({id,level,uses})=>
  id==='unknown'?'語学は未確認':spokenNames[id]+'（'+[levels[level],...(brief?[]:uses.map(k=>situations[k]))].join('・')+'）'
).join(' / ')

export function spokenRanks(rows){
  const counts=new Map()
  for(const j of rows)for(const {id,level} of spokenFor(j)){
    if(id==='unknown')continue
    if(!counts.has(id))counts.set(id,{id,name:spokenNames[id],count:0,levels:{}})
    const item=counts.get(id)
    item.count++
    item.levels[level]=(item.levels[level]||0)+1
  }
  return [...counts.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja'))
}
