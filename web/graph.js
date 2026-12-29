import {$,esc,icon,btn,role} from './ui.js'

const canvas=$('#canvas'), world=$('#world'), edgeLayer=$('#edges'), nodeLayer=$('#nodes')
let nodes=[], edges=[], positions, zoom=1, tx=0, ty=0, drag, moved=false, mapScale
let mapEnabled=true, zoomMax=1.15, options={}, gridSize=22
const bounds=()=>canvas.getBoundingClientRect()
const dims=()=> {
  const x=Math.min(...nodes.map(n=>n.x)), y=Math.min(...nodes.map(n=>n.y))
  return {x,y,w:Math.max(...nodes.map(n=>n.x+n.w))-x,h:Math.max(...nodes.map(n=>n.y+n.h))-y}
}
function transform(){
  world.style.transform=`translate(${tx}px,${ty}px) scale(${zoom})`
  canvas.style.backgroundPosition=`${tx}px ${ty}px`
  gridSize=Math.max(9,22*zoom)
  canvas.style.backgroundSize=`${gridSize}px ${gridSize}px`
  $('#ratio').textContent=Math.round(zoom*100)+'%'
  map()
}
export function fit(){
  if(!nodes.length || canvas.hidden) return
  const b=bounds(), d=dims()
  const top=options.top||69, bottom=mapEnabled && nodes.length>1 ? (innerHeight>820?126:96) : 69
  zoom=Math.max(.01,Math.min(zoomMax,(b.width-(options.fold?168:80))/d.w,(b.height-top-bottom)/d.h))
  tx=(b.width-d.w*zoom)/2-d.x*zoom
  ty=top+(b.height-top-bottom-d.h*zoom)/2-d.y*zoom
  transform()
}
function zoomAt(next,x=bounds().width/2,y=bounds().height/2) {
  next=Math.max(.01,Math.min(2.5,next))
  tx=x-(x-tx)*next/zoom
  ty=y-(y-ty)*next/zoom
  zoom=next
  transform()
}
export function focusNode(id,alignLeft=false) {
  const n=positions?.get(id)
  if(!n)return
  const b=bounds()
  zoom=Math.min(1,(b.width-42)/n.w)
  tx=alignLeft?40-n.x*zoom:(b.width-n.w*zoom)/2-n.x*zoom
  ty=(b.height-n.h*zoom)/2-n.y*zoom
  transform()
}
function map(){
  const m=$('#map')
  m.hidden=!mapEnabled || nodes.length<2
  if(m.hidden) return
  const d=dims(), b=bounds(), W=168,H=100
  const minX=Math.min(d.x,-tx/zoom),minY=Math.min(d.y,-ty/zoom)
  const width=Math.max(d.x+d.w,(b.width-tx)/zoom)-minX,height=Math.max(d.y+d.h,(b.height-ty)/zoom)-minY
  const unit=Math.min((W-14)/width,(H-14)/height)
  const dx=(W-width*unit)/2-minX*unit,dy=(H-height*unit)/2-minY*unit
  mapScale={unit,dx,dy}
  m.innerHTML=`<svg viewBox="0 0 ${W} ${H}"><g transform="translate(${dx} ${dy}) scale(${unit})">
  ${edges.map(e=>`<path d="${e.path}" stroke="#71819c" fill="none" stroke-width="${1/unit}"/>`).join('')}
  ${nodes.map(n=>`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14" fill="${n.color}" opacity="${n.active?.9:.48}"/>`).join('')}
  <rect x="${-tx/zoom}" y="${-ty/zoom}" width="${b.width/zoom}" height="${b.height/zoom}" rx="12" stroke="#8ca1be" stroke-width="${1/unit}" fill="#9abbef" fill-opacity=".06"/>
  </g></svg>`
}
function pin(n, key, side, color, label) {
  const target=n.rows.get(key) || n.el.querySelector('.nodehead')
  const y=target.offsetTop + target.offsetHeight/2
  if (!target.querySelector('.pin.'+side)) {
    const p=document.createElement('span')
    p.className='pin '+side
    p.style.setProperty('--pin',color)
    p.title=label
    target.appendChild(p)
  }
  return y
}
function cables() {
  edgeLayer.innerHTML=edges.map((e,i)=>{
    const a=positions.get(e.from), b=positions.get(e.to)
    const x1=a.x+(e.outRight?a.w:0), y1=a.y+e.start
    const x2=b.x+(e.inRight?b.w:0), y2=b.y+e.end
    const dist=Math.max(50, Math.abs(x2-x1)*.5)
    const c1=x1+dist*(e.outRight?1:-1),c2=x2+dist*(e.inRight?1:-1)
    e.path=`M ${x1} ${y1} C ${c1} ${y1} ${c2} ${y2} ${x2} ${y2}`
    const mx=(x1+3*c1+3*c2+x2)/8,my=(y1+y2)/2
    const angle=Math.atan2(2*(y2-y1),x2+c2-c1-x1)*180/Math.PI
    const arrow=e.arrow?`<path class="arrow" transform="translate(${mx},${my}) rotate(${angle})" d="M -5 -5 L 6 0 L -5 5 Z"/>`:''
    const badge=e.badge?`<g class="edge-tag" transform="translate(${mx},${my-18})"><rect x="-24" y="-10" width="48" height="19" rx="5"/><text y="3">${esc(e.badge)}</text></g>`:''
    return `<g class="cable${e.dashed?' dashed':''}${e.remote?' remote':''}" style="color:${e.color}" data-wire="${i}"><title>${esc(e.label)}</title><path d="${e.path}" class="hit"/><path d="${e.path}" class="wire"/>${arrow}${badge}</g>`
  }).join('')
}
function place(n) {
  n.el.style.left=n.x+'px'
  n.el.style.top=n.y+'px'
}
export function draw(specs,wires,settings={}) {
  options=settings
  canvas.hidden=false
  const b=bounds()
  mapEnabled=options.map!==false
  zoomMax=options.max||1.12
  nodes=specs
  positions=new Map(nodes.map(n=>[n.id,n]))
  edges=wires.filter(e=>positions.has(e.from)&&positions.has(e.to)&&e.from!==e.to)
  nodeLayer.replaceChildren()
  edgeLayer.replaceChildren()
  $('#controls').innerHTML=btn('minus','minus','Oddal')+'<button id="ratio" title="Skala 100%" data-act="reset">100%</button>'+btn('plus','plus','Przybliż')+'<i></i>'+btn('fit','scan','Dopasuj graf (F)')+btn('map','map','Pokaż lub ukryj minimapę',mapEnabled?'selected':'')
  if(!nodes.length){$('#map').hidden=true;return}
  const columns=new Map()
  for (const n of nodes) {
    n.color=n.color||role(n.type)[2]
    const el=n.el=document.createElement('article')
    el.className='node'+(n.active?' active':'')+' '+(n.cls||'')
    el.dataset.node=n.id
    el.style.setProperty('--c',n.color)
    el.style.width=(n.width||248)+'px'
    const [label,ico]=role(n.type)
    const title=esc(n.type.name).replace(/([a-z0-9])(?=[A-Z])/g,'$1<wbr>')
    const head=`<button data-act="${n.action}" class="nodehead" title="${esc(n.tip||n.type.qualified||n.type.name)}">
      <span class="bigicon">${icon(ico,22)}</span><span class="nodetitle"><span class="kicker">${esc(n.label||label)}</span><strong>${title}</strong></span></button>`
    el.innerHTML=head+(n.more?btn(n.more,'ellipsis','Szczegóły','more'):'')+
      (n.rows.length?`<div class="rows">${n.rows.map((r,i)=>`<button class="row ${r.selected?'picked':''}" data-row="${i}" title="${esc(r.tip)}" data-act="${r.action}">${r.html}</button>`).join('')}</div>`:'')+(n.foot||'')
    nodeLayer.appendChild(el)
    n.rows=new Map(n.rows.map((r,i)=>[r.id,el.querySelector('[data-row="'+i+'"]')]))
    n.w=el.offsetWidth
    n.h=el.offsetHeight
    if(!columns.has(n.col)) columns.set(n.col,[])
    columns.get(n.col).push(n)
  }
  const gapX=options.gapX||Math.min(175,Math.max(92,(b.width-850)/2.7))
  const gapY=options.gapY||Math.min(74,Math.max(30,(b.height-645)/4))
  let x=0
  for(const [,col] of [...columns].sort(([a],[b])=>a-b)) {
    const maxW=Math.max(...col.map(n=>n.w))
    const gap=!options.gapY&&col.length===2 && columns.size>1?gapY+54:gapY
    let y=-(col.reduce((a,n)=>a+n.h,0)+gap*(col.length-1))/2
    for(const n of col) {
      n.x=x+(maxW-n.w)/2
      n.y=Math.round(y)
      y+=n.h+gap
      place(n)
    }
    x+=maxW+gapX
  }
  if(options.layout)options.layout(nodes,place)
  for(const e of edges) {
    const a=positions.get(e.from), b=positions.get(e.to)
    e.color=e.color|| (a.active?b.color:a.color)
    e.outRight=a.x+a.w/2<=b.x+b.w/2
    e.inRight=!e.outRight
    if(options.directed&&a.x===b.x)e.outRight=e.inRight=a.x>0
    e.start=pin(a,e.source,e.outRight?'right':'left',e.color,e.label)
    e.end=pin(b,e.target,e.inRight?'right':'left',e.color,e.label)
  }
  cables()
  initialView()
}
function initialView(){
  fit()
  if(!canvas.hidden&&options.root!=null&&zoom<.68)focusNode(options.root,true)
}
export function graphCommand(action) {
  if(action==='fit')fit()
  if(action==='reset')zoomAt(1)
  if(action==='plus')zoomAt(zoom*1.2)
  if(action==='minus')zoomAt(zoom/1.2)
}
canvas.addEventListener('wheel',e=>{
  if(e.target.closest('#controls'))return
  e.preventDefault()
  const b=bounds()
  zoomAt(zoom*Math.exp(-e.deltaY*.0012),e.clientX-b.left,e.clientY-b.top)
},{passive:false})
function recenter(e) {
  const m=$('#map').getBoundingClientRect(), b=bounds()
  const {dx,dy,unit}=mapScale
  tx=b.width/2-((e.clientX-m.left)*168/m.width-dx)*zoom/unit
  ty=b.height/2-((e.clientY-m.top)*100/m.height-dy)*zoom/unit
  transform()
}
canvas.addEventListener('pointerdown', e=>{
  if(e.button>1||e.target.closest('#controls'))return
  const el=e.target.closest('.node')
  const n=el&&e.button===0?nodes.find(n=>n.el===el):null
  moved=false
  drag={n,id:e.pointerId,x:e.clientX,y:e.clientY,tx:n?n.x:tx,ty:n?n.y:ty,map:e.target.closest('#map')}
  if(drag.map) recenter(e)
})
window.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!moved&&Math.hypot(dx,dy)<4)return
  moved=true
  canvas.setPointerCapture(e.pointerId)
  canvas.classList.add('dragging')
  if(drag.map){recenter(e);return}
  if(drag.n) {
    const n=drag.n
    n.x=drag.tx+dx/zoom
    n.y=drag.ty+dy/zoom
    place(n)
    cables()
    map()
  } else {
    tx=drag.tx+dx
    ty=drag.ty+dy
    transform()
  }
})
function release(){drag=null;canvas.classList.remove('dragging')}
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)
canvas.addEventListener('click',e=>{if(moved){moved=false;e.stopImmediatePropagation()}},true)
edgeLayer.addEventListener('click',e=>{
  const g=e.target.closest('[data-wire]')
  if(g)edges[g.dataset.wire]?.click?.()
})
nodeLayer.addEventListener('pointerover',e=>{
  const row=e.target.closest('.row')
  if(!row||drag)return
  const n=nodes.find(item=>item.el===row.closest('.node'))
  if(!n)return
  const key=[...n.rows].find(([,el])=>el===row)?.[0]
  const connected=edges.map(edge=>(edge.from===n.id&&edge.source===key)||(edge.to===n.id&&edge.target===key))
  if(connected.some(Boolean)) [...edgeLayer.children].forEach((el,i)=>el.style.opacity=connected[i]?'1':'.15')
})
nodeLayer.addEventListener('pointerout',e=>{
  if(e.target.closest('.row'))for(const el of edgeLayer.children)el.style.opacity=''
})
new ResizeObserver(()=>initialView()).observe(canvas)
