import {jobCity} from './wards.js'
import {icon as I} from './icons.js'
import {fmt} from './model.js'
import {sectorRule} from './entry-model.js'
import {credential} from './status-model.js'
import {validIds,credentialNames,credentialFacts,frequency,pathAnalysis,pathEmployers,practice} from './qualification-model.js'

const h = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn = (action,label,key='',cls='',active=null,aria='') =>
  `<button type="button" class="${cls}" data-qp="${action}" data-val="${h(key)}"${active==null?'':' aria-pressed="'+active+'"'}${aria?' aria-label="'+h(aria)+'"':''}>${label}</button>`
const badge = (label,items,cls) => items.length ? `<span class="qp-badge ${cls}">${label}　${h(credentialNames(items))}</span>` : ''

export function qualificationPaths(data,toJobs,detail) {
  let host,source,rows,context,rank,chosen,example,bucket,kind,expanded,page
  const step=2
  function reset(initial='') {
    const ids=validIds(initial.split(','))
    chosen=initial==='none'?[]:ids.length?ids:null
    bucket='';kind='';expanded=false;page=0
  }
  reset()
  function draw(container,list,q){
    host=container;source=list;context={...q}
    page=0
    host.onclick=onClick
    render()
  }
  function onClick(e){
    const b=e.target.closest('[data-qp]')
    if(!b)return
    const {qp:action,val}=b.dataset
    const keep=host.getBoundingClientRect().top
    if(action==='detail')return detail(rows.find(j=>j.id===val))
    if(action==='stats')return document.getElementById('ni-history')?.scrollIntoView({block:'start'})
    if(action==='jobs')return toJobs({...context,path:{ids:[...example],bucket}},val?{company:val}:{})
    if(action==='kind'){kind=val;expanded=false}
    if(action==='expand')expanded=!expanded
    if(action==='more'||action==='back')page+=action==='more'?1:-1
    if(action==='bucket'){bucket=val;page=0}
    if(action==='none'||action==='pick'){
      chosen=action==='none'?[]:chosen?.includes(val)?chosen.filter(c=>c!==val):[...(chosen||[]),val]
      page=0;bucket=''
    }
    render()
    const current=[...host.querySelectorAll('button')].find(t=>t.dataset.qp===action&&t.dataset.val===val)
    current?.focus({preventScroll:true})
    if(action==='more'||action==='back'){
      const top=host.querySelector('.qp-results')
      if(top.getBoundingClientRect().top<0)top.scrollIntoView({block:'start'})
    }else if(keep<0 && !current && action==='pick'){
      host.querySelector('.qp-results').scrollIntoView({block:'nearest'})
    }
  }
  function choices(){
    const list=rank.filter(c=>!kind||c.type===kind)
    const max=Math.max(1,...rank.map(c=>c.total))
    return `<div class="qp-picker">
      <div class="qp-categories">
        <div class="ni-segment ni-mini">${['','資格','免許'].map(k=>btn('kind',k||'すべて',k,'',kind===k)).join('')}</div>
        ${btn('none','必須の記載なし','','textBtn',chosen?.length===0)}
      </div>
      <div class="qp-labels"><span>複数選択可</span><span>必須</span><span>歓迎</span></div>
      <div class="qp-options">${list.slice(0,expanded?list.length:5).map(c=>{
        const checked=!!chosen?.includes(c.id)
        return btn('pick',`<span class="qp-check">${checked?I('check',14):''}</span>
          <span class="qp-skill"><span>${h(c.name)}</span><span class="qp-meter" aria-hidden="true">
            <i style="width:${100*c.required/max}%"></i><i style="width:${100*c.preferred/max}%"></i></span></span>
          <b>${fmt(c.required)}</b><b>${fmt(c.preferred)}</b>`,c.id,'qp-option'+(example.includes(c.id)&&!chosen?' is-example':''),checked,
          c.name+'　必須'+c.required+'件、歓迎'+c.preferred+'件')
      }).join('')}</div>
      ${list.length>5?btn('expand',I(expanded?'chevron-up':'chevron-down',17)+(expanded?'上位5件に戻す':'全'+list.length+'種類を表示'),'','qp-expand textBtn',expanded):''}
    </div>`
  }
  function exampleRow(item){
    const j=item.example,name=data.name('company',j.company)
    const {required,preferred,missing}=credentialFacts(j,example)
    const location=data.name('pref',j.pref)+' '+jobCity(data.name,j)
    return `<article class="qp-offer">
      <div class="qp-top"><h4>${h(name)}</h4>${btn('jobs','求人 '+fmt(item.count)+'件',j.company,'secondary',null,name+'の対象求人 '+item.count+'件を見る')}</div>
      <div class="qp-badges">${example.length?badge('必須',required,'qp-required')+badge('歓迎',preferred,'qp-preferred'): '<span class="qp-badge">必須の記載なし</span>'}${badge('追加で必要',missing,'qp-missing')}</div>
      <p class="qp-place">${h(j.role)}　${h(location)}　${h(j.site)}　${h(j.shift)}</p>
      <p class="qp-task"><strong>最初の仕事</strong>${h(j.starter)}</p>
      <p class="qp-meta">${I('book-open',16)}<span>研修　${h(j.training)}</span><span>${h(sectorRule(j))}</span>${btn('detail','この求人の詳細',j.id,'textBtn qp-detail',null,name+'　'+j.title+'　この求人の詳細')}</p>
    </article>`
  }
  function render(){
    rows=source
    rank=frequency(rows)
    if(!source.length){
      host.innerHTML=`<h2>${I('badge-check',20)}ライセンスを活かせる企業</h2><p>現在の条件では未経験可の求人がありません。地域や職種を変更してください。</p>`
      return
    }
    const lead=rank.find(c=>c.total)??frequency(source).find(c=>c.total)
    example=chosen??(lead?[lead.id]:[])
    const sets=pathAnalysis(rows,example)
    if(!bucket||!example.length) bucket=!sets.clear.length&&sets.gap.length?'gap':'clear'
    const current=sets[bucket], firms=pathEmployers(current)
    const total=sets.clear.length+sets.gap.length
    const pages=Math.ceil(firms.length/step)
    page=Math.max(0,Math.min(pages-1,page))
    const choicesText=!example.length?'必須の記載がない求人':(chosen?'選択中':'例')+'　'+credentialNames(example)
    const picked=example.length?`<div class="qp-tags">${chosen?example.map(id=>btn('pick',h(credential[id])+I('x',14),id,'qp-picked',null,credential[id]+'の選択を解除')).join(''):`<span class="qp-auto">例</span><b>${h(credentialNames(example))}だけを持つ場合</b>`}</div>`:'<h3>必須ライセンスの記載なし</h3>'
    const summary=`${picked}
      ${example.length?`<div class="qp-tabs">
        ${btn('bucket',`ほかに必須なし <strong>${fmt(sets.clear.length)}件</strong>`,'clear','',bucket==='clear')}
        ${btn('bucket',`ほかに必須あり <strong>${fmt(sets.gap.length)}件</strong>`,'gap','',bucket==='gap')}
      </div>`:''}
      <div class="qp-top qp-counter"><span role="status"><span class="sr">${h(choicesText)}。${bucket==='gap'?'ほかに必須あり':'ほかに必須なし'}。</span><b>${fmt(firms.length)}社</b>　${fmt(current.length)}件</span>
      ${current.length?btn('jobs',I('briefcase-business',16)+'該当求人を一覧で見る','','textBtn'):''}</div>`
    const empty=!rows.length?'日勤・研修の条件を緩めると、ほかの求人も確認できます。':total===0?(example.length?'選んだライセンスを明記した求人はありません。資格を変えるか、「必須の記載なし」で探せます。':'すべての求人に必須ライセンスの記載があります。上の一覧から資格を選んでください。'):
      bucket==='gap'?'ほかに必須ライセンスを求める求人はありません。':'ほかのライセンスも必要です。「ほかに必須あり」で確認できます。'
    const tip=example.length?example.map(c=>`<div><b>${h(credential[c])}</b>　${h(practice[c])}</div>`).join(''):'希望職種の手順書やテスト結果を用意し、練習した内容と自分でできる作業を分けて説明しましょう。'
    host.innerHTML=`<div class="ni-head"><h2>${I('badge-check',20)}ライセンスを活かせる企業</h2><span class="ni-date">架空データ</span>${btn('stats',I('chart-column',16)+'応募・入社のグラフ','','textBtn qp-jump')}</div>
      <p class="qp-help">ライセンスを選ぶと、いずれかを必須・歓迎とする求人から、ほかに必要な資格と最初の仕事を確認できます。</p>
      <div class="qp-facets"><span>集計対象 ${fmt(rows.length)}件</span></div>
      <div class="qp-grid">${choices()}
        <div class="qp-results">${summary}
          ${current.length?firms.slice(page*step,page*step+step).map(exampleRow).join(''):`<p class="ni-empty">${empty}</p>`}
          ${pages>1?`<div class="qp-page">${page?btn('back','前へ','','secondary'):'<button disabled class="secondary">前へ</button>'}<span>${page+1} / ${pages} ページ</span>${page+1<pages?btn('more','次へ','','secondary'):'<button disabled class="secondary">次へ</button>'}</div>`:''}
        </div>
      </div>
      <div class="qp-tip"><h4>${I('notebook-tabs',18)}面談で伝える・確認すること</h4>${tip}</div>
      <p class="qp-note">企業ごとに求人例を1件表示。業界経験不問、研修あり、日勤の順に優先しています。歓迎ライセンスは任意です。選択はこの欄だけに反映され、採用確率の算出や会員情報への保存はしません。</p>`
  }
  function restore(path){
    chosen=[...path.ids];bucket=path.bucket
  }
  return {draw,reset,restore}
}
