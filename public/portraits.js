import {icon as I} from './icons.js'
import {views,width,height,maxBytes,maxEncoded,jpegPrefix,cropGeometry,initialEdit} from './portrait-model.js'

const kinds=Object.keys(views)
const camera=`<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.5h4L9 4h6l2 2.5h4a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>`
const outline=key=>`<svg viewBox="0 0 64 80" aria-hidden="true" fill="currentColor">
  ${key==='front'?'<path d="M4 80v-7q0-8 15-14l5-3v-8q-6-4-7-13-4-1-3-7 0-3 2-3C13 0 51 0 48 25q2 0 2 3 1 6-3 7-1 9-7 13v8l5 3q15 6 15 14v7Z"/>':
    '<path d="M6 80v-5q0-10 13-15l4-5v-9C6 27 16 9 33 9q15 0 17 18l-1 3 6 10-5 2-1 5q0 6-6 6l-5-1v6l9 6q7 5 7 16Z"/>'}
</svg>`
const labelFor=person=>person.name||'選択中の担当者'
const failure='写真を読み込めませんでした。もう一度お試しください。'
async function request(person,update){
  const params=new URLSearchParams({desk:person.desk,actor:person.key})
  const options={cache:'no-store',headers:{'x-itja-request':'portraits'}}
  if(update){
    options.method='POST'
    options.headers['Content-Type']='application/json'
    options.body=JSON.stringify(update)
  }
  const reply=await fetch('/api/portraits?'+params,options)
  if(!reply.headers.get('Content-Type')?.includes('application/json'))throw Error('ログインし直してください。')
  const data=await reply.json()
  if(!reply.ok)throw Error(data.message||failure)
  return data
}
function updateThumb(node,key,src){
  node.innerHTML=outline(key)
  if(src){
    const img=new Image()
    img.alt=views[key]+'の顔写真'
    img.src=src
    node.replaceChildren(img)
  }
}

export const portraitButtons=kinds.map(k=>`<button type="button" data-face="${k}" disabled><span class="ph-thumb">${outline(k)}</span><span>${views[k]}<b>確認中</b></span></button>`).join('')

// The avatar survives tab changes. The engineer's two controls are mounted only on the basic form.
export function attachPortraits(node,person,{modal,toast,avatar,profile}){
  const anchor=node||avatar
  if(!anchor||(!node&&!profile))return
  let sequence=0,record
  if(node){
    node.className='ph-strip'
    node.innerHTML=`<div class="ph-id"><strong>${camera}顔写真</strong><span></span></div>`+portraitButtons
    node.querySelector('.ph-id span').textContent=labelFor(person)
  }
  const initial=avatar?.textContent
  function open(key,file){
    if(!anchor.isConnected||!kinds.includes(key))return
    return openPortrait(person,{modal,toast},key,show,file)
  }
  function repaint(){
    if(record===undefined||!anchor.isConnected)return
    const panel=node||profile()
    if(!panel)return
    for(const button of panel.querySelectorAll('[data-face]')){
      const key=button.dataset.face,src=record?.photos[key]
      updateThumb(button.querySelector('.ph-thumb'),key,src)
      const action=!record?'再読込':src?'編集':node?'追加':'登録'
      button.querySelector('b').textContent=action
      button.setAttribute('aria-label',views[key]+'の写真を'+action)
      button.disabled=false
      button.onclick=()=>open(key)
    }
  }
  function show(result){
    if(!anchor.isConnected)return
    sequence++
    record=result
    if(avatar){
      const src=result?.photos.front||result?.photos.side
      avatar.textContent=initial
      if(src){
        const img=new Image()
        img.alt=''
        img.src=src
        avatar.replaceChildren(img)
      }
    }
    repaint()
  }
  async function refresh(){
    const n=++sequence
    try{
      const data=await request(person)
      if(n===sequence)show(data)
    }catch{if(n===sequence)show(null)}
  }
  refresh()
  return {open,repaint}
}

