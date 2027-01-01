import {mentionedLanguage} from './programming-languages.js'
import {dateAt,skills,roles,contracts,workstyles,skillStats,group,fmt,monthName} from './model.js'
import {credentials,credential} from './status-model.js'
import {joinEntry} from './entry-model.js'

const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
export const aims={
  weekly:'週次市場レポート',trend:'求人の増減',skills:'需要の高い技術',certs:'ライセンス',firms:'募集企業',jobs:'条件に合う求人',long:'長期掲載',pay:'年収下限',places:'地域別の比較'
}
// Nearest example classifier. Fit character bigram TF-IDF on a small Japanese intent corpus.
const examples={
 weekly:['週次市場レポート','前週からの求人増減','一週間の傾向'],
 trend:['今月と先月の求人件数を比較','前月から増えたか','最近の求人動向を知りたい','求人市場の傾向は','募集人数は何人','今月のまとめ'],
 skills:['どの言語の需要が高い','プログラミング言語別に教えて','フレームワークのランキング','人気のスキルは','求められる技術','何を勉強すればいい'],
 certs:['どんな資格が必要','必須の免許を教えて','歓迎ライセンスの多い順','資格と免許の違い','資格のランキング'],
 firms:['どの会社が募集している','どこの企業が多い','企業別に比較','派遣元営業の訪問先','会社名を教えて','営業先の候補'],
 jobs:['求人を探す','仕事を見せて','未経験で入れる仕事','日勤のみで転勤なし','条件に合う案件は','求人例を知りたい','どんな仕事内容','求人一覧を表示'],
 long:['長期掲載が多い職種','人手が足りない','人材不足傾向','掲載が長引く求人','60日以上の募集'],
 pay:['年収の下限','平均年収はいくら','給料を比較','給与水準','月給はいくら'],
 places:['どの地域が多い','市区町村で比較','エリア別に比較','地域ごとの求人数','都道府県別ランキング']
}
function tokens(s){
 const q=norm(s),set=new Set()
 for(let i=0;i+1<q.length;i++)set.add(q.slice(i,i+2))
 return [...set]
}
const train=Object.entries(examples).flatMap(([kind,qs])=>qs.map(q=>({kind,t:tokens(q)})))
const df=new Map()
for(const row of train)for(const word of row.t)df.set(word,(df.get(word)||0)+1)
const weight=w=>Math.log((1+train.length)/(1+(df.get(w)||0)))**2
const len=t=>Math.sqrt(t.reduce((n,w)=>n+weight(w),0))
export function classify(question){
 const q=norm(question),t=tokens(q)
 let best=0,kind=''
 for(const x of train){
   const score=x.t.reduce((n,w)=>n+(t.includes(w)?weight(w):0),0)/(len(t)*len(x.t)||1)
   if(score>best){best=score;kind=x.kind}
 }
 if(/採用率|採用確率|内定率|合格率|採用され|受か|内定し|採用しやす|年齢|性別|国籍|[男女]性|[0-9]歳/.test(q))return 'guard'
 if(/週次|今週|前週|先週|一週間|7日間/.test(q))return 'weekly'
 if(/地域別|エリア別|市区町村|都道府県別|地域ごと/.test(q))return 'places'
 if(/どの会社|どの企業|どこの会社|どこの企業|企業別|会社別|営業先/.test(q))return 'firms'
 if(/ライセンス|資格|免許/.test(q)&&!/ライセンス不要|ライセンスなし|資格不要|資格なし|無資格/.test(q))return 'certs'
 if(/掲載|不足|人手/.test(q))return 'long'
 if(/言語|スキル|フレームワーク|技術/.test(q))return 'skills'
 if(/年収|給料|給与|月給/.test(q))return 'pay'
 if(/増減|先月|前月|求人件数|何件|求人数/.test(q))return 'trend'
 if(/未経験|日勤|求人を探|仕事を探|新卒|案件を探/.test(q))return 'jobs'
 return best>=.23?kind:''
}
export const checks={day:'日勤のみ',stay:'転勤なし',first:'中途・職種未経験可',grad:'新卒枠',training:'研修記載あり',free:'必須ライセンスの記載なし',linux:'基礎にLinuxを含む',sensor:'センサー制御の求人'}
export function interpret(data,input,filters,flags){
 const q=norm(input),f={...filters},extra={...flags}
 const reset=/リセット|すべて解除|全条件を解除/.test(q)
 if(reset){for(const k in f)f[k]='';for(const k in extra)extra[k]=false}
 const match=(arr,text=x=>x.name)=>arr.filter(x=>q.includes(norm(text(x)))).sort((a,b)=>text(b).length-text(a).length)
 const cityMatches=match(data.cities),city=cityMatches[0],pref=match(data.prefs)[0]
 const firm=match(data.companies,x=>x.name.replace('株式会社','')).find(x=>x.name.length>6||q.includes(norm(x.name)))
 if(/全国/.test(q)||city||pref){
   f.city=city?.id||'';f.pref=city?.pref||pref?.id||''
   if((city||pref)&&!firm)f.company=''
 }
 if(firm)f.company=firm.id
 const tech=match(skills.filter(s=>s.kind==='framework'))[0]||mentionedLanguage(input)
 if(tech&&!/python3エンジニア/.test(q))f.skill=tech.id
 if(/スキル解除|言語指定なし/.test(q))f.skill=''
 const role=roles.find(x=>q.includes(norm(x)))||(/(?:^|[^a-z])ai(?:$|[^a-z])|機械学習/.test(q)?'データ・AI':/インフラ|ネットワーク監視/.test(q)?'インフラ':/組み込み|組込み/.test(q)?'組み込み':/テスト職|qa職/.test(q)?'QA・テスト':'')
 if(role)f.role=role
 const contract=contracts.find(s=>q.includes(s))||(/派遣求人|派遣の求人/.test(q)?'派遣社員':'')
 if(contract)f.contract=contract
 const work=workstyles.find(s=>q.includes(s))
 if(work)f.work=work
 if(/linux/.test(q))extra.linux=true
 if(/iot|センサー/.test(q))extra.sensor=true
 const cert=credentials.filter(c=>q.includes(norm(c.name))).sort((a,b)=>b.name.length-a.name.length)[0]?.id||(/普通(自動車|車)?免許/.test(q)?'car':/linuc/.test(q)?'lin':/jstqb/.test(q)?'test':/oracle/.test(q)?'db':'')
 if(cert)extra.cert=cert
 if(/日勤|夜勤なし|夜勤不可|夜勤がない/.test(q))extra.day=true
 if(/転勤なし|転勤不可/.test(q))extra.stay=true
 if(/未経験|初心者/.test(q)){extra.first=true;extra.grad=false}
 if(/新卒/.test(q)){extra.grad=true;extra.first=false}
 if(/研修あり|研修付き|研修のある/.test(q))extra.training=true
 if(/ライセンス不要|ライセンスなし|無資格|資格不要|資格なし/.test(q))extra.free=true
 const kind=classify(q)
 const err=!firm&&/トヨタ|デンソー|アイシン|スタッフサービス|株式会社|有限会社|合同会社|ソニー|日立|[ァ-ヴー]{3,}(の|社|で|は|に)(求人件数|募集企業|求人数)/.test(q)&&!role&&!tech&&!/インフラ|エンジニア/.test(q)?'その企業はサンプルに見つかりません。実在企業の募集状況は判定できません。上の企業欄からお選びください。':
   /vba|excel|sql|ruby on rails以外|以外|夜勤あり|交替なし|未経験不可/.test(q)?'その指定はこの検索に対応していません。上の選択欄と追加の条件をご利用ください。':
   cityMatches.length>1||match(data.prefs).length>1?'地域は一度に1つ指定してください。「地域別に比較」で市区町村の件数を並べられます。':
   /夜勤のみ|夜勤希望|日勤以外|交替のみ|徒歩|通勤|残業|手取り|時給|月給|以内|万円以上/.test(q)?'その勤務条件や金額は現在の相談検索では指定できません。対応する絞り込み条件を選んでください。':
   /(^|[^都道府県])[一-龥]{2,}[市区町村]/.test(q)&&!city&&!/市区町村|求人市場|市場/.test(q)?'対象地域を特定できません。上の市区町村欄からサンプル地域を選んでください。':''
 if(kind==='guard')return {error:'採用確率や年齢・性別・国籍による採用の見込みは推定しません。「中途・職種未経験可」や「研修記載あり」で、求人票に明記された条件を比較できます。'}
 if(err)return {error:err}
 const changed=JSON.stringify(f)!==JSON.stringify(filters)||JSON.stringify(extra)!==JSON.stringify(flags)
 if(!kind&&!changed&&!reset&&!tech&&!city&&!pref&&!firm&&!role&&!work&&!contract)return {error:'質問を絞り込めませんでした。下の質問例を選ぶか、「豊田市で日勤の求人を探す」のように入力してください。'}
 return {filters:f,flags:extra,aim:kind||'jobs'}
}
export function matches(j,x){
 if((x.day&&j.shift!=='日勤')||(x.stay&&j.transfer!=='なし')||(x.training&&(!j.training||j.training==='未確認'))||(x.free&&j.must.length))return false
 if(x.cert&&!j.must.includes(x.cert)&&!j.nice.includes(x.cert))return false
 if(x.sensor&&!j.title.includes('センサー制御'))return false
 if(x.linux&&!joinEntry(j).basics.includes('Linux'))return false
 if(!x.first&&!x.grad)return true
 if(j.minYears!==0)return false
 const detail=joinEntry(j)
 return (!x.first||detail.career==='mid')&&(!x.grad||detail.graduate===true)
}
export function answer(data,scope,month,aim){
 const {rows,summary:s,history}=scope,prev=history.at(-2),diff=s.postings-prev.postings
 const delta=diff===0?'前月と同じです。':`前月から${fmt(Math.abs(diff))}件${diff>0?'増えました':'減りました'}。`
 let message=`${monthName(month)}末の掲載は${fmt(s.postings)}件で、${delta}募集人数は合計${fmt(s.vacancies)}人です。`
 let bars=[],note='',title='職種別の求人件数',unit='件'
 const top=(field,k)=>[...group(rows,field)].map(([id,list])=>({name:data.name(k||field,id),value:list.length,id,list})).sort((a,b)=>b.value-a.value)
 if(aim==='weekly'){
   const prior=scope.priorWeek||[]
   const change=n=>n>0?'＋'+fmt(n):fmt(n)
   const tech=skillStats(rows).slice(0,3).map(r=>r.name+' '+fmt(r.count)+'件').join('、')
   const then=group(prior,'city'),cities=group(rows,'city')
   bars=[...new Set([...cities.keys(),...then.keys()])].map(k=>{
     const value=cities.get(k)?.length||0,d=value-(then.get(k)?.length||0)
     return {name:data.name('city',k),value,sub:'前週比 '+change(d)+'件',d}
   }).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)||b.value-a.value).slice(0,5)
   return {unit,bars,title:'市区町村別の掲載数（増減幅の大きい順）',
    message:`${dateAt(scope.day)}の掲載は${fmt(rows.length)}件。7日前の${fmt(prior.length)}件からの増減は${change(rows.length-prior.length)}件です。${tech?'記載の多い技術は'+tech+'です。':''}`,
    note:dateAt(scope.day-7)+'と月末の掲載中求人を同条件で比較。新着数・採用人数とは異なります。技術は複数計上します。'}
 }
 if(!rows.length)return {message:'この条件に合う掲載は0件です。条件を1つ外すか、集計月や地域を変えてください。',note:'求人が0件でも、採用の見込みは判断できません。',bars,title:''}
 switch(aim){
  case 'certs':{
   bars=credentials.map(c=>{const must=rows.filter(j=>j.must.includes(c.id)).length,nice=rows.filter(j=>j.nice.includes(c.id)&&!j.must.includes(c.id)).length;return {name:c.name,value:must+nice,sub:`必須 ${fmt(must)} ・ 歓迎 ${fmt(nice)}`}}).filter(x=>x.value).sort((a,b)=>b.value-a.value)
   title='必須・歓迎の記載件数'
   message=bars.length?`「${bars[0].name}」の記載が最多で、${fmt(bars[0].value)}件です。応募前に必須条件と歓迎条件を分けて確認しましょう。`:'ライセンスを明記した求人はありません。'
   note='複数のライセンスを含む求人はライセンスごとに1件と集計します。';break
  }
  case 'skills':
   bars=skillStats(rows).map(x=>({name:x.name,value:x.count,id:x.id}))
   title='言語・フレームワーク別の求人件数'
   message=`「${bars[0].name}」が${fmt(bars[0].value)}件で最も多く記載されています。${delta}`
   note='前月比較は絞り込み後の求人総数です。複数の技術を含む求人は重複します。';break
  case 'firms':case 'places':{
   const field=aim==='places'?'city':'company'
   bars=top(field)
   title=(field==='city'?'市区町村':'企業')+'別の求人件数'
   message=`「${bars[0].name}」が${fmt(bars[0].value)}件で最多です。全体で${fmt(s.firms)}社が計${fmt(s.vacancies)}人を募集しています。`
   note='同じ募集が複数人を対象とする場合も、求人件数は1件です。';break
  }
  case 'long':
   bars=top('role').map(r=>({...r,value:r.list.filter(j=>scope.day-j.from+1>=60).length,sub:'全'+fmt(r.value)+'件中'})).filter(r=>r.value>0).sort((a,b)=>b.value-a.value)
   title='60日以上掲載されている求人'
   message=`掲載60日以上は${fmt(s.long)}件です。${bars.length?bars[0].name+'の長期掲載が最多です。募集継続の理由や必要な技術を企業に確認しましょう。':''}`
   note='長期掲載には継続募集なども含まれ、人手不足の度合いや採用のしやすさは判断できません。';break
  case 'pay':
   unit='万円';title='職種別の平均年収下限'
   bars=top('role').map(r=>({name:r.name,value:Math.round(r.list.reduce((n,j)=>n+j.salary,0)/r.value),sub:fmt(r.value)+'件'})).sort((a,b)=>b.value-a.value)
   message=`求人票の年収下限の平均は${fmt(s.salary)}万円です。`
   note='求人1件につき1票で集計。実際の支給額や手取り額とは異なります。';break
  default:
   bars=top('role')
   if(aim==='jobs')message=`条件に合う求人は${fmt(s.postings)}件、${fmt(s.firms)}社です。掲載日の新しい順に、仕事の内容と必要な資格を確認できます。`
 }
 return {title,message,note,unit,bars:bars.slice(0,5).map(({list,...r})=>r)}
}
