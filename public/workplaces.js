import {toyota,toyotaTowns} from './toyota-towns.js'
import {metros,metroById,belongsTo,isTokyoWard,tokyo} from './wards.js'

const norm=s=>s.normalize('NFKC').replace(/[\s　]+/g,'').toLowerCase()
const catalogs=new WeakMap()
const childrenOf=id=>id===toyota?toyotaTowns:metroById.get(id)?.wards
export function workplaceIndex(data){
  if(catalogs.has(data))return catalogs.get(data)
  const covered=new Set(data.cities.map(c=>c.id))
  const index=new Map(),terms=new Map()
  for(const p of data.areas){
    const prefix=[p.name,p.name.replace(/[都府県]$/,'')]
    const add=(id,names)=>terms.set(id,new Set(names.flatMap(n=>[n,...prefix.map(t=>t+n)]).map(norm)))
    const groups=metros.filter(g=>g.pref===p.id&&
      (g.id===tokyo?g.wards.some(([id])=>covered.has(id)):covered.has(g.id)))
    const rest=p.cities.filter(([id])=>covered.has(id)&&!metroById.has(id)&&!isTokyoWard(id))
    for(const g of groups){
      add(g.id,g.id===tokyo?['東京23区','23区','特別区','東京特別区','区部']: [g.name])
      for(const [id,name] of g.wards)add(id,g.id===tokyo?[name,'東京23区'+name,'23区'+name]:[name,g.name+name])
    }
    for(const [id,name] of rest){
      add(id,[name])
      if(id===toyota)for(const [key,town] of toyotaTowns)add(key,[town,name+town])
    }
    index.set(p.id,{groups,rest,top:[...groups.map(g=>g.id),...rest.map(c=>c[0])]})
  }
  const result={index,terms}
  catalogs.set(data,result)
  return result
}

export function findPlaces(data,term){
  const q=norm(term)
  const matches=new Set(),exact=new Set()
  const pref=data.areas.find(p=>norm(p.name)===q||norm(p.name.replace(/[都府県]$/,''))===q)
  if(pref)return new Set([pref.id])
  for(const [id,choices] of workplaceIndex(data).terms){
    if(choices.has(q))exact.add(id)
    else for(const s of choices)if(s.includes(q)){matches.add(id);break}
  }
  return exact.size?exact:matches
}

export function placeState(values,id){
  const full=values.has(id)||values.has(id.slice(0,2))||values.has(belongsTo(id))
  if(full)return 'all'
  if(id.length===2)return [...values].some(k=>k.startsWith(id))?'some':'none'
  const children=childrenOf(id)
  if(!children)return 'none'
  const n=children.filter(([code])=>values.has(code)).length
  return n===children.length?'all':n?'some':'none'
}

// Subtracting a ward from a whole prefecture keeps all sibling areas selected.
// Never store the same area both as a whole group and as individual wards.
export function togglePlace(data,locations,id,on){
  const values=new Set(locations),pref=id.slice(0,2)
  const area=workplaceIndex(data).index.get(pref)
  if(!area)return locations
  if(id===pref){
    for(const k of values)if(k.startsWith(pref))values.delete(k)
  }else{
    if(values.delete(pref))for(const code of area.top)values.add(code)
    const parent=belongsTo(id)
    if(parent&&values.delete(parent))for(const [code] of childrenOf(parent))values.add(code)
    for(const [code] of childrenOf(id)||[])values.delete(code)
  }
  if(on)values.add(id)
  else values.delete(id)
  const parent=belongsTo(id)
  if(parent&&childrenOf(parent).every(([code])=>values.has(code))){
    for(const [code] of childrenOf(parent))values.delete(code)
    values.add(parent)
  }
  return [...values]
}

export function countPlaces(rows){
  const counts=new Map()
  for(const j of rows){
    for(const code of [j.pref,j.city,isTokyoWard(j.city)?tokyo:j.ward,j.town]){
      if(code)counts.set(code,(counts.get(code)||0)+1)
    }
  }
  return counts
}
