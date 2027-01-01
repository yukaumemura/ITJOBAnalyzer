// Only registered schedules are editable. Meetings and tasks retain their original source.
export const calendarPages={calendar:'カレンダー',calendarNew:'予定登録',calendarHistory:'予定履歴',dispatchHistory:'派遣面談打ち合わせ履歴'}
export const meetingKinds=['業務打ち合わせ','職場見学','派遣面談','本人面談','三者面談','事前打ち合わせ','フォロー面談']
export const meetingStates=['調整中','確定','実施済み','延期','中止']
export const attendanceMethods=['未定','企業先訪問','オンライン','自社で実施','電話','その他']
export const meetingPlatforms=['Microsoft Teams（チームズ）','Zoom（ズーム）','Google Meet','Cisco Webex','LINE','その他']
export const isDispatch=e=>e.category==='dispatch'
export function meetingPreset(offer,actor,person,date){
 const {details:job,plan}=offer,guide=plan.guide||{},fixed=plan.fixed
 const start=fixed?fixed.slice(11,16):''
 const meet=start&&Number.isFinite(guide.minutes)?new Date(Date.parse(fixed.slice(0,16)+':00Z')-guide.minutes*60000).toISOString().slice(0,16):''
 const meetingKind=offer.path==='通常派遣'?'職場見学':'派遣面談'
 return {category:'dispatch',linkedOffer:offer.id,meetingKind,meetingState:fixed?'確定':'調整中',
  title:(meetingKind+' ／ '+job.title).slice(0,80),project:job.title.slice(0,180),
  destination:(job.client||'').slice(0,180),meetPlace:(guide.meet||'').slice(0,180),
  date:fixed?.slice(0,10)||date,time:start,meetTime:meet&&meet.slice(0,10)===fixed.slice(0,10)?meet.slice(11):'',
  venue:(guide.venue||'').slice(0,180),engineerName:person||'',salesRep:job.owner||'',
  companion:actor.desk==='engineer'?job.owner||'':person||''}
}
export const priorities={high:'高',normal:'中',low:'低'}
export const supplies=['印鑑','筆記用具','ノート']
export const priorityOf=e=>Object.hasOwn(priorities,e.priority)?e.priority:'normal'
export const startOf=e=>e.meetTime||e.time||''
export const weekday=date=>{
 const d=new Date(date+'T00:00:00Z')
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===date?'日月火水木金土'[d.getUTCDay()]+'曜日':''
}
export const dateLabel=d=>d.replaceAll('-','/')+'（'+weekday(d).slice(0,1)+'）'
export const timeLabel=e=>[e.meetTime&&e.meetTime+' 集合',e.time&&e.time+(e.endTime?'〜'+e.endTime:'')].filter(Boolean).join('　')||'終日'
export const supplyLabel=e=>[...(e.supplies||[]),e.otherSupply].filter(Boolean).join('、')
export const orderProblem=({meetTime,time,endTime})=>{
 if(meetTime&&time&&meetTime>time)return '集合時間は開始予定時刻と同じか、それより前にしてください。'
 if(endTime&&!time)return '終了予定時刻を入力する場合は、開始予定時刻も入力してください。'
 if(time&&endTime&&endTime<=time)return '終了予定時刻は開始予定時刻より後にしてください。'
 return ''
}
export const byTime=(a,b)=>(a.date+startOf(a)).localeCompare(b.date+startOf(b))
const normalize=s=>s.normalize('NFKC').toLowerCase().trim()
export function periodProblem({from,to}){
 if([from,to].some(d=>d&&(!weekday(d)||d<'2000-01-01'||d>'2099-12-31')))return '2000年から2099年までの日付を入力してください。'
 return from&&to&&from>to?'終了日は開始日以降の日付を選んでください。':''
}
export function historyRows(list,today,{query='',priority='',range='',sort='date',from='',to='',state=''}={}){
 const words=normalize(query).split(/\s+/)
 const personal=e=>!e.kind||e.kind==='個人'
 const rank=e=>personal(e)?Object.keys(priorities).indexOf(priorityOf(e)):3
 return list.filter(e=>{
   if(state&&e.meetingState!==state)return false
   if((from&&e.date<from)||(to&&e.date>to))return false
   if(priority&&(!personal(e)||priorityOf(e)!==priority))return false
   if(range==='future'&&e.date<today||range==='past'&&e.date>=today)return false
   const text=normalize([e.title,e.project,e.engineerName,e.salesRep,e.venue,e.attendance,e.visitCompany,e.platform,e.platformOther,e.meetingKind,e.meetingState,e.date,dateLabel(e.date),e.meetPlace,e.railCompany,e.railLine,e.railStation,e.destination,e.companion,e.contactName,supplyLabel(e),e.note].join(' '))
   return words.every(word=>text.includes(word))
 }).sort((a,b)=>sort==='priority'?rank(a)-rank(b)||byTime(a,b):sort==='oldest'?byTime(a,b):byTime(b,a))
}

// Compact posting calendars encode the number of jobs by intensity.
export function postingDay(date){
 const mark=weekday(date)[0]
 return Number(date.slice(-2))+'<span class="posting-dow">（'+mark+'）</span>'
}
export function postingHeat(date,ratio){
 const name=weekday(date)[0]
 const rgb=name==='日'?'184,39,65':name==='土'?'21,83,176':'37,112,150'
 const light=name==='日'?'#831c32':name==='土'?'#123d81':'#133346'
 const opacity=ratio>0.55 ? 0.76+0.22*ratio : 0.08+0.64*ratio
 return 'background:rgba('+rgb+','+opacity+');color:'+(ratio>.55?'white':light)
}
