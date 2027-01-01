const busCompany='とよたおいでんバス'
// Selected stops from 豊田市「おいでんバス・地域バス」, 2026-04-01 timetables (1) and (2).
// https://www.city.toyota.aichi.jp/sumaikankyo/dorokotsu/1073632/bus/index.html
const busLines={
 '藤岡・豊田線（西中山経由）':'山の田|西中山|藤岡中学校前|加茂丘高校前|飯野|ふじのさと入口|迫|深見|ふかみ台団地|上中山|後田|緑化センター|下中山|稲場南|さなげ台団地口|舞木|亀首|四郷山畑|四郷天道|四郷|斉藤病院|上原|京町|梅坪町|梅坪駅|陣中町|久保町|豊田市駅東|豊田市',
 '藤岡・豊田線（加納経由）':'藤岡支所|飯野|ふじのさと入口|迫|深見|ふかみ台団地|中山口|棒の手広場前|猿投神社前|猿投神郷|猿投登山口|加納|加納末石|猿投北交流館西|舞木伊保路|舞木源内|亀首森腰|亀首金山|大鳥居|豊田高校南|上豊田駅南|若草町|こども発達センター|医療センター|西山公園|けやきワークス|平芝坂の上公園前|栄町|若宮町五丁目|豊田市',
 'さなげ・足助線':'豊田厚生病院|浄水駅|浄水駅北|浄水町原山|原山東|豊田高校南|愛環四郷駅|斉藤病院|四郷|猿投コミセン南|猿投駅|井上町3丁目|青木町1丁目|運動公園|海蔵寺前|御船橋|奥山畑|枝下坂上|枝下|枝下平岩|西広瀬|広瀬|石野運動広場前|石野|西中金|中金|東中金|野口|下野口|中切|井ノ口|足助追分|近岡|近岡上|足助病院|足助大橋|香嵐渓|一の谷口|足助学校下|足助町|足助|中之御所|百年草'
}

