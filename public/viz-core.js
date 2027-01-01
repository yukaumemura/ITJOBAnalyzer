import {icon as I} from './icons.js'
import {safe as h} from './locations.js'
export {h}
export const catalog=[null,
 ['dashboard','特定エリアステータス','求人の増減','横棒グラフ','前月から増えた求人と、検索結果から外れた求人を比較'],
 ['dashboard','特定エリアステータス','市区町村別の年収下限','箱ひげ図','同じ職種の給与の中央値とばらつきを比較'],
 ['dashboard','特定エリアステータス','育児支援満足度','レーダーチャート','総合評価と育休取得・復職支援・柔軟勤務・看護休暇を比較','compare'],
 ['status','特定企業ステータス','部署別の担当工程','ヒートマップ','各部署の設計・開発・運用の比重を比較'],
 ['compare','企業比較','年収・残業と地域中央値の差','比較ドット図','企業ごとの待遇を同じ検索条件で比較'],
 ['entry','未経験参入','職種別の研修付き求人の割合','100%積み上げ棒','資格が必要な求人とそれ以外で研修の記載率を比較'],
 ['ranking','ランキング','スキル順位の変化','順位変動図','前月順位と求人全体に占める割合の変化を確認'],
 ['agencyInbox','求人管理・派遣元の受信箱','受信から初回回答まで','度数分布','初回回答が遅れた依頼と未回答を分けて確認','publish'],
 ['sales','派遣先・派遣元（営業）','依頼から就業開始まで','ファネル','依頼月ごとに提案・面談・就業の進み具合を確認','client'],
 ['work','案件・派遣管理','面談と契約更新の予定','ガントチャート','配属期間と面談日、更新の回答期限を一覧表示'],
 ['boss','派遣元（責任者・人事）','必要人数と確保人数','比較棒グラフ','人員の不足を職種ごとに確認','hr'],
 ['standby','待機エンジニア管理','待機日数の分布','ヒストグラム','待機期間が長い人の割合を確認'],
 ['training','研修と受講履歴','修了月別の配属状況','コホート表','受講後、関連する仕事に就いた人の累計割合を確認'],
 ['engineer','派遣元所属社員・フリーランス','希望条件と案件条件の差','比較ドット図','報酬・通勤・残業の希望を案件ごとに照合','freelance'],
 ['promo','会社紹介・採用プロモ','会社紹介から求人閲覧まで','ファネル','紹介ページを開いた後の動画と求人の閲覧を確認'],
 ['inbox','登録・プロフィール・お知らせ','入力の完了率と通知の確認率','進捗棒グラフ','必須情報と受信通知を別々に確認','settings'],
 ['contact','お問い合わせ・相談・改善投稿','相談理由のパレート図','パレート図','カテゴリの件数と累積割合から改善箇所を検討','voice'],
 ['chappy','チャッピーAI','回答後に解決した割合','週別折れ線','評価件数と未評価率も合わせて確認'],
 ['iot','現場IoT','通信の推移としきい値','時系列グラフ','通信遅延・パケット損失の超過時間と欠測を確認']
]
export const n=v=>v==null?'—':v.toLocaleString('ja-JP',{maximumFractionDigits:1})
export const pc=(x,total)=>total?n(100*x/total)+'%':'—'
export const no=(s='条件に合う記録がありません。')=>`<div class="vz-empty">${h(s)}</div>`
export const foot=t=>`<p class="vz-foot">${t}</p>`
export const stamp=i=>String(i).padStart(2,'0')
export const select=(name,title,items,current='')=>`<label class="vz-ctrl"><span>${h(title)}</span><select data-vz-select="${name}" aria-label="${h(title)}">${items.map(item=>{
  const [k,t]=Array.isArray(item)?item:[item,item]
  return `<option value="${h(k)}" ${String(k)===String(current)?'selected':''}>${h(t)}</option>`
}).join('')}</select></label>`
export const legend=(...items)=>`<div class="vz-legend">${items.map(([color,text])=>`<span><i style="background:${color}"></i>${h(text)}</span>`).join('')}</div>`
export const blue='#2768e7',green='#078978',orange='#d67523',slate='#96abc6',plum='#7857d2'
export const scroll=(content,label,min=520)=>`<div class="vz-scroll" role="region" aria-label="${h(label)}" tabindex="0"><div style="min-width:${min}px">${content}</div></div>`
export const svg=(w,height,title,body)=>`<svg class="vz-svg" viewBox="0 0 ${w} ${height}" role="img" aria-label="${h(title)}">${body}</svg>`
export const text=(x,y,value,anchor='middle',c='#39516f',size=14)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}">${h(value)}</text>`
export const panel=(id,content,tag='サンプル求人',tools='',title=catalog[id][2])=>`<section class="card vz" data-viz="${id}" tabindex="-1" aria-label="${h(title)}">
  <div class="vz-head"><h2>${I(id===1?'chart-bar':'chart-column',20)}${h(title)}</h2>${tag?`<span class="vz-tag">${h(tag)}</span>`:''}${tools}</div>${content}</section>`
