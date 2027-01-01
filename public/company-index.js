import {coreName,inMarket} from './stock-markets.js'
import {searchable} from './status-model.js'

const kanaGroups=[
 ['ア行','アイウエオヴァィゥェォ'],['カ行','カキクケコガギグゲゴヵヶ'],['サ行','サシスセソザジズゼゾ'],
 ['タ行','タチツテトダヂヅデドッ'],['ナ行','ナニヌネノ'],['ハ行','ハヒフヘホバビブベボパピプペポ'],
 ['マ行','マミムメモ'],['ヤ行','ヤユヨャュョ'],['ラ行','ラリルレロ'],['ワ行','ワヲンヰヱヮ']
]
export const kanaKeys=kanaGroups.map(([key])=>key)
export const letters=Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
export const initialKeys=[...kanaKeys,...letters,'その他']
export function initialOf(raw,reading=''){
 const first=searchable(coreName(raw)).toUpperCase().charAt(0)
 if(letters.includes(first))return first
 const key=searchable(coreName(reading)||coreName(raw)).charAt(0)
 return kanaGroups.find(([,chars])=>key&&chars.includes(key))?.[0]||'その他'
}
// The original English field contains a common "Sample IT" placeholder.
// Use readable English index entries without renaming the original Japanese sample firms.
const full=['Aoba Technologies','NexCode','Link Sphere','Blue Ridge Systems','Tech Forest','Mirai Engineering','Cross Layer','Orbit Data','North Grid','Tokai Digital','iBit Development','Liberta Soft','Sakura Compute','Minato Information Research','Shinonome Cloud','Unison Tech','Central Ware','Prime Node','Sorano Data','Will Base']
const brands='Act Core Wiz Phase East Tri Leaf Clear Arc Iris Bright Cobalt Orca Route Mint Rise Jay Grow Pulse Terra Nine Echo Forte Delta Sky Sonic Quon Able Cosmo Vista'.split(' ')
const suffix=['Technology','Systems','Network','Digital','Solutions','Data Lab','Software','Information Development']
export function englishIndex(k){
 const i=k-21
 return full[k-1]||(i>=0&&i<224?brands[i%30]+' '+suffix[Math.floor(i/30)]:'')
}
export function indexCompany(v){
 const reading=v.reading||coreName(v.text).replace(/^東雲/,'シノノメ')
 const initial=initialOf(v.text,reading)
 const alpha=v.english?.[0]?.toUpperCase()
 const keys=letters.includes(alpha)&&initial!==alpha?[initial,alpha]:[initial]
 const terms=searchable([v.text,reading,v.english,v.hint,v.aliases,v.markets.join(' ')].filter(Boolean).join(' '))
 return {...v,reading,keys,terms}
}
export function browseCompanies(entries,{key='',market='',query=''}={}){
 const terms=query.trim().split(/[\s　]+/).map(searchable).filter(Boolean)
 const candidates=entries.filter(v=>inMarket(v.markets,market)&&terms.every(t=>v.terms.includes(t)))
 const counts=Object.fromEntries(initialKeys.map(k=>[k,0]))
 for(const item of candidates)for(const k of item.keys)counts[k]++
 const results=candidates.filter(v=>!key||v.keys.includes(key))
 const alpha=letters.includes(key)
 results.sort((a,b)=>{
   if(alpha)return (a.english||a.text).localeCompare(b.english||b.text,'en')
   return (key?0:initialKeys.indexOf(a.keys[0])-initialKeys.indexOf(b.keys[0]))||
    searchable(a.reading).localeCompare(searchable(b.reading),'ja')||a.text.localeCompare(b.text,'ja')
 })
 return {results,counts,total:candidates.length}
}
