import {safe as h} from './locations.js'
import {icon as I} from './icons.js'
import {n,pc} from './viz-core.js'
import {phaseText} from './process-model.js'
import {rates} from './model.js'
export {h,n,pc,I}
export const palette=['#2868e5','#16a097','#7959d6','#efa049','#548cd3','#ca596f','#41738d','#8eac4c','#5b65be','#8294ae']
export const color=i=>palette[i%palette.length]
export const fmt=(v,u='')=>Number.isFinite(v)?n(v)+u:'—'
export const pct=v=>fmt(v,'%')
export const diff=(v,u='%')=>Number.isFinite(v)?(v>0?'+':'')+fmt(v,u):'—'
export const empty=(s='該当データがありません。')=>`<div class="az-empty">${h(s)}</div>`
export const row=(l,r)=>`<div class="az-row">${l}${r}</div>`
export const pair=(a,b)=>`<div class="az-pair">${a}${b}</div>`
export const note=t=>`<p class="az-note">${t}</p>`
export const button=(key,label,primary=false)=>`<button class="${primary?'primary':'secondary'}" data-az="${h(key)}">${h(label)}</button>`
export const select=(key,label,values,chosen)=>`<label class="az-select">${h(label)}<select data-az-set="${key}" aria-label="${h(label)}">${values.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${h(v)}" ${String(chosen)===String(v)?'selected':''}>${h(t)}</option>`}).join('')}</select></label>`
export const tools=(...items)=>`<div class="az-tools">${items.join('')}</div>`
export const badge=(s,c='')=>`<span class="az-tag ${c}">${h(s)}</span>`
export const tiles=items=>`<div class="az-tiles">${items.map(([name,val,sub])=>`<div><span>${h(name)}</span><b>${h(val)}</b>${sub?`<small>${h(sub)}</small>`:''}</div>`).join('')}</div>`
export const table=(heads,rows,desc='集計結果')=>rows.length?`<div class="az-scroll" tabindex="0" role="region" aria-label="${h(desc)}"><table><thead><tr>${heads.map(x=>`<th scope="col">${h(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(line=>`<tr>${line.map((v,i)=>i?`<td>${v}</td>`:`<th scope="row">${v}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty()
const tip=t=>`data-tip="${h(t)}"`
export const svg=(title,w,height,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${height}" role="img" aria-label="${h(title)}" class="az-svg"><title>${h(title)}</title>${body}</svg>`
export const tx=(x,y,s,anchor='middle',fill='#47617e',size=13)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${h(s)}</text>`
const pt=(r,a,x=130,y=130)=>[x+r*Math.cos(a),y+r*Math.sin(a)]
const sector=(r,R,a,b)=>`M${pt(r,a)} L${pt(R,a)} A${R},${R} 0 ${b-a>Math.PI?1:0} 1 ${pt(R,b)} L${pt(r,b)} A${r},${r} 0 ${b-a>Math.PI?1:0} 0 ${pt(r,a)} Z`
export function ring(items,title,levels=false,solid=false){
 const total=items.reduce((a,x)=>a+x[1],0)
 if(!total)return empty()
 let angle=-Math.PI/2
 const body=items.map(([name,v,attr,children],i)=>{
   if(!v)return ''
   const end=angle+(2*Math.PI-.0001)*v/total
   const shape=(r,R,a,b,desc,props,alpha=1)=>`<path d="${sector(r,R,a,b)}" fill="${color(i)}" fill-opacity="${alpha}" stroke="white" stroke-width="1.4" ${tip(desc)} ${props||''}><title>${h(desc)}</title></path>`
   let out=shape(solid?.01:70,levels?96:116,angle,end,name+' '+n(v)+'件・'+pc(v,total),attr)
   if(levels&&children){
     let sub=angle
     children.forEach(([k,c,action],ix)=>{const stop=sub+(end-angle)*c/v;out+=shape(96,122,sub,stop,name+' ／ '+k+' '+c+'件',action,1-.13*(ix%5));sub=stop})
   }
   angle=end;return out
 }).join('')
 return `<div class="az-ring">${svg(title,260,260,body+(solid?'':tx(130,127,n(total),'middle','#152f50',26)+tx(130,150,'件')))}
   <div class="az-keys">${items.map(([label,v,attr],i)=>`<button ${attr||'disabled'}><i style="background:${color(i)}"></i><span>${h(label)}</span><b>${pc(v,total)}</b></button>`).join('')}</div></div>`
}
export function treemap(items){
 const total=items.reduce((a,x)=>a+x[1],0)
 if(!total)return empty()
 function cut(items,x,y,w,height){
   if(items.length===1){
     const [name,v,attr,i]=items[0],caption=name+' '+n(v)+'件'
     const limit=Math.floor((w-14)/15)
     return `<g ${attr||''} ${tip(caption)}><title>${h(caption)}</title><rect x="${x+1}" y="${y+1}" width="${Math.max(0,w-2)}" height="${Math.max(0,height-2)}" fill="${color(i)}" rx="3"/>
       ${height>22&&limit>=2?tx(x+w/2,y+height/2+(height>46?-3:5),name.length>limit?name.slice(0,limit-1)+'…':name,'middle','#fff',14):''}
       ${height>46&&w>60?tx(x+w/2,y+height/2+17,n(v)+'件','middle','#fff',13):''}</g>`
   }
   const sum=items.reduce((a,it)=>a+it[1],0)
   let k=1,m=items[0][1]
   while(k<items.length-1&&m<sum*.43)m+=items[k++][1]
   const q=m/sum,A=items.slice(0,k),B=items.slice(k)
   return w>height?cut(A,x,y,w*q,height)+cut(B,x+w*q,y,w*(1-q),height):cut(A,x,y,w,height*q)+cut(B,x,y+height*q,w,height*(1-q))
 }
 return svg('ツリーマップ・面積は求人件数',660,295,cut(items.map((it,i)=>[...it.slice(0,3),i]).filter(x=>x[1]>0),0,0,660,295))
}
export function bars(items,unit='件',max=0){
 if(!items.length)return empty()
 const peak=max||Math.max(1,...items.map(x=>x[1]||0))
 return `<div class="az-bars">${items.map(([label,v,attr,sub],i)=>`<button ${attr||'type="button"'} ${tip(label+'　'+fmt(v,unit))}>
  <span>${h(label)}</span><i><b style="width:${Math.min(100,100*(v||0)/peak)}%;background:${color(i%3)}"></b></i><strong>${fmt(v,unit)}</strong>${sub?`<small>${h(sub)}</small>`:''}</button>`).join('')}</div>`
}
export function line(name,values,xs,unit='件',paint=palette[0]){
 const hi=Math.max(1,...values.filter(Number.isFinite)),lo=Math.min(...values.filter(Number.isFinite),hi)
 const floor=Math.max(0,lo*.85),x=i=>55+390*i/Math.max(1,values.length-1),y=v=>155-124*(v-floor)/(hi-floor||1)
 return svg(name,480,194,[0,.5,1].map(k=>`<path d="M52 ${31+k*124}H455" stroke="#d9e5f1"/>`+tx(47,35+k*124,n(Math.round(hi-(hi-floor)*k)),'end')).join('')+
 values.map((v,i)=>!Number.isFinite(v)?'':(i&&Number.isFinite(values[i-1])?`<path d="M${x(i-1)} ${y(values[i-1])}L${x(i)} ${y(v)}" stroke="${paint}" stroke-width="3"/>`:'')+
 `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="${paint}" stroke="white" ${tip(xs[i]+' '+fmt(v,unit))}><title>${h(xs[i])} ${fmt(v,unit)}</title></circle>`+
 (i%2===0||i===values.length-1?tx(x(i),178,xs[i]):'')+(i===values.length-1?tx(x(i),y(v)-12,n(v),'middle',paint):'')).join(''))
}
export function radar(labels,a,b,comparison=null){
 const cx=comparison?180:230,cy=comparison?148:143
 const coords=(i,r)=>pt(r,-Math.PI/2+i*2*Math.PI/labels.length,cx,cy)
 const path=vs=>vs.map((v,i)=>coords(i,v)).join(' ')
 const net=[25,50,75,100].map(x=>`<polygon points="${path(labels.map(()=>x))}" fill="none" stroke="#ccd9e9"/>`).join('')
 const axes=labels.map((label,i)=>`<g ${tip(comparison?.tips[i]??(label+'　'+pct(a[i])+' / '+pct(b[i])))}><path d="M${cx} ${cy}L${coords(i,100)}" stroke="#d9e3f3"/>${tx(...coords(i,125),label,'middle','#47617e',comparison?14:13)}</g>`).join('')
 const series=[a,b].map((values,k)=>{
   const line=values.every(Number.isFinite)?`<polygon points="${path(values)}" stroke="${color(k)}" fill="${color(k)}" fill-opacity=".12" stroke-width="2.4"${comparison&&k?' stroke-dasharray="5 3"':''}/>`:''
   return line+values.map((v,i)=>{
     if(!Number.isFinite(v))return ''
     const [x,y]=coords(i,v)
     const marker=comparison&&k?'r="3.6" stroke="white" stroke-width="1"':'r="5"'
     return `<circle cx="${x}" cy="${y}" ${marker} fill="${color(k)}" ${tip(comparison?.tips[i]??(labels[i]+' '+pct(v)))}/>`
   }).join('')
 }).join('')
 return svg(comparison?.title??'地域と基準値の比較',cx*2,comparison?296:295,net+axes+series)
}
// Shares are apportioned in tenths of a percent, exactly as in the phase table.
export function phaseRadar(parts){
 if(!parts.length)return ''
 const max=Math.max(...parts.map(([,v])=>v))
 const step=max>500?200:100, rings=Math.max(2,Math.ceil(max/step))
 const outer=rings*step
 const point=(i,r)=>pt(r,-Math.PI/2+i*Math.PI*2/parts.length,198,175).map(v=>+v.toFixed(2))
 const shape=f=>parts.map(([,v],i)=>point(i,118*f(v))).join(' ')
 const grid=Array.from({length:rings},(_,i)=>`<polygon points="${shape(()=>(i+1)/rings)}" fill="none" stroke="${i===rings-1?'#b9cbe0':'#d6e1ef'}" stroke-width="1.3"/>`).join('')
 const rays=parts.map((_,i)=>`<path d="M198 175 L${point(i,118)}" stroke="#d5e1ef"/>`).join('')
 const area=`<polygon points="${shape(v=>v/outer)}" stroke="#2465df" stroke-width="2.8" stroke-linejoin="round" fill="#387af1" fill-opacity=".18"/>`
 const marks=parts.map(([name,v],i)=>{
   const [x,y]=point(i,118*v/outer)
   const [lx,ly]=point(i,i%2?164:i%4===0?153:154)
   const text=phaseText(v)
   return `<g class="az-phase-point" ${tip(name+'　'+text)}>
    <circle cx="${x}" cy="${y}" r="5.4" fill="#2365de" stroke="#fff" stroke-width="1.8"/>
    <circle cx="${x}" cy="${y}" r="11" fill="transparent"/>
    ${tx(lx,ly-3,name,'middle','#28476c',15)}
    <text x="${lx}" y="${ly+16}" text-anchor="middle" fill="#1f5cca" font-size="15" font-weight="650">${text}</text>
   </g>`
 }).join('')
 const scale=`中心 0%　外周 ${outer/10}%　目盛り ${step/10}ポイント刻み`
 return svg('開発工程の担当比率のレーダーチャート　'+scale,396,379,grid+rays+area+marks+tx(198,371,scale,'middle','#506985',13))
}
export function radarComparison(rows,local,reference,title,shortLabel=local){
 const key=(name,i)=>`<span class="az-trait-key"><i style="background:${color(i)}"></i>${h(name)}</span>`
 const names=[local,reference].map(key)
 const tips=rows.map(([,label,a,b,unit])=>`${label}　${local} ${fmt(a,unit)} / ${reference} ${fmt(b,unit)}`)
 const plot=radar(...[1,2,3].map(col=>rows.map(row=>row[col])),{tips,title})
 const body=rows.map(([no,label,a,b,unit],i)=>{
   const marks=[a,b].map((v,k)=>Number.isFinite(v)?`<b style="background:${color(k)};left:${v}%"></b>`:'').join('')
   return `<tr ${tip(tips[i])}><td>${no}</td><th scope="row">${h(label)}</th>
    <td aria-hidden="true"><span class="az-trait-scale">${marks}</span></td>
    <td>${fmt(a,unit)}</td><td>${fmt(b,unit)}</td></tr>`
 }).join('')
 return `<div class="az-traits"><div class="az-trait-grid">
  <figure>${plot}<figcaption>${names.join('')}</figcaption></figure>
  <div class="az-trait-frame"><table aria-label="${h(title)}">
   <colgroup><col><col><col><col><col></colgroup>
   <thead><tr><th scope="col">№</th><th scope="col">指標</th><th aria-hidden="true">比較（0〜100）</th>
   ${[key(shortLabel,0),names[1]].map(name=>`<th scope="col">${name}</th>`).join('')}</tr></thead>
   <tbody>${body}</tbody>
  </table></div>
 </div></div>`
}
export function gauge(value){
 if(value==null)return empty()
 return svg('長期掲載率',270,147,`<path d="M24 130A111 111 0 0 1 246 130" fill="none" stroke="#ebeff5" stroke-width="18" stroke-linecap="round"/>
 <path d="M24 130A111 111 0 0 1 246 130" fill="none" stroke="${value<25?'#14a08b':'#e98034'}" pathLength="100" stroke-dasharray="${value} 100" stroke-width="18" stroke-linecap="round" ${tip('長期掲載率 '+pct(value))}/>`+tx(135,108,pct(value),'middle','#173057',28)+tx(135,132,'0% 〜 100%'))
}
export function divergence(items,unit='件'){
 const peak=Math.max(1,...items.map(x=>Math.abs(x[1])))
 return `<div class="az-diverge">${items.map(([k,v])=>`<div ${tip(k+' '+diff(v,unit))}><span>${h(k)}</span><i><b style="width:${50*Math.abs(v)/peak}%;${v<0?'right:50%;background:#cf5864':'left:50%'}"></b></i><b>${diff(v,unit)}</b></div>`).join('')}</div>`
}
export function stacked(items){
 const sum=items.reduce((a,x)=>a+x[1],0)
 if(!sum)return empty()
 return `<div class="az-stacked">${items.map(([name,v,attr],i)=>v?`<button ${attr||''} style="width:${100*v/sum}%;background:${color(i)}" aria-label="${h(name)} ${n(v)}" ${tip(name+'　'+pc(v,sum))}></button>`:'').join('')}</div><div class="az-legend">${items.map(([name,v],i)=>`<span><i style="background:${color(i)}"></i>${h(name)} ${pc(v,sum)}</span>`).join('')}</div>`
}
export function dumbbell(items,a,b){
 return `<div class="az-legend"><span><i style="background:${color(0)}"></i>${h(a)}</span><span><i style="background:${color(1)}"></i>${h(b)}</span></div><div class="az-dots">${items.map(([name,v,w])=>`<div ${tip(name+' '+pct(v)+' / '+pct(w))}><span>${h(name)}</span><i>${[v,w].map((x,i)=>Number.isFinite(x)?`<b style="background:${color(i)};left:${x}%"></b>`:'').join('')}</i><span>${pct(v)} / ${pct(w)}</span></div>`).join('')}</div>`
}
export function makeUI(c){
 const links=[],charts=[]
 const go=(name,list,scope)=>list.length?`data-jump="${links.push({name,list,scope})-1}" aria-label="${h(name)}の求人 ${n(list.length)}件"`:''
 const link=(name,list,label=name,scope)=>list.length?`<button class="az-link" ${go(name,list,scope)}>${h(label)} ${I('chevron-right',13)}</button>`:h(label)
 function card(title,html,detail,rows=[],base=c.rows.length){
   const observations={...c.source,total:base,measure:title,definition:detail}
   const id=charts.push({title,html,detail,rows,base,observations})-1
   return `<section class="card az-card" data-fig="${id}"><div class="az-row"><h2>${h(title)}</h2><div class="az-tools">
     ${rows.length?`<button data-fig-csv="${id}" title="${h(title)}のCSV出力" aria-label="${h(title)}のCSV出力">CSV</button>`:''}
     ${html.includes('class="az-svg"')?`<button data-fig-save="${id}" title="グラフをSVGで保存" aria-label="${h(title)}の画像保存">${I('download',16)}</button>`:''}
     <button data-fig-zoom="${id}" aria-label="${h(title)}を拡大" title="拡大">${I('maximize',16)}</button>
     </div></div><div class="az-meta">${h(c.name)}　${h(c.month)}　${typeof base==='string'?h(base):'求人 '+n(base)+'件'}　·　サンプルデータ</div>
     <div class="az-body">${html}</div>${detail?note(h(detail)):''}</section>`
 }
 const items=(groups,limit=8)=>groups.filter(x=>x[1].length).slice(0,limit).map(([name,list])=>[name,list.length,go(name,list),pc(list.length,c.rows.length)])
 return {go,link,links,charts,card,items}
}
