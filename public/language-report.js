import {programming,languageById,languageSearch,exactLanguages,source39} from './programming-languages.js'
import {lettersBar,sourceNote} from './language-ui.js'
import {h,fmt,n,pc,tiles,bars,ranking,total,unique,avg,pair,badge,empty} from './firm-common.js'
import {entryCohort,conditions} from './job-facts.js'

import {encodeCSV} from './atlas.js'

export function languageReport(rows){
 const facts=new Map(),jobs=new Map(programming.map(x=>[x.id,[]]))
 for(const j of rows){
   if(facts.has(j.id))continue
   const fields=j.minYears==null||j.training==null?conditions(j):j
   const novice=fields.minYears===0
   facts.set(j.id,{novice,training:!!fields.training&&!['未確認','なし'].includes(fields.training),...entryCohort(j,fields.minYears)})
   for(const id of new Set(j.skills))jobs.get(id)?.push(j)
 }
 const list=programming.map(lang=>{
   const a=jobs.get(lang.id)
   const subset=key=>a.filter(j=>facts.get(j.id)[key])
   const novices=subset('novice')
   return {...lang,rows:a,count:a.length,seats:total(a,j=>j.seats),companies:unique(a,j=>j.company),
    salary:avg(a,j=>j.salary),novices,trained:subset('training'),
    mid:novices.filter(j=>facts.get(j.id).career==='mid'),grad:subset('graduate')}
 })
 return {list,base:facts.size,available:list.filter(x=>x.count).length}
}
const share=(value,base)=>value>0&&100*value/base<.1?'0.1%未満':pc(value,base)
const tag=(k,v,title,content,cls='')=>`<button type="button" class="${cls}" data-pl-${k}="${h(v)}" aria-label="${h(title)}">${content}</button>`
export function showLanguages({rows,context,data,month,modal,open,initial=''}){
 const {list,base,available}=languageReport(rows)
 const all=new Map(list.map(l=>[l.id,l]))
 const dialog=document.querySelector('#dialog')
 modal('言語別の求人動向',`<div class="pl-report">
 <div class="pl-line"><p>${h(context)}　${month}　対象 ${n(base)}件</p>${badge('サンプルデータ')}</div>
 <div class="pl-line"><input class="pl-query" type="search" placeholder="言語名・略称を検索　例　VB.NET" aria-label="言語名・略称を検索">
 <select aria-label="言語の並び順"><option>求人数順</option><option>A〜Z順</option><option>研修あり順</option><option>未経験可順</option></select>
 <button class="secondary" data-pl-csv>CSV出力</button></div>
 <div class="pl-alphabet"></div><div class="pl-summary"></div><div class="pl-detail"></div><div class="pl-list"></div>
 <p class="pl-source">1求人に複数の言語を含みます。新卒と中途の両方で募集する求人は各区分に含みます。</p>${sourceNote()}</div>`,true)
 const body=dialog.querySelector('.modalContent'),root=dialog.querySelector('.pl-report')
 const query=root.querySelector('input'),sort=root.querySelector('select'),result=root.querySelector('.pl-list'),detail=root.querySelector('.pl-detail')
 let page=0,letter='',focus='',filtered=[],links=[]
 const count=10
 const stat=(label,part)=>part.length?tag('go',links.push({name:label===all.get(focus)?.name?label:all.get(focus)?.name+' / '+label,list:part})-1,label+'の求人を表示',h(label)+' '+fmt(part.length,'件'),'az-link'):h(label)+' 0件'
 function paintDetail(){
   links=[]
   const item=all.get(focus)
   if(!item){detail.innerHTML='';return}
   const a=item.rows
   const tally=(label,fn)=>{
     const groups=ranking(a,fn)
     return `<div><h4>${label}</h4>${groups.length?bars(groups.slice(0,5).map(([name,part])=>[name,part.length,'data-pl-go="'+(links.push({name:item.name+' / '+name,list:part})-1)+'"'])):empty('併記なし')}</div>`
   }
   detail.innerHTML=`<div class="pl-panel"><div class="pl-line"><h3>${h(item.name)} ${item.aliases.map(x=>badge(x)).join(' ')}</h3>${tag('close','','言語の詳細を閉じる','閉じる','textBtn')}</div>
   ${tiles([['掲載求人',fmt(a.length,'件'),'対象の '+share(a.length,base)],['掲載企業',fmt(item.companies,'社'),'企業IDで集計'],['募集人数',fmt(item.seats,'人'),'募集枠合計'],['提示年収',fmt(item.salary==null?null:Math.round(item.salary),'万円'),'下限の平均']])}
   ${a.length?`<div class="az-tools">${stat(item.name,a)}${stat('新卒',item.grad)}${stat('中途・職種未経験可',item.mid)}${stat('研修あり',item.trained)}</div>${pair(tally('主な職種',j=>j.role),tally('併記言語',j=>j.skills.filter(id=>id!==item.id&&languageById.has(id)).map(id=>languageById.get(id).name)))}${pair(tally('掲載企業',j=>data.name('company',j.company)),tally('勤務地',j=>data.name('pref',j.pref)+data.name('city',j.city)))}`:empty('この条件では掲載例がありません。検索条件を変更してください。')}</div>`
 }
 function render(){
   const hits=languageSearch(query.value,letter),exact=exactLanguages(query.value)
   const order=sort.selectedIndex
   const weight=item=>[item.count,0,item.trained.length,item.novices.length][order]
   filtered=hits.map(x=>all.get(x.id)).sort((a,b)=>Number(exact.some(x=>x.id===b.id))-Number(exact.some(x=>x.id===a.id))||weight(b)-weight(a)||a.name.localeCompare(b.name,'en'))
   root.querySelector('.pl-alphabet').innerHTML=lettersBar(letter,'data-pl-letter')
   root.querySelector('.pl-summary').innerHTML=`<p role="status">登録 ${list.length}言語 ／ 掲載あり ${available}言語　<strong>${filtered.length}件中 ${filtered.length?page*count+1:0}〜${Math.min(filtered.length,(page+1)*count)}件</strong></p><p>言語名を選ぶと、内訳と該当求人を確認できます。棒の長さは絞り込み内の最大件数を基準にしています。</p>`
   const peak=Math.max(1,...filtered.map(l=>l.count))
   const part=filtered.slice(page*count,(page+1)*count)
   result.innerHTML=part.length?`<div class="pl-histo"><div class="pl-item pl-label"><span>言語名</span><span>掲載件数</span><span>割合</span><span>職種未経験可</span></div>${part.map(l=>tag('detail',l.id,l.name+'の詳細 '+l.count+'件',`<span><img src="./assets/tech/${l.icon}.svg" alt="">${h(l.name)}</span><span><i><em style="width:${100*l.count/peak}%"></em></i>${fmt(l.count,'件')}</span><span>${share(l.count,base)}</span><span>${fmt(l.novices.length,'件')}</span>`,'pl-item')).join('')}</div>
   <div class="pl-nav"><button class="secondary" data-pl-page="-1" ${!page?'disabled':''}>前へ</button><span>${page+1} / ${Math.ceil(filtered.length/count)}</span><button class="secondary" data-pl-page="1" ${(page+1)*count>=filtered.length?'disabled':''}>次へ</button></div>`:empty('一致する言語がありません。')
   paintDetail()
 }
 const reset=()=>{page=0;focus='';render()}
 query.oninput=()=>{letter='';reset()}
 sort.onchange=reset
 root.onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const d=btn.dataset
  if(d.plLetter!=null){letter=d.plLetter;query.value='';reset()}
  if(d.plPage){page+=Number(d.plPage);focus='';render();body.scrollTop=0}
  if(d.plDetail){focus=d.plDetail;paintDetail();detail.scrollIntoView({block:'nearest'})}
  if(d.plClose!=null){focus='';paintDetail()}
  if(d.plGo!=null){const pick=links[d.plGo];if(pick){dialog.close();open(pick)}}
  if(d.plCsv!=null){
   const csv=[['サンプルデータ',context,month,'対象求人',base],['頭文字','ID','言語','別名','掲載件数','企業数','募集人数','職種未経験可','新卒','中途・職種未経験可','研修あり','平均年収下限（万円）','言語名の出典'],...filtered.map(l=>[l.letter,l.id,l.name,l.aliases.join(' / '),l.count,l.companies,l.seats,l.novices.length,l.grad.length,l.mid.length,l.trained.length,l.salary==null?'':l.salary.toFixed(1),source39])]
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([encodeCSV(csv)],{type:'text/csv;charset=utf-8'}));a.download='ITジョブアナライズ_言語別求人_'+month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
 }
 if(languageById.has(initial)){query.value=all.get(initial).name;focus=initial}
 render()
}
