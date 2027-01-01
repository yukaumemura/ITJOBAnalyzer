import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSample,analysis,emptyFilters,skillStats} from '../public/model.js'
import {attributes} from '../public/status-model.js'
import {classify,interpret,matches,answer} from '../public/chappy-model.js'
import {demo,monitor,parseCSV,csv,header,note} from '../public/iot-model.js'
import {scopeFor} from '../public/chappy.js'
import {chappyRequest,facts} from '../lib/chappy.mjs'
const data=createSample(JSON.parse(readFileSync('public/map/areas.json')))
const ask=(q,f=emptyFilters(),x={})=>interpret(data,q,f,x)
test('豊田市・日勤・転勤なしを抽出し、次の質問に条件を引き継ぐ',()=>{
 const first=ask('豊田市で日勤・転勤なしの求人は？')
 assert.equal(first.filters.city,'23211')
 assert.equal(first.filters.pref,'23')
 const a=analysis(data,first.filters,'2026-11'),details=a.rows.map(j=>attributes(data,j))
 assert.deepEqual(details.filter(j=>matches(j,first.flags)),details.filter(j=>j.shift==='日勤'&&j.transfer==='なし'))
 const next=ask('どんな資格が必要？',first.filters,first.flags)
 assert.equal(next.aim,'certs');assert.deepEqual(next.flags,first.flags)
 assert.deepEqual(first.filters,next.filters)
 assert.equal(classify('地域別に比較'),'places')
 assert.equal(classify('営業先の候補'),'firms')
 assert.equal(classify('需要の高い言語は？'),'skills')
 assert.equal(ask('JavaScriptの求人件数').filters.skill,'javascript')
 assert.equal(ask('未経験で新卒の求人').flags.grad,true)
 assert.equal(ask('IoTの求人').flags.sensor,true)
 assert.equal(ask('Linuxで日勤').flags.linux,true)
 assert.equal(ask('AIの求人').filters.role,'データ・AI')
 assert.equal(ask('CCNAの求人').flags.cert,'ccna')
})
test('不明条件や採用確率を無理に数値化しない',()=>{
 for(const q of ['採用率は？','受かりやすい企業','性別で比較','未経験で年齢別に','豊田市と刈谷市で比較','トヨタ自動車の求人件数','通勤30分以内','こんにちは'])assert.ok(ask(q).error,q)
 assert.equal(matches({shift:'未確認'},{day:true}),false)
 assert.equal(matches({transfer:'未確認'},{stay:true}),false)
 assert.equal(matches({minYears:null},{first:true}),false)
})
test('分析回答は同じ求人と集計月を使い、掲載件数と募集人数を区別',()=>{
 const a=analysis(data,{...emptyFilters(),city:'23211'},'2026-11')
 const x=scopeFor(data,a,{...emptyFilters(),city:'23211'},'2026-11',{day:true,stay:true},j=>attributes(data,j))
 assert.equal(answer(data,x,'2026-11','skills').bars[0].value,skillStats(x.rows)[0].count)
 assert.match(answer(data,x,'2026-11','trend').message,new RegExp(x.summary.vacancies+'人'))
 const y=answer(data,x,'2026-11','certs')
 assert.ok(y.bars.length>0)
 assert.match(y.bars[0].sub,/必須.*歓迎/)
 assert.equal(answer(data,{...x,rows:[]},'2026-11','jobs').bars.length,0)
})
test('IoTサンプルとCSVの往復・時差・不正な時刻や範囲',()=>{
 const rows=demo('23211','2026-11-30')
 assert.deepEqual(parseCSV(csv(rows)),rows)
 assert.equal(parseCSV(header+'\n2026-11-30 00:00,5,1')[0].t,rows[0].t)
 for(const invalid of ['2026-11-31 10:10,1,1','2026-11-30 01:05,,1','2026-11-30 01:05,1,101','2026-11-30 01:05,-1,0','2026-11-30 01:05,2,1\n2026-11-30 01:05,2,1'])assert.throws(()=>parseCSV(header+'\n'+invalid))
 assert.throws(()=>parseCSV('invalid'))
})
test('IoTは8件を基準作成に使用し、2指標同時超過を1件とする',()=>{
 const first=demo('test','2026-11-30').slice(0,9).map(p=>({...p,latency:10,loss:0}))
 assert.equal(monitor(first.slice(0,8)).count,0)
 assert.equal(monitor(first).events.length,0)
 first[8]={...first[8],latency:60,loss:5}
 const r=monitor(first)
 assert.equal(r.events.length,1);assert.equal(r.last.flags.length,2)
 assert.equal(r.last.limits.latency,20)
 assert.match(note(r,'試験'),/人員不足は判定できません/)
})
const metrics={aim:'skills',total:200,companies:30,seats:303,prior:170,long:22,confirmed:true,bars:[{name:'Python',value:50}]}
const headers={'oai-authenticated-user-id':'demo','x-itja-request':'chappy','Content-Type':'application/json'}
const request=(data,h=headers)=>new Request('https://example.org/api/chappy',{headers:h,...data?{method:'POST',body:JSON.stringify(data)}:{}})
test('未設定・未認証・クロスサイト・確認操作なしでは外部送信不可',async()=>{
 let called=false
 const attempt=(req,key='stub',preview=false)=>chappyRequest(req,key,preview,async()=>{called=true})
 assert.deepEqual(await (await attempt(request(null),'')).json(),{ready:false})
 assert.equal((await attempt(request(metrics,{}))).status,401)
 assert.equal((await attempt(request(metrics),'' )).status,503)
 assert.equal((await attempt(request(metrics),'stub',true)).status,503)
 assert.equal((await attempt(request(metrics,{...headers,'sec-fetch-site':'cross-site'}))).status,403)
 assert.equal((await attempt(request({...metrics,confirmed:false}))).status,400)
 assert.equal((await attempt(request({...metrics,bars:[{name:'会社名',value:2}]}))).status,400)
 assert.equal(called,false)
})
test('生成AIの模擬応答。質問やセンサー値・個人情報を送らず、上流のエラー内容を隠す',async()=>{
 const d={...metrics,question:'非送信',readings:'非送信',name:'非送信',bars:[{...metrics.bars[0],raw:'非送信'}]}
 assert.ok(!JSON.stringify(facts(d)).includes('非送信'))
 let input
 const res=await chappyRequest(request(d),'stub',false,async(url,init)=>{
  input=JSON.parse(init.body)
  return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'回答例'}]}]})
 })
 assert.equal(input.store,false);assert.ok(!input.input.includes('非送信'))
 assert.deepEqual(await res.json(),{body:'回答例'})
 const failed=await chappyRequest(request(d),'stub',false,async()=>new Response('internal-error',{status:429}))
 assert.equal(failed.status,502);assert.ok(!(await failed.text()).includes('internal-error'))
})
import {reviewPost} from '../public/post-review.js'
test('求人票の重複候補は本人の同じ募集や別工場、期間外、下書きを除く',()=>{
 const t={title:'Ｃ＃ 業務アプリの開発',city:'愛知県豊田市',site:'第二工場',task:'開発',count:2,years:1,beginners:1,start:'2027-01-15',end:'2027-04-15'}
 const p={id:'A',status:'発行中',terms:{...t,title:'C#業務アプリの開発'},targets:[{name:'A社'}]}
 const other=[{...p,id:'B',status:'下書き'},{...p,id:'C',terms:{...t,site:'本社'}},{...p,id:'D',terms:{...t,start:'2027-04-16'}}]
 const review=id=>reviewPost(t,['A社'],[p,...other],id,'2026-12-18')
 assert.equal(review('A').duplicates.length,0)
 assert.equal(review('').duplicates.length,1)
 assert.equal(review('').duplicates[0].shared,1)
 assert.deepEqual(review('').issues.map(i=>i[0]),['経験条件','勤務時間','応募条件','受入体制'])
})
test('週次レポートは選択地域の7日前と比較し、求人が0件になった地域も含む',()=>{
 assert.equal(classify('豊田市の週次市場レポート'),'weekly')
 const filters={...emptyFilters(),city:'23211'},m='2026-11',a=analysis(data,filters,m)
 const x=scopeFor(data,a,filters,m,{},j=>attributes(data,j))
 const prev=x.rows.slice(0,2)
 const r=answer(data,{...x,rows:[],priorWeek:prev},m,'weekly')
 assert.equal(r.bars[0].d,-2)
 assert.match(r.note,/2026-11-23/)
})
test('通勤試算とスキル照合は重複や他の言語に誤反応しない',async()=>{
 const {cost,rankJobs}=await import('../public/career.js')
 assert.deepEqual(cost(20,35,12,210,1000,5500),{minutes:47,total:5200,pay:0})
 const jobs=analysis(data,emptyFilters(),'2026-11').rows.slice(0,80).map(j=>attributes(data,j))
 const list=rankJobs(jobs,'JavaScript、Python、Linux、Python',[])
 assert.ok(list[0].hits.length>0)
 assert.ok(!list.some(x=>x.hits.includes('Java')))
 assert.ok(list.every(x=>new Set(x.hits).size===x.hits.length))
})