// Representative routes and access points for the prototype, not operating schedules.
// Each stop carries its own prefecture. Airport and ferry labels describe the whole route.
export function transportRoutes(){
 const routes=[]
 function route(type,operator,line,stops,aliases=[]){
   for(const [pref,name] of stops)routes.push({type,operator,line,pref,name,aliases})
 }
 const bus=(operator,line,...stops)=>route('最寄りバス停',operator,line,stops)
 for(const [line,names] of Object.entries(busLines)){
   route('最寄りバス停',busCompany,line,names.split('|').map(v=>[23,v]),['おいでんバス'])
 }
 // Airport access: https://meitetsu-bus.co.jp/airport/toyota
 // https://tokyo-haneda.com/access/bus/index.html and https://www.kate.co.jp/kix_busstop/
 bus('名鉄バス','豊田市〜中部国際空港（セントレア）',[23,'豊田市（名鉄トヨタホテル前）'],[23,'中部国際空港（第1ターミナル）'])
 bus('岐阜バス','岐阜大学・病院線',[21,'JR岐阜'],[21,'岐阜大学病院'])
 bus('しずてつジャストライン','静岡空港線',[22,'新静岡'],[22,'静岡駅'],[22,'富士山静岡空港'])
 bus('三重交通','51系統 外宮前〜内宮前',[24,'外宮前'],[24,'五十鈴川駅前'],[24,'内宮前'])
 bus('都営バス','都01 渋谷駅前〜新橋駅前',[13,'渋谷駅前'],[13,'六本木駅前'],[13,'新橋駅前'])
 bus('近江鉄道バス','南草津駅〜立命館大学',[25,'南草津駅'],[25,'立命館大学'])
 bus('広交観光','サンサンライナー',[33,'岡山駅西口'],[34,'広島バスセンター'])
 bus('南国交通','きりしま号',[43,'熊本桜町バスターミナル'],[46,'鹿児島中央駅'])
 bus('沖縄バス','空港北谷線',[47,'那覇空港'],[47,'県庁北口'])
 const connection=(pref,operator,town,airport,to=pref)=>bus(operator,town+'〜'+airport,[pref,town],[to,airport])
 for(const [i,op,town,airport] of [
   [1,'北海道中央バス','札幌駅前','新千歳空港'],[2,'JRバス東北','青森駅','青森空港'],
   [3,'岩手県交通','盛岡駅前','いわて花巻空港'],[4,'仙台バス','岩沼駅東口','仙台空港'],
   [5,'秋田中央交通','秋田駅西口','秋田空港'],[6,'山交バス','山形駅前','山形空港'],
   [7,'福島交通','郡山駅前','福島空港'],[15,'新潟交通','新潟駅','新潟空港'],
   [16,'富山地方鉄道','富山駅前','富山空港'],[17,'北陸鉄道','金沢駅西口','小松空港'],
   [20,'アルピコ交通','松本バスターミナル','信州まつもと空港'],
   [31,'日ノ丸自動車','鳥取駅','鳥取砂丘コナン空港'],[32,'松江一畑交通','松江駅','出雲縁結び空港'],
   [34,'広島電鉄','広島駅新幹線口','広島空港'],[35,'宇部市交通局','新山口駅','山口宇部空港'],
   [36,'徳島バス','徳島駅前','徳島阿波おどり空港'],[37,'ことでんバス','高松駅','高松空港'],
   [38,'伊予鉄バス','JR松山駅','松山空港'],[39,'高知駅前観光','高知駅','高知龍馬空港'],
   [40,'西鉄バス','博多駅筑紫口','福岡空港国際線'],[41,'佐賀市営バス','佐賀駅バスセンター','九州佐賀国際空港'],
   [42,'長崎県営バス','長崎駅前','長崎空港'],[44,'大分交通','大分駅前','大分空港'],
   [45,'宮崎交通','宮崎駅','宮崎空港'],[46,'南国交通','鹿児島中央駅','鹿児島空港']
 ])connection(i,op,town,airport)
 connection(18,'京福バス','福井駅東口','小松空港',17)
 for(const [i,op,town] of [
   [8,'関東鉄道','つくばセンター'],[9,'関東自動車','宇都宮駅'],[10,'日本中央バス','高崎駅'],
   [11,'東京空港交通','大宮駅'],[12,'東京空港交通','稲毛駅'],[13,'東京空港交通','新宿駅西口'],
   [14,'京急バス','新横浜駅'],[19,'山梨交通','甲府駅']
 ])connection(i,op,town,'羽田空港',13)
 for(const [i,town] of [[26,'京都駅八条口'],[27,'大阪駅前'],[28,'神戸三宮'],[29,'JR奈良駅'],[30,'JR和歌山駅']]){
   connection(i,'関西空港交通',town,'関西空港',27)
 }
 // Domestic routes: https://www.centrair.jp/assets/doc/corporate/202612_dom_jikokuhyou.pdf
 // https://www.tokyo-haneda.com/flight/city_list.html
 const airport={
   CTS:[1,'新千歳空港'],HKD:[1,'函館空港'],AKJ:[1,'旭川空港'],KUH:[1,'釧路空港'],AOJ:[2,'青森空港'],HNA:[3,'いわて花巻空港'],
   SDJ:[4,'仙台空港'],AXT:[5,'秋田空港'],GAJ:[6,'山形空港'],FKS:[7,'福島空港'],IBR:[8,'茨城空港'],
   NRT:[12,'成田国際空港'],HND:[13,'羽田空港'],KIJ:[15,'新潟空港'],TOY:[16,'富山空港'],KMQ:[17,'小松空港'],
   MMJ:[20,'信州まつもと空港'],FSZ:[22,'富士山静岡空港'],NGO:[23,'中部国際空港'],NKM:[23,'県営名古屋空港'],
   ITM:[27,'大阪国際空港（伊丹）'],KIX:[27,'関西国際空港'],UKB:[28,'神戸空港'],SHM:[30,'南紀白浜空港'],
   TTJ:[31,'鳥取砂丘コナン空港'],IZO:[32,'出雲縁結び空港'],OKJ:[33,'岡山桃太郎空港'],HIJ:[34,'広島空港'],
   UBJ:[35,'山口宇部空港'],TKS:[36,'徳島阿波おどり空港'],TAK:[37,'高松空港'],MYJ:[38,'松山空港'],KCZ:[39,'高知龍馬空港'],
   FUK:[40,'福岡空港'],HSG:[41,'九州佐賀国際空港'],NGS:[42,'長崎空港'],KMJ:[43,'阿蘇くまもと空港'],
   OIT:[44,'大分空港'],KMI:[45,'宮崎空港'],KOJ:[46,'鹿児島空港'],OKA:[47,'那覇空港'],MMY:[47,'宮古空港'],ISG:[47,'石垣空港']
 }
 const aliases={NGO:'名古屋 セントレア',NKM:'小牧',ITM:'伊丹空港',HND:'東京国際空港',CTS:'札幌',KIX:'関空',NRT:'成田空港'}
 function flights(code,operator,destinations){
   for(const dest of destinations.split(' ')){
     const pair=[airport[code],airport[dest]]
     route('最寄り空港',operator,pair.map(x=>x[1]).join('〜'),pair,[code,dest,aliases[code],aliases[dest]])
   }
 }
 const ana='全日本空輸（ANA）',jal='日本航空（JAL）',fda='フジドリームエアラインズ（FDA）'
 flights('NGO',ana,'CTS SDJ HND NRT FUK NGS KMI KOJ OKA MMY ISG')
 flights('NGO',jal,'CTS HND NRT')
 flights('NGO','AIRDO','HKD')
 flights('NGO','オリエンタルエアブリッジ','AXT')
 flights('NGO','トキエア','KIJ')
 flights('NGO','アイベックスエアラインズ','MYJ OIT')
 flights('NGO',fda,'KCZ KMJ')
 flights('NKM',fda,'AOJ HNA FUK')
 flights('HND',ana,'CTS HKD KUH AXT TOY KMQ ITM KIX TTJ OKJ HIJ UBJ TKS TAK MYJ KCZ FUK HSG NGS KMJ OIT KMI KOJ OKA')
 flights('HND',jal,'CTS AKJ AOJ GAJ ITM SHM IZO HIJ FUK OKA')
 flights('ITM',ana,'CTS SDJ FKS KIJ FUK OKA')
 flights('ITM',jal,'HNA KIJ MYJ KOJ')
 flights('KIX','Peach','CTS SDJ FUK OKA')
 flights('UKB','スカイマーク','HND CTS OKA')
 flights('IBR','スカイマーク','UKB CTS FUK')
 flights('MMJ',fda,'FUK CTS')
 flights('FSZ',fda,'FUK')
 // https://www.jlc-ferry.jp/ and https://www.pref.aichi.jp/kotsu/johosite/traffic/ferry/
 function ferry(operator,...ports){
   route('最寄り港',operator,ports.map(([,port])=>port.replace(/港$/u,'')).join('〜'),ports)
 }
 const ferryCo='商船三井さんふらわあ',nihonkai='新日本海フェリー'
 ferry('太平洋フェリー',[23,'名古屋港'],[4,'仙台港'],[1,'苫小牧港'])
 ferry('伊勢湾フェリー',[23,'伊良湖港'],[24,'鳥羽港'])
 ferry('津エアポートライン',[23,'中部国際空港 高速船のりば'],[24,'津なぎさまち'])
 ferry('名鉄海上観光船',[23,'師崎港'],[23,'篠島港'],[23,'日間賀島西港'])
 ferry('西尾市営渡船',[23,'一色港'],[23,'佐久島西港'],[23,'佐久島東港'])
 ferry(nihonkai,[26,'舞鶴港'],[1,'小樽港'])
 ferry(nihonkai,[15,'新潟港'],[1,'小樽港'])
 ferry(nihonkai,[18,'敦賀港'],[1,'苫小牧東港'])
 ferry(nihonkai,[18,'敦賀港'],[15,'新潟港'],[5,'秋田港'],[1,'苫小牧東港'])
 ferry(ferryCo,[8,'大洗港'],[1,'苫小牧港'])
 ferry(ferryCo,[27,'大阪南港'],[44,'別府港'])
 ferry(ferryCo,[28,'神戸港'],[44,'大分港'])
 ferry(ferryCo,[27,'大阪南港'],[46,'志布志港'])
 ferry('オーシャン東九フェリー',[13,'東京港'],[36,'徳島港'],[40,'新門司港'])
 ferry('東京九州フェリー',[14,'横須賀港'],[40,'新門司港'])
 ferry('名門大洋フェリー',[27,'大阪南港'],[40,'新門司港'])
 ferry('阪九フェリー',[27,'泉大津港'],[40,'新門司港'])
 ferry('阪九フェリー',[28,'神戸港'],[40,'新門司港'])
 ferry('宮崎カーフェリー',[28,'神戸港'],[45,'宮崎港'])
 ferry('津軽海峡フェリー',[1,'函館港'],[2,'青森港'])
 ferry('津軽海峡フェリー',[1,'函館港'],[2,'大間港'])
 ferry('佐渡汽船',[15,'新潟港'],[15,'両津港'])
 ferry('佐渡汽船',[15,'直江津港'],[15,'小木港'])
 ferry('東海汽船',[13,'竹芝桟橋'],[13,'伊豆大島'])
 ferry('東海汽船',[22,'熱海港'],[13,'伊豆大島'])
 ferry('四国汽船',[33,'宇野港'],[37,'宮浦港（直島）'])
 ferry('四国汽船',[37,'高松港'],[37,'宮浦港（直島）'])
 ferry('瀬戸内海汽船',[34,'広島港'],[34,'呉港'],[38,'松山観光港'])
 ferry('マリックスライン',[46,'鹿児島新港'],[46,'名瀬港'],[47,'那覇港'])
 ferry('八重山観光フェリー',[47,'石垣港'],[47,'竹富港'])
 return routes
}
