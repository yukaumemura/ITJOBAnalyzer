import {figures,revealFigure} from './atlas-guide.js'
import {catalog,h,stamp} from './viz-core.js'
import {icon as I} from './icons.js'
import {demoChart} from './sample-viz.js'

const pages={compare:'企業比較',publish:'求人管理',client:'派遣先',hr:'派遣元（人事）',freelance:'フリーランス',settings:'プロフィール',voice:'相談・改善投稿'}
export function openChartGuide(modal){
 modal('グラフ一覧',`<div class="vz-index">
   <p>全ページの既存グラフ19件と、地域分析で使う25種類の図を確認できます。一部は共通です。会員向けのグラフは「表示例」で架空の集計も試せます。</p>
   <div class="ar-switch">${['求人・分析 7','採用・派遣 7','運営・改善 5','地域分析 25種'].map((name,i)=>`<button type="button" data-section="${i}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
   <div class="vz-dir"></div></div>`,true)
 const root=document.querySelector('#dialog .vz-index')
 const list=root.querySelector('.vz-dir')
 function choose(i){
   root.querySelectorAll('[data-section]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.section===i)))
   if(i===3){
     const groups=new Map()
     figures.forEach(([kind,,title],index)=>{
       if(!groups.has(kind))groups.set(kind,[])
       groups.get(kind).push(`<button class="az-link" data-figure="${index}">${h(title)} ${I('chevron-right',15)}</button>`)
     })
     list.innerHTML=[...groups].map(([kind,links],i)=>`<article><div class="vz-index-title"><span>${String(i+1).padStart(2,'0')}</span><div><small>${h(kind)}</small>${links.map(link=>'<div>'+link+'</div>').join('')}</div></div></article>`).join('')
     return
   }
   list.innerHTML=catalog.map((item,id)=>{
     if(!item||Math.floor((id-1)/7)!==i)return ''
     const [page,where,title,kind,desc,alt]=item
     return `<article><div class="vz-index-title"><span>${stamp(id)}</span><div><small>${h(where)}　·　${h(kind)}</small>
     <a href="?graph=${id}">${h(title)} ${I('chevron-right',16)}</a><p>${h(desc)}</p></div></div>
     <div class="vz-index-links">${alt?`<a href="?graph=${id}&page=${alt}">${h(pages[alt])}で見る</a>`:''}${id>7&&id<19?`<button type="button" data-vz-example="${id}" aria-expanded="false">表示例</button>`:''}</div>
      <div class="vz-example" hidden></div></article>`
   }).join('')
 }
 choose(0)
 root.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.figure!=null){
      const index=+b.dataset.figure
      root.closest('dialog').close()
      if(!revealFigure(index))location.href='?atlas='+figures[index][1]
      return
    }
    if(b.hasAttribute('data-section'))choose(+b.dataset.section)
    if(b.dataset.vzExample){
      const target=b.closest('article').querySelector('.vz-example')
      target.hidden=!target.hidden
      b.setAttribute('aria-expanded',String(!target.hidden))
      b.textContent=target.hidden?'表示例':'閉じる'
      if(!target.hidden){
        target.innerHTML='<p>架空のデータによる表示例です。保存された記録には影響しません。</p><div></div>'
        demoChart(target.querySelector('div'),+b.dataset.vzExample)
        target.scrollIntoView({block:'nearest'})
      }
    }
 }
}
export function goChart(id){
 const content=document.querySelector('#content')
 const reveal=()=>{
   const el=content.querySelector('[data-viz="'+id+'"]')
   if(!el)return false
   requestAnimationFrame(()=>{
    el.scrollIntoView({block:el.offsetHeight>innerHeight*.85?'start':'center'})
    el.focus({preventScroll:true})
   })
   return true
 }
 if(reveal())return
 const obs=new MutationObserver(()=>{if(reveal())obs.disconnect()})
 obs.observe(content,{subtree:true,childList:true})
 setTimeout(()=>obs.disconnect(),8000)
}
