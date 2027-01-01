import {h,n,fmt,pct,pc,table,svg,tx,color,ranking,total,ratio,avg,m,tools,note} from './firm-common.js'
import {trained,entry} from './launch-model.js'
export const go=(k,label,v='',active=false)=>`<button type="button" class="${active?'primary':'secondary'}" data-lc="${k}" data-v="${h(v)}">${h(label)}</button>`
export const box=(title,html)=>`<section class="card az-card"><h2>${h(title)}</h2>${html}</section>`
export function pages(c,list,body,size=12){
 const last=Math.max(1,Math.ceil(list.length/size)),i=Math.min(c.state.page,last-1)
 return body(list.slice(i*size,(i+1)*size))+(last===1?'':tools(i?go('page','前へ',i-1):'',`<span>${i+1} / ${last} ページ　全${n(list.length)}件</span>`,i+1<last?go('page','次へ',i+1):''))
}
const title=t=>`data-tip="${h(t)}"`
export function columns(args,series=false){
 const count=args.length,peak=Math.max(1,...args.map(([,a,b])=>a+(b||0)))
 const w=Math.max(370,count*68),gap=w/count
 return svg('募集数の分布',w,232,`<path d="M0 185H${w}" stroke="#dae4f6"/>`+args.map(([label,a,b,attr],i)=>{
   const x=gap*(i+.5),v=a*145/peak,t=(b||0)*145/peak
   return `<g ${attr||''} ${title(label+' '+(series?'新卒 '+n(a)+'・中途 '+n(b):n(a)))}><rect x="${x-19}" width="38" y="${185-v}" height="${v}" rx="3" fill="${color(0)}"/><rect x="${x-19}" width="38" y="${185-v-t}" height="${t}" rx="3" fill="${color(1)}"/>${tx(x,175-v-t,n(a+(b||0)))}${tx(x,206,label.length>6?(i+1)+'位':label)}</g>`
 }).join(''))
}
export function area(values,xs){
 const max=Math.max(1,...values),p=values.map((v,i)=>[45+80*i,155-118*v/max])
 return svg('募集人数（人）',490,190,`<path d="M45 155 L${p.join(' ')} L445 155Z" fill="#d8f5ee"/><polyline points="${p.join(' ')}" stroke="#0f9989" fill="none" stroke-width="3"/>`+p.map(([x,y],i)=>`<g ${title(xs[i]+' '+n(values[i])+'人')}><circle cx="${x}" cy="${y}" r="5" fill="#0f9989"/>${tx(x,y-12,n(values[i]))}${tx(x,178,xs[i])}</g>`).join(''))
}
export function funnel(list){
 return svg('過去の選考実績',470,212,list.map(([k,v],i)=>{
  const size=140*v/(list[0][1]||1),next=140*(list[i+1]?.[1]??v)/(list[0][1]||1),y=4+i*41
  return `<g ${title(k+' '+n(v))}><path d="M${225-size} ${y}H${225+size}L${225+next} ${y+36}H${225-next}Z" fill="${color(i)}"/>${tx(5,y+23,k,'start')}${tx(455,y+23,n(v),'end')}</g>`
 }).join(''))
}
export function waterfall(list,u){
 const sum=list[0][1].length
 return `<div class="lc-fall">${list.map(([k,a],i)=>{
  const start=a.length,end=i?list[i-1][1].length:sum
  return `<button ${u.go(k,a)} ${title(k+' 残り'+n(start)+'件')}><span>${h(k)}</span><i><b style="left:${i?100*start/sum:0}%;width:${100*(i?end-start:sum)/sum}%;background:${i?'#ed9254':color(0)}"></b><em style="left:${100*start/sum}%"></em></i><strong>${n(start)}件<small>${i?' −'+n(end-start):''}</small></strong></button>`
 }).join('')}</div>`
}
export function quantiles(list,get){
 return list.map(([name,a])=>{
 const v=a.map(get).filter(Number.isFinite).sort((a,b)=>a-b)
 return [name,...[0,.25,.5,.75,1].map(t=>v[Math.round((v.length-1)*t)])]
 }).filter(a=>a[1]!=null)
}
export function boxes(list,unit){
 const peak=Math.max(...list.map(x=>x[5]),1),x=v=>155+350*v/peak
 return svg('最小・四分位・最大',580,list.length*48+15,list.map(([k,l,a,b,d,r],i)=>{
 const y=28+48*i
 return `<g ${title(k+' '+[l,a,b,d,r].join(' / ')+unit)}>${tx(4,y+4,k,'start')}<path d="M${x(l)} ${y}H${x(r)}m0 -6v12M${x(l)} ${y-6}v12" stroke="#426294"/><rect x="${x(a)}" y="${y-10}" width="${Math.max(x(d)-x(a),2)}" height="20" fill="#93baff"/><path d="M${x(b)} ${y-13}v26" stroke="#1356ca" stroke-width="3"/>${tx(572,y+5,n(b),'end')}</g>`
 }).join(''))
}
export function bubbles(groups,u){
 const plot=groups.map(([k,a])=>[k,a,total(a,j=>j.seats),ratio(a,trained)])
 const max=Math.max(...plot.map(x=>x[2]),1)
 return svg('横は募集人数、縦は研修率',560,265,'<path d="M66 16V224H536" fill="none" stroke="#bfcee0"/>'+tx(24,30,'100%')+tx(24,224,'0%')+tx(66,251,'0人')+tx(509,251,n(max)+'人')+plot.map(([k,a,v,w],i)=>{
 const x=84+420*v/max,y=204-165*w/100
 return `<g ${title(k+' '+n(v)+'人・研修 '+pct(w))} ${u.go(k,a)}><circle cx="${x}" cy="${y}" r="${Math.max(8,23*Math.sqrt(a.length/groups[0][1].length))}" fill="${color(i)}" fill-opacity=".64" stroke="#fff"/>${tx(x,y+4,i+1,'middle','#162950',12)}</g>`
 }).join(''))+tools(...groups.map(([k,a],i)=>u.link(k,a,(i+1)+' '+k)))
}
export function matrix(rows,fn,get,u){
 const cols=ranking(rows,get).slice(0,10).map(x=>x[0])
 const csv=[['区分',...cols]]
 const html=table(csv[0],ranking(rows,fn).slice(0,12).map(([k,a])=>{
   const rec=[k];csv.push(rec)
   return [h(k),...cols.map(t=>{
      const subset=a.filter(j=>get(j).includes(t)),v=subset.length
      rec.push(v)
      return `<button ${u.go(k+' × '+t,subset)} ${title(k+' × '+t+' '+n(v)+'件・'+pc(v,a.length))} class="lc-cell" style="background:rgba(33,100,225,${v?.1+.8*v/a.length:0});color:${v/a.length>.55?'white':'#183962'}">${n(v)}</button>`
   })]
 }))
 return {csv,html:cols.length?html:note('このジャンルの記載がありません。')}
}
export function flow(rows,left,right,u,network=false){
 const ls=ranking(rows,left).slice(0,8),rs=ranking(rows,right).slice(0,8)
 const height=Math.max(ls.length,rs.length)*56+20
 const nodes=list=>list.map(([k,a],i)=>({k,a,y:i*56+34,offset:i*56+16}))
 const l=nodes(ls),r=nodes(rs),scale=36/Math.max(1,...[...l,...r].map(o=>o.a.length))
 let path=''
 for(const a of l)for(const b of r){
   const part=a.a.filter(j=>right(j)===b.k)
   if(!part.length)continue
   const w=scale*part.length,y=network?a.y:a.offset+w/2,z=network?b.y:b.offset+w/2
   path+=`<path d="M197 ${y}C280 ${y} 316 ${z} 399 ${z}" stroke="${color(l.indexOf(a))}" opacity=".54" stroke-width="${network?Math.max(1,w/6):Math.max(.8,w)}" fill="none" ${u.go(a.k+' → '+b.k,part)} ${title(a.k+' → '+b.k+' '+n(part.length)+'件')}/>`
   a.offset+=w;b.offset+=w
 }
 return svg(network?'技術と職種のつながり':'前職と受入職種',600,height,path+[l,r].map((list,p)=>list.map(({k,a,y},i)=>{
 const x=p?399:197
 return `<g ${u.go(k,a)} ${title(k+' '+n(a.length)+'件')}>${network?`<circle cx="${x}" cy="${y}" r="7" fill="${color(i)}"/>`:`<rect x="${x-6}" y="${y-18}" width="12" height="36" rx="3" fill="${color(i)}"/>`}${tx(x+(p?15:-15),y+5,(k.length>14?k.slice(0,13)+'…':k)+' '+n(a.length),p?'start':'end','#183962',12)}</g>`
 }).join('')).join(''))
}
