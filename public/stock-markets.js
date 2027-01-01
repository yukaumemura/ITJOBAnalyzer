// Company profiles and search use the same identifiers. Absence is different from 非上場.
export const exchanges=['東証プライム','東証スタンダード','東証グロース','名証','札証','福証']
export const listingChoices=[...exchanges,'非上場']
export const filterChoices=['上場',...listingChoices,'未設定']
export const listingText=values=>values?.length?values.join('・'):'未設定'
export function validListing(values){
  return Array.isArray(values)&&values.length<=4&&values.every(x=>listingChoices.includes(x))&&
    new Set(values).size===values.length&&(!values.includes('非上場')||values.length===1)&&
    values.filter(x=>x.startsWith('東証')).length<=1
}
export function inMarket(values,market){
  if(!market)return true
  if(market==='上場')return values.some(x=>exchanges.includes(x))
  return market==='未設定'?!values.length:values.includes(market)
}
export function sampleMarkets(k){
  // Preserve the Ver.46 sample's listed/unlisted flag and simulated ticker.
  if(k%3!==1)return ['非上場']
  const seq=(k-1)/3
  const first=exchanges[[0,1,0,2,1,2,3,0,4,1,2,5][seq%12]]
  return seq%13===4?[first,'名証'].filter((m,i,a)=>a.indexOf(m)===i):[first]
}
export const coreName=name=>String(name||'').normalize('NFKC').trim()
 .replace(/^(?:株式会社|合同会社|有限会社|一般社団法人|\([株有合]\))\s*/u,'')
 .replace(/\s*(?:株式会社|合同会社|有限会社|一般社団法人|\([株有合]\))$/u,'').trim()
export const nameKey=name=>coreName(name).replace(/\s/g,'').toUpperCase()
export function profileDirectory(companies,profiles){
 const byName=new Map(), linked=new Map(), separate=[]
 for(const item of companies){
   const name=nameKey(item.name)
   byName.set(name,byName.has(name)?null:item.id)
 }
 for(const item of profiles){
   const key=nameKey(item.name)
   const id=byName.get(key)
   if(id&&key&&profiles.filter(p=>nameKey(p.name)===key).length===1)linked.set(id,item)
   else separate.push(item)
 }
 return {linked,separate}
}
