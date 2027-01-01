import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../public/viz-core.js'
import {quantiles,ranked,boxData,waterfall,mountBoxes} from '../public/market-viz.js'
import {responses,requestStages,staffingRows,cohorts,waitStats,categoriesOf,profileStats} from '../public/operations-model.js'
import {gantt,pareto,matchChart,completion,waitChart,stageChart,staffed,cohortChart,responseChart,mountPromo} from '../public/operations-viz.js'
import {weeklyData,weeklyView,thresholdStats,monday} from '../public/tracking-viz.js'
const today='2026-12-20'
test('グラフ一覧は19項目でページと題名がそろう',()=>{
 assert.equal(new Set(catalog.slice(1).map(v=>v[2])).size,19)
 assert.ok(catalog.slice(1).every(row=>row.slice(0,5).every(Boolean)))
})
test('月末在庫の増減は前月末・当月末を復元できる',()=>{
 const html=waterfall({flow:{kept:5,added:7,lost:4}})
 assert.match(html,/前月末 9件、当月のみ 7件、前月のみ 4件、当月末 12件/)
 assert.match(html,/\+3件/)
 assert.doesNotMatch(waterfall({flow:{kept:0,added:0,lost:0}}),/NaN|Infinity/)
})
test('求人の増減は4本の横棒を共通スケールで表示し、3つの結果を数値で示す',()=>{
 assert.equal(catalog[1][3],'横棒グラフ')
 const html=waterfall({flow:{kept:7658,added:8827,lost:7686}})
 for(const [label,total] of [['前月差','+1,141件'],['継続掲載','7,658件'],['掲載の入れ替わり','16,513件']]){
   assert.ok(html.includes(`<dt>${label}</dt><dd>${total}</dd>`))
 }
 assert.deepEqual([...html.matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1]),['15,344件','+8,827件','−7,686件','16,485件'])
 const widths=flow=>[...waterfall({flow}).matchAll(/<i style="width:([\d.]+)%/g)].map(m=>+m[1])
 assert.deepEqual(widths({kept:5,added:0,lost:5}),[100,0,50,50])
 assert.deepEqual(widths({kept:0,added:0,lost:0}),[0,0,0,0])
})
test('給料の分位数は欠損を除外し、市区町村ごとに同じ職種のみ比較',()=>{
 assert.deepEqual(quantiles([1,null,NaN,5,2,4]),[1,1.75,3,4.25,5])
 assert.equal(quantiles([]),null)
 const areaRows=[{pref:'23',city:'23211',role:'社内SE',salary:450},{pref:'23',city:'23211',role:'社内SE',salary:550},{pref:'23',city:'23211',role:'QA',salary:630}]
 assert.deepEqual(boxData(areaRows,'社内SE'),[{city:'23211',count:2,q:[450,475,500,525,550]}])
 const node={}
 mountBoxes(node,{areaRows,city:'23211',pref:'23'},{name:()=> '豊田市'},'社内SE')
 assert.match(node.innerHTML,/中央値 500万円/)
})
test('同数のスキル順位を飛ばす',()=>{
 assert.deepEqual(ranked([{skills:['java','python','typescript']},{skills:['java','python']}]).map(v=>v.rank),[1,1,3])
})
test('返信待ち・日付不明・下書きを分離し、上書き後も初回回答日を使用',()=>{
 const issuedAt='2026-12-18 17:00'
 const dest={issuedAt,firstReplyAt:'2026-12-21 09:00',reply:{at:'2026-12-25'}}
 const items=[{targets:[dest,{issuedAt},{reply:{at:today}}]},{status:'下書き'}]
 assert.deepEqual(responses(items,true),{bins:[0,0,1,0],pending:1,missing:1,total:3})
 assert.deepEqual(responses([dest],false,true).bins,[0,1,0,0])
})
test('進捗は重複する配属を1案件とし、派遣元限定の面談は派遣先の集計に含めない',()=>{
 const j={receivedOn:'2026-11-30',id:'J',proposal:{}},p={job:'J',start:today,meetings:[{kind:'本人面談',status:'実施済',date:today}]}
 assert.deepEqual(requestStages([j],[p,p],today)[0].counts,[1,1,1,1])
 const logged={...j,candidateOn:today}
 assert.deepEqual(requestStages([logged],[p,p],today)[0].candidate,[1,1,1,1])
 assert.deepEqual(requestStages([j],[p,p],today)[0].candidate,[1,0,0,0])
 assert.equal(requestStages([logged],[p],today,true)[0].candidate,undefined)
 assert.match(stageChart(requestStages([logged],[p,p],today),'','candidate'),/候補者提案/)
 assert.deepEqual(requestStages([j],[p],today,true)[0].counts,[1,1,0,0])
 assert.deepEqual(requestStages([j],[{...p,start:'2027-03-01'}],today)[0].counts,[1,1,1,0])
 assert.equal(requestStages([{id:1}],[],today)[0].month,'依頼月未記録')
})
test('更新管理の期限を優先し、目安とは区別、終了後は非表示',()=>{
 const a={job:'J',meetings:[],start:'2026-12-01',end:'2027-01-31'}
 const html=entry=>gantt([entry],[],today)
 assert.match(html(a),/回答目安 2027-01-01/)
 assert.match(html({...a,replyBy:today}),/回答期限 2026-12-20/)
 assert.doesNotMatch(html({...a,replyBy:today,closed:true}),/回答期限 2026-12-20/)
})
test('確保人数は兼務者を一人とし、過去の枠を除外する',()=>{
 const j={id:'a',role:'運用',count:2,end:today}
 const p={person:1,job:'a',start:today,end:today}
 const list=staffingRows([j,{...j,end:'2026-12-01'}],[p,p],today)
 assert.deepEqual(list,[{demo:false,role:'運用',need:2,filled:1,gap:1}])
})
test('待機日数は開始日不明を除く。境界値と90パーセンタイルを検証',()=>{
 assert.deepEqual(waitStats([null,1,7,8,14,15,21,22,28,29,30]),{bins:[2,2,2,2,2],median:18,p90:29,missing:1})
 assert.equal(waitStats([]).p90,null)
})
test('同月修了者をまとめ、関連技術のある配属だけを集計し、未経過は空欄',()=>{
 const course={status:'修了',skills:'SQL、Linux',person:'a',end:'2026-11-05'}
 const p={job:1,start:'2026-12-02',person:'a'}
 const result=cohorts({today,trainingLog:[course,course,{...course,person:'b'}],jobs:[{id:1,skills:'linux'},{id:2,skills:'Java'}],placements:[p,{...p,person:'b',job:2},{...p,start:'2026-11-01'}]})
 assert.deepEqual(result,[{m:'2026-11',count:2,unknown:0,cells:[0,1,null,null,null,null,null]}])
})
test('紹介の操作は対象の順に一度ずつ集計する',()=>{
 const old=global.document,slot={},video={},jobs={tagName:'DETAILS',open:true}
 const promo={dataset:{version:'trial'},querySelector:k=>k==='video'?{addEventListener:(k,f)=>video[k]=f}:k==='[data-vz-jobs]'?jobs:null}
 global.document={createElement:()=>slot}
 try{
  mountPromo({querySelector:()=>promo,append:()=>{}})
  jobs.ontoggle()
  assert.equal((slot.innerHTML.match(/0回/g)||[]).length,2)
  video.play();video.play();jobs.ontoggle();jobs.ontoggle()
  assert.equal((slot.innerHTML.match(/1回/g)||[]).length,3)
 }finally{if(old===undefined)delete global.document;else global.document=old}
})
test('プロフィールは必須項目のみ、既読率は自分が受信した通知のみ',()=>{
 assert.deepEqual(profileStats(true,{displayName:'氏名',organization:'社',department:' ',memo:'a'}),{num:2,total:3})
 assert.match(completion(null,{me:{key:1},messages:[{to:1,read:true},{to:2,read:false}]}),/1 \/ 1　100%/)
})
test('理由は多い順。集計に本文を含めず、項目をエスケープ',()=>{
 const rows=[{category:'<b>',body:'非公開'},{category:'勤務'},{category:'勤務'}]
 const a=categoriesOf(rows)
 assert.equal(a[0].name,'勤務')
 assert.equal(a.at(-1).pc,100)
 assert.doesNotMatch(pareto(rows),/非公開|<b>/)
})
test('回答評価は月曜始まりの8週間、評価のない週は欠損扱い',()=>{
 assert.equal(monday(today),'2026-12-14')
 const r=weeklyData({'2026-12-14':[10,3,1]},today)
 assert.equal(r.length,8)
 assert.equal(r[7].rate,75)
 assert.equal(r[6].rate,null)
 assert.match(weeklyView(r),/60%/)
})
test('通信異常の継続時間は欠測前と最終点を除く',()=>{
 const s=thresholdStats([0,1000,2000,7000,8000].map(t=>({t,flags:['latency']})),'latency')
 assert.equal(s.duration,3000)
 assert.equal(s.count,5)
 assert.deepEqual(s.blocks,[[0,1,2],[3,4]])
 assert.deepEqual(s.gaps,[3])
})
test('記録がないときに不正な数値を表示しない',()=>{
 const views=[stageChart([]),responseChart([],false),matchChart(null),cohortChart({trainingLog:[]}),staffed([]),waitChart([]),completion(null),pareto([]),weeklyView(weeklyData({},today))]
 for(const v of views)assert.doesNotMatch(v,/NaN|Infinity|undefined/)
})

import {survey,childcareCard,stackStats,stackCard} from '../public/company-insights.js'
import {createSample} from '../public/model.js'
import {attributes} from '../public/job-facts.js'
import {readFileSync} from 'node:fs'
test('拠点アンケートは重複求人を除き、地域と企業で同じ5段階の集計を使う',()=>{
 const m='2026-11',a={company:'A',city:'23',siteId:'x'},b={...a,company:'B'}
 const one=survey([a],m),both=survey([a,a,b],m)
 assert.deepEqual(one,survey([a,a],m))
 assert.deepEqual(both,survey([b,a],m))
 assert.equal(both.total,one.total+survey([b],m).total)
 for(const x of both.answers){
   assert.equal(x.votes.reduce((a,b)=>a+b),both.total)
   assert.equal(x.good,x.votes[3]+x.votes[4])
   assert.ok(x.mean>=1&&x.mean<=5)
 }
 assert.equal(catalog[3][0],'dashboard')
 assert.match(childcareCard([a],m,'X'),/育児支援満足度/)
 assert.doesNotMatch(childcareCard([],m,'X'),/NaN|Infinity/)
})
test('サンプル企業の技術・開発環境は同一求人内の重複を除外して集計',()=>{
 const data=createSample(JSON.parse(readFileSync('public/map/areas.json','utf8')))
 const rows=data.postings.slice(0,150).map(j=>attributes(data,j))
 const groups=stackStats(rows)
 assert.ok(groups.length>=30)
 for(const g of groups)assert.ok(g.tools.every(([,count])=>count>0&&count<=rows.length))
 const markup=stackCard(rows,'<A>')
 assert.match(markup,/&lt;A&gt;/)
 assert.match(markup,/フレームワーク/)
 assert.match(markup,/CI\/CD/)
 assert.match(markup,/ビジネスチャットツール/)
})

test('育児支援の5軸はそれぞれの4点・5点の回答率と一致し、月や対象を変えると更新される',()=>{
 const a={company:'A',city:'23',siteId:'x'},b={...a,siteId:'y'}
 assert.equal(catalog[3][3],'レーダーチャート')
 const shapes=new Set()
 for(const [rows,month] of [[[a,a],'2026-11'],[[a,b],'2026-11'],[[a,b],'2026-10']]){
   const card=childcareCard(rows,month,'<地域名>')
   const {total,answers}=survey(rows,month)
   assert.match(card,/&lt;地域名&gt;/)
   assert.match(card,/role="img" aria-label="育児支援満足度のレーダーチャート/)
   assert.doesNotMatch(card,/ins-meter|ins-rates|NaN|Infinity|undefined/)
   assert.equal(card.match(/class="care-ring"/g).length,4)
   const shape=card.match(/class="care-shape" points="([^"]+)"/)[1]
   shapes.add(shape)
   const vertices=shape.split(' ').map(p=>p.split(',').map(Number))
   assert.equal(vertices.length,5)
   for(const [i,item] of answers.entries()){
     const [x,y]=vertices[i]
     const rate=(item.votes[3]+item.votes[4])/total
     assert.ok(Math.abs(Math.hypot(x-180,y-150)-105*rate)<.01)
     const percentage=(rate*100).toLocaleString('ja-JP',{maximumFractionDigits:1})+'%'
     assert.ok(card.includes(item.label+' '+percentage))
     assert.ok(card.includes('>'+percentage+'</text>'))
   }
   assert.match(card,/評価の内訳と集計方法/)
 }
 assert.equal(shapes.size,3)
 const empty=childcareCard([],'2026-11','全国')
 assert.match(empty,/回答はありません/)
 assert.doesNotMatch(empty,/care-radar|NaN|Infinity|undefined/)
})

