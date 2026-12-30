import {$,esc,icon,btn,mark,highlight} from './ui.js'
import {connections} from './technology.js'
import {patternIndex,shapes,families} from './patterns.js'

const stages=['Schemat','Klasy','Metody','Kod']
const colors=['#76b8ff','#bb9cff','#57dbb6']
const method=p=>p?.t.methods[p.mi]
const place=p=>method(p)?method(p).name+'()':p?.why
const identifier=s=>esc(s).replace(/([a-z0-9])(?=[A-Z])|([A-Z])(?=[A-Z][a-z])|\.(?=\w)/g,'$&<wbr>')
const src=p=>'source:'+p.t.file+':'+p.line
const icons={'Strategy':'git-fork','Porty i adaptery':'plug','Architektura warstwowa':'layers',
  'Warstwa aplikacyjna':'route','Observer':'radio','Repository':'database','Factory Method':'box','Builder':'blocks'}
const clamp=(x,low,high)=>Math.min(high,Math.max(low,x))
const coord=n=>Math.round(n*10)/10

export function certaintyBadge(c,compact=false){
  const label='Pewność '+c.label
  const hint=label+' · '+c.reason
  return `<span role="img" aria-label="${esc(hint)}" title="${esc(hint)}" class="p-confidence rank-${c.value}">
    <span aria-hidden="true"><em></em><em></em><em></em></span>${compact?'':label}</span>`
}

