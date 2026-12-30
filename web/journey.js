import {$,esc,icon,btn,role} from './ui.js'
import {businessPath,notes} from './business.js'
import {integration} from './technology.js'
import {triggerTitle} from './starts.js'
import {scenarios} from './scenario.js'
import {sceneViewer} from './scenes.js'

const colors=['#58dfc2','#80b5ff','#b599ff','#f9b666','#fa96c6','#7dd9ee','#a7d879','#fb967b']
const color=i=>colors[i]||colors[i%colors.length]||'#b7c8e1'
const verb=v=>`<span class="verb ${esc(v)}">${esc(v==='DELETE'?'DEL':v)}</span>`
const source=(t,line)=>'source:'+t.file+':'+line
const signature=(t,m)=>t.name+'.'+m.name+'()'
const count=n=>n+' '+(n===1?'krok':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'kroki':'kroków')
const titles={'200':'OK','201':'Created','202':'Accepted','204':'No Content','206':'Partial Content'}
const status=r=>r?.status?'HTTP '+r.status+(titles[r.status]?' '+titles[r.status]:''):r?.failed?'Brak poprawnego zwrotu':'Status zależny od kodu'
const bodyType=r=>!r.type||r.type==='void'||r.type==='Void'?'Bez treści':r.type
const classify=(t,m)=>{
  const s=m?.name||''
  if(/^(validate|assert|verify|require|check|isValid)/i.test(s))return ['Walidacja','circle-check','#b099ff']
  if(/^(authenticate|authorize|login|grant|sign|encode|decode)/i.test(s))return ['Autoryzacja','key-round','#c3a2ff']
  if(/^(save|update|store|persist|patch|put|insert|write|upsert|delete)/i.test(s))return ['Zapis','database','#ffb56b']
  if(/^(get|fetch|retrieve|read|load|find|search|list|lookup)/i.test(s))return ['Odczyt','database','#81b6ff']
  if(/^(send|post|publish|notify|emit)/i.test(s))return ['Wysyłka','send','#f599c4']
  if(/^(create|build|make|register)/i.test(s))return ['Tworzenie','box','#58dfc2']
  if(/^(resolve|select|choose|determine)/i.test(s))return ['Wybór','git-fork','#c2adff']
  if(/^(convert|transform|map|to[A-Z]|parse|format)/.test(s))return ['Przekształcenie','shuffle','#99c8fd']
  return [role(t)[0],role(t)[1],role(t)[2]]
}
function strip(text){return text?.replace(/\.$/,'').replace(/\s+/g,' ').trim()||''}

