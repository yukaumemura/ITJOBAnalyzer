import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {postalDigits,lookupPostal} from '../public/address-postal.js'
import {bindEngineer} from '../public/engineer.js'
import {fields as profileFields,streetFromParts,addressPartValues} from '../public/engineer-model.js'
import {prefectures} from '../public/business-model.js'

const fixture=async url=>{
 assert.match(url,/^\.\/postal\/\d{2}\.json$/)
 return {ok:true,json:async()=>JSON.parse(readFileSync('public/'+url,'utf8'))}
}
test('全国データのすべての番号が有効な都道府県、市区町村、町域候補を参照する',()=>{
 const prefs=new Set()
 let total=0,multiple=0
 for(let i=0;i<100;i++){
   const {areas,codes}=JSON.parse(readFileSync('public/postal/'+String(i).padStart(2,'0')+'.json','utf8'))
   for(const [suffix,list] of Object.entries(codes)){
     assert.match(suffix,/^\d{5}$/)
     assert.ok(list.length>0)
     total++
     if(list.length>1)multiple++
     for(const [index,town] of list){
       const [pref,city]=areas[index]
       prefs.add(pref)
       assert.ok(city&&typeof town==='string')
       assert.doesNotMatch(town,/以下に掲載がない場合|の次に番地がくる場合|（/)
     }
   }
 }
 assert.deepEqual(prefs,new Set(prefectures))
 assert.ok(total>140000&&multiple>1000)
})
test('先頭のゼロ、全角、ハイフン、事業所、丁目の注記、町域指定なし、複数県に対応',async()=>{
 for(const [raw,pref,city,town] of [
   ['〒００１ー００１０','北海道','札幌市北区','北十条西'],
   ['100-0001','東京都','千代田区','千代田'],
   ['1600023','東京都','新宿区','西新宿'],
   ['４７１００２５','愛知県','豊田市','西町'],
   ['471-8571','愛知県','豊田市','トヨタ町'],
   ['5220317','滋賀県','犬上郡多賀町','一円'],
   ['9000015','沖縄県','那覇市','久茂地'],
   ['1000000','東京都','千代田区','']
 ])assert.deepEqual(await lookupPostal(postalDigits(raw),fixture),[[pref,city,town]])
 assert.deepEqual(await lookupPostal('4980000',fixture),[['愛知県','弥富市',''],['三重県','桑名郡木曽岬町','']])
 assert.deepEqual(await lookupPostal('0000000',fixture),[])
 for(const bad of ['123','00-10010','100-00000','abcdefg'])assert.equal(postalDigits(bad),'')
})
function formFixture(t,request=fixture,streetBox=null){
 t.mock.method(globalThis,'fetch',request)
 const fields=Object.fromEntries(Object.keys(profileFields.address).map(name=>[name,{name,value:'',focus(){},matches(){return false}}]))
 const current={hidden:false,disabled:false},moveRow={hidden:false},linked={}
 const emergency={hidden:false,disabled:false},notice={}
 const phones=['phone','fax'].map(samePhone=>({dataset:{samePhone}}))
 const groups={'[data-current]':[moveRow],'.eg-current':[current],'.eg-emergency':[emergency],
   '[data-same-phone]':phones,'[data-emergency-note]':[notice]}
 const form={dataset:{},isConnected:true,matches:()=>true,elements:{namedItem:key=>fields[key]},
   querySelector:selector=>({'.eg-current':current,'.eg-linked':linked,'.eg-emergency':emergency})[selector],
   querySelectorAll:selector=>groups[selector]??(selector==='[data-street]'&&streetBox?[streetBox(fields)]:[])}
 const boxes={}
 for(const key of ['homeZip','zip','emergencyZip']){
   const select={replaceChildren(...items){this.items=items},focus(){}}
   const choice={querySelector:()=>select,hidden:true}
   const button={},status={}
   fields[key].closest=()=>({querySelector:s=>({'[data-zip-info]':status,'[data-zip-choice]':choice,'[data-eg="postal"]':button})[s]})
   boxes[key]={select,choice,button,status}
 }
 bindEngineer({root:{querySelector:()=>form},w:{engineer:{}},tab:'address'})
 const link=checked=>{fields.same.checked=checked;form.onchange({target:fields.same})}
 const fill=async(key,value,manual=false)=>{
   fields[key].value=value
   if(manual)await boxes[key].button.onclick()
   else await fields[key].oninput({})
   return boxes[key].status.textContent
 }
 const share=checked=>{fields.emergencySame.checked=checked;form.onchange({target:fields.emergencySame})}
 return {fields,form,current,moveRow,linked,link,boxes,fill,emergency,notice,phones,share}
}
test('同居の切替で別住所を保ち、自動入力・ボタンの再検索は各住所に独立して反映',async t=>{
 const {fields,form,current,linked,link,fill}=formFixture(t)
 fields.street.value='現在の番地'
 fields.city.value='現在の市'
 fields.town.value='現在の町域'
 link(true)
 assert.equal(current.hidden&&current.disabled,true)
 assert.equal(linked.hidden,false)
 assert.equal(fields.homeTown.value,'現在の町域')
 fields.homeStreet.value='実家の番地'
 assert.match(await fill('homeZip','４７１００２５'),/豊田市西町/)
 assert.equal(fields.homeZip.value,'4710025')
 assert.equal(fields.homePref.value,'愛知県')
 assert.equal(fields.homeCity.value,'豊田市')
 assert.equal(fields.homeTown.value,'西町')
 link(false)
 assert.equal(current.hidden||current.disabled,false)
 assert.equal(fields.street.value,'現在の番地')
 assert.equal(fields.city.value,'現在の市')
 assert.match(await fill('zip','123',true),/7桁/)
 assert.match(await fill('zip','000-0000',true),/直接入力/)
 assert.equal(fields.city.value,'現在の市')
 assert.match(await fill('zip','460-0008',true),/名古屋市中区栄/)
 assert.equal(fields.town.value,'栄')
 link(true)
 assert.equal(fields.homeCity.value,'豊田市')
 assert.equal(fields.homeStreet.value,'実家の番地')
 assert.equal(form.dataset.dirty,'yes')
})
test('複数町域は候補から選択でき、以前の番地に町域名が含まれる場合も重複しない',async t=>{
 globalThis.Option=class {constructor(text,value){Object.assign(this,{text,value})}}
 t.after(()=>{delete globalThis.Option})
 const {fields,boxes,fill}=formFixture(t)
 const {choice,select}=boxes.zip
 fields.street.value='御津町下佐脇洗出1番'
 assert.match(await fill('zip','4410302'),/候補/)
 assert.equal(choice.hidden,false)
 assert.equal(fields.town.value,'')
 select.value=select.items.find(o=>o.text.includes('御津町下佐脇洗出')).value
 select.onchange()
 assert.equal(fields.town.value,'御津町下佐脇洗出')
 assert.equal(fields.street.value,'1番')
 assert.equal(choice.hidden,true)
 await fill('zip','1000000')
 assert.equal(fields.town.value,'')
 assert.equal(fields.city.value,'千代田区')
 assert.equal(fields.street.value,'1番')
})
test('検索中の再入力、手入力、同居切替で古い結果が上書きしない。通信障害時も手入力可',async t=>{
 let release
 const {fill,fields,link}=formFixture(t,url=>url.includes('/47.')?new Promise(resolve=>{release=()=>resolve(fixture(url))}):url.includes('/99.')?Promise.reject(Error()):fixture(url))
 const slow=fill('zip','4710025')
 await fill('zip','1000001')
 release()
 await slow
 assert.equal(fields.town.value,'千代田')
 const pending=fill('zip','4710025')
 fields.town.value='手入力した町'
 fields.town.oninput()
 release()
 await pending
 assert.equal(fields.town.value,'手入力した町')
 const cancelled=fill('zip','4710025')
 link(true)
 release()
 await cancelled
 assert.equal(fields.town.value,'手入力した町')
 assert.match(await fill('homeZip','9999999'),/直接入力/)
})
test('緊急連絡先者の住所は実家や別住所、同居切替から独立し町域の候補を選べる',async t=>{
 globalThis.Option=class {constructor(text,value){Object.assign(this,{text,value})}}
 t.after(()=>{delete globalThis.Option})
 const {fields,boxes,fill,link}=formFixture(t)
 await fill('homeZip','4710025')
 await fill('zip','4600008')
 link(true)
 await fill('emergencyZip','100-0001',true)
 assert.equal(fields.emergencyTown.value,'千代田')
 await fill('emergencyZip','4410302')
 const sel=boxes.emergencyZip.select
 sel.value=sel.items.find(o=>o.text.includes('御津町下佐脇洗出')).value
 sel.onchange()
 link(false)
 assert.equal(fields.emergencyCity.value,'豊川市')
 assert.equal(fields.emergencyTown.value,'御津町下佐脇洗出')
 assert.equal(fields.homeTown.value,'西町')
 assert.equal(fields.town.value,'栄')
})

