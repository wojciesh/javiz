import {$,esc,icon,btn} from './ui.js'
import {connections,configTechnologies} from './technology.js'

const format=n=>n.toLocaleString('pl-PL')
const distinct=list=>[...new Set(list)].sort()
const baseName=f=>f.path.split('/').at(-1)
const normalize=s=>s.toLowerCase().replace(/[-_]/g,'').replace(/\[\d+\]/g,'')
const modes=['Ustawienia','Odwołania w Javie','Klasy integracji']
const sourceKinds=['Spring','Consul','Compose','.env','Inne','CI']
const color={Spring:'#9cd87e',Consul:'#f29ec6',Compose:'#86bdf8','.env':'#ffd695',Inne:'#b4bad0',CI:'#c4a4ff'}
const number=(n,title)=>`<small title="${esc(title)}">${format(n)}</small>`
const profileName=e=>e.profile||'Bez profilu'
const label=s=>`<span class="truncate" title="${esc(s)}">${esc(s)}</span>`

export function configurationView(project,tests,hideSidebar){
  const valid=f=>tests||!f.test
  const priority=f=>sourceKinds.indexOf(f.kind)*4+(f.test?2:0)+(/^(application|bootstrap)\./.test(baseName(f))?0:1)
  const files=project.configuration.files.filter(valid).sort((a,b)=>priority(a)-priority(b))
  const {types}=project
  const java=t=>project.files[t.file]
  const entries=[], refs=[], classes=[], techs=new Map()
  function register(d){
    if(!techs.has(d.name))techs.set(d.name,{...d,entries:[],refs:[],classes:[]})
    return techs.get(d.name)
  }
  for(const d of connections(project,tests)){
    for(const item of d.items){
      const row={...item,tech:d.name,file:java(item.t)}
      register(d).classes.push(row)
      classes.push(row)
    }
  }
  for(const b of project.configuration.bindings){
    const t=types[b.type]
    if(!valid(java(t)))continue
    refs.push({...b,t,file:java(t),norm:normalize(b.key)})
  }
  for(const t of types){
    const file=java(t)
    if(!valid(file))continue
    if(t.annotations.includes('Configuration'))refs.push({t,file,key:t.name,kind:'@Configuration',line:t.line})
    for(const m of t.methods)if(m.annotations.includes('Bean'))refs.push({t,file,key:m.name+'()',kind:'@Bean',line:m.line})
  }
  const byModule=new Map()
  for(const r of refs){
    if(!byModule.has(r.file.module))byModule.set(r.file.module,[])
    byModule.get(r.file.module).push(r)
    for(const d of configTechnologies(r.key))register(d).refs.push(r)
  }
  for(const file of files){
    const owner=file.kind==='Consul'?project.network.services.find(s=>s.name===baseName(file).replace(/\.[^.]+$/,'')):null
    const bindings=byModule.get(owner?.module||file.module)||[]
    for(const e of file.entries){
      const key=normalize(e.key)
      const matches=bindings.filter(b=>b.norm&&b.kind!=='@Profile'&&(key===b.norm||
        (b.kind==='@ConfigurationProperties'&&key.startsWith(b.norm+'.'))))
      const row={...e,file,matches}
      entries.push(row)
      for(const d of configTechnologies(e.key,e.value,file.kind))register(d).entries.push(row)
    }
  }
  const all=[entries,refs,classes]
  const technologies=[...techs.values()]
  const modules=distinct([...files,...refs.map(r=>r.file),...classes.map(c=>c.file)].map(f=>f.module))
  const profiles=distinct(entries.map(profileName))
  let module='',profile='',file=null,tech=null,search='',exact=false,mode=entries.length?0:refs.length?1:2,limit=80
  const scoped=f=>!module||module===f.module
  const allowed=e=>scoped(e.file)&&(!profile||profile===profileName(e))&&(!file||file===e.file)
  const available=f=>scoped(f)&&(!profile||f.entries.some(e=>profileName(e)===profile))
  function options(items,value,empty){
    return '<option value="">'+empty+'</option>'+items.map(s=>`<option value="${esc(s)}" ${s===value?'selected':''}>${esc(s)}</option>`).join('')
  }
  function sidebar(){
    const open=new Set([...document.querySelectorAll('.cfg-files details[open]')].map(e=>e.dataset.kind))
    const scroll=$('.cfg-files')?.scrollTop||0
    const list=files.filter(available)
    $('#sidebar').innerHTML=`<div class="pane-title"><strong>Źródła konfiguracji</strong><span class="spacer"></span>
      ${btn('hideTree','panel-left','Ukryj źródła')}</div>
      <div class="cfg-selects">
        <label>Moduł<select id="cfgModule">${options(modules,module,'Wszystkie moduły')}</select></label>
        <label>Profil<select id="cfgProfile">${options(module?distinct(entries.filter(e=>scoped(e.file)).map(profileName)):profiles,profile,'Wszystkie profile')}</select></label>
        ${btn('toggle:tests',tests?'circle-check':'circle-dashed','Pokaż testy',tests?'on':'','Pokaż testy')}
      </div>
      <div class="cfg-files"><button class="cfg-file ${!file?'on':''}" data-act="cfg:all">${icon('files')}Wszystkie pliki${number(list.length,'Pliki')}</button>
      ${sourceKinds.map(kind=>{
        const group=list.filter(f=>f.kind===kind)
        if(!group.length)return ''
        return `<details data-kind="${kind}" ${open.has(kind)||group.includes(file)||(!open.size&&kind===list[0]?.kind)?'open':''}>
          <summary style="--c:${color[kind]}">${icon('chevron-right',14)}${icon(kind==='Spring'?'leaf':kind==='Consul'?'server':'folder')}${kind}${number(group.length,'Pliki')}</summary>
          ${group.map(f=>`<button title="${esc(f.path)}" class="cfg-file ${file===f?'on':''}" data-act="cfg:file:${files.indexOf(f)}">
            ${icon(f.error?'triangle-alert':'file-text',15)}<span>${label(baseName(f))}<small>${esc(f.test?'Test · ':'')}${esc(f.module)}</small></span></button>`).join('')}</details>`
      }).join('')}${list.length?'':'<p class="empty">Brak plików w tym zakresie.</p>'}</div>`
    $('.cfg-files').scrollTop=scroll
    $('#cfgModule').onchange=e=>{module=e.target.value;profile='';resetScope()}
    $('#cfgProfile').onchange=e=>{
      profile=e.target.value
      if(file&&!available(file))file=null
      mode=0;search='';exact=false
      sidebar()
      show()
    }
  }
  function resetScope(){
    exact=false
    file=tech=null
    mode=entries.length?0:refs.length?1:2
    search=''
    sidebar()
    show()
  }
  function show(){
    const cards=technologies.map((t,i)=>{
      const count=t.entries.filter(allowed).length
      const types=t.classes.filter(r=>scoped(r.file)).length
      const refs=t.refs.filter(r=>scoped(r.file)).length
      if(!count&&!types&&!refs&&tech!==t)return ''
      return `<button class="cfg-card ${tech===t?'on':''}" aria-pressed="${tech===t}" data-act="cfg:tech:${i}" style="--c:${t.color}" title="${esc(t.purpose)}">
        <i>${icon(t.glyph,19)}</i><span><b>${esc(t.name)}</b><small>Wpisy ${format(count)} · Typy ${format(types)}</small></span>${icon(tech===t?'check':'chevron-right',15)}</button>`
    }).join('')
    const description=tech?tech.purpose:file?file.path:'Ustawienia z lokalnych plików i ich powiązania z kodem. Wybierz integrację, aby zawęzić wyniki.'
    const title=tech?.name|| (file?baseName(file):'Konfiguracja projektu')
    $('#content').innerHTML=`<div class="cfg-wrap">
      <div class="cfg-heading"><div><h1>${esc(title)}</h1><p>${esc(description)}</p></div>
        ${module||profile||file||tech||exact?btn('cfg:reset','x','Wyczyść filtry','outline','Wyczyść filtry'):''}
      </div>
      ${cards?'<div class="cfg-cards">'+cards+'</div>':''}
      ${file?.error?'<p class="cfg-error">'+esc(file.error)+'</p>':''}
      <div class="cfg-tools"><div id="cfgTabs"></div>
        <label>${icon('search',15)}<input type="search" id="cfgSearch" aria-label="Szukaj w konfiguracji" placeholder="Szukaj klucza, wartości, klasy…" value="${esc(search)}"></label></div>
      <div id="cfgRows"></div>
      </div>`
    $('#cfgSearch').oninput=e=>{search=e.target.value;exact=false;renderRows()}
    $('#cfgRows').addEventListener('toggle',e=>{
      if(e.target.open)e.target.scrollIntoView({block:'nearest'})
    },true)
    renderRows()
    $('#content').scrollTop=0
  }
  function results(){
    const words=search.toLowerCase().trim().split(/\s+/).filter(Boolean)
    const lists=tech?[tech.entries,tech.refs,tech.classes]:all
    return lists.map((items,index)=>items.filter(r=>{
      if(index===0?!allowed(r):!scoped(r.file))return false
      if(!words.length)return true
      if(exact&&index===0)return r.key===search
      const haystack=[r.key,r.value,r.file.module,r.file.path,r.file.kind,r.kind,r.tech,r.name,r.t?.qualified,r.profile,
        ...(r.matches?.map(b=>b.t.name)||[])].join(' ').toLowerCase()
      return words.every(w=>haystack.includes(w))
    }))
  }
  function jump(r){
    const text=r.t.name+' · '+r.line
    return `<button class="cfg-jump" data-act="source:${r.t.file}:${r.line}" title="${esc(r.file.path)} · ${r.line}">${icon('code-xml',15)}${esc(text)}</button>`
  }
  function setting(r){
    const {file:f,matches}=r
    const value=r.masked?'<span class="cfg-mask">'+icon('lock-keyhole',13)+' Ukryto</span>':esc(r.value)||'<em>pusta wartość</em>'
    return `<details class="cfg-entry"><summary class="cfg-row">
      <span class="cfg-key">${icon('chevron-right',14)}${label(r.key)}${matches.length?'<i title="Powiązania w Javie">'+icon('code-xml',14)+matches.length+'</i>':''}</span>
      <code class="truncate">${value}</code><span class="cfg-origin">${label(f.module)}
        <small>${esc(f.test?'Test · ':'')}${esc(f.kind)} · ${esc(profileName(r))}</small></span>
      <span class="cfg-path">${label(baseName(f))}<small>w. ${r.line}</small></span>
      </summary><div class="cfg-inside">
        <b>${esc(r.key)}</b><pre>${value}</pre>
        <div>${icon('file-text',15)}${esc(f.path)} · wiersz ${r.line}</div>
        ${matches.length?matches.map(b=>`<div>${jump(b)} <span>${esc(b.kind)} · ${esc(b.key)}</span></div>`).join(''):
          '<p>Brak dopasowania w kodzie tego modułu. Klucz może obsługiwać sam framework.</p>'}
        <button data-act="cfg:compare:${entries.indexOf(r)}">${icon('layers',15)}Pokaż ten klucz we wszystkich plikach</button>
      </div></details>`
  }
  function javaRow(r){
    return `<div class="cfg-java">
      ${label(r.kind||r.tech)}${label(r.key||r.name)}${label(r.file.module)}${jump(r)}</div>`
  }
  function renderRows(more=false){
    const lists=results(),rows=lists[mode]
    if(!more)limit=80
    $('#cfgTabs').innerHTML=modes.map((name,i)=>`<button class="${i===mode?'on':''}" data-act="cfg:tab:${i}">${name}${number(lists[i].length,name)}</button>`).join('')
    const columns=mode===0?['Klucz','Wartość','Moduł i profil','Plik']:mode===1?['Rodzaj','Klucz lub deklaracja','Moduł','Kod źródłowy']:['Integracja','Rozpoznano po','Moduł','Kod źródłowy']
    const hint=mode===0?(exact&&search?'Porównanie jednego klucza. Zmień tekst, aby wrócić do wyszukiwania.':'Wartości .env, CI i rozpoznane dane poufne są ukryte. Rozwiń klucz, by sprawdzić szczegóły.'):
      'Kod z wybranych modułów. Filtry pliku i profilu dotyczą ustawień. Kliknij klasę, aby otworzyć kod.'
    $('#cfgRows').innerHTML=`<p class="cfg-hint">${icon(mode?'info':'lock-keyhole',13)}${hint}</p>`+(rows.length?
      `<div class="cfg-table"><div class="cfg-cols ${mode?'cfg-java':'cfg-row'}">${columns.map(c=>'<span>'+c+'</span>').join('')}</div>
      ${rows.slice(0,limit).map(mode===0?setting:javaRow).join('')}</div>
      ${rows.length>limit?btn('cfg:more','chevron-down','Pokaż kolejne','outline cfg-more','Pokaż kolejne · pozostało '+format(rows.length-limit)):''}`:
      `<div class="cfg-empty">${icon('file-search',28)}<b>${search?'Brak wyników wyszukiwania':'Brak danych w tym zakresie'}</b>
      ${search||module||file||profile||tech?btn('cfg:reset','x','Wyczyść filtry','outline','Wyczyść filtry i wyszukiwanie'):'<span>Wybierz inny projekt lub włącz pliki testowe.</span>'}</div>`)
  }
  function action(key,i){
    if(key!=='tab'&&key!=='more')exact=false
    switch(key){
      case 'reset':module=profile='';return resetScope()
      case 'all':return resetScope()
      case 'file':
        file=files[i];tech=null;mode=0;search=''
        if(innerWidth<=840)hideSidebar()
        sidebar()
        break
      case 'tech':
        tech=tech===technologies[i]?null:technologies[i]
        search=''
        mode=tech&&!tech.entries.some(allowed)?(tech.classes.some(r=>scoped(r.file))?2:1):0
        break
      case 'compare':
        search=entries[i].key;module=profile='';file=tech=null;exact=true
        sidebar()
        break
      case 'tab':mode=i;return renderRows()
      case 'more':limit+=80;return renderRows(true)
    }
    show()
  }
  return {sidebar,show,action}
}
