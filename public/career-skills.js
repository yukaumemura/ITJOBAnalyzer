import {skillMaster} from './career-skills-master.js'
import {phaseMaster,styleMaster,qualificationMaster,keywordsMaster,legacyLabelsMaster,aliasesMaster,detailsMaster} from './career-selection-master.js'
import {skillKey,resolveSkillNames,matchesSkill} from './career-skill-names.js'
export {careerAliases} from './career-skill-names.js'
const skillId=(id,name)=>id+':'+skillKey(name)
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
// Use the same collation in the grid, the selected tags and each line of the record.
const skillOrder=new Intl.Collator('ja',{sensitivity:'base',numeric:true,ignorePunctuation:true})
// Previous industry tabs are accepted when reading saved records. The fallback
// applies only to unlisted custom names, never to a recognised preset.
const legacyGroups=new Map([
 ['組込み・制御・ハードウェア','embedded'],
 ['医療・流通・ゲーム・AI特化','specialist']
])
const legacyFallback=new Map([['specialist','erp']])
const groupKeywords={embedded:'車載 自動車 FA IoT ハードウェア',enterprise:'金融 官公庁 自治体 決済 大規模連携',erp:'医療 流通 会計 CRM',game:'ゲーム XR'}

// Keep each picker's vocabulary separate, even for identical custom labels.
const pickerTypes={
 environment:{title:'開発・運用環境を選択',noun:'スキル',examples:'Python、AWS、Excel',master:skillMaster},
 phase:{title:'担当工程を選択',noun:'工程',examples:'要件定義、テスト、PM',master:phaseMaster},
 style:{title:'開発手法・案件スタイルを選択',noun:'項目',examples:'アジャイル、DevOps、客先常駐',master:styleMaster},
 qualification:{title:'保有資格を選択',noun:'資格',examples:'基本情報、AWS、簿記',master:qualificationMaster}
}
const aliasMaps=new Map(Object.entries(aliasesMaster).map(([kind,items])=>
 [kind,new Map(Object.entries(items).map(([name,current])=>[skillKey(name),current]))]))
