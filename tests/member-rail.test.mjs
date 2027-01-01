import {test} from 'node:test'
import assert from 'node:assert/strict'
import {engineerPage,bindEngineer} from '../public/engineer.js'
import {profileSections} from '../public/engineer-model.js'
import {affiliation,memberLayout} from '../public/member-rail.js'
import {businessPanel} from '../public/business.js'
import {memberGroups,typeForDesk} from '../public/member-types.js'
import {memberActions,officePicker} from '../public/member-nav.js'
import {seed} from '../lib/work.mjs'
import {preparePortal,deskActor,deskData} from '../lib/portal.mjs'

const day='2026-12-26'
const btn=(action,label,id)=>`<button data-pt="${action}" data-id="${id}">${label}</button>`
const render=options=>memberLayout({desk:'engineer',chooser:'',office:'',tabs:'[tabs]',actions:'',companyMenu:'',content:'[content]',...options})
const screens={
  engineer:['スキルシート','研修・受講履歴','案件・派遣管理','本日の勤怠'],
  freelance:['業務委託プロフィール','キャリア・待遇比較'],
  client:['派遣先の求人管理','求人相談','案件・派遣管理'],
  sales:['担当案件を開く','所属・担当地区を編集','本日の勤怠'],
  agency:['担当者名簿','案件・派遣管理'],
  hr:['人材・経歴','案件・派遣管理'],
  boss:['担当案件を開く','案件・派遣管理']
}
for(const [desk,items] of Object.entries(screens))test(`${desk}の本人情報・担当・メニューが左側だけに表示される`,()=>{
  const w=seed(day)
  preparePortal(w,day)
  const data=deskData(w,deskActor(w,desk,''),day)
  const provider=typeForDesk(desk)==='provider',company=provider||desk==='client'
  const actions=memberActions(desk,{btn,attendance:data.myAttendance?'本日の勤怠':'',active:true})
  const companyMenu=company?businessPanel({desk,state:()=>data,account:{}}).menu():''
  const html=render({desk,name:data.me.name,memberNumber:data.planning.memberNumber,actions,companyMenu,
    office:officePicker(desk,()=>'<select name="officeRole"></select>'),chooser:data.roster.length>1?'[actor]':''})
  const [rail,main]=html.split('</aside>')
  assert.ok(rail.includes(data.me.name)&&rail.includes(data.planning.memberNumber))
  for(const item of [...items,'[tabs]','プロフィール設定',...(provider?['待機エンジニア管理','研修・受講履歴','派遣元の受信箱']:[])]){
    assert.equal(rail.split(item).length,2,item)
    assert.ok(!main.includes(item))
  }
  assert.equal(rail.includes('data-portraits'),!['agency','engineer','freelance'].includes(desk))
  assert.equal(rail.includes('[actor]'),data.roster.length>1)
  assert.equal(rail.includes('officeRole'),provider)
  assert.equal(rail.includes('data-branch-menu'),desk==='client')
  assert.equal(rail.includes('業務委託プロフィール'),desk==='freelance')
  assert.equal(rail.includes('biz-office'),desk==='sales')
  for(const action of ['biz-logo','biz-edit','biz-market','biz-guide'])assert.equal(rail.includes('data-pt="'+action+'"'),company)
  assert.equal(rail.includes('チーム集計'),desk==='sales'||desk==='agency')
  if(desk==='sales'||desk==='agency')assert.ok(rail.includes(`href="#${desk}" aria-current="page"`))
  assert.ok(rail.includes('href="#chappy"'))
  assert.ok(!rail.includes('[content]')&&main.includes('[content]'))
  assert.match(main,/aria-controls="es-rail"/)
})
test('会員画面の選択肢は従来の画面と一致し、初期選択は派遣元所属社員',()=>{
  const html=render({name:'社員',chooser:''})
  const options=[...html.matchAll(/<option value="(\w+)"( selected)?>([^<]+)<\/option>/g)]
  assert.deepEqual(options.map(([,id,,name])=>({id,name})),memberGroups.flatMap(g=>g.types))
  assert.deepEqual(options.filter(o=>o[2]).map(o=>o[1]),['engineer'])
  assert.doesNotMatch(html,/data-portraits/)
})
test('会員情報はテキストで表示し、会員番号がない場合は未発行とする',()=>{
  const html=render({name:'<img src=x>&'})
  assert.doesNotMatch(html,/<img/)
  assert.match(html,/&lt;img src=x&gt;&amp;/)
  assert.match(html,/未発行/)
  assert.match(render({name:'𠮷田',memberNumber:'A&B'}),/𠮷<\/div>/)
  assert.match(render({name:'伊藤',memberNumber:'A&B'}),/A&amp;B/)
})