test('数字入力は先頭のゼロを残し、番地の区切りを勝手に決めない',()=>{
 assert.deepEqual(addressPartValues('００１２３４'),['','001234',''])
 assert.equal(streetFromParts(['１','２３','４']),'1丁目23番4号')
 assert.equal(streetFromParts(['','７','']),'7番地')
 assert.deepEqual(addressPartValues('1丁目23番4号'),['1','23','4'])
 assert.equal(addressPartValues('長い通り名の住所一丁目２番３号'),null)
})

test('番地の数字欄で編集でき、同居切替や自由入力でも古い数字を残さない',t=>{
 const parts=[{},{},{}],note={},details={},summary={}
 const panel={querySelectorAll:()=>parts}
 const box=fields=>{
   fields.homeStreet.addEventListener=(type,fn)=>{fields.homeStreet.syncParts=fn}
   return {querySelector:q=>({textarea:fields.homeStreet,'.eg-parts':panel,small:note,details,summary})[q]}
 }
 const {fields,link}=formFixture(t,fixture,box)
 fields.street.value='3丁目10番12号'
 link(true)
 assert.deepEqual(parts.map(p=>p.value),['3','10','12'])
 parts[1].value='００７'
 panel.oninput({target:parts[1]})
 assert.equal(fields.homeStreet.value,'3丁目007番12号')
 fields.homeStreet.value='通り名の長い住所'
 fields.homeStreet.syncParts()
 assert.ok(parts.every(p=>p.disabled))
 assert.ok(details.open&&summary.hidden&&note.textContent)
 fields.homeStreet.value=''
 fields.homeStreet.syncParts()
 assert.ok(parts.every(p=>!p.disabled&&!p.value))
 assert.ok(!summary.hidden&&!note.textContent)
})