export const grid=(heads,rows,label,min)=>scroll(`<table class="vz-table"><thead><tr>${heads.map(k=>`<th scope="col">${h(k)}</th>`).join('')}</tr></thead><tbody>${rows.map(([name,...cells])=>`<tr><th scope="row">${h(name)}</th>${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`,label,min)
export const heat=value=>value==null?'—':`<span class="vz-heat" style="background:rgba(31,95,211,${.055+.94*Math.sqrt(value/100)});color:${value>=40?'white':'#102c56'}">${n(value)}%</span>`
export const dots=(a,b,max)=>a==null||b==null?'<span class="vz-unknown">比較保留</span>':`<div class="vz-pair" aria-hidden="true"><i style="left:${Math.min(a,b)*100/max}%;width:${Math.abs(b-a)*100/max}%"></i><b style="left:${a*100/max}%"></b><em style="left:${b*100/max}%"></em></div>`
export const pairLegend=(a,b)=>legend([blue,a],[green,b])
export const hist=(labels,counts,unit='件')=>{
  const peak=Math.max(1,...counts)
  return `<div class="vz-hist">${counts.map((v,i)=>`<div><b>${n(v)}${unit}</b><i style="height:${v/peak*75}%"></i><span>${h(labels[i])}</span></div>`).join('')}</div>`
}
export const funnel=(labels,counts,u='件')=>`<div class="vz-funnel">${counts.map((v,i)=>`<div><span>${h(labels[i])}</span><div><i style="width:${counts[0]?100*v/counts[0]:0}%;background:${[blue,'#4483e9','#2799b2',green][i]}"></i></div><b>${n(v)}${u}</b><span>${pc(v,counts[0])}</span></div>`).join('')}</div>`
export const summary=items=>`<div class="vz-summary">${items.map(([k,v])=>`<div><span>${h(k)}</span><strong>${h(v)}</strong></div>`).join('')}</div>`
export function paginate(items,offset,take=8){
 const total=items.length
 const page=Math.min(Math.max(0,offset),Math.max(0,Math.ceil(total/take)-1))
 return {rows:items.slice(page*take,page*take+take),pager:total<=take?'':`<div class="vz-pager"><span>${page*take+1}〜${Math.min((page+1)*take,total)} / ${total}</span><button type="button" data-vz-page="${page-1}" ${page?'':'disabled'}>前へ</button><button type="button" data-vz-page="${page+1}" ${(page+1)*take<total?'':'disabled'}>次へ</button></div>`}
}
export function repaint(root,render,state={}){
  if(!root)return
  const draw=(focus='')=>{
    root.innerHTML=render(state)
    if(focus)root.querySelector(focus)?.focus({preventScroll:true})
  }
  root.onchange=e=>{
    const k=e.target.dataset.vzSelect
    if(k){state[k]=e.target.value;state.page=0;draw('[data-vz-select="'+k+'"]')}
  }
  root.onclick=e=>{
    const b=e.target.closest('[data-vz-page]')
    if(b){state.page=+b.dataset.vzPage;draw('.vz-pager button:not(:disabled)')}
  }
  draw()
}
