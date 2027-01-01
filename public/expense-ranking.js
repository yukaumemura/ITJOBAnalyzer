import {rankClients} from './expense-summary.js'
import {expenseCall} from './expense-store.js'
import {daysToKeep} from './expense-model.js'
import {icon} from './icons.js'
import {safe as h} from './locations.js'

const filters=[['all','すべて'],['interview','面接交通費'],['commute','通勤費']]
const colors=['#087c73','#3577b6','#d38c28','#7e62af','#299dba','#8495a7']
const percent=n=>(100*n).toFixed(1)+'%'
const preview=[
 {name:'三河モビリティ',interview:9,commute:6},
 {name:'名古屋システム開発',interview:6,commute:4},
 {name:'東海ロジスティクス',interview:3,commute:4},
 {name:'中部データサービス',interview:3,commute:2},
 {name:'豊田精密工業',interview:3,commute:0}
]

function chart(rows,total){
 const slices=rows.slice(0,5)
 const others=rows.slice(5).reduce((n,r)=>n+r.count,0)
 if(others)slices.push({name:'その他',count:others})
 let start=0
 const arcs=slices.map(({count,name},i)=>{
   const size=count/total*100
   const arc=`<circle cx="100" cy="100" r="83" pathLength="100" stroke="${colors[i]}" stroke-dasharray="${size} ${100-size}" stroke-dashoffset="${-start}"><title>${h(name)}　${count}件（${percent(count/total)}）</title></circle>`
   start+=size
   return arc
 }).join('')
 const description=slices.map(s=>s.name+' '+percent(s.count/total)).join('、')
 return `<figure><div class="er-ring" role="img" aria-label="申請全体に占める割合　計${total}件　${h(description)}">
   <svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke-width="29" transform="rotate(-90 100 100)">${arcs}</g></svg>
   <div>申請件数<strong>${total}<small>件</small></strong>${rows.length}社</div></div>
   ${others?`<figcaption><i style="--er-color:${colors[5]}"></i>その他 ${rows.length-5}社　${percent(others/total)}</figcaption>`:''}</figure>`
}

function list(rows,kind){
 const body=rows.map((r,i)=>`<li style="--er-color:${colors[Math.min(i,5)]}">
   <span class="er-rank">${r.rank}位</span>
   <span class="er-company"><b><i></i>${h(r.name)}</b>${kind==='all'?`<small>面接 ${r.interview}件　通勤 ${r.commute}件</small>`:''}</span>
   <span class="er-count">${r.count}件</span><strong>${percent(r.share)}</strong>
   <span class="er-track" aria-hidden="true"><span style="width:${100*r.share}%"></span></span>
 </li>`)
 return `<div class="er-list"><div class="er-columns"><span>順位</span><span>派遣先企業</span><span>申請数</span><span>割合</span></div>
   <ol>${body.slice(0,5).join('')}</ol>
   ${rows.length>5?`<details><summary>残り${rows.length-5}社を表示</summary><ol start="6">${body.slice(5).join('')}</ol></details>`:''}</div>`
}

export function rankingHTML({provider,clients},kind='all',example=false){
 const data=example?preview:clients
 const {rows,total}=rankClients(data,kind)
 const controls=filters.map(([key,label])=>`<button type="button" data-er-kind="${key}" aria-pressed="${kind===key}">${label} <b>${rankClients(data,key).total}</b></button>`).join('')
 const result=total?`<div class="er-body">${chart(rows,total)}${list(rows,kind)}</div>`:
   `<p class="er-empty">${clients.length?'この種別の申請はありません。':'該当する申請はまだありません。申請書の「派遣会社名」が自社名と一致すると、案件先企業名ごとに集計されます。'}</p>`
 return `<div class="er-head"><div><h2>派遣先別 交通費申請ランキング</h2>
   <p>${example?'<b class="er-example">架空のサンプル</b>':h(provider)}　自社全体・全エリア</p></div>
   <button type="button" data-er-reload>${icon('chart-column',15)}再集計</button></div>
   <div class="er-controls"><div role="group" aria-label="交通費の申請種別">${controls}</div>
   ${!clients.length?`<button type="button" data-er-sample>${example?'自社の集計に戻る':'サンプルで見る'}</button>`:''}</div>
   <div aria-live="polite">${result}</div>
   <p class="er-note">${example?'サンプルは自社の申請数に含まれません。':'最終更新から'+daysToKeep+'日以内の申請を、申請番号ごとに1件として集計。下書き・取消を除き、差し戻し・却下を含みます。'}割合は選択した種別の全申請が分母です。同数は同順位です。</p>`
}

export function mountExpenseRanking(host,desk){
 if(!host)return
 let data=null,kind='all',example=false,loading=false
 function paint(){
   host.innerHTML=rankingHTML(data??{clients:[]},kind,example)
 }
 async function reload(focus=false){
   if(loading)return
   loading=true
   data=null
   example=false
   host.innerHTML='<p role="status">交通費の申請件数を集計中です。</p>'
   try{
     const result=await expenseCall({desk,action:'clientStats'})
     if(!host.isConnected)return
     data=result
     paint()
   }catch(err){
     if(!host.isConnected)return
     const message=[403,423].includes(err.status)?'派遣元企業のプロフィールでログインすると、自社の集計を確認できます。':'申請件数を読み込めませんでした。もう一度お試しください。'
     const sample=err.status===403?'<button type="button" data-er-sample>サンプルで見る</button>':''
     host.innerHTML=`<div class="er-head"><div><h2>派遣先別 交通費申請ランキング</h2><p role="status">${message}</p></div>${sample}<button type="button" data-er-reload>再集計</button></div>`
   }finally{loading=false}
   if(focus)host.querySelector('[data-er-reload]')?.focus({preventScroll:true})
 }
 host.onclick=event=>{
   const el=event.target.closest('button')
   if(!el||loading)return
   if(el.hasAttribute('data-er-reload'))return reload(true)
   const sample=el.hasAttribute('data-er-sample')
   if(sample){
     if(example&&!data)return reload(true)
     example=!example;kind='all'
   }
   else if(el.dataset.erKind)kind=el.dataset.erKind
   else return
   paint()
   host.querySelector(sample?'[data-er-sample]':'[aria-pressed="true"]').focus({preventScroll:true})
 }
 return reload()
}
