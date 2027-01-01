import {homeFor,providerDesks} from './member-types.js'
export {homeFor} from './member-types.js'
export const desks={
  sales:{name:'派遣元営業',title:'派遣元営業',icon:'briefcase-business',metrics:['受注','体制提案','配属','面談','商談','契約更新'],accent:'#235ae0'},
  freelance:{name:'フリーランス',title:'フリーランス',icon:'laptop',metrics:['入金','受注','納品','稼働','商談','研修'],accent:'#7545c8'},
  engineer:{name:'派遣元所属社員',title:'派遣元所属社員',icon:'code-xml',metrics:['稼働','作業完了','改善提案','研修','資格取得','面談','配属','契約更新'],accent:'#047c75'},
  client:{name:'派遣先',title:'派遣先',icon:'building-2',metrics:[],accent:'#087969'},
  agency:{name:'派遣元営業（チーム）',title:'派遣元営業',icon:'chart-column',metrics:['受注','体制提案','配属','契約更新','商談','面談'],accent:'#185fb9'},
  boss:{name:'派遣元責任者',title:'派遣元責任者',icon:'building-2',metrics:['改善対応','面談','研修実施','商談'],accent:'#3649a3'},
  hr:{name:'派遣元・人事',title:'派遣元・人事',icon:'users',metrics:['採用','入社','研修実施','面談','雇用更新','配属'],accent:'#a05319'}
}
export const monthShift=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7)-1+n,1)).toISOString().slice(0,7)
export const unit=k=>k==='入金'?'円':['稼働','研修'].includes(k)?'時間':['配属','採用','入社'].includes(k)?'人':'件'
export const total=(rows,m,k)=>rows.filter(x=>x.date.startsWith(m)&&x.kind===k).reduce((sum,x)=>sum+x.value,0)
export const routeNames=[...Object.keys(desks),'provider']
export const bell=(n=19)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2.3 7.4a1 1 0 0 1-1 1.2H4.7a1 1 0 0 1-1-1.2C4 15 6 14 6 9ZM10 21q2 1.6 4 0"/></svg>`
export const categoryIcon=k=>({'受注':'briefcase-business','配属':'users','面談':'calendar-days','体制提案':'file-text','入金':'wallet','稼働':'clock-3','作業完了':'list-checks','改善提案':'trending-up','研修':'book-open','契約更新':'calendar-days','採用':'users','入社':'building-2','研修実施':'book-open','納品':'layers'}[k]||'badge-check')


// Only view preferences are cached. The server holds business records and read receipts.
const key=account=>'itja.views.'+account.member.version
export function preference(account,desk){
  let data={}
  try{data=JSON.parse(sessionStorage.getItem(key(account))||'{}')}catch{}
  const home=homeFor(account)
  const provider=providerDesks.includes(data.provider)?data.provider:
    providerDesks.includes(data.desk)?data.desk:providerDesks.includes(home)?home:'sales'
  const page=desk==='provider'?provider:desk||data.desk||home
  const selected=Object.hasOwn(desks,page)?page:home
  return {desk:selected,actor:data[selected]||''}
}
export function remember(account,desk,actor){
  try{
    const prior=JSON.parse(sessionStorage.getItem(key(account))||'{}')
    const data={...prior,desk,[desk]:actor}
    if(providerDesks.includes(desk))data.provider=desk
    sessionStorage.setItem(key(account),JSON.stringify(data))
  }catch{}
}
let transfer=null
export function openWork(role,tab='jobs',id='',who='',name='',scope=''){
  transfer={role,tab,id,who,name,scope}
  location.hash='work'
}
export function registerStaff(role,tab,company){
  transfer={role,tab,id:'',who:'',name:'',scope:'',newStaff:{company:company||'自社'}}
  location.hash='work'
}
export function getWorkTarget(){
  const value=transfer
  transfer=null
  return value
}

let introduction
export function openIntroduction(desk,actor,id){
  introduction={desk,actor,id}
  location.hash='offers'
}
export function getIntroduction(){
  const item=introduction
  introduction=undefined
  return item
}
