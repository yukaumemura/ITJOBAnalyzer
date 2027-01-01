import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildSearch,emptySearch,geography,invalidAge} from '../public/work-search.js'
import {searchPanel} from '../public/work-search-ui.js'
import {project,seed} from '../lib/work.mjs'

const today='2026-12-19'
const locate=geography(JSON.parse(readFileSync('public/map/areas.json')))
const search=(w=seed(today))=>{
 const index=buildSearch({...project(w,'sales'),today,locate})
 return (tab,filter={})=>index.search(tab,{...emptySearch(),...filter}).results.map(r=>r.item.id)
}

test('名前・地域・年齢・性別・キーワードを重ねて案件と配属記録を検索',()=>{
 const find=search()
 const q={name:'テスト会員Ａ',pref:'愛知県',city:'豊田市',min:'34',max:'34',gender:'女性',q:'元町　ＬＩＮＵＸ Oracle'}
 for(const [tab,id] of [['jobs','J01'],['people','E01'],['renew','A01'],['follow','A01']]){
   assert.deepEqual(find(tab,q),[id])
   assert.deepEqual(find(tab,{...q,city:'刈谷'}),[])
   assert.deepEqual(find(tab,{...q,q:'Linux 北海道'}),[])
 }
 assert.deepEqual(find('jobs',{q:'三河　テスト',gender:'女性',max:'30'}),['J03'])
 assert.deepEqual(find('jobs',{state:'受注',name:'営業A',q:'高岡'}),['J03'])
 assert.deepEqual(find('people',{gender:'未登録'}),['E04'])
 assert.deepEqual(find('people',{min:'40'}),['E02'])
 assert.deepEqual(find('people',{max:'100'}),['E01','E02','E03'])
 assert.deepEqual(find('jobs',{}),['J01','J02','J03','J04','J05'])
 assert.equal(find('jobs',{gender:'未登録'}).length,0)
 assert.deepEqual(find('people',{pref:'愛知',state:'待機中'}),[])
})
test('同じ案件に複数人いても名前と性別と年齢を別の人から拾わない',()=>{
 const w=seed(today)
 w.placements.push({...w.placements[0],id:'A04',person:'E02'})
 const find=search(w)
 assert.deepEqual(find('jobs',{gender:'男性',name:'テスト会員 A'}),[])
 assert.deepEqual(find('jobs',{min:'40',name:'テスト会員 A'}),[])
 assert.deepEqual(find('jobs',{min:'40',name:'テスト会員 B',city:'豊田'}),['J01'])
 assert.deepEqual(find('jobs',{city:'豊田市'}),['J01','J03'])
 assert.deepEqual(find('people',{city:'豊田市',q:'刈谷'}),[])
})
test('市区町村・郡・政令指定都市・単独市名と曖昧地名を扱う',()=>{
 assert.equal(locate({city:'愛知県　名古屋市中区'}).city,'名古屋市中区')
 assert.equal(locate({city:'東京都八王子市'}).city,'八王子市')
 assert.equal(locate({city:'北海道札幌市北区'}).city,'札幌市北区')
 assert.equal(locate({city:'豊田市'}).pref,'愛知県')
 assert.equal(locate({city:'府中市'}).pref,'')
 assert.equal(locate({city:'京都府京都市'}).pref,'京都府')
 assert.equal(locate({city:'愛知県西春日井郡豊山町'}).city,'西春日井郡豊山町')
 const index=buildSearch({...project(seed(today),'sales'),today,locate})
 const a=index.options('jobs','愛知県')
 assert.ok(a.cities.includes('豊田市'))
 assert.equal(index.options('jobs','岐阜県').cities.length,0)
 assert.equal(index.options('jobs','').cities.filter(x=>x==='豊田市').length,1)
})
test('担当者名・所属・職種と年齢範囲の検査',()=>{
 const w=seed(today)
 w.contacts.push({id:'C',name:'窓口 Ａ',company:'試作会社',dept:'総務',role:'client'})
 assert.deepEqual(search(w)('directory',{name:'窓口A',q:'試作　総務'}),['C'])
 assert.match(invalidAge({min:'35',max:'30'}),/下限/)
 for(const min of ['-1','121','8.5','ABC'])assert.ok(invalidAge({min}))
})
test('派遣先画面と個人画面に名簿専用の検索欄を出さない',()=>{
 for(const tab of ['jobs','follow','renew']){
   const html=searchPanel(tab,false,emptySearch(),{prefs:[],cities:[]})
   assert.doesNotMatch(html,/性別|年齢|gender/)
   assert.match(html,/派遣先の市区町村/)
 }
})
