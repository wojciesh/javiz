import {esc,icon} from './ui.js'
import {entryName,stepInfo,code} from './scenes.js'

const palette=['#4ce6cd','#ffa26d','#c9a0ff']
const width=164,height=166
const short=(label,n)=>label.length>n?label.slice(0,n-1)+'…':label
function cityPlan(paths,columns){
  const blocks=new Map(),areas=new Map()
  for(const [route,path] of paths.entries()){
    if(!path)continue
    for(const s of path.steps){
      const district=s.module||s.serviceName
      if(!areas.has(district))areas.set(district,[])
      if(!blocks.has(s.id)){
        const block={t:s.t,visits:[[],[]],methods:new Set()}
        blocks.set(s.id,block)
        areas.get(district).push(block)
      }
      const block=blocks.get(s.id)
      block.visits[route].push(s)
      block.methods.add(s.mi)
    }
  }
  const districts=[]
  let top=12
  for(const [name,list] of areas){
    const rows=Math.ceil(list.length/columns)
    const size=rows*height+43
    districts.push({name,top,size})
    list.forEach((b,i)=>{
      const row=Math.floor(i/columns),col=i%columns
      b.x=24+width*(.5+(row%2?columns-col-1:col))
      b.y=top+height*(row+1)-10
      b.ink=b.visits[1].length?b.visits[0].length?2:1:0
    })
    top+=size+12
  }
  return {blocks,districts,w:columns*width+48,h:top}
}

function tower(b){
  const {id,name}=b.t
  const floors=Math.min(8,2+Math.round(2*Math.log2(b.t.methods.length+1)))
  const y=95-floors*8
  let lights=''
  for(let f=0;f<floors;f++)for(let k=0;k<6;k++){
    const left=k<3,i=left?k:5-k,x=left?47+i*9:109-i*9
    lights+=`<path d="M${x} ${y+f*8+i*3.6}l${left?6:-6} 2.4" opacity="${(f*7+k*13+id)%11<4?.96:.19}"/>`
  }
  const entrances=[...b.methods].slice(0,5).map((mi,i,all)=>
    `<rect x="${76+(i-(all.length-1)/2)*9}" y="104" width="5" height="9" rx="1" data-door="${mi}"/>`).join('')
  return `<button class="city-tower" style="left:${b.x-78}px;top:${b.y-116}px;--ink:${palette[b.ink]}" data-block="${id}" title="${esc(b.t.qualified)}">
    <svg viewBox="0 0 156 120" aria-hidden="true">
      <path d="M21 89 78 64 135 89 78 115Z" fill="#121d35" stroke="currentColor" stroke-opacity=".48"/>
      <path d="M29 90 78 68 127 90 78 111Z" fill="currentColor" opacity=".14"/>
      <g stroke="currentColor" stroke-linejoin="round" stroke-width=".8">
        <path d="M42 ${y-5}v${100-y}l36 15 36-15V${y-5}" fill="#101d32"/>
        <path d="M42 ${y-5}v${100-y}l36 15V${y+10}Z" fill="currentColor" fill-opacity=".09"/>
        <path d="M42 ${y-5}l36-15 36 15-36 15Z" fill="#263951"/>
        <path d="M49 ${y-5}l29-12 29 12-29 12Z" fill="currentColor" fill-opacity=".32"/>
        ${id%3===0?`<path d="M78 ${y-6}v-18"/><circle cx="78" cy="${y-24}" r="2" fill="#ffa26d"/>`:''}
      </g>
      <g stroke="currentColor" stroke-width="4">${lights}</g>
      <g fill="currentColor">${entrances}</g>
    </svg>
    <b>${esc(short(name,21))}</b></button>`
}

// Trasy biegną pasami między kwartałami. Oba kolory korzystają z tych samych współrzędnych klas.
function roads(path,blocks,k){
  if(!path)return ''
  const seen=new Set(),offset=k?4:-4
  return path.steps.map(s=>{
    const a=blocks.get(s.from?.id),b=blocks.get(s.id)
    if(!a||a===b)return ''
    const key=[a.t.id,b.t.id,s.uncertain].join('-')
    if(seen.has(key))return ''
    seen.add(key)
    const lane=a.x+(a.x<=b.x?1:-1)*(width/2+offset)
    const d=`M${a.x+offset} ${a.y-6}V${a.y+32+offset}H${lane}V${b.y+32+offset}H${b.x+offset}V${b.y-6}`
    return `<path data-road="${key}" d="${d}" ${s.uncertain?'stroke-dasharray="5 5"':''}/>`
  }).join('')
}

