import test from 'node:test'
import assert from 'node:assert/strict'
import {fields,catalog,matching,byName,normalize,licenseId} from '../public/license-catalog.js'
import {catalogTable} from '../public/license-picker.js'
import {certificateEntry} from '../public/credential-catalog.js'
import {licenseRows,licenseBatch} from '../public/license-fields.js'
import {readLicenses} from '../lib/staff.mjs'
import {lift} from '../public/work-model.js'

test('ライセンス一覧は求人検索の全資格を含み、全行に重複しない名称・等級・星・料金・公式リンクがある',()=>{
  assert.equal(fields.length,9)
  assert.equal(catalog.length,90)
  assert.equal(byName.size,catalog.length)
  for(const {id} of certificateEntry.values())assert.ok(catalog.some(row=>row.id===id),id)
  for(const f of fields)assert.ok(matching(f.key,'').length)
  for(const [i,row] of catalog.entries()){
    assert.equal(row.no,i+1)
    assert.ok(row.full&&row.grade&&row.short&&row.institution)
    assert.match(row.fee,/円|US\$/)
    assert.equal(new URL(row.home).protocol,'https:')
    assert.equal(new URL(row.url).protocol,'https:')
    assert.ok(Number.isInteger(row.stars)&&row.stars>=1&&row.stars<=5)
    const list=readLicenses([{name:row.name,term:'未確認'}],'2026-12-21')
    assert.equal(list.licenses[0].name,row.name)
    if(certificateEntry.has(row.id))assert.equal(lift([[certificateEntry.get(row.id).name]],list.certs).pass,1,row.name)
  }
})
test('短縮名・実施機関名・等級で検索、登録済みを無効化し、分野をまたいで選べる',()=>{
  assert.equal(licenseId('基本情報技術者試験'),licenseId('基本情報技術者'))
  assert.equal(licenseId('ＦＥ'),licenseId('基本情報技術者'))
  assert.notEqual(licenseId('Javaプログラミング能力認定試験'),licenseId('Javaプログラミング能力認定試験 2級'))
  assert.equal(matching('exam','ＦＥ')[0].name,'基本情報技術者')
  assert.equal(matching('codeExam','サーティファイ').length,6)
  assert.equal(matching('codeExam','Java 2級')[0].name,'Javaプログラミング能力認定試験 2級')
  assert.equal(matching('office','Excel').length,2)
  const rows=matching('chosen','','hard',new Set([1,5,12,31,70]))
  assert.equal(rows.length,5)
  assert.ok(rows.every((v,i)=>i===0||v.stars<=rows[i-1].stars))
  const html=catalogTable(rows,new Set([normalize(rows[1].name)]),new Set([rows[0].no]))
  assert.match(html,/disabled/)
  assert.match(html,/登録済み/)
  assert.match(html,/checked/)
  assert.match(html,/noopener noreferrer/)
  assert.equal((html.match(/[☆★]/g)||[]).length,25)
  assert.match(licenseBatch(rows.map(x=>x.name),'2026-12-21'),/有効期限の区分/)
  assert.match(licenseRows([{name:'<a>',term:'未確認'}],'2026-12-21')[0][0],/&lt;a&gt;/)
  assert.equal(lift([['Javaプログラミング能力認定試験 1級']],'Javaプログラミング能力認定試験 2級').pass,0)
})
