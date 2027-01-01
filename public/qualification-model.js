import {licenseOptions} from './license-catalog.js'
import { credential, credentials } from './status-model.js'

// The choice is an in-memory scenario, not a profile update or a candidate score.
export const validIds = input => [...new Set(input.flatMap(licenseOptions).filter(id => Object.hasOwn(credential, id)))]
export const credentialNames = ids => ids.map(id => credential[id]).join('、')
export function pathLabel({ids, bucket}) {
  if (!ids.length) return '必須ライセンスの記載なし'
  return credentialNames(ids) + '（' + (bucket === 'gap' ? 'ほかに必須あり' : 'ほかに必須なし') + '）'
}
export function credentialFacts(job, ids) {
  const held = new Set(ids)
  const required = job.must.filter(c => held.has(c))
  const preferred = job.nice.filter(c => held.has(c) && !job.must.includes(c))
  const missing = job.must.filter(c => !held.has(c))
  return {required, preferred, missing}
}
export function matchesPath(job, path) {
  if (!path) return true
  if (!path.ids.length) return !job.must.length && path.bucket === 'clear'
  const {required, preferred, missing} = credentialFacts(job, path.ids)
  if (!required.length && !preferred.length) return false
  return path.bucket === (missing.length ? 'gap' : 'clear')
}
export function frequency(rows) {
  return credentials.map(c => {
    const required = rows.filter(j => j.must.includes(c.id)).length
    const preferred = rows.filter(j => j.nice.includes(c.id) && !j.must.includes(c.id)).length
    return {...c, required, preferred, total:required+preferred}
  }).sort((a,b) => b.total-a.total || b.required-a.required)
}
const trained = j => !!j.training && !['未確認','なし'].includes(j.training)
function exampleOrder(a,b) {
  return Number(b.industryRule === 'open') - Number(a.industryRule === 'open')
    || Number(trained(b)) - Number(trained(a))
    || Number(b.shift === '日勤') - Number(a.shift === '日勤')
    || b.from-a.from || a.id.localeCompare(b.id)
}
export function pathAnalysis(rows, ids) {
  const clear=[], gap=[]
  for (const j of rows) {
    const {required,preferred,missing}=credentialFacts(j,ids)
    if (!ids.length ? !j.must.length : (required.length || preferred.length)) {
      (missing.length ? gap : clear).push(j)
    }
  }
  return {clear, gap}
}
export function pathEmployers(matches) {
  const grouped = new Map()
  for (const j of matches) {
    if (!grouped.has(j.company)) grouped.set(j.company,[])
    grouped.get(j.company).push(j)
  }
  return [...grouped].map(([company, jobs]) => ({
    company, count:jobs.length, training:jobs.filter(trained).length,
    example:jobs.sort(exampleOrder)[0]
  })).sort((a,b) => b.count-a.count || b.training-a.training || exampleOrder(a.example,b.example))
}

// Suggestions for a portfolio or interview. They are separate from employer requirements.
import {newExams,exerciseFor} from './exam-catalog.js'
import {spokenNames} from './spoken.js'
export const practice = {
  ip:'身近な業務の流れを図にし、改善に使えるITの仕組みを説明する。',
  sc:'架空のシステムのアクセス管理と社内報告の手順をまとめる。',
  st:'事業課題とIT施策を対応づけ、費用と成果の見込みを説明する。',
  sa:'小規模な業務アプリの機能とデータの流れを設計図にまとめる。',
  pm:'作業の依存関係、期限、担当者を記入した計画表を用意する。',
  nw:'検証環境のネットワーク構成と障害時の確認手順を図示する。',
  dbsp:'注文と顧客のテーブルを設計し、整合性を確認した例を示す。',
  es:'センサーの入力から出力までの動作をまとめ、異常値の確認例を示す。',
  sm:'問い合わせの受付から解決までの記録方法と改善案を提示する。',
  au:'架空の業務を想定し、監査で確認する記録と確認方法を整理する。',
  'aws-cp':'クラウド構成と費用の考え方を説明する。',
  'aws-pro':'可用性、費用、移行手順を比較した構成案を示す。',
  lin2:'検証用Linuxサーバーの設定変更と復旧手順をまとめる。',
  electric1:'工場の設備管理で求められる経験と担当範囲を確認する。',
  ...Object.fromEntries(credentials.filter(c=>c.field==='office').map(c=>[c.id,c.name+'を使った業務の例を挙げ、操作手順と作業時間の変化を説明する。'])),
  ...Object.fromEntries(newExams.map(x=>[x.id,exerciseFor(x,spokenNames[x.subject])])),
  fe:'小さなプログラムを作り、仕様・処理の流れ・テスト結果を1枚にまとめる。',
  ap:'業務上の課題を一つ選び、改善案を費用・工数・リスクで比べる。',
  aws:'練習用のクラウド構成図を描き、障害時の切り替えと費用の考え方を説明する。',
  ccna:'検証用ネットワークの構成図を作り、通信できないときの確認順序を説明する。',
  lin:'練習用のLinux環境でログを調べ、異常の発見から報告までを手順書にする。',
  db:'架空の注文データをSQLで集計し、結合や重複の確認方法を示す。',
  test:'ログイン画面の正常・異常・境界値のテスト項目と、不具合報告の例を作る。',
  sec:'架空の入退社を例に、アカウントの発行から権限の見直しまでを整理する。',
  py:'公開データや自作のCSVをPythonで集計し、欠損値の扱いと出力結果を示す。',
  car:'拠点間移動や機材運搬の有無を聞き、運転できる車種と頻度を伝える。通勤だけに必要かも確認する。',
  electric:'図面や測定記録を読んだ学習例を示し、実機評価と配線作業の担当範囲を確認する。',
  radio:'無線設備の点検記録を読む練習例を示し、現地作業と監視業務の分担を確認する。'
}
