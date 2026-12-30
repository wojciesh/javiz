import {$,esc,icon,featKinds} from './ui.js'

const categories=[
  ['http','Endpointy HTTP','globe','#58dfc2'],
  ['schedule',...featKinds.schedule],
  ['thread','Wątki i async','zap','#78bdff'],
  ['event',...featKinds.event],
  ['startup','Uruchomienie','circle-play','#a6dc80']
]
// Wyrażenia konfiguracyjne pozostają widoczne w szczegółach. Wartość domyślna nie jest wartością uruchomieniową.
export function triggerTitle(e){
  const raw=e.label+(e.detail?' · '+e.detail:'')
  if(e.label!=='@Scheduled')return raw
  const cron=e.detail.match(/\bcron\s*=\s*"([^"]+)"/)
  if(cron)return 'Cron · '+cron[1]
  if(/timeUnit/.test(e.detail))return raw
  const timing=e.detail.match(/\bfixed(Rate|Delay)(?:String)?\s*=\s*("[^"]+"|[\d_]+[lL]?)(?:,|$)/)
  if(!timing)return raw
  const value=timing[2].replaceAll('"',''),fallback=value.match(/^\$\{[^:]+:([^}]+)\}$/)
  const amount=(fallback?.[1]||value).replace(/^([\d_]+)[lL]?$/,(_,v)=>v.replaceAll('_','')+' ms')
  const ms=Number(amount.match(/^(\d+) ms$/)?.[1])
  const duration=ms&&ms%60000===0?ms/60000+' min':ms&&ms%1000===0?ms/1000+' s':amount
  return (timing[1]==='Rate'?'Co ':'Po zakończeniu odczekaj ')+duration+(fallback?' (domyślnie)':'')
}

export function flowStarts(project,graph,name){
  const entries=[...graph.endpoints,...project.program.triggers].map((e,id)=>{
    const t=project.types[e.type],path=t.name+'.'+t.methods[e.method].name+'()'
    const [kind,caption,glyph,tint]=categories.find(([key])=>key===(e.group||'http'))
    const service=name(e.type)||project.name
    const text=[service,caption,e.label,e.detail,e.verb,e.path,path].join(' ').toLocaleLowerCase('pl')
    return {path,...e,id,kind,caption,glyph,tint,service,text,signature:path}
  })
  const sections=categories.map(([kind,caption,glyph,tint])=>({
    kind,caption,glyph,tint,items:entries.filter(e=>e.kind===kind)
  })).filter(c=>c.items.length)
  let filter='',scroll=0
  function sidebar(term,current){
    return sections.filter(c=>c.kind!=='http').map(c=>{
      const list=c.items.filter(e=>e.text.includes(term))
      if(!list.length)return ''
      return `<details class="task-branch" style="--c:${c.tint}" ${term||list.some(e=>e.id===current)?'open':''}>
        <summary>${icon(c.glyph,16)}${c.caption}<small>${list.length}</small></summary>
        ${list.map(e=>`<button class="job-entry ${current===e.id?'chosen':''}" data-act="sysEndpoint:${e.id}" title="${esc(e.service+' · '+e.detail)}">
          <span>${esc(e.path)}</span><small>${esc(e.label)} · L${e.line}</small></button>`).join('')}</details>`
    }).join('')
  }
  function row(e){
    const detail=e.group?e.label==='@Scheduled'?triggerTitle(e).replace(/^@Scheduled · /,''):e.detail:e.signature
    const tag=e.group?icon(e.glyph,17):`<span class="verb ${esc(e.verb)}">${esc(e.verb)}</span>`
    const marker=e.group?`<b>${esc(e.label)}</b>`:graph.crosses(e)?icon('arrow-right-left',15):''
    return `<button class="flow-entry" title="${esc(e.group?e.detail:e.signature)}" data-act="sysEndpoint:${e.id}">
      ${tag}<span><strong>${esc(e.path)}</strong><small>${marker} ${esc(detail)}</small></span>
      <span class="flow-location">${esc(e.service)}${e.group?' · L'+e.line:''}</span>${icon('chevron-right',16)}</button>`
  }
  function show(term,cross){
    $('#canvas').hidden=true
    const content=$('#content')
    content.hidden=false
    const groups=sections.map(c=>({...c,items:c.items.filter(e=>e.text.includes(term)&&(!cross||(!e.group&&graph.crosses(e))))}))
    const active=groups.filter(c=>(!filter||c.kind===filter)&&c.items.length)
    const total=groups.reduce((n,c)=>n+c.items.length,0)
    content.innerHTML=`<div class="flow-home"><div>
      <h1>Punkty startowe</h1>
      <p>Wybierz żądanie lub zadanie, aby prześledzić kolejność wywołań.</p>
      <div class="flow-filters">${[{kind:'',caption:'Wszystkie',glyph:'route',tint:'#bfcce0',items:{length:total}},...groups].map((c,i)=>
        `<button data-act="sysFilter:${i}" style="--c:${c.tint}" aria-pressed="${c.kind===filter}">
          ${icon(c.glyph,19)}<strong>${c.items.length}</strong><span>${c.caption}</span></button>`).join('')}</div>
      ${active.map(c=>`<section class="flow-block" style="--c:${c.tint}">
        <h2>${icon(c.glyph,18)}${c.caption} <small>${c.items.length}</small></h2>
        ${(filter?c.items:c.items.slice(0,4)).map(row).join('')}
        ${!filter&&c.items.length>4?`<button class="flow-more" data-act="sysFilter:${groups.indexOf(c)+1}">Pokaż wszystkie (${c.items.length}) ${icon('chevron-right',14)}</button>`:''}</section>`).join('')||
          `<p class="empty">${entries.length?'Brak wyników dla tych filtrów.':'W kodzie produkcyjnym nie wykryto punktów startowych.'}</p>`}
    </div></div>`
    const home=$('.flow-home')
    home.scrollTop=scroll
    home.onscroll=()=>{scroll=home.scrollTop}
  }
  return {entries,sidebar,show,select(i){filter=sections[i-1]?.kind||'';scroll=0}}
}
