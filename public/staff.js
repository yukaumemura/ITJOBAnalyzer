import {genders} from './work-search.js'
import {directoryPortrait} from './portraits.js'
import {pickLicenses} from './license-picker.js'
import {licenseId} from './license-catalog.js'
import {openQualificationPicker,registrationName} from './career-skills.js'
import {licenseBatch,licenseFields,licenseRows,licenseNote,licenseTitles,bindLicenses} from './license-fields.js'
import {norm,licenseState} from './work-model.js'
import {icon as I} from './icons.js'

const present=['出勤','在宅勤務','外出・直行','退勤済み']
const roleOf=x=>x.desk==='engineer'?'エンジニア':'営業'
export function staffPanel({state,btn,esc,field,table,panel,pick,modal,toast,editForm,render,root}){
  let term='',role='',attendance='',scope='',page=0
  const pageSize=12
  const me=()=>state().me
  const status=x=>`<span class="sf-state ${present.includes(x.status)?'ok':x.status==='欠勤'?'expired':x.status==='未入力'?'':'warn'}">${esc(x.status)}</span>`
  function alertCount(){
    const w=state()
    return w.licenses?.filter(x=>x.until&&licenseState(x,w.today)!=='有効').length||0
  }
  function licenses(){
    const w=state(),items=w.licenses
    const rows=licenseRows(items,w.today).map((row,i)=>[...row,`<div class="pt-actions">${btn('sf-license','編集・更新',String(i))}${btn('sf-remove','削除',String(i),'pt-text sf-remove')}</div>`])
    return panel('保有ライセンス',`<p>${licenseNote}</p>${alertCount()?`<div class="sf-alert">期限切れ・本日まで・30日以内のライセンスが ${alertCount()} 件あります。</div>`:''}
      ${rows.length?table([...licenseTitles,'操作'],rows):'<div class="pt-empty">登録済みのライセンスはありません。分野別の一覧から取得済みのライセンスを選べます。</div>'}
      ${me().desk==='engineer'?'<p>スキルシートのライセンスと連動しています。</p>':''}`,
      `<div class="pt-actions">${btn('sf-license','ライセンスを追加','','secondary','plus')}${btn('sf-qualifications','保有資格を選択','','primary','search')}</div>`,'sf-credentials')
  }
  function attendanceButton(){
    const w=state(),a=w.myAttendance
    return a?btn('sf-attend','本日の勤怠　'+a.status,me().key,'secondary','clock-3'):''
  }
  function currentList(){
    return state().directory.staff.filter(x=>x.inactive===(scope==='past'))
  }
  function staffList(){
    const w=state(),list=currentList(),admin=w.directory.admin
    const words=norm(term)
    const matches=list.filter(x=>(!role||x.desk===role)&&(!attendance||x.status===attendance)&&
      (!words||norm([x.name,x.label,x.department,x.branch].join(' ')).includes(words)))
    const start=page*pageSize
    const part=matches.slice(start,start+pageSize)
    const rows=part.map(x=>{
      const edit=admin||x.key===me().key
      const phone=x.phone?esc(x.phone):'<small>未登録</small>'
      const attend=x.inactive?'—':`<div class="sf-presence">${status(x)}${x.at?`<small>${x.at} 更新</small>`:''}</div>`
      return [
        `<button class="sf-face" data-directory-face="${esc(x.key)}" aria-label="${esc(x.name)}の顔写真" disabled><span class="ph-thumb"></span></button>`,
        `<b>${esc(x.name)}</b><small>${roleOf(x)}${x.label!==x.name?' ／ '+esc(x.label):''}</small>`,
        `${esc(x.department||'未登録')}${x.branch?`<small>${esc(x.branch)}</small>`:''}`,
        esc(x.address||'未登録'),phone,attend,
        `<div class="pt-actions">${admin?btn('sf-file','詳細・編集',x.key):''}${edit&&!x.inactive?btn('sf-attend','勤怠を登録',x.key):''}</div>`]
    })
    const count=list.filter(x=>present.includes(x.status)).length
    const missing=list.filter(x=>x.status==='未入力').length
    const totals=scope==='past'?'在籍終了　'+list.length+'人':`在籍 ${list.length}人　<span>出勤あり ${count}人</span>　休み ${list.length-count-missing}人　未入力 ${missing}人`
    return `<div class="sf-summary"><strong>${totals}</strong><small>絞り込み結果　${matches.length}人</small></div>
     ${rows.length?table(['顔写真','氏名・職種','所属部署・支店','住所（勤務先）','電話番号（業務用）','本日の出勤状況','操作'],rows):'<div class="pt-empty">該当する社員はいません。</div>'}
     ${matches.length>pageSize?`<div class="sf-pagination">${page?btn('sf-prev','前へ'):''}${start+1}〜${start+part.length} / ${matches.length}人${start+part.length<matches.length?btn('sf-next','次へ'):''}</div>`:''}`
  }
  function directory(){
    const w=state(),{admin,statuses}=w.directory
    const msg=admin?'写真欄から顔写真を登録できます。自宅住所・個人電話番号は「詳細・編集」で管理します。':'勤務先の住所・業務用電話番号を表示します。社員情報の編集は人事・責任者で行えます。'
    return panel('所属社員一覧',`<p>自社のエンジニアと営業を表示します。${msg}</p>
      <div class="sf-filters">
        <label class="sf-search">${I('search',17)}<input type="search" name="staffQuery" aria-label="氏名・部署・支店で検索" placeholder="氏名・部署・支店で検索" value="${esc(term)}"></label>
        ${pick('staffRole','社員の職種',[['','すべての職種'],['engineer','エンジニア'],['sales','営業']],role)}
        ${scope===''?pick('staffStatus','本日の出勤状況',[['','すべての出勤状況'],...statuses],attendance):''}
        ${admin?pick('staffScope','在籍区分',[['','在籍中'],['past','在籍終了']],scope):''}
        ${btn('sf-reset','リセット','','pt-text','rotate-ccw')}
      </div>
      <div class="sf-results">${staffList()}</div>
      <p>勤務日は日本時間で切り替わります。出勤ありには在宅勤務・外出・直行・退勤済みを含みます。</p>
      ${admin?`<div class="sf-register"><span>${esc(w.organization.name||'自社')} の社員を追加</span>${btn('sf-register','エンジニアを登録','people','secondary','plus')}${btn('sf-register','営業を登録','directory','secondary','plus')}</div>`:''}`,
      `<b class="sf-date">${I('calendar-days',17)}${w.today.replaceAll('-','/')}（本日）</b>`+btn('sf-refresh','再読み込み','','pt-text','rotate-ccw'),'sf-directory')
  }
  function mount(){
    const w=state()
    if(!w.directory)return
    const rows=new Map(w.directory.staff.map(x=>[x.key,x]))
    for(const node of root.querySelectorAll('[data-directory-face]')){
      const member=rows.get(node.dataset.directoryFace)
      if(member)directoryPortrait(node,member,{modal,toast},w.directory.admin||member.key===me().key)
    }
  }
  function redraw(){
    const host=root.querySelector('.sf-results')
    if(!host)return
    host.innerHTML=staffList()
    mount()
  }
  function action(k,id){
    const w=state()
    if(k==='sf-qualifications'||(k==='sf-license'&&id==='')){
      const held=w.licenses.map(x=>x.name)
      const onPick=names=>{
        const form=editForm('ライセンスの登録',licenseBatch(names,w.today),'license','','保存する')
        bindLicenses(form,w.today,held)
      }
      if(k==='sf-qualifications')return openQualificationPicker({held,identify:licenseId,onPick:names=>onPick(names.map(registrationName))})
      return pickLicenses({held,onPick})
    }
    if(k==='sf-license'){
      const x=w.licenses[+id]
      const form=editForm('ライセンスを編集・更新',
        licenseFields(x,w.today)+'<p>有効期限のある免許は「期限あり」を選び、証明書に記載された満了日を入力してください。更新時は取得日を残し、最終更新日と有効期限を変更します。</p>',
        'license',x.name||'','保存する')
      bindLicenses(form,w.today,w.licenses.filter(v=>v!==x).map(v=>v.name))
      return
    }
    if(k==='sf-remove'){
      const x=w.licenses[+id]
      return editForm('ライセンスを削除',`<p>「${esc(x.name)}」と登録した日付を削除します。${me().desk==='engineer'?'スキルシートにも反映されます。':''}</p>`,'removeLicense',x.name,'削除する')
    }
    if(k==='sf-reset'){scope=role=attendance=term='';page=0;return render()}
    if(k==='sf-next'||k==='sf-prev'){page+=k==='sf-next'?1:-1;return redraw()}
    const x=w.directory?.staff.find(x=>x.key===id)
    if(k==='sf-file'&&x&&w.directory.admin){
      return editForm('社員情報の編集',
        `<p>${roleOf(x)}　／　${esc(x.label)}　　氏名はこの名簿にのみ反映します。</p><div class="sf-formpair">`+
        field('fullName','氏名',x.name,'text','required',80)+field('department','所属部署',x.department,'text','',80)+
        field('address','住所（勤務先）',x.address,'text','',220)+field('phone','電話番号（業務用）',x.phone,'tel','',32)+'</div>'+
        '<fieldset class="sf-confidential"><legend>人事・責任者のみ</legend><p>本人限定の試作です。実在する個人の連絡先は入力しないでください。</p>'+
        (x.desk==='sales'?field('gender','性別（任意）',x.gender,[['','未登録'],...genders]):'')+
        field('privateAddress','自宅住所',x.privateAddress,'text','',220)+field('privatePhone','個人電話番号',x.privatePhone,'tel','',32)+'</fieldset>'+
        field('membership','在籍区分',x.inactive?'在籍終了':'在籍',['在籍','在籍終了'])+
        '<p>「在籍終了」は在籍中の名簿から外します。過去の案件履歴は残ります。</p>','staffFile',id,'保存する',()=>{page=0})
    }
    if(k==='sf-attend'){
      const a=x||w.myAttendance
      return editForm('本日の勤怠を登録',`<p>${esc(x?.name||me().name)}　／　${w.today}（日本時間）</p><input type="hidden" name="date" value="${w.today}">`+
       field('status','本日の出勤状況',a.status,w.directory?.statuses||w.attendanceOptions)+
       '<p>本日分の状態を更新します。翌日は未入力に戻ります。</p>','attendance',id,'登録する',()=>{page=0})
    }
  }
  function change(k,v){
    page=0
    if(k==='staffQuery')term=v
    if(k==='staffRole')role=v
    if(k==='staffStatus')attendance=v
    if(k==='staffScope'){scope=v;attendance='';return render()}
    redraw()
  }
  return {alertCount,licenses,directory,attendanceButton,mount,action,change}
}
