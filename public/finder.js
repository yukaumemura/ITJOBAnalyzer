import {openCompanyPicker} from './company-picker.js'
import {companyRows} from './company-results.js'
import {companyDescription,withoutCompanies} from './company-selection.js'
import {getCompanyListings} from './company-source.js'
import {profileDirectory} from './stock-markets.js'
import {renderPlaces} from './workplace-picker.js'
import {workplaceIndex,countPlaces,togglePlace} from './workplaces.js'
import {toyota,isToyotaTown} from './toyota-towns.js'
import {jobCity} from './wards.js'
import {topics,advancedPanel,changeAdvanced,mainPhases}  from './advanced.js'
import {asiaPage,asiaPanel,asiaList,firstArea,syncAsia} from './asia-picker.js'
import {setLanguages} from './asia.js'
import {languageGroups,spokenNames,levels,situations,spokenText,hasSpoken} from './spoken.js'
import {certificateEntry,needLabels} from './credential-catalog.js'
import {attributes,credential} from './job-facts.js'
import {createSkillPicker,createCertificatePicker} from './skill-picker.js'
import {skillEntry,labelsFor} from './skill-catalog.js'
import {roles,contracts,workstyles,endOf,fmt,snapshot,filterBase,dateAt} from './model.js'
import {regions,regionOf,issue,typedCriteria,preferences,decades,groupKeys,draftOf,filtersOf,descriptions,conditions,teamBands,teamAges} from './finder-model.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'

const tabs={
  place:['勤務地','map-pin','全国の都道府県・市区町村'],role:['職種','briefcase-business','すべての職種'],
  people:['年齢・年代','users','年齢指定なし'],work:['雇用条件','list-checks','雇用形態・働き方'],
  pay:['年収','wallet','年収指定なし'],other:['スキル','code-xml','すべてのスキル'],
  certificates:['ライセンス','badge-check','すべてのライセンス'],
  speech:['語学','globe','業務で使う言語・レベル'],
  advanced:['詳細条件','sliders-horizontal','開発工程・残業・通勤など']
}
const simple=s=>s.normalize('NFKC').trim().toLowerCase()
const summary=arr=>arr.length>2?arr.slice(0,2).join('、')+' ほか'+(arr.length-2)+'件':arr.join('、')
const keyword=d=>`<label class="jf-key">${I('search',18)}<input type="search" name="q" aria-label="キーワード" maxlength="90" value="${h(d.q)}" placeholder="${d.entry?'仕事内容・拠点名・スキル':'職種・企業名・拠点・ツール'}"></label>`
const check=(field,id,label,checked)=>`<label class="jf-check"><input type="checkbox" name="${field}" value="${h(id)}" ${checked?'checked':''}><span>${h(label)}</span></label>`
const checks=(d,key,list)=>`<div class="jf-options">${list.map(v=>{const [id,name]=Array.isArray(v)?v:[v,v];return check(key,id,name,d[key].includes(id))}).join('')}</div>`
const input=(name,label,value,holder,unit)=>`<label class="jf-n"><span>${label}</span><span><input class="form-control" name="${name}" value="${h(value)}" type="text" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="${holder}">${unit}</span></label>`
const select=(name,label,value,options)=>`<label class="jf-select">${label}<select name="${name}" class="form-select"><option value="">指定なし</option>${options.map(v=>`<option value="${h(v.id||v)}" ${value===(v.id||v)?'selected':''}>${h(v.name||v)}</option>`).join('')}</select></label>`
const hint=t=>`<p class="jf-hint">${h(t)}</p>`
const checkArray=(d,el)=>{const {name,value,checked}=el;d[name]=d[name].filter(v=>v!==value);if(checked)d[name].push(value)}
const cityIds=data=>new Set(data.cities.map(c=>c.id))
const resetButton=`<button type="button" class="jf-reset" data-jf="reset">${I('rotate-ccw',15)}リセット</button>`
export function mountRail(node,body,responsive,classes='',reset=resetButton){
    const drawer=responsive?`<button type="button" class="jf-launch" aria-haspopup="dialog" aria-controls="jf-sheet">${I('sliders-horizontal',17)}検索条件${I('chevron-right',16)}</button>
      <dialog class="jf-sheet" id="jf-sheet" aria-label="求人検索条件"></dialog>`:''
    node.innerHTML=`${drawer}<aside class="jf bs17 card ${responsive?'jf-listing':''} ${classes}" aria-label="求人検索">
      <form class="jf-form" role="search">
        <div class="jf-head"><h2>${I('sliders-horizontal',19)}検索条件</h2>${reset}${responsive?`<button type="button" class="jf-dismiss" aria-label="検索条件を閉じる">${I('x',20)}</button>`:''}</div>
        ${body}
      </form></aside>`
    const form=node.querySelector('form')
    if(responsive){
      const aside=node.querySelector('aside'),sheet=node.querySelector('.jf-sheet')
      const launch=node.querySelector('.jf-launch')
      const close=()=>{if(sheet.open)sheet.close()}
      launch.onclick=()=>{
        sheet.append(aside)
        sheet.showModal()
        aside.scrollTop=0
        aside.querySelector('.jf-dismiss').focus({preventScroll:true})
      }
      aside.querySelector('.jf-dismiss').onclick=close
      sheet.onclick=e=>{if(e.target===sheet)close()}
      const resize=()=>{if(window.innerWidth>980)close()}
      sheet.onclose=()=>{
        if(sheet.isConnected&&!sheet.open)node.append(aside)
        window.removeEventListener('resize',resize)
      }
      launch.addEventListener('click',()=>window.addEventListener('resize',resize))
    }
    form.onsubmit=e=>e.preventDefault()
    return form
}

