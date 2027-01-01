// node tools/scope-bootstrap.mjs /path/to/unpacked/bootstrap-5.3.8/package
import fs from 'node:fs'
import postcss from 'postcss'
const dir=process.argv[2], out='public/assets/lib/bootstrap'
const css=postcss.parse(fs.readFileSync(dir+'/dist/css/bootstrap.css','utf8'))
if(!css.toString().includes('v5.3.8'))throw Error('Bootstrap 5.3.8 required')
const keep=/^\.(?:btn(?:-primary|-outline-primary|-outline-secondary|-outline-danger|-sm)?|form-(?:control|select|label|text)|pagination|page-link|page-item|modal(?:-header|-body|-content|-footer)?|progress(?:-bar)?|row|col-(?:12|md-6|md-4|md-8)|g-3)(?=[:.[ >+~]|$)/
css.walkComments(c=>{if(!c.text.startsWith('!'))c.remove()})
css.walkAtRules(a=>{if(a.name!=='media')a.remove()})
css.walkRules(r=>{
  if(r.selectors.includes(':root')){r.selector='.bs17, .input-group';return}
  // Use a native dialog for focus, inert background and Escape. Retain Bootstrap's modal variables only.
  if(r.selector==='.modal'){
    r.selector='.bs17 .modal-content'
    r.walkDecls(d=>{if(!d.prop.startsWith('--bs-'))d.remove()})
    if(!r.nodes.length)r.remove()
    return
  }
  // Keep Bootstrap's input groups usable in every view, without applying
  // the framework's global reset or typography to the existing application.
  const group=r.selectors.filter(s=>s.startsWith('.input-group'))
  if(group.length){r.selectors=group;return}
  const controls=r.selectors.filter(s=>/^\.form-(control|select)(?=[:.[ >+~]|$)/.test(s))
  const selected=r.selectors.filter(s=>keep.test(s)&&!s.startsWith('.modal ')).map(s=>'.bs17 '+s)
  selected.push(...controls.map(s=>':where(.input-group) > '+s))
  if(!selected.length)r.remove()
  else r.selectors=selected
})
css.walkAtRules(a=>{if(!a.nodes?.length)a.remove()})
fs.writeFileSync(out+'-scoped.css',css.toString())
fs.copyFileSync(dir+'/LICENSE',out+'-LICENSE.txt')
