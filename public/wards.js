// The five digits identify one ward even when the name occurs in several cities.
// Local authority codes from MLIT PLATEAU and the Hamamatsu 2024 reorganization.
// https://www.mlit.go.jp/plateaudocument01-01/Contents/コードリスト/Common_localPublicAuthorities.html
// https://www.e-stat.go.jp/municipalities/cities/absorption-separation-of-municipalities/22140
import {toyota,isToyotaTown,townLabel} from './toyota-towns.js'
export const tokyo='13100'
export const metros=[
  ['01100','札幌市',[['01101','中央区'],['01102','北区'],['01103','東区'],['01104','白石区'],['01105','豊平区'],['01106','南区'],['01107','西区'],['01108','厚別区'],['01109','手稲区'],['01110','清田区']]],
  ['04100','仙台市',[['04101','青葉区'],['04102','宮城野区'],['04103','若林区'],['04104','太白区'],['04105','泉区']]],
  ['11100','さいたま市',[['11101','西区'],['11102','北区'],['11103','大宮区'],['11104','見沼区'],['11105','中央区'],['11106','桜区'],['11107','浦和区'],['11108','南区'],['11109','緑区'],['11110','岩槻区']]],
  ['12100','千葉市',[['12101','中央区'],['12102','花見川区'],['12103','稲毛区'],['12104','若葉区'],['12105','緑区'],['12106','美浜区']]],
  ['13100','東京23区',[['13101','千代田区'],['13102','中央区'],['13103','港区'],['13104','新宿区'],['13105','文京区'],['13106','台東区'],['13107','墨田区'],['13108','江東区'],['13109','品川区'],['13110','目黒区'],['13111','大田区'],['13112','世田谷区'],['13113','渋谷区'],['13114','中野区'],['13115','杉並区'],['13116','豊島区'],['13117','北区'],['13118','荒川区'],['13119','板橋区'],['13120','練馬区'],['13121','足立区'],['13122','葛飾区'],['13123','江戸川区']]],
  ['14100','横浜市',[['14101','鶴見区'],['14102','神奈川区'],['14103','西区'],['14104','中区'],['14105','南区'],['14106','保土ケ谷区'],['14107','磯子区'],['14108','金沢区'],['14109','港北区'],['14110','戸塚区'],['14111','港南区'],['14112','旭区'],['14113','緑区'],['14114','瀬谷区'],['14115','栄区'],['14116','泉区'],['14117','青葉区'],['14118','都筑区']]],
  ['14130','川崎市',[['14131','川崎区'],['14132','幸区'],['14133','中原区'],['14134','高津区'],['14135','多摩区'],['14136','宮前区'],['14137','麻生区']]],
  ['14150','相模原市',[['14151','緑区'],['14152','中央区'],['14153','南区']]],
  ['15100','新潟市',[['15101','北区'],['15102','東区'],['15103','中央区'],['15104','江南区'],['15105','秋葉区'],['15106','南区'],['15107','西区'],['15108','西蒲区']]],
  ['22100','静岡市',[['22101','葵区'],['22102','駿河区'],['22103','清水区']]],
  ['22130','浜松市',[['22138','中央区'],['22139','浜名区'],['22140','天竜区']]],
  ['23100','名古屋市',[['23101','千種区'],['23102','東区'],['23103','北区'],['23104','西区'],['23105','中村区'],['23106','中区'],['23107','昭和区'],['23108','瑞穂区'],['23109','熱田区'],['23110','中川区'],['23111','港区'],['23112','南区'],['23113','守山区'],['23114','緑区'],['23115','名東区'],['23116','天白区']]],
  ['26100','京都市',[['26101','北区'],['26102','上京区'],['26103','左京区'],['26104','中京区'],['26105','東山区'],['26106','下京区'],['26107','南区'],['26108','右京区'],['26109','伏見区'],['26110','山科区'],['26111','西京区']]],
  ['27100','大阪市',[['27102','都島区'],['27103','福島区'],['27104','此花区'],['27106','西区'],['27107','港区'],['27108','大正区'],['27109','天王寺区'],['27111','浪速区'],['27113','西淀川区'],['27114','東淀川区'],['27115','東成区'],['27116','生野区'],['27117','旭区'],['27118','城東区'],['27119','阿倍野区'],['27120','住吉区'],['27121','東住吉区'],['27122','西成区'],['27123','淀川区'],['27124','鶴見区'],['27125','住之江区'],['27126','平野区'],['27127','北区'],['27128','中央区']]],
  ['27140','堺市',[['27141','堺区'],['27142','中区'],['27143','東区'],['27144','西区'],['27145','南区'],['27146','北区'],['27147','美原区']]],
  ['28100','神戸市',[['28101','東灘区'],['28102','灘区'],['28105','兵庫区'],['28106','長田区'],['28107','須磨区'],['28108','垂水区'],['28109','北区'],['28110','中央区'],['28111','西区']]],
  ['33100','岡山市',[['33101','北区'],['33102','中区'],['33103','東区'],['33104','南区']]],
  ['34100','広島市',[['34101','中区'],['34102','東区'],['34103','南区'],['34104','西区'],['34105','安佐南区'],['34106','安佐北区'],['34107','安芸区'],['34108','佐伯区']]],
  ['40100','北九州市',[['40101','門司区'],['40103','若松区'],['40105','戸畑区'],['40106','小倉北区'],['40107','小倉南区'],['40108','八幡東区'],['40109','八幡西区']]],
  ['40130','福岡市',[['40131','東区'],['40132','博多区'],['40133','中央区'],['40134','南区'],['40135','西区'],['40136','城南区'],['40137','早良区']]],
  ['43100','熊本市',[['43101','中央区'],['43102','東区'],['43103','西区'],['43104','南区'],['43105','北区']]],
].map(([id,name,wards])=>({id,name,pref:id.slice(0,2),wards}))
export const metroById=new Map(metros.map(g=>[g.id,g]))
const wardById=new Map(metros.flatMap(g=>g.wards.map(([id,name])=>[id,{id,name,group:g.id,city:g.name}])))
export function wardLabel(id){
  if(id===tokyo)return '東京23区'
  const ward=wardById.get(id)
  if(!ward)return ''
  return (ward.group===tokyo?'':ward.city)+ward.name
}
export function isTokyoWard(id){return wardById.get(id)?.group===tokyo}
export function isWardFilter(id){return id===tokyo||wardById.has(id)&&!isTokyoWard(id)}
export function belongsTo(id){return isToyotaTown(id)?toyota:wardById.get(id)?.group}
export const jobCity=(name,j)=>townLabel(j.town)||wardLabel(j.ward)||name('city',j.city)
export function inLocations(places,j){
  return !places.size||places.has(j.pref)||places.has(j.city)||places.has(j.ward)||places.has(j.town)||
    (places.has(tokyo)&&isTokyoWard(j.city))
}

