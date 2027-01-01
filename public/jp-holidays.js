// Japan civil dates, 2000–2099. Keep unannounced years marked as projections.
// https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html
export const announcedThrough=2027
export function holidays(year){
  const y=Number(year),days=new Map()
  if(!Number.isInteger(y)||y<2000||y>2099)return days
  const date=(m,d)=>new Date(Date.UTC(y,m-1,d))
  const key=d=>d.toISOString().slice(0,10)
  const add=(m,d,label)=>days.set(key(date(m,d)),label)
  const monday=(m,n)=>1+(8-date(m,1).getUTCDay())%7+7*(n-1)
  const equinox=base=>Math.floor(base+0.242194*(y-1980)-Math.floor((y-1980)/4))
  add(1,1,'元日')
  add(1,monday(1,2),'成人の日')
  add(2,11,'建国記念の日')
  if(y<=2018)add(12,23,'天皇誕生日')
  if(y>=2020)add(2,23,'天皇誕生日')
  add(3,equinox(20.8431),'春分の日')
  add(4,29,y<2007?'みどりの日':'昭和の日')
  add(5,3,'憲法記念日')
  if(y>=2007)add(5,4,'みどりの日')
  add(5,5,'こどもの日')
  if(y===2019){
    add(5,1,'天皇の即位の日')
    add(10,22,'即位礼正殿の儀の行われる日')
  }
  if(y===2020||y===2021){
    add(7,y===2020?23:22,'海の日')
    add(7,y===2020?24:23,'スポーツの日')
    add(8,y===2020?10:8,'山の日')
  }else{
    add(7,y<2003?20:monday(7,3),'海の日')
    if(y>=2016)add(8,11,'山の日')
    add(10,monday(10,2),y<2020?'体育の日':'スポーツの日')
  }
  add(9,y<2003?15:monday(9,3),'敬老の日')
  add(9,equinox(23.2488),'秋分の日')
  add(11,3,'文化の日')
  add(11,23,'勤労感謝の日')
  const national=new Set(days.keys())
  const plus=(d,n)=>key(new Date(Date.parse(d)+n*86400000))
  for(const d of national){
    if(new Date(d).getUTCDay()!==0)continue
    let next=plus(d,1)
    if(y>=2007)while(national.has(next))next=plus(next,1)
    if(!days.has(next))days.set(next,'振替休日')
  }
  for(const d of national){
    const between=plus(d,1)
    if(national.has(plus(d,2))&&!days.has(between)&&new Date(between).getUTCDay()!==0)
      days.set(between,'国民の休日')
  }
  return days
}
