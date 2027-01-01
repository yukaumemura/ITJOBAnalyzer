import {oldNames,programmingExams,spokenExams} from './exam-families.js'

// Public fee references checked 2026-12-21. No rates are fetched at runtime.
// Scores and stars are separate from official exam grades.
export const checkedOn='2026年12月21日'
const org={
  ipa:['情報処理推進機構（IPA）','www.ipa.go.jp/shiken/mousikomi/schedule.html'],
  c:['サーティファイ','www.sikaku.gr.jp/js/cpjv/cp/introduction/'],
  java:['サーティファイ','www.sikaku.gr.jp/js/cpjv/jv/introduction/'],
  cpp:['C++ Institute','cppinstitute.org/'],
  oracle:['日本オラクル','www.oracle.com/jp/education/news/'],
  ciw:['CIW','ciwcertified.com/exam-requirements/'],
  python:['Pythonエンジニア育成推進協会','pythonic-exam.com/','pythonic-exam.com/'],
  ruby:['Rubyアソシエーション','www.ruby.or.jp/ja/certification/examination/'],
  php:['PHP技術者認定機構','www.phpexam.jp/summary/novice8','www.phpexam.jp/summary/novice8'],
  vba:['オデッセイ コミュニケーションズ','vbae.odyssey-com.co.jp/'],
  aws:['Amazon Web Services','aws.amazon.com/jp/certification/'],
  cisco:['シスコシステムズ','www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccna/index.html'],
  lpi:['LPI-Japan','linuc.org/guide/'],
  jstqb:['日本科学技術連盟','www.juse.or.jp/sqip/qualification/jstqb/foundation_pbt.html'],
  mos:['オデッセイ コミュニケーションズ','mos.odyssey-com.co.jp/exam/examfee.html'],
  car:['愛知県警察','www.pref.aichi.jp/police/menkyo/tetsuzuki/menkyoshiken/','www.pref.aichi.jp/police/menkyo/tetsuzuki/menkyoshiken/'],
  electric:['電気技術者試験センター','www.shiken.or.jp/construction/'],
  radio:['日本無線協会','www.nichimu.or.jp/vc-files/kshiken/pdf/toku.pdf','www.nichimu.or.jp/'],
  jlpt:['日本国際教育支援協会','info.jees-jlpt.jp/myjlpt/application.html'],
  toeic:['国際ビジネスコミュニケーション協会','www.iibc-global.org/toeic/'],
  toefl:['ETS','www.toefl-ibt.jp/test_takers/toefl_ibt/advantages.html','www.ets.org/toefl.html'],
  ielts:['IDP Education','ieltsjp.com/japan/about/test-guide/test-fee'],
  eiken:['日本英語検定協会','www.eiken.or.jp/eiken/item/261jukenguide.pdf','www.eiken.or.jp/eiken/'],
  topik:['韓国教育財団','www.kref.or.jp/topik/'],
  hsk:['HSK日本実施委員会','www.hskj.jp/hsk3_index/'],
  ru:['ロシア語能力検定委員会','www.tokyorus.ac.jp/kentei/application.html'],
  delf:['アンスティチュ・フランセ','institutfrancais.jp/kansai/examens/'],
  dele:['セルバンテス文化センター東京','tokio.cervantes.es/jp/dele_diplomas/exams_dele_may.htm'],
  goethe:['ゲーテ・インスティトゥート','www.goethe.de/ins/jp/ja/spr/prf/gzb2.cfm']
}
// Keep the institution's website separate from the fee schedule or test-specific guide.
const sites={
  ipa:'www.ipa.go.jp/',c:'www.sikaku.gr.jp/',java:'www.sikaku.gr.jp/',oracle:'www.oracle.com/jp/',
  ciw:'ciwcertified.com/',ruby:'www.ruby.or.jp/ja/',php:'www.phpexam.jp/',vba:'vbae.odyssey-com.co.jp/',
  cisco:'www.cisco.com/c/ja_jp/index.html',lpi:'linuc.org/',jstqb:'www.juse.or.jp/',mos:'mos.odyssey-com.co.jp/',
  electric:'www.shiken.or.jp/',jlpt:'info.jees-jlpt.jp/',ielts:'ieltsjp.com/japan',topik:'www.kref.or.jp/',
  hsk:'www.hskj.jp/',ru:'www.tokyorus.ac.jp/kentei/',delf:'institutfrancais.jp/',dele:'tokio.cervantes.es/',
  goethe:'www.goethe.de/ins/jp/ja/index.html'
}
export const fields=[
  ['exam','情報処理・セキュリティ','badge-check','国家試験 IPA 基礎'],
  ['codeExam','プログラミング言語能力認定','code-xml','プログラミング認定 言語認定 開発 資格'],
  ['spokenExam','語学','globe','語学資格 外国語検定 語学検定'],
  ['infra','クラウド・ネットワーク','cloud','インフラ 通信'],
  ['data','OS・データベース','database','サーバー DB 運用保守'],
  ['dev','開発・テスト','code-xml','ソフトウェアテスト 品質保証 QA'],
  ['drive','自動車運転免許','map-pin','運転免許 車両'],
  ['field','電気工事・無線','network','設備・通信工事']
].map(([key,title,icon,terms])=>({section:['drive','field'].includes(key)?'免許・技能':'IT資格',key,title,icon,terms}))
fields.splice(fields.findIndex(x=>x.key==='drive'),0,{section:'IT資格',key:'office',title:'オフィス・業務ソフト',icon:'file-text'})
export const catalog=[]
function add(key,id,short,full,grade,stars,price,agency,note='',path='',suffix=''){
  const ref=oldNames[id]
  const [institution,feeUrl,home]=org[agency]
  const fee=typeof price==='number'?price.toLocaleString('ja-JP')+'円':price
  const caption=(ref||full)+suffix
  const name=(ref||full).replaceAll(',','')+suffix
  const url='https://'+(path||feeUrl)
  catalog.push({no:catalog.length+1,key,id:suffix?id+'-g'+parseInt(grade):id,baseId:id,caption,type:['drive','field'].includes(key)?'免許':'資格',short,full:full||ref,grade,stars,fee,note,institution,url,home:'https://'+(sites[agency]||home||feeUrl),name})
}
for(const [id,short,title,grade,stars] of [
  ['ip','IP','ITパスポート試験','レベル1',1],['fe','FE','基本情報技術者試験','レベル2',2],
  ['ap','AP','応用情報技術者試験','レベル3',3],['sec','SG','情報セキュリティマネジメント試験','レベル2',2],
  ['sc','SC','情報処理安全確保支援士試験','レベル4',5],['st','ST','ITストラテジスト試験','レベル4',5],
  ['sa','SA','システムアーキテクト試験','レベル4',5],['pm','PM','プロジェクトマネージャ試験','レベル4',5],
  ['nw','NW','ネットワークスペシャリスト試験','レベル4',5],['dbsp','DB','データベーススペシャリスト試験','レベル4',5],
  ['es','ES','エンベデッドシステムスペシャリスト試験','レベル4',5],['sm','SM','ITサービスマネージャ試験','レベル4',5],
  ['au','AU','システム監査技術者試験','レベル4',5]
])add('exam',id,short,title,grade,stars,7500,'ipa',id==='sc'?'試験のみ':'')
for(const [id,short,body] of [['langc','C言語','c'],['langjava','Java','java']]){
  for(const [grade,cost,level] of [['3級',5700,1],['2級',6900,3],['1級',8300,4]])
    add('codeExam',id,short,'',grade,level,cost,body,'','',' '+grade)
}
const code=(...row)=>add('codeExam',...row)
for(const [id,short,name,grade,stars] of [
  ['cla','CLA','C Certified Associate Programmer','Associate',3],
  ['cpa','CPA','C++ Certified Associate Programmer','Associate',3],
  ['cpp-exam','CPP','C++ Certified Professional Programmer','Professional',5]
])code(id,short,name,grade,stars,'US$325〜','cpp','試験のみ','cppinstitute.org/'+short.toLowerCase())
for(const [id,grade,stars,cost] of [['javab','Bronze',2,18755],['javas','Silver',3,48593],['javag','Gold',4,48593]])
  code(id,'Java SE','',grade,stars,cost,'oracle','1試験')
