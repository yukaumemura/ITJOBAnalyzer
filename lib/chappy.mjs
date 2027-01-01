import {roles,skills} from '../public/model.js'
import {credential} from '../public/status-model.js'

const send=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const topics={trend:'前月との変化',jobs:'求人を確認する際の注意点',skills:'必要な技術の学習',certs:'必須ライセンスと歓迎条件の確認',places:'地域ごとの比較の仕方',firms:'企業へのヒアリング',long:'長期掲載の理由を確認する質問',pay:'年収下限の読み方'}
const allowed=new Set([...roles,...skills.map(s=>s.name),...Object.values(credential)])
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000
// Build the whole input from a closed vocabulary. No visitor text, site names or sensor readings.
export function facts(d){
 if(!d||!Object.hasOwn(topics,d.aim)||typeof d.aim!=='string'||![d.total,d.seats,d.companies,d.prior,d.long].every(count)||!d.total||d.long>d.total||d.companies>d.total||d.seats<d.total)return null
 if(!Array.isArray(d.bars)||d.bars.length>5||d.bars.some(b=>!b||!allowed.has(b.name)||!count(b.value)))return null
 if(['firms','places','pay','certs'].includes(d.aim)&&d.bars.length)return null
 return {相談テーマ:topics[d.aim],当月求人件数:d.total,前月求人件数:d.prior,募集人数:d.seats,企業数:d.companies,掲載60日以上の件数:d.long,
  内訳の定義:d.aim==='long'?'長期掲載の職種別件数':d.aim==='skills'?'技術別記載件数（複数あり）':'職種別の掲載件数',
  内訳上位:d.bars.map(b=>[b.name,b.value])}
}
export async function chappyRequest(request,key,preview=false,client=fetch){
 const reject=(message,status)=>send({message},status)
 if(!preview&&!request.headers.get('oai-authenticated-user-id')?.trim())return reject('ログインが必要です。',401)
 const ready=!!key&&!preview
 if(request.method==='GET')return send({ready})
 if(request.method!=='POST')return reject('未対応の操作です。',405)
 if(request.headers.get('x-itja-request')!=='chappy'||request.headers.get('content-type')?.split(';')[0]!=='application/json'||![null,'same-origin','none'].includes(request.headers.get('sec-fetch-site')))return reject('アクセスを確認してください。',403)
 if(!ready)return reject('OpenAI APIは未接続です。',503)
 let input
 try{
  const raw=await request.text()
  if(raw.length>1600)throw Error()
  const d=JSON.parse(raw)
  if(d.confirmed===true)input=facts(d)
 }catch{}
 if(!input)return reject('送信する集計値を確認してください。',400)
 try{
  const res=await client('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({model:'gpt-5-mini',store:false,reasoning:{effort:'minimal'},max_output_tokens:640,
    instructions:'あなたはITジョブアナライズのチャッピーAI。架空の求人集計をもとに、テーマに沿った読み取りと確認質問を日本語の短い3行で示す。求人件数と募集人数を区別し、件数で採用確率、個人の適性、人手不足、因果関係を推定しない。応募者の評価や選別をしない。集計にない企業、条件、資格、数値を補わない。記号装飾やリンクは禁止。',
    input:JSON.stringify(input)})})
  if(!res.ok)return reject('生成回答を取得できませんでした。サイト内の集計をご利用ください。',502)
  const result=await res.json()
  const body=result.output?.filter(x=>x.type==='message').flatMap(x=>x.content).filter(x=>x.type==='output_text').map(x=>x.text).join('\n').trim()
  if(!body||result.status!=='completed'||/(採用|合格|内定)(確率|率)[^\n]{0,10}[0-9０-９]/.test(body))throw Error()
  return send({body})
 }catch{return reject('回答を取得できませんでした。時間をおいて再度お試しください。',502)}
}