// Keep an existing credential's stored name when a display label gains a short code.
const credentialNames=new Map()
for(const [old,current] of Object.entries(aliasesMaster.qualification)){
 if(!credentialNames.has(current))credentialNames.set(current,old)
}
export const registrationName=name=>credentialNames.get(name)??name
const detailNames=new Set(Object.values(detailsMaster).flat())
export function selectionDraft(kind,value='',options={}){
 const config=pickerTypes[kind]
 return skillDraft(value,config.master,{...options,kind})
}
export function skillDraft(value='',master=skillMaster,{kind='environment',held=[],identify=skillKey}={}){
 const environment=kind==='environment',cert=kind==='qualification'
 const {noun}=pickerTypes[kind]
 const aliases=aliasMaps.get(kind)
 const canonical=name=>aliases?.get(skillKey(name))??name
 const keyOf=name=>cert?identify(registrationName(canonical(name))):skillKey(canonical(name))
 const owned=new Set(held.map(keyOf))
 const blocked=name=>cert&&owned.has(keyOf(name))
 const maxLength=cert?150:80
 const groups=master.map(g=>({...g,skills:[]}))
 const byId=new Map(groups.map(g=>[g.id,g]))
 const byLabel=new Map(groups.map(g=>[g.label,g.id]))
 for(const [label,id] of Object.entries(legacyLabelsMaster))if(byId.has(id))byLabel.set(label,id)
 const selected=new Map(),catalog=new Map(),notes=[]
 function register(group,name){
   const k=keyOf(name)
   if(!catalog.has(k)){
     group.skills.push(name)
     catalog.set(k,{group,name})
   }
   return catalog.get(k)
 }
 for(const g of master)for(const name of g.skills)register(byId.get(g.id),name)
 // Exact exam levels remain available on demand, including through a global search.
 if(cert)for(const g of groups)for(const name of detailsMaster[g.id]||[])register(g,name)
 let detailed=false
 function visibleNames(group){
   if(!cert||detailed)return group.skills
   return group.skills.filter(name=>!detailNames.has(name)||selected.has(skillId(group.id,name)))
 }
 function destinations(id,name){
   const group=byId.get(legacyFallback.get(id)??id)
   const matches=(environment?resolveSkillNames(name,id):[name]).map(n=>catalog.get(keyOf(n)))
   return matches.every(Boolean)?matches:[{group,name}]
 }
 function destination(id,name){return destinations(id,name)[0]}
 function choose({group,name}){
   if(!group||!skillKey(name))return
   const item=register(group,name)
   selected.set(skillId(item.group.id,item.name),item)
 }
 for(const line of value.split(/\r?\n/)){
   const match=line.match(/^【([^】]+)】\s*(.*)$/)
   const id=match&&(byLabel.get(match[1])??(environment&&legacyGroups.get(match[1])))
   if(id&&(byId.has(id)||byId.has(legacyFallback.get(id)))){
     for(const name of match[2].split('、'))destinations(id,name.trim()).forEach(choose)
   }else{
     // Treat a plain line as a list only when every token is recognised.
     const items=line.replace(/^\s*・/,'').split(/[、,，]/).map(s=>s.trim()).filter(Boolean)
       .flatMap(name=>destinations('',name))
     if(items.length&&items.every(item=>item.group))items.forEach(choose)
     else notes.push(line)
   }
 }
 function add(id,text){
   const name=text.trim()
   if(!name||!byId.has(id))return noun+'名を入力してください。'
   if(blocked(name))return 'この資格は登録済みです。'
   if(cert&&(/[,，]/.test(name)||!identify(name)))return 'カンマを含めず、資格名を1件ずつ入力してください。'
   if(name.length>maxLength||/[、\u0000-\u001f\u007f]/.test(name))return '「、」や改行を含めず、'+maxLength+'文字以内で1件ずつ入力してください。'
   if(cert&&[...selected.values()].some(item=>keyOf(item.name)===keyOf(name)))return 'すでに選択されています。'
   const items=destinations(id,name)
   if(items.every(item=>selected.has(skillId(item.group.id,item.name))))return 'すでに選択されています。'
   items.forEach(choose)
   return ''
 }
 function results(id,term){
   const query=skillKey(term)
   return groups.filter(g=>query||g.id===id).map(g=>{
     const category=cert?g.label.split('（')[0]:g.label
     const all=!query||skillKey(category).includes(query)||skillKey(g.label)===query||
       (environment&&(groupKeywords[g.id]||'').split(' ').some(word=>skillKey(word)===query))
     const skills=(query?g.skills:visibleNames(g)).filter(name=>{
       if(all)return true
       if(environment)return matchesSkill(name,query)
       const hints=Object.hasOwn(keywordsMaster,name)?keywordsMaster[name]:''
       const text=skillKey(name+' '+hints)
       return term.trim().split(/\s+/).every(word=>text.includes(skillKey(word)))
     }).sort(skillOrder.compare)
     return {...g,skills}
   }).filter(g=>g.skills.length)
 }
 function selectedGroups(){
   return groups.map(group=>({
     group,names:group.skills.filter(name=>selected.has(skillId(group.id,name))).sort(skillOrder.compare)
   })).filter(entry=>entry.names.length)
 }
 function format(entries=selectedGroups()){
   const lines=entries.map(({group,names})=>'【'+group.label+'】'+names.join('、'))
   const note=notes.join('\n').trim()
   if(note)lines.push(note)
   return lines.join('\n')
 }
 function items(){
   return selectedGroups().flatMap(({group,names})=>names.map(name=>({
     categoryId:group.id,category:group.label,short:group.short,name
   })))
 }
 return {groups,selected,selectedGroups,add,results,format,destination,blocked,maxLength,items,visibleNames,
   setDetailed(value){detailed=!!value},hasNotes:notes.some(s=>s.trim()),
   toggle(id,name,checked){
     for(const target of destinations(id,name)){
       if(!target.group||blocked(target.name))continue
       if(checked)choose(target)
       else selected.delete(skillId(target.group.id,target.name))
     }
   }}
}

// Preserve unrelated free text, including whitespace and position of notes.
// Old sample lists and contiguous blocks produced by the picker are normalized.
export function orderedEnvironment(value){
 if(!value)return value
 const draft=skillDraft(value)
 if(!draft.selected.size)return value
 if(!draft.hasNotes)return draft.format()
 return value.replace(/^【[^】\n]+】[^\n]*(?:\n【[^】\n]+】[^\n]*)*/gm,block=>{
   const part=skillDraft(block)
   return part.hasNotes?block:part.format()
 })
}

