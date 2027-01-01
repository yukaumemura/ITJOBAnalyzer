import {catalogTable} from './license-picker.js'
import {checkedOn} from './license-catalog.js'
import {lettersBar,sourceNote} from './language-ui.js'
import {exactLanguages} from './programming-languages.js'
import {certificateSections,certificateEntry,findCertificates,certificateControls,matchesCertificate} from './credential-catalog.js'
import {skillEntry,sections as skillSections,findSkillGroups,skillById,matchSkillOption} from './skill-catalog.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'

const compact=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'')
const allLabel='すべてのジャンル'


// Browsing and typing never change the current page until the modal is applied.
export const createSkillPicker=()=>catalogPicker(false)
export const createCertificatePicker=()=>catalogPicker(true)
function catalogPicker(cert){
  const entriesById=cert?certificateEntry:skillEntry,sections=cert?certificateSections:skillSections
  const label=cert?'ライセンス':'スキル',field=cert?'certIds':'skillIds',prefix=cert?'cert':'skill'
  const termName=prefix+'Term',genreName=prefix+'Genre'
  const countBy=(ids,group)=>ids.filter(id=>entriesById.get(id)?.kind===group.key).length
  let letter='',term='',active=cert?'':'language',auto=false
  const groups=()=>cert?findCertificates(term):findSkillGroups(term)
  const head=name=>{
    const initial=name.normalize('NFKC').replace(/^[.]/,'').charAt(0).toUpperCase()
    return /^[A-Z]$/.test(initial)?initial:/^\d$/.test(initial)?'0〜9':'日本語・その他'
  }
  const subjects=e=>cert?[e.subject].filter(Boolean):e.languageIds?.map(id=>skillById[id].name)||[]
  const grouped=()=>['framework','codeExam','spokenExam'].includes(active)
  let within='',sub='',order='no'
  const clearLocal=()=>{sub='';within=''}
  const matches=(entry)=>!within||(cert?matchesCertificate(entry,within):matchSkillOption(entry,within))
  const visible=()=>groups().filter(g=>!active||active===g.key).map(g=>{
    if(g.key==='language')return letter?{...g,entries:g.entries.filter(x=>x.letter===letter)}:g
    if(!active||(!within&&!sub))return g
    return {...g,entries:g.entries.filter(e=>matches(e)&&(!sub||(grouped()?subjects(e).includes(sub):head(e.name)===sub)))}
  })
  function tools(){
    if(!active||active==='language')return ''
    const group=groups().find(g=>g.key===active)
    if(!group)return ''
    const byLang=grouped()
    const label=byLang?(cert?'試験の言語':'対応言語'):'頭文字'
    const options=[...new Set(group.entries.flatMap(e=>byLang?subjects(e):[head(e.name)]))].sort((a,b)=>a.localeCompare(b,'ja'))
    const narrowing=options.length>1?`<label class="cat-filter"><select name="catFacet" aria-label="${label}で絞り込み"><option value="">${byLang?'全言語':'頭文字すべて'}</option>${options.map(v=>`<option value="${h(v)}" ${v===sub?'selected':''}>${h(v)}</option>`).join('')}</select>${I('chevron-down',16)}</label>`:''
    return `<div class="cat-tools"><label class="jf-key">${I('search',16)}<input type="search" name="catWithin" aria-label="${h(group.title)}内を検索" value="${h(within)}" placeholder="このジャンル内を検索" maxlength="80" autocomplete="off"></label>${narrowing}</div>`
  }
  function narrow(form,d,el){
    if(el.name==='licenseOrder')order=el.value
    else if(el.name==='catWithin')within=el.value
    else sub=el.value
    const list=form.querySelector('.jf-skillresults')
    list.innerHTML=resultList(d)
    list.scrollTop=0
  }
  function reset(d){
    clearLocal()
    letter='';term='';order='no'
    active=entriesById.get(d[field].at(-1))?.kind||(cert?'':'language')
    auto=false
  }
  function search(text){
    clearLocal()
    letter='';term=text
    active=''
    auto=!!term.trim()
  }
  function resolve(result){
    if(result.error||!auto||!term.trim()||result.draft[field].length)return result
    const entries=visible().flatMap(g=>g.entries)
    const langs=cert?[]:exactLanguages(term)
    const item=(langs.length===1?langs[0]:null)||entries.find(e=>compact(e.name)===compact(term))||(entries.length===1?entries[0]:null)
    if(!item)return {...result,error:entries.length?label+'を候補から選んでください。':'該当する'+label+'がありません。'}
    return {draft:{...result.draft,[field]:[item.id],...(cert&&result.draft.need==='free'?{need:''}:{})},error:''}
  }
  function menu(d){
    const option=(key,title,icon,n)=>`<button type="button" data-genre="${key}" aria-pressed="${key===active}">
        ${I(icon,17)}<span>${h(title)}</span>${n?`<b>${n}</b>`:''}</button>`
    const hits=new Map(groups().map(g=>[g.key,g]))
    return option('',cert?'すべての分野':allLabel,'layers',d[field].length)+sections.map(([title,keys])=>{
      const found=keys.map(([key])=>hits.get(key)).filter(Boolean)
      if(!found.length)return ''
      return `<div class="jf-section-name">${h(title)}</div>`+found.map(g=>option(g.key,g.title,g.icon,countBy(d[field],g))).join('')
    }).join('')
  }
  function mobileOptions(d){
    const selected=new Map(d[field].map(id=>[id,entriesById.get(id)]))
    return `<option value="">${cert?'すべての分野':allLabel}</option>`+sections.map(([label,items])=>
      `<optgroup label="${h(label)}">${items.map(([key,title])=>{
        const n=[...selected.values()].filter(item=>item?.kind===key).length
        return `<option value="${key}" ${key===active?'selected':''}>${h(title)}${n?'（'+n+'）':''}</option>`
      }).join('')}</optgroup>`).join('')
  }
  function resultList(d){
    const suggestion=resolve({draft:d,error:''}).draft
    const implied=suggestion===d?'':suggestion[field][0]
    const sections=visible()
    if(!sections.length)return `<div class="jf-notfound">${I('search',23)}<strong>一致する${label}がありません</strong><p>ジャンル名か${label}名の一部でお試しください。</p><button type="button" class="textBtn" data-genre="">検索をクリア</button></div>`
    const feedback=implied?'<p class="jf-suggestion" role="status">入力した「'+h(entriesById.get(implied).name)+'」でそのまま検索できます。</p>':''
    return feedback+sections.map(({key,title,icon,entries})=>{
      const all=entries.length>0&&entries.every(e=>d[field].includes(e.id))
      return `<section class="jf-skillgroup" aria-label="${h(title)}">
        <div class="jf-skillheading"><h3>${I(icon,19)}${h(title)}<small role="status">${entries.length}種類</small></h3>
        <button type="button" class="textBtn" data-genre-all="${key}" ${entries.length?'':'disabled'}>${all?'選択を解除':letter&&key==='language'?letter+'をすべて選択':(within||sub||term)?'表示中をすべて選択':'すべて選択'}</button></div>
        ${!cert&&key==='language'&&!term?lettersBar(letter,'data-prog-letter',d[field]):''}
        ${key==='spokenExam'&&!cert?'<p class="cat-note">求人票に記載された語学試験を選びます。業務で使う言語や会話レベルは「語学」タブで指定できます。</p>':''}
        ${entries.length?'':'<div class="jf-notfound"><strong>一致する候補がありません</strong><button class="textBtn" type="button" data-reset-narrow>ジャンル内の絞り込みを解除</button></div>'}
        ${cert?(entries.length?catalogTable([...entries].sort((a,b)=>order==='easy'?a.stars-b.stars:order==='hard'?b.stars-a.stars:order==='title'?a.full.localeCompare(b.full,'ja'):a.no-b.no),new Set(),new Set(d.certIds),false,true):''):`<div class="jf-skilloptions">${entries.map(entry=>{
          const {id,name}=entry
          const caption=subjects(entry).join('・')
          const checked=d[field].includes(id)
          const logo=!cert&&skillById[id]?`<img src="./assets/tech/${skillById[id].icon}.svg" width="21" height="21" alt="">`:''
          return `<label class="jf-skillitem${checked?' picked':implied===id?' suggested':''}">
            <input type="checkbox" name="${field}" value="${h(id)}" aria-label="${h(name)}" ${checked?'checked':''}>${logo}<span>${h(name)}${caption?`<small>${h(caption)}</small>`:''}</span></label>`
        }).join('')}</div>`}
        ${!cert&&key==='language'?sourceNote():''}
      </section>`
    }).join('')
  }
  function panel(d){
    return `<div class="jf-geo jf-skills${cert?' jf-licenses':''}">
      <div class="jf-skillnav"><label class="jf-key">${I('search',17)}<input type="search" name="${termName}" maxlength="70" aria-label="ジャンル・${label}を検索" placeholder="${cert?'名称・略称・実施機関':'ジャンル・スキルを検索'}" value="${h(term)}" autocomplete="off"></label>
        <label class="jf-genre-mobile"><span>ジャンル</span><select name="${genreName}" aria-label="${label}のジャンル">${mobileOptions(d)}</select>${I('chevron-down',16)}</label>
        <div class="jf-regions" role="group" aria-label="${cert?label:'ITスキル'}のジャンル">${menu(d)}</div></div>
      <div class="jf-skillbody">
        ${cert?certificateControls(d,I):'<p class="jf-hint">同じジャンルではいずれか、異なるジャンルではすべてに一致する求人を表示します。</p>'}
        <div class="cat-filters">${tools()}</div><div class="jf-skillresults${cert?' lic-scroll':''}">${resultList(d)}</div>
        ${cert?`<div class="jf-lic-foot"><span>★は独自評価。<span class="lic-when">料金は${checkedOn}時点の例です。</span>実施機関名から公式サイトを開けます。</span><select name="licenseOrder" aria-label="ライセンスの並び順">${[['no','分野・番号順'],['title','分野・名前順'],['easy','難易度が低い順'],['hard','難易度が高い順']].map(([k,v])=>`<option value="${k}" ${k===order?'selected':''}>${v}</option>`).join('')}</select></div>`:''}
      </div></div>`
  }
  function refresh(form,d,keep=false){
    const nav=form.querySelector('.jf-skillnav .jf-regions')
    if(!nav||!form.elements[termName])return
    const list=form.querySelector('.jf-skillresults')
    const oldFocus=document.activeElement
    const top=keep?list.scrollTop:0
    const button=oldFocus?.dataset.genreAll
    const alpha=oldFocus?.dataset.progLetter
    const option=oldFocus?.name===field?oldFocus.value:''
    const current=form.elements[termName]
    if(current.value!==term)current.value=term
    const oldTop=nav.scrollTop
    if(cert){
      const controls=form.querySelector('.jf-cert-rule')
      const focusName=controls.contains(oldFocus)?oldFocus.name:null
      controls.outerHTML=certificateControls(d,I)
      if(focusName)form.elements[focusName].focus({preventScroll:true})
    }
    nav.innerHTML=menu(d)
    form.elements[genreName].innerHTML=mobileOptions(d)
    form.querySelector('.cat-filters').innerHTML=tools()
    list.innerHTML=resultList(d)
    if(alpha!=null)list.querySelector('[data-prog-letter="'+alpha+'"]')?.focus({preventScroll:true})
    if(option)Array.from(list.querySelectorAll('input')).find(el=>el.value===option)?.focus({preventScroll:true})
    if(button)list.querySelector('[data-genre-all="'+button+'"]')?.focus({preventScroll:true})
    list.scrollTop=top
    nav.scrollTop=oldFocus===current?0:oldTop
    if(alpha!=null){list.scrollTop=0;return}
    if(!keep){
      const selected=nav.querySelector('[aria-pressed=true]')
      selected?.scrollIntoView({block:'nearest',inline:'nearest'})
      if(oldFocus!==current&&oldFocus!==form.elements[genreName])selected?.focus({preventScroll:true})
    }
  }
  function change(d,el){
    if(cert&&['need','certAll'].includes(el.name)&&auto&&el.value!=='free'){
      const match=resolve({draft:d,error:''})
      if(!match.error)Object.assign(d,match.draft)
      else{
        if(el.name==='need')d.need=el.value
        else d.certAll=el.checked
        return
      }
    }
    auto=false
    const a=el.dataset
    if('resetNarrow' in a){clearLocal();return}
    if('genre' in a||el.name===genreName)clearLocal()
    if(a.progLetter!==undefined){letter=a.progLetter;active='language';term='';return}
    if(cert&&el.name==='need'){
      d.need=el.value
      if(d.need==='free'){d.certIds=[];d.certAll=false;term=''}
    }else if(cert&&el.name==='certAll'){
      d.certAll=el.checked
    }else if(el.name===genreName){
      letter='';active=el.value
      term=''
    }else if('genre' in a){
      letter='';active=a.genre
      term=''
    }else if('genreAll' in a){
      const ids=visible().find(g=>g.key===a.genreAll).entries.map(e=>e.id)
      const all=ids.every(id=>d[field].includes(id))
      d[field]=d[field].filter(id=>!ids.includes(id))
      if(!all)d[field].push(...ids)
    }else{
      const id=a.unpickSkill||a.unpickCert||el.value
      d[field]=d[field].filter(v=>v!==id)
      if(el.checked)d[field].push(id)
    }
    if(cert&&d.certIds.length&&d.need==='free')d.need=''
    if(cert&&!d.certIds.length&&el.name!=='certAll')d.certAll=false
  }
  return {reset,search,panel,change,refresh,resolve,field,narrow}
}