export function patternView(project,tests,host){
  const entries=patternIndex(project,tests)
  const stack=connections(project,tests)
  const kinds=[...new Set(entries.map(e=>e.kind))]
  const states=new Map(),library=families.flatMap(f=>f.kinds)
  let expanded=false,family=-1,rank=0
  const observer=new ResizeObserver(wires)
  let current,state,level=1,term='',filter='',lastFile=-1,lines,stageEl
  function sidebar(query){
    const previous=$('#p-results')?.scrollTop||0
    current=entries.find(e=>e.id===query)
    const study=String(query).startsWith('learn-')&&library[Number(query.slice(6))]
    if(study){
      const shape=shapes[study]
      current={id:query,name:study,kind:study,study:true,...shape,
        slots:shape.roles.map(([title,description,glyph,min=1])=>({title,description,glyph,min,items:[]}))}
    }else if(!current&&query!==''){
      const hit=project.types.flatMap(t=>t.patterns.map(f=>({t,f})))[query]
      current=entries.find(e=>e.t===hit?.t&&e.kind===hit?.f.kind)
    }
    if(query!=='')current??=entries[0]
    if(current){
      if(!states.has(current.id))states.set(current.id,{slot:1,items:[0,0,0],sites:[0,0,0],zoom:current.study?0:100})
      state=states.get(current.id)
      level=Math.round(state.zoom/100)
      if(!current.study&&!matches(current)){filter='';term='';rank=0}
    }
    $('#sidebar').innerHTML=`<div class="pane-title"><strong>Wzorce</strong><span class="spacer"></span>
      ${btn('pList','list','Katalog wszystkich wzorców')+btn('hideTree','panel-left','Ukryj panel')}</div>
      <button class="p-home ${current?'':'on'}" data-act="mode:patterns">${icon('shapes',16)} Przegląd wzorców</button>
      <div class="p-find"><label>${icon('search',15)}<input type="search" id="p-search" placeholder="Szukaj wzorca lub klasy…" aria-label="Wyszukaj wśród ról i klas" value="${esc(term)}"></label>
      <select aria-label="Rodzaj wzorca" id="p-filter"><option value="">Wszystkie wzorce · ${entries.length}</option>
        ${kinds.map(k=>`<option value="${esc(k)}" ${filter===k?'selected':''}>${esc(k)} · ${entries.filter(e=>e.kind===k).length}</option>`).join('')}</select>
      <select aria-label="Pewność rozpoznania" id="p-rank">
        ${['Każdy poziom pewności','Niska pewność','Średnia pewność','Wysoka pewność'].map((title,i)=>
          `<option value="${i}" ${rank===i?'selected':''}>${title} · ${entries.filter(e=>!i||e.confidence.value===i).length}</option>`).join('')}
      </select></div>
      <div id="p-results"></div><div class="p-key"><span>${icon('circle-check',14)} Wszystkie role</span><span>${icon('circle-dashed',14)} Część ról</span></div>`
    $('#p-search').oninput=e=>{term=e.target.value;results()}
    $('#p-rank').onchange=e=>{rank=Number(e.target.value);results()}
    $('#p-filter').onchange=e=>{filter=e.target.value;results()}
    results(previous)
    const active=$('#p-results .active')
    if(active)active.scrollIntoView({block:'nearest'})
  }
  function matches(e){
    if(rank&&rank!==e.confidence.value||filter&&filter!==e.kind)return false
    const q=term.trim().toLowerCase()
    return !q||(e.kind+' '+(e.kind==='Factory Method'?'metoda wytwórcza ':'')+e.t.qualified+' '+e.name+' '+project.files[e.t.file].module).toLowerCase().includes(q)||
      e.slots.some(s=>s.items.some(i=>i.name.toLowerCase().includes(q)))
  }
  function results(scroll=0){
    const root=$('#p-results')
    const visible=entries.filter(matches)
    root.innerHTML=kinds.map(k=>{
      const list=visible.filter(e=>e.kind===k)
      if(!list.length)return ''
      return `<section><div class="p-category">${icon(icons[k]||shapes[k].glyph||'shapes',15)} ${esc(k)}<small>${list.length}</small></div>
        ${list.map(e=>`<button class="p-result ${e===current?'active':''}" data-act="pOpen:${e.id}" title="${esc(e.t.qualified+' · '+e.f.detail)}">
          <span>${identifier(e.name)}</span>${certaintyBadge(e.confidence,true)}<i class="${e.filled===3?'complete':''}" title="Obsadzone role · ${e.filled}/3">${icon(e.filled===3?'circle-check':'circle-dashed',14)}</i>
        </button>`).join('')}</section>`
    }).join('')||'<p class="empty">Brak pasujących wzorców.</p>'
    root.scrollTop=scroll
  }
  function technologyList(){
    if(!stack.length)return ''
    return `<section class="p-stack"><h3>Technologie w projekcie</h3>
      <p>Ślady w nazwach klas, typach pól i adnotacjach. Rozwiń technologię, aby przejść do kodu.</p>
      <div class="p-tiles">${stack.map(d=>`<details style="--ink:${d.color}">
        <summary>${icon(d.glyph,16)} ${esc(d.name)} <small>${d.items.length}</small>${icon('chevron-down',14)}</summary>
        <p>${esc(d.purpose)}</p><div>${d.items.map(p=>`<button data-act="${src(p)}" title="${esc(p.t.qualified+' · '+p.name)}">
          ${identifier(p.t.name)}<small>L${p.line}</small></button>`).join('')}</div>
      </details>`).join('')}</div></section>`
  }
  function overview(content){
    const scope=families[family]?.kinds||library
    const active=scope.filter(k=>kinds.includes(k))
    const missing=scope.filter(k=>!kinds.includes(k))
    const list=k=>entries.filter(e=>e.kind===k)
    const totals=active.reduce((count,k)=>count+list(k).length,0)
    const filterButton=(label,glyph,id,group)=>{
      const count=group.filter(k=>kinds.includes(k)).length
      return `<button data-act="pFamily:${id}" aria-pressed="${family===id}" title="${esc(label)} · wykryto ${count} z ${group.length}">
        ${icon(glyph,15)}${esc(label)} <small>${count}/${group.length}</small></button>`
    }
    const tiles=active.map(k=>{
      const examples=list(k)
      return `<section class="p-tile">
        <button data-act="pOpen:${examples[0].id}"><span class="p-badge">${icon(icons[k]||shapes[k].glyph||'shapes',20)}</span>
        <strong>${esc(k)}</strong>${icon('chevron-right',16)}</button>
        <p>${esc(shapes[k].purpose)}</p>
        <div class="p-ranks">${[3,2,1].map(rank=>{
          const hits=examples.filter(e=>e.confidence.value===rank)
          return hits.length?`<span>${certaintyBadge(hits[0].confidence,true)} ${hits[0].confidence.label} · ${hits.length}</span>`:''
        }).join('')}</div>
        <details><summary>${icon('list',15)} Wystąpienia · ${examples.length} ${icon('chevron-down',14)}</summary>
        <div>${examples.map(e=>`<button data-act="pOpen:${e.id}" title="${esc(e.t.qualified)}"><span>${identifier(e.name)}</span>${certaintyBadge(e.confidence,true)}<small>${e.filled}/3</small></button>`).join('')}</div>
        </details></section>`
    }).join('')
    content.innerHTML=`<div class="p-workspace p-overview-page">
      <div class="p-heading"><div><h2>Wykryte wzorce · ${active.length}</h2><p>Wystąpienia w kodzie · ${totals}. Słupki pokazują pewność wykrycia. Najedź na nie, aby poznać uzasadnienie.</p></div>
      ${btn('pList','list','Katalog z uzasadnieniami','outline','Lista wystąpień')}</div>
      <div class="p-families" role="group" aria-label="Grupy wzorców">
        ${filterButton('Wszystkie','shapes',-1,library)}
        ${families.map((f,i)=>filterButton(f.name,f.icon,i,f.kinds)).join('')}
      </div>
      ${tiles?`<div class="p-tiles">${tiles}</div>`:'<p class="empty">Brak dopasowań. Rozwiń niewykryte wzorce, aby zobaczyć schematy.</p>'}
      ${missing.length?`<details class="p-absent" ${expanded?'open':''}><summary>${icon('bookmark',16)} Niewykryte wzorce · ${missing.length} ${icon('chevron-down',15)}</summary>
      <p>Te wzorce są w bibliotece Javiz. W wybranym zakresie plików nie znaleziono ich przykładów.</p>
      ${missing.map(k=>`<button data-act="pLearn:${library.indexOf(k)}">${icon(icons[k]||shapes[k].glyph||'shapes',17)}
        <span><strong>${esc(k)}</strong><small>${esc(shapes[k].purpose)}</small></span> Schemat ${icon('chevron-right',14)}</button>`).join('')}</details>`:''}
      ${family<0?technologyList():''}</div>`
    const absent=$('.p-absent')
    if(absent)absent.ontoggle=()=>{expanded=absent.open}
  }
  function show(){
    detach()
    const content=$('#content')
    if(!current)return overview(content)
    const ctx=$('#context')
    ctx.querySelector('.crumb').innerHTML=icon('shapes',16)+'<strong class="truncate">'+esc(current.kind)+'</strong>'
    ctx.insertAdjacentHTML('beforeend',`<div class="p-levels" aria-label="Poziom szczegółowości">${stages.slice(0,current.study?1:4).map((s,i)=>btn('pLevel:'+i,'',s,'',s)).join('')}</div>`)
    content.innerHTML=`<div class="p-workspace ${current.study?'p-study':''}">
      <div class="p-heading"><div class="p-badge">${icon(icons[current.kind]||current.glyph||'shapes',23)}</div>
        <div><h2>${identifier(current.name)}</h2><p>${esc(current.purpose)}</p>
          ${current.study?'':`<button class="p-basis" data-act="source:${current.t.file}:${current.f.line}" title="Pokaż podstawę rozpoznania w kodzie">
            ${icon('scan-line',14)}<span>${esc(current.f.detail)}</span><small>L${current.f.line}</small></button>
          <div class="p-explanation">${certaintyBadge(current.confidence)}<span>${esc(current.confidence.reason)}</span></div>`}</div>
        ${current.study?btn('mode:patterns','arrow-left','Przegląd wzorców','outline','Przegląd'):`<div class="p-score ${current.filled<3?'partial':''}" title="Role zidentyfikowane w widocznej części projektu">
          ${icon(current.filled<3?'circle-dashed':'circle-check',16)} Role · ${current.filled}/3</div>`}
      </div>
      <div class="p-stage"><div id="p-map"></div>
        <div class="p-foot">${current.study?'Schemat poglądowy · brak dopasowań w projekcie':'Kliknij rolę, aby ją przybliżyć'}</div>
      </div>
      <div id="p-detail"></div></div>`
    stageEl=$('.p-stage')
    observer.observe(stageEl)
    zoom(state.zoom,true)
  }
  function detach(){
    observer.disconnect()
    stageEl=null
  }
  function zoom(value,force=false){
    state.zoom=clamp(value,0,300)
    const next=Math.round(state.zoom/100)
    if(!force&&next===level)return
    level=next
    stageEl.dataset.level=level
    $('.p-levels').querySelectorAll('button').forEach((b,i)=>{
      b.classList.toggle('on',level===i);b.setAttribute('aria-pressed',String(level===i))
    })
    draw()
    detail()
    if(level===3)$('#content').scrollTop=0
  }
  function node(slot,i,j){
    const item=slot.items[j]
    const selected=!current.study&&i===state.slot&&state.items[i]===j
    const p=item?.sites[state.items[i]===j?state.sites[i]:matchingSite(item,i)]
    const singular={'Facade':'Komponent','Abstract Factory':'Produkt','State':'Stan','Mediator':'Uczestnik'}
    const title=slot.min>1?(singular[current.kind]||'Wariant')+' '+(j+1):slot.title
    const hint=current.study?slot.description:!item?'Brak w indeksie':!level?slot.description:
      level>=2?place(p):item.note||''
    const label=!level?title:item?.name||title
    const tip=current.study?slot.description:item?item.t.qualified+' · '+place(p):slot.description
    return `<button class="p-node ${!item&&!current.study?'missing':''} ${selected?'active':''}" ${current.study?'disabled':`data-act="pPick:${i}:${j}"`} title="${esc(tip)}" aria-pressed="${selected}">
      <span class="p-cap">${icon(item||current.study?slot.glyph:'circle-dashed',16)} ${current.study?'Rola '+(i+1):esc(slot.title)}
        <small>${current.study?'':!item?'?':slot.items.length>1?(j+1)+'/'+slot.items.length:icon('circle-check',13)}</small></span>
      <strong>${identifier(label)}</strong>${hint?`<span class="p-hint">${identifier(hint)}</span>`:''}
    </button>`
  }
  function column(slot,i){
    const count=Math.max(slot.min,slot.items.length)
    const visible=level===3?1:Math.min(count,slot.min)
    const first=Math.min(Math.floor(state.items[i]/visible)*visible,count-visible)
    const nav=count>visible?`<div class="p-pager">${btn('pPrev:'+i,'chevron-left','Poprzedni element')}
      <span>${first+1}${visible>1?'–'+(first+visible):''} z ${count}</span>${btn('pNext:'+i,'chevron-right','Następny element')}</div>`:''
    return `<div class="p-column" style="--ink:${colors[i]}">${Array.from({length:visible},(_,j)=>node(slot,i,first+j)).join('')}${nav}</div>`
  }
  function draw(){
    $('#p-map').innerHTML=`<svg class="p-links" aria-hidden="true"></svg>${current.slots.map(column).join('')}`
    wires()
  }
  function wires(){
    if(!stageEl?.isConnected)return
    const svg=stageEl.querySelector('.p-links')
    if(!svg)return
    const origin=svg.getBoundingClientRect()
    const nodeRects=[...stageEl.querySelectorAll('.p-column')].map(col=>[...col.querySelectorAll('.p-node')].map(n=>{
      const rect=n.getBoundingClientRect()
      return {x:rect.x-origin.x,y:rect.y-origin.y,w:rect.width,h:rect.height,missing:n.classList.contains('missing')}
    }))
    const vertical=nodeRects[0][0].x===nodeRects[1][0].x
    const path=[]
    for(let i=0;i<2;i++){
      const flip=current.reverse===i,color=colors[i===0?0:2]
      for(const a of nodeRects[i])for(const b of nodeRects[i+1]){
        const x1=coord(a.x+(vertical?a.w/2:a.w)),y1=coord(a.y+(vertical?a.h:a.h/2))
        const x2=coord(b.x+(vertical?b.w/2:0)),y2=coord(b.y+(vertical?0:b.h/2))
        const cx=(x1+x2)/2,cy=(y1+y2)/2
        const d=vertical?`M${x1},${y1} C${x1},${cy} ${x2},${cy} ${x2},${y2}`:`M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`
        const ink=a.missing||b.missing?'#ad915e':color
        path.push(`<path d="${d}" stroke="${ink}" stroke-width="1.6" fill="none" ${a.missing||b.missing?'stroke-dasharray="4 4"':''}/>
          <circle cx="${flip?x2:x1}" cy="${flip?y2:y1}" r="3" fill="${ink}"/>
          <path d="M-8 -4L0 0L-8 4Z" transform="translate(${flip?x1:x2} ${flip?y1:y2}) rotate(${(vertical?90:0)+(flip?180:0)})" fill="${ink}"/>`)
        path.push(`<text x="${cx}" y="${cy+4}" text-anchor="middle" fill="${ink}">${esc(current.edges[i])}</text>`)
      }
    }
    svg.innerHTML=path.join('')
  }
  function detail(){
    const root=$('#p-detail'),i=state.slot,slot=current.slots[i]
    if(current.study){
      root.innerHTML=`<div class="p-about"><strong>${esc(current.example[0])}</strong><span>Przykład poglądowy</span></div>
        <div class="p-overview">${current.slots.map((s,k)=>`<div style="--ink:${colors[k]}"><span>${icon(s.glyph)} ${esc(s.title)}</span><p>${esc(current.example[k+1])}</p></div>`).join('')}</div>`
      return
    }
    const item=slot.items[state.items[i]],point=item?.sites[state.sites[i]]
    const tabs=current.slots.map((s,k)=>`<button data-act="pRole:${k}" class="${i===k?'active':''}" style="--ink:${colors[k]}">
        ${icon(s.glyph,15)} ${esc(s.title)} <small>${s.items.length}</small></button>`).join('')
    const header=`<div class="p-roles">${tabs}</div>`
    if(level===0){
      root.innerHTML=`<div class="p-about"><strong>Jak projekt realizuje wzorzec</strong><span>Analiza statyczna</span></div>
        <div class="p-overview">${current.slots.map((s,k)=>`<button data-act="pRole:${k}" style="--ink:${colors[k]}">
          <span>${icon(s.glyph)} ${esc(s.title)}</span><p>${s.items.length?identifier(s.items[0].name)+(s.items.length>1?' + '+(s.items.length-1):''):'Brak dopasowania w indeksie'}</p><small class="${s.filled?'complete':''}">
            ${icon(s.filled?'circle-check':'circle-dashed',14)} ${s.filled?'Wykryto · '+s.items.length:'Wykryto '+s.items.length+' z '+s.min}</small></button>`).join('')}</div>`
      return
    }
    const items=slot.items.map((entry,j)=>`<button data-act="pItem:${i}:${j}" class="p-item ${state.items[i]===j?'on':''}" title="${esc(entry.t.qualified)}">
      ${mark(entry.t,16)}<span>${identifier(entry.name)}<small>${identifier(entry.note||entry.t.pkg||project.files[entry.t.file].module)}</small></span>${icon('chevron-right',14)}</button>`).join('')
    if(!item){
      root.innerHTML=header+`<div class="p-missing">${icon('circle-dashed',22)}<div><b>${esc(slot.title)} · brak dopasowania</b>
        <p>${esc(slot.description)} W bieżącym zakresie nie udało się wskazać tej roli. Sprawdź również zależności zewnętrzne i filtr testów.</p></div></div>`
      return
    }
    const sites=item.sites.map((p,j)=>{
      const m=method(p),name=m?m.name+'('+m.params+')':p.why
      return `<button class="p-site ${level===3&&j===state.sites[i]?'on':''}" data-act="pSite:${j}" title="${esc(name)} · L${p.line}">
        ${icon(m?'square-function':'code-xml',14)}<span>${esc(name)}${m?`<small>${esc(p.why)}</small>`:''}</span><code>L${p.line}</code></button>`
    }).join('')
    const t=item.t
    const tools=`<div class="p-tools"><strong>${esc(level===3?project.files[t.file].path.split(/[\\/]/).at(-1):item.name)}</strong>
      ${btn('go:'+t.id+':'+point.mi,'workflow','Zależności klasy')+btn(src(point),'file-code-2','Otwórz pełny plik','outline','L'+point.line)}</div>`
    const summary=`<p class="p-summary">${esc(slot.description)} ${esc(item.note||'')}</p>`
    const main=level===3?`<div class="p-source" aria-live="polite">Wczytywanie kodu…</div>`:
      level===1?`${summary}<div class="p-reason">${icon('scan-line',16)}<span>${esc(point.why)} · L${point.line}</span></div>
        <button data-act="pLevel:2" class="p-drill">${icon('zoom-in',15)} Pokaż miejsca w kodzie · ${item.sites.length} ${icon('chevron-right',14)}</button>`:
      `<div class="p-sites">${sites}</div>`
    root.innerHTML=header+`<div class="p-evidence" style="--ink:${colors[i]}">
        <div class="p-choices">${level===3?sites:items}</div><div class="p-info">${tools}${main}</div></div>`
    const selected=root.querySelector('.p-choices .on')
    if(selected&&selected.offsetTop+selected.offsetHeight>selected.parentElement.clientHeight)
      selected.parentElement.scrollTop=selected.offsetTop-9
    if(level===3)readCode(point,$('.p-source'))
  }
  async function readCode(point,panel){
    try{
      const file=point.t.file
      if(lastFile!==file){
        const text=await host.read(file)
        if(!panel.isConnected)return
        lines=highlight(text.split('\n'));lastFile=file
      }
      const m=method(point)
      const start=Math.max(1,point.line-3)
      const end=Math.min(lines.length,Math.max(point.line+9,Math.min(point.line+35,m?.end||point.line)))
      panel.innerHTML=lines.slice(start-1,end).map((text,j)=>`<div class="line ${j+start===point.line?'here':''}">
          <span>${j+start}</span><code>${text||' '}</code></div>`).join('')
    }catch{if(panel.isConnected)panel.textContent='Nie można odczytać pliku. Odśwież indeks projektu.'}
  }
  // Przy zmianie implementacji zachowaj tę samą operację kontraktu, jeśli jest dostępna.
  function matchingSite(item,i){
    if(!item||!state.operation)return 0
    return Math.max(0,item.sites.findIndex(p=>(i===0?p.operation:method(p)?.name)===state.operation))
  }
  function alignOperation(){
    if(!['Strategy','Porty i adaptery'].includes(current.kind))return
    const i=state.slot,p=selected()?.sites[state.sites[i]]
    const op=i===0?p?.operation:p&&method(p)?.name
    if(!op)return
    state.operation=op
    current.slots.forEach((s,k)=>{if(k!==i)state.sites[k]=matchingSite(s.items[state.items[k]],k)})
  }
  function selected(){return current?.slots[state.slot].items[state.items[state.slot]]}
  function select(i,j){
    state.slot=i
    if(state.items[i]!==j){state.items[i]=j;state.sites[i]=matchingSite(selected(),i)}
    alignOperation()
  }
  function action(act,id,j){
    if(act==='pFamily'){
      family=id
      overview($('#content'))
      $('.p-families [aria-pressed="true"]').focus({preventScroll:true})
      return
    }
    if(!current)return
    switch(act){
      case 'pLevel':return zoom(id*100)
      case 'pPrev':case 'pNext':{
        const slot=current.slots[id],n=slot.items.length
        const page=level===3?1:slot.min
        const pages=Math.ceil(n/page)
        const index=((Math.floor(state.items[id]/page)+(act==='pPrev'?-1:1)+pages)%pages)*page
        select(id,index)
        break
      }
      case 'pPick':
        select(id,j)
        return zoom(Math.min(3,level+1)*100,true)
      case 'pRole':
        state.slot=id
        if(!level)return zoom(100)
        break
      case 'pItem':
        select(id,j)
        if(level===1)return zoom(200)
        break
      case 'pSite':
        state.sites[state.slot]=id
        alignOperation()
        return zoom(300,true)
      default:return
    }
    draw();detail()
  }
  return {sidebar,show,action,detach,selected}
}
