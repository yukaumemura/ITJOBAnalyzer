import {courseFields,maxCourses} from '../public/education-model.js'

function requireValid(ok,message){
  if(!ok)throw Object.assign(new Error(message),{code:400})
}
export function validatePrograms(list,today){
  requireValid(Array.isArray(list)&&list.length<=maxCourses,`研修は${maxCourses}件まで登録できます。`)
  const names=new Set()
  return list.map((row,index)=>{
    const item={}
    requireValid(row&&typeof row==='object'&&!Array.isArray(row),'研修の形式を確認してください。')
    for(const [key,label,type,limit] of courseFields){
      const value=row[key]??''
      requireValid(typeof value==='string',label+'を確認してください。')
      const v=value.trim()
      if(!v)continue
      if(Array.isArray(type))requireValid(type.includes(v),label+'を選択してください。')
      else requireValid(v.length<=limit,`${label}は${limit}文字以内で入力してください。`)
      if(type==='date'){
        const d=new Date(v+'T00:00:00Z')
        requireValid(/^\d{4}-\d{2}-\d{2}$/.test(v)&&v<=today&&Number.isFinite(+d)&&d.toISOString().slice(0,10)===v,'確認日は本日までの正しい日付を入力してください。')
      }
      item[key]=v
    }
    requireValid(item.name,`${index+1}件目の研修名を入力してください。`)
    const key=item.name.normalize('NFKC').replace(/\s/g,'').toLowerCase()
    requireValid(!names.has(key),'同じ研修名が複数あります。区分や期間を研修名に加えて区別してください。')
    names.add(key)
    return item
  })
}

// Catalog ids and user-entered client names belong to different namespaces.
export function catalogService(w,id,today){
  requireValid(/^C\d{3}$/.test(id)&&+id.slice(1)>=1&&+id.slice(1)<=244,'企業を選択してください。')
  const catalog=w.education??={}
  return {
    view:()=>({member:true,org:id,programs:catalog[id]??null}),
    change:({action,data})=>{
      if(action==='resetPrograms')delete catalog[id]
      else {
        requireValid(action==='savePrograms','研修の操作が不正です。')
        catalog[id]=validatePrograms(data.programs,today)
      }
    }
  }
}
