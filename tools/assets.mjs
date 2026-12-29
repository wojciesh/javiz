import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
const icons = `folder-open folder fold-vertical plus minus arrow-down-up arrow-up-right arrow-left arrow-right
chevron-right chevron-left chevron-down chevrons-up-down chevrons-down-up panels-top-left
file-code-2 network workflow boxes box box-select layers layers-3 database code-xml package blocks 
git-fork git-branch route circle-dot component cable circle-play play server square-function
panel-left panel-right panel-right-open panel-left-open search command settings-2 settings
circle-help circle-x x check check-check scan maximize minimize mouse-pointer-2 zoom-in zoom-out
file-text files chevron-up focus crosshair expand refresh-cw list-filter sliders-horizontal
globe globe-2 clock-3 timer alarm-clock calendar-clock server-cog plug zap radio send
cog cpu brackets braces hash list-tree library log-in triangle-alert info copy lock-keyhole
leaf coffee activity eye eye-off binoculars shapes puzzle  database-zap
arrow-down-right arrow-right-left ellipsis dot external-link menu arrow-up arrow-down
hard-drive folder-tree list filter circle-check link-2 git-merge shuffle arrows-up-from-line
mouse-pointer-click mouse keyboard square-mouse-pointer binary square-stack waypoints
file-search funnel bookmark house history monitor  arrow-up-left maximize-2
circle-dashed bell gauge square-code file-box key-round scan-line mail code map map-pin`
const sprite=[]
for(const name of new Set(icons.split(/\s+/))) {
  const icon = 'node_modules/lucide-static/icons/'+name+'.svg'
  let svg
  try { svg=readFileSync(icon,'utf8') } catch { console.warn('Missing',name); continue }
  const body=svg.slice(svg.indexOf('>',svg.indexOf('<svg'))+1,svg.lastIndexOf('</svg>')).trim()
  sprite.push('<symbol id="'+name+'" viewBox="0 0 24 24">'+body+'</symbol>')
}
writeFileSync('web/icons.svg','<svg xmlns="http://www.w3.org/2000/svg">'+sprite.join('\n')+'</svg>')
for(const suffix of ['','-ext']) copyFileSync('node_modules/@fontsource-variable/inter/files/inter-latin'+suffix+'-wght-normal.woff2','web/inter'+suffix+'.woff2')
copyFileSync('node_modules/@fontsource-variable/inter/LICENSE','web/Inter.LICENSE')
copyFileSync('node_modules/lucide-static/LICENSE','web/Lucide.LICENSE')