function fileImage(src){
  return new Promise((resolve,reject)=>{
    const img=new Image()
    img.onload=()=>resolve(img)
    img.onerror=()=>reject(Error('画像が開けません。JPEG・PNG・WebPの写真を選び直してください。'))
    img.src=src
  })
}
async function importImage(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('JPEG・PNG・WebPの画像を選んでください。')
  if(!file.size||file.size>maxBytes)throw Error('1枚15MB以下の写真を選んでください。')
  const url=URL.createObjectURL(file)
  try{
    const img=await fileImage(url)
    const w=img.naturalWidth,h=img.naturalHeight
    if(!w||!h||w*h>64000000)throw Error('画像のサイズを小さくしてもう一度お試しください。')
    // Limit memory retained during edits and remove the original file metadata.
    const ratio=Math.min(1,1920/Math.max(w,h))
    const source=document.createElement('canvas')
    source.width=Math.max(1,Math.round(w*ratio))
    source.height=Math.max(1,Math.round(h*ratio))
    const g=source.getContext('2d')
    g.fillStyle='#fff'
    g.fillRect(0,0,source.width,source.height)
    g.drawImage(img,0,0,source.width,source.height)
    return source
  }finally{URL.revokeObjectURL(url)}
}
function draw(canvas,item){
  const {source,edit}=item
  const {x,y,scale}=cropGeometry(source,edit)
  edit.x=x;edit.y=y
  const g=canvas.getContext('2d')
  g.save()
  g.fillStyle='#fff'
  g.fillRect(0,0,width,height)
  g.translate(width/2+x,height/2+y)
  g.rotate(edit.turn*Math.PI/2)
  g.scale(scale,scale)
  g.imageSmoothingQuality='high'
  g.drawImage(source,-source.width/2,-source.height/2)
  g.restore()
}
function encode(item){
  const output=document.createElement('canvas')
  output.width=width;output.height=height
  draw(output,item)
  for(const quality of [.91,.82,.7]){
    const value=output.toDataURL('image/jpeg',quality)
    if(value.startsWith(jpegPrefix)&&value.length<=maxEncoded)return value
  }
  throw Error('画像を変換できません。別の写真を選んでください。')
}
const editor=`<div class="ph-editor">
  <div class="ph-name">${I('user-round',17)}<strong></strong></div>
  <div class="ph-tabs" role="group" aria-label="写真の向き">${kinds.map(k=>`<button type="button" data-tab="${k}"><span class="ph-thumb"></span><span>${views[k]}<small></small></span>${I('check',17)}</button>`).join('')}</div>
  <input type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="顔写真ファイル">
  <div class="ph-stage">
    <button type="button" class="ph-empty" data-op="choose"><span></span><b></b><small>JPEG・PNG・WebP　1枚15MBまで</small></button>
    <div class="ph-crop" hidden>
      <canvas width="${width}" height="${height}" tabindex="0" aria-label="写真の位置調整。ドラッグまたは矢印キーで移動"></canvas>
      <div class="ph-tools">
        <p>枠の中をドラッグして、顔の位置を調整できます。</p>
        <label>拡大率 <output></output><input type="range" min="100" max="300" value="100" step="1" aria-label="拡大率"></label>
        <div class="ph-pair"><button type="button" data-op="rotate">${I('rotate-ccw',16)}左に90°</button><button type="button" data-op="reset">位置を戻す</button></div>
        <div class="ph-pair"><button type="button" data-op="choose">差し替え</button><button type="button" data-op="delete">削除</button></div>
      </div>
    </div>
    <button type="button" data-op="undo" hidden>変更を取り消す</button>
  </div>
  <p class="ph-note">正面・横顔は1枚ずつでも登録できます。本人の許可を得た写真をお使いください。求人やオファーには添付されません。</p>
  <div role="alert"></div>
  <div class="ph-footer"><button type="button" class="secondary" data-op="cancel">キャンセル</button><button type="button" class="primary" data-op="save" disabled>変更を保存</button></div>
</div>`

