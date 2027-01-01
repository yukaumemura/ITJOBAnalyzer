import {memberLayout} from '../public/member-rail.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scheduleForm,scheduleUI} from '../public/calendar.js'
import {historyRows,orderProblem,weekday,dateLabel,priorityOf,meetingPreset} from '../public/calendar-model.js'
import {marketMenu} from '../public/market.js'

test('カレンダーのメニュー・曜日・持ち物と従来の時刻欄',()=>{
 const menu=marketMenu('calendarHistory','calendar')
 assert.match(menu,/#calendar"/)
 assert.match(menu,/#calendarNew"/)
 assert.match(menu,/#calendarHistory" aria-current="page"/)
 assert.equal(weekday('2026-12-23'),'水曜日')
 assert.equal(weekday('2024-02-29'),'木曜日')
 assert.equal(weekday(''),'')
 assert.equal(dateLabel('2026-12-23'),'2026/12/23（水）')
 assert.equal(orderProblem({meetTime:'16:00',time:'16:00',endTime:'16:10'}),'')
 const form=scheduleForm({date:'2026-12-23',time:'15:15',title:'<要確認>',supplies:['筆記用具','ノート'],note:'</textarea><test>'})
 assert.match(form,/水曜日/)
 assert.match(form,/value="15:15"/)
 assert.match(form,/&lt;要確認&gt;/)
 assert.doesNotMatch(form,/<test>/)
 assert.equal((form.match(/type="checkbox"/g)||[]).length,3)
 assert.equal((form.match(/ checked/g)||[]).length,2)
})
test('同じ予定名の検索と優先順位、過去・未来の抽出、月をまたぐ表示',()=>{
 const today='2026-12-23'
 const list=[{title:'案件説明',date:'2026-12-22',time:'15:00',id:'1'}, {title:'案件説明',date:today,id:'2',priority:'high',destination:'本社',meetTime:'10:25',time:'11:00'}, {title:'研修',date:'2027-01-03',id:'3',priority:'low'}]
 assert.equal(priorityOf(list[0]),'normal')
 assert.deepEqual(historyRows(list,today,{query:'案件説明',sort:'priority'}).map(x=>x.id),['2','1'])
 assert.deepEqual(historyRows(list,today,{range:'past'}).map(x=>x.id),['1'])
 assert.deepEqual(historyRows(list,today,{query:'本社',range:'future'}).map(x=>x.id),['2'])
 const mock=scheduleUI({state:()=>({today,planning:{calendar:list}}),events:()=>list.map(x=>({...x,kind:'個人'})),btn:(k,t)=>t,render:()=>{}})
 const page=mock.page(false,'')
 assert.match(page,/2026年 12月/)
 assert.match(page,/10:25 案件説明/)
 assert.match(page,/2026\/12\/23（水）/)
 mock.act('month','2027-01-01')
 assert.match(mock.page(false,''),/2027年 1月/)
 assert.match(mock.page(true,''),/該当する予定 3件/)
})

test('会員メニュー・個別フォーム・派遣面談専用履歴を切り替え、通常予定を分離する',()=>{
 const date='2026-12-23'
 const items=[{id:'1',title:'通常の来客',date},{id:'2',title:'設備見学',date,category:'dispatch',meetingKind:'職場見学',meetingState:'確定',salesRep:'営業担当',project:'品質管理'}]
 const me={name:'テスト会員',desk:'engineer'}
 const ui=scheduleUI({state:()=>({today:date,me,planning:{memberNumber:'ENG-000011',calendar:items}}),events:()=>items,btn:(k,t)=>t,render:()=>{}})
 const content=ui.page('dispatchHistory')
 const html=memberLayout({desk:me.desk,name:me.name,memberNumber:'ENG-000011',chooser:'',office:'',tabs:ui.menu(),companyMenu:'',actions:'',content})
 assert.equal(html.split('<aside').length-1,1)
 assert.match(html,/href="#dispatchHistory" aria-current="page"/)
 assert.doesNotMatch(content,/<aside|sc-profile|会員画面を切り替える/)
 const order=['es-avatar','テスト会員','ENG-000011','会員画面を切り替える','通常予定登録','派遣面談打ち合わせ','オファー確認']
 for(let i=1;i<order.length;i++)assert.ok(html.indexOf(order[i])>html.indexOf(order[i-1]))
 assert.match(html,/設備見学/)
 assert.doesNotMatch(html,/通常の来客/)
 assert.doesNotMatch(ui.page('calendarHistory',''),/設備見学/)
 assert.equal(historyRows(items,date,{query:'品質管理 営業担当'}).length,1)
 assert.match(marketMenu('dispatchHistory','calendar'),/href="#dispatchHistory" aria-current="page"/)
 assert.doesNotMatch(scheduleForm(items[0]),/実施状況/)
 assert.match(scheduleForm(items[1]),/実施状況/)
})
test('オファーの日時・訪問先・集合時間・担当者を登録前に転記',()=>{
 const o={id:'10',path:'通常派遣',details:{title:'部品評価',owner:'担当A',client:'架空企業'},plan:{fixed:'2026-12-25T16:00',guide:{minutes:45,meet:'駅前',venue:'会議室'}}}
 const preset=meetingPreset(o,{desk:'engineer'},'会員A','2026-12-23')
 assert.deepEqual([preset.date,preset.meetTime,preset.time,preset.destination,preset.salesRep,preset.venue,preset.meetingKind],['2026-12-25','15:15','16:00','架空企業','担当A','会議室','職場見学'])
 assert.equal(preset.linkedOffer,o.id)
})

test('企業先訪問・オンラインの入力欄、候補者ボタン、履歴検索を分離する',()=>{
 const e={category:'dispatch',date:'2026-12-23',title:'打ち合わせ',venue:'南会議室',attendance:'企業先訪問',visitCompany:'架空工業'}
 const html=scheduleForm(e,[],[])
 assert.match(html,/aria-label="フリーファームリスト"/)
 assert.doesNotMatch(scheduleForm(e),/フリーファームリスト/)
 assert.doesNotMatch(html,/会場・参加方法/)
 assert.match(html,/aria-label="会場"/)
 assert.match(html,/aria-label="参加方法"/)
 assert.match(html,/name="visitCompany".*required.*架空工業/)
 assert.match(html,/name="platform".*disabled/)
 const online={...e,visitCompany:'',attendance:'オンライン',platform:'Microsoft Teams（チームズ）'}
 const video=scheduleForm(online)
 assert.match(video,/name="visitCompany".*disabled/)
 assert.match(video,/selected>Microsoft Teams/)
 assert.equal(historyRows([e,online],e.date,{query:'架空工業 南会議室'}).length,1)
 assert.equal(historyRows([e,online],e.date,{query:'teams オンライン'}).length,1)
 assert.doesNotMatch(scheduleForm({date:e.date},[],[]),/フリーファーム|参加方法|visitCompany/)
})

import {railChoices,bindRail} from '../public/calendar-rail.js'
import {periodProblem} from '../public/calendar-model.js'
test('鉄道会社名と路線名は集合欄の直後。別名と本人の過去の入力も候補になる',()=>{
 const date='2026-12-23',history=[{railCompany:'架空鉄道',railLine:'架空線'}, {railCompany:'名鉄',railLine:'三河線'}]
 for(const category of ['normal','dispatch']){
   const html=scheduleForm({category,date,railCompany:'<a>',railLine:'"北線"'},[],[],history)
   assert.match(html,/name="meetTime"[\s\S]*最寄りの交通機関[\s\S]*name="railCompany"[\s\S]*name="railLine"[\s\S]*name="railStation"[\s\S]*name="time"/)
   assert.match(html,/value="&lt;a&gt;"/)
   assert.match(html,/value="架空鉄道"/)
 }
 const known=railChoices(history,'名古屋鉄道株式会社').lines
 assert.ok(known.includes('豊田線'))
 assert.equal(known.filter(v=>v==='三河線').length,1)
 assert.ok(!known.includes('架空線'))
 assert.deepEqual(railChoices(history,'架空鉄道').lines,['架空線'])
 const company={value:'名鉄'},line={value:'豊田線'},station={value:'浄水駅'}
 const inputs={railCompany:company,railLine:line,railStation:station}
 const root={querySelector:()=>({})}
 bindRail({elements:{namedItem:k=>inputs[k]},querySelector:()=>root},history)
 line.value='三河線'
 line.onchange()
 assert.equal(station.value,'')
 assert.equal(station.disabled,false)
 assert.match(station.innerHTML,/豊田市駅/)
 assert.doesNotMatch(station.innerHTML,/浄水駅/)
 station.value='豊田市駅'
 company.value='ＪＲ東海'
 company.onchange()
 assert.match(line.innerHTML,/東海道本線/)
 assert.equal(line.value,'')
 assert.equal(station.disabled,true)
 assert.equal(station.value,'')
 assert.doesNotMatch(station.innerHTML,/豊田市駅/)
 company.value=''
 company.onchange()
 assert.ok(line.disabled&&station.disabled)
})
test('鉄道会社→路線→駅の順に候補を限定し、旧表記と共通の駅名にも対応',()=>{
 const stations=(c,l)=>railChoices([],c,l).stations
 assert.deepEqual(stations('名鉄',''),[])
 assert.deepEqual(stations('','三河線'),[])
 assert.deepEqual(stations('JR東海','三河線'),[])
 assert.deepEqual(stations('名鉄','豊田線'),stations('名古屋鉄道（名鉄）','名鉄豊田線'))
 assert.equal(stations('名鉄','三河線').length,23)
 assert.ok(stations('名鉄','三河線').includes('豊田市駅'))
 assert.ok(!stations('名鉄','三河線').includes('三河豊田駅'))
 assert.ok(stations('名鉄','豊田線').includes('浄水駅'))
 assert.ok(stations('愛環','愛知環状鉄道線').includes('三河豊田駅'))
 assert.ok(stations('東海旅客鉄道','東海道本線').includes('名古屋駅'))
 assert.equal(stations('JR東日本','山手線').length,30)
 assert.ok(stations('名古屋市営地下鉄','東山線').includes('栄駅'))
 const companies=railChoices().companies
 assert.ok(companies.length>=160)
 for(const company of companies){
   const {lines}=railChoices([],company)
   assert.ok(lines.length>0,company)
   assert.equal(lines.length,new Set(lines).size)
   for(const line of lines){
     const stops=stations(company,line)
     assert.ok(stops.length>=2,company+line)
     assert.ok(stops.every(n=>n.length<=100&&n.trim()&&n.endsWith('駅')))
     assert.equal(stops.length,new Set(stops).size)
   }
 }
})
test('既存の予定と手入力を保持し、駅名を検索・表示できる',()=>{
 const date='2026-12-23'
 const entry={date,title:'案内',railCompany:'愛知環状鉄道',railLine:'愛知環状鉄道線',railStation:'三河豊田駅'}
 const blank=scheduleForm({date})
 assert.match(blank,/<select name="railLine" aria-label="路線名" disabled>/)
 assert.match(blank,/<select name="railStation" aria-label="最寄り駅名" disabled>/)
 assert.match(scheduleForm(entry),/value="三河豊田駅" selected/)
 assert.match(scheduleForm({...entry,railStation:'<a>'}),/value="&lt;a&gt;" selected/)
 assert.match(scheduleForm({date,railLine:'旧路線'}),/name="railLine".*value="旧路線"/)
 assert.ok(historyRows([entry],date,{query:'三河豊田'}).length===1)
 const ui=scheduleUI({state:()=>({today:date,planning:{calendar:[entry]}}),events:()=>[{...entry,kind:'個人'}],btn:()=>'',render:()=>{}})
 assert.match(ui.page('calendar',{}),/最寄り駅名<\/dt><dd>三河豊田駅/)
 assert.match(ui.page('calendarHistory',{}),/愛知環状鉄道線 ／ 三河豊田駅/)
})
test('手入力モードでも路線の変更で古い駅名を残さない',()=>{
 const company={tagName:'INPUT',value:'名鉄'},line={value:'豊田線'},station={value:'上豊田駅'}
 const fields={railCompany:company,railLine:line,railStation:station}
 const dom={'.sc-rail-mode':{},'#sc-railLine':{},'#sc-railStation':{}}
 bindRail({elements:{namedItem:k=>fields[k]},querySelector:()=>({querySelector:k=>dom[k]})},[])
 line.value='三河線'
 line.oninput()
 assert.match(dom['#sc-railStation'].innerHTML,/猿投駅/)
 line.onchange()
 assert.equal(station.value,'')
 company.value='ＪＲ東海'
 company.oninput()
 assert.match(dom['#sc-railLine'].innerHTML,/東海道本線/)
 company.onchange()
 assert.equal(line.value,'')
})
test('期間指定は両端の当日を含み、片側指定と路線・優先順位・日時の組み合わせに対応',()=>{
 const from='2026-12-31',to='2027-01-01'
 const rows=[{id:1,date:from,priority:'low'},{id:2,date:to,priority:'high',railCompany:'名鉄',railLine:'三河線'},{id:3,date:'2027-01-02'},{id:4,date:from,kind:'業務'}]
 const ids=opts=>historyRows(rows,from,opts).map(e=>e.id)
 assert.deepEqual(ids({from,to,sort:'priority'}),[2,1,4])
 assert.deepEqual(ids({from:to,sort:'oldest'}),[2,3])
 assert.deepEqual(ids({to:from}),[1,4])
 assert.deepEqual(ids({from:to,to,query:'名鉄 三河線',priority:'high'}),[2])
 assert.deepEqual(ids({priority:'normal'}),[3])
 assert.equal(periodProblem({from,to}),'')
 assert.ok(periodProblem({from:to,to:from}))
 assert.ok(periodProblem({from:'2026-02-29'}))
 assert.equal(periodProblem({to}),'')
 const ui=scheduleUI({state:()=>({today:from,planning:{calendar:rows}}),events:()=>rows,btn:()=>'',render:()=>{}})
 for(const mode of ['calendar','calendarHistory','dispatchHistory']){
   ui.page(mode)
   const aside=ui.menu()
   assert.match(aside,/派遣面談打ち合わせ履歴[\s\S]*予定検索[\s\S]*対象開始日[\s\S]*対象終了日[\s\S]*優先順位[\s\S]*並び順[\s\S]*リセット[\s\S]*検索/)
 }
})

test('検索項目は左メニューに一つずつ置き、実施状況は月間と面談履歴でのみ表示する',()=>{
 const today='2026-12-23'
 const items=[
   {id:'A',date:today,title:'会議'},
   {id:'B',date:today,title:'現場確認',category:'dispatch',meetingState:'調整中'},
 ]
 const ui=scheduleUI({state:()=>({today,planning:{calendar:items}}),events:()=>items.map(e=>({...e,kind:'個人'})),btn:(k,t)=>t,render:()=>{}})
 for(const mode of ['calendar','dispatchHistory','calendarHistory']){
   const main=ui.page(mode),aside=ui.menu()
   assert.match(main,/data-open-search/)
   assert.doesNotMatch(main,/<aside|class="es-nav"/)
   if(mode!=='calendar')assert.ok(aside.includes('href="#'+mode+'" aria-current="page"'))
   assert.match(aside,/派遣面談打ち合わせ履歴[\s\S]*予定検索/)
   for(const name of ['keyword','range','from','to','priority','sort','state']){
     const n=name==='state'&&mode==='calendarHistory'?0:1
     assert.equal(aside.split('name="'+name+'"').length-1,n)
     assert.ok(!main.includes('name="'+name+'"'))
   }
   if(mode==='dispatchHistory')assert.match(aside,/予定を検索[\s\S]*実施状況[\s\S]*調整中[\s\S]*確定[\s\S]*実施済み[\s\S]*延期[\s\S]*中止/)
   if(mode!=='calendar'){
     assert.doesNotMatch(main,/sc-tools|type="search"|data-sc-filter|期間の指定/)
     assert.match(main,/sc-results[\s\S]*該当する予定 1件/)
   }
 }
})
test('実施状況・キーワード・対象日・優先順位を組み合わせ、解除時は通常予定も含む',()=>{
 const today='2026-12-23'
 const sample={title:'訪問',date:today,priority:'high',category:'dispatch',railStation:'豊田市駅'}
 const list=[{...sample,id:1,meetingState:'確定'},{...sample,id:2,meetingState:'延期'},{...sample,id:3,meetingState:'確定',date:'2026-12-22'},{id:4,date:today,title:'確認'}]
 const ids=f=>historyRows(list,today,f).map(x=>x.id)
 assert.deepEqual(ids({state:'確定',query:'豊田市駅',range:'future',priority:'high'}),[1])
 assert.deepEqual(ids({state:'延期',query:'訪問',from:today,to:today}),[2])
 assert.deepEqual(ids({state:'確定',range:'past'}),[3])
 assert.deepEqual(ids({state:'実施済み'}),[])
 assert.equal(ids({}).length,4)
})

import {holidays} from '../public/jp-holidays.js'
import {leaveFields,bindLeaveFields} from '../public/calendar-leave.js'
import {leaveKinds} from '../public/leave-model.js'
test('祝日｜2026・2027年の内閣府公表日、移動祝日、国民の休日、日曜振替',()=>{
 const dates=y=>[...holidays(y).keys()].sort().map(s=>s.slice(5).replace('-','')).join(' ')
 assert.equal(dates(2026),'0101 0112 0211 0223 0320 0429 0503 0504 0505 0506 0720 0811 0921 0922 0923 1012 1103 1123')
 assert.equal(dates(2027),'0101 0111 0211 0223 0321 0322 0429 0503 0504 0505 0719 0811 0920 0923 1011 1103 1123')
 for(const [d,label] of Object.entries({
  '2000-04-29':'みどりの日','2019-04-30':'国民の休日','2019-05-01':'天皇の即位の日',
  '2020-07-24':'スポーツの日','2021-08-08':'山の日','2021-08-09':'振替休日',
  '2025-11-24':'振替休日','2026-11-23':'勤労感謝の日','2026-09-22':'国民の休日','2027-03-22':'振替休日'
 }))assert.equal(holidays(d.slice(0,4)).get(d),label)
 assert.equal(holidays(2026).has('2026-12-23'),false)
 assert.equal(holidays(2021).has('2021-10-11'),false)
 for(let y=2000;y<=2099;y++)for(const key of holidays(y).keys())assert.ok(key.startsWith(y+'-')&&weekday(key))
})
test('休日と勤怠は同日でも通常予定と共存、下部に詳細を表示し面談・通常履歴には混ぜない',()=>{
 const day='2026-11-23'
 const personal={title:'定例会議',date:day,id:'event',kind:'個人'}
 const request={id:'q',start:day,end:day,kind:'早退',time:'14:00',note:'<要連絡>',at:day,status:'申請中'}
 const leave={apply:true,member:true,own:[request],days:['provider','client'].map(scope=>({
   scope,id:scope,label:'<休業日>',start:'2026-11-22',end:'2026-11-25'
 })),inbox:[]}
 const w={today:day,planning:{calendar:[personal],leave}}
 const ui=scheduleUI({state:()=>w,events:()=>[personal],btn:(k,t)=>'<button data-pt="'+k+'">'+t+'</button>',render(){}})
 const page=ui.page('calendar')
 for(const label of ['勤労感謝の日','派遣元指定休','派遣先指定休','早退・申請中','14:00 退勤','定例会議','休暇・勤怠申請','指定休を記録','&lt;要連絡&gt;','pl-lv-cancel'])assert.ok(page.includes(label),label)
 assert.doesNotMatch(page,/<要連絡>|<休業日>|予測です。/)
 assert.equal((page.match(/class="lv-chip" data-mark="provider"/g)||[]).length,4)
 ui.act('lv-list','')
 assert.match(ui.page('calendar'),/自分の申請（1件）/)
 ui.reset()
 ui.selectDay('2028-01-01')
 assert.match(ui.page('calendar'),/この年の祝日は予測/)
 assert.doesNotMatch(ui.page('calendarHistory'),/勤労感謝の日|早退|休暇・勤怠申請/)
 leave.own=[]
 leave.member=false
 leave.reviewer=true
 leave.scope='provider'
 leave.inbox=[{...request,name:'テスト会員',number:'ENG-001'}]
 ui.selectDay(day)
 const review=ui.page('calendar')
 for(const label of ['派遣元指定休を設定','要確認 1','pl-lv-accept','pl-lv-return','テスト会員'])assert.ok(review.includes(label))
 assert.doesNotMatch(review,/pl-lv-cancel/)
})
test('勤怠申請の区分に応じて必要な入力だけを送信、日付と備考を引き継ぐ',()=>{
 const body=leaveFields({start:'2026-11-23',kind:'病気欠勤',note:'</textarea><test>'},false)
 for(const kind of leaveKinds)assert.ok(body.includes(kind))
 assert.match(body,/value="病気欠勤" required checked/)
 assert.match(body,/value="2026-11-23"/)
 assert.doesNotMatch(body,/<test>/)
 const fields=Object.fromEntries(['kind','unit','start','end','time','until'].map(n=>[n,{closest:()=>({}),previousElementSibling:{}}]))
 const boxes={},form={elements:{namedItem:n=>fields[n]},querySelector:k=>boxes[k]??={},addEventListener:(k,f)=>form[k]=f}
 const change=(kind,unit)=>{fields.kind.value=kind;fields.unit.value=unit;form.change?.()}
 change('有給休暇','終日')
 bindLeaveFields(form)
 assert.equal(fields.end.disabled,false)
 assert.equal(fields.time.disabled,true)
 change('有給休暇','時間指定')
 assert.equal(fields.end.disabled,true)
 assert.equal(fields.until.required,true)
 change('遅刻','時間指定')
 assert.ok(boxes['[data-units]'].disabled&&fields.until.disabled&&fields.time.required)
 assert.equal(fields.time.previousElementSibling.textContent,'出勤予定時刻')
 change('早退','終日')
 assert.equal(fields.time.previousElementSibling.textContent,'退勤予定時刻')
 change('忌引き','終日')
 assert.ok(!boxes['[data-units]'].disabled&&!fields.end.disabled&&fields.time.disabled)
})

import {withWeekdays,inputWeekday} from '../public/weekday-view.js'
import {travelFields} from '../public/calendar-leave.js'
test('全画面の曜日｜日時と期間の両端、閏日、和文日付、既存曜日とURL、未入力の扱い',()=>{
 for(const [value,expected] of [
   ['2026-12-26 15:30','2026-12-26（土） 15:30'],
   ['2026/12/27（日）','2026/12/27（日）'],
   ['2026年11月23日','2026年11月23日（月）'],
   ['2026年12月1日 ～ 2027/1/1','2026年12月1日（火） ～ 2027/1/1（金）'],
   ['更新 2024.2.29','更新 2024.2.29（木）'],
   ['2026-02-29 2026年4月31日','2026-02-29 2026年4月31日'],
   ['2026-12 年間・2026年12月','2026-12 年間・2026年12月'],
   ['https://example.org/2026-01-01','https://example.org/2026-01-01'],
   ['2026/12/26 (土)','2026/12/26 (土)'],
   ['2026-12-31〜2027-01-02','2026-12-31（木）〜2027-01-02（土）']
 ]){
   assert.equal(withWeekdays(value),expected)
   assert.equal(withWeekdays(expected),expected)
 }
 assert.equal(inputWeekday('2026-12-26T11:00'),'（土）')
 assert.equal(inputWeekday('2026-12-27'),'（日）')
 assert.equal(inputWeekday(''),'')
})
test('出張許可｜カレンダー上部・選択日で勤怠申請の左に表示、年をまたぐ表示と審査フォーム',()=>{
 const start='2026-12-26',end='2027-01-01'
 const x={id:'t',kind:'出張',start,end,time:'10:00',until:'17:00',destination:'本社<開発部>',purpose:'会議',cost:12000,status:'申請中',at:start,name:'会員A',number:'ENG-1'}
 const leave={apply:true,member:true,own:[x],days:[],inbox:[]}
 const state=()=>({today:start,planning:{calendar:[],leave}})
 let args
 const input={value:''}
 const ui=scheduleUI({state,events:()=>[],btn:(k,t)=>'<button data-pt="'+k+'">'+t+'</button>',render(){},
  editForm:(...v)=>{args=v;return {elements:{namedItem:()=>input},addEventListener(){}}}})
 const html=ui.page('calendar')
 assert.equal((html.match(/出張許可申請<\/button><button data-pt="pl-lv-new">休暇・勤怠申請/g)||[]).length,2)
 assert.equal((html.match(/class="lv-chip" data-mark="pending"/g)||[]).length,6)
 for(const text of ['26<span class="sc-dow">（土）','27<span class="sc-dow">（日）','本社&lt;開発部&gt;','12,000 円','2027/01/01（金） 17:00 帰着'])assert.ok(html.includes(text),text)
 ui.act('lv-trip','')
 assert.equal(args[0],'出張許可申請')
 assert.equal(args[2],'travelSubmit')
 assert.match(args[1],/value="2026-12-26"/)
 ui.act('lv-edit','t')
 assert.equal(args[3],'t')
 assert.ok(args[1].includes('本社&lt;開発部&gt;'))
 ui.selectDay(end)
 assert.equal((ui.page('calendar').match(/class="lv-chip" data-mark="pending"/g)||[]).length,1)
 leave.reviewer=true;leave.inbox=leave.own;leave.own=[]
 ui.act('lv-accept','t')
 assert.equal(args[0],'出張許可申請の承認')
 assert.equal(args[2],'leaveReview')
 assert.match(args[1],/12,000 円/)
 for(const k of ['destination','purpose','start','end','time','until','cost','lodging','transport','note'])
   assert.ok(travelFields(x,false).includes('name="'+k+'"'))
})
import {postingDay,postingHeat} from '../public/calendar-model.js'
test('エリア・企業・未経験の掲載日も同じ曜日、土日で色を分け、掲載件数の濃淡を残す',()=>{
 assert.match(postingDay('2026-12-26'),/26.*（土）/)
 assert.match(postingDay('2026-12-27'),/27.*（日）/)
 assert.match(postingDay('2027-01-01'),/1.*（金）/)
 assert.notEqual(postingHeat('2026-12-26',.5),postingHeat('2026-12-27',.5))
 assert.notEqual(postingHeat('2026-12-26',1),postingHeat('2026-12-26',.5))
})

test('申請のお知らせから現在の申請を選択し、一覧の日付で対象月を開く。会員の切替後は選択をリセット',()=>{
 const x={id:'trip-1',kind:'出張',start:'2027-01-05',end:'2027-01-06',time:'08:00',until:'18:00',destination:'本社',status:'申請中',at:'2026-12-28 17:15'}
 const leave={apply:true,member:true,own:[x],days:[],inbox:[]}
 const state=()=>({today:'2026-12-28',planning:{calendar:[],leave}})
 const ui=scheduleUI({state,events:()=>[],btn:(k,t,id)=>'<button data-pt="'+k+'" data-id="'+id+'">'+t+'</button>',render(){}})
 assert.equal(ui.openRequest('not-mine'),false)
 assert.equal(ui.openRequest(x.id),true)
 let html=ui.page('calendar')
 for(const label of ['data-lv-focus','2027年 1月','2026-12-28（月） 17:15','2027/01/05（火）','2027/01/06（水）','pl-lv-date'])assert.ok(html.includes(label),label)
 ui.act('lv-date','2027-01-05')
 assert.doesNotMatch(ui.page('calendar'),/data-lv-focus|class="card pt-panel lv-list"/)
 x.start='2027-02-01';x.end='2027-02-02'
 leave.inbox=leave.own;leave.own=[];leave.reviewer=true
 assert.equal(ui.openRequest(x.id),true)
 html=ui.page('calendar')
 assert.match(html,/2027年 2月/)
 assert.match(html,/data-lv-focus/)
 ui.reset()
 assert.match(ui.page('calendar'),/2026年 12月/)
 assert.doesNotMatch(ui.page('calendar'),/data-lv-focus/)
})
