import {$,esc,icon,btn} from './ui.js'
import {patternIndex} from './patterns.js'
import {triggerTitle} from './starts.js'
import {team} from './team.js'
import {city} from './city.js'
import {machine} from './machine.js'

const views={machine:['Maszyna 3D','boxes',machine],city:['Miasto nocą','map',city],team:['Zespół na zmianie','workflow',team]}
export const tones=['#59e2c3','#90baff','#edabff','#ffc07d','#bdaeFF','#77ddff','#fa97af','#abe289']
export const tone=id=>tones[id%tones.length]
export const code=(t,line,text)=>btn('source:'+t.file+':'+line,'code-xml','Zobacz kod · L'+line,'sc-code',(text?esc(text)+' · ':'')+'L'+line)
export const entryName=e=>e.group?e.signature+' · '+triggerTitle(e):e.verb+' '+e.path

function rolesByType(project){
  const found=new Map()
  for(const pattern of patternIndex(project)){
    pattern.slots.forEach((slot,index)=>{
      for(const item of slot.items){
        const id=item.t.id
        if(!found.has(id))found.set(id,[])
        found.get(id).push({pattern,slot,index,sites:item.sites})
      }
    })
  }
  return (id,mi)=> (found.get(id)||[]).filter(r=>r.sites.some(s=>s.mi===mi)||
      r.sites.every(s=>s.mi<0)&&r.pattern.t.id===id)
    .sort((a,b)=>score(b)-score(a))
  function score(r){
    return (r.sites.some(s=>s.mi>=0)?4:0)+(r.pattern.t.id===r.sites[0].t.id?2:0)+r.pattern.confidence.value
  }
}

// Nie łącz sąsiednich klatek w graf wywołań. Po powrocie sterowanie przejmuje wywołujący.
export function route(project,engine,entry,picks,roles){
  const {types,files}=project
  const run=engine.run(entry,picks)
  const {root,m,plan,result}=run
  const steps=[]
  function append(row,from,title){
    const t=types[row.id],method=t.methods[row.mi],name=method.name+'()'
    const line=row.line||method.line
    const uncertain=!!(row.contract||row.link?.inferred||row.kind==='external')
    steps.push({...row,t,from:types[from],line,name,title:title||name,uncertain,
      module:files[t.file].module,serviceName:engine.name(t.id)||project.name,
      roles:roles(t.id,row.mi),index:steps.length})
  }
  append({kind:'start',id:root.id,mi:entry.method,line:entry.group?entry.line:plan.line||m.line,summary:plan.summary},null,entryName(entry))
  for(const row of run.steps){
    if(row.kind==='remote'||row.kind==='message'){
      const l=row.link
      if(types[l.to]?.methods[l.target]){
        append({...row,id:l.to,mi:l.target,line:types[l.to].methods[l.target].line,callLine:row.line},row.id,l.protocol+' · '+l.route)
      }else append(row,null,l.protocol+' · '+l.route)
    }else if(row.kind==='call'||row.kind==='async')append(row,row.caller,row.title)
    else if(row.kind==='decision')append(row,null,row.choice.title+' → '+row.choice.options[row.choice.selected])
    else if(row.kind==='reply')append(row,null,'Powrót HTTP · '+row.target)
    else if(row.kind==='external'||row.kind==='cycle')append(row,null,row.title)
  }
  const end=run.truncated?'Limit analizy':result.caught?'Sprawdź obsługę wyjątku':
    result.status?'HTTP '+result.status+(result.type?' · '+result.type:''):
    result.failed?'Przerwano przebieg':entry.group?'Koniec zadania':'Odpowiedź HTTP'
  append({kind:'finish',id:result.id??root.id,mi:result.mi??entry.method,line:result.line||m.end,summary:result.failed?result.value:''},null,end)
  return {steps,entry,run,picks}
}

