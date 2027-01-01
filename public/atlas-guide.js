// One directory points to existing figures as well as the area-specific views.
export const figures=[
 ['レーダーチャート',1,'地域特性比較'],['ツリーマップ',2,'産業の集積状況'],['ヒートマップ',3,'業界とITスキルの相関ヒートマップ'],
 ['ドーナツグラフ',2,'業界構成比'],['横棒グラフ',3,'技術の記載件数'],['積み上げ棒グラフ',5,'プロジェクト規模'],
 ['折れ線グラフ',2,'雇用形態と業界別の推移'],['サンキーダイアグラム',8,'商流別の求人分布'],['サンバーストチャート',4,'職種と開発分野'],
 ['地域塗り分け地図',7,'地域別求人マップ'],['バブルマップ',7,'地域別求人マップ'],['ゲージチャート',6,'IT人材不足度'],
 ['箱ひげ図',0,'市区町村別の年収下限','#vz-box'],['ヒストグラム',9,'提示年収ヒストグラム'],['ネットワーク図',8,'取引ネットワーク'],
 ['カレンダーヒートマップ',11,'新規掲載カレンダー'],['ファネルチャート',11,'未経験からの求人の絞り込み'],['パレート図',7,'企業別の集中度｜パレート図'],
 ['SWOT分析図',1,'地域別SWOT分析'],['ワードクラウド',3,'技術キーワード'],['ダンベルチャート',1,'地域特性比較'],
 ['バンプチャート',3,'スキル順位の変化','[data-viz="7"]'],['等時間圏地図',12,'通勤可能な求人｜等時間圏の試算'],['発散棒グラフ',13,'言語別の前年同月差'],['スモールマルチプル',13,'実績サンプル｜技術別の12か月推移'],
 ['レーダーチャート',5,'開発工程の担当比率']
]
export function revealFigure(i){
 const [,tab,title,selector]=figures[i]
 const button=document.querySelector('#az-tabs [data-tabgo="'+tab+'"]')
 if(!button)return false
 button.click()
 requestAnimationFrame(()=>{
  const item=selector?document.querySelector(selector):[...document.querySelectorAll('#az-report h2')].find(h=>h.textContent===title)?.closest('.az-card')
  if(item){item.scrollIntoView({block:'start'});item.tabIndex=-1;item.focus({preventScroll:true})}
 })
 return true
}