// Browsers without field-sizing need to measure the actual wrapped text.
// Only changes in width trigger remeasurement, not our own height changes.
function bindCareerHeight(root){
 if(globalThis.CSS?.supports?.('field-sizing','content'))return ()=>{}
 const selector='[data-segment="careers"] textarea,[data-segment="trainingSchools"] textarea'
 const widths=new WeakMap()
 function fit(field){
   if(!field.clientWidth)return
   widths.set(field,field.clientWidth)
   field.style.height='0px'
   const border=field.offsetHeight-field.clientHeight
   field.style.height=(field.scrollHeight+border)+'px'
 }
 const observer=new ResizeObserver(entries=>{
   for(const {target} of entries)if(target.clientWidth!==widths.get(target))fit(target)
 })
 function refresh(){
   observer.disconnect()
   for(const field of root.querySelectorAll(selector)){
     fit(field)
     observer.observe(field)
   }
 }
 root.addEventListener('input',event=>{
   if(event.target.matches(selector))fit(event.target)
 })
 document.fonts?.ready.then(()=>{if(root.isConnected)refresh()})
 return refresh
}

// One toolbar button per form. Keep the actual row as the target across
// deletions and renumbering, and never use the same field for two employers.
export function careerSkillTargets(root){
 const fitCareers=bindCareerHeight(root)
 const select=root.querySelector('[data-skill-target]')
 const rows=()=>Array.from(root.querySelectorAll('[data-segment="careers"]'))
 const company=row=>row.querySelector('[name$="-company"]').value.trim()
 let active
 function refresh(targetRow){
   const list=rows()
   if(targetRow)active=targetRow
   if(!list.includes(active))active=list[0]
   select.replaceChildren(...list.map((row,i)=>{
     const project=row.querySelector('[data-project-select]')?.selectedOptions?.[0]?.text
     const label='職務経歴 '+(i+1)+(company(row)?'　'+company(row):'')+(project?' ／ '+project:'')
     return new Option(label,String(i),false,active===row)
   }))
   select.parentElement.hidden=list.length<2
   fitCareers()
 }
 select.onchange=()=>{active=rows()[select.selectedIndex]}
 root.addEventListener('focusin',event=>{
   const row=event.target.closest('[data-segment="careers"]')
   if(row&&row!==active){
     active=row
     select.selectedIndex=rows().indexOf(row)
   }
 })
 root.addEventListener('input',event=>{
   if(event.target.matches('[data-segment="careers"] [name$="-company"]'))refresh()
 })
 // The two row buttons target their own sheet, even after reordering.
 root.addEventListener('click',event=>{
   const button=event.target.closest('[data-career-picker]')
   if(!button)return
   const row=button.closest('[data-segment="careers"]')
   if(!row)return
   active=row
   refresh()
   const kind=button.dataset.careerPicker
   const field=row.querySelector('textarea[name$="-'+kind+'"]')
   const target=select.options[select.selectedIndex].text
   if(kind==='phase')openPhasePicker(field,target)
   if(kind==='style')openSkillPicker(row.querySelector('[name$="-environment"]'),skillMaster,target,true)
 })
 refresh()
 return {refresh,open(){
   refresh()
   if(!active)return
   const target=select.selectedOptions[0].text
   openSkillPicker(active.querySelector('[name$="-environment"]'),skillMaster,target)
 }}
}

export function openSkillPicker(field,master=skillMaster,target='',showStyles=false){
 const styleField=field.closest('[data-segment="careers"]')?.querySelector('textarea[name$="-style"]')
 return openSelection('environment',{field,master,target,styleField,showStyles})
}

// One dialog, two independent drafts. Never feed method or project labels
// into the skill vocabulary, even when a custom name exists in both.
export function careerEnvironmentDraft(environment,style,master=skillMaster){
 const skills=skillDraft(environment,master)
 const styles=selectionDraft('style',style)
 const groups=[...styles.groups,...skills.groups]
 const owner=id=>styles.groups.some(g=>g.id===id)?styles:skills
 const selected={
   get size(){return skills.selected.size+styles.selected.size},
   has:key=>skills.selected.has(key)||styles.selected.has(key),
   clear(){skills.selected.clear();styles.selected.clear()}
 }
 return {groups,skills,styles,owner,selected,hasNotes:skills.hasNotes||styles.hasNotes,
   maxLength:skills.maxLength,blocked:()=>false,
   selectedGroups:()=>[...styles.selectedGroups(),...skills.selectedGroups()],
   visibleNames:g=>owner(g.id).visibleNames(g),
   results:(id,query)=>skillKey(query)?[...styles.results(id,query),...skills.results(id,query)]:owner(id).results(id,query),
   toggle:(id,name,checked)=>owner(id).toggle(id,name,checked),
   add:(id,name)=>owner(id).add(id,name),destination:(id,name)=>owner(id).destination(id,name)}
}
export const openPhasePicker=(field,target='')=>openSelection('phase',{field,target})
export const openQualificationPicker=options=>openSelection('qualification',options)