code('js-cert','CIW JS','','Specialist',3,'US$175','ciw','1D0-735')
for(const [id,grade,stars,price,slug] of [
  ['py','基礎',2,11000,'basic'],['py-practice','実践',3,13200,'cpe'],['py-data','データ分析',3,11000,'cda'],['py-applied','分析実践',4,13200,'cpda']
])code(id,'Python 3',id==='py'?'Python 3 エンジニア認定基礎試験':'',grade,stars,price,'python','','cbt.odyssey-com.co.jp/pythonic-exam/python3'+slug+'.html')
code('ruby-s','Ruby','','Silver',3,16500,'ruby')
code('ruby-g','Ruby','','Gold',4,16500,'ruby')
code('php8','PHP8','','初級',2,13200,'php','一般価格','cbt.odyssey-com.co.jp/phpexam/php8_2.html')
code('vba-b','Excel VBA','','ベーシック',2,13200,'vba','','vbae.odyssey-com.co.jp/about/excel_basic.html')
code('vba-s','Excel VBA','','スタンダード',3,14850,'vba','','vbae.odyssey-com.co.jp/about/excel_standard.html')
const speech=(...row)=>add('spokenExam',...row)
for(const n of [5,4,3,2,1])speech('jlpt'+n,'JLPT','日本語能力試験（JLPT）N'+n,'N'+n,6-n,7500,'jlpt','国内')
speech('toeic','TOEIC L&R','','スコア制',3,'7,700円〜','toeic','紙の認定証付 7,810円','www.iibc-global.org/toeic/test/lr/flow.html')
speech('toeic-sw','TOEIC S&W','','スコア制',3,10450,'toeic','公開テスト','www.iibc-global.org/toeic/test/sw.html')
speech('toefl','TOEFL','','スコア制',4,'US$195','toefl','国内・通常申込')
speech('ielts','IELTS','','バンド制',4,27500,'ielts','国内・通常')
for(const [id,g,s,c] of [['eiken5','5級',1,4000],['eiken4','4級',1,4600],['eiken3','3級',2,6800],['eiken-pre2','準2級',2,8400],['eiken-plus','準2級プラス',3,8600],['eiken2','2級',3,9000],['eiken-pre1','準1級',4,10400],['eiken1','1級',5,12400]])
  speech(id,'英検','実用英語技能検定 '+g,g,s,c,'eiken','従来型・本会場')
