import {h,n,I,co,ranking} from './firm-common.js'
import {projector,mainPart,interior,contains} from './firm-geography.js'

export const labelLimit=12
export const municipalities=data=>data.cities.filter(s=>s.name!=='所属未定地'||s.rows.length)
export function cityLabels(data,page){
 const all=municipalities(data),offset=page*labelLimit
 const items=all.slice(offset,offset+labelLimit).map(c=>{
  const [x,y]=data.anchors.get(c.id)
  return {...c,x,y}
 }).sort((a,b)=>a.x-b.x)
 const mid=Math.ceil(items.length/2)
 const lines=[],labels=[]
 for(const [side,group] of [items.slice(0,mid),items.slice(mid)].entries()){
  group.sort((a,b)=>a.y-b.y)
  for(const [i,c] of group.entries()){
   const x=side?897:103,y=group.length===1?Math.min(541,Math.max(c.y,66)):64+i*(side?434:548)/(group.length-1)
   const title=h(c.name)+'　'+c.desc
   const name=c.name
   lines.push(`<path d="M${c.x} ${c.y}L${side?795:205} ${y}" stroke="#47658b" stroke-width="1.6"/><circle cx="${c.x}" cy="${c.y}" r="4" stroke="#345484" stroke-width="2" fill="white"/>`)
   const size=Math.min(29,168/name.length)
   labels.push(`<g class="fm-pref-name fm-city-label" data-fm-place="${c.id}" role="button" tabindex="0" aria-label="${title}の拠点地図"><title>${title}</title>
    <rect x="${x-98}" y="${y-43}" width="196" height="86" rx="13" fill="white" stroke="#bfd2ec" stroke-width="2"/>
    <text x="${x}" y="${y-16}" style="font-size:${size}px" fill="#163e75">${h(name)}</text>
    <text x="${x}" y="${y+17}" fill="${c.value?'#155bc6':'#64758b'}">${c.desc}</text></g>`)
  }
 }
 const nav=all.length<=labelLimit?'':`<button type="button" data-fm-page="-1" ${!page?'disabled':''} aria-label="前の市区町村名">${I('chevron-left',15)} 前へ</button>
  <span role="status">市区町村名　${offset+1}〜${offset+items.length} / ${all.length}</span>
  <button type="button" data-fm-page="1" ${offset+items.length>=all.length?'disabled':''} aria-label="次の市区町村名">次へ ${I('chevron-right',15)}</button>`
 return {nav,html:`<g pointer-events="none">${lines.join('')}</g><g font-size="28" font-weight="700" text-anchor="middle" dominant-baseline="central">${labels.join('')}</g>`}
}

// The sample supplies company/city points. Never use an out-of-ward
// point or present an inferred site as a verified street address.
export function placeDrawing(c,city,offices){
 const polys=city.feature.geometry.coordinates
 const project=projector(polys.flat(2),[45,82,910,573])
 const part=mainPart(polys.map(poly=>({poly}))).poly
 const d=polys.map(poly=>poly.map(r=>'M'+r.map(project).join(' ')+'Z').join('')).join('')
 const sites=ranking(city.rows,j=>j.siteId).map(([id,rows],i)=>{
  const j=rows[0],base=offices[j.city]?.[j.company],k=(+id.slice(-1)||0)-2
  const sample=base&&[base[0]+.0012*k,base[1]+.0013*k]
  const point=[sample,base].find(p=>p&&polys.some(poly=>contains(poly,p)))
  const seed=Array.from(id).reduce((v,x)=>(Math.imul(v,31)+x.charCodeAt(0))>>>0,1)
  const location=point||interior(part,seed)
  const [x,y]=project(location).split(',').map(Number)
  return {id,index:i,x,y,location,proxy:!point,company:co(c,j.company),site:j.site,count:rows.length}
 })
 return {sites,shape:`<path class="fm-outline" fill="#e8f2ff" stroke="#5989c4" stroke-width="1.7" vector-effect="non-scaling-stroke" fill-rule="evenodd" d="${d}"/>`}
}
export function pinMarkup(item){
 const {company,site,count,index,x,y,proxy}=item
 const text=`${h(company)}　${h(site)}　求人 ${n(count)}件${proxy?'（仮位置）':''}`
 return `<g transform="translate(${x} ${y})" class="fm-pin" data-fm-pin="${index}" role="button" tabindex="0" aria-label="${text}" aria-pressed="false"><title>${text}</title>
  <path d="M0 0C-5 -10 -21 -23 -21 -36A21 21 0 1 1 21 -36C21 -23 5 -10 0 0Z" stroke="white" stroke-width="2"/>
  <text y="-35" text-anchor="middle" dominant-baseline="middle" font-size="${index>98?16:21}" font-weight="750" fill="#fff">${index+1}</text></g>`
}
export function pinInfo(sites,index){
 if(!sites.length)return '<span>この市区町村に該当する事業所・工場はありません。</span>'
 const item=sites[index]
 const step=(by,label,icon)=>sites.length>1?`<button type="button" data-fm-step="${by}" aria-label="${label}">${I(icon,18)}</button>`:''
 return `${step(-1,'前の拠点','chevron-left')}<div role="status"><strong>${index+1} / ${sites.length}　${h(item.company)}</strong>
  <span>${h(item.site)}　<b>求人 ${n(item.count)}件</b>${item.proxy?'（仮位置）':''}</span></div>${step(1,'次の拠点','chevron-right')}`
}
