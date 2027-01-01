import {toyota,toyotaTowns} from './toyota-towns.js'
import {tokyo} from './wards.js'
import {findPlaces,workplaceIndex,placeState} from './workplaces.js'
import {safe as h} from './locations.js'

export function renderPlaces(data,areas,query,metroPage,selected,counts){
  const {index}=workplaceIndex(data)
  const targets=metroPage?new Set([metroPage]):query?findPlaces(data,query):null
  const values=new Set(selected)
  const number=id=>(counts.get(id)||0).toLocaleString('ja-JP')+'件'
  function row(id,name,parent=''){
    const state=placeState(values,id)
    const accessible=parent&&parent!=='東京23区'?parent+name:name
    return `<label class="jf-check jf-geo-row"><input name="locations" type="checkbox" value="${h(id)}" aria-label="${h(accessible)}" ${state==='all'?'checked':''} ${state==='some'?'data-mixed':''}><span>${h(name)}</span><small>${number(id)}</small></label>`
  }
  return areas.map(p=>{
    const {groups,rest}=index.get(p.id),whole=!targets||targets.has(p.id)
    const visible=rest.filter(([id])=>whole||targets.has(id)||id===toyota&&toyotaTowns.some(([k])=>targets.has(k)))
    const towns=visible.some(([id])=>id===toyota)?toyotaTowns.filter(([id])=>whole||targets.has(toyota)||targets.has(id)):[]
    const cityBlock=towns.length?`<section class="jf-metro jf-toyota" aria-label="豊田市の町名">
      <div class="jf-metro-title">${row(toyota,'豊田市全域')}<span>町名 · ${towns.length}町</span></div>
      <div class="jf-options">${towns.map(([id,name])=>row(id,name,'豊田市')).join('')}</div>
    </section>`:''
    const otherCities=visible.filter(([id])=>id!==toyota)
    const sections=groups.map(g=>{
      const wards=g.wards.filter(([id])=>whole||targets.has(g.id)||targets.has(id))
      if(!wards.length)return ''
      const meta=g.id===tokyo?'特別区':'政令指定都市'
      return `<section class="jf-metro" aria-label="${g.name}の区">
        <div class="jf-metro-title">${row(g.id,g.name+'全域')}<span>${meta} · 全${g.wards.length}区</span></div>
        <div class="jf-options">${wards.map(([id,name])=>row(id,name,g.name)).join('')}</div>
      </section>`
    }).join('')
    if(!visible.length&&!sections)return ''
    const excluded=p.id==='13'?'東京23区':groups.length===1?groups[0].name:'政令指定都市'
    const states=rest.map(([id])=>placeState(values,id))
    const restChecked=states.every(s=>s==='all')?'checked':states.some(s=>s!=='none')?'data-mixed':''
    const other=whole&&visible.length&&groups.length?`<label class="jf-check jf-rest"><input type="checkbox" name="rest" value="${p.id}" ${restChecked}>${h(p.name)}（${excluded}以外）<small>${rest.reduce((n,[id])=>n+(counts.get(id)||0),0).toLocaleString('ja-JP')}件</small></label>`:''
    return `<div class="jf-pref jf-area-group">
      <div class="jf-prefhead">${row(p.id,p.name+'全域')}</div>
      ${sections}${other}${cityBlock}
      ${otherCities.length?`<div class="jf-options">${otherCities.map(([id,name])=>row(id,name)).join('')}</div>`:''}
    </div>`
  }).join('')
}
