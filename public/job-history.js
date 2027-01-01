import {mix,byId} from './sample-seed.js'
// The simulated project history is independent of recruitment start/end dates.
// Use absolute months so dates shared by two windows retain identical observations.
export function observation(j,month){
  const t=Number(month.slice(0,4))*12+Number(month.slice(5))
  const key=byId(j)*8513+t
  if(mix(key)%100<9)return null
  const delayDays=mix(key+2093)%100<10?14+mix(key+399)%30:mix(key+2917)%14
  const severe=mix(key+5500)%100<4
  return (delayDays>=14?1:0)+(severe?2:0)
}
export function projectRecord(j,dates){
  const months=dates.map(date=>observation(j,date))
  const observed=months.filter(m=>m!=null).length,flagged=months.filter(Boolean).length
  return {j,id:j.id,company:j.company,hours:j.overtime,months,flagged,observed,rate:observed?100*flagged/observed:null}
}