export function openSelection(kind,{field,target='',master,held=[],identify=skillKey,onPick,onSelect,value='',styleField,showStyles=false}={}){
 const combined=kind==='environment'&&!!styleField
 const {title,noun,examples,master:defaults}=pickerTypes[kind]
 const draft=combined?careerEnvironmentDraft(field.value,styleField.value,master):skillDraft(field?.value??value,master??defaults,{kind,held,identify})
 const outputs=combined?[[field,kind,draft.skills],[styleField,'style',draft.styles]]:[[field,kind,draft]]
 const searchTitle=kind==='phase'?'全工程から検索':'全カテゴリから検索'
 const confirmText=onPick?'登録内容を確認':kind==='qualification'?'＋ 保有資格に反映（決定）':'＋ 職歴に反映（決定）'
 const {selected,groups}=draft
 let active=combined&&!showStyles?draft.skills.groups[0].id:groups[0].id
 const dialog=document.createElement('dialog')
 dialog.className='cs-picker'
 dialog.dataset.picker=kind
 dialog.setAttribute('aria-labelledby','cs-heading')
 dialog.innerHTML=`
 <header class="cs-head">
   <div class="cs-title"><h2 id="cs-heading">${title}</h2>
     <button type="button" data-action="close" aria-label="閉じる">×</button></div>
   ${target?`<div class="cs-target">反映先　${escape(target)}</div>`:''}
   <label class="cs-search">
     <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
     <input type="search" aria-label="${searchTitle}" placeholder="${searchTitle}（例：${combined?'Python、AWS、スクラム、受託開発':examples}）" autocomplete="off" autofocus>
     <button type="button" data-action="clear" aria-label="検索をクリア" hidden>×</button>
   </label>
 </header>
 <div class="cs-workspace">
   <div class="cs-tabs" role="tablist" aria-orientation="vertical" aria-label="${noun}のカテゴリ">
   ${groups.map(g=>`${combined&&g===groups[0]?'<div class="cs-tab-family" role="presentation">開発手法・案件スタイル</div>':combined&&g===draft.skills.groups[0]?'<div class="cs-tab-family" role="presentation">開発・運用環境</div>':''}<button type="button" role="tab" id="cs-tab-${g.id}" aria-controls="cs-results" data-tab="${g.id}"><span>${escape(g.label)}</span><span class="cs-count" aria-hidden="true"></span></button>`).join('')}
   </div>
 <section class="cs-body">
   <div class="cs-summary"><strong id="cs-category-title" aria-live="polite" aria-atomic="true"></strong>
     <button type="button" class="cs-link" data-action="custom" aria-expanded="false" aria-controls="cs-custom">＋ カスタム${noun}を追加</button>
   </div>
   ${kind==='qualification'?'<label class="cs-detail-toggle"><input type="checkbox" data-details> 級・製品別の資格も表示</label>':''}
   <form id="cs-custom"  class="cs-custom" hidden>
     <select aria-label="追加先のカテゴリ">${groups.map(g=>`<option value="${g.id}">${escape(g.label)}</option>`).join('')}</select>
     <input aria-label="カスタム${noun}名" autocomplete="off" maxlength="${draft.maxLength}" placeholder="${noun}名を自由入力">
     <button type="submit" class="cs-primary">追加</button>
     <span role="alert" hidden></span>
   </form>
   <div id="cs-results" tabindex="0"></div>
 </section>
 </div>
 <div class="cs-selection">
   <div class="cs-caption">選択済み<span data-note hidden>手入力のメモは残ります</span></div>
   <div class="cs-tags" role="group" aria-label="選択済み${noun}"></div>
   <div class="cs-error" role="alert" hidden></div>
 </div>
 <footer class="cs-actions">
   <button type="button" data-action="reset" class="cs-link">リセット（すべて解除）</button>
   <span role="status">選択中 <b>0</b> 件</span>
   <button type="button" data-action="close" class="cs-cancel">キャンセル</button>
   <button type="button" data-action="confirm" class="cs-primary">${confirmText}</button>
 </footer>`
 const $=selector=>dialog.querySelector(selector)
 const search=$('input[type=search]'),results=$('#cs-results')
 const custom=$('.cs-custom'),category=$('.cs-custom select'),entry=$('.cs-custom input')
 const tags=$('.cs-tags'),error=$('.cs-error'),warning=$('.cs-custom [role=alert]')
 const details=$('[data-details]')
 if(details)details.onchange=()=>{draft.setDetailed(details.checked);refresh()}
 const tabs=Array.from(dialog.querySelectorAll('[role=tab]'))
 $('[data-note]').hidden=!draft.hasNotes
 function showCustom(open){
   custom.hidden=!open
   warning.hidden=true
   $('[data-action=custom]').setAttribute('aria-expanded',String(open))
   if(open){
     category.value=active
     entry.value=search.value.trim().slice(0,draft.maxLength)
     entry.focus()
     entry.select()
   }
 }
 function showSelected(reveal){
   const entries=draft.selectedGroups()
   tags.innerHTML=entries.map(({group,names})=>names.map(name=>`<button type="button" data-group="${group.id}" data-remove="${escape(name)}" aria-label="${escape(group.label)}の${escape(name)}を解除"><span title="${escape(group.label)}">[${escape(group.short)}]</span> ${escape(name)} <b aria-hidden="true">×</b></button>`).join('')).join('')||`<span>${noun}を選ぶとここに表示されます。</span>`
   if(reveal)Array.from(tags.children).find(tag=>skillId(tag.dataset.group,tag.dataset.remove)===reveal)?.scrollIntoView({block:'nearest'})
   $('.cs-actions b').textContent=selected.size
   $('[data-action=reset]').disabled=!selected.size
   const tooLong=outputs.find(([el,,part])=>el?.maxLength>0&&part.format().length>el.maxLength)
   const overLimit=onPick&&held.length+selected.size>80
   error.hidden=!tooLong&&!overLimit
   error.textContent=tooLong?`${tooLong[1]==='style'?'開発手法・案件スタイル':'記入欄'}の上限は${tooLong[0].maxLength}文字です。選択数を減らしてください。`:
     overLimit?`保有資格は80件まで登録できます。追加できるのはあと${Math.max(0,80-held.length)}件です。`:''
   $('[data-action=confirm]').disabled=Boolean(tooLong||overLimit||(onPick&&!selected.size))
 }
 function refresh(){
   if(combined){
     const label=draft.owner(active)===draft.styles?'項目':'スキル'
     $('[data-action=custom]').textContent='＋ カスタム'+label+'を追加'
     entry.placeholder=label+'名を自由入力'
     entry.setAttribute('aria-label','カスタム'+label+'名')
   }
   const filtering=!!skillKey(search.value)
   const matches=draft.results(active,search.value)
   const total=matches.reduce((n,g)=>n+g.skills.length,0)
   for(const tab of tabs){
     const group=groups.find(g=>g.id===tab.dataset.tab)
     const count=filtering?(matches.find(m=>m.id===group.id)?.skills.length??0):draft.visibleNames(group).length
     tab.querySelector('.cs-count').textContent=count
     tab.setAttribute('aria-description',count+'件')
     const current=group.id===active
     tab.setAttribute('aria-selected',String(current&&!filtering))
     tab.tabIndex=current?0:-1
   }
   $('[data-action=clear]').hidden=!search.value
   $('.cs-summary strong').textContent=(filtering?'全カテゴリの検索結果':groups.find(g=>g.id===active).label)+'　'+total+'件'
   results.setAttribute('role',filtering?'region':'tabpanel')
   results.setAttribute('aria-labelledby',filtering?'cs-category-title':'cs-tab-'+active)
   results.innerHTML=matches.map(g=>`<section aria-label="${escape(g.label)}">
     ${filtering?`<h3>${escape(g.label)}</h3>`:''}
     <div class="cs-grid">${g.skills.map(name=>`<label><input type="checkbox" data-group="${g.id}" value="${escape(name)}"${draft.blocked(name)?' disabled':selected.has(skillId(g.id,name))?' checked':''}><span>${escape(name)}${draft.blocked(name)?'<small class="cs-held">登録済み</small>':''}${filtering?`<small class="cs-category" aria-hidden="true">${escape(g.label)}</small>`:''}</span></label>`).join('')}</div>
   </section>`).join('')||`<p class="cs-empty">該当する${noun}はありません。「カスタム${noun}を追加」から登録できます。</p>`
   results.scrollTop=0
 }
 function selectTab(tab){
   active=tab.dataset.tab
   search.value=''
   category.value=active
   refresh()
   tab.focus({preventScroll:true})
   tab.scrollIntoView({block:'nearest'})
   // Keep the title visible in short landscape viewports as well.
   $('.cs-summary').scrollIntoView({block:'nearest'})
 }
 $('.cs-tabs').onkeydown=e=>{
   const i=tabs.indexOf(e.target)
   if(i<0)return
   const move={ArrowDown:1,ArrowUp:-1,ArrowRight:1,ArrowLeft:-1,Home:-i,End:tabs.length-i-1}[e.key]
   if(move==null)return
   e.preventDefault()
   selectTab(tabs[(i+move+tabs.length)%tabs.length])
 }
 search.oninput=refresh
 results.onchange=e=>{
   const box=e.target
   draft.toggle(box.dataset.group,box.value,box.checked)
   if(details&&detailNames.has(box.value)&&box.checked)details.checked=true
   if(details?.checked)draft.setDetailed(true)
   if(details&&!details.checked&&detailNames.has(box.value)&&!skillKey(search.value)){
     refresh()
     search.focus()
   }
   showSelected(box.checked?skillId(box.dataset.group,box.value):null)
 }
 custom.onsubmit=e=>{
   e.preventDefault()
   const message=draft.add(category.value,entry.value)
   warning.textContent=message
   warning.hidden=!message
   if(message){entry.focus();return}
   const added=draft.destination(category.value,entry.value.trim())
   active=added.group.id
   if(details&&detailNames.has(added.name)){details.checked=true;draft.setDetailed(true)}
   showCustom(false)
   search.value=''
   refresh()
   showSelected(skillId(active,added.name))
   tabs.find(tab=>tab.dataset.tab===active)?.scrollIntoView({block:'nearest'})
   $('[data-action=custom]').focus()
 }
 dialog.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.dataset.tab)return selectTab(b)
   if(b.dataset.remove){
     const index=Array.from(tags.children).indexOf(b)
     draft.toggle(b.dataset.group,b.dataset.remove,false)
     for(const box of results.querySelectorAll('input')){
       if(box.dataset.group===b.dataset.group&&box.value===b.dataset.remove)box.checked=false
     }
     showSelected()
     if(details&&!details.checked&&detailNames.has(b.dataset.remove))refresh()
     const next=tags.querySelectorAll('button')
     ;(next[index]||next[index-1]||search).focus()
     return
   }
   switch(b.dataset.action){
     case 'clear':search.value='';refresh();search.focus();break
     case 'custom':showCustom(custom.hidden);break
     case 'reset':
       selected.clear()
       if(details&&!details.checked)refresh()
       for(const input of results.querySelectorAll('input'))input.checked=false
       showSelected()
       search.focus()
       break
     case 'close':dialog.close();break
     case 'confirm':{
       dialog.close()
       // Commit both values before notifying form listeners. Closing with
       // Escape, the close control or Cancel never touches the saved fields.
       if(combined){
         const changes=outputs.map(([el,type,part])=>({el,type,part,next:part.format()})).filter(x=>x.next!==x.el.value)
         for(const {el,next} of changes)el.value=next
         for(const {el,type,part} of changes){
           el.dispatchEvent(new Event('input',{bubbles:true}))
           el.dispatchEvent(new Event('change',{bubbles:true}))
           notifySelection(el,type,part.items())
         }
         const focus=changes.length===1?changes[0].el:showStyles?styleField:field
         focus.focus({preventScroll:true})
         focus.scrollIntoView({block:focus.offsetHeight>window.innerHeight*.7?'start':'center',inline:'nearest'})
         break
       }
       const items=draft.items()
       onSelect?.(items)
       if(onPick){
         onPick(items.map(item=>item.name))
         return
       }
       if(!field)break
       const next=draft.format()
       if(field.value!==next){
         field.value=next
         field.dispatchEvent(new Event('input',{bubbles:true}))
         field.dispatchEvent(new Event('change',{bubbles:true}))
       }
       notifySelection(field,kind,items)
       field.focus({preventScroll:true})
       field.scrollIntoView({block:field.offsetHeight>window.innerHeight*.7?'start':'center',inline:'nearest'})
       break
     }
   }
 }
 dialog.onclose=()=>dialog.remove()
 refresh()
 showSelected()
 document.body.append(dialog)
 dialog.showModal()
 tabs.find(tab=>tab.dataset.tab===active)?.scrollIntoView({block:'nearest'})
 return dialog
}

function notifySelection(field,kind,items){
 field.dispatchEvent(new CustomEvent('career-selection',{bubbles:true,detail:{kind,items}}))
}
export function selectionValues(kind,text){
 return selectionDraft(kind,text).items()
}
