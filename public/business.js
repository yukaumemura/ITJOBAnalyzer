import {listingChoices,listingText,nameKey} from './stock-markets.js'
import {sectors,services,labels,prefOptions,officeText,areaText,salesText} from './business-model.js'
import {mark,companyLogo} from './company-logo.js'
import {icon as I} from './icons.js'
import {safe as h} from './locations.js'

export function sectorGuide(){
  return `<div class="biz-guide">
    <p>企業の事業内容を5つの分野で整理しています。複数の分野を扱う企業もあります。</p>
    <table><thead><tr><th>分類</th><th>誰のために・何を作るか</th><th>代表的な企業・サービス例</th><th>特徴</th></tr></thead>
    <tbody>${sectors.map(x=>`<tr><th scope="row">${x.name}<small>${x.sub}</small></th><td data-label="誰のために・何を作るか">${x.what}</td><td data-label="企業・サービス例">${x.examples}</td><td data-label="特徴">${x.feature}</td></tr>`).join('')}</tbody></table>
    <h3>技術・人材の提供形態</h3>
    ${services.map(x=>`<p><strong>${x.name}（${x.sub}）</strong><br>${x.text}</p>`).join('')}
    <p>企業・サービス名は分類の参考例です。掲載求人や取引実績を示すものではありません。</p>
  </div>`
}
const options=(name,heading,catalog,selected)=>`<fieldset class="biz-checks"><legend>${heading}<small>複数選択可</small></legend>
  <div>${catalog.map(x=>`<label><input type="checkbox" name="${name}" value="${x.id}" ${selected?.includes(x.id)?'checked':''}><span>${x.name}<small>${x.sub}</small></span></label>`).join('')}</div>
</fieldset>`
export function companyOptions(org){
  return `<fieldset class="biz-checks biz-markets"><legend>上場市場の種類</legend>
    <p>東証は1区分、地方市場は複数選べます。非上場の場合は「非上場」を選びます。</p>
    <div>${listingChoices.map(m=>`<label><input type="checkbox" name="markets" value="${m}" ${org.markets?.includes(m)?'checked':''}><span>${m}</span></label>`).join('')}</div>
    <aside><span data-market-value role="status"></span><button type="button" class="pt-text" data-market-clear>選択を取り消す</button></aside>
    <p>変更や取り消しは「企業情報を保存」で反映されます。未選択で保存すると「未設定」になります。</p>
  </fieldset>`+options('sectors','IT事業分野',sectors,org.sectors)+options('services','技術・人材の提供形態',services,org.services)+
    `<details class="biz-explain"><summary>5つの分野の特徴と企業例を見る</summary>${sectorGuide()}</details>`
}
export function selectedCompany(form){
  const values=new FormData(form)
  return {name:values.get('name'),reading:values.get('reading'),markets:values.getAll('markets'),sectors:values.getAll('sectors'),services:values.getAll('services')}
}
const summary=org=>`<div class="biz-summary">${[...labels(sectors,org.sectors),...labels(services,org.services)].map(t=>`<span>${t}</span>`).join('')||'<p>IT事業分野・提供形態は未登録です。</p>'}</div>`