for(let n=1;n<=6;n++)speech(n<=2?'topik1':'topik2',n<=2?'TOPIK I':'TOPIK II','',n+'級',Math.min(5,n),n<=2?5000:7700,'topik','筆記方式','',' '+n+'級')
for(const [i,fee] of [3850,5060,6600,7920,9900,11550].entries())speech('hsk'+(i+1),'HSK','漢語水平考試（HSK） '+(i+1)+'級',(i+1)+'級',[1,1,2,3,4,5][i],fee,'hsk','筆記')
for(const [i,fee] of [7000,7000,6000,5000].entries())speech('ru'+(i+1),'露検','ロシア語能力検定試験 '+(i+1)+'級',(i+1)+'級',5-i,fee,'ru','別途手数料')
speech('delf-b2','DELF','フランス語学力資格試験 DELF B2','B2',4,24500,'delf','一般')
speech('dele-b2','DELE','スペイン語検定 DELE B2','B2',4,19000,'dele','国内')
speech('goethe-b2','Goethe','Goethe-Zertifikat B2','B2',4,30000,'goethe','一般・全科目')
for(const [id,short,title,grade,stars,cost,path] of [
  ['aws-cp','AWS CLF','Cloud Practitioner','基礎',2,100,'cloud-practitioner'],
  ['aws','AWS SAA','Solutions Architect – Associate','Associate',3,150,'solutions-architect-associate'],
  ['aws-pro','AWS SAP','Solutions Architect – Professional','Professional',5,300,'solutions-architect-professional']
])add('infra',id,short,'AWS Certified '+title,grade,stars,'US$'+cost,'aws','基本料金','aws.amazon.com/jp/certification/certified-'+path+'/')
add('infra','ccna','CCNA','Cisco Certified Network Associate','Associate',3,'US$300','cisco','200-301')
for(const i of [1,2])add('data',i===1?'lin':'lin2','LinuC','LinuC レベル'+i,'レベル'+i,i+2,33000,'lpi','2試験の合計')
add('data','db','Oracle DB','ORACLE MASTER Silver DBA 2019','Silver',3,48593,'oracle','1試験')
add('dev','test','JSTQB FL','JSTQB認定テスト技術者資格 Foundation Level','Foundation',2,22000,'jstqb','紙試験')
for(const [product,expert] of [['Excel',false],['Excel',true],['Word',false],['Word',true],['PowerPoint',false],['Outlook',false],['Access',true]]){
  const version=['Outlook','Access'].includes(product)?'2019':'365'
  add('office','mos-'+product+(expert?'-ex':''),'MOS','MOS '+product+' '+version+(expert?' エキスパート':''),expert?'上級':'一般',expert?3:1,12980,'mos','一般価格')
}
add('drive','car','普通免許','','第一種',2,1900,'car','愛知・指定校卒の受験のみ','www.pref.aichi.jp/police/menkyo/tetsuzuki/menkyoshiken/images/shikyouhutuuissyu.pdf')
add('field','electric','電工二種','','第二種',3,11100,'electric','ネット申込','www.shiken.or.jp/construction/second/')
add('field','electric1','電工一種','第一種電気工事士','第一種',4,13000,'electric','ネット申込','www.shiken.or.jp/construction/first/')
add('field','radio','一陸特','','第一級',3,7200,'radio','国家試験')

