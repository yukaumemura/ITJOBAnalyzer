import {weekday} from './calendar-model.js'

// Keep ISO values intact for date controls, comparisons, links and exports.
// Partial dates must be formatted at their source while the year is available.
const fullDate=/(?<!\d)(?:(\d{4})([-/.])(\d{1,2})\2(\d{1,2})|(\d{4})年(\d{1,2})月(\d{1,2})日)(?!\d)(?!\s*(?:[（(]\s*[日月火水木金土](?:曜(?:日)?)?\s*[）)]|[日月火水木金土]曜日))/gu
const pad=x=>String(x).padStart(2,'0')
export function withWeekdays(text){
  if(!text||!/[0-9]{4}[-/.年]/.test(text))return text
  return text.replace(fullDate,(raw,year,sep,month,day,y,m,d,offset,source)=>{
    if(/(?:https?:\/\/|www\.)\S*$/.test(source.slice(0,offset)))return raw
    const label=weekday((year||y)+'-'+pad(month||m)+'-'+pad(day||d))
    return label?raw+'（'+label[0]+'）':raw
  })
}
export function inputWeekday(value){
  const day=weekday((value||'').slice(0,10))
  return day?'（'+day[0]+'）':''
}
const fields='input[type="date"],input[type="datetime-local"]'
const skip='script,style,textarea,code,pre,[contenteditable="true"],[data-weekday],.leaflet-tile-pane'
const labels=['aria-label','title','alt','placeholder']
function syncField(input){
  const existing=input.closest('.sc-date')?.querySelector('output[aria-label="曜日"]')
  if(existing){
    const day=weekday(input.value.slice(0,10))
    if(existing.textContent!==day)existing.textContent=day
    return
  }
  const label=inputWeekday(input.value)
  let node=input.nextElementSibling
  if(!node?.hasAttribute('data-weekday')){
    if(!label)return
    node=document.createElement('small')
    node.setAttribute('data-weekday','')
    node.setAttribute('aria-live','polite')
    input.after(node)
  }
  if(node.textContent!==label)node.textContent=label
}
function annotateText(node){
  if(!node.parentElement||!/[0-9]{4}[-/.年]/.test(node.data)||node.parentElement.closest(skip))return
  const text=withWeekdays(node.data)
  if(text===node.data)return
  const parent=node.parentElement
  if(parent.localName==='option'&&!parent.hasAttribute('value'))parent.value=parent.value
  node.data=text
}
function attribute(el,name){
  const original=el.getAttribute(name),text=withWeekdays(original)
  if(original!==text)el.setAttribute(name,text)
}
function decorate(root){
  if(!root.isConnected)return
  if(root.nodeType===3)return annotateText(root)
  if(root.nodeType!==1||root.closest(skip))return
  const visit=el=>{
    if(el.matches(fields))syncField(el)
    for(const name of labels)if(el.hasAttribute(name))attribute(el,name)
  }
  visit(root)
  const tree=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{
    acceptNode:n=>n.nodeType===1&&n.matches(skip)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT
  })
  for(let n=tree.nextNode();n;n=tree.nextNode()){
    if(n.nodeType===3)annotateText(n)
    else visit(n)
  }
}
export function enableWeekdays(){
  decorate(document.body)
  // All screens, modal forms, popovers and SVG tooltips share one display pass.
  const observer=new MutationObserver(changes=>{
    for(const c of changes){
      if(c.type==='childList')c.addedNodes.forEach(decorate)
      else if(c.type==='characterData')annotateText(c.target)
      else if(labels.includes(c.attributeName))attribute(c.target,c.attributeName)
      else if(c.target.matches(fields))syncField(c.target)
    }
  })
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:[...labels,'value','disabled']})
  function refresh(e){
    const el=e.target
    if(el.matches(fields))syncField(el)
    const scope=el.form||el.closest('form')||el.parentElement
    if(scope)requestAnimationFrame(()=>scope.querySelectorAll(fields).forEach(syncField))
  }
  for(const type of ['input','change','reset'])document.addEventListener(type,refresh,true)
  document.addEventListener('click',e=>{
    if(e.target.closest('button,[type=reset]'))requestAnimationFrame(()=>document.querySelectorAll(fields).forEach(syncField))
  },true)
}
