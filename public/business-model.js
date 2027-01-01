// The industry guide is reference text. These are not companies in the demo job database.
export const sectors=[
  {id:'sier',name:'SIer系',sub:'システムインテグレーター／受託・業務系',what:'企業や自治体の要望に合わせ、業務システムを設計・開発する。',examples:'NTTデータ、富士通、NEC、日立製作所、各社のグループ企業',feature:'顧客ごとの業務に合わせ、要件定義から導入、運用までを担う。'},
  {id:'web',name:'Web系',sub:'自社開発・Web制作',what:'主に一般消費者向けのWebサービスやスマートフォンアプリを作る。',examples:'楽天、メルカリ、LINEヤフー、サイバーエージェント',feature:'利用者の反応をもとに、短いサイクルで機能を改善する。'},
  {id:'embedded',name:'組み込み・制御系',sub:'車載・家電・産業機器',what:'自動車や家電、産業用ロボットなどの機器を動かすプログラムを作る。',examples:'デンソー、アイシン、家電メーカー、自動車部品メーカー',feature:'ハードウェアと連携するため、実機での検証や制御の専門知識が重要。'},
  {id:'infra',name:'インフラ系',sub:'サーバー・ネットワーク・クラウド',what:'企業やサービスのシステムが動く基盤を構築し、運用・保守する。',examples:'NTTドコモなどの通信事業者、インフラ専門のSIer、運用会社',feature:'安定稼働を支える。監視、障害対応、設計、クラウド移行などの業務がある。'},
  {id:'saas',name:'パッケージ・SaaS系',sub:'自社製品・クラウドサービス',what:'多くの企業が共通して使うソフトウェアを開発し、販売・提供する。',examples:'サイボウズ（kintone）、freee、マネーフォワード、Salesforce',feature:'共通の製品を複数の顧客に提供し、継続的に機能を追加・改善する。'}
]
export const services=[
  {id:'ses',name:'SES',sub:'システムエンジニアリングサービス',text:'顧客のプロジェクトにエンジニアの技術や業務支援を提供する。'},
  {id:'dispatch',name:'IT派遣',sub:'IT人材派遣',text:'派遣元に所属するエンジニアが派遣先でIT業務を担当する。'}
]
export const prefectures='北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ')
export const prefOptions=[['','未設定'],...prefectures.map(name=>[name,name])]
export const areaText=office=>[office?.pref,office?.branch,office?.district&&'担当地区　'+office.district].filter(Boolean).join(' ／ ')
export const officeText=office=>[office?.company,areaText(office)].filter(Boolean).join(' ／ ')
export const salesText=(name,office)=>[name,officeText(office)].filter(Boolean).join(' ／ ')
export const labels=(catalog,ids=[])=>catalog.filter(x=>ids.includes(x.id)).map(x=>x.name)