export function sceneViewer(project,entries,engine){
  let roles
  function show(entry,prefs){
    roles??=rolesByType(project)
    const header=$('#context'),content=$('#content')
    for(const child of [...header.children])if(!child.classList.contains('history'))child.remove()
    header.insertAdjacentHTML('beforeend',`<button class="endpoint-label" data-act="sysChoose" title="${esc(entryName(entry))}">
      ${icon(entry.glyph)}<span class="truncate">${esc(entryName(entry))}</span>${icon('chevron-down',14)}</button>
      <span class="spacer"></span>${btn('sysDiagram','list-tree','Wróć do diagramu przepływu','outline','Diagram')}`)
    $('#canvas').hidden=true
    content.hidden=false
    const trace=(e=entry,picks=prefs.picks)=>route(project,engine,e,picks,roles)
    const path=trace()
    content.innerHTML=`<div class="sc-view">
      <div class="sc-tabs">${Object.entries(views).map(([id,[title,glyph]])=>
        `<button data-scene="${id}" aria-pressed="${prefs.scene===id}">${icon(glyph)}${title}</button>`).join('')}
        <span class="spacer"></span><small title="Możliwy przebieg według kodu źródłowego">Analiza statyczna</small></div>
      <div class="sc-body"></div>
      <div class="sc-player">
        <button data-move="-1" aria-label="Poprzedni krok">${icon('chevron-left')}</button>
        <button class="sc-play" aria-label="Odtwórz">${icon('play')}</button>
        <button data-move="1" aria-label="Następny krok">${icon('chevron-right')}</button>
        <output></output><input type="range" min="0" aria-label="Krok przebiegu">
        <select aria-label="Tempo odtwarzania">${[0.5,1,2,4].map(n=>`<option value="${n}" ${n===1?'selected':''}>${n}×</option>`).join('')}</select>
      </div></div>`
    const view=$('.sc-view'),body=$('.sc-body'),slider=$('.sc-player input'),speed=$('.sc-player select'),play=$('.sc-play')
    let timer,scene
    const state=prefs[prefs.scene]??={step:0}
    function stop(){
      clearTimeout(timer)
      timer=null
      play.innerHTML=icon('play')
      play.setAttribute('aria-label','Odtwórz')
    }
    function seek(i,auto=false){
      if(!auto)stop()
      const last=scene.length-1
      state.step=Math.max(0,Math.min(last,i))
      slider.max=last
      slider.value=state.step
      view.querySelector('output').textContent=(state.step+1)+' / '+(last+1)
      view.querySelector('[data-move="-1"]').disabled=!state.step
      view.querySelector('[data-move="1"]').disabled=state.step===last
      scene.draw(state.step)
      if(auto&&state.step<last)tick()
      else stop()
    }
    function tick(){
      clearTimeout(timer)
      play.textContent='Ⅱ'
      play.setAttribute('aria-label','Pauza')
      timer=setTimeout(()=>{
        if(view.isConnected&&!content.hidden&&!$('dialog[open]'))seek(state.step+1,true)
        else stop()
      },2100/Number(speed.value))
    }
    slider.oninput=()=>seek(+slider.value)
    play.onclick=()=>timer?stop():state.step===scene.length-1?seek(0,true):tick()
    speed.value=prefs.sceneSpeed||'1'
    speed.onchange=()=>{prefs.sceneSpeed=speed.value;if(timer)tick()}
    view.onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      if(b.dataset.act)stop()
      if(b.dataset.scene){stop();prefs.scene=b.dataset.scene;show(entry,prefs)}
      if(b.dataset.move)seek(state.step+Number(b.dataset.move))
      if(b.dataset.step)seek(+b.dataset.step)
    }
    scene=views[prefs.scene][2]({body,state,project,entries,path,trace,seek,stop})
    seek(state.step)
  }
  return {show}
}

export function badges(step){
  const seen=new Set()
  return step.roles.map(({pattern,slot})=>{
    if(seen.has(pattern.id))return ''
    seen.add(pattern.id)
    return btn('pOpen:'+pattern.id,'puzzle',slot.description+' Pewność rozpoznania — '+pattern.confidence.label,'sc-badge',
      esc(pattern.kind===slot.title?pattern.kind:pattern.kind+' · '+slot.title))
  }).join('')
}

export function stepInfo(s){
  const note=s.contract?'Możliwa implementacja '+s.contract:s.uncertain?'Dopasowanie pośrednie':
    s.kind==='decision'?'Założenie':s.loop?'Jedna iteracja':''
  return `<div class="sc-info"><div class="sc-caption">${esc(s.serviceName)} ${note?`<span>${esc(note)}</span>`:''}</div>
    <strong>${esc(s.t.name+'.'+s.name)}</strong>
    ${s.title!==s.name?`<code>${esc(s.title)}</code>`:''}
    ${s.summary?`<p>${esc(s.summary)}</p>`:''}
    ${s.exception&&!s.exception.status&&!s.exception.chosen?`<p>Możliwy wyjątek. Dalszy przebieg zakłada poprawny powrót z metody.</p>`:''}
    <div class="sc-links">${code(s.t,s.line,'Kod') }${s.from&&s.callLine?code(s.from,s.callLine,'Wywołanie'):''}</div>
    <div class="sc-links">${badges(s)}</div></div>`
}
