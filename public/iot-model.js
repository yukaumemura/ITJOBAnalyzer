export const header='timestamp,latency_ms,loss_pct'
export const metrics={latency:{name:'通信遅延',unit:'ms',floor:10},loss:{name:'パケット損失率',unit:'%',floor:0.5}}
export const stamp=t=>new Date(t+32400000).toISOString().slice(0,19).replace('T',' ')
export function demo(siteId,date){
 const seed=[...siteId].reduce((n,c)=>n+c.charCodeAt(0),0),start=Date.parse(date+'T00:00:00+09:00')
 const peak=12+seed%6
 return Array.from({length:24},(_,i)=>{
   const k= [22,61,35][i-peak]||0
   return {t:start+i*3600000,latency:14+seed%8+(i*11+seed)%7+k,loss:((i+seed)%4+Math.round(k*.6))/10}
 })
}
export function parseLine(line){
 const cols=line.split(',').map(s=>s.trim())
 if(cols.length!==3)throw Error('3列のカンマ区切りにしてください。')
 const [date,ms,pct]=cols
 const fmt=/^20\d\d-\d\d-\d\d[T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)?$/
 const n=/^\d{1,7}(?:\.\d{1,5})?$/
 const value=date.replace(' ','T'),t=Date.parse(value+(/Z$|[+-]\d\d:\d\d$/.test(value)?'':'+09:00'))
 const d=Date.parse(date.slice(0,10)+'T00:00:00Z')
 if(!fmt.test(date)||!Number.isFinite(t)||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==date.slice(0,10))throw Error('時刻を確認してください。')
 if(!n.test(ms)||!n.test(pct)||+ms>600000||+pct>100)throw Error('遅延は0〜600000ミリ秒、損失率は0〜100%で指定してください。')
 return {t,latency:+ms,loss:+pct}
}
export function parseCSV(text){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
 if(lines.shift()?.trim()!==header)throw Error('見出しを '+header+' にしてください。')
 if(!lines.length||lines.length>1440)throw Error('1〜1,440件のデータを指定してください。')
 let last=-Infinity
 return lines.map((s,i)=>{
   try{const point=parseLine(s)
     if(point.t<=last)throw Error('重複のない時刻の昇順にしてください。')
     last=point.t;return point
   }catch(err){throw Error((i+2)+'行目　'+err.message)}
 })
}
export function csv(points){
 return header+'\n'+points.map(p=>[new Date(p.t).toISOString(),p.latency,p.loss].join(',')).join('\n')+'\n'
}
function median(a){
 const b=[...a].sort((a,b)=>a-b),h=Math.floor(b.length/2)
 return b.length%2?b[h]:(b[h]+b[h-1])/2
}
// Compare each observation only with preceding readings. The floors avoid zero-MAD alerts.
export function monitor(points,sensitivity=4){
 const rows=points.map((p,i)=>{
   const window=points.slice(Math.max(0,i-24),i)
   const signal={...p,flags:[],limits:{}}
   if(window.length<8)return signal
   for(const [key,m] of Object.entries(metrics)){
     const values=window.map(r=>r[key]),mid=median(values),mad=median(values.map(v=>Math.abs(v-mid)))
     const limit=mid+Math.max(m.floor,sensitivity*1.4826*mad)
     signal.limits[key]=limit
     if(p[key]>limit)signal.flags.push(key)
   }
   return signal
 })
 return {rows,last:rows.at(-1),events:rows.filter(r=>r.flags.length),count:Math.max(0,rows.length-8)}
}
export function note(result,source){
 const {rows,last,events,count}=result
 if(!last)return '計測データを待っています。'
 const s=[source+' ／ '+stamp(rows[0].t)+' 〜 '+stamp(last.t)+'（日本時間）',
 '計測 '+rows.length+'件・判定対象 '+count+'件・要確認 '+events.length+'件。']
 if(!count)s.push('基準を作成中です。9件目から判定します。')
 else if(events.length){
  const x=events.at(-1)
  s.push('直近の要確認は'+stamp(x.t)+'。'+x.flags.map(k=>metrics[k].name+' '+x[k]+metrics[k].unit).join('、')+'。')
  s.push('同時刻の保守作業や回線利用状況を確認し、再測定の要否を担当者に相談してください。')
 }else s.push('判定対象には基準を超える値がありません。')
 s.push('通信の変化から原因、社員の勤務実績、人員不足は判定できません。')
 return s.join('\n')
}
