import {dateLabel} from './calendar-model.js'
import {demo,metrics,parseCSV,parseLine,header,csv,stamp,monitor,note} from './iot-model.js'
import {icon as I} from './icons.js'
import {dateAt,fmt} from './model.js'
const e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const round=n=>Number(n.toFixed(2))
const button=(k,label,icon='',cls='secondary')=>`<button type="button" class="${cls}" data-sensor="${k}">${icon?I(icon,16):''}${label}</button>`
const options=(list,key)=>list.map(([v,label])=>`<option value="${e(v)}" ${v===key?'selected':''}>${e(label)}</option>`).join('')
const dropdown=(id,title,values,val)=>`<label class="cp-pick"><select id="io-${id}" aria-label="${title}">${options(values,val)}</select>${I('chevron-down',16)}</label>`
import {thresholdStats,exceedance} from './tracking-viz.js'
function chart(r,key){
 const m=metrics[key],rows=r.rows
 if(!rows.length)return '<div class="io-wait">データを待っています</div>'
 const max=Math.max(...rows.flatMap(p=>[p[key],p.limits[key]||0]),1)*1.12
 const x=i=>55+640*((rows[i].t-rows[0].t)/(rows.at(-1).t-rows[0].t||1)),y=v=>204-181*v/max
 const line=(arr,offset=0)=>arr.map((v,i)=>x(i+offset)+','+y(v)).join(' ')
 const {blocks}=thresholdStats(rows,key)
 const tracks=blocks.map(indices=>{
   const from=indices[0],last=indices.at(-1),points=line(indices.map(i=>rows[i][key]),from)
   const limits=indices.filter(i=>rows[i].limits[key]!=null)
   return `<polygon points="${x(from)},204 ${points} ${x(last)},204" fill="url(#io-fill)"/>
    <polyline points="${points}" fill="none" stroke="#2166e9" stroke-width="3" stroke-linejoin="round"/>
    ${limits.length?`<polyline points="${line(limits.map(i=>rows[i].limits[key]),limits[0])}" fill="none" stroke="#bc7710" stroke-width="2.5" stroke-dasharray="7 5"/>`:''}`
 }).join('')
 const labels=[...new Set([0,Math.floor((rows.length-1)*.33),Math.floor((rows.length-1)*.66),rows.length-1])]
 const sameDay=stamp(rows[0].t).slice(0,10)===stamp(rows.at(-1).t).slice(0,10)
 const tick=value=>sameDay?value.slice(11,19):dateLabel(value.slice(0,10)).slice(5)+' '+value.slice(11,16)
 return `<div class="io-chart"><svg viewBox="0 0 728 250" role="img" aria-label="${m.name}の推移。計測値と判定基準、超過した点を表示。">
 <defs><linearGradient id="io-fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#438aff" stop-opacity=".22"/><stop offset="1" stop-color="#438aff" stop-opacity="0"/></linearGradient></defs>
 ${[0,.25,.5,.75,1].map(p=>`<path d="M55 ${y(max*p)}h640" stroke="#dde5f0"/><text x="46" y="${y(max*p)+5}" text-anchor="end">${round(max*p)}</text>`).join('')}
 ${tracks}
 ${rows.map((p,i)=>{const danger=p.flags.includes(key);return rows.length>100&&!danger?'':`<circle cx="${x(i)}" cy="${y(p[key])}" r="${danger?5:3}" fill="${danger?'#d34142':'#2365ef'}" stroke="white"><title>${stamp(p.t)}　${p[key]} ${m.unit}</title></circle>`}).join('')}
 ${labels.map((i,k)=>`<text x="${55+640*k/Math.max(labels.length-1,1)}" y="232" text-anchor="${k===0?'start':k===labels.length-1?'end':'middle'}">${tick(stamp(rows[0].t+(rows.at(-1).t-rows[0].t)*k/Math.max(labels.length-1,1)))}</text>`).join('')}</svg></div>`
}
export function mountIoT(root,{data,a,conditions,enrich,toast,modal,detail,initial,select}){
 const sites=new Map()
 for(const row of a.rows){
   const j=enrich(row)
   if(!sites.has(j.siteId))sites.set(j.siteId,{label:data.name('company',j.company)+' ／ '+j.site,city:j.city,jobs:[]})
   sites.get(j.siteId).jobs.push(j)
 }
 const stations=[...sites].sort(([,a],[,b])=>Number(b.city==='23211')-Number(a.city==='23211')||b.jobs.length-a.jobs.length)
 let site=sites.has(initial)?initial:stations[0]?.[0],source='demo',key='latency',sensitivity=4
 let points=site?demo(site,dateAt(a.day)):[],reader,port,streaming=false,stopped=false,disposed=false,errors=0,refreshTimer
 const q=id=>root.querySelector('#io-'+id)
 const sourceName=()=>source==='demo'?'サンプル計測':source==='file'?'CSV取込':streaming?'USB 受信中':'USB 受信終了'
 const srcLabel=()=>source==='demo'?(site?sites.get(site).label+'（架空）':'対象拠点なし'):'この端末の計測データ ・ 拠点未紐付け'
 const alert=message=>{if(!disposed){q('error').textContent=message;q('error').hidden=!message}}
 root.innerHTML=`<section class="card cp-block io-selector">
  <div class="cp-flex"><div><h2>${I('network',20)}拠点のネットワーク監視</h2><p>機器の通信状態を確認できます。個人の位置や動作は収集しません。</p></div>
  <div class="cp-run">${button('demo','サンプル','database')}${button('file','CSV読込','file-text')}${button('serial','USB受信','cpu')}<input type="file" id="io-file" hidden accept=".csv,text/csv"></div></div>
  <div id="io-source"></div>
  ${conditions.length?`<p>求人の追加条件　${e(conditions.join(' ・ '))}　<a class="cp-link" href="#chappy">求人相談で変更</a></p>`:''}
  <div class="cp-err" id="io-error" role="alert" hidden></div>
 </section>
 <div class="cp-layout io-panels">
  <div class="cp-main"><section class="card cp-block" tabindex="-1" data-viz="19"><div class="cp-flex"><h2>通信の推移としきい値</h2><div class="cp-options" id="io-modes">${button('latency','通信遅延','','')}${button('loss','損失率','','')}</div></div>
  <div id="io-counts"></div><div id="io-graph"></div>
  <div class="cp-flex"><div class="io-legend"><span>計測値</span><span>判定基準</span><span>要確認</span></div>${button('save','計測CSVを保存','download','cp-link')}</div>
  <p id="io-period"></p></section>
  <section class="card cp-block"><div class="cp-flex"><h2>確認が必要な記録</h2>${button('report','確認メモを作成','clipboard-list')}</div><div id="io-log"></div></section></div>
  <aside><section class="card cp-block"><div class="cp-flex"><h2>変化の検出</h2>${dropdown('level','検出感度',[[3,'高感度'],[4,'標準'],[6,'低感度']],4)}</div>
   <div class="io-status" id="io-status"></div>
   <details><summary>判定基準について</summary><p>直前の8〜24件を基に、中央値に変動幅を足した値を超えると要確認です。最初の8件は基準作成用です。変動幅は中央値絶対偏差（MAD）× 1.4826 × 感度係数（高3・標準4・低6）で、遅延は最低10ms、損失率は最低0.5ポイントです。</p><p>この簡易検出は通信障害の確定や人員不足の推定には使えません。</p></details>
   </section>
   <section class="card cp-block" id="io-related"></section>
   <section class="card cp-block"><h2>データの取り込み</h2><p>CSVとUSBの値は端末内だけで処理します。ページ移動、上部の条件変更、入力元の切り替えで消えるため、必要に応じて先に保存してください。</p>
   <details><summary>ファイル・機器の形式</summary><p>UTF-8、カンマ区切りで、見出しに続けて日時、遅延（ms）、損失率（%）を古い順に指定します。時差省略時は日本時間です。</p><pre>${header}
2026-11-30T09:00:00+09:00,21,0.2</pre><p>CSVは1,440件、256KBまで。USBは同じ形式を1行ずつ出力する機器の直近1,440件を保持します。</p></details></section>
  </aside></div>`
 function renderSource(){
   q('source').innerHTML=`<div class="io-source-row"><b class="cp-chip">${sourceName()}</b>${source==='demo'&&site?dropdown('site','サンプルの拠点',stations.map(([id,x])=>[id,x.label]),site):'<strong>'+e(srcLabel())+'</strong>'}
   ${streaming?button('stop','受信を停止'):''}</div>`
   root.querySelectorAll('.io-selector .cp-run button').forEach(b=>{b.disabled=streaming;b.setAttribute('aria-pressed',String(b.dataset.sensor===source))})
   if(q('site'))q('site').onchange=ev=>{site=ev.target.value;select(site);loadDemo()}
   const current=sites.get(site)
   q('related').innerHTML=source==='demo'&&current?`<h2>同じ拠点の求人　${current.jobs.length}件</h2>
    <p>架空の求人です。計測値は求人件数や不足度に影響しません。</p>
    ${current.jobs.slice(0,4).map(j=>`<button class="io-job" type="button" data-sensor="detail" data-id="${e(j.id)}"><strong>${e(j.title)}</strong><span>${j.shift} ・ ${j.seats}人 ・ 詳細</span></button>`).join('')}`:
      '<h2>求人との関連</h2><p>'+(source==='demo'?'該当する拠点がありません。検索条件を変更してください。':'取り込んだ値はサンプルの企業や求人と結び付けません。')+'</p>'
 }
 function logLine(r){
  return `<div class="io-record"><small>${stamp(r.t)}</small><div>${r.flags.map(k=>`<b>${metrics[k].name} ${r[k]}${metrics[k].unit}</b>　基準 ${round(r.limits[k])}${metrics[k].unit}`).join('<br>')}</div></div>`
 }
 function draw(){
  if(disposed)return
  const r=monitor(points,sensitivity),m=metrics[key],last=r.last
  q('modes').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(key===b.dataset.sensor)))
  q('counts').innerHTML=`<div class="cp-counts"><div><span>直近の遅延</span><strong>${last?last.latency:'—'} <small>ms</small></strong></div><div><span>直近の損失率</span><strong>${last?last.loss:'—'} <small>%</small></strong></div><div><span>要確認の計測</span><strong>${r.count?r.events.length:'—'} <small>件</small></strong></div></div>`
  q('graph').innerHTML=chart(r,key)+exceedance(r,key)
  q('period').textContent=last?stamp(points[0].t)+' 〜 '+stamp(last.t)+'（日本時間） ・ '+fmt(points.length)+'件 ・ '+m.unit:'基準の算出には8件の計測が必要です。'
  q('status').classList.toggle('warn',r.events.length>0)
  q('status').innerHTML=`<b>${!r.count?'基準を作成中':r.events.length?'要確認 '+r.events.length+'件':'基準の超過なし'}</b>
  <p>${!r.count?'9件目から判定します。':fmt(r.count)+'件を判定しました。直近の'+m.name+'の基準は '+round(last.limits[key])+m.unit+' です。'}</p>${errors?'<p>形式不正などで除外 '+errors+'行</p>':''}`
  q('log').innerHTML=r.events.length?r.events.slice(-10).reverse().map(logLine).join('')+(r.events.length>10?'<p>最新の10件を表示中</p>':''):'<p>該当する記録はありません。</p>'
  for(const k of ['save','report'])root.querySelector('[data-sensor="'+k+'"]').disabled=!points.length
 }
 function change(type,rows){source=type;points=rows;errors=0;alert('');renderSource();draw()}
 function loadDemo(){change('demo',site?demo(site,dateAt(a.day)):[])}
 async function report(){
  const txt=note(monitor(points,sensitivity),sourceName()+' ・ '+srcLabel())
  modal('現場への確認メモ',`<div class="cp"><p>内容を確認してから共有してください。自動で送信されることはありません。</p><textarea class="cp-copy" rows="9" id="io-text" aria-label="確認メモ">${e(txt)}</textarea><button type="button" id="io-copy" class="primary">メモをコピー</button></div>`)
  document.querySelector('#io-copy').onclick=async()=>{const memo=document.querySelector('#io-text');try{await navigator.clipboard.writeText(memo.value);toast('メモをコピーしました。')}catch{memo.select();toast('選択したメモをコピーしてください。')}}
 }
 function stop(){
  stopped=true
  if(reader)reader.cancel().catch(()=>{})
 }
 async function connect(rate){
  if(streaming||disposed||port)return
  stopped=false
  let opened=false
  try{
   port=await navigator.serial.requestPort()
   if(disposed)return
   await port.open({baudRate:rate})
   opened=true
   if(disposed)return
   if(!port.readable)throw Error('not-readable')
   reader=port.readable.getReader()
   streaming=true
   change('serial',[])
   const decoder=new TextDecoder()
   let buffer=''
   while(!disposed&&!stopped){
    const {done,value}=await reader.read()
    if(done||stopped||disposed)break
    buffer+=decoder.decode(value,{stream:true})
    const lines=buffer.split('\n');buffer=lines.pop()
    if(buffer.length>512)throw Error('invalid')
    for(const line of lines){
     if(!line.trim()||line.trim()===header)continue
     try{
       const row=parseLine(line.trim())
       if(row.t<=(points.at(-1)?.t??-Infinity))throw Error()
       points.push(row)
       if(points.length>1440)points.shift()
     }catch{errors++}
    }
    if(!refreshTimer)refreshTimer=setTimeout(()=>{refreshTimer=null;draw()},750)
   }
  }catch(err){
    if(!stopped)alert(err.name==='NotFoundError'?'機器の選択をキャンセルしました。':'受信できませんでした。接続とデータ形式を確認するか、CSVを読み込んでください。')
  }finally{
   if(reader){reader.releaseLock();reader=null}
   if(opened)try{await port.close()}catch{}
   port=null;streaming=false
   if(!disposed){renderSource();draw()}
  }
 }
 function serial(){
   const available=!!navigator.serial?.requestPort
   modal('USB機器から計測値を受信',`<div class="cp"><p>${available?'対応する計測機器を選んでください。機器へコマンドは送信しません。':'この環境ではWeb Serialを利用できません。CSV読込をご利用ください。'}</p>
   <p>1行に計測日時、遅延（ms）、損失率（%）を出力する機器用です。サンプルの拠点とは紐付けません。</p>
   ${available?'<div class="cp-run">'+dropdown('baud','通信速度',[[9600,'9600 bps'],[115200,'115200 bps']],115200)+'<button id="io-connect" class="primary">機器を選択</button></div>':''}</div>`)
   if(available)document.querySelector('#io-connect').onclick=()=>{
    const baud=+document.querySelector('#io-baud').value
    document.querySelector('#dialog').close()
    connect(baud)
   }
 }
 q('file').onchange=async ev=>{
  const file=ev.target.files[0]
  if(!file)return
  ev.target.value=''
  try{
    if(file.size>262144)throw Error('256KB以下のCSVにしてください。')
    const rows=parseCSV(await file.text())
    if(!disposed&&!streaming)change('file',rows)
  }catch(err){alert(err.message+'　表示中のデータは変更していません。')}
 }
 q('level').onchange=ev=>{sensitivity=+ev.target.value;draw()}
 root.onclick=ev=>{
  const b=ev.target.closest('[data-sensor]')
  if(!b)return
  const k=b.dataset.sensor
  if(k==='file')q('file').click()
  else if(k==='demo')loadDemo()
  else if(k==='serial')serial()
  else if(k==='stop')stop()
  else if(k==='detail')detail(b.dataset.id)
  else if(k==='report')report()
  else if(k==='save'){
    const url=URL.createObjectURL(new Blob([csv(points)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a')
    a.href=url;a.download='itjob-iot-'+source+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
  }else if(metrics[k]){key=k;draw()}
 }
 renderSource();draw()
 window.addEventListener('pagehide',stop)
 return ()=>{disposed=true;stop();clearTimeout(refreshTimer);window.removeEventListener('pagehide',stop)}
}
