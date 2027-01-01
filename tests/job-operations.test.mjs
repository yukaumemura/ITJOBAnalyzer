import {test} from 'node:test'
import assert from 'node:assert/strict'
import {operationStatus,operationResults,matchesPosting,operationButtons,operationCard} from '../public/job-operations.js'
import {boardPages,jobRoute} from '../public/publication.js'
const today='2026-12-23'
const ad=(id,status,end='2027-05-01')=>({id,status,version:1,updated:'2026-12-23 10:00',client:'見本の会社',targets:[{name:'三河営業'}],terms:{title:'工程テスト',city:'愛知県豊田市',site:'元町工場',end,skills:'Linux、C++'}})
const live=ad('P001','発行中'),hold=ad('P002','停止中'),past=ad('P003','発行中','2026-12-20'),deleted=ad('P004','削除済み'),ordered={...ad('P005','発注済み'),jobId:'W01'}
const items=[live,hold,past,deleted,ordered]
test('旧求人リンクを集約し、新規と履歴は別ページに維持する',()=>{
 for(const key of ['jobEdit','jobStop','jobOps'])assert.equal(jobRoute(key),'jobOps')
 for(const key of ['jobOps','jobNew','jobHistory','agencyInbox','publish'])assert.ok(boardPages.includes(key)&&jobRoute(key)===key)
})
test('ID・スキル・宛先の組み合わせ、全角・半角、掲載状況、期限と削除の集計',()=>{
 assert.ok(matchesPosting(live,'ｐ００１　元町 linux 三河 C++'))
 assert.ok(!matchesPosting(live,'元町 p002'))
 assert.equal(operationStatus(ad('P','発行中',today),today),'発行中')
 const {rows,count}=operationResults(items,today,'豊田　工程','一覧','勤務終了が近い順')
 assert.equal(rows.length,4)
 assert.equal(rows[0].id,'P003')
 assert.equal(items[0].id,'P001')
 assert.deepEqual(count,{'一覧':4,'発行中':1,'停止中':1,'下書き':0,'期間終了':1,'発注済み':1,'削除済み':1})
 assert.deepEqual(operationResults(items,today,'P004','削除済み').rows,[deleted])
 assert.deepEqual(operationResults(items,today,'存在しない名称','一覧').rows,[])
})
test('操作ボタンは状態ごとに出し分け、発注済みと期限切れの誤操作を防ぐ',()=>{
 const buttons=p=>operationButtons(p,today,(_,k)=>k+' ').trim()
 assert.equal(buttons(live),'details edit pause remove')
 assert.equal(buttons(hold),'details edit resume remove')
 assert.equal(buttons(ad('P006','停止中','2026-12-22')),'details edit remove')
 assert.equal(buttons(past),'details edit remove')
 assert.equal(buttons(deleted),'details restore')
 assert.equal(buttons(ordered),'details work')
 assert.equal(buttons(ad('P007','下書き')),'details edit remove')
})
test('検索結果のタイトル、勤務地、求人IDはHTMLとして実行されない',()=>{
 const p=ad('a"b','発行中');p.terms.title='<b>見本</b>';p.terms.site='<工場>'
 const output=operationCard(p,today,{badge:x=>x,signal:()=>'',actions:()=>''})
 assert.ok(output.includes('a&quot;b')&&output.includes('&lt;b&gt;')&&output.includes('&lt;工場&gt;'))
 assert.doesNotMatch(output,/<b>見本|undefined/)
})
