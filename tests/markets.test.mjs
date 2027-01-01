import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createSample,emptyFilters} from '../public/model.js'
import {createIndex} from '../public/status-model.js'
import {corp,makeContext} from '../public/firm-model.js'
import {initialKeys,initialOf,englishIndex,indexCompany,browseCompanies} from '../public/company-index.js'
import {exchanges,validListing,inMarket,profileDirectory} from '../public/stock-markets.js'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const entries=data.companies.map(c=>{
 const x=corp(data,c.id)
 return indexCompany({id:c.id,text:c.name,english:englishIndex(x.k),markets:x.markets,hint:x.ticker,aliases:x.former+' '+x.number})
})
test('Coalesces kana rows, legal prefixes and fullwidth initials',()=>{
 for(const [s,key] of [['株式会社がく','カ行'],['ｼﾞｪｲ','サ行'],['トライ','タ行'],['バイオ','ハ行'],['プライム','ハ行'],['みなと','マ行'],['わかば','ワ行'],['㈱ＡＢＣ','A'],['zApp','Z'],['123','その他']])assert.equal(initialOf(s),key)
 assert.equal(initialOf('東雲','しののめ'),'サ行')
 assert.equal(entries.find(x=>x.text.startsWith('東雲')).keys[0],'サ行')
 assert.equal(initialKeys.length,37)
})
test('All 244 firms occur once overall, once in kana and once by their English alias',()=>{
 assert.equal(browseCompanies(entries).results.length,244)
 for(const group of [initialKeys.slice(0,10),initialKeys.slice(10,36)]){
   const ids=group.flatMap(key=>browseCompanies(entries,{key}).results.map(x=>x.id))
   assert.equal(ids.length,244)
   assert.equal(new Set(ids).size,244)
 }
 assert.deepEqual(browseCompanies(entries,{key:'カ行',query:'くろす Ｓ１００７'}).results.map(x=>x.id),['C007'])
 assert.deepEqual(browseCompanies(entries,{key:'C',query:'Cross Layer'}).results.map(x=>x.id),['C007'])
 assert.equal(browseCompanies(entries,{key:'ア行',query:'Cross Layer'}).results.length,0)
 assert.equal(browseCompanies(entries,{query:'旧クロスレイヤー開発'}).results.length,1)
})
test('Company picker and company status use the same exchange and count jobs once',()=>{
 const index=createIndex(data)
 for(const market of [...exchanges,'上場','非上場','未設定']){
    const set=new Set(browseCompanies(entries,{market}).results.map(x=>x.id))
    assert.equal(set.size>0,market!=='未設定')
    const c=makeContext(data,emptyFilters(),'2026-11',index,{listed:market},[])
    assert.equal(c.rows.length,index.query(emptyFilters(),'2026-11').rows.filter(x=>set.has(x.company)).length)
    assert.equal(new Set(c.rows.map(j=>j.id)).size,c.rows.length)
 }
})
test('User-only listing overrides, clearing, duplicate names and unlisted state',()=>{
 const a={type:'provider',name:'株式会社クロスレイヤー',markets:['東証プライム','名証']}
 assert.equal(validListing(a.markets),true)
 data.companyDirectory=profileDirectory(data.companies,[a])
 for(const m of a.markets)assert.ok(inMarket(corp(data,'C007').markets,m))
 data.companyDirectory=profileDirectory(data.companies,[{...a,markets:[]}])
 const x=corp(data,'C007')
 assert.ok(!x.listed&&!inMarket(x.markets,'非上場')&&inMarket(x.markets,'未設定'))
 const collision=profileDirectory(data.companies,[a,{...a,type:'client'}])
 assert.equal(collision.separate.length,2)
 assert.equal(collision.linked.size,0)
 delete data.companyDirectory
})

test('Initial and market selection actually constrain the status and monthly history',()=>{
 const key='カ行',listed='東証プライム'
 const ids=browseCompanies(entries,{key}).results.map(x=>x.id)
 const group=browseCompanies(entries,{key,market:listed}).results.map(x=>x.id)
 assert.equal(group.length,7)
 const c=makeContext(data,emptyFilters(),'2026-11',createIndex(data),{listed,directory:{key,ids}},[])
 assert.equal(new Set(c.rows.map(j=>j.company)).size,7)
 assert.ok(c.series.flat().every(j=>group.includes(j.company)))
})