export async function openPortrait(person,{modal,toast},initial='front',updated=()=>{},file=null){
  modal('顔写真の登録・編集','<div class="ph-wait" role="status">写真を読み込んでいます…</div>')
  const dialog=document.querySelector('#dialog'),mount=dialog.querySelector('.ph-wait')
  dialog.classList.add('ph-modal')
  dialog.scrollTop=0
  dialog.addEventListener('close',()=>{
    if(!dialog.open&&mount.isConnected)dialog.replaceChildren()
  },{once:true})
  let current=initial,record,busy=false,drag=null
  const items={}
  try{
    record=await request(person)
    for(const key of kinds){
      const original=record.photos[key]?await fileImage(record.photos[key]):null
      items[key]={source:original,original,edit:initialEdit(),dirty:false}
    }
  }catch(e){
    if(mount.isConnected){
      mount.textContent=e.message||failure
      mount.setAttribute('role','alert')
    }
    return
  }
  if(!mount.isConnected||!dialog.open)return
  updated(record)
  mount.className='ph-mounted'
  mount.removeAttribute('role')
  mount.innerHTML=editor
  const $=s=>mount.querySelector(s)
  const input=$('[type=file]'),slider=$('[type=range]'),canvas=$('canvas'),message=$('[role=alert]'),save=$('[data-op=save]')
  $('.ph-name strong').textContent=labelFor(person)
  function preview(){
    const item=items[current]
    if(item.source)draw(canvas,item)
    slider.value=Math.round(item.edit.zoom*100)
    $('output').textContent=slider.value+'%'
    const holder=$('[data-tab="'+current+'"] .ph-thumb')
    if(item.source){
      const thumb=holder.querySelector('canvas')||document.createElement('canvas')
      thumb.width=80;thumb.height=100
      thumb.getContext('2d').drawImage(canvas,0,0,80,100)
      if(!thumb.isConnected)holder.replaceChildren(thumb)
    }else updateThumb(holder,current,null)
  }
  function state(){
    const item=items[current]
    for(const key of kinds){
      const t=$('[data-tab="'+key+'"]'),p=items[key]
      t.setAttribute('aria-pressed',String(key===current))
      const status=p.dirty?(p.source?'変更あり':'削除予定'):p.source?'登録済み':'未登録'
      t.querySelector('small').textContent=status
      t.classList.toggle('ph-remove',p.dirty&&!p.source)
    }
    $('[data-op=undo]').hidden=!item.dirty
    const changed=Object.values(items).filter(p=>p.dirty)
    save.disabled=busy||!changed.length
    save.textContent=changed.some(p=>!p.source)?'削除を反映して保存':'変更を保存'
  }
  function render(){
    const item=items[current]
    drag=null
    $('.ph-crop').hidden=!item.source
    $('.ph-empty').hidden=!!item.source
    $('.ph-empty span').innerHTML=outline(current)
    $('.ph-empty b').textContent=views[current]+'の写真を選ぶ'
    canvas.setAttribute('aria-label',views[current]+'の位置調整。ドラッグまたは矢印キーで移動')
    preview();state()
  }
  function change(){
    const item=items[current]
    const {x,y,zoom,turn}=item.edit
    item.dirty=item.source!==item.original||!!(turn||x||y||zoom!==1)
    state()
  }
  async function select(file){
    if(busy||!file)return
    busy=true
    message.textContent='画像を読み込んでいます…'
    save.disabled=true
    try{
      const source=await importImage(file)
      if(!mount.isConnected)return
      Object.assign(items[current],{source,edit:initialEdit(),dirty:true})
      message.textContent=''
      render()
    }catch(e){message.textContent=e.message||failure}
    finally{busy=false;state()}
  }
  input.onchange=()=>{const file=input.files[0];input.value='';select(file)}
  const area=$('.ph-stage')
  area.ondragover=e=>{e.preventDefault();area.classList.add('ph-over')}
  area.ondragleave=()=>area.classList.remove('ph-over')
  area.ondrop=e=>{e.preventDefault();area.classList.remove('ph-over');select(e.dataTransfer.files[0])}
  slider.oninput=()=>{
    const edit=items[current].edit
    const ratio=Number(slider.value)/100/edit.zoom
    edit.zoom=Number(slider.value)/100
    edit.x*=ratio;edit.y*=ratio
    preview();change()
  }
  canvas.onpointerdown=e=>{
    if(busy||!e.isPrimary||e.button!==0)return
    const {x,y}=items[current].edit
    drag={pointer:e.pointerId,x,y,left:e.clientX,top:e.clientY}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onlostpointercapture=()=>{drag=null}
  canvas.onpointermove=e=>{
    if(!drag||drag.pointer!==e.pointerId||busy)return
    const rect=canvas.getBoundingClientRect(),edit=items[current].edit
    edit.x=drag.x+(e.clientX-drag.left)*width/rect.width
    edit.y=drag.y+(e.clientY-drag.top)*height/rect.height
    preview();change()
  }
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key]
    if(!delta||busy)return
    e.preventDefault()
    const edit=items[current].edit
    edit.x+=delta[0];edit.y+=delta[1]
    preview();change()
  }
  async function submit(){
    const changes={}
    for(const [key,item] of Object.entries(items)){
      if(item.dirty)changes[key]=item.source?encode(item):null
    }
    if(!Object.keys(changes).length)return
    busy=true
    save.disabled=true;save.textContent='保存中…'
    dialog.querySelector('[data-act=close]').disabled=true
    slider.disabled=true
    try{
      const result=await request(person,{revision:record.revision,changes})
      updated(result)
      if(mount.isConnected&&dialog.open){
        dialog.close()
        const keys=Object.keys(changes)
        const key=keys[0]
        toast(keys.length===1?views[key]+'の写真を'+(changes[key]?'保存':'削除')+'しました。':'顔写真の変更を保存しました。')
      }
    }finally{
      busy=false
      if(mount.isConnected){
        dialog.querySelector('[data-act=close]').disabled=false
        slider.disabled=false
        state()
      }
    }
  }
  mount.onclick=async e=>{
    const button=e.target.closest('button')
    if(!button||busy)return
    const {tab,op}=button.dataset,item=items[current]
    message.textContent=''
    if(tab){
      current=tab
      render()
      return
    }
    if(op==='choose')return input.click()
    if(op==='cancel')return dialog.close()
    if(op==='save'){
      try{await submit()}catch(e){message.textContent=e.message||failure}
      return
    }
    if(op==='rotate'){
      const edit=item.edit
      edit.turn=(edit.turn+3)%4
      ;[edit.x,edit.y]=[edit.y,-edit.x]
    }else if(op==='reset')item.edit=initialEdit()
    else if(op==='delete'||op==='undo'){
      item.source=op==='undo'?item.original:null
      item.edit=initialEdit()
    }
    render();change()
  }
  for(const key of kinds)updateThumb($('[data-tab="'+key+'"] .ph-thumb'),key,record.photos[key])
  render()
  if(file)await select(file)
}

