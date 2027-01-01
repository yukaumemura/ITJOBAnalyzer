import test from 'node:test'
import assert from 'node:assert/strict'
import {careerPortrait,portraitCard} from '../public/career-portrait.js'
import {engineerPage} from '../public/engineer.js'
import {careerExample} from '../public/engineer-model.js'

test('空欄・名称だけ・受講予定の記録は経験を推定しない',()=>{
 for(const records of [{},{schools:[{}],careers:[{id:'x'}],trainingSchools:[{}]},
   {schools:[{school:'匿名高校'}],careers:[{company:'匿名社'}]},
   {trainingSchools:[{status:'受講予定',course:'Web開発科',skills:'PHP'}]},
   {careers:[{role:'営業未経験'}]}]){
   assert.ok(careerPortrait(records).note)
   assert.match(portraitCard(records),/data-copy-portrait hidden/)
 }
})
test('職種と業務の文章から分野を分類し、曖昧な場合は職種の原文を優先する',()=>{
 for(const [role,expected] of [['社内ITサポート','ITサポート'],['Web開発','ソフトウェア開発'],
 ['テストエンジニア','テスト・品質保証'],['インフラ運用監視','システム運用・保守'],
 ['組み込み開発','組込み・制御'],['接客販売','接客・販売'],['一般事務','事務・業務改善'],['職種未定','']]){
   assert.equal(careerPortrait({careers:[{role}]}).domain,expected,role)
 }
})
test('複数社の追加案件と訓練校の成果を読み取り、共通の技術だけを示す',()=>{
 const data={schools:[{school:'匿名高校'},{department:'情報工学科'}],
   trainingSchools:[{status:'受講予定',course:'計画段階'},{course:'基礎科',content:'データの抽出',skills:'Java、SQL、Excel',result:'集計表を作成'}],
   careers:[{company:'匿名派遣',role:'事務'},{role:'運用',additionalProjects:[{clientName:'匿名顧客',environment:'【言語】JavaScript、MySQL、Microsoft Excel',detail:'マクロで集計業務を自動化'}]}]}
 const before=structuredClone(data)
 const result=careerPortrait(data)
 assert.deepEqual(data,before)
 assert.deepEqual(result.areas.map(x=>x.count),['2校','2校','2社'])
 for(const match of [/情報工学科/,/データの抽出/,/集計表を作成/,/マクロで集計業務を自動化/,/Excelは、学習と実務/])assert.match(result.body,match)
 assert.doesNotMatch(result.body,/Java|SQL|計画段階/)
 assert.doesNotMatch(portraitCard(data),/匿名高校|匿名派遣|匿名顧客/)
})
test('旧形式の詳細と自己研鑽を区別し、教育だけの会員に実務経験を付けない',()=>{
 const sample=careerPortrait({careers:[careerExample],trainingSchools:[{course:'Python科',skills:'Python'}]})
 assert.match(sample.body,/再問い合わせを20件から12件に削減/)
 assert.doesNotMatch(sample.body,/Pythonは、学習と実務/)
 const student=careerPortrait({trainingSchools:[{course:'Javaプログラミング科',result:'課題アプリを作成'}]})
 assert.match(student.body,/課題アプリ/)
 assert.doesNotMatch(student.headline+student.body,/実務|勤務|担当した案件/)
})
test('就業状況の次、学歴の直前で未保存の入力を表示し、HTMLをエスケープする',()=>{
 const w={me:{desk:'engineer'},engineer:{education:{schools:[{department:'旧学科'}]},careers:[],courses:[],contract:{}}}
 const html=engineerPage('education',w,null,{schools:[{department:'新学科<script>alert(1)</script>'}],trainingSchools:[],careers:[]})
 const [before,after]=html.split('data-portrait aria-label="AIキャリア分析"')
 assert.match(before,/就業状況/)
 assert.ok(after.indexOf('data-portrait-result')<after.indexOf('eg-school-sheet'))
 assert.match(after.split('</section>')[0],/新学科&lt;script&gt;/)
 assert.doesNotMatch(html,/旧学科|<script>/)
})
