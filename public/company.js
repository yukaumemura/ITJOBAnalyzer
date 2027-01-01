import {pareto} from './operations-viz.js'
import {editCourses,bindCourses,courseList} from './education.js'
import {agencyPrograms} from './education-model.js'
import {desks} from './portal-model.js'
const example={programs:agencyPrograms(),company:'三河テックパートナーズ（架空）',headline:'地元のものづくりを、ITで支える。',intro:'愛知の工場と開発現場をつなぐ技術者チームです。ネットワークの監視、障害の切り分け、復旧手順の改善に取り組んでいます。',positions:'インフラ・運用エンジニア',area:'愛知県豊田市・刈谷市',support:'配属後は先輩と監視手順を学びます。担当営業と定期的に面談し、次に挑戦したい技術や働き方を相談できます。',sample:true}
const recipients=['hr','boss','agency']
const states=['受付','対応中','保留','解決']
export function companyView({state,account,esc:h,btn,field,pick,tag,row,panel,editForm,save,render,nav,modal,root}){
  let scope='',target='',status='',active='',preview=false
  const w=()=>state()
  const outlet=id=>desks[id].name
  const owner=()=>w().organization?.name||(!account.profiles?.company?.department?.startsWith('派遣先')&&account.profiles?.company?.organization)||''
  const ext=(src,t)=>src?`<a class="secondary" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="${h(src)}">${t} ↗</a>`:''
  function promo(){
    const {promo:live,draft,editor}=w()
    const p=preview&&draft?draft:live||example
    return panel('会社紹介・採用プロモ',`<div class="co-promo" data-demo="${!!p.sample}" data-version="${h([p.company,p.updated||'初版',preview?'下書き':'掲載'].join('/'))}"><div>
      ${p.sample?'<video controls playsinline preload="none" poster="./assets/recruit-demo.jpg" aria-label="会社紹介と採用プロモのサンプル" src="./assets/recruit-demo.mp4"></video><div class="co-cap"><span>紹介動画　20秒・音声なし</span><a href="./assets/recruit-demo.mp4" target="_blank" rel="noopener">動画を開く ↗</a></div>':
        `<div class="co-cover"><small>採用メッセージ</small><strong>${h(p.headline)}</strong><span>${h(p.company)}</span></div>${p.video?`<div class="co-cap"><span data-vz-video>${ext(p.video,'会社紹介動画を見る')}</span><span>${h(new URL(p.video).hostname)}</span></div>`:'<p>会社紹介動画は未登録です。</p>'}`}
      </div><div class="co-copy"><div>${tag(p.sample?'サンプル':p===draft?'下書き':'試作内に掲載中')}　${h(p.company)}</div>
      <h3>${h(p.sample?p.headline:p.positions)}</h3><p>${h(p.intro)}</p>
      <dl><dt>募集職種</dt><dd>${h(p.positions)}</dd><dt>勤務地</dt><dd>${h(p.area)}</dd><dt>研修・支援</dt><dd>${h(p.support)}</dd></dl>
      ${p.sample?'<details data-vz-jobs><summary>求人の募集内容を見る</summary><p>社内システムの運用・監視とテスト支援。勤務地は豊田市、日勤、研修あり。架空の募集例です。</p></details>':''}
      ${p.apply?'<span data-vz-jobs>'+ext(p.apply,'採用情報を見る')+'</span>'+' <small>'+h(new URL(p.apply).hostname)+'</small>':p.sample?'<small>架空の会社のため応募は受け付けていません。</small>':''}
      </div></div>${courseList(p.programs,{sample:!!p.sample,empty:true,label:'派遣元の教育・研修制度'})}<div class="co-foot">${row('<p>'+(p.updated?h(p.updated)+' 更新　':'')+'このアカウントのマイページ内でのみ表示します。相談内容は掲載されません。</p>',(draft?btn('co-preview',preview?'掲載画面に戻る':'下書きを見る'):'')+(live&&editor?btn('co-hide','掲載を停止'):'') )}</div>`,
      editor?btn('co-edit',draft?'下書きを編集':live?'掲載内容を編集':'プロモを作成','','primary','file-text'):tag('閲覧用'))
  }
  function edit(){
    const p=w().draft||w().promo||{...example,company:owner()||example.company,programs:owner()&&owner()!==example.company?[]:example.programs}
    const form=editForm('会社紹介・採用プロモの編集',
      '<p>動画ページや採用ページのURLを登録できます。架空の例文は自由に変更できます。</p>'+
      field('company','派遣元企業名',p.company,'text','required',80)+field('headline','見出し',p.headline,'text','required',65)+field('intro','事業・会社紹介',p.intro,'area','required',500)+
      field('video','会社紹介動画URL（任意）',p.video,'url','placeholder="https://…" ',1200)+
      field('positions','募集職種・求める技術',p.positions,'text','required',120)+field('area','勤務地・働き方',p.area,'text','required')+field('support','研修・支援・会社の魅力',p.support,'area','required',400)+
      editCourses(p.programs)+field('apply','採用ページURL（任意）',p.apply,'url','placeholder="https://…" ',1200)+field('mode','保存先','下書き',[['下書き','下書き（派遣元の編集担当）'],['掲載','試作内のマイページに掲載']]),'promo','','保存する',d=>{preview=d.mode==='下書き'})
    bindCourses(form)
  }
  function compose(){
    const me=w().me
    const f=editForm('相談・改善点を投稿',`<div class="co-note">投稿者　${h(outlet(me.desk))} ／ ${h(me.name)}<br>投稿者と選択した窓口の画面に表示されます。窓口には役割を表示します。真の匿名窓口ではありません。個人名や機密情報は入力しないでください。</div>`+
      field('target','対象','派遣元',['派遣元','派遣先'])+field('org','対象の会社・拠点',w().promo?.company||owner()||'自社（派遣元）','text','required list="co-clients"',120)+
      '<datalist id="co-clients">'+w().clients.map(c=>`<option value="${h(c)}"></option>`).join('')+'</datalist>'+
      field('to','相談窓口','',recipients.filter(k=>k!==me.key).map(k=>[k,outlet(k)]))+
      field('type','内容の種類','困りごと・不満',['困りごと・不満','改善提案','相談'])+field('category','テーマ','業務内容',['業務内容','労働時間・負担','給与・契約','職場環境','教育・支援','営業対応','その他'])+
      field('title','件名','','text','required placeholder="例　引き継ぎ時間の確保について"',80)+field('body','困っていること・現状','','area','required',1200)+field('idea','改善してほしいこと（任意）','','area','',800)+
      '<p>試作内だけで共有します。派遣先や外部には送信されません。</p>','voice','','投稿する',()=>{scope='mine';status=target='';active=w().voices[0].id})
    const org=f.elements.org,home=org.value
    f.elements.target.onchange=()=>{org.value=f.elements.target.value==='派遣先'?'':home;org.placeholder='派遣先名または拠点名'}
  }
  const chip=s=>`<span class="co-state s${states.indexOf(s)}">${s}</span>`
  function detail(v){
    if(!v)return '<div class="pt-empty">表示できる投稿がありません。</div>'
    return `<div class="co-detail">${row('<strong>'+h(v.title)+'</strong>',chip(v.status))}
      <p>${h([v.target,v.org,v.category,v.type].join(' ／ '))}</p>
      <small>${h(outlet(v.who))} → ${h(outlet(v.to))}　${v.at}</small>
      <h4>現状</h4><div>${h(v.body)}</div>${v.idea?'<h4>希望する改善</h4><div>'+h(v.idea)+'</div>':''}
      <h4>対応履歴</h4>${v.logs.map(x=>`<div class="co-log"><small>${x.receiving?outlet(v.to):'投稿者'}　${x.at}　${x.status}</small><div>${h(x.body)}</div></div>`).join('')||'<p>受付済みです。窓口からの返信をお待ちください。</p>'}</div>
      ${btn('co-reply',v.mine?'補足を送る':'返信・状況を更新',v.id,'primary')}`
  }
  const filtered=()=>w().voices.filter(v=>(!scope||v.mine===(scope==='mine'))&&(!target||v.target===target)&&(!status||status===v.status))
  function voice(){
    const list=filtered()
    if(!list.some(x=>x.id===active))active=list[0]?.id||''
    return panel('相談・改善投稿',`<p>派遣元・派遣先で困ったことや改善案を、派遣元の窓口に相談できます。採用プロモへの掲載や派遣先への自動転送はありません。</p>
      <div class="co-filters">${pick('co-scope','表示範囲',[['','すべての投稿'],['mine','自分の投稿'],['in','窓口で受けた投稿']],scope)}
      ${pick('co-target','対象で絞り込み',[['','派遣元・派遣先'],'派遣元','派遣先'],target)}
      ${pick('co-status','対応状況',[['','全ステータス'],...states],status)}<small>${list.length}件</small></div>
      ${pareto(list)}
      ${list.length?`<div class="co-columns"><div class="co-list">${list.map(v=>`<button data-pt="co-open" data-id="${v.id}" aria-pressed="${v.id===active}"><small>${v.mine?'自分の投稿':'受信'}　${v.target}・${v.category}　${chip(v.status)}</small><b>${h(v.title)}</b><small>${h(v.org)}　${v.logs.length}件の返信</small></button>`).join('')}</div>
        <div>${detail(list.find(v=>v.id===active))}</div></div>`:
        `<div class="co-empty">${w().voices.length?'条件に一致する投稿はありません。':'まだ投稿はありません。'}<p>投稿した内容と、窓口からの返信や対応状況をここで確認できます。</p></div>`}
      <div class="co-foot"><small>本人限定の試作です。役割を切り替えると、各窓口の画面も確認できます。</small></div>`,
      btn('co-new','新規投稿','','primary','plus'))
  }
  function action(k,id){
    if(k==='co-edit')return edit()
    if(k==='co-hide')return editForm('掲載を停止','<p>掲載を取り下げます。保存済みの下書きがある場合は、その内容が残ります。</p>','unlist','','掲載を停止',()=>{preview=false})
    if(k==='co-preview'){preview=!preview;render()}
    if(k==='co-new')return compose()
    if(k==='co-open'){active=id;render();root.querySelector('.co-detail')?.scrollIntoView({block:'nearest'})}
    if(k==='co-link'){active=id;scope=target=status='';nav('voice')}
    if(k==='co-reply'){
      const v=w().voices.find(x=>x.id===id)
      return editForm(v.mine?'補足を送る':'対応を記録',`<p>${h(v.title)}</p>`+(v.mine?'':field('status','対応状況',v.status==='受付'?'対応中':v.status,states))+
        field('body',v.mine?'補足内容':'対応内容・返信','','area','required',1000)+'<p>この投稿の相手に試作内で通知されます。</p>','voiceReply',id,'送信する',()=>{status='';active=id})
    }
  }
  function change(k,v){
    if(k==='co-scope')scope=v
    if(k==='co-target')target=v
    if(k==='co-status')status=v
    render()
  }
  return {promo,voice,action,change}
}