test('緊急連絡先のチェックは現住所と独立し、入力済みの値と検索中の切替を守る',async t=>{
 let finish
 const {fields,form,current,link,fill,emergency,notice,phones,share}=formFixture(t,url=>new Promise(resolve=>{finish=()=>resolve(fixture(url))}))
 fields.emergencyCity.value='従来の住所'
 fields.emergencyMobile.value='09000001234'
 fields.mobile.value='08012340000'
 fields.phone.value='0312345000'
 const pending=fill('emergencyZip','4710025')
 share(true)
 assert.ok(emergency.hidden&&emergency.disabled&&!notice.hidden)
 assert.ok(!current.hidden)
 assert.equal(phones[0].textContent,'本人と同じ（0312345000）')
 assert.equal(phones[1].textContent,'本人と同じ（未入力）')
 fields.fax.value='0312345678'
 form.oninput({target:fields.fax})
 assert.equal(phones[1].textContent,'本人と同じ（0312345678）')
 link(true)
 assert.ok(emergency.hidden&&current.hidden)
 share(false)
 assert.ok(!emergency.hidden&&!emergency.disabled&&notice.hidden&&current.hidden)
 assert.ok(phones.every(x=>x.hidden))
 finish()
 await pending
 assert.equal(fields.emergencyCity.value,'従来の住所')
 assert.equal(fields.emergencyMobile.value,'09000001234')
 link(false)
 assert.ok(!current.hidden&&!emergency.hidden)
})

