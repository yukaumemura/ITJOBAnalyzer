import { writeFileSync } from 'node:fs'
const items =
  'briefcase-business building-2 users clock-3 clock-alert map-pin map building landmark factory chart-column-big chart-no-axes-combined chart-column chart-bar-horizontal layout-dashboard git-compare-arrows columns-3 list-filter list-checks circle-help circle-question-mark circle-alert info calendar-days chevron-down chevron-up chevron-right chevron-left chevrons-up-down move-up-right move-down-right trending-up trending-down database download file-down file-text square-arrow-out-up-right external-link search funnel sliders-horizontal rotate-ccw maximize-2 maximize minimize-2 locate-fixed focus plus minus x check check-check circle-check badge-check monitor laptop code-xml cpu network cloud server blocks panels-top-left binoculars notebook-tabs clipboard-list layers sheets sheet table-2 square-stack panel-top-open book-open list list-ordered wallet banknote shapes globe circle-dot grip-vertical triangle-alert chart-pie ellipsis scale menu user-round circle-x'.split(
    ' ',
  )
let dict = {}
for (let name of items) {
  try {
    const parts = (await import(process.argv[2] + '/' + name + '.js')).default
    dict[name] = parts
      .map(
        ([tag, attrs]) =>
          '<' +
          tag +
          ' ' +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(' ') +
          '/>',
      )
      .join('')
  } catch {
    console.log('missing', name)
  }
}
writeFileSync(
  'public/icons.js',
  '// Lucide ISC, see assets/lib/lucide-LICENSE.txt\nconst glyphs=' +
    JSON.stringify(dict) +
    ';\nexport const icon=(name,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]??""}</svg>`;\n',
)
