// Only the first two digits determine the same-origin asset. Keep the full code in the form.
export const postalHint='7桁の郵便番号で町域・大字名まで自動入力します。'
export function postalDigits(raw){
 const text=raw.normalize('NFKC').trim().replace(/^〒\s*/,'').replace(/[ー−‐‑‒–—]/g,'-')
 return /^\d{3}-?\d{4}$/.test(text)?text.replace('-',''):''
}
export async function lookupPostal(code,request=fetch){
 if(!/^\d{7}$/.test(code))return []
 const response=await request('./postal/'+code.slice(0,2)+'.json',{cache:'no-cache',signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error('Postal data unavailable')
 const {areas,codes}=await response.json()
 return (codes[code.slice(2)]||[]).map(([index,town])=>[...areas[index],town])
}

export function postalControl(form,key,dirty,lookup=lookupPostal){
 const field=k=>form.elements.namedItem(k)
 const zip=field(key)
 const columns={homeZip:['homePref','homeCity','homeTown','homeAza','homeStreet'],zip:['pref','city','town','aza','street'],
   emergencyZip:['emergencyPref','emergencyCity','emergencyTown','emergencyAza','emergencyStreet']}
 const [pref,city,town,aza,street]=columns[key].map(field)
 const box=zip.closest('.eg-postal'),message=box.querySelector('[data-zip-info]')
 const choice=box.querySelector('[data-zip-choice]'),select=choice.querySelector('select')
 let generation=0,loading=false
 function reset(){
   generation++
   loading=false
   select.onchange=null
   choice.hidden=select.disabled=true
   message.textContent=''
 }
 function apply([region,locality,district],focus){
   reset()
   // Older profiles used one line for the town and lot number. Separate an exact prefix only.
   if(district&&!town.value&&street.value.startsWith(district)){
     street.value=street.value.slice(district.length).trimStart()
   }
   pref.value=region
   city.value=locality
   town.value=district
   message.textContent=district?region+locality+district+' を入力しました。':
     region+locality+' を入力しました。町域・大字名が特定できないため、必要な場合は手入力してください。'
   dirty()
   if(focus)(district?aza:town).focus()
 }
 async function search(manual=false){
   reset()
   const code=postalDigits(zip.value)
   if(!code){
     if(manual){
       message.textContent='郵便番号を7桁で入力してください。'
       zip.focus()
     }
     return
   }
   if(zip.value!==code){zip.value=code;dirty()}
   const token=generation
   loading=true
   message.textContent='住所を検索しています…'
   let matches
   try{
     matches=await lookup(code)
   }catch{
     if(token===generation)message.textContent='住所を読み込めませんでした。再検索するか、直接入力してください。'
     return
   }finally{
     if(token===generation)loading=false
   }
   if(token!==generation||zip.value!==code||zip.matches(':disabled')||!form.isConnected)return
   if(!matches.length){
     message.textContent='該当する住所がありません。郵便番号を確認するか、直接入力してください。'
     return
   }
   if(matches.length===1)return apply(matches[0],manual)
   message.textContent=matches.length+'件の候補から住所を選んでください。'
   select.replaceChildren(new Option('住所を選択',''),...matches.map(([p,c,t],i)=>new Option([p,c,t].filter(Boolean).join('　'),String(i))),new Option('住所を手入力する','manual'))
   choice.hidden=select.disabled=false
   select.onchange=()=>{
     if(token!==generation||zip.value!==code||!select.value)return
     if(select.value==='manual'){reset();pref.focus();return}
     apply(matches[Number(select.value)],true)
   }
   if(manual)select.focus()
 }
 zip.oninput=event=>{if(!event.isComposing)return search()}
 zip.oncompositionend=()=>search()
 for(const el of [pref,city,town])el.oninput=reset
 box.querySelector('[data-eg="postal"]').onclick=()=>search(true)
 return {reset,pending:()=>loading}
}
