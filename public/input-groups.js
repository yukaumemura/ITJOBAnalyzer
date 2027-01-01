// Enhance labels in routed views and dialogs. Reuse the controls so listeners,
// validation, values and label associations survive dynamic updates.
const fields='select,textarea,input:not([type=checkbox],[type=radio],[type=range],[type=hidden],[type=file],[type=button],[type=submit],[type=reset],[type=image],[type=color])'
const captions='span:not(.sr,.visually-hidden),strong,b,label'
const unit=/^(円|日|時間|分|か月|年|歳|人|件|倍|%|％|km|mm|cc|丁目|番地|号|万円|千円|駅|〜|～)$/
function addon(node){
 if(node.nodeType===1&&node.localName!=='svg'){
   node.classList.add('input-group-text')
   return node
 }
 const el=document.createElement('span')
 el.className='input-group-text'
 node.before(el)
 el.append(node)
 return el
}
function neighbor(el,side){
 let node=el[side]
 while(node&&node.nodeType===3&&!node.textContent.trim())node=node[side]
 return node
}
function decorate(field){
 field.classList.add(field.localName==='select'?'form-select':'form-control')
 const parent=field.parentElement
 if(field.closest('.input-group'))return
 if(parent.matches('.pt-month')){
   parent.classList.add('input-group')
   addon(parent.querySelector('span'))
   return
 }
 if(parent.matches('.eg-line,.sc-field,.sc-bound')){
   parent.classList.add('input-group')
   for(const el of parent.children){
     if(el.matches('span:not(.sr),output,[data-weekday]')||el.matches('small')&&unit.test(el.textContent.trim()))addon(el)
   }
   return
 }
 let box=field
 if(parent.matches('.ac-secret,.w-pick,.pt-pick,.mb-select,.ws-range')&&!parent.matches('label')||
   parent.matches('label>span')&&parent.parentElement.firstElementChild!==parent)box=parent
 const wrap=box.parentElement
 const before=neighbor(box,'previousSibling'),after=neighbor(box,'nextSibling')
 const explicit=field.id&&before?.localName==='label'&&before.htmlFor===field.id
 if(wrap.matches('label')||explicit){
   let prefix=before
   if(prefix?.matches?.('.mb-req'))prefix=neighbor(prefix,'previousSibling')
   if(prefix&&(prefix.nodeType===3||prefix.matches?.(captions)||prefix.localName==='svg'&&field.type==='search')){
     const icon=prefix.localName==='svg'
     const title=addon(prefix)
     if(before!==prefix)title.append(before)
     const suffix=after&&(after.matches?.('output,[data-weekday]')||unit.test(after.textContent.trim()))?addon(after):null
     let row=wrap
     // Leave hints, picker links and Bootstrap grid widths outside the flex row.
     if(wrap.matches('form,.col-12,.es-switch')||neighbor(suffix||box,'nextSibling')||neighbor(title,'previousSibling')){
       row=document.createElement('span')
       title.before(row)
       row.append(title,box)
       if(suffix)row.append(suffix)
     }
     row.classList.add('input-group','ij-field')
     if(icon)row.classList.add('ij-icon')
     if(box!==field)box.classList.add('ij-control')
     if(box.matches('.ws-range'))addon(box.querySelector('span'))
     if(wrap.matches('.jf-n')&&field.nextSibling?.nodeType===3)addon(field.nextSibling)
     return
   }
 }
 // Spreadsheet headers and compact pickers already provide the field names.
 if(parent.matches('label,.pt-pick,.w-pick,.mb-select,.ar-metric,.mobilebar,.sv-add,.cp-compose,.pt-search')&&parent.querySelectorAll(fields).length===1){
   parent.classList.add('input-group','ij-compact')
   return
 }
 const row=document.createElement('span')
 row.className='input-group ij-solo'
 field.before(row)
 row.append(field)
 if(after?.matches?.('[data-weekday]'))row.append(addon(after))
}
function enhance(root){
 if(root.nodeType!==1||!root.isConnected||root.matches('svg,option,path')||root.closest('.leaflet-container'))return
 if(root.matches('[data-weekday]')&&root.parentElement.matches('.input-group'))addon(root)
 if(root.matches(fields))decorate(root)
 else for(const field of root.querySelectorAll(fields))decorate(field)
}
enhance(document.body)
new MutationObserver(records=>{
 for(const record of records)for(const el of record.addedNodes)enhance(el)
}).observe(document.body,{childList:true,subtree:true})
