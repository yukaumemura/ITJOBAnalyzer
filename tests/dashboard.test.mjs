import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSample,analysis,skillStats} from '../public/model.js'
import {createIndex,rank} from '../public/status-model.js'
import {aggregate,labelsFor,matchTool,observation,period,portfolio,projectRecord,toolRanks} from '../public/dashboard-model.js'

const data=createSample(JSON.parse(readFileSync(new URL('../public/map/areas.json',import.meta.url))))
const index=createIndex(data)
const month='2026-11'
const rows=analysis(data,{pref:'23'},month).rows.map(index.enrich)

test('資格・免許の内訳は同じ都道府県・集計月の求人に一致する',()=>{
  const status=index.query({pref:'23'},month).rows
  for(const kind of ['資格','免許']){
    const list=rank(rows,kind)
    assert.ok(list.length>=3)
    assert.deepEqual(list,rank(status,kind))
    for(const x of list){
      assert.equal(x.must+x.nice,x.total)
      assert.equal(x.total,rows.filter(j=>[...j.must,...j.nice].includes(x.id)).length)
    }
  }
})
test('技術34分類は選択中の求人だけを重複なく集計し、元のスキル件数を維持する',()=>{
  const groups=toolRanks(rows)
  assert.equal(groups.length,34)
  for(const {key,items} of groups){
    assert.ok(items.length>=3)
    for(const item of items){
      assert.equal(item.count,rows.filter(j=>labelsFor(j)[key].includes(item.name)).length)
      assert.equal(item.share,100*item.count/rows.length)
      if(key==='framework')assert.ok(item.languages.length)
    }
    if(['language','framework'].includes(key)){
      for(const x of skillStats(rows,key))assert.equal(items.find(t=>t.name===x.name)?.count,x.count)
    }
  }
  assert.ok(toolRanks([]).every(x=>!x.items.length))
  assert.deepEqual(labelsFor(rows[0]),labelsFor({...rows[0]}))
})
test('案件の同一月の記録は集計月を変えても同じで、遅延と障害が重なった月を二重計上しない',()=>{
  assert.deepEqual(period('2026-02'),['2025-09','2025-10','2025-11','2025-12','2026-01','2026-02'])
  const dates=period(month)
  const joint=rows.find(j=>observation(j,month)===3)
  assert.ok(joint)
  assert.equal(projectRecord(joint,[month]).flagged,1)
  const missing=rows.find(j=>observation(j,month)==null)
  assert.equal(projectRecord(missing,[month]).rate,null)
  for(const j of rows.slice(0,20)){
    assert.deepEqual(projectRecord(j,dates).months.slice(0,5),projectRecord(j,period('2026-10')).months.slice(1))
  }
})
test('企業の炎上率は延べ記録月で重み付けし、月間残業の不明値と0を区別する',()=>{
  const result=aggregate([{flagged:1,observed:1,hours:0},{flagged:0,observed:3,hours:20},{flagged:0,observed:0,hours:null}])
  assert.deepEqual(result,{count:3,known:2,hours:10,observed:4,flagged:1,rate:25})
  assert.equal(aggregate([]).hours,null)
  assert.equal(aggregate([]).rate,null)
  const {projects,groups,firms}=portfolio(rows,month)
  assert.equal(projects.length,rows.length)
  for(const {id,...metrics} of firms)assert.deepEqual(aggregate(groups.get(id)),metrics)
})

import {keywordIndex,listingSearch} from '../public/entry-model.js'
test('拠点、資格、ツールと複数語で検索した結果が求人一覧とダッシュボードで一致する',()=>{
  const current=analysis(data,{},month)
  const subset={...data,postings:current.rows}
  subset.keywordTest=keywordIndex(subset)
  const listing=listingSearch(subset,index.enrich)
  for(const term of ['豊田第１工場','基本情報技術者','Postman','GitHub　Copilot','Figma']){
    const filters={more:{q:term}}
    const results=analysis(subset,filters,month).rows
    assert.ok(results.length)
    if(term==='豊田第１工場')assert.equal(results.length,175)
    assert.deepEqual(results,listing(current.rows,current.day,filters).matches)
  }
})
test('開発ツールの完全一致検索がすべての分類で掲載件数と一致する',()=>{
  for(const group of toolRanks(rows).slice(2))for(const item of group.items){
    const matches=matchTool(v=>v===item.name)
    assert.equal(rows.filter(matches).length,item.count)
  }
  assert.equal(matchTool(()=>false),null)
})