export function journeyView(project,network,dialog){
  const engine=scenarios(project,network)
  const viewer=sceneViewer(project,network.endpoints,engine)
  const {types}=project
  const states=new Map()
  const forks=[]
  let index,endpoint,model,prefs,shown,reader,rail
  const stateFor=id=>{
    if(!states.has(id))states.set(id,{picks:new Map(),otherPicks:new Map(),all:false,tab:'outline',mobile:false})
    return states.get(id)
  }
  function describe(row,position){
    const t=types[row.id],m=t.methods[row.mi]
    const normal=signature(t,m)
    const result={...row,act:source(t,row.line),headline:'',sub:normal,tip:'Otwórz kod · L'+row.line}
    let label,glyph,tint
    switch(row.kind){
      case 'start':
        if(endpoint.group){
          label=endpoint.caption;glyph=endpoint.glyph;tint=endpoint.tint
          const raw=endpoint.label+(endpoint.detail?' · '+endpoint.detail:'')
          result.headline=prefs.all?raw:triggerTitle(endpoint)
          result.tip=raw+' · L'+endpoint.line
          break
        }
        label='Żądanie HTTP';glyph='log-in';tint='#54dfc4'
        result.headline=strip(model.plan.summary)||endpoint.path
        result.sub=normal
        break
      case 'finish':
        if(endpoint.group){
          label='Koniec przebiegu';glyph='circle-check';tint='#7fdeaa'
          result.headline=model.truncated?'Przekroczono limit analizy':model.result.failed?'Przerwano zadanie':
            endpoint.group==='schedule'?'Koniec pojedynczego wykonania':'Zakończenie zadania'
          if(endpoint.body&&!model.steps.length)result.note='Nie ustalono dalszych wywołań'
          break
        }
        label='Odpowiedź HTTP';glyph='circle-check';tint='#7fdeaa'
        result.headline=model.truncated?'Przekroczono limit analizy':status(model.result)
        result.sub=model.truncated||model.result.failed?'Sprawdź warunki scenariusza':bodyType(model.result)
        if(model.result.implicit)result.note='Domyślny status Spring MVC'
        break
      case 'remote':
      case 'message':{
        const event=row.kind==='message'
        label=event?'Publikacja · '+row.link.protocol:'Wywołanie HTTP'
        glyph=event?'radio':'arrow-up-right';tint='#ffc075'
        result.headline=event?row.link.route:row.target||'Nieustalony serwis'
        result.sub=event?(row.target?'Odbiorca · '+row.target:normal):row.link.route==='HTTP …'?normal:row.link.route
        result.note=event?'Poza odpowiedzią':row.link.inferred?'Dopasowanie pośrednie':''
        result.act='sysLink:'+row.link.id
        result.tip='Pokaż obie strony połączenia'
        break
      }
      case 'reply':
        label='Powrót HTTP';glyph='arrow-down-right';tint='#ffc075'
        result.headline=status(row.result)+' → '+row.target
        result.sub=row.result.failed?'Sprawdź warunki scenariusza':bodyType(row.result)
        break
      case 'async':
        label='Asynchronicznie';glyph='zap';tint='#f296c4'
        result.headline=row.summary||row.title;result.sub=row.summary?row.title:'Uruchomienie poza głównym przebiegiem'
        break
      case 'cycle':
        label='Powtórne wejście';glyph='refresh-cw';tint='#ffbb69'
        result.headline=row.title;result.sub='Cykl · zatrzymano rozwijanie tej gałęzi'
        break
      case 'statement':
        label='Instrukcja';glyph='code';tint='#9faec3'
        result.headline=row.title
        break
      case 'rules':
        label='Reguły w pętli';glyph='check-check';tint='#b099ff'
        result.headline='Sprawdzenie elementu · '+row.checks.length+' '+(row.checks.length<5?'warunki':'warunków')
        result.sub=row.loop;result.act='sysChecks:'+position
        result.tip='Pokaż warunki i przejdź do ich źródeł'
        break
      case 'decision':
        label=({switch:'Switch',catch:'Try / catch',logic:'Warunek logiczny'})[row.op.kind]||'Warunek'
        glyph='git-fork';tint='#c4acff'
        result.headline=row.choice.title;result.sub=row.choice.options[row.choice.selected]
        break
      case 'external':
        ;[label,glyph,tint]=classify(t,{name:row.title.split('.').at(-1)})
        result.headline=row.title;result.sub=normal;result.note='Miejsce wywołania'
        break
      default:{
        ;[label,glyph,tint]=classify(t,m)
        const prose=strip(row.summary)
        const short=prose.length>108?prose.split(/(?: — |; |\. |: )/)[0]:prose
        result.headline=short&&short.length<=118?short:m.name+'()'
        result.sub=short&&short.length<=118?normal:t.name+(m.returns&&m.returns!=='void'?' → '+m.returns:'')
        result.tip=(prose?prose+'\n':'')+normal+' · L'+row.line
      }
    }
    const tech=integration(row,t)
    if(tech&&['external','call'].includes(row.kind)){
      result.tech=tech
      tint=tech.color;glyph=tech.glyph
    }
    if(row.caption){
      label='Integracja'
      const prose=strip(row.summary)
      result.headline=prose&&prose.length<106?prose:row.caption
      result.sub=row.kind==='external'?row.title:normal
      result.tip=row.caption+' · '+result.sub+' · L'+row.line
    }
    return {...result,label,glyph,tint,serviceName:engine.name(row.id),accent:color(row.service)}
  }
  function hint(arm){
    const end=arm.body.at(-1)
    if(!end)return 'Dalej'
    if(end.kind==='fail')return 'Wyjątek'
    if(end.kind==='skip')return 'Pomiń element'
    if(end.kind==='break')return 'Przerwij'
    if(end.kind==='return')return /^\d{3}$/.test(end.text)?'HTTP '+end.text:'Zwrot'
    return ''
  }
  function branch(s,picks,nested){
    const {choice,op}=s,t=types[s.id]
    const ref=forks.push({s,picks})-1
    const option=nested?-1:model.choices.indexOf(choice)
    const active=choice.selected===choice.preferred
    const caption=nested?'Dalej':active?'Ścieżka sukcesu':'Wybrany wariant'
    const main=`<span>${icon('arrow-down',15)} ${esc(s.sub)}</span><small>· ${caption}</small>`
    const links=op.arms.map((arm,k)=>{
      if(k===choice.selected||s.allowed&&!s.allowed.includes(k))return ''
      const id='alt-'+ref+'-'+k
      const happy=k===choice.preferred&&!nested
      const info=happy?'Ścieżka sukcesu':op.kind==='catch'?'':hint(arm)
      return `<div class="j-arm">
        <button data-act="sysAlt:${ref}:${k}" class="j-alt${happy?' happy':''}" aria-expanded="false" aria-controls="${id}">
          ${icon('chevron-right',14)}<span>${esc(arm.label)}${info?'<small> · '+esc(info)+'</small>':''}</span></button>
        <div id="${id}" class="j-detour" hidden></div></div>`
    }).join('')
    const code=op.kind==='catch'?t.methods[s.mi].name+'()':s.headline
    return `<section class="j-fork ${active?'':'custom'}">
      <button class="j-test" data-act="${source(t,s.line)}" title="${esc(signature(t,t.methods[s.mi]))} · L${s.line}">
        <span class="j-diamond">${icon('git-fork',17)}</span>
        <span class="j-predicate"><small>${s.label} · <span class="j-owner">${esc(t.name)}</span></small><code>${esc(code)}</code></span>
        <span class="j-at">${icon('code-xml',14)} L${s.line}</span></button>
      <div class="j-split">
        <div class="j-lane">
          ${option<0?`<div class="j-taken">${main}</div>`:`<button class="j-taken" data-act="sysDecision:${option}" title="Zmień wybór w panelu Warianty">${main}</button>`}
        </div><span class="j-elbow"></span>
        <div class="j-other">${links}</div>
      </div></section>`
  }
  function altStep(row,picks){
    const s=describe(row)
    if(s.kind==='decision')return branch(s,picks,true)
    const link=s.kind==='rules'?source(types[s.id],s.line):s.act
    const sub=s.kind==='call'&&!s.summary?types[s.id].name:s.sub
    return `<button class="j-alt-step" data-act="${link}" title="${esc(s.tip)}" style="--step:${s.tint}">
      ${icon(s.glyph,15)}<span>${esc(s.headline)}<small>${esc(sub)}</small></span><small>L${s.line}</small></button>`
  }
  function alternative(row,picks,arm){
    const alt=engine.preview(endpoint,picks,row,arm)
    const end=alt.exit
    const t=types[end?.id??row.id]
    let text='Powrót do wspólnego przebiegu',glyph='git-merge',detail=''
    if(alt.truncated){
      text='Przekroczono limit analizy';glyph='triangle-alert'
    }else if(end){
      if(end.failed){text='Rzucenie wyjątku'+(end.status?' · HTTP '+end.status:'');glyph='triangle-alert'}
      else if(end.skip){text='Następna iteracja';glyph='refresh-cw'}
      else if(end.break){text='Wyjście z pętli';glyph='arrow-right'}
      else {text=end.status?status(end):'Powrót z '+t.methods[row.mi].name+'()';glyph='arrow-down-right'}
      detail=end.value||''
    }else if(!alt.steps.length) {
      text='Dalszy przebieg bez dodatkowych wywołań'
    }
    const visible=prefs.all?alt.steps:businessPath(types,alt.steps,null,alt.offset)
    const body=visible.map(step=>altStep(step,alt.picks)).join('')
    const pos=end?.line||row.line
    return body+`<button class="j-alt-step j-alt-end ${end?.failed||Number(end?.status)>=400?'error':''}" data-act="${source(t,pos)}" title="Zobacz kod · L${pos}">
      ${icon(glyph,15)}<span>${esc(text)}${detail?'<small>'+esc(detail)+'</small>':''}</span><small>L${pos}</small></button>`
  }
  function toggleBranch(id,arm){
    const {s,picks}=forks[id]
    const panel=$('#alt-'+id+'-'+arm)
    const button=panel.previousElementSibling
    if(!panel.childElementCount)panel.innerHTML=alternative(s,picks,arm)
    panel.hidden=!panel.hidden
    button.setAttribute('aria-expanded',String(!panel.hidden))
    const fold=reader.querySelector('[data-act="sysFold"]')
    fold.hidden=!reader.querySelector('.j-step > .j-fork > .j-split > .j-other > .j-arm > .j-alt[aria-expanded="true"]')
    if(!panel.hidden){
      const offset=button.getBoundingClientRect().top-reader.getBoundingClientRect().top
      if(offset>reader.clientHeight*.65)reader.scrollTop+=offset-120
    }
    updateOutline()
  }
  function annotations(s,i){
    if(!s.notes?.size)return ''
    return `<div class="j-flags">${[...s.notes].sort(([a],[b])=>a-b).map(([k,items])=>{
      const [label,glyph,color]=notes[k]
      return `<button class="j-flag" style="--ink:${color}" data-act="sysHints:${i}:${k}"
        aria-label="${esc(label)} · ${items.size}. Pokaż miejsca w kodzie">${icon(glyph,15)}</button>`
    }).join('')}</div>`
  }
  function annotationContent(i,k,full){
    const items=[...shown[i].notes.get(k).values()]
    const lines=items.slice(0,full?items.length:2).map(item=>{
      const t=types[item.id]
      const text=`<small>${esc(t.name)} · L${item.line}</small><code>${esc(item.text)}</code>`
      return full?`<button class="j-evidence" data-act="${source(t,item.line)}">${text}</button>`:`<div>${text}</div>`
    }).join('')
    const description=`<p>${esc(notes[k][3])}</p>`
    return full?description+lines:`<strong>${esc(notes[k][0])} · ${items.length}</strong>${description}${lines}<span>Kliknij, aby zobaczyć ${items.length>2?'wszystkie miejsca w kodzie':'źródła'}</span>`
  }
  function bindHints(){
    const pop=$('.j-tooltip')
    const hide=()=>{pop.hidden=true}
    const enter=e=>{
      const button=e.target.closest('.j-flag')
      if(!button||button.contains(e.relatedTarget))return
      const [,i,k]=button.dataset.act.split(':').map(Number)
      pop.innerHTML=annotationContent(i,k,false)
      pop.hidden=false
      const b=button.getBoundingClientRect()
      pop.style.left=Math.max(8,Math.min(innerWidth-pop.offsetWidth-8,b.right-pop.offsetWidth))+'px'
      const top=b.bottom+8
      pop.style.top=(top+pop.offsetHeight<=innerHeight-8?top:Math.max(8,b.top-pop.offsetHeight-8))+'px'
    }
    reader.addEventListener('focusin',enter)
    reader.onpointerover=enter
    reader.onpointerout=e=>{
      const button=e.target.closest('.j-flag')
      if(button&&!button.contains(e.relatedTarget))hide()
    }
    reader.addEventListener('focusout',reader.onpointerout)
    reader.onscroll=()=>{hide();updateOutline()}
  }
  function card(s,i){
    const special=s.kind==='start'||s.kind==='finish'
    const hint=s.loop?'<span class="j-note" title="'+esc(s.loop)+'">'+icon('refresh-cw',12)+'1 iteracja</span>':s.note?'<span class="j-note">'+esc(s.note)+'</span>':''
    const number=special?icon(s.kind==='start'?'play':'check',14):String(i).padStart(2,'0')
    const visibleService=i===0||shown[i-1].service!==s.service||special||s.kind==='remote'||s.kind==='reply'
    const stepHeader=`<span class="j-label">${esc(s.label)}</span>${s.tech?'<span class="j-brand">'+esc(s.tech.name)+'</span>':''}${visibleService?'<span class="j-service">'+esc(s.serviceName)+'</span>':''}${hint}`
    const route=s.kind==='start'&&!endpoint.group?`<span class="j-path">${verb(endpoint.verb)} <code>${esc(endpoint.path)}</code></span>`:''
    if(s.kind==='decision')return `<li class="j-step j-decision" id="step-${i}" data-index="${i}" style="--j:${s.tint}">
      <button class="j-number" data-act="sysStep:${i}" title="Krok ${i}">${number}</button>
      ${branch(s,prefs.picks,false)}
      <span class="j-connector">${icon('chevron-down',15)}</span></li>`
    const title=route+(route&&s.headline===endpoint.path?'':`<span class="j-main">${esc(s.headline)}</span>`)+`<code>${esc(s.sub)}</code>`
    const input=s.kind==='start'&&!endpoint.group&&model.plan.input?`<span class="j-input">Treść żądania <code>${esc(model.plan.input)}</code></span>`:''
    return `<li class="j-step j-${s.kind} ${s.business?'':'j-muted'}" style="--j:${s.tint};--svc:${s.accent}" id="step-${i}" data-index="${i}">
      <button class="j-number" data-act="sysStep:${i}" title="${esc(s.label)}">${number}</button>
      <article><button class="j-action" data-act="${s.act}" title="${esc(s.tip)}">
        <span class="j-icon">${icon(s.glyph,19)}</span>
        <span class="j-text"><span class="j-labels">${stepHeader}</span>${title}${input}</span></button>
        ${annotations(s,i)}<div class="j-code">
          ${s.caller!=null?btn(source(types[s.caller],s.callLine),'arrow-up-left','Miejsce wywołania · '+types[s.caller].name+' · L'+s.callLine,'j-caller'):''}
          ${btn(source(types[s.id],s.line),'code-xml','Zobacz źródło · L'+s.line,'j-line','L'+s.line)}
        </div></article>
      ${s.kind!=='finish'?'<span class="j-connector">'+icon('chevron-down',15)+'</span>':''}</li>`
  }
  function drawHeader(){
    const ctx=$('#context')
    for(const child of [...ctx.children])if(!child.classList.contains('history'))child.remove()
    ctx.insertAdjacentHTML('beforeend',`<button class="endpoint-label" data-act="sysChoose" title="Wybierz przepływ">${endpoint.group?icon(endpoint.glyph):verb(endpoint.verb)}<span class="truncate">${esc(endpoint.path)}</span>${icon('chevron-down',14)}</button>
      <span class="spacer"></span><div class="segments journey-toggle">
      ${btn('sysLogic','layers','Pokaż logikę biznesową',!prefs.all?'checked':'','Logika biznesowa')}
      ${btn('sysTechnical','list-tree','Pokaż wszystkie rozpoznane kroki i warunki',prefs.all?'checked':'','Szczegóły')}</div>
      ${btn('sysScenes','shapes','Wizualizacje przepływu','outline scene-open','Wizualizacje')}
      ${btn('sysRail','panel-right','Przebieg i wybór wariantów','outline mobile-rail')}`)
  }
  function drawRail(){
    const choices=prefs.tab==='options'
    rail.classList.toggle('open',prefs.mobile)
    const sections=`<div class="j-rail-tabs">
      ${btn('sysOutline','','Przebieg procedury',choices?'':'tab-on','Przebieg')}
      ${btn('sysOptions','','Zmień założenia ścieżki',choices?'tab-on':'','Warianty <small>'+model.choices.length+'</small>')}
      ${btn('sysRail','x','Ukryj panel','mobile-rail')}</div>`
    let body=''
    if(!choices){
      const summary=shown.map((r,i)=>{
        const title=r.kind==='decision'?r.sub+' · '+r.headline:['start','finish','remote','reply','message','async','cycle','rules','statement'].includes(r.kind)?
          (r.kind==='start'?r.label:r.kind==='finish'?r.headline:r.kind==='remote'?'HTTP → '+r.headline:r.kind==='reply'?'Powrót do '+r.target:r.headline)
          :!prefs.all?r.headline:r.kind==='external'?r.title:types[r.id].methods[r.mi].name+'()'
        return `<button class="j-short" data-act="sysStep:${i}" style="--j:${r.tint}" title="${esc(r.headline+' · '+r.sub)}">
          <span>${icon(r.glyph,14)}</span><span class="truncate">${esc(title)}</span></button>`
      }).join('')
      body=`<div class="j-outline">${summary}</div>`
    }else{
      const changed=model.choices.filter(c=>c.selected!==c.preferred).length
      body=`<div class="j-options"><div class="j-explain">${model.choices.length?'Zmień warunek lub implementację. Diagram pokaże wynik dla wybranego wariantu.':'Nie znaleziono alternatywnych ścieżek sukcesu.'}</div>
        ${changed?btn('sysReset','refresh-cw','Przywróć domyślną ścieżkę','outline','Przywróć domyślne') : ''}
        ${model.choices.map((c,i)=>{
          const type=types[c.id]
          return `<div class="j-option ${c.selected!==c.preferred?'different':''}" id="option-${i}">
            <button data-act="${source(type,c.line)}" title="Zobacz warunek w kodzie"><span class="truncate">${esc(type.name)}</span> · L${c.line}</button>
            <label for="choice-${i}">${esc(c.title)}</label>
            <select id="choice-${i}" data-choice="${i}" title="${esc(c.options[c.selected])}">${c.options.map((s,k)=>c.allowed&&!c.allowed.includes(k)?'':`<option value="${k}" ${k===c.selected?'selected':''}>${esc(s)}${k===c.preferred?' · domyślnie':''}</option>`).join('')}</select>
          </div>`
        }).join('')}</div>`
    }
    rail.innerHTML=sections+'<div class="j-rail-content">'+body+'</div>'
    rail.onchange=event=>{
      const c=model.choices[event.target.dataset.choice]
      if(!c)return
      const value=Number(event.target.value)
      if(value===c.preferred)prefs.picks.delete(c.key)
      else prefs.picks.set(c.key,value)
      const scroll=$('.j-rail-content').scrollTop
      show(index)
      $('.j-rail-content').scrollTop=scroll
    }
    updateOutline()
  }
  let jump=null
  function updateOutline(){
    if(!reader?.isConnected||!rail?.isConnected||prefs.tab!=='outline')return
    const previous=rail.querySelector('.current')
    let lo=0,hi=shown.length-1
    while(lo<hi){
      const middle=Math.ceil((lo+hi)/2)
      if($('#step-'+middle).offsetTop<reader.scrollTop+reader.clientHeight*.36)lo=middle
      else hi=middle-1
    }
    if(jump&&Math.abs(jump.top-reader.scrollTop)>1)jump=null
    const active=jump?.id??(reader.scrollTop<2?0:reader.scrollHeight-reader.clientHeight-reader.scrollTop<3?shown.length-1:lo)
    const next=rail.querySelector('[data-act="sysStep:'+active+'"]')
    if(previous===next)return
    previous?.classList.remove('current')
    next?.classList.add('current')
    if(next){
      const scroll=rail.querySelector('.j-rail-content')
      const top=next.getBoundingClientRect().top-scroll.getBoundingClientRect().top
      if(top<0||top>scroll.clientHeight-30)scroll.scrollTop+=top-50
    }
  }
  function show(id){
    jump=null
    forks.length=0
    index=id;endpoint=network.endpoints[id];prefs=stateFor(id)
    if(prefs.scene)return viewer.show(endpoint,prefs)
    model=engine.run(endpoint,prefs.picks)
    const {root,plan,result}=model
    const start={kind:'start',id:root.id,mi:endpoint.method,line:endpoint.group?endpoint.line:plan.line||model.m.line,service:engine.service(root.id),business:true}
    const steps=prefs.all?model.steps:businessPath(types,model.steps,start)
    if(!prefs.all){
      model.choices=steps.filter(s=>s.kind==='decision').map(s=>{
        s.choice.allowed=s.allowed
        return s.choice
      })
    }
    const selected=model.choices.filter(c=>c.selected!==c.preferred).length
    shown=[start,...steps.map((s,i,rows)=>
        s.kind==='call'&&s.summary&&s.summary===rows[i-1]?.summary&&s.id!==rows[i-1].id?{...s,summary:''}:s),
      {kind:'finish',id:result.id??root.id,mi:result.mi??endpoint.method,line:result.line||model.m.end,service:engine.service(result.id??root.id),business:true}].map(describe)
    drawHeader()
    $('#canvas').hidden=true
    const content=$('#content')
    content.hidden=false
    const name=selected?'Własny wariant':model.truncated||result.failed?'Niepełna ścieżka':'Ścieżka sukcesu'
    content.innerHTML=`<div class="journey ${prefs.all?'':'j-simple'}"><div class="j-tooltip" role="tooltip" hidden></div><div class="j-scroll">
      <div class="j-column">
        <div class="j-summary">
          <button data-act="sysOptions" title="Założenia przebiegu">${icon('git-branch',15)} ${name} ${icon('chevron-down',13)}</button>
          <span>${count(shown.length-2)}</span><span class="j-static" title="Przewidywana kolejność na podstawie kodu źródłowego">· Analiza statyczna</span><span class="spacer"></span>
          <button data-act="sysFold" hidden title="Zwiń wszystkie gałęzie">${icon('fold-vertical',14)} Zwiń gałęzie</button>
          ${btn('sysStep:'+(shown.length-1),'arrow-down','Przejdź do końca','j-result',model.truncated?'Niepełna analiza':result.status?'HTTP '+esc(result.status) :endpoint.group?'Koniec':'Odpowiedź')}</div>
        <ol class="j-diagram">${shown.map(card).join('')}</ol>
      </div>
    </div><div class="j-rail"></div></div>`
    reader=$('.j-scroll');rail=$('.j-rail')
    bindHints()
    drawRail()
  }
  function action(act,id,arm){
    if(!prefs)return
    switch(act){
      case 'sysScenes':prefs.scene='machine';return show(index)
      case 'sysDiagram':prefs.scene='';return show(index)
      case 'sysAlt':return toggleBranch(id,arm)
      case 'sysFold':
        reader.querySelectorAll('.j-alt[aria-expanded="true"]').forEach(button=>{
          button.setAttribute('aria-expanded','false')
          document.getElementById(button.getAttribute('aria-controls')).hidden=true
        })
        reader.querySelector('[data-act="sysFold"]').hidden=true
        return
      case 'sysHints':
        $('.j-tooltip').hidden=true
        return dialog(notes[arm][0],annotationContent(id,arm,true))
      case 'sysLogic':case 'sysTechnical':
        if(prefs.all===(act==='sysTechnical'))return
        ;[prefs.picks,prefs.otherPicks]=[prefs.otherPicks,prefs.picks]
        prefs.all=act==='sysTechnical'
        prefs.tab='outline'
        show(index)
        break
      case 'sysStep':{
        const node=$('#step-'+id)
        if(!node)break
        prefs.mobile=false;rail.classList.remove('open')
        reader.scrollTop=node.offsetTop-56
        jump={id,top:reader.scrollTop}
        updateOutline()
        $('.j-step.spotlight')?.classList.remove('spotlight')
        node.classList.add('spotlight')
        break
      }
      case 'sysOptions':case 'sysOutline':case 'sysDecision':
        prefs.tab=act==='sysOutline'?'outline':'options'
        prefs.mobile=true
        drawRail()
        if(act==='sysDecision')$('#choice-'+id)?.focus()
        break
      case 'sysRail':prefs.mobile=!prefs.mobile;drawRail();break
      case 'sysChecks':{
        const {checks,id:typeId,mi}=shown[id]
        const t=types[typeId]
        dialog('Warunki przejścia przez iterację',`<p>${esc(signature(t,t.methods[mi]))} · Oczekiwany wynik każdego warunku dla wybranej ścieżki</p>
          ${checks.map(o=>`<button class="j-check" data-act="${source(t,o.line)}"><b>${o.site?'false':'true'}</b><code>${esc(o.text)}</code><span>L${o.line}</span></button>`).join('')}`)
        break
      }
      case 'sysReset':prefs.picks.clear();show(index);break
    }
  }
  function follow(id){
    if(prefs?.scene&&$('.sc-view')&&!$('#content').hidden)stateFor(id).scene=prefs.scene
  }
  return {show,action,follow}
}