export function businessPanel({root,desk,companies=[],state,modal,toast,account,editForm,field}){
  const logo=companyLogo(root,desk,modal,toast)
  const client=desk==='client',sales=desk==='sales'
  const profile=account.profiles?.company
  const defaultName=profile&&profile.department?.startsWith('派遣先')===client?profile.organization:''
  function menu(){
    const {organization:org,me}=state()
    const company=org.name||defaultName
    const fields=[...labels(sectors,org.sectors),...labels(services,org.services)].join('・')
    const area=[me.office?.company!==company?me.office?.company:'',areaText(me.office)].filter(Boolean).join(' ／ ')
    return `<div class="es-heading">企業情報管理</div>
      <button type="button" data-pt="biz-logo" aria-label="会社ロゴの登録・編集">${mark()}<span>${h(company||'会社ロゴ')}<span class="es-detail" data-biz-logo-label>ロゴを追加</span></span></button>
      <button type="button" data-pt="biz-edit">${I('building-2',18)}<span>企業情報を編集${fields?`<span class="es-detail">${h(fields)}</span>`:''}</span></button>
      <button type="button" data-pt="biz-market">${I('chart-no-axes-combined',18)}<span>上場市場<span class="es-detail">${h(listingText(org.markets))}</span></span></button>
      ${sales?`<button type="button" data-pt="biz-office">${I('map-pin',18)}<span>所属・担当地区を編集${area?`<span class="es-detail">${h(area)}</span>`:''}</span></button>`:''}
      <button type="button" data-pt="biz-guide">${I('book-open',18)}<span>IT企業の分類・企業例を見る</span></button>`
  }
  function promo(){
    const org=state().organization
    if(!org.name)return ''
    return `<div class="biz-banner card">${mark()}<div><strong>派遣元　${h(org.name)}</strong>${summary(org)}</div>
      ${['engineer','freelance'].includes(desk)?'<button class="pt-text" data-pt="biz-guide">分類・企業例</button>':''}</div>`
  }
  function action(key){
    const {organization:org,me}=state()
    if(key==='biz-logo')return logo.edit()
    if(key==='biz-guide'){
      modal('IT企業の分類と特徴',sectorGuide(),true)
      document.querySelector('#dialog').scrollTop=0
      return
    }
    if(key==='biz-edit'||key==='biz-market'){
      const form=editForm('企業情報の編集',
        field('name','会社名',org.name||defaultName||'','text','required list="biz-sample-list" autocomplete="off" placeholder="例　みかわ情報サービス株式会社"',80)+
        `<datalist id="biz-sample-list">${companies.map(x=>`<option value="${h(x.name)}"></option>`).join('')}</datalist>
        <p class="biz-link-hint" aria-live="polite"></p>`+
        field('reading','会社名の読み（任意）',org.reading||'','text','placeholder="例　みかわじょうほうさーびす"',100)+
        companyOptions(org)+`<p>${client?'派遣先の企業情報に反映します。':'派遣元の各担当で共有します。営業担当ごとの支店と地区は「所属・担当地区を編集」から登録できます。'}</p>`,
        'companyInfo','','企業情報を保存')
      form.closest('dialog').classList.add('wide','biz-modal')
      const choices=[...form.querySelectorAll('input[name="markets"]')]
      const clear=form.querySelector('[data-market-clear]')
      function reflect(){
        const values=choices.filter(x=>x.checked).map(x=>x.value)
        form.querySelector('[data-market-value]').textContent=listingText(values)
        clear.disabled=!values.length
      }
      choices.forEach(el=>el.onchange=()=>{
        if(el.checked)for(const x of choices){
          if(el===x)continue
          if(el.value==='非上場'||x.value==='非上場'||(el.value.startsWith('東証')&&x.value.startsWith('東証')))x.checked=false
        }
        reflect()
      })
      clear.onclick=()=>{choices.forEach(x=>x.checked=false);reflect();choices[0].focus()}
      const name=form.elements.namedItem('name')
      function linkage(){
        const match=companies.find(c=>nameKey(c.name)===nameKey(name.value))
        form.querySelector('.biz-link-hint').textContent=match?
          '自分の企業検索で「'+match.name+'」のサンプルに反映します。派遣元と派遣先が同名の場合はそれぞれ別に表示します。':
          '保存すると自分の企業検索に表示されます。サンプルにない会社の求人は未連携です。漢字の社名には読みを入れると五十音から探せます。'
      }
      name.oninput=linkage
      linkage()
      reflect()
      if(key==='biz-market'){
        form.querySelector('.biz-markets').scrollIntoView({block:'center'})
        choices[0].focus({preventScroll:true})
      }
      return
    }
    if(key==='biz-office'&&sales){
      const o=me.office||{},base=org.name||defaultName||''
      const form=editForm('営業の所属・担当地区',
        `<div class="biz-preview" aria-live="polite"></div>`+
        field('company','所属会社名',o.company===org.name?'':o.company,'text',`placeholder="${h(base||'企業情報の会社名を使用')}"`,120)+
        field('pref','担当都道府県',o.pref,prefOptions)+
        field('branch','支店・営業所',o.branch,'text','placeholder="例　豊田支店"',60)+
        field('district','担当地区',o.district,'text','placeholder="例　西三河地区（豊田市・みよし市）"',100)+
        '<p>所属会社名が空欄の場合は派遣元の企業情報を使用します。保存すると、お知らせや求人紹介履歴に現在の所属が表示されます。</p>',
        'salesOffice','','所属情報を保存')
      function show(){
        const input=Object.fromEntries(new FormData(form))
        input.company=input.company.trim()||base
        form.querySelector('.biz-preview').textContent='表示例　'+salesText(me.name,input)
      }
      form.oninput=show
      form.onchange=show
      show()
    }
  }
  function representative(message){
    const w=state(),other=message.from===w.me.key?message.to:message.from
    if(other==='system'){
      const job=message.offerId&&w.planning.intros?.find(x=>x.id===message.offerId)?.details
      if(job?.owner)return {name:job.owner,office:job.office}
      return
    }
    if(sales)return w.me
    return w.contacts.find(x=>x.key===other&&x.desk==='sales')
  }
  function badge(rep){
    if(!rep)return ''
    const provider=state().organization.name
    const branded=!client&&rep.office&&(!rep.office.company||provider===rep.office.company)
    return `<div class="biz-contact">${branded?mark():I('briefcase-business',20)}<div><b>担当営業　${h(rep.name)}</b><p>${h(officeText(rep.office)||'所属・担当地区は未登録です。')}</p></div></div>`
  }
  function formAddress(form){
    const dest=form.elements.to,box=document.createElement('div')
    dest.closest('.pt-field').after(box)
    function show(){
      const w=state(),rep=sales?w.me:w.contacts.find(x=>x.key===dest.value&&x.desk==='sales')
      box.hidden=!rep
      box.innerHTML=badge(rep)
      logo.preview(box)
    }
    dest.addEventListener('change',show)
    show()
  }
  return {menu,promo,action,mount:logo.mount,representative,badge,formAddress}
}