export function city({body,state,path,entries,trace,seek,stop}){
  let plan,other,chosen
  body.innerHTML=`<div class="city"><div class="city-bar">
    <span class="city-a">A</span><strong class="truncate" title="${esc(entryName(path.entry))}">${esc(entryName(path.entry))}</strong>
    <span class="city-b">B</span><select aria-label="Nałóż drugą trasę">
    <option value="">Nałóż drugą trasę…</option>
    ${entries.filter(e=>e.id!==path.entry.id).map(e=>
      `<option value="${e.id}">${esc(e.service+' · '+entryName(e))}</option>`).join('')}</select>
    <button data-zoom="-1" aria-label="Oddal mapę">${icon('minus')}</button>
    <button data-zoom="1" aria-label="Zbliż mapę">${icon('plus')}</button>
    </div><div class="city-map" tabindex="0" aria-label="Mapa modułów i klas"></div>
    <div class="city-key"><span>Trasa A</span><span>Trasa B</span><span>Wspólne klasy</span><small>┄ Połączenie pośrednie</small></div></div>
    <aside class="sc-side"></aside>`
  const map=body.querySelector('.city-map'),side=body.querySelector('.sc-side'),select=body.querySelector('select')
  state.zoom??=1
  select.value=state.overlay??''
  function layout(){
    const columns=Math.max(2,Math.min(8,Math.floor((map.clientWidth/state.zoom-48)/width)))
    plan=cityPlan([path,other],columns)
    const {blocks,districts,w,h}=plan
    map.innerHTML=`<div class="city-grid" style="width:${w}px;height:${h}px;zoom:${state.zoom}">
      <svg width="${w}" height="${h}" aria-hidden="true">
      ${districts.map(d=>`<rect x="10" y="${d.top}" width="${w-20}" height="${d.size}" rx="14" fill="#152342" fill-opacity=".34" stroke="#394a69"/>
        <text x="28" y="${d.top+24}">${esc(short(d.name,Math.floor((w-55)/8)))}</text>`).join('')}
      <g class="city-roads" stroke="${palette[0]}">${roads(path,blocks,0)}</g>
      <g class="city-roads" stroke="${palette[1]}">${roads(other,blocks,1)}</g></svg>
      ${[...blocks.values()].map(tower).join('')}</div>`
    chosen=null
  }
  function inspect(s,k){
    const b=plan.blocks.get(s.id)
    side.innerHTML=stepInfo(s)+b.visits.map((list,route)=>{
      if(!list.length)return ''
      const visits=new Map()
      for(const row of list){
        if(!visits.has(row.mi))visits.set(row.mi,[])
        visits.get(row.mi).push(row)
      }
      return `<h3>Wejścia · trasa ${'AB'[route]}</h3>`+[...visits.values()].map(rows=>`<div class="city-method">
      ${code(s.t,s.t.methods[rows[0].mi].line,rows[0].name)}<div class="sc-links">
      ${rows.map(row=>`<button data-visit="${route}-${row.index}" aria-current="${k===route&&row===s}" title="${esc(row.title)}">${row.index+1}</button>`).join('')}</div></div>`).join('')
    }).join('')
    side.scrollTop=0
    chosen?.removeAttribute('aria-current')
    chosen=map.querySelector('[data-block="'+s.id+'"]')
    chosen.setAttribute('aria-current','true')
    map.querySelector('.lit')?.classList.remove('lit')
    chosen.querySelector('[data-door="'+s.mi+'"]')?.classList.add('lit')
    map.querySelector('.city-pulse')?.remove()
    if(s.from){
      const key=[s.from.id,s.id,s.uncertain].join('-')
      const line=map.querySelectorAll('.city-roads')[k].querySelector('[data-road="'+key+'"]')
      if(line){
        const pulse=line.cloneNode()
        pulse.setAttribute('class','city-pulse')
        pulse.removeAttribute('data-road')
        pulse.setAttribute('pathLength','1')
        line.after(pulse)
      }
    }
    const r=chosen.getBoundingClientRect(),v=map.getBoundingClientRect()
    if(r.left<v.left||r.right>v.right)map.scrollLeft+=r.left-v.left+(r.width-v.width)/2
    if(r.top<v.top||r.bottom>v.bottom)map.scrollTop+=r.top-v.top+(r.height-v.height)/2
  }
  function overlay(){
    state.overlay=select.value
    other=select.value?trace(entries[+select.value],new Map()):null
    layout()
  }
  select.onchange=()=>{overlay();seek(state.step)}
  body.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {block,visit,zoom}=button.dataset
    if(zoom){
      state.zoom=Math.min(1.6,Math.max(.55,state.zoom+Number(zoom)*.15))
      layout()
      seek(state.step)
    }
    if(visit){
      const [k,i]=visit.split('-').map(Number)
      if(!k)seek(i)
      else {stop();inspect(other.steps[i],1)}
    }
    if(block){
      const [a,b]=plan.blocks.get(+block).visits
      if(a.length)seek(a[0].index)
      else {stop();inspect(b[0],1)}
    }
  }
  overlay()
  return {length:path.steps.length,draw:i=>inspect(path.steps[i],0)}
}
