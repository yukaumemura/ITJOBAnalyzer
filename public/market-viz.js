import {skillStats,group,roles} from './model.js'
import {phases,companyPhases,phaseText} from './process-model.js'
import {h,n,pc,no,foot,legend,blue,green,orange,slate,svg,text,panel,grid,scroll,select,dots,pairLegend,paginate,repaint} from './viz-core.js'

export function quantiles(numbers){
  const vs=numbers.filter(Number.isFinite).sort((a,b)=>a-b)
  if(!vs.length)return null
  return [0,.25,.5,.75,1].map(p=>{
    const rank=p*(vs.length-1),k=Math.floor(rank)
    return vs[k]+(rank-k)*((vs[k+1]??vs[k])-vs[k])
  })
}
const delta=(a,b,u='')=>a==null||b==null?'—':(a>b?'+':'')+n(a-b)+u
const med=(rows,k)=>quantiles(rows.map(j=>j[k]))?.[2]??null
export function waterfall(r){
  const {added,kept,lost}=r.flow
  const base=kept+lost,now=kept+added,max=Math.max(base,now,1)
  const title='前月末 '+n(base)+'件、当月のみ '+n(added)+'件、前月のみ '+n(lost)+'件、当月末 '+n(now)+'件'
  const metrics=[['前月差',delta(now,base,'件'),'当月末から前月末を引いた件数'],
    ['継続掲載',n(kept)+'件','前月末と当月末の両方に掲載された求人'],
    ['掲載の入れ替わり',n(added+lost)+'件','当月のみと前月のみを合わせた件数']]
  const totals=`<dl class="vz-flow-totals">${metrics.map(([name,value,hint])=>`<div title="${hint}"><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`
  const bars=[['前月末',base,slate,''],['当月のみ',added,green,'+'],['前月のみ',lost,orange,'−'],['当月末',now,blue,'']]
  const chart=`<div class="vz-flow-bars" role="group" aria-label="${title}">${bars.map(([label,count,color,sign])=>{
    const value=(count?sign:'')+n(count)+'件'
    return `<div class="vz-flow-row" title="${label}　${value}">
      <span>${label}</span><span aria-hidden="true" class="vz-flow-track"><i style="width:${100*count/max}%;background:${color}"></i></span>
      <strong>${value}</strong></div>`
  }).join('')}</div>`
  return panel(1,`<div class="vz-flow">${totals}${chart}</div>`+
    foot('前月末に「当月のみ」を足し、「前月のみ」を引くと当月末の件数になります。掲載の入れ替わりは、両月のどちらか一方に掲載された求人の合計です。採用人数は含みません。')+'<button data-act="indicators" data-id="13" class="textBtn">掲載の増減の見方と計算式</button>','月末比較')
}
export function boxData(rows,role){
 return [...group(rows.filter(j=>!role||j.role===role),'city')].map(([city,list])=>({city,count:list.length,q:quantiles(list.map(j=>j.salary))})).sort((a,b)=>a.city.localeCompare(b.city))
}
export function mountBoxes(node,r,data,role){
 const options=roles.filter(t=>r.areaRows.some(j=>j.role===t))
 const render=({job,pref,page})=>{
   const items=boxData(r.areaRows.filter(j=>!pref||j.pref===pref),job)
   items.sort((a,b)=>Number(b.city===r.city)-Number(a.city===r.city))
   const {rows,pager}=paginate(items,page,7)
   const max=Math.max(100,...items.map(x=>Math.ceil(x.q[4]/100)*100))
   const min=Math.min(max-100,...items.map(x=>Math.floor(x.q[0]/100)*100))
   const x=v=>185+(v-min)/(max-min)*425
   const label=id=>data.name('city',id)
   const graph=svg(730,52+rows.length*45,'各市区町村の年収下限の最小値・四分位数・中央値・最大値（万円）',
    text(4,18,'市区町村・件数','start')+text(720,18,'中央値','end')+
    Array.from({length:5},(_,i)=>{const v=min+i*(max-min)/4;return `<path d="M${x(v)} 29v${rows.length*45}" stroke="#e0e9f5"/>`+text(x(v),18,n(v))}).join('')+
    rows.map(({city,q,count},i)=>{
     const [l,a,b,c,d]=q.map(x),y=50+45*i
     return `<g><title>${h(label(city))}　${q.map(n).join(' / ')} 万円</title>${text(4,y+5,label(city),'start')+text(166,y+5,n(count)+'件','end')}
     <path d="M${l} ${y}H${d}M${l} ${y-7}v14M${d} ${y-7}v14" stroke="#5784c9" stroke-width="2"/>
     <rect x="${a}" y="${y-11}" width="${Math.max(1,c-a)}" height="22" rx="3" fill="${city===r.city?'#8fdacc':'#bad5ff'}" stroke="${city===r.city?green:blue}"/>
     <path d="M${b} ${y-12}v24" stroke="#123d94" stroke-width="3"/>${text(720,y+5,n(q[2])+'万円','end',blue,15)}</g>`
    }).join(''))
   const mobile=rows.map(({city,q,count})=>{
     const [l,a,b,c,d]=q.map(v=>6+(v-min)/(max-min)*288)
     const color=city===r.city?green:blue
     return `<div><span>${h(label(city))}　${n(count)}件</span><strong>中央値 ${n(q[2])}万円</strong></div>`+
       svg(300,25,q.map(n).join(' / ')+' 万円',`<path d="M${l} 12H${d}M${l} 6v12M${d} 6v12" stroke="#648ec6" stroke-width="1.5"/>
       <rect x="${a}" y="4" width="${Math.max(c-a,1)}" height="16" rx="2" fill="${color}" fill-opacity=".28" stroke="${color}"/>
       <path d="M${b} 3v18" stroke="#112f64" stroke-width="2.5"/>`)
   }).join('')
   const tools=`<div class="vz-actions">${!r.pref?select('pref','比較する都道府県',data.prefs.map(p=>[p.id,p.name]),pref):''}${select('job','職種を比較',options,job)}</div>`
   return panel(2,foot('勤務地以外の条件を引き継ぎ、同じ職種の求人で比較します。箱は中央50%、太線は中央値、両端は最小値と最大値です。')+
    (rows.length?`<div class="vz-standard">${graph}</div><div class="vz-mini-box"><div>${n(min)}万円<span>${n((min+max)/2)}万円</span>${n(max)}万円</div>${mobile}</div>`+pager+`<details><summary>金額の内訳を表示</summary>${grid(['市区町村','件数','最小','第1四分位','中央値','第3四分位','最大'],rows.map(v=>[label(v.city),v.count,...v.q.map(n)]),'年収の内訳・万円',615)}</details>`:no('この職種の求人がありません。')),'万円',tools)
 }
 repaint(node,render,{job:role||options[0]||'',pref:r.pref||(r.areaRows.some(j=>j.pref==='23'&&j.role===(role||options[0]))?'23':r.areaRows.find(j=>j.role===(role||options[0]))?.pref||'23'),page:0})
}
export function deptChart(rows){
 const groups=[...group(rows,'dept')]
 return panel(4,groups.length?grid(['部署','案件数',...phases],groups.map(([name,list])=>[name,n(list.length),...companyPhases(list).map(x=>heatValue(x))]),'部署ごとの想定工数の割合',920)+foot('1求人を1案件として工程比率を平均しています。濃い青ほど担当比率が高く、各行の合計は100%です。実績工数は未収録です。'):no())
}
function heatValue(v){
 return `<span class="vz-heat" style="background:rgba(23,92,206,${.07+.93*Math.min(1,v/390)});color:${v>216?'white':'#153662'}">${phaseText(v)}</span>`
}
export function mountCompare(root,base,byCompany,data,enrich){
 const choices=roles.filter(x=>base.some(j=>j.role===x))
 repaint(root,({job})=>{
   const list=rows=>rows.filter(j=>!job||j.role===job).map(enrich)
   const region=list(base)
   const items=byCompany.map(s=>({title:data.name('company',s.id),rows:list(s.list)}))
   const charts=[['salary','年収下限','万円'],['overtime','月間残業','時間']].map(([k,title,u])=>{
     const b=med(region,k),values=items.map(x=>med(x.rows,k)),max=Math.max(1,b,...values)*1.08
     return `<h3>${title}の中央値 <small>地域全体 ${b==null?'—':n(b)+u}</small></h3>`+
      grid(['企業','企業 / 地域','中央値','地域差','記載 / 求人','記載率'],items.map(({title,rows},i)=>{
        const a=values[i],known=rows.filter(j=>j[k]!=null).length
        return [title,dots(a,b,max),a==null?'—':n(a)+u,delta(a,b,u),n(known)+' / '+n(rows.length),pc(known,rows.length)]
      }),title+'と地域の比較',680)
   }).join('')
   return panel(5,items.length?pairLegend('選択企業','地域全体')+charts+foot('同一の地域・検索条件で比較。未記載は中央値から除外し、記載件数が少ない場合は参考値として扱います。'):no('下の一覧から企業を選んでください。'),'サンプル求人',select('job','比較する職種',[['','全職種'],...choices],job))
 },{job:''})
}
export function mountTraining(root,rows){
 repaint(root,({rule})=>{
   const subset=rows.filter(j=>!rule||Boolean(j.must.length)===(rule==='required'))
   const byRole=[...group(subset,'role')]
   const body=byRole.map(([name,list])=>{
    const yes=list.filter(j=>j.training&&j.training!=='未確認'&&j.training!=='なし').length
    const none=list.filter(j=>j.training==='なし').length,unknown=list.length-yes-none
    return [name,`<div class="vz-stack">${[yes,none,unknown].map((v,i)=>`<i style="width:${v/list.length*100}%;background:${[blue,orange,'#dbe5f2'][i]}"></i>`).join('')}</div>`,pc(yes,list.length),n(yes),n(none),n(unknown),n(list.length)]
   })
   return panel(6,body.length?legend([blue,'研修あり'],[orange,'なしと明記'],['#dbe5f2','記載なし・未確認'])+
    grid(['職種','構成比','研修あり率','あり','なし','未確認','求人計'],body,'職種別の研修記載率',665)+foot('選択した募集区分の職種別求人件数が分母です。必須ライセンスの記載には免許も含みます。'):no(),
    n(subset.length)+'件',select('rule','ライセンス',[['','すべて'],['required','必須の記載あり'],['none','必須の記載なし']],rule))
 },{rule:''})
}
export function ranked(rows,kind){
 let rank=0,last=null
 return skillStats(rows,kind).map((s,i)=>{
   if(s.count!==last)rank=i+1
   last=s.count
   return {...s,rank}
 })
}
export function slopes(now,prior,kind,month){
 const curr=ranked(now,kind),old=ranked(prior,kind)
 const keys=[...new Set([...curr.slice(0,8),...old.slice(0,8)].map(x=>x.id))]
 const left=old.filter(x=>keys.includes(x.id)),right=curr.filter(x=>keys.includes(x.id))
 const y=i=>55+i*39
 const visual=svg(810,43+39*keys.length,'前月と当月のスキル別求人件数、順位、構成比',
 text(9,20,'前月　'+n(prior.length)+'件','start')+text(800,20,month.replace('-','/')+'　'+n(now.length)+'件','end')+
 keys.map(key=>{
  const l=left.findIndex(x=>x.id===key),r=right.findIndex(x=>x.id===key)
  const c=l<0?green:r<0?orange:left[l].rank===right[r].rank?slate:left[l].rank>right[r].rank?green:orange
  const side=(x,i,pos)=>i<0?'':`<circle cx="${pos?492:318}" cy="${y(i)}" r="4.5" fill="${c}"/>`+
    text(pos?507:304,y(i)+5,x.rank+'位 '+x.name,pos?'start':'end','#1c3450')+
    text(pos?800:10,y(i)+5,n(x.count)+'件 '+n(x.rate)+'%',pos?'end':'start')
  return (l>=0&&r>=0?`<path d="M318 ${y(l)}L492 ${y(r)}" stroke="${c}" stroke-width="2.5"/>`:'')+side(left[l],l,false)+side(right[r],r,true)
 }).join(''))
 return panel(7,keys.length?legend([green,'順位上昇・新規'],[slate,'同順位'],[orange,'順位下降・掲載終了'])+scroll(visual,'スキル順位の変化',755)+foot('各月の上位8項目のいずれかに入ったスキルを表示。同じ件数は同順位。割合は各月の全該当求人に占める記載率です。片方の月に記載がない場合、点だけを表示します。'):no(),kind==='language'?'言語':'フレームワーク')
}
