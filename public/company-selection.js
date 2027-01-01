// A named firm still uses the original single-company route. A set of
// explicitly checked IDs always wins over the current candidate filters.
export function companySelection(chosen,visible,{key='',word='',market=''}={}){
 const ids=[...new Set(chosen)]
 if(ids.length===1)return {company:ids[0]}
 if(ids.length)return {company:'',companyScope:{explicit:true,ids}}
 word=word.trim()
 if(!key&&!word&&!market)return {company:''}
 const matches=visible.filter(x=>!x.privateOnly).map(x=>x.id)
 return {company:'',companyScope:{ids:[...new Set(matches)],key,word,market,explicit:false}}
}
export function companyDescription(data,{company,companyScope:s}){
 if(company)return data.name('company',company)
 if(!s)return ''
 const names=s.ids.slice(0,2).map(id=>data.name('company',id).replace('株式会社',''))
 return s.explicit?'選択中 '+s.ids.length+'社　'+names.join('、')+(s.ids.length>2?' ほか':''):
  [s.market,s.key,s.word&&'「'+s.word+'」',s.ids.length+'社'].filter(Boolean).join(' ／ ')
}
export const companyIds=f=>f.company?[f.company]:f.companyScope?.ids||[]
export function withoutCompanies(f){
 const {companyScope,...other}=f
 return {...other,company:''}
}
