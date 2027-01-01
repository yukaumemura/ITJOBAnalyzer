// The service guide and app use the same origin. Only the bare entry and
// #home show the guide, so existing query and hash bookmarks keep working.
(()=>{
 const host=document.getElementById('service-home')
 const standalone=host.hasAttribute('data-standalone')
 const isHome=()=>standalone||location.hash==='#home'||(!location.hash&&
   [...new URLSearchParams(location.search).keys()].every(k=>/^(utm_|gclid$|fbclid$)/.test(k)))
 let ui
 function mount(){
  const tpl=host.querySelector('template')
  ui=host.attachShadow({mode:'open'})
  ui.append(tpl.content.cloneNode(true))
  const $=s=>ui.querySelector(s)
  const tabs=[...ui.querySelectorAll('[role=tab]')]
  function changeTab(index,focus=false){
   tabs.forEach((t,j)=>{
     const active=j===index
     t.setAttribute('aria-selected',String(active))
     t.tabIndex=active?0:-1
     $('#scene'+j).hidden=!active
   })
   if(focus)tabs[index].focus({preventScroll:true})
  }
  tabs.forEach((t,j)=>{
   t.onclick=()=>changeTab(j)
   t.onkeydown=e=>{
    const next={ArrowRight:(j+1)%4,ArrowLeft:(j+3)%4,Home:0,End:3}[e.key]
    if(next==null)return
    e.preventDefault()
    changeTab(next,true)
   }
  })
  const menu=$('#links'),trigger=$('.hamb')
  function expand(open){
   trigger.setAttribute('aria-expanded',String(open))
   menu.classList.toggle('show',open)
  }
  trigger.onclick=()=>expand(!menu.classList.contains('show'))
  ui.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&menu.classList.contains('show')){expand(false);trigger.focus()}
  })
  ui.addEventListener('click',e=>{
   if(e.target.closest('.hamb'))return
   expand(false)
   const link=e.target.closest('[data-jump]')
   if(!link)return
   e.preventDefault()
   if(link.dataset.for)changeTab(Number(link.dataset.for))
   const dest=$('#'+link.dataset.jump)
   dest.tabIndex=-1
   dest.focus({preventScroll:true})
   dest.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'})
  })
  const pref=$('.pref-label select'),badge=$('.pref-label')
  function point(){
   const opt=pref.selectedOptions[0]
   const x=Number(opt.dataset.x),y=Number(opt.dataset.y)
   const right=x<374
   const tx=right?Math.max(255,Math.min(447,x+124)):x-137
   const ty=Math.max(50,Math.min(231,y-43))
   $('.target').setAttribute('transform',`translate(${x} ${y})`)
   $('#leader').setAttribute('d',`M0 0 L${right?21:-21} ${ty-y} H${tx-x}`)
   badge.style.left=tx/5.4+'%'
   badge.style.top=ty/3.28+'%'
   $('.pref-label output').textContent=opt.dataset.count+' 件'
  }
  pref.onchange=point
  $('.japan').onclick=e=>{
   const path=e.target.closest('[data-pref]')
   if(!path)return
   pref.value=path.dataset.pref
   point()
  }
  point()
 }
 function route(){
  const home=isHome()
  document.documentElement.toggleAttribute('data-intro',home)
  if(!home&&!host.hidden)window.scrollTo(0,0)
  host.hidden=!home
  if(home){
   document.title='ITジョブアナライズ｜IT求人市場分析・人材マッチング'
   if(document.body.hasAttribute('data-end'))document.body.dataset.reviewPage='home'
   if(!ui)mount()
  }
 }
 route()
 if(!standalone)window.addEventListener('hashchange',route)
})()
