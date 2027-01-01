import {chatSamples,chatNames,extraChatNames} from './chat-tools.js'
import {mix,byId} from './sample-seed.js'

import {programming,languageSearch,exactLanguages} from './programming-languages.js'
import {frameworks,toolAdditions} from './environment-catalog.js'
export const skills=[...programming,...frameworks]
export const skillById=Object.fromEntries(skills.map(item=>[item.id,item]))

export const sections=[
  ['基本環境',[
    ['language','プログラミング言語','code-xml'],
    ['framework','フレームワーク','blocks'],
    ['os','OS','monitor'],
    ['engine','データベース（DBMS）','database'],
    ['db','データベース管理ツール','table-2'],
    ['office','オフィスソフト','sheet'],
    ['client','クライアントソフト','laptop'],
    ['browser','Webブラウザ・開発者ツール','globe'],
  ]],
  ['開発・テスト',[
    ['editor','テキストエディタ','file-text'],
    ['ide','IDE（統合開発環境）','laptop'],
    ['source','開発・バージョン管理','git-compare-arrows'],
    ['script','スクリプト・自動化','code-xml'],
    ['build','ビルド・テストツール','list-checks'],
    ['api','APIテストツール','network'],
    ['ci','CI/CDツール','git-compare-arrows'],
    ['diff','差分比較・検索ツール','list-checks'],
  ]],
  ['サーバー・インフラ',[
    ['server','サーバー・ミドルウェア','server'],
    ['hosting','ホスティングサービス','cloud'],
    ['vm','仮想マシン','cpu'],
    ['containers','コンテナ管理','blocks'],
    ['iac','インフラ構築・管理','layers'],
    ['network','ネットワーク・接続','network'],
    ['vpn','VPNクライアント','network'],
    ['transfer','ファイル転送・圧縮','layers'],
  ]],
  ['運用保守',[
    ['monitor','監視・ログ管理','chart-column'],
    ['operations','運用保守・ジョブ管理','clock-3'],
    ['security','セキュリティ管理','badge-check'],
  ]],
  ['業務支援',[
    ['chat','ビジネスチャットツール','messages-square'],
    ['meeting','Web会議ツール','monitor'],
    ['share','ファイル共有・ストレージ','cloud'],
    ['wiki','文書管理・ナレッジ共有','book-open'],
    ['task','タスク・プロジェクト管理','clipboard-list'],
    ['ai','生成AIツール','cpu'],
    ['design','デザインソフト','shapes'],
  ]],
]
export const categories=sections.flatMap(([,entries])=>entries)
// The sample order below is independent of presentation to keep seeds stable.
const samples=[
  ['editor',88,['Visual Studio Code','Visual Studio Code','Visual Studio Code','Vim','サクラエディタ','Sublime Text','Notepad++']],
  ['hosting',69,['AWS','AWS','AWS','Microsoft Azure','Microsoft Azure','Google Cloud','Vercel','さくらのクラウド']],
  ['vm',44,['VMware vSphere','VMware vSphere','Hyper-V','VirtualBox','KVM','QEMU']],
  ['ci',67,['GitHub Actions','GitHub Actions','GitHub Actions','GitLab CI/CD','GitLab CI/CD','Jenkins','CircleCI','Azure Pipelines']],
  ['db',60,['DBeaver','DBeaver','A5:SQL Mk-2','MySQL Workbench','pgAdmin','Oracle SQL Developer','SSMS']],
  ['api',52,['Postman','Postman','Postman','Insomnia','Bruno','SoapUI','Hoppscotch']],
  ['task',92,['Jira','Jira','Jira','Backlog','Backlog','Redmine','Asana','Trello','Notion']],
  ['ai',61,['GitHub Copilot','GitHub Copilot','ChatGPT','ChatGPT','Claude','Gemini','Amazon Q Developer']],
  ['design',26,['Figma','Figma','Figma','Adobe Photoshop','Adobe Illustrator','Sketch','Canva']],
  ['os',97,['Windows','Windows','Windows Server','Linux','Linux','Ubuntu','Red Hat Enterprise Linux','Amazon Linux','Rocky Linux','macOS','UNIX','AIX','Android','iOS']],
  ['engine',78,['PostgreSQL','PostgreSQL','MySQL','MySQL','Oracle Database','Oracle Database','Microsoft SQL Server','MariaDB','SQLite','IBM Db2','MongoDB','Redis','Amazon DynamoDB']],
  ['office',83,['Excel','Excel','Excel','Word','PowerPoint','Access','Outlook','Microsoft 365','Google スプレッドシート','Google ドキュメント','Google スライド']],
  ['source',81,['Git','Git','GitHub','GitHub','GitLab','Subversion','Bitbucket','Sourcetree','Azure Repos']],
  ['script',55,['PowerShell','PowerShell','Bash','シェルスクリプト','Excel VBA','Windows バッチ','VBScript','Perl','SQL','PL/SQL']],
  ['build',65,['Apache Maven','Gradle','npm','Vite','webpack','JUnit','pytest','Jest','Selenium','Playwright','JMeter']],
  ['server',53,['Apache HTTP Server','Nginx','Nginx','Microsoft IIS','Apache Tomcat','WildFly','Oracle WebLogic Server','Active Directory','BIND','Postfix']],
  ['containers',43,['Docker','Docker','Docker Compose','Kubernetes','Kubernetes','OpenShift','Helm','Amazon ECS','Podman']],
  ['iac',36,['Terraform','Terraform','Ansible','Ansible','AWS CloudFormation','Azure Bicep','Chef','Puppet','Packer']],
  ['network',48,['Cisco IOS','Tera Term','Tera Term','WinSCP','PuTTY','OpenSSH','Wireshark','FortiGate','F5 BIG-IP','YAMAHA RTX']],
  ['monitor',46,['Zabbix','Zabbix','Nagios','Datadog','Amazon CloudWatch','Azure Monitor','Prometheus','Grafana','Splunk','Elastic Stack']],
  ['operations',42,['JP1','JP1','Systemwalker','Hinemos','JobCenter','ServiceNow','Jira Service Management','Veeam Backup & Replication','Backup Exec','Commvault']],
  ['security',39,['Microsoft Defender for Endpoint','CrowdStrike Falcon','ESET PROTECT','Microsoft Sentinel','Trend Micro Apex One','Microsoft Entra ID']],
  ['chat',92,chatSamples],
  ['client',57,['リモート デスクトップ接続','Windows App','Citrix Workspace app','Omnissa Horizon Client','TeamViewer','AnyDesk','RealVNC Viewer','Thunderbird','MobaXterm','RLogin']],
  ['browser',73,['Google Chrome','Microsoft Edge','Firefox','Safari','Chrome DevTools','Firefox Developer Tools']],
  ['diff',42,['WinMerge','Beyond Compare','Meld','DiffMerge','Everything','ripgrep']],
  ['vpn',45,['Cisco Secure Client','FortiClient','GlobalProtect','OpenVPN Connect','WireGuard','AWS VPN Client']],
  ['transfer',48,['FileZilla Client','Cyberduck','FFFTP','rsync','7-Zip','Lhaplus']],
  ['meeting',76,['Zoom Meetings','Google Meet','Webex Meetings','Microsoft Teams 会議','Jitsi Meet','Whereby']],
  ['share',71,['OneDrive','Google Drive','Box','Dropbox','SharePoint','Nextcloud']],
  ['wiki',51,['Confluence','esa','Qiita Team','DocBase','Kibela','Docusaurus']],

]
const ide={python:['PyCharm','Spyder'],java:['IntelliJ IDEA','Eclipse'],swift:['Xcode'],kotlin:['Android Studio','IntelliJ IDEA'],go:['GoLand'],php:['PhpStorm'],csharp:['Visual Studio','Rider'],cplusplus:['Visual Studio','CLion'],rust:['RustRover'],ruby:['RubyMine'],javascript:['WebStorm'],typescript:['WebStorm']}
const cache=new WeakMap()
const allIDE=[...new Set(Object.values(ide).flat())]
const scriptName=name=>exactLanguages(name).length?name+'（自動化）':name
const toolSets=[['ide',70,allIDE],...samples.map(([k,rate,list])=>[k,rate,k==='script'?list.map(scriptName):list])]
// Both keyword matching and ranking use the same assignment. A search only
// examines the tool groups that can contain the user's query.
function assigned(job,seed,i){
  const values=originalTools(job,seed,i)
  const extra=toolAdditions[toolSets[i][0]]
  const salt=seed+410000+i*83
  // Keep existing tool assignments and add a secondary tool to some sample jobs.
  if(!extra||mix(salt)%100>=(values.length?22:4))return values
  return [...values,extra[mix(salt+1)%extra.length]]
}
function originalTools(job,seed,i){
  if(i===0){
    const list=ide[job.skills[0]]
    return list&&mix(seed+5)%100<70?[list[mix(seed+7)%list.length]]:[]
  }
  const [key,chance,list]=toolSets[i]
  const salt=seed+13+(i-1)*11
  const infrastructure=job.role==='インフラ'||job.role==='社内SE'
  const coverage=infrastructure&&['server','iac','network','monitor','operations','security'].includes(key)?85:
    job.role==='QA・テスト'&&key==='build'?90:key==='design'&&job.role==='フロントエンド'?80:chance
  if(mix(salt)%100>=coverage)return []
  const first=list[mix(salt+1)%list.length]
  if(key==='os'){
    if(job.role==='モバイル'&&job.skills[0]==='swift')return ['iOS']
    if(job.role==='モバイル'&&job.skills[0]==='kotlin')return ['Android']
    if(['Ubuntu','Red Hat Enterprise Linux','Amazon Linux','Rocky Linux'].includes(first))return ['Linux',first]
    if(first==='AIX')return ['UNIX',first]
    return [first]
  }
  if(mix(salt+2)%100<21){
    const second=list[mix(salt+3)%list.length]
    if(first!==second)return [first,second]
  }
  return [first]
}
export function matchTool(accept){
  const matches=[]
  toolSets.forEach(([, ,list],i)=>{
    const names=new Set([...list,...(toolAdditions[toolSets[i][0]]||[])].filter(name=>accept(name)||(aliases[name]&&accept(aliases[name]))))
    if(names.size)matches.push({i,names})
  })
  return matches.length?j=>{
    const seed=byId(j)*983
    for(const {i,names} of matches){
      for(const value of assigned(j,seed,i))if(names.has(value))return true
    }
    return false
  }:null
}
export function labelsFor(job){
  if(cache.has(job))return cache.get(job)
  const seed=byId(job)*983
  const labels={language:[],framework:[]}
  for(const skill of new Set(job.skills)){
    const entry=skillById[skill]
    if(entry)labels[entry.kind].push(entry.name)
  }
  toolSets.forEach(([key],i)=>labels[key]=assigned(job,seed,i))
  cache.set(job,labels)
  return labels
}