test('郵便番号を調べ直しても小字・通り名等は3住所別々に保持し、同居時に空の実家へ転記する',async t=>{
 const {fields,fill,link}=formFixture(t)
 fields.aza.value='御池通東入'
 link(true)
 assert.equal(fields.homeAza.value,'御池通東入')
 link(false)
 fields.homeAza.value='字西山'
 fields.emergencyAza.value='東大路通'
 for(const key of ['zip','homeZip','emergencyZip']){
   await fill(key,'4710025')
   await fill(key,'1000001',true)
 }
 assert.equal(fields.aza.value,'御池通東入')
 assert.equal(fields.homeAza.value,'字西山')
 assert.equal(fields.emergencyAza.value,'東大路通')
})

test('町域・大字名は札幌市の条名・大字の郵便番号に対応し、任意の小字や丁目は維持する',async t=>{
 const {fields,fill}=formFixture(t)
 for(const [zip,town,aza,street] of [['homeZip','homeTown','homeAza','homeStreet'],['zip','town','aza','street'],['emergencyZip','emergencyTown','emergencyAza','emergencyStreet']]){
   fields[aza].value='補足の通り名'
   fields[street].value='1丁目2番3号'
   await fill(zip,'0640821')
   assert.equal(fields[town].value,'北一条西')
   await fill(zip,'4702191',true)
   assert.equal(fields[town].value,'大字藤江')
   assert.equal(fields[aza].value,'補足の通り名')
   assert.equal(fields[street].value,'1丁目2番3号')
 }
})

test('丁目・番地・号は途中の空欄や先頭ゼロを含めて復元し、曖昧な旧住所は直接入力のまま残す',()=>{
 for(const chome of ['','０１'])for(const lot of ['','００２'])for(const unit of ['','０３']){
   const values=[chome,lot,unit]
   assert.deepEqual(addressPartValues(streetFromParts(values)),values.map(s=>s.normalize('NFKC')))
 }
 for(const v of ['１－０２－３','1-02-3','1丁目02-3','1丁目02番地3号']){
   assert.deepEqual(addressPartValues(v),['1','02','3'])
 }
 for(const v of ['1-2','甲23番地','無番地'])assert.equal(addressPartValues(v),null)
})

test('建物種類は住所ごとに8番と9番だけを切り替え、保存前の入力や同居解除後の状態を保つ',t=>{
 const {fields,form,link,share}=formFixture(t)
 const change=(key,value)=>{
   fields[key].value=value
   form.onchange({target:fields[key]})
 }
 const groups=[['homeType','homeBuilding','homeRoom'],['building','buildingName','room'],['emergencyType','emergencyBuilding','emergencyRoom']]
 for(const [type,name,room] of groups){
   fields[name].value='試験棟'
   fields[room].value='003'
   change(type,'一戸建て')
   for(const [other,...keys] of groups)for(const key of keys)assert.equal(fields[key].disabled,type===other,key)
   for(const value of ['マンション','アパート','社宅・寮','その他','']){
     change(type,value)
     assert.equal(fields[name].disabled,false)
     assert.equal(fields[room].disabled,false)
     assert.equal(fields[name].value,'試験棟')
     assert.equal(fields[room].value,'003')
   }
 }
 change('building','一戸建て')
 change('emergencyType','アパート')
 link(true)
 share(true)
 share(false)
 link(false)
 assert.ok(fields.buildingName.disabled&&fields.room.disabled)
 assert.ok(!fields.emergencyBuilding.disabled&&!fields.emergencyRoom.disabled)
})

test('転居年月日の行は実家と現住所の同居チェックだけで切り替わり、保存前の入力を復元する',t=>{
 const {fields,moveRow,current,link,share}=formFixture(t)
 fields.moved.value='2026-12-26'
 for(const same of [false,true,false]){
   link(same)
   for(const shared of [true,false]){
     share(shared)
     assert.equal(moveRow.hidden,same)
     assert.equal(current.disabled,same)
     assert.equal(fields.moved.value,'2026-12-26')
   }
 }
})
