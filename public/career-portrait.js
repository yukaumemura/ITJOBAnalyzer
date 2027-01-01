// Personal use only. The model, source records and result stay in this page.
import {careerProjects} from './engineer-model.js'
import {skillMaster} from './career-skills-master.js'
import {careerAliases} from './career-skill-names.js'
import {icon} from './icons.js'
import {safe as h} from './locations.js'

// A small nearest-centroid text classifier. Each line is a labelled collection
// of sample tasks, independent of the member and the site's demo accounts.
const examples=[
 ['ITサポート','ヘルプデスク 社内ヘルプデスク テクニカルサポート ITサポート 社内SE PCキッティング パソコン設定 アカウント管理 問い合わせ対応 障害の一次切り分け IT資産管理'],
 ['システム運用・保守','システム運用 ネットワーク監視 運用監視 システム保守 保守運用 ジョブ管理 監視業務 障害対応 障害復旧 ログ調査 インフラ運用 サーバー運用 運用手順書'],
 ['インフラ構築','インフラエンジニア ネットワーク設計 サーバー構築 クラウド構築 基盤構築 インフラ設計 ネットワーク構築 AWS Azure Linux Docker VMware'],
 ['情報セキュリティ','情報セキュリティ サイバーセキュリティ セキュリティ監視 脆弱性診断 インシデント対応 不正アクセス検知 セキュリティ対策 SOC'],
 ['ソフトウェア開発','Web開発 システム開発 アプリ開発 ソフトウェア開発 プログラマー プログラミング コーディング フロントエンド バックエンド 詳細設計 機能実装 API開発 Java Python C# PHP JavaScript React'],
 ['テスト・品質保証','テストエンジニア テスター ソフトウェア検証 動作検証 単体テスト 結合テスト 評価試験 品質保証 品質管理 テスト設計 不具合報告 テスト実施 QA'],
 ['組込み・制御','組み込み開発 組込みエンジニア 制御設計 制御ソフト 車載開発 組込制御 マイコン制御 PLC 回路設計 ファームウェア センサー計測 Arduino'],
 ['データ分析・活用','データサイエンス データ分析 集計分析 統計解析 可視化 データ抽出 データ基盤 機械学習 AI開発 データベース設計 データエンジニア Python SQL Tableau'],
 ['プロジェクト推進','プロジェクト管理 プロジェクトリーダー プロジェクトマネージャー 進捗管理 課題管理 要件定義 顧客折衝 ベンダー調整 チーム管理 PMO PM PL'],
 ['事務・業務改善','事務 一般事務 営業事務 経理事務 総務事務 データ入力 資料作成 帳票作成 集計業務 マクロ作成 業務効率化 業務改善 事務処理 Excel VBA'],
 ['製造・生産','製造業 製造ライン 部品組立 組み立て 組付け 組立作業 外観検査 加工作業 工場勤務 生産管理 設備保全 機械オペレーター 部品検査'],
 ['接客・販売','接客販売 販売員 店舗運営 品出し レジ業務 接客対応 商品管理 書店 店頭販売 売り場づくり お客様対応'],
 ['営業・顧客提案','法人営業 提案営業 営業担当 新規開拓 商談 顧客訪問 人材コーディネーター ルート営業 企画営業 人材紹介'],
 ['デザイン・制作','Webデザイナー グラフィックデザイン デザイナー UIデザイン UX設計 バナー制作 サイト制作 画面デザイン 動画編集 イラスト制作 Figma'],
 ['物流・配送','配送業務 配達員 仕分け作業 倉庫管理 在庫管理 入出荷 ピッキング 運送 ドライバー 配送ルート 梱包作業'],
 ['教育・研修','講師 教員 教師 研修担当 授業 教材作成 学習指導 生徒指導 社内研修の企画 新人教育'],
 ['介護・福祉','介護職 介護福祉士 デイサービス 訪問介護 生活支援員 身体介助 介護スタッフ 福祉施設']
]
const common=new Set('社内 web se 担当 業務 作業 管理 経験 対応 設計 開発 シス ステ テム システ ステム サポ ポー ート サポー ポート エン ンジ ジニ ニア エンジ ンジニ ジニア 作成 顧客 企画 製造 IT'.toLowerCase().split(' '))
const phrases=unique(examples.flatMap(([,text])=>text.toLowerCase().split(' '))).filter(s=>s.length>=3&&/[ぁ-龥]/.test(s))
const phrasePattern=new RegExp(phrases.sort((a,b)=>b.length-a.length).join('|'),'g')
function features(value){
 const normalized=value.normalize('NFKC').toLowerCase()
 const terms=new Set((normalized.match(phrasePattern)||[]).map(w=>'@'+w))
 for(const part of normalized.match(/[a-z][a-z0-9#+]*|[ぁ-ヿ一-龥ー]+/g)||[]){
   if(/^[a-z]/.test(part)){if(part.length>1)terms.add(part);continue}
   for(const n of [2,3])for(let i=0;i+n<=part.length;i++)terms.add(part.slice(i,i+n))
 }
 for(const word of common)terms.delete(word)
 return terms
}
const training=examples.map(([name,samples])=>[name,features(samples)])
const weights=new Map()
for(const [,words] of training)for(const w of words)weights.set(w,(weights.get(w)||0)+1)
for(const [w,df] of weights)weights.set(w,Math.log((training.length+1)/df)**2*(w.startsWith('@')?5:1))
const norm=words=>Math.sqrt([...words].reduce((s,w)=>s+(weights.get(w)||0),0))
const centroids=training.map(([name,words])=>({name,words,length:norm(words)}))
// Weight actual roles and activities more than a long list of software.
function classify(sources){
 const query=new Map()
 for(const [text,weight] of sources){
   for(const term of features(text))if(weights.has(term))query.set(term,Math.max(weight,query.get(term)||0))
 }
 const length=Math.sqrt([...query].reduce((s,[t,v])=>s+weights.get(t)*v*v,0))
 if(!length)return ''
 const ranked=centroids.map(({name,words,length:size})=>{
   let score=0,matched=0
   for(const [w,value] of query)if(words.has(w)){
     score+=value*weights.get(w)
     matched+=value*(w.startsWith('@')?3:1)
   }
   return {name,score:score/(size*length),matched}
 }).sort((a,b)=>b.score-a.score)
 const [first,next]=ranked
 // Abstain on a weak or ambiguous match. A tool alone is not a job title.
 return first.matched>=2&&first.score>=0.075&&first.score>next.score*1.12?first.name:''
}

const clean=value=>String(value??'').replace(/【[^】]*】/g,' ').replace(/^[\s・●\-]+/,'').replace(/\s+/g,' ').trim()
function unique(values){return [...new Set(values.filter(Boolean))]}
const list=(values,limit=3)=>unique(values.map(clean)).slice(0,limit).join('、')
const clip=(value,max=52)=>Array.from(value).length>max?Array.from(value).slice(0,max-1).join('')+'…':value
const quote=value=>'「'+clip(value)+'」'
const used=row=>Object.values(row).some(v=>typeof v==='string'&&v.trim())
const lines=values=>values.flatMap(v=>(v||'').split(/[\n。]/)).map(clean).filter(Boolean)
const outcome=values=>{
 const phrases=lines(values)
 return phrases.find(s=>/削減|短縮|向上|改善|達成|効率化|自動化|完成|公開|取得|合格/.test(s))||phrases[0]||''
}

// Look for shared, explicitly named skills using the same spellings as the picker.
// Match whole Latin tokens so JavaScript is distinct from Java and MySQL from SQL.
const terms=new Map()
for(const name of skillMaster.flatMap(group=>group.skills)){
 for(const label of [name,...(careerAliases[name]||[])])if(label.length>=2)terms.set(label.normalize('NFKC').toLowerCase(),name)
}
const escaped=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')
const pattern=new RegExp('(?<![a-z0-9#+])(?:'+[...terms.keys()].sort((a,b)=>b.length-a.length).map(s=>escaped(s)).join('|')+')(?![a-z0-9#+])','gi')
function tools(values){
 const text=values.filter(Boolean).join('\n').normalize('NFKC').replace(/【[^】]*】/g,' ')
 return unique((text.match(pattern)||[]).map(t=>terms.get(t.toLowerCase())))
}

// Only describe actions actually mentioned, never infer personal traits.
function demonstratedStrength(records){
 const patterns=[
   [/FAQ|ナレッジ|手順書|マニュアル/,'知識を整理し、ほかの人が使える形にまとめる力'],
   [/自動化|マクロ|効率化/,'繰り返し作業の手間を減らす工夫'],
   [/切り分け|原因調査|原因究明|再現手順/,'不具合の原因を順に絞り込む力'],
   [/要件定義|ヒアリング|顧客折衝/,'相手の要望を聞き、必要な条件を整理する力'],
   [/進捗管理|日程調整|進行管理/,'関係者と足並みをそろえて仕事を進める力'],
   [/新人教育|技術指導|後輩指導/,'自分の経験を次の担当者に伝える力']
 ]
 for(const text of records){
   if(/未経験|未対応|できな|予定|希望|していない|未実施/.test(text))continue
   for(const [pattern,strength] of patterns)if(pattern.test(text))return {text,strength}
 }
}

export function careerPortrait({schools=[],trainingSchools=[],careers=[]}){
 const education=schools.filter(used)
 const courses=trainingSchools.filter(used)
 const work=careers.filter(c=>used({...c,id:''})||c.additionalProjects?.some(used))
 const projects=work.flatMap(careerProjects)
 const learning=courses.filter(c=>!['受講予定','中止'].includes(c.status))
 const majors=education.flatMap(s=>[s.major,s.department,s.faculty]).map(clean).filter(Boolean)
 const actual=values=>lines(values).filter(s=>!/未経験|未担当|未実施|担当外|予定|希望|していない/.test(s))
 const functions=actual(work.map(c=>c.role))
 const roles=list(functions,2)
 const assignments=actual(projects.flatMap(p=>[p.projectName,p.phase,p.project,p.detail]))
 const details=actual(projects.map(p=>p.detail))
 const strength=demonstratedStrength(lines(details))
 const practice=strength?.text||outcome(details)
 const tasks=practice||list(lines(assignments),1)
 const environment=actual(projects.map(p=>p.environment))
 const study=learning.flatMap(c=>[c.skills,c.content,c.course])
 const trainingResult=outcome(learning.map(c=>c.result))
 const selfStudy=list(lines(projects.map(p=>p.learning)),1)
 const taught=tools([...majors,...study,...learning.map(c=>c.result)])
 const applied=tools([...environment,...assignments,...functions])
 const shared=taught.filter(t=>applied.includes(t))
 const professional=!!(roles||tasks)
 const academic=!!(majors.length||list(study)||trainingResult||selfStudy)
 const areas=[
   ['book-open','学歴',education.length+'校',list(majors)||list(education.map(s=>s.graduation||s.degree))],
   ['clipboard-list','職業訓練校通学歴',courses.length+'校',list(courses.map(c=>list([c.course,c.status],2)),2),list(learning.map(c=>c.content||c.skills),1),trainingResult],
   ['briefcase-business','職務経歴',work.length+'社',roles,list(projects.map(p=>p.phase||p.projectName),2),practice,list(applied,5)||list(environment,1)]
 ].map(([symbol,label,count,...facts],i)=>({symbol,label,count,facts:unique(facts).map(f=>clip(f,65)),present:!![education,courses,work][i].length}))
 const note=areas.some(a=>a.present)?'学科・訓練内容・担当業務のいずれかを入力すると、経歴に基づく紹介文が表示されます。':'学歴・職業訓練校通学歴・職務経歴のいずれかを入力すると、ここに人物像と強みが表示されます。'
 if(!professional&&!academic&&!list(environment))return {areas,note}
 const domain=professional?classify([[functions.join(' '),3],[assignments.join(' '),1],[environment.join(' '),0.3]]):
   classify([[majors.join(' '),1],[study.join(' '),1.5],[selfStudy,1]])
 const evidence=[]
 let headline
 if(professional){
   headline=domain?domain+'を軸に経験を積んできた方です。':
     roles?quote(roles)+'の実務経験がある方です。':'担当した案件や業務から、実務経験が読み取れます。'
   if(domain&&roles&&!tasks)evidence.push('経験した職種は'+quote(roles)+'です。')
   if(strength)evidence.push(quote(strength.text)+'という経験から、'+strength.strength+'がうかがえます。')
   else if(tasks)evidence.push('実務では'+quote(tasks)+'に携わってきました。')
   else if(applied.length)evidence.push('実務で使った技術は'+list(applied)+'です。')
 }else{
   headline=domain?domain+'に関わる学びを重ねている方です。':
     majors.length?quote(majors[0])+'を専門分野としている方です。':
     list(study)?quote(list(study,1))+'に取り組んでいる方です。':
     trainingResult?'職業訓練での成果を具体的に示せる方です。':
     selfStudy?'自分で取り組んだ学習経験がある方です。':'開発・運用環境に使用技術の記載があります。'
 }
 if(majors.length&&(professional||domain))evidence.push('学校では'+quote(list(majors,2))+'で学びました。')
 const training=list(learning.map(c=>c.content||c.skills||c.course),2)
 if(training&&(professional||domain||majors.length))evidence.push('職業訓練では'+quote(training)+'に取り組みました。')
 if(trainingResult)evidence.push('訓練の成果として'+quote(trainingResult)+'を挙げています。')
 if(selfStudy&&!training)evidence.push('自己研鑽では'+quote(selfStudy)+'に取り組んでいます。')
 if(!professional&&list(environment))evidence.push('職歴に記載された技術は'+quote(list(applied)||list(environment,1))+'です。')
 let tip
 if(shared.length&&professional){
   evidence.push(list(shared)+'は、学習と実務の両方に共通する技術です。')
   tip=shared[0]+'を学んだときの課題と、職場でどう使ったかを順に話すと、成長の過程が伝わります。'
 }else if(practice&&/[0-9０-９]/.test(practice)){
   tip='実務で挙げた数字に、どんな工夫をしたかを添えると、貢献の大きさが伝わります。'
 }else if(trainingResult){
   tip='訓練での成果は、制作物や課題の中で自分が担当した部分を具体的に伝えましょう。'
 }else if(professional){
   tip=(applied[0]?applied[0]+'を使った場面で、':'担当した業務で、')+'何を工夫し、誰の仕事がどう変わったかを一つ挙げてみましょう。'
 }else{
   tip=(taught[0]?taught[0]+'を使った':'学んだ内容を使った')+'課題や制作物があれば、工夫した点も一緒に書いてみましょう。'
 }
 return {areas,headline,body:evidence.join(''),tip,domain}
}

const sparkle='<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M10 3c1.1 6.7 2.3 8 9 9-6.7 1-7.9 2.3-9 9-1-6.7-2.3-8-9-9 6.7-1 8-2.3 9-9ZM19 2v5m-2.5-2.5h5M20 17v4m-2-2h4"/></svg>'
function portraitHTML({headline,body,tip,areas,note}){
 const sources=areas.map(a=>'<div><dt>'+icon(a.symbol,16)+a.label+'<span>'+a.count+'</span></dt><dd>'+
   (a.facts.map(h).join('<br>')||(a.present?'分野や内容の記載なし':'未入力'))+'</dd></div>').join('')
 const text=headline?'<div data-portrait-text><h3>'+h(headline)+'</h3>'+(body?'<p>'+h(body)+'</p>':'')+'</div>'+
    '<div class="eg-portrait-tip"><strong>伝え方のヒント</strong><span>'+h(tip)+'</span></div>':'<p>'+h(note)+'</p>'
 return text+'<details><summary>分析の根拠'+icon('chevron-down',16)+'</summary><dl>'+sources+
   '</dl><small>端末内の文章分類モデルと記入内容を使った要約です。職業訓練と自己研鑽は実務と区別します。性格や採用適性は判定しません。</small></details>'
}
export function portraitCard(records){
 const result=careerPortrait(records)
 return '<section class="eg-card eg-portrait" data-portrait aria-label="AIキャリア分析">'+
   '<div class="eg-portrait-head"><span>'+sparkle+'</span><div><h2>AIキャリア分析</h2><small>入力に合わせて端末内で自動更新</small></div>'+
   '<button type="button" class="eg-btn" data-copy-portrait'+(result.headline?'':' hidden')+'>'+icon('copy',16)+'紹介文をコピー</button></div>'+
   '<div data-portrait-result>'+portraitHTML(result)+'</div></section>'
}
export function bindPortrait(form,toast){
 const card=form.querySelector('[data-portrait]')
 if(!card)return
 const output=card.querySelector('[data-portrait-result]'),button=card.querySelector('[data-copy-portrait]')
 let pending,timer
 function refresh(){
   clearTimeout(timer)
   if(!pending||!card.isConnected)return
   const result=careerPortrait(pending)
   pending=null
   const open=output.querySelector('details').open
   const focused=output.querySelector('summary')===document.activeElement
   output.innerHTML=portraitHTML(result)
   output.querySelector('details').open=open
   if(focused)output.querySelector('summary').focus({preventScroll:true})
   button.hidden=!result.headline
 }
 button.onclick=async()=>{
   refresh()
   const text=output.querySelector('[data-portrait-text]')
   if(!text)return
   try{
     await navigator.clipboard.writeText([...text.children].map(el=>el.textContent).join('\n'))
     toast('紹介文をコピーしました。')
   }catch{
     document.getSelection()?.selectAllChildren(text)
     toast('紹介文を選択しました。端末のコピー操作をお使いください。')
   }
 }
 return records=>{
   pending=records
   clearTimeout(timer)
   timer=setTimeout(refresh,400)
 }
}
