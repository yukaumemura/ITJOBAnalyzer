import {safe as e,locationSummary} from './locations.js'
import {fmt,skillById} from './model.js'
import {credential,credentials} from './status-model.js'
import {joinEntry,roleRule} from './entry-model.js'

const amount=(name,label,val,max=9999999,min=0)=>`<label class="w-field"><span>${label}</span><input required type="number" min="${min}" step="1" max="${max}" name="${name}" value="${val}"></label>`
const box=()=>document.querySelector('#dialog .ca-list')
const tool=(modal,label,content)=>{
  modal(label,`<div class="wk sv"><div class="ca-list">${content}</div><p>試算用の入力は保存・外部送信されません。</p></div>`,true)
  const root=box()
  root.closest('.modalContent').scrollTop=0
  return root
}
export function cost(days,ride,walk,fare,fixed,aid){
  const total=days*fare+fixed
  return {minutes:ride+walk,total,pay:Math.max(total-aid,0)}
}
export function commute(modal,l=null){
  const modes=[['原付','moped',35,5,180,0],['車','parking',40,5,380,4000],['電車・バス','shuttle',43,18,1120,0],['自転車','bike',50,3,0,0]]
  const root=tool(modal,'通勤シミュレーター',`${l?`<h3>${e(l.name)} ／ ${e(l.station||'最寄り駅は未確認')}</h3><details><summary>拠点の情報を確認</summary>${locationSummary(l)}</details>`:''}
    <p>初期値は架空の例です。時刻表や経路の自動検索は行いません。乗車時間には送迎バスも含めてください。定期券を使う場合は往復費を0円にして月額に入力します。</p>
    <div class="w-grid">${amount('days','月の出勤日数',20,31,1)}${amount('limit','片道の上限（分）',60,600,1)}</div>
    ${modes.map(([name,key,ride,walk,fare,fixed])=>`<section class="ca-row"><strong>${name}</strong>${l?'　'+({moped:'原付置場',parking:'駐車場',shuttle:'通勤バス',bike:'駐輪場'})[key]+'　'+e(l[key]):''}
      <div class="w-grid ride">${amount('ride','乗車・運転（分）',ride,600)}${amount('walk','徒歩・待ち（分）',walk,600)}${amount('fare','往復費（円）',fare)}${amount('fixed','月額・駐車（円）',fixed)}${amount('aid','月の補助（円）',0)}</div><output></output></section>`).join('')}`)
  root.oninput=()=>{
    const [days,limit]=[...root.querySelectorAll(':scope > .w-grid input')].map(x=>x.valueAsNumber)
    root.querySelectorAll('.ca-row').forEach((row,i)=>{
      const out=row.querySelector('output')
      if(row.querySelector(':invalid')||root.querySelector(':scope > .w-grid :invalid')){out.textContent='入力範囲を確認してください。';return}
      const c=cost(days,...[...row.querySelectorAll('input')].map(x=>x.valueAsNumber)),k=modes[i][1]
      const warn=l&&l[k]!=='あり'?(l[k]==='なし'?(k==='shuttle'?'送迎を含めず計算':'別の駐車場所が必要'):'利用条件を要確認'):''
      out.textContent=`片道 ${c.minutes}分（${c.minutes<=limit?'上限内':(c.minutes-limit)+'分超過'}） ／ 月 ${fmt(c.total)}円 ／ 自己負担 ${fmt(c.pay)}円　${warn}`
    })
  }
  root.oninput()
}

export function benefits(modal){
  const fields=['派遣会社','研修','福利厚生']
  const root=tool(modal,'派遣会社の待遇比較',`<p>2社の月額条件を同じ基準で入力してください。初期値は架空の例です。賞与・変動残業代・税金等は含めません。</p>
    <div class="w-grid">${[['東海テックスタッフ（架空）','資格講座','社宅制度',240000,15000],['三河ITパートナーズ（架空）','OJT 1か月','書籍補助',250000,0]].map(a=>`<div class="ca-row">
    ${fields.map((k,i)=>`<label class="w-field"><span>${k}</span><input maxlength="150" value="${a[i]}"></label>`).join('')}
    ${amount('base','基本給（月額・円）',a[3])}${amount('extra','固定手当（月額・円）',a[4])}<output></output></div>`).join('')}</div><strong role="status"></strong>`)
  root.oninput=()=>{
    const totals=[...root.querySelectorAll('.ca-row')].map(row=>{
      const n=[...row.querySelectorAll('[type=number]')].reduce((s,x)=>s+x.valueAsNumber,0)
      row.querySelector('output').textContent=row.querySelector(':invalid')?'金額を確認してください。':'月額合計 '+fmt(n)+'円'
      return n
    })
    root.querySelector('[role=status]').textContent=root.querySelector(':invalid')?'':'固定月額の差　'+fmt(Math.abs(totals[0]-totals[1]))+'円'
  }
  root.oninput()
}

