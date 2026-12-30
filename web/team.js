import {esc,role,icon} from './ui.js'
import {code,tone,stepInfo} from './scenes.js'

// Portret identyfikuje klasę także wtedy, gdy zmienia się jej rola w rozmowie.
function portrait(t){
  const n=t.id,c=tone(n),hair=['#493654','#553e33','#1d273b','#a05d42'][n%4]
  const skin=['#f5bc91','#d08960','#ffdbb3','#ae7158','#f1a885'][n%5]
  return `<svg class="crew-face" viewBox="0 0 96 96" aria-hidden="true">
    <circle cx="48" cy="48" r="44" fill="${c}" opacity=".13"/>
    <path d="M12 76Q-2 53 9 29M84 76Q98 53 87 29" stroke="${c}" stroke-width="2" fill="none"/>
    <path d="M27 58V36a21 21 0 1 1 42 0v22Z" fill="${hair}"/>
    <path d="M16 79Q18 60 48 60Q78 60 80 79Q48 106 16 79" fill="${c}"/>
    <path d="m32 63 16 23 16-23-16-2Z" fill="#24324a"/>
    <path d="M41 54v10l7 6 7-6V54" fill="${skin}"/>
    <g fill="${skin}"><circle cx="30" cy="43" r="5"/><circle cx="66" cy="43" r="5"/><rect x="30" y="21" width="36" height="40" rx="17"/></g>
    <path d="${n%2?'M27 37Q29 5 56 15Q73 21 67 37L53 25Q44 35 27 37':'M27 34Q25 12 50 14Q68 15 69 36L59 29L44 33L48 28Z'}" fill="${hair}"/>
    ${n%3===1?`<path d="M26 30Q30 10 51 12Q67 14 69 30H22Z" fill="${c}"/><path d="M22 30h47" stroke="#293350" stroke-width="3"/>`:''}
    <g fill="#28273a"><circle cx="40" cy="41" r="2"/><circle cx="56" cy="41" r="2"/></g>
    ${n%3===0?'<g fill="none" stroke="#302a39" stroke-width="2"><circle cx="40" cy="42" r="6"/><circle cx="56" cy="42" r="6"/><path d="M46 41h4"/></g>':''}
    <path d="M44 51q4 4 8 0" fill="none" stroke="#743f3b" stroke-width="1.7" stroke-linecap="round"/>
    <rect x="58" y="74" width="10" height="6" rx="1" fill="#fff"/><path d="M60 77h6" stroke="#313e58"/>
  </svg>`
}
const job={controller:'Przyjmuje żądanie',service:'Koordynuje pracę',repository:'Obsługuje dane',client:'Kontaktuje się z usługą',listener:'Odbiera zdarzenia'}
export function team({body,state,path,seek}){
  const {steps,entry}=path
  const people=new Map()
  for(const s of steps){
    for(const t of [s.t,s.from].filter(Boolean)){
      if(!people.has(t.id))people.set(t.id,{t,actions:[],incoming:new Set(),outgoing:new Set()})
    }
    const person=people.get(s.id)
    person.actions.push(s)
    if(s.from&&s.from.id!==s.id){
      person.incoming.add(s.from)
      people.get(s.from.id).outgoing.add(s.t)
    }
  }
  function title(person){
    const slot=person.actions.flatMap(s=>s.roles).find(r=>r.pattern.t===person.t)?.slot
    return slot?.title||job[person.t.role]||person.actions.find(a=>a.roles.length)?.roles[0].slot.title||role(person.t)[0]
  }
  function actor(t){
    return `<button data-person="${t.id}" class="crew-actor" style="--ink:${tone(t.id)}">${portrait(t)}
      <b>${esc(t.name)}</b><small>${esc(title(people.get(t.id)))}</small></button>`
  }
  body.innerHTML=`<div class="crew-area"><div class="crew-stage"></div>
    <div class="crew-list"><h3>Obsada <span>${people.size}</span></h3><div>
    ${[...people.values()].map(({t})=>actor(t)).join('')}</div></div></div><aside class="sc-side"></aside>`
  const stage=body.querySelector('.crew-stage'),side=body.querySelector('.sc-side')
  function related(label,list){
    if(!list.size)return ''
    return `<h3>${label}</h3><div class="sc-links">${[...list].map(t=>
      `<button class="crew-link" data-person="${t.id}">${esc(t.name)} ${icon('chevron-right',13)}</button>`).join('')}</div>`
  }
  function draw(i){
    const s=steps[i],person=people.get(s.id)
    const sender=s.from?actor(s.from):`<div class="crew-origin">${icon(s.kind==='start'?entry.glyph:s.kind==='decision'?'git-fork':s.kind==='finish'?'circle-check':'activity',32)}
      ${esc(s.kind==='start'?entry.caption:s.kind==='decision'?'Warunek':s.kind==='finish'?'Wynik':'Czynność')}</div>`
    stage.innerHTML=`<div class="crew-talk">${sender}
      <div class="crew-message">${code(s.t,s.line,s.title)}
      <div class="crew-wire ${s.uncertain?'uncertain':''}"><span>${icon('mail',20)}</span></div>
      <small>${esc(s.contract?'przez '+s.contract:s.kind==='async'?'asynchronicznie':s.uncertain?'możliwe połączenie':s.from?'przekazuje zadanie':'')}</small></div>
      ${actor(s.t)}</div><div class="crew-line">${esc(s.summary||s.roles[0]?.slot.description||s.t.name+'.'+s.name)}</div>`
    for(const a of body.querySelectorAll('.crew-actor'))a.setAttribute('aria-pressed',+a.dataset.person===s.id)
    const list=body.querySelector('.crew-list'),chosen=list.querySelector('[aria-pressed=true]')
    const offset=chosen.getBoundingClientRect().top-list.getBoundingClientRect().top
    if(offset<0||offset+chosen.offsetHeight>list.clientHeight)list.scrollTop+=offset-12
    side.innerHTML=stepInfo(s)+related('Przyjmuje od',person.incoming)+related('Zleca',person.outgoing)+
      `<h3>Na tej ścieżce</h3>${person.actions.map(a=>`<div class="crew-task">
        <button data-step="${a.index}" aria-current="${a===s}"><span>${a.index+1}</span>${esc(a.title)}</button>
        ${code(a.t,a.line,'')}</div>`).join('')}`
    side.scrollTop=0
  }
  body.onclick=e=>{
    const button=e.target.closest('[data-person]')
    if(button)seek(people.get(+button.dataset.person).actions[0]?.index??0)
  }
  return {length:steps.length,draw}
}