// A single catalog supplies the modal, the dashboard and the exact match filters.
// Tool IDs are scoped to the genre. Native skill IDs keep their historical values.
export const skillGroups=categories.map(([key,title,icon])=>{
  const toolIndex=toolSets.findIndex(([k])=>k===key)
  const entries=toolIndex<0?skills.filter(s=>s.kind===key):
    [...new Set([...toolSets[toolIndex][2],...(toolAdditions[key]||[])])].map(name=>({name,id:key+':'+(key==='script'?name.replace(/（自動化）$/,''):name),kind:key}))
  return {key,title,icon,entries,toolIndex}
})
export const skillEntry=new Map(skillGroups.flatMap(g=>g.entries.map(e=>[e.id,e])))
const aliases={
  ...chatNames,...extraChatNames,
  'Nuxt':'Nuxt.js ニュクスト','Express.js':'ExpressJS','NestJS':'Nest.js','Angular':'アンギュラー','Flutter':'フラッター','PyTorch':'パイトーチ','Django REST framework':'DRF','Windows Presentation Foundation':'WPF','Windows Forms':'WinForms','Microsoft Foundation Classes':'MFC',
  'TensorFlow':'テンソルフロー','Spring Framework':'スプリングフレームワーク','CakePHP':'ケークピーエイチピー','Jetpack Compose':'Android Compose','Google Kubernetes Engine':'GKE','Azure Kubernetes Service':'AKS','Amazon EKS':'Elastic Kubernetes Service',
  'Adobe Photoshop':'フォトショップ フォトショ','Adobe Illustrator':'イラストレーター イラレ','CLIP STUDIO PAINT':'クリスタ','Affinity Designer':'アフィニティデザイナー','Blender':'ブレンダー','Figma':'フィグマ','Microsoft Project':'MS Project','OpenAI Codex':'コーデックス',
  'CentOS Stream':'セントオーエス','Debian':'デビアン','Google フォーム':'Google Forms','Power BI':'PowerBI',
  'リモート デスクトップ接続':'RDP mstsc リモートデスクトップ Windows Remote Desktop',
  'Windows App':'リモートデスクトップ Microsoft Remote Desktop',
  'Citrix Workspace app':'シトリックス Citrix Receiver','Omnissa Horizon Client':'VMware Horizon Client 仮想デスクトップ VDI',
  'Thunderbird':'サンダーバード メールソフト メールクライアント','MobaXterm':'SSHクライアント 端末エミュレータ',
  'Google Chrome':'クローム','Microsoft Edge':'エッジ','Firefox':'ファイアフォックス',
  'Cisco Secure Client':'Cisco AnyConnect シスコ','FortiClient':'フォーティクライアント',
  'FileZilla Client':'FTPクライアント SFTP ファイルジラ','7-Zip':'7zip セブンジップ',
  'Google Drive':'Google ドライブ グーグルドライブ','OneDrive':'ワンドライブ',
  'Zoom Meetings':'ズーム','Google Meet':'グーグルミート','Confluence':'コンフルエンス',
  'WinMerge':'ウィンマージ ファイル比較','Beyond Compare':'ファイル比較',
  'Visual Studio Code':'VS Code',
  'GitHub Copilot':'Copilot','AWS':'Amazon Web Services',
  'Google Cloud':'GCP','Microsoft Azure':'Azure','Vue.js':'VueJS',
  'C#':'Cシャープ CSharp','C++':'CPP Cプラスプラス','Spring Boot':'Spring',
  'Ruby on Rails':'Rails RoR','IntelliJ IDEA':'IntelliJ','MySQL Workbench':'MySQL ワークベンチ',
  'SSMS':'SQL Server Management Studio',
  'Red Hat Enterprise Linux':'RHEL レッドハット','Linux':'リナックス','Windows':'ウィンドウズ',
  'Windows Server':'Windowsサーバー','PostgreSQL':'Postgres ポスグレ','Oracle Database':'オラクル Oracle DB',
  'Microsoft SQL Server':'MSSQL SQLServer','Excel':'Microsoft Excel エクセル','Excel VBA':'VBA エクセルマクロ',
  'Word':'Microsoft Word ワード','PowerPoint':'Microsoft PowerPoint パワポ パワーポイント',
  'Access':'Microsoft Access アクセス','Microsoft 365':'Office 365 M365',
  'Subversion':'SVN','Kubernetes':'k8s クバネティス','Docker':'ドッカー',
  'Nginx':'エンジンエックス','Microsoft IIS':'Internet Information Services',
  'Apache HTTP Server':'Apache httpd','Active Directory':'AD','Amazon CloudWatch':'AWS CloudWatch',
  'シェルスクリプト':'Shell Script','Bash（自動化）':'シェル','Windows バッチ':'バッチファイル bat',
  'Zabbix':'ザビックス','JP1':'JP1/AJS3','Tera Term':'テラターム','WinSCP':'ウィンエスシーピー'
}
const genreTerms={
  client:'クライアント リモート接続 リモート操作 VDI デスクトップ 仮想デスクトップ シンクライアント client software',
  browser:'ブラウザー 開発者ツール devtools',diff:'ファイル比較 差分ツール diff grep',
  vpn:'リモートアクセス VPNソフト 仮想専用線',transfer:'FTP SFTP 圧縮 解凍 アーカイバ',
  meeting:'オンライン会議 ビデオ会議 遠隔会議',share:'オンラインストレージ クラウドストレージ',
  wiki:'Wiki 社内ドキュメント 手順書 ナレッジ管理',
  chat:'社内チャット チャットツール ビジネスチャット 連絡ツール コミュニケーションツール メッセンジャー 社内SNS team messaging business chat',
  os:'オペレーティングシステム 基本ソフト',engine:'DB データベースソフト RDBMS SQL NoSQL',
  db:'データベースツール DB管理ツール DBツール',office:'Officeソフト オフィスツール',
  server:'サーバー インフラ Webサーバ',network:'インフラ ネットワーク 接続ツール 通信',
  iac:'IaC Infrastructure as Code インフラツール 構成管理',
  source:'開発ツール ソースコード管理 バージョン管理',build:'開発ツール テスト自動化',
  containers:'コンテナ オーケストレーション インフラ',script:'運用自動化 スクリプト言語',
  monitor:'運用保守 運用監視 監視ツール ログ分析 インフラ',operations:'運用保守ツール 運用管理 バックアップ ITSM',
  security:'運用保守 セキュリティ EDR',hosting:'クラウド インフラ'
}
const normalize=s=>s.normalize('NFKC').trim().toLowerCase().replace(/[\s・()\/.]/g,'')
export function matchSkillOption(entry,text){
  const q=normalize(text)
  return normalize(entry.name).includes(q)||normalize(aliases[entry.name]||'').includes(q)||
    (entry.languageIds||[]).some(id=>normalize(skillById[id].name).includes(q))
}
export function findSkillGroups(term){
  const q=normalize(term)
  if(!q)return skillGroups
  const exact=skillGroups.find(group=>normalize(group.title)===q)
  if(exact)return [exact]
  return skillGroups.map(group=>{
    if(normalize(group.title).includes(q)||normalize(genreTerms[group.key]||'').includes(q))return group
    if(group.key==='language')return {...group,entries:languageSearch(term)}
    const entries=group.entries.filter(e=>normalize(e.name).includes(q)||
      (aliases[e.name]&&normalize(aliases[e.name]).includes(q)))
    return {...group,entries}
  }).filter(g=>g.entries.length)
}
export function skillPredicate(ids){
  const selected=new Set(ids),tests=[]
  for(const {entries,toolIndex} of skillGroups){
    const wanted=entries.filter(e=>selected.has(e.id))
    if(!wanted.length)continue
    if(toolIndex<0){
      const keys=new Set(wanted.map(e=>e.id))
      tests.push(j=>j.skills.some(id=>keys.has(id)))
    }else{
      const names=new Set(wanted.map(e=>e.name))
      tests.push(j=>assigned(j,byId(j)*983,toolIndex).some(name=>names.has(name)))
    }
  }
  return j=>tests.length>0&&tests.every(test=>test(j))
}

