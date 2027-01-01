import {programmingExams,spokenExams} from './exam-catalog.js'
import {spokenNames} from './spoken.js'
import {languageById} from './programming-languages.js'
import {fields,catalog,aliases,normalize,licenseLabel} from './license-catalog.js'
export const certificateSections=[...new Set(fields.map(g=>g.section))].map(section=>[section,
  fields.filter(f=>f.section===section).map(g=>[g.key,g.title,g.icon,catalog.filter(row=>row.key===g.key).map(row=>row.id),g.terms||'オフィス MOS'])])
const examMap=new Map([...programmingExams,...spokenExams].map(x=>[x.id,x]))
const subject=id=>{
  const exam=examMap.get(id)
  return exam?(exam.subject==='vba'?'Excel VBA':languageById.get(exam.subject)?.name||spokenNames[exam.subject]):''
}

const groups=fields.map(g=>({...g,terms:g.section+' '+(g.terms||'MOS'),entries:catalog.filter(x=>x.key===g.key).map(x=>({
  ...x,name:x.caption,subject:subject(x.id),kind:g.key
}))}))
export const certificateEntry=new Map(groups.flatMap(g=>g.entries.map(e=>[e.id,e])))
const norm=s=>normalize(s||'').replace(/[()／/.-]/g,'')
const tokens=e=>[e.name,e.full,e.short,...(aliases[e.baseId]||[]),e.short+' '+e.grade,e.short+' '+e.grade.replace(/級$/,'')]
const index=new Map([...certificateEntry.values()].map(e=>[e.id,{
  exact:tokens(e).map(norm),words:[...tokens(e),e.institution,e.grade,e.subject].map(norm)
}]))
export const matchesCertificate=(entry,text)=>{
  const q=norm(text)
  const item=index.get(entry.id)
  return item.words.some(v=>v.includes(q))||text.trim().split(/\s+/).every(word=>item.words.some(v=>v.includes(norm(word)))||/^\d+$/.test(word)&&+word===entry.no)
}
export function findCertificates(term){
  const q=norm(term)
  if(!q)return groups
  const has=e=>index.get(e.id).exact.includes(q)
  const exact=groups.some(g=>g.entries.some(has))
  return groups.map(g=>{
    if(!exact&&(norm(g.title).includes(q)||norm(g.terms).includes(q)))return g
    return {...g,entries:g.entries.filter(e=>exact?has(e):matchesCertificate(e,term))}
  }).filter(g=>g.entries.length)
}
export const needLabels={must:'必須',nice:'歓迎',none:'必須ライセンスの記載なし',free:'ライセンスの記載なし'}
export function certificateLabels(d){
  return [needLabels[d.need],...d.certIds.map(id=>licenseLabel(id)),d.certAll&&d.certIds.length>1?'すべてを含む':''].filter(Boolean)
}
export function certificateControls(d,icon){
  return `<div class="jf-cert-rule">
    <label>求人票での扱い<span><select name="need" aria-label="求人票での扱い"><option value="">必須・歓迎を問わない</option>${Object.entries(needLabels).map(([id,label])=>`<option value="${id}" ${d.need===id?'selected':''}>${label}</option>`).join('')}</select>${icon('chevron-down',16)}</span></label>
    <label class="jf-cert-all"><input type="checkbox" name="certAll" ${d.certAll?'checked':''}>選んだライセンスをすべて含む</label>
    <p>${d.need==='free'?'ライセンスを選ぶと「記載なし」を解除します。':d.need==='none'?'選択したライセンスを歓迎し、必須ライセンスの記載がない求人を表示します。':d.certAll?'選んだライセンスがすべて記載された求人を表示します。':'複数選択できます。通常はいずれかを含む求人を表示します。'}</p>
  </div>`
}