import {marketMenu,rankIndex,isMarketPage,workloadCard,sections} from '../public/market.js'
import {workloadSummary} from '../public/dashboard-model.js'
import {mountRankings} from '../public/dashboard.js'

test('ダッシュボードのナビゲーションから3ページを選べ、現在地のリンクだけが選択される',()=>{
  for(const key of ['dashboard','status','ranking','jobs']){
    const markup=marketMenu(key)
    assert.match(markup,/aria-expanded="false" aria-controls="market-links"/)
    assert.equal((markup.match(/<a href=/g)||[]).length,3)
    for(const id of ['dashboard','status','ranking']){
      assert.equal(markup.includes('href="#'+id+'" aria-current="page"'),id===key)
      assert.ok(markup.includes('href="#'+id+'"'))
    }
    assert.equal(isMarketPage(key),key!=='jobs')
  }
  const html=rankIndex({postings:100,firms:8})
  assert.equal(sections.length,6)
  assert.doesNotMatch(html,/残業|開発炎上率/)
  for(const [id,name] of sections){
    assert.ok(html.includes('data-id="'+id+'"'))
    assert.ok(html.includes(name))
  }
})

test('ダッシュボードの残業・開発状況は企業別と案件別の全記録に一致し、月別に集計する',()=>{
  for(const sample of [[],rows.slice(0,1),rows]){
    const {total,history}=workloadSummary(sample,month)
    const {projects,dates}=portfolio(sample,month)
    assert.deepEqual(total,aggregate(projects))
    assert.deepEqual(history.map(x=>x.date),dates)
    assert.equal(history.reduce((s,x)=>s+x.flagged,0),total.flagged)
    assert.equal(history.reduce((s,x)=>s+x.observed,0),total.observed)
    const html=workloadCard(sample,month)
    assert.doesNotMatch(html,/NaN|undefined|jtrend-firms|jtrend-projects|jtrend-rank/)
    assert.equal((html.match(/class="market-month"/g)||[]).length,sample.length?6:0)
  }
})

test('ランキングのCSVから残業時間と開発状況を除き、資格・免許とツールを全順位出力する',()=>{
  const root=new Map()
  function lookup(id){
    if(!root.has(id))root.set(id,{innerHTML:'',querySelector:sel=>lookup(sel.slice(1))})
    return root.get(id)
  }
  const before=globalThis.document
  globalThis.document={getElementById:lookup}
  try{
    for(const sample of [rows,[]]){
      const write=mountRankings(sample)
      const table=[]
      write(table)
      assert.match(lookup('jtrend-rank').innerHTML,/ライセンスランキング/)
      assert.match(lookup('jtrend-speech').innerHTML,/語学ランキング/)
      assert.match(lookup('jtrend-tools').innerHTML,/開発環境・ツールランキング/)
      assert.deepEqual([...root.keys()],['jtrend-rank','jtrend-speech','jtrend-tools'])
      for(const label of ['資格','免許'])assert.equal(table.filter(x=>x[0]===label).length,rank(sample,label).length)
      assert.equal(table.some(x=>x[0].startsWith('案件別')||x[0].startsWith('企業別')),false)
      if(sample.length){
        for(const group of toolRanks(sample))assert.equal(table.filter(x=>x[0]===group.title).length,group.items.length)
      }else assert.deepEqual(table,[])
    }
  }finally{
    if(before===undefined)delete globalThis.document
    else globalThis.document=before
  }
})

test('求人管理は求人一覧のメニュー内にあり、開いた画面だけ現在地を示す',()=>{
  const links=['jobs','talent','dispatchdesk','jobNew','jobOps','jobHistory','publish','agencyInbox']
  for(const key of links){
    const html=marketMenu(key,'jobs')
    for(const path of links)assert.ok(html.includes('href="#'+path+'"'))
    assert.equal((html.match(/aria-current=/g)||[]).length,1)
    assert.ok(html.includes('href="#'+key+'" aria-current="page"'))
    assert.equal((html.match(/求人操作/g)||[]).length,1)
    assert.match(html,/id="jobs-toggle"[^>]*class="current"/)
    assert.match(html,/人材マッチング/)
    assert.match(html,/派遣業務管理<small>常用雇用型派遣<\/small>/)
    assert.doesNotMatch(html,/企業分析|#clients/)
    assert.doesNotMatch(html,/jobEdit|jobStop|求人内容更新|特定の該当求人を削除または一時掲載休止/)
    assert.deepEqual([...html.matchAll(/href="#(\w+)"/g)].map(m=>m[1]),links)
  }
})