// Local relevance ranking by inverse document frequency. Never use identity or demographic attributes.
const normalize=v=>v.normalize('NFKC').toLowerCase().replace(/\s/g,'')
export function rankJobs(rows,experience,certs){
  const text=normalize(experience)
  const known=word=>new RegExp('(?<![a-z0-9])'+normalize(word).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![a-z0-9])').test(text)
  const docs=rows.map(j=>{
    const b=joinEntry(j).basics
    const words=[...new Set([...j.skills.map(id=>skillById[id]?.name).filter(Boolean),...['Linux','SQL','HTTP','HTML','CSS','手順書','テスト','問い合わせ','IPアドレス'].filter(w=>(b+j.task+j.title).includes(w))])]
    return {j,words}
  })
  const counts=new Map()
  for(const {words} of docs)for(const w of words)counts.set(w,(counts.get(w)||0)+1)
  const found=new Set([...counts.keys()].filter(known))
  const weight=w=>1+Math.log((1+rows.length)/(1+counts.get(w)))
  return docs.map(({j,words})=>{
    const hits=words.filter(w=>found.has(w)),missing=words.filter(w=>!found.has(w))
    const need=j.must.filter(k=>!certs.includes(k)),matched=[...new Set([...j.must,...j.nice])].filter(k=>certs.includes(k))
    const relevance=hits.reduce((n,w)=>n+weight(w),0)/Math.max(1,Math.sqrt(words.length))+matched.length
    return {j,hits,missing,need,matched,relevance}
  }).sort((a,b)=>b.relevance-a.relevance||a.need.length-b.need.length||b.j.from-a.j.from)
}

export function career(modal,rows,data,detail,tag){
  const roles=[...new Set(rows.map(j=>j.role))]
  const root=tool(modal,'スキル照合・キャリア相談',`<p>${e(tag)} ／ 架空の求人 ${fmt(rows.length)}件</p>
    <label class="w-field"><span>希望職種</span><select>${roles.map(x=>`<option>${e(x)}</option>`).join('')}</select></label>
    <label class="w-field"><span>経験した業務と使用技術（名称を列挙）</span><textarea rows="2" maxlength="600" placeholder="例　Linux、テスト、手順書、Python"></textarea></label>
    <details><summary>保有するライセンスを選択</summary><div class="sv-targets">${credentials.map(c=>`<label><input type="checkbox" value="${c.id}">${e(c.name)}</label>`).join('')}</div></details>
    <p>経験欄の語句と、保有ライセンスに一致する求人を表示します。職種内で珍しい技術ほど重く評価します。経験年数や応募可否は求人票で確認してください。</p>
    <button class="primary" type="button">照合して学習プランを見る</button><div data-matches aria-live="polite"></div>`)
  root.querySelector('button').onclick=()=>{
    const list=rankJobs(rows.filter(j=>j.role===root.querySelector('select').value),root.querySelector('textarea').value,[...root.querySelectorAll(':checked')].filter(x=>x.type==='checkbox').map(x=>x.value))
    const results=root.querySelector('[data-matches]'),top=list[0]
    if(!top){results.textContent='対象の求人がありません。検索条件を変更してください。';return}
    const first=joinEntry(top.j)
    const names=ids=>ids.map(k=>credential[k]).join('、')
    const learn=top.missing[0]||first.basics
    results.innerHTML=`<h3 class="loc-section">${top.relevance?'関連する求人':'一致する語句なし・参考求人'}　${e(first.role)}</h3>
      ${list.slice(0,3).map(({j,hits,missing,matched,need},i)=>`<article class="ca-row"><b>${e(j.title)}</b><p>${e(data.name('company',j.company))} ／ ${e(j.site)} ／ ${e(roleRule(j))}</p>
      <p>経験と一致　${e(hits.join('、')||'なし')}<br>追加確認　${e(missing.join('、')||'なし')}<br>保有ライセンスと一致　${e(names(matched)||'なし')}<br>未選択の必須ライセンス　${e(names(need)||'なし')}</p>
      <button type="button" class="secondary" data-i="${i}">求人詳細</button></article>`).join('')}
      <h3 class="loc-section">1件目を目標にした4週間の学習例</h3>
      <p>1週目　${e(first.basics)}を復習する。</p>
      <p>2週目　${e(learn)}の練習問題に取り組み、手順を記録する。</p>
      <p>3週目　「${e(first.starter)}」を題材に成果物を1つ作る。</p>
      <p>4週目　成果物を説明する練習をする。${top.need.length?e(names(top.need))+'の取得が必要な時期を確認する。':'研修の内容と担当範囲を確認する。'}</p>`
    for(const btn of results.querySelectorAll('[data-i]'))btn.onclick=()=>detail(list[Number(btn.dataset.i)].j.id)
    results.scrollIntoView({block:'nearest'})
  }
}