const filterLabel=(key,values)=>{
  const [title,icon,empty]=tabs[key],text=summary(values[key])
  return `${I(icon,18)}<span><strong>${title}</strong><small class="${text?'chosen':''}">${h(text||empty)}</small></span>${I('chevron-right',16)}`
}
export function expertiseRows(data,filters){
  const values=descriptions(data,draftOf(filters))
  return ['other','certificates','speech','advanced'].map(k=>`<button type="button" class="jf-row" data-st="expertise" data-val="${k}" aria-haspopup="dialog">${filterLabel(k,values)}</button>`).join('')
}
export function createFinder(data,modal,apply,enrich){
  const available=cityIds(data)
  const area=id=>data.areas.find(a=>+a.id===+id)
  let placeCounts=new Map()
  const picker=createSkillPicker(),certPicker=createCertificatePicker()
  const activePicker=()=>group==='certificates'?certPicker:picker
  const resetPickers=()=>{picker.reset(d);certPicker.reset(d)}
  let topic=0,month,day,all,d,view,root,listing,entry,result,report,insight,recount,group='place',region=-1,roleTerm='',languagePage=0,languageTerm='',asiaRegion=0
  const dialog=document.querySelector('#dialog')
  const inside=s=>dialog.querySelector(s)
  const resolve=()=>activePicker().resolve(typedCriteria(data,roles,d,'',roleTerm))
  const quick=()=>Object.entries(preferences).filter(([key])=>!entry||key!=='novice')
  const blank=()=>{
    const empty=draftOf({})
    if(entry)empty.entry=entry.initial(empty,true)
    return empty
  }
  const submit=(target=report?view:'jobs')=>{
    const {draft,error}=dialog.open?resolve():{draft:d,error:issue(d)}
    if(error)return
    insight?.commit?.()
    if(dialog.open)dialog.close()
    root.querySelector('.jf-sheet[open]')?.close()
    apply(filtersOf(draft,available),target,draft.entry)
  }
  function matches(draft){
    const f=filtersOf(draft,available)
    if(listing)return listing.search(all,day,f,draft.entry).matches
    const rows=snapshot(filterBase({...data,postings:all},f,month),day,f)
    return insight?(insight.preview||insight.matching)(rows):rows
  }
  function count(draft=d,byPlace=false){
    const rows=matches(draft)
    return byPlace?countPlaces(rows):rows.length
  }
  async function openCompanies(adding=[]){
    const current=root.querySelector('.jf-form'),original=d
    if(!current||dialog.open)return
    const trigger=current.querySelector('[data-jf="company"]')
    if(trigger?.getAttribute('aria-busy')==='true')return
    trigger?.setAttribute('aria-busy','true')
    let warning=false
    const profiles=await getCompanyListings().catch(()=>{warning=true;return []})
    trigger?.removeAttribute('aria-busy')
    if(!current.isConnected||dialog.open||original!==d)return
    const directory=profileDirectory(data.companies,profiles)
    const posts=matches(withoutCompanies(d))
    openCompanyPicker({view,modal,warning,rows:companyRows(data,posts,enrich,directory),
      selected:d.company,scope:adding.length?{explicit:true,ids:adding}:d.companyScope,apply(selection){
        if(!current.isConnected)return dialog.close()
        d={...withoutCompanies(original),...selection}
        dialog.close()
        submit(view)
      }})
  }
  const categories=()=>view==='status'?['other','certificates','speech','advanced']:Object.keys(tabs)
  function openExpertise(node,filters,rows,key,m){
    month=m
    root=node;view='status';report=true;all=rows
    d=draftOf(filters)
    open(key)
  }
  function mount(node,f,m,page,condensed,listingView=null,beginner=false,analysisView=null,ids=null,clearDrill=()=>{},postings=data.postings){
    report=!!analysisView||page==='dashboard'||page==='entry'||page==='compare'||page==='ranking';insight=analysisView
    root=node;d=draftOf(f);view=page;listing=listingView;entry=beginner?listing:null;result=null
    if(entry)d.entry=entry.initial(d)
    month=m;day=endOf(m);all=snapshot(postings,day,{})
    if(ids)all=all.filter(j=>ids.has(j.id))
    const values=descriptions(data,d)
    const summaryText=Object.values(values).flat()
    const tool=k=>`<button type="button" class="jf-row" data-jf="${k}" aria-haspopup="dialog">${filterLabel(k,values)}</button>`
    const caption=companyDescription(data,d)
    const company=`<button type="button" class="jf-row" data-jf="company" aria-haspopup="dialog" aria-label="企業名を検索　${h(caption||'すべての企業')}">${I('building-2',18)}<span><strong>企業</strong><small class="${caption?'chosen':''}">${h(caption||'すべての企業')}</small></span>${I('search',16)}</button>`
    const search=`<button class="btn btn-primary jf-submit" type="submit">${I('search',18)}${report?'この条件で集計':'求人を検索'}</button>`
    const form=mountRail(node,`
        <div class="jf-query">${keyword(d)}<button type="button" data-jf="place" class="btn btn-outline-primary jf-mobile" aria-haspopup="dialog">${I('sliders-horizontal',17)}条件${summaryText.length?' ('+summaryText.length+')':''}</button></div>
        ${entry?entry.controls(d.entry):''}
        ${view==='entry'?'<div id="ni-filters"></div>':insight?.controls?.()||''}
        ${view==='compare'?'<div id="compare-filters"></div>':''}
        <div class="jf-items">${categories().map(tool).join('')}${company}</div>
        ${condensed&&summaryText.length?`<div class="jf-summary">${h(summary(summaryText))}</div>`:''}
        <div class="jf-quick"><strong>よく使う条件</strong>${checks(d,'checks',quick())}${entry?entry.extras(d.entry):''}</div>
        <div class="jf-bottom"><span aria-live="polite" class="jf-total"></span>${search}
        ${view==='jobs'||report?'':`<button type="button" data-jf="here" class="jf-here">${view==='dashboard'?'特定エリアステータスに反映':'この分析に反映'}</button>`}</div>
    `,listing||report,(entry?'jf-entry ':'')+(condensed?'jf-compact ':'')+(report?'jf-report':'' ))
    const recalc=(live=false)=>{
      let total
      if(listing){
        const filters=filtersOf(d,available)
        result=listing.search(all,day,filters,d.entry)
        total=result.matches.length
        if(live)apply(filters,view,d.entry,result)
      }else total=count()
      node.querySelector('.jf-total').innerHTML=`該当求人 <b>${fmt(total)}</b> 件`
    }
    recount=recalc
    recalc()
    form.oninput=e=>{if(e.target.name==='q'&&!e.isComposing){d.q=e.target.value;recalc(true)}}
    form.oncompositionend=e=>{if(e.target.name==='q'){d.q=e.target.value;recalc(true)}}
    form.onchange=e=>{
      if(insight?.edit?.(e.target))return recalc()
      if(e.target.name==='checks'){
        checkArray(d,e.target)
        const text=summary(descriptions(data,d).work),line=form.querySelector('[data-jf=work] small')
        line.textContent=text||tabs.work[2]
        line.classList.toggle('chosen',!!text)
        recalc(true)
      }else if(entry?.edit(d.entry,e.target,form))recalc(true)
    }
    form.onsubmit=e=>{e.preventDefault();submit()}
    form.onclick=e=>{
      const location=e.target.closest('button[data-ep-place]')
      if(location&&insight?.controls){d.locations=location.dataset.epPlace?[location.dataset.epPlace]:[];return submit(view)}
      const control=e.target.closest('button[data-ent]')
      if(control&&entry?.edit(d.entry,control,form))return recalc(true)
      const key=e.target.closest('[data-jf]')?.dataset.jf
      if(!key)return
      if(key==='reset'){clearDrill();if(insight)insight.reset();d=blank();return submit(view)}
      if(key==='company')return openCompanies()
      if(key==='here')return submit(view)
      open(key)
    }
  }
  function header(draft=d){
    const summary=descriptions(data,draft)
    return categories().map(k=>`<button type="button" data-group="${k}" aria-pressed="${k===group}">${tabs[k][0]}${summary[k].length?`<b>${summary[k].length}</b>`:''}</button>`).join('')
  }
  function left(){
    return `<button type="button" data-region="-1" aria-pressed="${region===-1}">全国</button>`+regions.map(([name,ids],i)=>{
      const n=d.locations.filter(id=>ids.includes(+id.slice(0,2))).length
      return `<button type="button" data-region="${i}" aria-pressed="${region===i}">${name}${n?`<b>${n}</b>`:''}</button>`
    }).join('')
  }
  function locations(){
    const areas=region===-1?data.areas:regions[region][1].map(area)
    const bulk=region===-1||areas.length===1?'':`<div class="jf-whole">${check('regionAll','all',regions[region][0]+'全域',areas.every(p=>d.locations.includes(p.id)))}<small>${areas.length}都道府県</small></div>`
    return bulk+renderPlaces(data,areas,'','',d.locations,placeCounts)
  }
  function place(){
    placeCounts=count({...resolve().draft,locations:[]},true)
    return `<div class="jf-geo"><div class="jf-regions jf-location-nav" role="group" aria-label="勤務地の地方">${left()}</div><div class="jf-place">
      <div class="jf-places">${locations()}</div></div></div>`
  }
  function roleChoices(){
    const list=roles.filter(r=>simple(r).includes(simple(roleTerm)))
    return list.length?checks(d,'roles',list):hint('該当する職種はありません。仕事内容や技術名はキーワードで検索してください。')
  }
  function languageNav(){
    return languageGroups.map(([name,ids],i)=>{
      const n=ids.length?d.spoken.filter(id=>ids.includes(id)||(i===0&&id==='unknown')).length:d.levels.length+d.situations.length
      return `<button type="button" data-language-page="${i}" aria-pressed="${i===languagePage&&(i===asiaPage||!simple(languageTerm))}">${name}${n?`<b>${n}</b>`:''}</button>`
    }).join('')
  }
  function languageList(){
    const [name,ids]=languageGroups[languagePage],q=simple(languageTerm)
    const choices=q?Object.keys(spokenNames).filter(id=>simple(spokenNames[id]).includes(q)||id===q):ids
    if(!q&&!ids.length)return `<h3>語学レベル</h3>
      ${hint('選択した言語のうち、同じ言語でレベルと使用場面が一致する求人を表示します。')}
      <div class="jf-levels">${checks(d,'levels',Object.entries(levels))}</div>
      <h3>使用場面</h3>${checks(d,'situations',Object.entries(situations))}`
    if(!choices.length)return hint('一致する言語がありません。言語名の一部で検索してください。')
    return `<div class="jf-langhead"><h3>${q?'言語の検索結果':name}</h3><span>複数選択可</span></div>
      ${hint('いずれかの言語を使う求人が対象です。使用場面は「語学レベル」で選べます。')}
      ${checks(d,'spoken',choices.map(id=>[id,spokenNames[id]]))}
      ${!q&&languagePage===0?`<h3>求人票の記載</h3>${checks(d,'spoken',[['unknown',spokenNames.unknown]])}`:''}`
  }
  function syncSpeech(){
    inside('.jf-speechnav').innerHTML=languageNav()
    const panel=inside('.as-panel')
    if(panel)syncAsia(panel,d.spoken)
    else for(const el of dialog.querySelectorAll('input[name="spoken"]'))el.checked=d.spoken.includes(el.value)
  }
  function showArea(index,query){
    asiaRegion=index
    languageTerm=query
    const panel=inside('.as-panel')
    for(const b of panel.querySelectorAll('[data-asia-region]'))b.setAttribute('aria-pressed',String(!query.trim()&&+b.dataset.asiaRegion===index))
    const list=inside('.as-results')
    list.innerHTML=asiaList(index,query)
    list.scrollTop=0
    syncAsia(panel,d.spoken)
  }
  function languagePanel(){
    return `<div class="jf-geo jf-speech">
      <div class="jf-regions jf-speechnav" role="group" aria-label="語学の分類">${languageNav()}</div>
      ${languagePage===asiaPage?asiaPanel(asiaRegion,languageTerm):`<div class="jf-page jf-language"><label class="jf-key">${I('search',17)}<input name="languageTerm" aria-label="言語名を検索" type="search" placeholder="すべての地域から言語名を検索" value="${h(languageTerm)}"></label>
      <div class="jf-langlist">${languageList()}</div></div>`}</div>`
  }
  function body(){
    if(group==='advanced')return advancedPanel(d,topic)
    if(group==='place')return place()
    if(group==='other'||group==='certificates')return activePicker().panel(d)
    if(group==='speech')return languagePanel()
    const html={
      role:()=>`<h3>職種を選択</h3>${hint('候補が1件なら入力だけで検索できます。複数選択すると、いずれかの職種に該当する求人を表示します。')}
        <label class="jf-key">${I('search',17)}<input type="search" name="roleTerm" value="${h(roleTerm)}" aria-label="職種を検索" placeholder="例　インフラ、社内SE"></label><div class="jf-roles">${roleChoices()}</div>`,
      people:()=>`<h3>職場に在籍する人の年齢・年代</h3>${hint('同じ年齢や年代の人が働いている職場を、架空の在籍例から探せます。応募の年齢制限や採用見込みは示しません。')}
        <div class="jf-range">${input('years','年齢を指定',d.years,'例　37','歳')}</div><h3>年代で探す</h3>${checks(d,'bands',decades)}
        ${hint('年齢と年代はどちらかを指定します。年代は複数選択できます。10代の例は18歳以上です。')}`,
      work:()=>`<h3>雇用形態</h3>${checks(d,'contracts',contracts)}<h3>勤務形態</h3>${checks(d,'styles',workstyles)}
        <h3>希望条件</h3>${checks(d,'checks',quick())}${hint('雇用形態・勤務形態は各欄のいずれか、希望条件は選んだすべてを満たす求人を表示します。')}
        ${select('period','掲載期間',d.period,['60日未満','60日以上'])}`,
      pay:()=>`<h3>年収の範囲</h3>${hint('求人票に記載された年収の下限額を、万円単位で絞り込みます。片方だけの指定もできます。')}
        <div class="jf-range">${input('low','下限',d.low,'例　400','万円')}<span>〜</span>${input('high','上限',d.high,'例　700','万円')}</div>
        <h3>下限額を選ぶ</h3><div class="jf-salaries">${[300,350,400,450,500,550,600,650,700,750,800,900].map(v=>`<button type="button" data-income="${v}" aria-pressed="${String(v)===d.low}">${v}万円以上</button>`).join('')}</div>`,
    }
    return `<div class="jf-page">${html[group]()}</div>`
  }

  function refreshCount(){
    const {draft,error}=resolve()
    inside('.jf-preview').innerHTML=error?`<span class="jf-invalid">${h(error)}</span>`:`該当求人 <strong>${fmt(count(draft))}</strong> 件`
    for(const b of dialog.querySelectorAll('[type=submit],[data-apply]'))b.disabled=!!error
    inside('.jf-tabs').innerHTML=header(draft)
    inside('[data-clear]').textContent=group==='advanced'?'詳細条件を全解除':'この項目をクリア'
    const summaryButtons=Object.entries(descriptions(data,draft)).filter(([k,v])=>v.length&&k!=='other'&&k!=='certificates'&&k!=='speech')
      .map(([k,values])=>`<button type="button" data-group="${k}" title="${h(values.join('、'))}">${h(summary(values))}</button>`)
    for(const id of draft.spoken){
      if(!Object.hasOwn(spokenNames,id))continue
      const name=h(spokenNames[id])
      summaryButtons.push(`<button type="button" data-unpick-spoken="${h(id)}" aria-label="${name}を解除">${name}${I('x',14)}</button>`)
    }
    const usage=[...draft.levels.map(id=>levels[id]),...draft.situations.map(id=>situations[id])].filter(Boolean)
    if(usage.length)summaryButtons.push(`<button type="button" data-language-levels>${h(summary(usage))}</button>`)
    if(d.company||d.companyScope)summaryButtons.push(`<button type="button" data-remove-company aria-label="企業の指定を解除">${h(companyDescription(data,d))}${I('x',14)}</button>`)
    if(d.q)summaryButtons.push(`<button type="button" data-remove-word aria-label="キーワードを解除">${h(d.q)}${I('x',14)}</button>`)
    if(draft.need)summaryButtons.push(`<button type="button" data-clear-need aria-label="${needLabels[draft.need]}を解除">${needLabels[draft.need]}${I('x',14)}</button>`)
    for(const id of draft.certIds){
      const name=h(certificateEntry.get(id)?.name||id)
      summaryButtons.push(`<button type="button" data-unpick-cert="${h(id)}" aria-label="${name}を解除">${name}${I('x',14)}</button>`)
    }
    if(draft.certAll&&draft.certIds.length>1)summaryButtons.push('<button type="button" data-group="certificates">すべてを含む</button>')
    for(const id of draft.skillIds){
      const name=h(skillEntry.get(id)?.name||id)
      summaryButtons.push(`<button type="button" data-unpick-skill="${h(id)}" aria-label="${name}を解除">${name}${I('x',14)}</button>`)
    }
    inside('.jf-selected').innerHTML=summaryButtons.join('')||'条件指定なし'
    for(const el of dialog.querySelectorAll('.jf-places [data-mixed]'))el.indeterminate=true
  }
  function updatePlace(){
    const regionBar=inside('.jf-regions'),list=inside('.jf-places')
    const x=regionBar.scrollLeft,y=regionBar.scrollTop
    regionBar.innerHTML=left()
    regionBar.scrollLeft=x;regionBar.scrollTop=y
    const focus=document.activeElement
    const id=['locations','rest'].includes(focus?.name)?focus.value:null
    const top=list.scrollTop
    list.innerHTML=locations()
    list.scrollTop=id?top:0
    if(id)list.querySelector('[name="'+focus.name+'"][value="'+id+'"]')?.focus({preventScroll:true})
  }
  function renderPane(focus=false){
    inside('.jf-content').innerHTML=body()
    inside('.jf-content').scrollTop=0
    if(group==='speech'&&languagePage===asiaPage)syncAsia(inside('.as-panel'),d.spoken)
    refreshCount()
    if(focus)inside('[data-group="'+group+'"]').focus({preventScroll:true})
    inside('.jf-tabs [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
    inside('.jf-regions [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function locationCheck(el){
    const codes=el.name==='rest'?workplaceIndex(data).index.get(el.value).rest.map(([id])=>id):[el.value]
    for(const id of codes)d.locations=togglePlace(data,d.locations,id,el.checked)
    updatePlace()
  }
  function open(key,genre=''){
    const original=d
    d=structuredClone(original)
    group=key
    topic=Math.max(0,topics.findIndex(([, ,fields])=>fields.some(x=>d.advanced[x.key]?.length)))
    const showToyota=key==='place'&&(genre==='toyota'||d.locations[0]===toyota||isToyotaTown(d.locations[0]))
    region=showToyota?regionOf(toyota):d.locations.length?regionOf(d.locations[0]):-1
    asiaRegion=firstArea(d.spoken)
    languagePage=genre==='asia'?asiaPage:Math.max(0,languageGroups.findIndex(([,ids])=>ids.includes(d.spoken[0])))
    languageTerm=''
    roleTerm='';resetPickers()
    if(genre&&(key==='other'||key==='certificates'))activePicker().change(d,{dataset:{genre}})
    modal('求人検索条件',`<form id="jf-dialog">
      <div class="jf-tabs${view==='status'?' jf-expertise-tabs':''}" aria-label="検索項目">${header()}</div><div class="jf-content"></div>
      <div class="jf-selection"><div class="jf-selected"></div><button type="button" data-clear>この項目をクリア</button></div>
      <div class="jf-footer">${resetButton}<span class="jf-preview" role="status"></span>
      ${view==='jobs'||report?'':'<button type="button" class="btn btn-outline-primary" data-apply>この画面に反映</button>'}
      <button type="submit" class="btn btn-primary">${I('search',17)}${report?'この条件で集計':'この条件で検索'}</button></div></form>`,true)
    dialog.classList.add('jf-dialog','bs17')
    const form=inside('#jf-dialog')
    dialog.addEventListener('close',()=>{if(view===pageWhenOpened&&form.isConnected&&d===session.draft)d=original},{once:true})
    const session={draft:d},pageWhenOpened=view
    form.oninput=e=>{
      const el=e.target,k=el.name
      if(k==='catWithin'){
        if(!e.isComposing)activePicker().narrow(form,d,el)
        return
      }
      if(k==='skillTerm'||k==='certTerm'){
        if(e.isComposing)return
        activePicker().search(el.value);activePicker().refresh(form,d);refreshCount();return
      }
      if(k==='languageTerm'){
        if(e.isComposing)return
        if(languagePage===asiaPage){showArea(asiaRegion,el.value);return}
        languageTerm=el.value
        inside('.jf-speechnav').innerHTML=languageNav()
        inside('.jf-langlist').innerHTML=languageList()
        return
      }
      if(k==='roleTerm'){roleTerm=el.value;inside('.jf-roles').innerHTML=roleChoices();refreshCount();return}
      if(!['q','years','low','high'].includes(k)||e.isComposing)return
      d[k]=k==='q'?el.value:el.value.normalize('NFKC').trim()
      if(k==='years'&&d.years){d.bands=[];form.querySelectorAll('[name=bands]').forEach(x=>x.checked=false)}
      if(k==='low')form.querySelectorAll('[data-income]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.income===d.low)))
      refreshCount()
    }
    form.oncompositionend=e=>{e.target.dispatchEvent(new Event('input',{bubbles:true}))}
    form.onchange=e=>{
      const el=e.target,k=el.name
      if(k==='catFacet'||k==='licenseOrder'){activePicker().narrow(form,d,el);return}
      if(k==='advTopic'){
        topic=Number(el.value)
        renderPane()
        inside('[name="advTopic"]').focus({preventScroll:true})
        return
      }
      if(el.dataset.advanced){
        const pane=inside('.advanced .jf-page'),y=pane.scrollTop
        changeAdvanced(d.advanced,el)
        renderPane()
        inside('.advanced .jf-page').scrollTop=y
        Array.from(form.elements).find(v=>v.name===k&&v.value===el.value)?.focus({preventScroll:true})
        return
      }
      if(['skillIds','skillGenre','certIds','certGenre','need','certAll'].includes(k)){
        const catalog=activePicker()
        catalog.change(d,el);catalog.refresh(form,d,!k.endsWith('Genre'))
      }
      else if(k==='regionAll'){
        const ids=regions[region][1].map(id=>area(id).id)
        d.locations=d.locations.filter(id=>!ids.includes(id.slice(0,2)))
        if(el.checked)d.locations.push(...ids)
        updatePlace()
        inside('[name=regionAll]')?.focus({preventScroll:true})
      }
      else if(k==='asiaCountry'){
        d.spoken=setLanguages(d.spoken,el.value.split(' '),el.checked)
        syncSpeech()
      }
      else if(k==='locations'||k==='rest')locationCheck(el)
      else if(el.type==='checkbox'){
        checkArray(d,el)
        if(group==='speech')syncSpeech()
        if(k==='roles'&&!d.roles.length&&roleTerm){roleTerm='';form.elements.roleTerm.value='';inside('.jf-roles').innerHTML=roleChoices()}
        if(k==='bands'){d.years='';form.elements.years.value=''}
      }else if(el.tagName==='SELECT')d[k]=el.value
      else return
      refreshCount()
    }
    form.onclick=e=>{
      const cell=e.target.closest('.jf-licenses tr[data-n]')
      if(cell&&!e.target.closest('input,button,a,select')){
        cell.querySelector('input[name=certIds]').click()
        return
      }
      const el=e.target.closest('button')
      if(!el)return
      const a=el.dataset
      if('topic' in a){topic=+a.topic;renderPane();inside('[data-topic][aria-pressed=true]').focus({preventScroll:true});return}
      if('clearTopic' in a){for(const field of topics[topic][2])delete d.advanced[field.key];renderPane();return}
      if('unpickSpoken' in a){
        d.spoken=d.spoken.filter(id=>id!==a.unpickSpoken)
        if(group==='speech')syncSpeech()
        refreshCount()
        const next=inside('[data-unpick-spoken]')||inside('[data-clear]')
        next.focus({preventScroll:true})
        return
      }
      if('asiaRegion' in a||'asiaReset' in a){
        const field=inside('[name="languageTerm"]')
        field.value=''
        showArea('asiaRegion' in a?+a.asiaRegion:asiaRegion,'')
        if('asiaReset' in a)field.focus({preventScroll:true})
        return
      }
      if(a.asiaSet){
        const ids=a.asiaSet.split(' ')
        d.spoken=setLanguages(d.spoken,ids,!ids.every(id=>d.spoken.includes(id)))
        syncSpeech();refreshCount();return
      }
      if('languageLevels' in a){
        languagePage=languageGroups.findIndex(([,ids])=>!ids.length)
        languageTerm=''
      }
      if(a.group||'languageLevels' in a){
        if((group==='other'||group==='certificates')&&a.group!==group){
          const catalog=activePicker(),selected=catalog.resolve({draft:d,error:''})
          if(!selected.error)Object.assign(d,selected.draft)
          catalog.reset(d)
        }
        group=a.group||'speech';renderPane(true)
      }
      if(a.region){
        region=+a.region
        if(region===-1)d.locations=[]
        renderPane()
        inside('[data-region][aria-pressed=true]')?.focus({preventScroll:true})
      }
      if('languagePage' in a){
        languagePage=+a.languagePage;languageTerm='';renderPane()
        inside('[data-language-page][aria-pressed=true]').focus({preventScroll:true})
      }
      if('clearNeed' in a){d.need='';if(group==='certificates')certPicker.refresh(form,d,true);refreshCount();return}
      if('resetNarrow' in a||'progLetter' in a||'genre' in a||'genreAll' in a||'unpickSkill' in a||'unpickCert' in a){
        const catalog=a.unpickSkill?picker:a.unpickCert?certPicker:activePicker()
        catalog.change(d,el)
        catalog.refresh(form,d,!('genre' in a));refreshCount()
        return
      }
      if('removeCompany' in a){d.company='';d.companyScope=null;refreshCount();return}
      if('removeWord' in a){d.q='';refreshCount();return}
      if(a.income){d.low=a.income===d.low?'':a.income;renderPane()}
      if(a.jf==='reset'){Object.assign(d,blank());region=-1;languagePage=asiaRegion=0;languageTerm=roleTerm='';resetPickers();renderPane()}
      if('clear' in a){
        for(const field of groupKeys[group])d[field]=draftOf({})[field]
        if(group==='other'||group==='certificates')activePicker().reset(d)
        if(group==='place'){region=-1}
        if(group==='speech'){languageTerm='';if(languagePage!==asiaPage)languagePage=0}
        if(group==='role')roleTerm=''
        renderPane()
      }
      if('apply' in a)submit(view)
    }
    form.onsubmit=e=>{e.preventDefault();submit()}
    renderPane()
    if(showToyota){
      const list=inside('.jf-places'),group=inside('.jf-toyota')
      if(group)list.scrollTop+=group.getBoundingClientRect().top-list.getBoundingClientRect().top-8
    }
  }
  function setCompanies(selection){
    d={...withoutCompanies(d),...selection}
    submit(view)
  }
  return {mount,openExpertise,open,openCompanies,setCompanies,listingResult:()=>result,recount:()=>recount?.()}
}

export function jobCards(data,rows,f,day){
  return rows.map(j=>{
    const meta=conditions(j)
    const matchedTools=(f.more?.skillIds||[]).map(id=>skillEntry.get(id))
      .filter(s=>s&&!j.skills.includes(s.id)&&labelsFor(j)[s.kind]?.includes(s.name))
    const detail=[meta.shift==='日勤'?'日勤のみ':meta.shift==='未確認'?'勤務帯未確認':meta.shift,meta.transfer==='なし'?'転居なし':'',meta.minYears?'実務'+meta.minYears+'年以上':'職種未経験可',meta.training!=='未確認'?'研修あり':''].filter(Boolean)
    const speech=hasSpoken(f.more)?spokenText(j):spokenText(j,true)
    const adv=f.more?.advanced
    const certs=adv?.cert?.length||adv?.need?.length?(j.must?j:attributes(data,j)):null
    const certLine=certs?['must','nice'].map(k=>(k==='must'?'必須　':'歓迎　')+(certs[k].map(id=>credential[id]).join('、')||'記載なし')).join('　／　'):''
    const phase=f.more?.advanced?.phase?mainPhases(j).join('・'):''
    const ageText=f.more?.years?f.more.years+'歳':teamBands(j).join('・')
    return `<article class="jf-job">
      <div class="jf-jobhead"><div><small>${h(j.role)}　·　${h(j.contract)}</small><h3><button type="button" data-act="job" data-id="${j.id}">${h(j.title)}</button></h3>
        <p>${h(data.name('company',j.company))}</p></div><span class="jf-amount">年収 <b>${j.salary}</b> 万円〜</span></div>
      <div class="jf-meta"><span>${I('map-pin',16)}${h(data.name('pref',j.pref)+' '+jobCity(data.name,j))}</span><span>${I('monitor',16)}${h(j.work)}</span><span>${I('users',16)}募集 ${j.seats}人</span></div>
      <div class="jf-tags">${matchedTools.map(s=>`<b>${h(s.name)}</b>`).join('')}${j.skills.map(k=>`<b>${h(data.name('skill',k))}</b>`).join('')}${detail.map(v=>`<span>${h(v)}</span>`).join('')}</div>
      ${certLine?`<p class="jf-spoken">${I('badge-check',15)}<span>${h(certLine)}</span></p>`:''}
      ${phase?`<p class="jf-spoken">${I('layers',15)}主な担当工程　${h(phase)}</p>`:''}
      <p class="jf-spoken">${I('globe',15)}<span>${h(speech)}</span></p>
      ${f.more?.years||f.more?.bands?`<p class="jf-team">職場の在籍例（架空）　${h(ageText)}</p>`:''}
      <div class="jf-date"><small>${dateAt(j.from)} 掲載 ・ ${day-j.from+1}日間</small><button class="textBtn" type="button" data-act="job" data-id="${j.id}">求人詳細</button></div>
    </article>`
  }).join('')
}
export function ageDetail(j){
  return h(teamAges(j).map(a=>a+'歳').join('、'))+'<small class="jf-explain">職場の架空の在籍例です。応募の年齢条件は示していません。</small>'
}
