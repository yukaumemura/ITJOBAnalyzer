import {blue} from './regions.js'
import {overviewPolygons,projectPref} from './japan-layout.js'
import {h,n} from './atlas-charts.js'
import {metroById} from './wards.js'

const blank='#f7f9fc'
// Interpolate between the overview's six blues so small differences are visible.
export function mapBlue(value,peak){
 if(!(value>0 && peak>0))return blank
 if(value>=peak)return blue.at(-1)
 const step=(blue.length-1)*value/peak
 const i=Math.floor(step)
 const rgb=color=>color.slice(1).match(/../g).map(c=>parseInt(c,16))
 const next=rgb(blue[i+1])
 return '#'+rgb(blue[i]).map((v,k)=>Math.round(v+(next[k]-v)*(step-i)).toString(16).padStart(2,'0')).join('')
}

// Pick an interior point in the largest piece, including concave prefectures.
// A wide scanline near the centre avoids anchoring a callout over the sea.
const anchors=new Map()
function anchor(f){
 if(anchors.has(f.id))return anchors.get(f.id)
 let ring,largest=0
 for(const [r] of overviewPolygons(f)){
  const points=r.map(p=>{const [y,x]=projectPref(f.id,...p);return [64*x,-64*y]})
  const area=Math.abs(points.slice(1).reduce((s,[x,y],i)=>s+x*points[i][1]-y*points[i][0],0))
  if(area>largest){ring=points;largest=area}
 }
 const ys=ring.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys)
 let best=0,point
 for(let k=1;k<32;k++){
  const y=lo+(hi-lo)*k/32,xs=[]
  for(let i=1;i<ring.length;i++){
   const [x1,y1]=ring[i-1],[x2,y2]=ring[i]
   if((y1>y)!==(y2>y))xs.push(x1+(x2-x1)*(y-y1)/(y2-y1))
  }
  xs.sort((a,b)=>a-b)
  for(let i=1;i<xs.length;i+=2){
   const score=(xs[i]-xs[i-1])*(1-0.65*Math.abs(k-16)/16)
   if(score>best){point=[(xs[i]+xs[i-1])/2,y];best=score}
  }
 }
 anchors.set(f.id,point)
 return point
}

// Leave a side column on each side of the silhouette. Sorted leaders and
// separate slots keep all names accessible even for Tokyo and the Osaka area.
export function regionNames(features,stats,bounds){
 const [x,y,w,hgt]=bounds,scale=Math.max(w/550,hgt/630)
 const left=x+w/2-500*scale,top=y+hgt/2-340*scale
 const points=features.map(f=>{
  const [a,b]=anchor(f)
  const item=stats.find(s=>s.id===f.id)
  return {x:(a-left)/scale,y:(b-top)/scale,id:f.id,name:item.name,count:n(item.rows.length)+'件'}
 }).sort((a,b)=>a.x-b.x)
 const mid=Math.ceil(points.length/2)
 const marks=[points.slice(0,mid),points.slice(mid)].map((group,side)=>{
  const col=side?887:113
  return group.sort((a,b)=>a.y-b.y).map((p,i)=>{
   const cy=group.length===1?Math.max(88,Math.min(p.y,556)):100+i*(side?400:436)/(group.length-1)
   return `<g class="fm-pref-name" tabindex="0" role="button" data-fm-open="${p.id}" aria-label="${h(p.name)}の市区町村別求人　${p.count}">
    <path d="M${p.x} ${p.y} L${side?770:230} ${cy} H${col}" fill="none" stroke="#52749a" stroke-width="2.2" pointer-events="none"/>
    <circle cx="${p.x}" cy="${p.y}" r="5" stroke="#365a88" stroke-width="2" fill="white" pointer-events="none"/>
    <rect x="${col-100}" y="${cy-48}" width="200" height="96" rx="15" fill="white" stroke="#bdd1ea" stroke-width="2"/>
    <text x="${col}" y="${cy-17}" fill="#164589">${h(p.name)}</text>
    <text x="${col}" y="${cy+20}" fill="#135ac8">${p.count}</text></g>`
  }).join('')
 }).join('')
 return {frame:[left,top,1000*scale,680*scale],html:`<g transform="translate(${left},${top}) scale(${scale})" text-anchor="middle" dominant-baseline="central" font-size="29" font-weight="700">${marks}</g>`}
}

const files=new Map()
function read(key){
 if(!files.has(key))files.set(key,fetch('./map/'+key+'.json').then(res=>{
  if(!res.ok)throw Error('地図データを取得できません')
  return res.json()
 }).catch(err=>{files.delete(key);throw err}))
 return files.get(key)
}
export async function cityGeometry(id){
 const geo=await read(id)
 const wards=geo.features.some(f=>metroById.has(f.id))?await read('wards'):{}
 return geo.features.flatMap(f=>wards[f.id]||[f])
}

