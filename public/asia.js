// Country names are browsing aids. Only the unique workplace-language IDs are filters.
// Examples, not an exhaustive list of languages or a classification of official status.
export const moreSpoken={
  nan:'台湾語',hak:'客家語',ug:'ウイグル語',bo:'チベット語',
  jv:'ジャワ語',fil:'フィリピノ語',ceb:'セブアノ語',tet:'テトゥン語',
  mr:'マラーティー語',gu:'グジャラート語',kn:'カンナダ語',ml:'マラヤーラム語',
  pa:'パンジャーブ語',dz:'ゾンカ語',dv:'ディベヒ語',prs:'ダリー語',ps:'パシュトー語',
  tk:'トルクメン語',ky:'キルギス語',tg:'タジク語',
  az:'アゼルバイジャン語',hy:'アルメニア語',ka:'ジョージア語',
  sah:'サハ語',bua:'ブリヤート語'
}
const areas=[
  ['東アジア',[
    ['日本','ja','日本国 にほん にっぽん Japan'],
    ['韓国','ko','大韓民国 South Korea'],
    ['北朝鮮','ko','朝鮮民主主義人民共和国 North Korea',{ko:'朝鮮語'}],
    ['中国','zh yue hak ug bo mn','中華人民共和国 China'],
    ['モンゴル','mn','Mongolia'],
    ['台湾','zh nan hak','たいわん Taiwan'],
    ['香港','yue zh en','ホンコン Hong Kong'],
    ['マカオ','yue zh pt en','澳門 Macao Macau']
  ]],
  ['東南アジア',[
    ['タイ','th','Thailand'],['ベトナム','vi','Vietnam'],
    ['インドネシア','id jv','Indonesia'],['マレーシア','ms en zh ta','Malaysia'],
    ['フィリピン','fil tl en ceb','Philippines'],['シンガポール','en zh ms ta','Singapore'],
    ['ミャンマー','my','ビルマ Myanmar'],['カンボジア','km','Cambodia'],
    ['ラオス','lo','Laos'],['ブルネイ','ms en','Brunei'],
    ['東ティモール','tet pt','東チモール Timor-Leste East Timor']
  ],'ASEAN'],
  ['南アジア',[
    ['インド','hi en bn ta te mr gu kn ml pa ur','India'],
    ['パキスタン','ur en pa ps','Pakistan'],['バングラデシュ','bn','Bangladesh'],
    ['スリランカ','si ta','Sri Lanka'],['ネパール','ne','Nepal'],
    ['ブータン','dz','Bhutan'],['モルディブ','dv','Maldives'],
    ['アフガニスタン','prs ps','Afghanistan']
  ]],
  ['中央アジア',[
    ['カザフスタン','kk ru','Kazakhstan'],['ウズベキスタン','uz ru','Uzbekistan'],
    ['トルクメニスタン','tk','Turkmenistan'],['キルギス','ky ru','キルギスタン Kyrgyzstan'],
    ['タジキスタン','tg ru','Tajikistan']
  ]],
  ['西アジア',[
    ['サウジアラビア','ar','Saudi Arabia'],['アラブ首長国連邦（UAE）','ar en','United Arab Emirates ドバイ'],
    ['カタール','ar en','Qatar'],['イラク','ar ku','Iraq'],
    ['イラン','fa az ku','Iran'],['トルコ','tr ku','Turkey Türkiye'],
    ['イスラエル','he ar','Israel'],['パレスチナ','ar','Palestine'],
    ['ヨルダン','ar','Jordan'],['レバノン','ar fr en','Lebanon'],
    ['シリア','ar ku','Syria'],['オマーン','ar','Oman'],['イエメン','ar','Yemen'],
    ['クウェート','ar','Kuwait クウェイト'],['バーレーン','ar','Bahrain'],
    ['アゼルバイジャン','az','Azerbaijan'],['アルメニア','hy','Armenia'],
    ['ジョージア','ka','グルジア Georgia'],['キプロス','el tr en','Cyprus']
  ],'中東 近東'],
  ['北アジア',[
    ['ロシア（シベリア・極東）','ru sah bua','ウラル以東 Russia Siberia']
  ]]
]
const alternate={
  ja:'にほんご Japanese',ko:'韓国語 朝鮮語 ハングル Korean',zh:'普通話 標準中国語 北京語 Mandarin Chinese',
  yue:'カントン語 Cantonese',en:'えいご English',ru:'ろしあご Russian',vi:'Vietnamese',
  nan:'台湾閩南語',ms:'マレーシア語',tl:'Tagalog',fil:'フィリピン語 Filipino',my:'ビルマ語',
  km:'カンボジア語',lo:'ラオ語',hi:'ヒンディ語 Hindi',fa:'ペルシア語',te:'テルグー語',
  pa:'パンジャブ語',ky:'キルギス語 クルグズ語',ka:'グルジア語',sah:'ヤクート語',dz:'ブータン語'
}
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,x=>String.fromCharCode(x.charCodeAt(0)+96)).replace(/[\s・（）()]/g,'')
export const asiaRegions=areas.map(([name,rows,alias=''])=>{
  const countries=rows.map(([country,list,other='',labels={}])=>({
    country,ids:list.split(' '),labels,key:normalize(country+' '+other)
  }))
  return {name,countries,key:normalize(name+' '+alias),ids:[...new Set(countries.flatMap(c=>c.ids))]}
})
export const asiaIds=[...new Set(asiaRegions.flatMap(r=>r.ids))]
export function asiaResults(index,query,names){
  const words=query.normalize('NFKC').trim().split(/\s+/).filter(Boolean).map(normalize)
  if(!words.length)return [asiaRegions[index]]
  // An exact region or country wins over substrings (南アジア／東南アジア, インド／インドネシア).
  const area=asiaRegions.find(r=>words.includes(normalize(r.name)))
  const country=asiaRegions.flatMap(r=>r.countries).find(c=>words.includes(normalize(c.country)))
  return asiaRegions.flatMap(r=>{
    if(area&&area!==r)return []
    const countries=r.countries.flatMap(c=>{
      if(country&&country!==c)return []
      const ids=c.ids.filter(id=>words.every(w=>r.key.includes(w)||c.key.includes(w)||id===w||
        normalize(names[id]+' '+(alternate[id]||'')).includes(w)))
      return ids.length?[{...c,ids}]:[]
    })
    return countries.length?[{...r,countries,ids:[...new Set(countries.flatMap(c=>c.ids))]}]:[]
  })
}
export function setLanguages(before,ids,selected){
  return selected?[...new Set([...before,...ids])]:before.filter(id=>!ids.includes(id))
}
