import {jobCity} from './wards.js'
import {h,I,n,fmt,pct,pc,diff,empty,badge,tiles,table,pair,tools,note,select,button,svg,tx,color,bars,ring,line,stacked,makeUI} from './atlas-charts.js'
import {avg,ratio,ranking,unique,total,metrics as m,growth,summary} from './atlas-model.js'
import {project,projects,product,division,profileOf,primary,mainStages,corp} from './firm-model.js'
export {h,I,n,fmt,pct,pc,diff,empty,badge,tiles,table,pair,tools,note,select,button,svg,tx,color,bars,ring,line,stacked,avg,ratio,ranking,unique,total,m,growth,summary,project,projects,product,division,profileOf,primary,mainStages,corp}
export const menus=[
 ['overview','総合ステータス'],['research','企業研究・企業特性'],['finance','業績・経営状況'],['sites','事業所・工場情報'],
 ['openings','IT求人・案件分析'],['matrix','IT技術・開発環境'],['products','開発製品・システム分析'],['workload','開発工程・プロジェクト分析'],
 ['gap','IT人材不足状況'],['urgent','超特大炎上警報・緊急募集'],['trade','派遣・商流構造'],['pay','給与・案件単価'],
 ['conditions','労働環境'],['benefits','福利厚生・育児支援'],['education','教育研修制度・資格支援'],['entry','未経験者受入状況'],
 ['fit','求める人物像・選考情報'],['future','成長性・将来性'],['review','企業評価・注意事項'],['peers','同業他社比較']]
export const figures=[null,
 ['レーダーチャート','research'],['SWOT分析図','research'],['ツリーマップ','sites'],['円グラフ','workload'],['ドーナツグラフ','openings'],['横棒グラフ','matrix'],['積み上げ棒グラフ','openings'],['折れ線グラフ','finance'],['ヒートマップ','matrix'],['サンキーダイアグラム','trade'],['ネットワーク図','trade'],['サンバーストチャート','products'],['ゲージチャート','gap'],['進捗バー','gap'],['箱ひげ図','pay'],['ヒストグラム','fit'],['カレンダーヒートマップ','openings'],['ガントチャート','workload'],['Leaflet地図','sites'],['等時間圏地図','sites'],['バブルチャート','sites'],['パレート図','matrix'],['ダンベルチャート','peers'],['バンプチャート','matrix'],['ワードクラウド','matrix'],['組織図','research'],['ロードマップ','future'],['スキルマトリックス','fit'],['発散棒グラフ','peers'],['スモールマルチプル','sites']]
export const jump=(key,t)=>`<button class="az-link" data-st="tab" data-val="${key}">${h(t)}</button>`
export const at=(c,j)=>c.data.name('pref',j.pref)+jobCity(c.data.name,j)
export const co=(c,k)=>c.data.name('company',k)
export const site=(c,j)=>c.company?j.site:co(c,j.company)+'・'+j.site
export const top=(a,fn,limit=3)=>ranking(a,fn).slice(0,limit).map(x=>x[0]).join('、')||'未確認'
export const yes=b=>b==null?'未確認':b?'あり':'なし'
export const ask=txt=>`<div class="fx-prompt">${I('building-2',20)} ${h(txt)}<button data-st="picker" data-val="company" class="secondary">企業名を検索</button></div>`
export const chartData=(list,k='分類')=>[[k,'掲載件数'],...list.map(([k,a])=>[k,a.length])]
export const brief=(title,body)=>`<details class="fx-fold card"><summary>${h(title)}</summary>${body}</details>`
export const grid=(pairs)=>`<dl class="fx-data">${pairs.map(([k,v])=>`<div><dt>${h(k)}</dt><dd>${h(v??'未確認')}</dd></div>`).join('')}</dl>`
export const rollup=(c,u,title,items,detail='各条件に一致する求人の割合です。複数の項目に重複して集計されます。',rows=c.rows)=>{
 const list=items.map(([key,f])=>[key,rows.filter(f)])
 return u.card(title,bars(list.map(([k,a])=>[k,rows.length?100*a.length/rows.length:null,u.go(k,a),n(a.length)+'件']),'%',100),detail,chartData(list),rows.length)
}
export function figureUI(c,catalog=figures){
 const u=makeUI(c)
 const draw=u.card
 u.plot=(no,title,html,detail,rows=[],base=c.rows.length,related=c.rows)=>{
   const index=u.charts.length
   const figure=catalog[no]?.[0]||''
   const actions=`<div class="fx-actions"><button data-fx-csv="${index}">CSV</button><button data-fx-save="${index}">画像保存</button><button data-fx-zoom="${index}">${I('maximize',14)} 拡大・詳細</button>${u.link(title,related,'求人を見る')}</div>`
   const elem=draw(title,html,detail,rows,base).replace('·　サンプルデータ','·　サンプルデータ（求人・申告・アンケート例）')
   Object.assign(u.charts[index],{no,related,figure})
   return elem.replace('<section ',`<section data-fx-fig="${no}" ${no?'aria-label="'+h(figure)+'"':''} `).replace(/<div class="az-tools">[\s\S]*?<\/div><\/div><div class="az-meta">/,'</div><div class="az-meta">'+(figure?figure+'　':'')).replace(/<\/section>$/,actions+'</section>')
 }
 u.card=(title,...args)=>u.plot(({'商流別の求人分布':10,'取引ネットワーク':11})[title]||0,title,...args)
 return u
}
export const tagWords=(list,u)=>`<div class="az-cloud">${list.slice(0,22).map(([k,a],i)=>`<button ${u.go(k,a)} data-tip="${h(k)} ${a.length}件" style="color:${color(i%3)};font-size:${.9+1.1*Math.sqrt(a.length/list[0][1].length)}rem">${h(k)}</button>`).join('')}</div>`
export function cascade(items,u){
 const sum=total(items,([,a])=>a.length),max=items[0]?.[1].length||1
 let soFar=0,pts=[]
 const series=items.slice(0,10).map(([k,a],i)=>{
   soFar+=a.length
   const x=45+i*54,y=190-144*a.length/max,yy=190-144*soFar/sum
   pts.push([x,yy])
   return `<g ${u.go(k,a)} data-tip="${h(k)} ${n(a.length)}件・累積 ${pc(soFar,sum)}"><rect x="${x-18}" y="${y}" width="36" height="${190-y}" rx="3" fill="#3975eb"/>${tx(x,y-6,n(a.length))}${tx(x,208,(i+1)+'位')}</g>`
 }).join('')
 return svg('需要と累積シェア',595,220,series+`<polyline points="${pts.join(' ')}" fill="none" stroke="#e68122" stroke-width="3" pointer-events="none"/>`+pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#f07a17" data-tip="累積 ${pct(100*(190-y)/144)}"/>`).join('')+tx(593,47,'100%','end')+tx(593,190,'0%','end'))
}
export function timeline(list){
 return `<ol class="fx-road">${list.map(([period,title,body])=>`<li data-tip="${h(period+' '+title)}"><small>${h(period)}</small><strong>${h(title)}</strong><div>${h(body)}</div></li>`).join('')}</ol>`
}
export function band(c,u,list,label){
 return u.card(label,bars(u.items(list,12)),'上位12項目の求人件数。選択すると該当する求人を表示します。',chartData(list))
}