import {companyRows} from '../public/company-results.js'
import {companyIds,companySelection,withoutCompanies,companyDescription} from '../public/company-selection.js'
import {draftOf,filtersOf,fullDescription} from '../public/finder-model.js'
import {analysis,filterBase,snapshot,endOf} from '../public/model.js'
import {listingSearch} from '../public/entry-model.js'
const sampleMonth='2026-11'
test('Changing initial, keyword and market preserves explicit selections without duplicate firms',()=>{
 const ids=['C007','C013','C020','C001','C019','C007']
 const picked=companySelection(ids,[],{key:'Z',market:'名証'})
 assert.deepEqual(companyIds(picked),ids.slice(0,-1))
 assert.equal(companyDescription(data,picked).includes('5社'),true)
 const f=filtersOf(draftOf({...emptyFilters(),...picked,pref:'23'}))
 assert.deepEqual(companyIds(f),ids.slice(0,-1))
 assert.equal(f.pref,'23')
 const base=filterBase(data,f)
 assert.ok(base.every(j=>j.pref==='23'&&ids.includes(j.company)))
 assert.ok(base.length)
 const reset=withoutCompanies(f)
 assert.equal(reset.pref,'23')
 assert.deepEqual(companyIds(reset),[])
 assert.deepEqual(companySelection(['C007'],[]),{company:'C007'})
 assert.deepEqual(companySelection([],[]),{company:''})
})
test('Market and initial alone can filter jobs, firm status, ranking and region history consistently',()=>{
 const index=createIndex(data)
 const rows=snapshot(data.postings,endOf(sampleMonth),{})
 const catalog=companyRows(data,rows,index.enrich).map(indexCompany)
 const filter={key:'カ行',market:'東証プライム'}
 const {results}=browseCompanies(catalog,filter)
 const picked=companySelection([],results,filter)
 const f=filtersOf(draftOf({...emptyFilters(),...picked}))
 const expected=results.reduce((s,v)=>s+v.amount,0)
 assert.equal(expected,854)
 assert.equal(companyIds(f).length,7)
 assert.ok(fullDescription(data,f).includes('東証プライム'))
 const a=analysis(data,f,sampleMonth,true)
 assert.equal(a.rows.length,expected)
 assert.equal(a.summary.firms,7)
 assert.ok(a.series.flat().every(j=>companyIds(f).includes(j.company)))
 const c=makeContext(data,f,sampleMonth,index,{},[])
 assert.equal(c.rows.length,expected)
 const jobs=listingSearch(data,index.enrich)(rows,endOf(sampleMonth),f)
 assert.deepEqual(jobs.matches.map(j=>j.id),a.rows.map(j=>j.id))
 assert.ok(c.series.flat().every(j=>companyIds(f).includes(j.company)))
})
test('Explicit selection across multiple exchanges, private rows, and empty candidate handling',()=>{
 const picked=companySelection([], [{id:'C001'},{id:'C001'},{id:'profile-client',privateOnly:true}], {market:'上場'})
 assert.deepEqual(companyIds(picked),['C001'])
 assert.equal(filterBase(data,companySelection([],[],{key:'Z'})).length,0)
 const f=companySelection(data.companies.map(v=>v.id),[])
 assert.equal(companyIds(f).length,244)
 assert.equal(filterBase(data,f).length,data.postings.length)
})

test('District checks and selected companies compose without widening location on zero matches',()=>{
 const sample=snapshot(data.postings,endOf(sampleMonth),{})
 const draft=draftOf({})
 draft.locations=['01101','01102']
 const f=filtersOf(draft)
 const scoped=analysis(data,f,sampleMonth).rows
 assert.equal(scoped.length,108)
 const ids=[...new Set(scoped.map(j=>j.company))].slice(0,2)
 const withFirms={...f,...companySelection(ids,[])}
 const flow=filtersOf(draftOf(withFirms))
 const expected=scoped.filter(j=>ids.includes(j.company))
 assert.deepEqual(analysis(data,flow,sampleMonth).rows,expected)
 assert.deepEqual(listingSearch(data,createIndex(data).enrich)(sample,endOf(sampleMonth),flow).matches,expected)
 const none=data.companies.find(c=>!scoped.some(j=>j.company===c.id))
 assert.equal(analysis(data,{...f,company:none.id},sampleMonth).rows.length,0)
 assert.equal(analysis(data,withoutCompanies(flow),sampleMonth).rows.length,108)
})
