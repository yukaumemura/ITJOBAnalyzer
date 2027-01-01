import {icon as I} from './icons.js'
export const mark=()=>`<span class="biz-mark" data-biz-logo>${I('building-2',27)}</span>`
async function request(desk,data){
  const opts={headers:{'x-itja-request':'company-logo'},cache:'no-store'}
  if(data){
    opts.method='POST'
    opts.headers['Content-Type']='application/json'
    opts.body=JSON.stringify(data)
  }
  const response=await fetch('/api/company-logo?'+new URLSearchParams({desk}),opts)
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('ログインし直してください。')
  const result=await response.json()
  if(!response.ok)throw Error(result.message||'会社ロゴを処理できませんでした。')
  return result
}
function paint(node,logo){
  if(!logo){node.innerHTML=I('building-2',28);return}
  const img=new Image()
  img.alt='会社ロゴ'
  img.src=logo
  node.replaceChildren(img)
}
async function encode(file){
  if(!file.size||file.size>15*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('15MB以下のPNG・JPEG・WebPを選んでください。')
  const url=URL.createObjectURL(file)
  try{
    const img=new Image()
    img.src=url
    try{await img.decode()}catch{throw Error('画像が開けません。別のファイルを選んでください。')}
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>64000000)throw Error('画像を小さくしてもう一度お試しください。')
    const canvas=document.createElement('canvas')
    canvas.width=320;canvas.height=160
    const g=canvas.getContext('2d'),ratio=Math.min(320/img.naturalWidth,160/img.naturalHeight)
    const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio
    g.imageSmoothingQuality='high'
    g.drawImage(img,(320-w)/2,(160-h)/2,w,h)
    return canvas.toDataURL('image/png')
  }finally{URL.revokeObjectURL(url)}
}

export function companyLogo(root,desk,modal,toast){
  let record,loading
  function display(value){
    record=value
    if(!root.isConnected)return
    for(const node of root.querySelectorAll('[data-biz-logo]'))paint(node,value.logo)
    for(const btn of root.querySelectorAll('[data-biz-logo-label]'))btn.textContent=value.logo?'ロゴを編集':'ロゴを追加'
  }
  function mount(){
    if(!root.querySelector('[data-biz-logo]'))return
    if(record){display(record);return}
    if(!loading)loading=request(desk).then(display).catch(()=>{
      const b=root.querySelector('[data-biz-logo-label]')
      if(b)b.textContent='ロゴを再読込'
    }).finally(()=>loading=null)
  }
  async function edit(){
    modal('会社ロゴの登録・編集','<div class="biz-logo-editor" role="status">読み込んでいます…</div>')
    const dlg=document.querySelector('#dialog'),box=dlg.querySelector('.biz-logo-editor')
    dlg.scrollTop=0
    dlg.addEventListener('close',()=>{if(!dlg.open&&box.isConnected)dlg.replaceChildren()},{once:true})
    let initial
    try{initial=await request(desk)}catch(e){box.textContent=e.message;return}
    if(!dlg.open||!box.isConnected)return
    display(initial)
    box.removeAttribute('role')
    box.innerHTML=`<p>${desk==='client'?'派遣先の企業情報に表示します。':'派遣元の各担当で共有し、会社紹介や営業とのメッセージに表示します。'}</p>
      <div class="biz-logo-preview"></div>
      <input type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="会社ロゴファイル">
      <div class="biz-logo-ops"><button type="button" class="secondary" data-pick></button><button type="button" data-remove>削除</button><button type="button" data-undo>元に戻す</button></div>
      <p>透過PNG・JPEG・WebPに対応（15MBまで）。縦横比を保ち、ロゴ全体が収まるように調整します。</p>
      <div class="pt-error" role="alert"></div>
      <div class="biz-logo-ops"><button type="button" class="secondary" data-act="close">キャンセル</button><button type="button" class="primary" data-save>ロゴを保存</button></div>`
    const get=s=>box.querySelector(s),file=get('input'),save=get('[data-save]'),error=get('[role=alert]')
    let next=initial.logo,busy=false
    const draw=()=>{
      paint(get('.biz-logo-preview'),next)
      get('[data-pick]').textContent=next?'画像を差し替え':'画像を選ぶ'
      get('[data-remove]').hidden=!next
      get('[data-undo]').hidden=initial.logo===next
      save.disabled=busy||initial.logo===next
      save.textContent=busy?'処理中…':next||!initial.logo?'ロゴを保存':'ロゴを削除して保存'
      for(const button of box.querySelectorAll('button:not([data-save])'))button.disabled=busy
    }
    get('[data-pick]').onclick=()=>file.click()
    file.onchange=async()=>{
      const chosen=file.files[0]
      if(!chosen||busy)return
      file.value='';busy=true;error.textContent='';draw()
      try{next=await encode(chosen)}catch(e){error.textContent=e.message}
      finally{busy=false;draw()}
    }
    get('[data-remove]').onclick=()=>{next=null;error.textContent='';draw()}
    get('[data-undo]').onclick=()=>{next=initial.logo;error.textContent='';draw()}
    save.onclick=async()=>{
      if(busy||next===initial.logo)return
      busy=true;draw();error.textContent=''
      try{
        display(await request(desk,{logo:next,revision:initial.revision}))
        if(dlg.open&&box.isConnected){dlg.close();toast(next?'会社ロゴを保存しました。':'会社ロゴを削除しました。')}
      }catch(e){error.textContent=e.message}
      finally{busy=false;draw()}
    }
    draw()
  }
  async function preview(box){
    const icon=box.querySelector('[data-biz-logo]')
    if(!icon)return
    try{
      const data=record||await request(desk)
      if(icon.isConnected)paint(icon,data.logo)
    }catch{}
  }
  return {mount,edit,preview}
}