import {conditions,entryCohort} from './job-facts.js'

// Only the fictional job adapter calls this. Existing job IDs, original skill
// order, firm, salary, dates and the source random stream are left intact.
// For each month distribute rare languages across distinct graduate/mid-career
// examples. The figures are for trying the UI, never observed market demand.
const scriptIndex=toolSets.findIndex(([k])=>k==='script')
const scriptIds=new Map(toolSets[scriptIndex][2].map(name=>[name,exactLanguages(name.replace(/（自動化）$/,''))[0]?.id]).filter(([,id])=>id))
const supplemental=programming.filter(s=>s.id.startsWith('lang-')&&!scriptIds.has(scriptName(s.name)))
const emphasis={
 '組み込み':'C|VHDL|SystemVerilog|Verilog|MATLAB|Simulink',
 'データ・AI':'R|Julia|Scala|MATLAB',
 'モバイル':'Objective-C|Dart',
 'バックエンド':'Scala|Elixir|Clojure|COBOL|Dart',
 '社内SE':'Visual Basic .NET|Visual Basic|ABAP|Google Apps Script',
 'インフラ':'C|Lua|Groovy|Z Shell',
 'QA・テスト':'Groovy|LabVIEW|C',
 'フロントエンド':'Elm|JSX|Dart'
}
const roleExamples=new Map(Object.entries(emphasis).map(([role,names])=>[role,names.split('|').map(name=>exactLanguages(name)[0].id)]))
export function applyLanguageSamples(postings){
 const cohorts=new Map()
 const byLanguage=new Map()
 for(const fw of frameworks.filter(x=>x.id.startsWith('fw-')))for(const id of fw.languageIds){
   if(!byLanguage.has(id))byLanguage.set(id,[])
   byLanguage.get(id).push(fw.id)
 }
 for(const j of postings){
  const serial=byId(j)
  for(const key of assigned(j,serial*983,scriptIndex)){
   if(key==='Excel VBA')j.excelVba=true
   const id=scriptIds.get(key)
   if(id&&!j.skills.includes(id))j.skills.push(id)
  }
  const pool=roleExamples.get(j.role)
  if(pool&&mix(serial+9567)%100<11)j.skills.push(pool[mix(serial+7235)%pool.length])
  const d=new Date(j.from*86400000),month=d.getUTCFullYear()*12+d.getUTCMonth()
  const last=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)/86400000
  if(j.until<=last)continue
  const {graduate,career}=entryCohort(j,conditions(j).minYears)
  if(!graduate||career!=='mid')continue
  if(!cohorts.has(month))cohorts.set(month,[])
  cohorts.get(month).push(j)
 }
 for(const [month,candidates] of cohorts){
   candidates.sort((a,b)=>mix(byId(a)+month)-mix(byId(b)+month))
   supplemental.forEach(({id},i)=>{
    const j=candidates[i]
    if(!j)return
    if(!j.skills.includes(id))j.skills.push(id)
    j.practiceLanguage=id
   })
 }
 for(const job of postings){
   const lang=job.skills.findLast(id=>byLanguage.has(id)&&id.startsWith('lang-'))||job.skills[0]
   const pool=byLanguage.get(lang),serial=byId(job)
   if(pool&&(lang.startsWith('lang-')||mix(serial+7862)%100<(lang==='kotlin'?42:24)))job.skills.push(pool[mix(serial+7799)%pool.length])
 }
}
