import {repaint} from './viz-core.js'
import {day} from './work-model.js'
import {weeklyView,weeklyData} from './tracking-viz.js'
import {responseChart,stageChart,gantt,staffed,waitChart,cohortChart,bindMatch,promoChart,completion,pareto} from './operations-viz.js'

// Read-only illustrations use the same aggregation and rendering paths as each role's real records.
export function demoChart(node,id){
 const today='2026-11-30'
 const only=(text)=>{node.innerHTML=text}
 const examples=fn=>{
   repaint(node,fn)
   node.onchange=wrap(node.onchange)
   node.onclick=wrap(node.onclick)
 }
 function badge(){
   const badge=node.querySelector('.vz-tag')
   if(badge)badge.textContent='架空の表示例'
 }
 function wrap(callback){return ev=>{callback(ev);badge()}}
 const tasks=['社内システム保守','生産計画の自動化','クラウド基盤構築','車載ソフト評価','ネットワーク監視']
 if(id===8){
   const list=[0,0,0,0,1,1,1,2,3,4,7,null,null].map((d,i)=>({issuedAt:'2026-11-20 09:00',reply:d==null?null:{at:day('2026-11-20',d)+' 16:00'}}))
   examples(({mode})=>responseChart(list,false,mode))
 }
 if(id===9)examples(({month,step})=>stageChart([{month:'2026-10',counts:[30,24,16,11],candidate:[30,22,15,10],started:13},{month:'2026-11',counts:[28,19,9,6],candidate:[28,15,8,5],started:7}],month,step))
 if(id===10){
   const jobs=tasks.map((title,id)=>({id,title}))
   const records=jobs.map(({id})=>({job:id,owner:id%2?'担当B':'担当A',start:day(today,-60+id*10),end:day(today,23+id*11),
     replyBy:id%2?'':day(today,5+id*9),meetings:[{kind:'面談',status:'予定',date:day(today,3+id*8)}]}))
   examples(({lead,page})=>gantt(records,jobs,today,lead,page))
 }
 if(id===11)only(staffed(['社内SE','テスト','インフラ','開発'].map((role,i)=>({role,need:[9,8,6,12][i],filled:[6,8,4,9][i],gap:[3,0,2,3][i]}))))
 if(id===12)only(waitChart([1,2,3,5,5,7,7,9,10,10,11,12,14,14,15,16,17,18,20,23,25,29,45].map(days=>({days,waiting:true,p:{demo:true}}))))
 if(id===13){
   const trainingLog=[],placements=[],jobs=[{id:1,skills:'SQL'}]
   for(let i=0;i<7;i++)for(let k=0;k<12;k++){
      const person=i*12+k,end='2026-'+String(5+i).padStart(2,'0')+'-01'
      trainingLog.push({status:'修了',skills:'SQL',end,person})
      if(k%5!==0)placements.push({job:1,person,start:day(end,12+(k*13+i*8)%132)})
   }
   only(cohortChart({today,trainingLog,placements,jobs}))
 }
 if(id===14)bindMatch(node,{salary:450,max:60,ot:10,items:[{title:'社内システム保守',salary:480,travel:45,ot:15},{title:'ネットワーク監視',salary:510,travel:65,ot:10}]})
 if(id===15)only(promoChart([124,83,46]))
 if(id===16)only(completion({member:{},profiles:{engineer:{displayName:'例'}}},{me:{key:'a'},messages:Array.from({length:10},(_,i)=>({to:'a',read:i<7}))}))
 if(id===17)only(pareto(['勤務時間','通勤','研修','手続き','その他'].flatMap((category,i)=>Array.from({length:[16,12,6,5,3][i]},()=>({category})))))
 if(id===18){
   const counts=Object.fromEntries(weeklyData({},today).map(({week},i)=>[week,[20+i,10+i,6-i%4]]))
   only(weeklyView(weeklyData(counts,today),true))
 }
 badge()
}
