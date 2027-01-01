export const leaveKinds=['有給休暇','病気欠勤','その他欠勤','遅刻','忌引き','早退']
export const leaveUnits=['終日','午前','午後','時間指定']
export const punchLabel=kind=>kind==='遅刻'?'出勤予定時刻':kind==='早退'?'退勤予定時刻':''
export const scopeName={provider:'派遣元',client:'派遣先'}
export const activeLeave=x=>['申請中','承認済み','本人記録'].includes(x.status)
export function leavePeriod(x){
  if(punchLabel(x.kind))return x.time+(x.kind==='遅刻'?' 出勤':' 退勤')
  return x.unit==='時間指定'?x.time+'〜'+x.until:x.unit
}
export function conflict(a,b){
  if(a.end<b.start||b.end<a.start)return false
  // Compare full intervals. A multi-day trip may finish before an afternoon off.
  const interval=x=>{
    const [from,to]=x.unit==='終日'?['00:00','24:00']:span(x)
    return [x.start+'T'+from,x.end+'T'+to]
  }
  // 午前/午後 are half-day categories. Timed requests use wall-clock intervals.
  const span=x=>x.kind==='遅刻'?['00:00',x.time]:x.kind==='早退'?[x.time,'24:00']:
    x.unit==='午前'?['00:00','12:00']:x.unit==='午後'?['12:00','24:00']:[x.time,x.until]
  const [a1,a2]=interval(a),[b1,b2]=interval(b)
  return a1<b2&&b1<a2
}