// Add detail to the fictional data only. Never assign a ward to a real posting.
// Keep original posting IDs, months and nationwide totals. A branch stays in
// the same ward for every reporting month, including the historical cohorts.
export function assignSampleWards(cities,postings,days){
  const added=metroById.get(tokyo).wards.filter(([id])=>!cities.some(c=>c.id===id))
  const companies=new Map()
  for(const j of postings){
    if(!metroById.has(j.city)&&!isTokyoWard(j.city))continue
    if(!companies.has(j.city))companies.set(j.city,new Map())
    const sites=companies.get(j.city)
    let mask=sites.get(j.company)||0
    for(let i=0;i<days.length;i++)if(j.from<=days[i]&&j.until>days[i])mask|=1<<i
    sites.set(j.company,mask)
  }
  const bySite=new Map()
  let i=0
  for(const [city,orgs] of companies){
    const group=metroById.get(city)
    const keys=[...orgs.keys()].sort().sort((a,b)=>orgs.get(b)-orgs.get(a))
    for(const [index,key] of keys.entries()){
      if(group)bySite.set(city+key,group.wards[index%group.wards.length][0])
      else if(added.length&&orgs.get(key)===(1<<days.length)-1&&index%8===5)bySite.set(city+key,added[i++%added.length][0])
    }
  }
  for(const j of postings){
    if(isTokyoWard(j.city))j.city=bySite.get(j.city+j.company)||j.city
    if(isTokyoWard(j.city))j.ward=j.city
    else if(metroById.has(j.city))j.ward=bySite.get(j.city+j.company)
  }
  for(const [id,name] of added)cities.push({id,pref:'13',name,weight:0})
}
