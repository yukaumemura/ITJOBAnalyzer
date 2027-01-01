// All limits and choices are shared by the form and the workspace API.
export const maxCourses=8
export const courseSections=[
  ['対象と日程',[
    ['name','研修名','text',72,'例　配属前の開発基礎研修'],
    ['stage','区分',['未確認','入社時研修','配属前研修','現場OJT','スキルアップ','資格取得支援','管理職研修','その他']],
    ['audience','対象者・参加条件','text',150,'新卒・中途、未経験可、対象職種など'],
    ['dispatch','派遣社員の受講',['未確認','対象','条件付き','対象外']],
    ['timing','受講時期・頻度','text',90,'例　入社後、毎年4月'],
    ['duration','期間・時間','text',90,'例　4週間、1日6時間'],
    ['format','形式・会場','text',140,'対面・オンライン、研修場所など'],
  ]],
  ['学習内容とサポート',[
    ['skills','対象スキル（「、」区切り）','text',240,'例　Java、SQL、Excel VBA'],
    ['content','研修内容・身につくスキル','area',600,'カリキュラム、実習内容、使用技術など'],
    ['mentor','講師・メンター体制','area',260,'担当者、質問方法、面談頻度など'],
    ['evaluation','修了基準・配属後のフォロー','area',260,'実技試験、フォロー面談など'],
  ]],
  ['給与・費用と申し込み',[
    ['hours','勤務時間の扱い',['未確認','勤務時間内','勤務時間外','一部勤務時間内','個別に確認']],
    ['pay','研修中の給与','text',130,'通常給与、研修手当など'],
    ['cost','受講費・教材費の負担','text',155,'会社負担額、自己負担額、返還条件など'],
    ['subsidy','資格取得・受験料補助','area',260,'対象資格、上限額、回数、支給条件など'],
    ['apply','申し込み・問い合わせ先','text',180,'申請先、締切、事前承認など'],
    ['source','情報源','text',140,'社内規程、募集要項など'],
    ['asOf','確認日','date',10],
  ]],
]
export const courseFields=courseSections.flatMap(([,fields])=>fields)
export function samplePrograms(id){
  const variant=Number(id.slice(1))%3
  const [name,content,format,duration]=[
    ['開発チームの基礎実習','Gitでの共同作業、Javaの単体テスト、コードレビューを実習します。','オンライン・演習','4週間（平日）'],
    ['IT基礎と業務システム実習','情報セキュリティとSQLの基礎を学び、テスト仕様書の作成から不具合報告までを演習します。','研修室での集合研修＋オンライン演習','2週間（計60時間）'],
    ['ネットワーク運用の導入研修','Linuxの基本操作、監視ログの読み取り、障害の切り分けを演習します。','オンライン・少人数制','3週間（計45時間）']
  ][variant]
  return [
    {name,stage:'配属前研修',audience:'新卒・中途のIT職。実務未経験者も参加可',dispatch:['対象','条件付き','対象外'][variant],
      skills:['Git、Java、テスト','SQL、テスト','Linux、ネットワーク'][variant],timing:'初回配属前',duration,format,content,mentor:'専任講師が実習を担当。毎週、個別に質問できる時間があります。',
      evaluation:'最終課題のレビュー後、配属1か月目に上長と面談',hours:'勤務時間内',pay:'通常給与を支給',cost:'受講費・教材費は会社負担',
      apply:variant===1?'配属の2週間前までに人事へ申請。派遣社員は派遣元と受入部門の承認が必要です。':'配属の2週間前までに人事へ申請',source:'研修案内（サンプル）'},
    {name:'配属後のマンツーマン研修',stage:'現場OJT',audience:'開発・運用チームへの新規配属者',dispatch:'対象',timing:'配属初日から',duration:variant===1?'3か月':'1か月',
      format:'配属拠点で実施',content:'現場の作業手順と品質管理を、先輩社員とのペア作業で学びます。',mentor:'配属先の指導員1名が伴走。週1回の振り返りを実施',evaluation:'担当業務のチェックリストを確認し、修了後も月1回面談',hours:'勤務時間内',cost:'自己負担なし',apply:'配属時に現場責任者が案内',source:'配属ガイド（サンプル）'},
    {name:'IT資格の学習費用補助',stage:'資格取得支援',audience:'在籍中の社員',dispatch:'条件付き',timing:'通年',duration:'教材利用は6か月間',format:'オンライン自習',
      content:'基本情報技術者試験とITパスポートの対策講座・模擬試験',mentor:'社内勉強会で月1回質問可',evaluation:'受験結果と領収書を人事へ提出',hours:'勤務時間外',cost:'対象講座の利用料は会社負担',
      subsidy:'ITパスポート・基本情報技術者試験に合格した場合、受験料を年度内1回、上限1万円まで補助',apply:'受講開始前に人事へ申請。派遣社員は派遣元の補助制度との併用不可',source:'資格支援規程（サンプル）'}
  ]
}

// Shared by the example agency profile and its engineers' training suggestions.
export function agencyPrograms(){
  return [...samplePrograms('C002'),{
    name:'Windows サポート実習',stage:'配属前研修',dispatch:'対象',audience:'社内サポートを希望する所属社員',
    skills:'Windows',content:'Windows の初期設定と、問い合わせの切り分けを演習します。',
    duration:'5日間',timing:'配属前・月曜開始',format:'オンライン実習',cost:'教材費を含め会社負担',
    evaluation:'模擬問い合わせの対応を講師が確認',apply:'派遣元の教育担当へ相談',source:'架空の研修例'
  },{
    name:'データベース運用入門',stage:'スキルアップ',dispatch:'対象',audience:'運用保守に挑戦したい所属社員',
    skills:'Oracle、SQL',content:'Oracle のログ確認と SQL による集計を練習します。',
    duration:'2週間',timing:'毎月開催',format:'オンライン実習',cost:'受講料は会社負担、教材費は自己負担 2,000円',
    evaluation:'演習課題の提出',apply:'営業担当へ相談',source:'架空の研修例'
  }]
}