export function municipalStats(pref,features){
 const groups=new Map(features.map(f=>[f.id,[]]))
 const missing=[]
 for(const job of pref.rows){
  const group=groups.get(job.ward)||groups.get(job.city)
  if(group)group.push(job)
  else missing.push(job)
 }
 const cities=features.map(feature=>{
  const {id,properties}=feature,rows=groups.get(id)
  return {id,name:properties.name,rows,feature,value:rows.length,desc:n(rows.length)+'件'}
 }).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id))
 const peak=cities[0]?.value||0
 // A logarithmic ramp keeps towns with a handful of jobs distinguishable
 // even where the busiest ward has hundreds.
 for(const c of cities)c.fill=mapBlue(Math.log1p(c.value),Math.log1p(peak))
 return {cities,peak,missing}
}

// Separate outlying island groups into marked insets. Bounds are calculated
// per group, keeping every polygon, including small inhabited islands.
const panels={
 '13':[[0,0,1000,470],[0,480,626,180],[645,480,340,180]],
 '46':[[300,0,700,680],[0,0,290,680]],
 '47':[[260,0,740,680],[0,335,255,345],[0,0,255,320]]
}
function panel(id,[x,y]){
 if(id==='13')return y>=35?0:x<140.5?1:2
 if(id==='46')return y<30.1?1:0
 if(id==='47')return x<126?1:x>130?2:0
 return 0
}
export function projector(points,[left,top,width,height]){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 const cx=(x0+x1)/2,cy=(y0+y1)/2,cos=Math.cos(cy*Math.PI/180)
 const k=Math.min((width-36)/Math.max((x1-x0)*cos,1e-8),(height-36)/Math.max(y1-y0,1e-8))
 return ([x,y])=>[(left+width/2+(x-cx)*k*cos).toFixed(2),(top+height/2+(cy-y)*k).toFixed(2)].join(',')
}
export const loadOffices=()=>read('offices')
export function cityDrawing(id,cities,anchors=null){
 const slots=panels[id]?.map(([x,y,w,h])=>[211+x*.578,y,w*.578,h])||[[211,0,578,680]]
 const parts=slots.map(()=>[])
 const polygons=cities.map(c=>c.feature.geometry.coordinates.map(poly=>{
  const slot=panel(id,poly[0][0])
  for(const r of poly)for(const p of r)parts[slot].push(p)
  return {slot,poly}
 }))
 const project=slots.map((box,i)=>projector(parts[i],box))
 const inset=slots.slice(1).map(([x,y,w,h])=>`<rect x="${x+4}" y="${y+4}" width="${w-8}" height="${h-8}" rx="10" stroke="#9ab3d4" stroke-dasharray="7 5" fill="#f9fbfe"/>`).join('')
 return inset+cities.map((c,i)=>{
  if(anchors){
   const {slot,poly}=mainPart(polygons[i])
   anchors.set(c.id,project[slot](interior(poly)).split(',').map(Number))
  }
  const d=polygons[i].map(({slot,poly})=>poly.map(r=>'M'+r.map(project[slot]).join(' ')+'Z').join('')).join('')
  const label=h(c.name)+'　'+c.desc
  return `<path data-fm-city="${c.id}" aria-label="${label}" fill="${c.fill}" fill-rule="evenodd" stroke="${c.value?'#fff':'#bac9dc'}" stroke-width="0.9" vector-effect="non-scaling-stroke" d="${d}"><title>${label}</title></path>`
 }).join('')
}

// Work in source coordinates for containment. A candidate is valid only
// inside the outer ring and outside every hole.
export function contains(poly,[x,y]){
 const inRing=ring=>{
  let hit=false
  for(let i=1;i<ring.length;i++){
   const [x1,y1]=ring[i-1],[x2,y2]=ring[i]
   if((y1>y)!==(y2>y)&&x<x1+(x2-x1)*(y-y1)/(y2-y1))hit=!hit
  }
  return hit
 }
 return inRing(poly[0])&&!poly.slice(1).some(inRing)
}
export function mainPart(parts){
 const area=({poly:[r]})=>Math.abs(r.slice(1).reduce((s,[x,y],i)=>s+x*r[i][1]-y*r[i][0],0))
 return parts.reduce((a,b)=>area(b)>area(a)?b:a)
}
export function interior(poly,seed=0){
 const ys=poly[0].map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys)
 const spans=[]
 for(let k=1;k<32;k++){
  const y=lo+(hi-lo)*k/32,xs=[]
  for(const ring of poly)for(let i=1;i<ring.length;i++){
   const [a,b]=ring[i-1],[c,d]=ring[i]
   if((b>y)!==(d>y))xs.push(a+(c-a)*(y-b)/(d-b))
  }
  xs.sort((a,b)=>a-b)
  for(let i=1;i<xs.length;i+=2){
   const width=xs[i]-xs[i-1]
   if(width>0)spans.push({y,x:xs[i-1],width,score:width*(1-0.7*Math.abs(k-16)/16)})
  }
 }
 spans.sort((a,b)=>b.score-a.score)
 if(!spans.length)return poly[0][0]
 const s=spans[seed%Math.min(20,spans.length)]
 return [s.x+s.width*(seed?0.1+0.8*((seed*7919)%997)/997:0.5),s.y]
}