// A directory uses the same per-person object as the portrait editor. Older
// sales contacts may have uploaded their only photo from the contact book.
export async function directoryPortrait(node,member,options,editable){
  const thumb=node.querySelector('.ph-thumb')
  let person=member
  const paint=result=>{
    const {front,side}=result.photos
    const key=front?'front':side?'side':'front'
    updateThumb(thumb,key,front||side)
    node.title=front||side?'顔写真を表示':'顔写真未登録'
    if(editable){
      node.disabled=false
      node.onclick=()=>openPortrait(person,options,key,paint)
    }else if(front||side){
      node.disabled=false
      node.onclick=()=>{
        options.modal('顔写真','<div class="sf-zoom"><strong></strong><div></div></div>')
        const zoom=document.querySelector('#dialog .sf-zoom')
        zoom.querySelector('strong').textContent=member.name
        for(const k of kinds)if(result.photos[k]){
          const img=new Image()
          img.alt=views[k]+'の顔写真';img.src=result.photos[k]
          zoom.querySelector('div').append(img)
        }
      }
    }else node.disabled=true
  }
  updateThumb(thumb,'front',null)
  try{
    let data=await request(person)
    if(!data.photos.front&&!data.photos.side&&member.contactId){
      const linked={desk:'contact',key:member.contactId,name:member.name}
      const legacy=await request(linked)
      if(legacy.photos.front||legacy.photos.side){data=legacy;person=linked}
    }
    if(node.isConnected)paint(data)
  }catch{
    node.title='顔写真の読込を再試行'
    node.disabled=false
    node.onclick=()=>directoryPortrait(node,member,options,editable)
  }
}
