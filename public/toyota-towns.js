// These are local search keys, not municipal codes or official addresses.
export const toyota='23211'
export const toyotaTowns=[
  ['01','元町'],['02','細谷町'],['03','鴻ノ巣町'],['04','トヨタ町'],['05','和会町'],
  ['06','若宮町'],['07','貞宝町'],['08','広瀬町'],['09','亀首町'],['10','飯野町'],
  ['11','深見町'],['12','神池町'],['13','堤町'],['14','上郷町'],['15','吉原町'],
  ['16','広久手町'],['17','西新町'],['18','久岡町'],['19','小坂本町'],['20','西町'],
  ['21','下市場町']
].map(([key,name])=>[toyota+'-T'+key,name])
const names=new Map(toyotaTowns)
export const isToyotaTown=id=>names.has(id)
export const townLabel=id=>names.has(id)?'豊田市'+names.get(id):''

// Sample catalog only. Assign recurring sites first to cover every town
// in every available report, then place the remaining sites in stable ID order.
export function assignSampleTowns(posts,days,siteKey){
  const sites=new Map()
  for(const j of posts){
    if(j.city!==toyota)continue
    const key=siteKey(j)
    if(!sites.has(key))sites.set(key,{jobs:[],active:new Set()})
    const site=sites.get(key)
    site.jobs.push(j)
    for(const day of days)if(j.from<=day&&day<j.until)site.active.add(day)
  }
  const keys=[...sites.keys()].sort().sort((a,b)=>sites.get(b).active.size-sites.get(a).active.size)
  keys.forEach((k,i)=>{
    const [id]=toyotaTowns[i%toyotaTowns.length]
    for(const j of sites.get(k).jobs)j.town=id
  })
}