for(const desk of ['engineer','freelance'])test(`${desk}の本人基本情報で正面・横顔別にファイル、編集・削除ボタンを使用する`,()=>{
  const w=seed(day)
  preparePortal(w,day)
  const data=deskData(w,deskActor(w,desk,''),day)
  const tabs=profileSections(desk).map(([id,label])=>btn('tab',label,id)).join('')
  const content=engineerPage('basic',{...data,today:day})
  const [rail,main]=render({desk,name:data.me.name,content,tabs}).split('</aside>')
  assert.equal(rail.split('本人基本情報').length,2)
  assert.ok(main.includes(data.planning.memberNumber))
  assert.match(main,/data-eg-photo/)
  assert.doesNotMatch(rail,/data-face=|data-portraits|data-picture=/)
  assert.match(rail,/es-avatar/)
  assert.match(main,/写真は個別で保存しますが、写真の形態はJPG・PNG・WebPでお願いします。/)
  if(desk==='freelance'){
    assert.deepEqual(profileSections(desk).map(([id])=>id),['basic','address','vehicles'])
    assert.match(main,/エンジニア会員（フリーランス）/)
    assert.ok(main.includes(data.free.name)&&main.includes(data.free.role))
    assert.match(main,/data-pt="profile"/)
    assert.doesNotMatch(main,/派遣元所属社員|就業ステータス/)
    assert.match(main,/eg-edit/)
    for(const tab of ['home','contract','licenses','calendar','inbox'])assert.equal(engineerPage(tab,data),'')
  }else{
    assert.match(main,/現在の就業ステータス/)
    assert.ok(main.indexOf('現在の就業ステータス')<main.indexOf('data-picture='))
  }
  const directions=['front','side']
  for(const attr of ['data-face','data-picture','data-eg="photo" data-id']){
    assert.deepEqual([...main.matchAll(new RegExp(attr+'="([^"]+)"','g'))].map(m=>m[1]),directions)
  }
  const files=directions.map(key=>({name:key+'.png'}))
  const inputs=directions.map((picture,i)=>({dataset:{picture},files:[files[i]],value:files[i].name}))
  const actions=[]
  const view={matches:()=>false,querySelectorAll:s=>s==='[data-picture]'?inputs:[]}
  bindEngineer({root:{querySelector:()=>view},tab:'basic',w:data,
    portrait:{repaint(){},open:(key,file)=>actions.push([key,file])}})
  for(const input of inputs){
    input.onchange()
    assert.equal(input.value,'')
    view.onclick({target:{closest:()=>({dataset:{eg:'photo',id:input.dataset.picture}})}})
  }
  assert.deepEqual(actions,[['front',files[0]],['front',undefined],['side',files[1]],['side',undefined]])
})

test('社員・フリーランス・営業個人の住所・連絡先は左メニューから開ける共通フォーム',()=>{
  const w=seed(day)
  preparePortal(w,day)
  const draft={contactName:'テスト本人',same:false,homeZip:'471-0025',homeTown:'西町',town:'栄',emergencyName:'緊急連絡テスト'}
  let reference
  for(const desk of ['engineer','freelance','sales']){
    const data=deskData(w,deskActor(w,desk,''),day)
    const profile=profileSections(desk)
    assert.deepEqual(profile.filter(([id])=>id==='address'),[['address','住所・連絡先','map-pin']])
    const tabs=profile.map(([id,label])=>btn('tab',label,id)).join('')
    const content=engineerPage('address',data)
    const [rail,main]=render({desk,name:data.me.name,content,tabs}).split('</aside>')
    assert.match(rail,/data-id="address">住所・連絡先</)
    assert.doesNotMatch(rail,/name="homeZip"|name="emergencyName"/)
    assert.match(main,/form data-section="address"/)
    assert.ok(main.includes('name="contactName" value="'+data.me.name+'"'))
    assert.equal(main.split('data-eg="postal"').length,4)
    assert.match(main,/name="emergencyTown"/)
    const restored=engineerPage('address',data,null,draft)
    assert.match(restored,/data-dirty="yes"/)
    assert.match(restored,/緊急連絡テスト/)
    assert.ok(restored.includes('name="contactName" value="'+data.me.name+'"'))
    assert.doesNotMatch(restored,/テスト本人/)
    assert.match(restored,/<select name="emergencyRelation" class="form-select" aria-label="緊急連絡先者の続柄">/)
    const comparable=restored.replace(/name="contactName" value="[^"]*"/,'name="contactName" value=""')
    reference??=comparable
    assert.equal(comparable,reference)
    if(desk==='sales'){
      assert.deepEqual(profile.map(([id])=>id),['address','vehicles'])
      for(const tab of ['home','basic','skills','contract','licenses','inbox'])assert.equal(engineerPage(tab,data),'')
    }
  }
  for(const desk of ['agency','boss','hr','client']){
    const data=deskData(w,deskActor(w,desk,''),day)
    assert.equal(profileSections(desk).some(([id])=>id==='address'),false)
    assert.equal(engineerPage('address',data),'')
  }
})

test('左上は所属企業名と登録ロゴを表示し、派遣先や異なる企業のロゴを流用しない',()=>{
 const org='テスト派遣会社'
 const brand=(desk,employer,company=org)=>affiliation({me:{desk,office:{company:employer}},organization:{name:company},engineer:{contract:{employer,host:'常駐先'}}})
 for(const desk of ['engineer','sales','hr','agency','client','boss']){
   const html=render({desk,brand:brand(desk,org)}).split('class="es-body"')[0]
   assert.match(html,/data-biz-logo/)
   assert.match(html,/テスト派遣会社/)
   assert.doesNotMatch(html,/IT Job|Analyzer|MEMBER PORTAL|常駐先/)
 }
 for(const desk of ['engineer','sales']){
   const html=render({desk,brand:brand(desk,'別の会社<支店>')}).split('class="es-body"')[0]
   assert.match(html,/別の会社&lt;支店&gt;/)
   assert.doesNotMatch(html,/data-biz-logo|常駐先|テスト派遣会社/)
 }
 assert.deepEqual(brand('freelance',''),{company:'フリーランス',logo:false})
 assert.equal(brand('engineer','','').company,'所属企業未登録')
})
