import {esc,icon,btn} from './ui.js'
import {stepInfo,code} from './scenes.js'
import {alternatives,comparison} from './comparison.js'
import {assembly} from './assembly.js'

const levels=['Serwisy','Klasy','Metody']
const inks=['#57e5ca','#ffae7a']
const text=(s,level)=>[s.serviceName,s.t.name,s.name][level]
const key=(s,level)=>level===0?s.serviceName:level===1?s.id:s.index
const current=(path,i)=>path.steps[Math.min(i,path.steps.length-1)]
const result=path=>path.steps.at(-1).title
const selected=(a,b)=>a===b?'selected':''

function stations(path,step,level){
  const at=current(path,step),out=[]
  for(const offset of [-1,0,1]){
    let pos=at.index
    if(offset)while(path.steps[pos]&&key(path.steps[pos],level)===key(at,level))pos+=offset
    const s=path.steps[pos]
    if(!s)continue
    out.push({offset,index:pos,source:'source:'+s.t.file+':'+s.line,title:text(s,level),
      subtitle:level===0?s.t.name:level===1?s.name:s.t.name})
  }
  return out
}

function patternEvents(path){
  const found=new Set(),events=[]
  for(const s of path.steps){
    if(!['start','call','remote','async','message'].includes(s.kind))continue
    for(const r of s.roles){
      const key=r.pattern.id+'-'+r.index
      if(found.has(key))continue
      found.add(key)
      events.push({s,r})
    }
  }
  return events
}

// Obraz stanu jest hipotezą. Śledzimy rozpoznane role i nazwę typu z wyrażenia new.
function states(path){
  const saved=new Map(),values=new Map()
  let note=''
  return path.steps.map(s=>{
    if(s.kind!=='call')return note
    for(const {pattern,index} of s.roles){
      const owner=pattern.t.id
      if(pattern.kind==='Memento'){
        if(index===0){saved.set(owner,values.get(owner));note='Zapisano migawkę'}
        if(index===2){
          values.set(owner,saved.get(owner))
          note='Przywrócono migawkę'+(values.get(owner)?' · '+values.get(owner):'')
        }
      }
      if(pattern.kind==='State'){
        if(index===2&&!values.has(owner)){
          values.set(owner,s.t.name)
          if(saved.has(owner)&&!saved.get(owner))saved.set(owner,s.t.name)
          note='Stan · '+s.t.name
        }
        if(s.created&&pattern.slots[2].items.some(item=>item.t.name===s.created)){
          values.set(owner,s.created)
          note='Stan · '+s.created
        }
      }
    }
    return note
  })
}

function animation(s,role){
  const {pattern:p,slot,index}=role
  const kind=p.kind
  const variant=kind==='Memento'?(index===2?'restore':'save'):
    ({Adapter:'convert',Observer:'notify',State:'change',Strategy:'choose',Facade:'notify',Mediator:'notify'})[kind]||'chain'
  const example=kind==='Adapter'&&s.value?s.value:kind==='State'&&s.created?'new '+s.created+'()':slot.description
  const names=p.slots.map((part,k)=>{
    const target=part.items.find(item=>item.t.id===s.id)||part.items[0]
    const title=target?.t.name||part.title
    return `<span class="${index===k?'me-primary':''}" title="${esc(part.description)}">
      ${icon(part.glyph,18)}<small>${esc(part.title)}</small><b>${esc(title)}</b></span>`
  })
  return `<div class="me-pattern" data-motion="${variant}">
    <div>${btn('pOpen:'+p.id,'puzzle','Otwórz diagram wzorca','',esc(kind))}<small>Pewność ${esc(p.confidence.label)}</small>
      <button data-repeat aria-label="Powtórz animację">${icon('refresh-cw',14)}</button></div>
    <div class="me-parts">${names.join('')}<i></i></div>
    <p>${esc(example)}</p></div>`
}

