import {asiaRegions,asiaResults,asiaIds} from './asia.js'
import {spokenNames,languageGroups} from './spoken.js'
import {safe as h} from './locations.js'
import {icon as I} from './icons.js'

export const asiaPage=languageGroups.findIndex(([,ids])=>ids===asiaIds)
export const firstArea=ids=>Math.max(0,asiaRegions.findIndex(r=>r.ids.includes(ids.find(id=>asiaIds.includes(id)))))
export function asiaPanel(index,query){
  const search=query.trim()!==''
  return `<section class="as-panel" aria-label="アジアの言語">
    <div class="as-top">
      <div class="jf-langhead"><h3>アジア</h3><span>複数選択可</span></div>
      <label class="jf-key">${I('search',17)}<input type="search" name="languageTerm" maxlength="80" autocomplete="off" aria-label="アジアの地域・国名・言語を検索" placeholder="地域・国名・言語を検索" value="${h(query)}"></label>
    </div>
    <div class="as-nav" role="group" aria-label="アジアの地域">${asiaRegions.map((r,i)=>`<button type="button" data-asia-region="${i}" aria-pressed="${!search&&index===i}">${r.name}</button>`).join('')}</div>
    <div class="jf-langlist as-results">${asiaList(index,query)}</div>
  </section>`
}
function regionBlock({name,ids,countries},search){
  const title=name==='西アジア'?'西アジア<small>（中東・近東）</small>':name
  const rows=countries.map(({country,ids,labels})=>`<div class="as-row" role="group" aria-label="${country}">
    <label class="as-country"><input type="checkbox" name="asiaCountry" aria-label="${country}の表示言語を一括選択" value="${ids.join(' ')}"><span>${country}</span></label>
    <div class="as-langs">${ids.map(id=>`<label class="jf-check"><input type="checkbox" name="spoken" value="${id}"><span>${labels[id]||spokenNames[id]}</span></label>`).join('')}</div>
  </div>`).join('')
  return `<section class="as-block" aria-label="${name}の国・地域">
    <div class="as-heading"><h3>${I('map',17)}${title}</h3><span>${countries.length}か国・地域</span>
    <button type="button" data-asia-set="${ids.join(' ')}" data-title="${name}" data-filtered="${search}">すべて選択</button></div>
    <div class="as-table">${rows}</div>
  </section>`
}
export function asiaList(index,query){
  const search=query.trim()!=='',sections=asiaResults(index,query,spokenNames)
  const result=search?`<div class="as-summary"><strong role="status">検索結果　${sections.reduce((n,r)=>n+r.countries.length,0)}か国・地域</strong><button type="button" data-asia-reset>検索を解除</button></div>`:''
  if(!sections.length)return result+'<p class="jf-hint">該当する言語がありません。地域名・国名・言語名の一部で検索してください。</p>'
  return result+`<p class="as-help">国名で一括選択できます。共通の言語は連動し、いずれかを使う求人が対象です。</p>`+
    sections.map(r=>regionBlock(r,search)).join('')+
    `<p class="as-note">各国・地域の主な言語を掲載しています。${sections.some(r=>r.name==='東アジア')?'韓国語と朝鮮語は同じ検索条件です。':''}使用場面は「語学レベル」で選べます。</p>`
}
// Keep all aliases, group checkboxes and bulk buttons in sync without moving focus.
export function syncAsia(panel,ids){
  const chosen=new Set(ids)
  for(const box of panel.querySelectorAll('input[name="spoken"]'))box.checked=chosen.has(box.value)
  for(const box of panel.querySelectorAll('input[name="asiaCountry"]')){
    const languages=box.value.split(' ')
    box.checked=languages.every(id=>chosen.has(id))
    box.indeterminate=!box.checked&&languages.some(id=>chosen.has(id))
  }
  for(const b of panel.querySelectorAll('[data-asia-set]')){
    const all=b.dataset.asiaSet.split(' ').every(id=>chosen.has(id))
    b.textContent=(b.dataset.filtered==='true'?'表示中を':'')+(all?'すべて解除':'すべて選択')
    b.setAttribute('aria-label',b.dataset.title+'の'+(b.dataset.filtered==='true'?'表示中の':'')+'言語を'+(all?'すべて解除':'すべて選択'))
  }
  for(const b of panel.querySelectorAll('[data-asia-region]')){
    const present=asiaRegions[Number(b.dataset.asiaRegion)].ids.some(id=>chosen.has(id))
    b.classList.toggle('has-choice',present)
  }
}
