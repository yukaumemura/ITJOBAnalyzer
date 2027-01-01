import {norm,day} from '../public/work-model.js'
import {access,policies,types,facilities} from '../public/locations.js'

// Read legacy rows lazily. A first GET does not write, so their IDs must be reproducible.
export function locations(w,board,{check,text,need,pick,allow,today}){
  const list=board.locations??=[]
  const sources=board.imported??=[]
  const key=l=>JSON.stringify([l.client,norm(l.name),norm(l.city)])
  const seen=new Set(list.map(key))
  const imported=new Set(sources)
  const seed=(j,id)=>{
    if(!j?.site||!j.city||!j.client)return
    const name=j.site.trim(),l={name,city:j.city,client:j.client}
    if(!name||imported.has(key(l)))return
    sources.push(key(l));imported.add(key(l))
    if(seen.has(key(l)))return
    seen.add(key(l))
    // The source post may move to another location after its first import.
    while(list.some(x=>x.id===id))id+=".new"
    const demo=j.demo&&j.id==='J01'&&l.client==='三河モビリティ（架空）'&&name==='元町工場'&&l.city==='愛知県豊田市'
    const example=demo?{demo:true,address:'サンプル町1-2 評価棟',station:'サンプル駅',walk:15,
      parking:'条件付き',bike:'あり',moped:'条件付き',shuttle:'あり',stop:'東口 2番',minutes:8,
      bus:'平日 7:30・8:00発、無料、要事前申請',notes:'車・原付は入構証が必要。自転車は東門に駐輪。',
      grad:'積極的',mid:'受入可',roles:'評価補助・運用サポート。表計算ソフトの基本操作',training:'初月は指導担当が同席'}:{}
    list.push({...l,id,type:types.find(x=>name.includes(x))||'事業所',address:'',parking:'未確認',bike:'未確認',
      moped:'未確認',shuttle:'未確認',grad:'未確認',mid:'未確認',archived:false,imported:true,...example})
  }
  for(const j of w.jobs)if(!j.internalOnly||j.proposal)seed(j,'job-'+j.id)
  for(const p of board.posts)if(p.status!=='削除済み')seed(p.terms,'post-'+p.id)
  const lookup=(org,id)=>{
    const found=list.find(x=>x.id===id&&x.client===org)
    allow(found)
    return found
  }
  function change(org,action,id,d,updated){
    const old=id?lookup(org,id):null
    if(action!=='saveLocation'){
      check(old,'対象の拠点を選択してください。')
      old.archived=action==='archiveLocation'
      old.updated=updated
      return
    }
    check(!old?.archived,'利用を再開してから編集してください。')
    const l={id:id||crypto.randomUUID(),client:org,updated,archived:false,demo:!!old?.demo,
      name:need(d.name,150),type:pick(d.type,types),city:need(d.city),address:text(d.address,200),
      station:text(d.station),notes:text(d.notes,400),roles:text(d.roles,300),training:text(d.training,400),asOf:text(d.asOf,10)}
    if(l.asOf)check(/^20\d\d-\d\d-\d\d$/.test(l.asOf)&&Number.isFinite(Date.parse(l.asOf))&&day(l.asOf,0)===l.asOf&&l.asOf<=today,'実際に確認した日付を本日以前で入力してください。')
    for(const k of Object.keys(facilities))l[k]=pick(d[k]??'未確認',access)
    for(const k of ['grad','mid'])l[k]=pick(d[k]??'未確認',policies)
    const minutes=v=>{
      if(v==null||v==='')return ''
      check(/^\d{1,3}$/.test(String(v))&&Number(v)<=360,'時間は0〜360分の整数で入力してください。')
      return Number(v)
    }
    l.walk=minutes(d.walk)
    if(l.shuttle!=='なし')Object.assign(l,{stop:text(d.stop),minutes:minutes(d.minutes),bus:text(d.bus,400)})
    check(!list.some(x=>x.id!==id&&key(x)===key(l)),'同じ市区町村に同名の拠点が登録済みです。利用停止中の拠点も確認してください。')
    if(old)list.splice(list.indexOf(old),1)
    list.unshift(l)
  }
  const snapshot=(org,id)=>{
    const l=lookup(org,id)
    check(!l.archived,'利用停止中の拠点です。ほかの拠点を選んでください。')
    return {...l}
  }
  return {change,snapshot,forOrg:org=>list.filter(l=>l.client===org)}
}
