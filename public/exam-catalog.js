import {catalog,aliases} from './license-catalog.js'
import {programmingExams as code,spokenExams as spoken} from './exam-families.js'
const known=new Map([...code,...spoken].map(x=>[x.id,x.subject]))
function subject(id){
  return known.get(id)||({jlpt:'ja',eiken:'en',hsk:'zh',ru:'ru'})[id.match(/^[a-z]+/)[0]]
}
const exams=kind=>catalog.filter(row=>row.key===kind).map(row=>({
  id:row.id,name:row.caption,subject:subject(row.baseId),type:row.type,kind,aliases:aliases[row.baseId]||[]
}))
export const programmingExams=exams('codeExam')
export const spokenExams=exams('spokenExam')
export const newExams=[...programmingExams,...spokenExams].filter(x=>x.id!=='py')
const bySubject=new Map(),addedBySubject=new Map()
for(const item of [...code,...spoken].filter(x=>x.id!=='py')){
  if(!bySubject.has(item.subject))bySubject.set(item.subject,[])
  bySubject.get(item.subject).push(item.id)
}
for(const item of newExams){
 if(!known.has(catalog.find(row=>row.id===item.id).baseId)){
   if(!addedBySubject.has(item.subject))addedBySubject.set(item.subject,[])
   addedBySubject.get(item.subject).push(item.id)
 }
}
export const extraExams=subject=>addedBySubject.get(subject)
export const examOptions=subject=>bySubject.get(subject)
const exercises={
 'lang-c':'Cでセンサー値を読み込む処理を作り、境界値のテスト結果を示す。',
 cplusplus:'C++でデータを分類する小さなクラスを作り、設計とテストを説明する。',
 java:'Javaで小さな在庫管理機能を作り、入力チェックと例外処理を説明する。',
 javascript:'JavaScriptで検索フォームを作り、入力イベントと結果の更新方法を示す。',
 python:'Pythonで表データを読み込み、集計結果と処理手順をノートにまとめる。',
 ruby:'Rubyで作業記録を集計し、テストと一緒に処理を説明する。',
 php:'PHPで入力フォームの検証と確認画面を作り、正常時とエラー時の流れを示す。',
 vba:'Excel VBAで複数の作業表をまとめ、手作業と比べた時間の変化を記録する。'
}
export const exerciseFor=(exam,language)=>exercises[exam.subject]||language+'で短い障害報告を作り、状況と次に確認する内容を説明する。'