export function machine({body,state,path,trace,seek,stop,project}){
  const options=alternatives(path)
  state.level??=0
  state.angle??=.14
  state.tilt??=.48
  state.option??=options.length?options.indexOf(options.reduce((a,b)=>a.score>=b.score?a:b)):-1
  if(!options[state.option])state.option=-1
  let pair,events,snapshots,lane=0,active,drag
  const menus=new WeakMap()
  body.innerHTML=`<div class="me-console"><div class="me-toolbar">
    <div class="me-levels">${levels.map((name,i)=>`<button data-level="${i}">${name}</button>`).join('')}</div>
    <span class="spacer"></span><button data-camera title="Przywróć ustawienie kamery" aria-label="Przywróć ustawienie kamery">${icon('focus')}</button>
    <select aria-label="Wzorce na trasie" class="me-jump"></select></div>
    <div class="me-choice"><label for="me-branch">Porównaj</label>
      <select id="me-branch" ${options.length?'':'disabled'}><option value="-1">${options.length?'Jedna ścieżka':'Brak rozgałęzień w indeksie'}</option>
      ${options.map((o,i)=>`<option value="${i}" ${selected(i,state.option)}>${esc(o.label)}</option>`).join('')}</select>
      <button class="me-split">${icon('git-fork',14)} Do podziału</button></div>
    <div class="me-deck"></div><div class="me-outcomes"></div>
    </div><aside class="sc-side me-panel"></aside>`
  const q=sel=>body.querySelector(sel),deck=q('.me-deck'),side=q('.sc-side')
  const branch=q('#me-branch'),jump=q('.me-jump')
  function configure(){
    const option=options[state.option]
    pair=comparison(path,option,trace)
    snapshots=[states(path),pair.b?states(pair.b):[]]
    const first=patternEvents(path).map(e=>({...e,lane:0}))
    const second=pair.b?patternEvents(pair.b).filter(e=>e.s.index>=pair.split).map(e=>({...e,lane:1})):[]
    events=[...first,...second]
    jump.innerHTML=`<option value="">${events.length?'Wzorce na trasie':'Brak wzorców na trasie'}</option>`+
      events.map(({s,r,lane},i)=>`<option value="${i}">${'AB'[lane]} · ${s.index+1} · ${esc(r.pattern.kind+' — '+r.slot.title+' · '+s.t.name)}</option>`).join('')
    jump.disabled=!events.length
    q('.me-split').disabled=!pair.b
    branch.title=option?.label||''
    function outcome(k){
      if(!option)return 'Przebieg'
      const arm=k?option.k:option.choice.selected
      const translation=option.translated
      return translation?'Kod '+translation.values[translation.arms.indexOf(arm)]:
        'Wybór · '+option.choice.options[arm]
    }
    q('.me-outcomes').innerHTML=[path,pair.b].map((p,k)=>p?
      `<button data-end="${k}" style="--ink:${inks[k]}" title="Przejdź do wyniku">
        <b>${'AB'[k]}</b><span class="truncate">${esc(outcome(k))}</span>
        ${icon('arrow-right',14)}<strong>${esc(result(p))}</strong></button>`:'').join('')
  }
  function world(p,k,split){
    return assembly(stations(p,state.step,state.level),state.level,state.angle,state.tilt,inks[k],k,split)
  }
  function stage(i){
    const split=i>=pair.split
    deck.classList.toggle('me-double',split)
    deck.innerHTML=[path,split?pair.b:null].map((p,k)=>{
      if(!p)return ''
      const s=current(p,i)
      const badge=split?'AB'[k]:pair.b?'A + B':'A'
      const what=s.kind==='start'||s.kind==='finish'?s.title:s.kind==='decision'?s.choice.title:s.t.name+'.'+s.name
      const translated=options[state.option]?.translated
      const answer=s.choice?' → '+s.choice.options[s.choice.selected]+(translated&&s.choice.key===translated.decision.choice.key?' · '+translated.values[s.choice.selected]:''):''
      return `<div class="me-lane" style="--ink:${inks[k]}">
        <div class="me-now"><button data-lane="${k}" aria-pressed="${lane===k}" title="${esc(what+answer)}">
          <b>${badge}</b><span class="truncate">${esc(what)}</span>${esc(answer)}</button>
          <div class="me-state truncate">${esc(snapshots[k][s.index]||'')}</div></div>
        ${world(p,k,split)}</div>`
    }).join('')
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    deck.querySelectorAll('svg').forEach((svg,k)=>{
      if(reduced||i>=(k?pair.b:path).steps.length||drag){svg.setCurrentTime(2);svg.pauseAnimations()}
    })
  }
  function details(i){
    const p=lane?pair.b:path,s=current(p,i)
    const role=s.roles.find(r=>r.pattern.id===active?.pattern.id&&r.index===active.index)||s.roles[0]
    const caption=pair.b&&i<pair.split?'Wspólny przebieg':lane?'Przebieg B':'Przebieg A'
    const note=state.level===0?'Kliknij serwis, aby zobaczyć klasy.':state.level===1?'Kliknij klasę, aby zobaczyć metody.':'Kliknij metodę, aby otworzyć kod.'
    side.innerHTML=`<div class="me-hint">${caption} · ${s.index+1} / ${p.steps.length}<p>${note} Przeciągnij, aby obrócić widok.</p></div>
      ${role?animation(s,role):''}${stepInfo(s)}
      <h3>Przejdź do kroku</h3><div class="me-steps"></div>
      ${pair.b?`<h3>Warunek porównania</h3><div class="me-test">${esc(options[state.option].choice.title)}</div>
        ${code(project.types[options[state.option].choice.id],options[state.option].choice.line,'Warunek')}`:''}`
    side.scrollTop=0
    if(!menus.has(p)){
      const menu=document.createElement('select')
      menu.className='me-seek'
      menu.setAttribute('aria-label','Przejdź do kroku')
      menu.innerHTML=p.steps.map(row=>
        `<option value="${row.index}">${row.index+1} · ${esc(row.t.name+'.'+row.name+(row.choice?' · '+row.title:''))}</option>`).join('')
      menu.onchange=()=>seek(+menu.value)
      menus.set(p,menu)
    }
    const menu=menus.get(p)
    menu.value=s.index
    q('.me-steps').append(menu)
    active=null
  }
  function draw(i){
    if(i<pair.split)lane=0
    for(const b of body.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',+b.dataset.level===state.level)
    q('.me-split').dataset.step=pair.split
    stage(i)
    details(i)
  }
  branch.onchange=()=>{
    stop()
    state.option=+branch.value
    configure()
    seek(pair.b?pair.split:state.step)
  }
  jump.onchange=()=>{
    const chosen=events[jump.value]
    if(!chosen)return
    active=chosen.r
    lane=chosen.lane
    seek(chosen.s.index)
    jump.value=''
  }
  function enter(target){
    const [k,i]=target.dataset.station.split('-').map(Number)
    lane=k
    if(state.level===2)stop()
    else{
      state.level++
      seek(i)
      dive()
    }
  }
  function dive(){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    for(const svg of deck.querySelectorAll('svg'))svg.animate([{transform:'scale(.64)',opacity:.32},{transform:'scale(1)',opacity:1}],{duration:420,easing:'ease-out'})
  }
  body.onclick=e=>{
    const station=e.target.closest('[data-station]')
    if(station)return enter(station)
    const b=e.target.closest('button')
    if(!b)return
    const d=b.dataset
    if(d.level){state.level=+d.level;seek(state.step);dive()}
    if(d.lane){lane=+d.lane;seek(state.step)}
    if(d.end){lane=+d.end;seek((lane?pair.b:path).steps.length-1)}
    if('camera' in d){state.angle=.14;state.tilt=.48;stage(state.step)}
    if('repeat' in d){stop();for(const a of q('.me-pattern').getAnimations({subtree:true})){a.cancel();a.play()}}
  }
  deck.onkeydown=e=>{
    if(e.target.dataset.station&&['Enter',' '].includes(e.key)){
      e.preventDefault()
      e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))
    }
  }
  deck.onpointerdown=e=>{
    if(e.button===0&&!e.target.closest('button'))drag={x:e.clientX,y:e.clientY,a:state.angle,t:state.tilt}
  }
  deck.onpointermove=e=>{
    if(!drag||!e.buttons)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.abs(dx)+Math.abs(dy)<5)return
    deck.setPointerCapture(e.pointerId)
    stop()
    state.angle=Math.max(-.4,Math.min(.4,drag.a+dx/220))
    state.tilt=Math.max(.22,Math.min(.77,drag.t+dy/240))
    stage(state.step)
  }
  deck.onpointerup=deck.onpointercancel=()=>{drag=null}
  configure()
  return {get length(){return pair.length},draw}
}