export const aliases={
  fe:['FE','基本情報技術者試験','基本情報','キホンジョウホウ'],ap:['AP','応用情報技術者試験','応用情報'],
  sec:['SG','情報セキュリティマネジメント試験','セキュマネ'],
  aws:['AWS','SAA','ソリューションアーキテクト','Solutions Architect Associate'],
  ccna:['シスコ','Cisco'],lin:['Linux','リナック','LinuC1'],db:['オラクルマスター','Oracle Silver','オラクルシルバー'],
  py:['Python 3 エンジニア認定基礎試験','パイソン'],test:['JSTQB FL','ソフトウェアテスト'],
  car:['普通免許','運転免許','普通自動車免許','普通運転免許','普通車','普通一種','自動車運転免許'],
  electric:['第2種電気工事士','電工二種','第二種電工','電工2種'],radio:['一陸特','1陸特','第1級陸上特殊無線技士']
}
const examMap=new Map([...programmingExams,...spokenExams].map(x=>[x.id,x]))
for(const item of examMap.values()){
  aliases[item.id]=[...(aliases[item.id]||[]),...item.aliases]
}
export const normalize=name=>name.normalize('NFKC').toLowerCase().replace(/[\s,・]/g,'')
export const byName=new Map(catalog.map(x=>[normalize(x.name),x]))
// An existing user may have entered the full title or a short code. Do not
// use a shared title such as TOPIK II or Java to infer a particular grade.
const synonyms=new Map()
for(const row of catalog)for(const alias of [row.full,row.short]){
  const key=normalize(alias)
  if(synonyms.has(key)&&synonyms.get(key)!==row)synonyms.set(key,null)
  else synonyms.set(key,row)
}
export const lookupLicense=name=>byName.get(normalize(name))||synonyms.get(normalize(name))
export const licenseId=name=>normalize(lookupLicense(name)?.name||name)
export function matching(key,query,order='no',selection=new Set()){
  const terms=query.normalize('NFKC').trim().split(/\s+/).filter(Boolean)
  const matches=catalog.filter(x=>{
    if(key==='chosen'?!selection.has(x.no):key&&key!==x.key)return false

    const group=fields.find(g=>g.key===x.key)
    const corpus=normalize([x.short,x.full,x.name,x.grade,x.institution,group.title,...aliases[x.baseId]||[]].join(' '))
    return terms.every(q=>corpus.includes(normalize(q))||(/^\d+$/.test(q)&&Number(q)===x.no))
  })
  if(order==='easy'||order==='hard')matches.sort((a,b)=>(order==='easy'?1:-1)*(a.stars-b.stars)||a.no-b.no)
  if(order==='title')matches.sort((a,b)=>a.full.localeCompare(b.full,'ja'))
  return matches
}

export const rowById=new Map(catalog.map(x=>[x.id,x]))
const legacy=new Map()
for(const row of catalog)if(row.id!==row.baseId){
  if(!legacy.has(row.baseId))legacy.set(row.baseId,[])
  legacy.get(row.baseId).push(row.id)
}
export const licenseOptions=id=>legacy.get(id)||[id]
export const licenseLabel=id=>rowById.get(id)?.caption||oldNames[id]
