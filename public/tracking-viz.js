import {dateLabel as fullDay} from './calendar-model.js'
import {n,pc,no,foot,summary,svg,text,legend,blue,green,orange,grid,panel,scroll} from './viz-core.js'
import {tokyo,day} from './work-model.js'
import {stamp} from './iot-model.js'
export function monday(d){
 return day(d,-((new Date(d).getUTCDay()+6)%7))
}
export function weeklyData(counts,date=tokyo()){
 return Array.from({length:8},(_,i)=>{
   const week=day(monday(date),7*(i-7))
   const [total,yes,negative]=counts[week]||[0,0,0]
   const rated=yes+negative
   return {week,total,yes,rated,rate:rated?100*yes/rated:null}
 })
}
export function weeklyView(rows,demo=false){
 const x=i=>66+i*79,y=v=>140-1.04*v
 const sum=k=>rows.reduce((s,r)=>s+r[k],0)
 const line=svg(674,194,'直近8週間の解決率。評価なしの週は空白です。',[0,25,50,75,100].map(v=>text(42,y(v)+5,v+'%','end')+`<path d="M52 ${y(v)}H645" stroke="#dce7f7"/>`).join('')+
 rows.map(({rate,week},i)=>{
  const prev=rows[i-1]?.rate
  return text(x(i),166,fullDay(week).slice(5),'middle','#385578',12)+text(x(i),188,n(rows[i].rated)+'件','middle','#567393',13)+
   (rate==null?'':(prev==null?'':`<path d="M${x(i-1)} ${y(prev)}L${x(i)} ${y(rate)}" stroke="${blue}" stroke-width="3"/>`)+`<circle cx="${x(i)}" cy="${y(rate)}" r="5" fill="${green}"/>`+text(x(i),y(rate)-10,n(rate)+'%','middle',green))
 }).join(''))
 return panel(18,summary([['解決率',pc(sum('yes'),sum('rated'))],['評価済み',sum('rated')+'件'],['未評価率',pc(sum('total')-sum('rated'),sum('total'))]])+
 scroll(line,'週の開始日と評価件数',558)+
 (sum('rated')?'':foot('まだ評価がありません。回答の下で「解決した」「未解決」を選ぶと今週の点が表示されます。'))+
 foot('月曜始まりの8週間。解決率は評価済みの回答が分母です。未評価率は質問への回答全体が分母です。評価のない週は線をつなぎません。')+
 (demo?'':foot('このブラウザ内に週ごとの件数だけを保存します。質問や回答の本文は保存しません。'))+
 `<details><summary>週別の内訳</summary>${grid(['週の開始日','回答','評価済み','解決','解決率','未評価率'],rows.map(x=>[x.week,x.total,x.rated,x.yes,pc(x.yes,x.rated),pc(x.total-x.rated,x.total)]),'解決率の集計',525)}</details>`,demo?'表示例':'このブラウザ')
}
const storeKey='itja-answer-totals-v26'
let fallback={}
function readCounts(){
 try{
   const obj=JSON.parse(localStorage.getItem(storeKey)||'{}')
   if(!Object.values(obj).every(row=>Array.isArray(row)&&row.length===3&&row.every(x=>Number.isSafeInteger(x)&&x>=0)&&row[0]>=row[1]+row[2]))return {}
   return obj
 }catch{return fallback}
}
function writeCounts(week,previous,next){
  const counts=readCounts()
  const row=counts[week]??=[0,0,0]
  if(previous!=null&&row[previous])row[previous]--
  row[next]++
  for(const key of Object.keys(counts))if(key<day(monday(tokyo()),-49))delete counts[key]
  fallback=counts
  try{localStorage.setItem(storeKey,JSON.stringify(counts))}catch{}
}
export function newAnswer(){
  const week=monday(tokyo())
  writeCounts(week,null,0)
  return {week,choice:null}
}
export function mountWeekly(chart,box,answer){
 function draw(){
  chart.innerHTML=weeklyView(weeklyData(readCounts()))
  box.innerHTML=answer?`<div class="vz-feedback"><b>回答は役立ちましたか？</b>${['解決した','未解決'].map((label,i)=>`<button type="button" data-rating="${i+1}" aria-pressed="${answer.choice===i+1}">${label}</button>`).join('')}<span role="status">${answer.choice?'評価を反映しました':''}</span></div>`:''
 }
 box.onclick=e=>{
   const choice=Number(e.target.dataset.rating)
   if(!choice||choice===answer.choice)return
   writeCounts(answer.week,answer.choice,choice)
   answer.choice=choice
   draw()
 }
 draw()
}
export function thresholdStats(rows,key){
 const diffs=rows.slice(1).map((p,i)=>p.t-rows[i].t).filter(x=>x>0).sort((a,b)=>a-b)
 const cadence=diffs[Math.floor((diffs.length-1)/2)]||0
 const gaps=[],blocks=[[]],hours=new Map()
 let duration=0,count=0
 for(const [i,p] of rows.entries()){
   if(i&&cadence&&p.t-rows[i-1].t>cadence*1.8){gaps.push(i);blocks.push([])}
   blocks.at(-1).push(i)
   if(!p.flags.includes(key))continue
   count++
   const delta=rows[i+1]?.t-p.t
   if(delta>0&&delta<=cadence*1.8)duration+=delta
   const hour=stamp(p.t).slice(11,13)
   hours.set(hour,(hours.get(hour)||0)+1)
 }
 return {count,duration,gaps,blocks,hours:[...hours].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
}
export function exceedance(r,k){
 if(!r.count)return foot('9件目の計測からしきい値の超過状況を集計します。')
 const {count,duration,gaps,hours}=thresholdStats(r.rows,k)
 const period=duration>=60000?n(duration/60000)+'分':n(duration/1000)+'秒'
 return summary([['超過した計測',count+'件'],['推定超過時間',count&&!duration?'算出不可':period],['欠測区間',gaps.length+'か所']])+
  (hours.length?foot('超過の多い時間帯（日本時間）　'+hours.slice(0,3).map(([hour,c])=>hour+'時台 '+c+'件').join(' ／ ')):'')+
  foot('超過した点から次の測定までを加算します。末尾の点と、通常の測定間隔の1.8倍を超える区間は加算せず、欠測区間は線を切っています。')
}
