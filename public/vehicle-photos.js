import {safe as h} from './locations.js'
import {vehicles,unitList,vehicleAngles,photoSize} from './vehicle-model.js'
import {maxBytes,jpegPrefix} from './portrait-model.js'

export function fitVehicle(width,height){
 const scale=Math.min(photoSize.width/width,photoSize.height/height,1)
 const w=Math.round(width*scale),h=Math.round(height*scale)
 return [(photoSize.width-w)/2,(photoSize.height-h)/2,w,h]
}

async function preparePhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('JPG・PNG・WebPを選択してください。')
 if(!file.size||file.size>maxBytes)throw Error('15MB以内の画像を選択してください。')
 const image=await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>null)
 if(!image)throw Error('写真を開けません。別の画像を選択してください。')
 try{
   const canvas=document.createElement('canvas')
   const {width,height,maxEncoded}=photoSize
   canvas.width=width
   canvas.height=height
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#eef4f4'
   ctx.fillRect(0,0,width,height)
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(image,...fitVehicle(image.width,image.height))
   for(const quality of [.87,.77,.62,.48]){
     const src=canvas.toDataURL('image/jpeg',quality)
     if(src.startsWith(jpegPrefix)&&src.length<=maxEncoded)return src
   }
   throw Error('写真を縮小できません。別の画像を選択してください。')
 }finally{image.close()}
}

function slot(name,title,label,value,person){
 const pending=value.startsWith(jpegPrefix),removed=value==='remove'
 const src=pending?value:value&&!removed?'/api/work?'+new URLSearchParams({desk:person.desk,actor:person.key,vehiclePhoto:value}):''
 return `<div class="ve-photo" data-ve-slot data-label="${label}" data-title="${title}">
   <input type="hidden" name="${name}" value="${h(value)}">
   <strong>${label}</strong>
   ${src?`<button type="button" class="ve-thumb" data-enlarge aria-label="${title}を拡大"><img loading="lazy" src="${h(src)}" alt="${title}"></button>`:''}
   <div class="ve-controls">
     <label class="eg-btn ve-pick">${src?'変更':'＋ 登録'}<input type="file" data-ve-file accept="image/jpeg,image/png,image/webp" aria-label="${title}を${src?'変更':'登録'}"></label>
     ${src?`<button class="eg-btn eg-danger" type="button" data-ve-delete aria-label="${title}を削除">削除</button>`:''}
   </div>
   <small role="status">${removed?'削除予定':pending?'未保存':''}</small>
 </div>`
}

export function photoCell({vehicle:[id,title],record,index},me){
 const tiles=Object.entries(vehicleAngles).map(([angle,label])=>{
   const key=id+'Photo'+angle
   return slot((index?index+'.':'')+key,`${title}${index+1}台目の${label}写真`,label,record[key]||'',me)
 })
 return `<td data-vehicle="${id}"><div class="ve-photos">${tiles.join('')}</div></td>`
}

// Upload only edited slots. Persisted IDs are never trusted as attachments.
export function takePhotoChanges(values){
 const changes=[]
 for(const [kind] of vehicles){
   if(!values[kind+'Work'])continue
   unitList(values,kind).forEach((unit,index)=>{
     for(const angle of Object.keys(vehicleAngles)){
       const field=kind+'Photo'+angle,image=unit[field]
       if(image==='remove'||image?.startsWith(jpegPrefix))changes.push({kind,index,angle,image:image==='remove'?null:image})
       delete unit[field]
     }
   })
 }
 return changes
}

export function bindVehiclePhotos(panel,form,person,dirty){
 function replace(tile,value){
   const name=tile.querySelector('input[type=hidden]').name
   const {title,label}=tile.dataset
   const parent=tile.parentElement
   tile.outerHTML=slot(name,title,label,value,person)
   parent.querySelector(`[data-label="${label}"] [data-ve-file]`)?.focus({preventScroll:true})
   dirty()
 }
 panel.onchange=async e=>{
   const input=e.target
   if(!input.matches('[data-ve-file]'))return
   const file=input.files[0]
   if(!file)return
   const tile=input.closest('[data-ve-slot]'),status=tile.querySelector('[role=status]')
   status.textContent='読み込み中…'
   form.dataset.photoBusy='1'
   form.inert=true
   try{
     const value=await preparePhoto(file)
     if(tile.isConnected)replace(tile,value)
   }catch(error){
     status.textContent=error.message
   }finally{
     input.value=''
     delete form.dataset.photoBusy
     form.inert=false
   }
 }
 return target=>{
   const button=target.closest('[data-ve-delete],[data-enlarge]')
   if(!button)return false
   const tile=button.closest('[data-ve-slot]')
   if(button.hasAttribute('data-ve-delete')){
     if(window.confirm(tile.dataset.title+'を削除しますか？「変更を保存」で確定します。'))replace(tile,'remove')
   }else{
     const dialog=document.createElement('dialog')
     dialog.className='ve-viewer'
     dialog.setAttribute('aria-label',tile.dataset.title)
     const image=tile.querySelector('img').cloneNode()
     image.loading='eager'
     const close=document.createElement('button')
     close.type='button'
     close.textContent='閉じる'
     close.onclick=()=>dialog.close()
     dialog.append(tile.dataset.title,image,close)
     dialog.onclose=()=>dialog.remove()
     document.body.append(dialog)
     dialog.showModal()
   }
   return true
 }
}
