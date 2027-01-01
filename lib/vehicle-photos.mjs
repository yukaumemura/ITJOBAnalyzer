import {vehicles,unitList,vehicleAngles,photoSize} from '../public/vehicle-model.js'
import {jpegPrefix} from '../public/portrait-model.js'
import {validJpeg} from './jpeg.mjs'

const maxUpload=10*1024*1024
const fail=(message,code=400)=>{throw Object.assign(Error(message),{code})}

export function personalVehicles(w,me){
 if(me?.desk==='engineer')return w.portal.engineerProfiles?.[me.key.slice(2)]?.vehicles
 if(me?.desk==='freelance')return w.portal.freelanceVehicles?.[me.key]
 if(me?.desk==='sales')return w.portal.salesVehicles?.[me.key]
}

export function photoIds(values={}){
 const ids=new Set()
 for(const [id] of vehicles){
   if(!values[id+'Work'])continue
   for(const unit of unitList(values,id))for(const angle of Object.keys(vehicleAngles)){
     const ref=unit[id+'Photo'+angle]
     if(ref)ids.add(ref)
   }
 }
 return ids
}

// Never take a storage key, owner or vehicle attachment from the browser.
const objectKey=(owner,me,ref)=>'vehicle-images/v1/'+encodeURIComponent(owner)+'/'+encodeURIComponent(me.key)+'/'+ref+'.jpg'
export async function getVehiclePhoto(bucket,owner,me,values,ref){
 if(!ref||!photoIds(values).has(ref))fail('車体写真が見つかりません。',404)
 const obj=await bucket.get(objectKey(owner,me,ref))
 if(!obj)fail('車体写真が見つかりません。',404)
 return new Response(obj.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store',
   'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})
}

// Photos have a bounded transport envelope. The ordinary workspace JSON still
// has its original 50,000 character limit after removing the photo payload.
export async function readVehicleUpload(req){
 const tooLarge=()=>fail('写真の合計サイズが大きすぎます。数枚ずつ保存してください。',413)
 if(Number(req.headers.get('content-length'))>maxUpload)tooLarge()
 if(!req.body)fail('写真を確認してください。')
 const reader=req.body.getReader(),decoder=new TextDecoder()
 let length=0,raw=''
 for(;;){
   const {done,value}=await reader.read()
   if(done)break
   length+=value.length
   if(length>maxUpload){await reader.cancel();tooLarge()}
   raw+=decoder.decode(value,{stream:true})
 }
 return raw+decoder.decode()
}

export async function saveWithPhotos(bucket,owner,me,before,values,changes,commit){
 if(!Array.isArray(changes)||changes.length>120)fail('一度に変更する写真は120枚までです。')
 const jobs=[],seen=new Set()
 for(const change of changes){
   const {kind,index,angle,image}=change||{}
   if(!vehicles.some(([id])=>id===kind)||!values?.[kind+'Work']||
      !Number.isInteger(index)||index<0||!Object.hasOwn(vehicleAngles,angle)||typeof angle!=='string')fail('車両と撮影方向を確認してください。')
   const unit=unitList(values,kind)[index],tag=kind+':'+index+':'+angle
   if(!unit||seen.has(tag))fail('車両と撮影方向を確認してください。')
   seen.add(tag)
   const field=kind+'Photo'+angle
   if(image===null){delete unit[field];continue}
   if(!validJpeg(image,photoSize))fail('車体写真を読み取れません。画像を選び直してください。')
   const ref=crypto.randomUUID()
   unit[field]=ref
   jobs.push({ref,image})
 }
 const after=photoIds(values)
 const obsolete=[...before].filter(ref=>!after.has(ref))
 if(!jobs.length&&!obsolete.length)return commit()
 if(!bucket)fail('写真を保存できません。時間をおいて再度お試しください。',503)
 const remove=async refs=>{
   if(!refs.length)return
   try{await bucket.delete(refs.map(ref=>objectKey(owner,me,ref)))}
   catch{console.warn('車体写真の保存領域を整理できませんでした。')}
 }
 // Unique object names keep the previous revision usable until D1 commits.
 const staged=[]
 let result
 try{
   for(const {ref,image} of jobs){
     const body=Uint8Array.from(atob(image.slice(jpegPrefix.length)),c=>c.charCodeAt(0))
     const stored=await bucket.put(objectKey(owner,me,ref),body,{httpMetadata:{contentType:'image/jpeg',cacheControl:'private, no-store'}})
     if(!stored)fail('写真を保存できませんでした。',503)
     staged.push(ref)
   }
   result=await commit()
 }catch(error){
   await remove(staged)
   throw error
 }
 await remove(obsolete)
 return result
}
