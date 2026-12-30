import {$,esc,icon,btn,role,mark,featKinds,featureInfo,linkLabels,methodIcon,isBoiler,highlight} from './ui.js'
import {draw,fit,graphCommand} from './graph.js'
import {systemView} from './system.js'
import {confidence} from './patterns.js'
import {patternView,certaintyBadge} from './pattern-view.js'
import {configurationView} from './configuration.js'

const token=location.hash.slice(1) || sessionStorage.getItem('javiz')
if(token) sessionStorage.setItem('javiz',token)
history.replaceState(null,'',location.pathname)
const modes={
  journey:['Przepływ','route'],
  patterns:['Wzorce','shapes'],
  config:['Konfiguracja','sliders-horizontal'],
  system:['System','network'],
  deps:['Zależności','workflow'], flow:['Wywołania','route'], hierarchy:['Hierarchia','git-fork'],
  architecture:['Architektura','boxes']
}
const prefs={boiler:false,tests:false,values:false,map:true,...JSON.parse(localStorage.getItem('javiz-prefs')||'{}')}
const modal=$('#modal'), popup=$('#popup')
let project,rev,types,files,links,outgoing,incoming,features,patterns,tree,focus,mode,mi,group,side
let past=[],future=[],expanded=new Set(),expandedNodes=new Set(),direction='both',section='',query='',limit=3
let sourceState,noticeTimeout,scrollTree=false,system,atlas,config
const inConfig=()=>mode==='config'&&!section
const inAtlas=()=>mode==='patterns'&&!section&&group!=='catalog'
function patternWorkspace(){
  const revision=rev
  return patternView(project,prefs.tests,{navigate,read:async file=>(await request('source/'+revision+'/'+file)).text()})
}
function prepareSystem(){
  system=systemView(project,{navigate,source,dialog:showDialog,visible:visibleLink,map:()=>prefs.map,
    showSidebar(){ $('#sidebar').hidden=false;tabs() }})
}
const fileOf=t=>files[t.file]
const enabled=t=>prefs.tests||!fileOf(t).test
const methods=t=>t.methods.map((m,i)=>({...m,i})).filter(m=>prefs.boiler||!m.boiler)
const fields=t=>t.fields.filter(f=>prefs.boiler||!f.boiler)
const save=()=>localStorage.setItem('javiz-prefs',JSON.stringify(prefs))
const num=n=>n.toLocaleString('pl-PL')
const kindOf=f=>f.kind==='async'?'thread':f.kind
const nodeName=(t)=>mark(t)+'<span class="truncate">'+esc(t.name)+'</span>'
const sourceAct=(t,line=t.line)=>'source:'+t.file+':'+line
const signature=m=>m.name+'('+m.params+')'+(m.returns?' → '+m.returns:'')
const go=(t,i=-1)=>'go:'+t.id+':'+i
const relationKinds=new Set(['call','field','inject','implements','extends','nested','permits'])
const hierarchyKinds=new Set(['extends','implements','nested','permits','field'])
const isData=t=>['dto','record','entity','enum'].includes(t.role)
function visibleLink(l) {
  if(prefs.boiler)return true
  const from=types[l.from],to=types[l.to]
  if(l.kind!=='inject'&&from.methods[l.method]?.boiler)return false
  if(l.kind==='field'&&from.fields.some(f=>f.name===l.label&&f.boiler))return false
  if(l.kind!=='call')return true
  if(l.target>=0)return !to.methods[l.target].boiler
  if(to.annotations.some(a=>['Builder','SuperBuilder'].includes(a))&&l.label==='builder')return false
  if(!/^(get|set|is)[A-Z]/.test(l.label))return true
  const property=l.label.replace(/^(get|set|is)/,'')
  return !(to.annotations.some(isBoiler)&&to.fields.some(f=>f.name.toLowerCase()===property.toLowerCase()))
}
const unique=items=>[...new Set(items)]
function notify(message) {
  clearTimeout(noticeTimeout)
  $('#notice').textContent=message
  $('#notice').hidden=false
  noticeTimeout=setTimeout(()=>$('#notice').hidden=true,5000)
}
async function request(path,body) {
  const response=await fetch('/'+path,{method:'POST',headers:{'X-Javiz':token},body})
  if(!response.ok) throw Error(await response.text())
  return response
}
async function load(path) {
  const loading=$('#loading')
  loading.hidden=false
  loading.querySelector('span').textContent=path==='open'||path==='cinema-folder'?'Wybierz katalog projektu w oknie systemowym…':'Wczytywanie indeksu…'
  try {
    const response=await request(path)
    if(response.status===204)return
    const result=await response.json()
    const previous=path==='refresh'?types[focus]:null
    const refreshConfig=path==='refresh'&&inConfig()
    const previousEndpoint=previous&&mode==='system'?system.entries[query]:null
    rev=result.rev
    project=result.data
    config=null
    atlas=null
    ;({types,files,links}=project)
    document.title=project.name+' · Javiz'
    outgoing=types.map(()=>[])
    incoming=types.map(()=>[])
    links.forEach(l=>{outgoing[l.from].push(l);incoming[l.to].push(l)})
    features=[]
    patterns=[]
    for(const t of types) {
      t.patterns.forEach(f=>patterns.push({t,f}))
      t.features.forEach(f=>{if(f.kind!=='http')features.push({t,f,i:-1})})
      t.methods.forEach((m,i)=>m.features.forEach(f=>features.push({t,f,i})))
    }
    const candidates=types.filter(enabled)
    if(!candidates.length && types.length)prefs.tests=true
    const weight=t=>{
      const left=unique(incoming[t.id].filter(l=>l.kind==='call'&&enabled(types[l.from])&&l.from!==t.id).map(l=>l.from))
      const right=unique(outgoing[t.id].filter(l=>l.kind==='field'&&!isData(types[l.to])).map(l=>l.to))
      return (t.role==='service'?30:0)+(left.some(i=>types[i].role==='controller')?35:0)+
        (left.length?15:0)+(right.length?15:0)-Math.abs(left.length-2)*3-Math.abs(right.length-3)*3-Math.abs(t.methods.length-5)
    }
    focus=types.find(t=>previous && t.qualified===previous.qualified && enabled(t))?.id ??
      types.filter(enabled).map(t=>[t.id,weight(t)]).sort((a,b)=>b[1]-a[1])[0]?.[0]
    past=[];future=[];expanded.clear();expandedNodes.clear()
    prepareSystem()
    section=''; mode=types.length?'deps':'architecture'; mi=-1;group='';side=null;limit=3;query=''
    if(project.demo&&project.name==='pattern-catalog')mode='patterns'
    if(!project.network.endpoints.length&&system.entries.length&&!previous){
      mode='system';group='journey'
    }else if(system.entries.length&&(!previous||previousEndpoint)){
      const endpoints=system.entries
      const prior=previousEndpoint?endpoints.findIndex(e=>e.type===focus&&e.path===previousEndpoint.path&&e.verb===previousEndpoint.verb&&e.label===previousEndpoint.label&&e.line===previousEndpoint.line):-1
      query=prior>=0?prior:system.initial
      mode='system';group='journey';focus=endpoints[query].type;mi=endpoints[query].method
    }
    if(refreshConfig){mode='config';group='';query='';mi=-1}
    buildTree()
    reveal()
    render()
    if(path==='refresh') notify('Indeks został odświeżony.')
  } catch(e) {
    if(project)notify(e.message)
    else showDialog('Nie udało się otworzyć projektu','<p>'+esc(e.message)+'</p>'+btn('retry','refresh-cw','Spróbuj ponownie','primary','Spróbuj ponownie'))
  } finally {loading.hidden=true}
}
function buildTree(){
  tree=[]
  const modules=unique(files.map(f=>f.module)).sort()
  const directory=(list,name,kind,parent='')=>{
    let item=list.find(e=>e.kind===kind&&e.name===name)
    if(!item) {
      item={name,kind,parent,children:[],key:parent+'/'+name}
      list.push(item)
    }
    return item
  }
  const typed=new Set()
  for (const t of types) {
    typed.add(t.file)
    if(!enabled(t)) continue
    const file=fileOf(t)
    let folder=modules.length>1?directory(tree,file.module,'module'):null
    const sub=(name,kind)=>directory(folder?.children||tree,name,kind,folder?.key)
    if(file.test)folder=sub('test','test')
    for (const part of (t.pkg||'(bez pakietu)').split('.'))folder=sub(part,'package')
    const branch=[]
    for(let o=t.outer;o>=0;o=types[o].outer)branch.unshift(types[o])
    for(const p of branch)folder=sub(p.name,'type')
    const item=sub(t.name,'type')
    item.type=t
    t.treeKey=item.key
  }
  files.forEach((f,i)=>{
    if(!typed.has(i)&&(prefs.tests||!f.test))tree.push({kind:'file',name:f.path.split('/').pop(),file:i,children:[],key:'file'+i})
  })
  const order=['module','package','test','type','file']
  function sort(items) {
    items.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind)||a.name.localeCompare(b.name))
    for (const item of items) {
      while(item.kind==='package'&&item.children.length===1&&item.children[0].kind==='package'){
        const child=item.children[0]
        item.name+='.'+child.name
        item.key=child.key
        item.children=child.children
      }
      sort(item.children)
      if(types.length<32 && item.kind!=='type')expanded.add(item.key)
    }
  }
  sort(tree)
}
function reveal(){
  const key=types[focus]?.treeKey
  function walk(items){
    for(const it of items)if(key?.startsWith(it.key+'/')){
      expanded.add(it.key)
      walk(it.children)
    }
  }
  walk(tree)
  scrollTree=true
}
let branches=[]
function treeHtml(items,depth=0){
  return items.map(it=>{
    const i=branches.push(it)-1
    const open=expanded.has(it.key), t=it.type
    const folder=it.kind!=='type'&&it.kind!=='file'
    const glyph=folder?icon(it.kind==='module'?'boxes':depth===0?'package':open?'folder-open':'folder',15):t?mark(t):icon('file-code-2',15)
    const toggle=it.children.length?btn('expand:'+i,open?'chevron-down':'chevron-right',open?'Zwiń':'Rozwiń','branch'):'<span class="branch"></span>'
    const action=folder?'expand:'+i:t?go(t):'source:'+it.file+':1'
    return `<div class="tree-row ${folder?'folder':''} ${t&&t.id===focus?'current':''}" style="--depth:${depth}">${toggle}
      <button class="tree-label" data-act="${action}" title="${esc(t?.qualified||it.name)}">${glyph}<span class="truncate">${esc(it.name)}</span></button></div>`+
      (open?treeHtml(it.children,depth+1):'')
  }).join('')
}
function renderTree(){
  branches=[]
  const container=$('#tree')
  container.innerHTML=treeHtml(tree)||'<p class="empty">Brak typów w tym zakresie.</p>'
  if(scrollTree){
    container.querySelector('.current')?.scrollIntoView({block:'nearest'})
    scrollTree=false
  }
}
function header(){
  $('#top').innerHTML=`<div class="brand"><img src="logo.svg" width="31" height="31" alt="">Javiz</div>
    <div class="divider"></div>
    <button class="project" data-act="project" title="Menu projektu">${icon('folder',18)}<span class="truncate">${esc(project.name)}</span>${icon('chevron-down',14)}</button>
    <button class="search" data-act="search">${icon('search',16)}<span>Szukaj w projekcie…</span><kbd>Ctrl K</kbd></button>
    <div class="toolbar">${btn('open','folder-open','Otwórz projekt','primary','<span>Otwórz projekt</span>')}
    ${btn('recent','history','Ostatnio otwarte projekty','plain')}${btn('settings','settings','Ustawienia widoku','plain')}${btn('help','circle-help','Pomoc i skróty klawiaturowe','plain')}</div>`
}
function sidebar(){
  const isSystem=mode==='system'&&!section
  document.body.classList.toggle('system-mode',isSystem)
  document.body.classList.toggle('journey-mode',isSystem&&group==='journey')
  document.body.classList.toggle('pattern-mode',inAtlas())
  document.body.classList.toggle('config-mode',inConfig())
  if(inAtlas()){
    atlas??=patternWorkspace()
    return atlas.sidebar(query)
  }
  atlas?.detach()
  if(inConfig()){
    config??=configurationView(project,prefs.tests,()=>{$('#sidebar').hidden=true;tabs()})
    return config.sidebar()
  }
  if(isSystem)return system.sidebar(query,group==='journey')
  const container=$('#sidebar'), scroll=$('#tree')?.scrollTop||0
  container.innerHTML=`<div class="pane-title"><strong>Eksplorator</strong><span class="spacer"></span>
    ${btn('collapse','chevrons-down-up','Zwiń drzewo')+btn('hideTree','panel-left','Ukryj eksplorator')}</div>
    <div class="tree-title">Pakiety ${btn('reveal','crosshair','Znajdź bieżący typ')+btn('refresh','refresh-cw','Odśwież indeks')}</div>
    <div id="tree"></div>
    <div class="feature-list"><div class="tree-title">Spring i Java</div>${Object.entries(featKinds).slice(0,4).map(([k,[name,glyph,color]])=>{
      const count=features.filter(({t,f})=>enabled(t)&&kindOf(f)===k).length
      return `<button data-act="features:${k}" class="${section===k?'on':''}"><span class="mark" style="color:${color}">${icon(glyph)}</span>${name}<small>${count}</small></button>`
    }).join('')}</div>`
  const move=scrollTree
  renderTree()
  if(!move)$('#tree').scrollTop=scroll
}
function tabs(){
  const systemMode=mode==='system'&&!section
  const active=systemMode&&group==='journey'?'journey':mode
  $('#tabs').innerHTML=($('#sidebar').hidden?btn('hideTree','panel-left-open','Pokaż eksplorator'):'')+
    Object.entries(modes).filter(([key])=>(key!=='flow'||mode==='flow'))
      .map(([key,[name,glyph]])=>btn('mode:'+key,glyph,name,'tab '+(!section&&active===key?'active':''),'<span>'+name+'</span>')).join('')+
    '<span class="spacer"></span>'+(systemMode||inConfig()?btn('refresh','refresh-cw','Odśwież indeks','plain'):btn('filters','list-filter','Filtry','filter','<span>Filtry</span>'+icon('chevron-down',13)))+
    '<div class="divider"></div>'+(inConfig()?'':btn('details','panel-right','Pokaż lub ukryj szczegóły','plain'+(side!==null?' selected':'')))+btn('full',document.fullscreenElement?'minimize':'maximize','Pełny ekran','plain')
}
function status(){
  const all=types.filter(enabled)
  $('#status').innerHTML=`<span class="ok">${icon('circle-check',14)} Indeks gotowy</span>
    <i></i><span>${icon('file-code-2',14)} ${num(files.length)} ${files.length===1?'plik':files.length<=4?'pliki':'plików'} Java</span>
    <span>${icon('box',14)} ${num(types.length)} typów</span><span>${icon('workflow',14)} ${num(links.length)} relacji</span>
    ${all.length!==types.length?'<span>Widoczne typy · '+num(all.length)+'</span>':''}
    ${project.warnings.length?btn('warnings','triangle-alert','Ostrzeżenia','warnings',String(project.warnings.length)):''}
    <span class="spacer"></span>${project.demo?'<span>Projekt przykładowy</span><i></i>':''}
    ${project.boot?'<span class="spring">'+icon('leaf',14)+'Spring Boot '+esc(project.boot)+'</span><i></i>':''}
    <span>${icon('lock-keyhole',13)} Tylko odczyt</span>`
}
function snapshot(){return {focus,mode,mi,group,section,query}}
function navigate(next,push=true) {
  const prev=snapshot()
  if(push&&Object.entries(next).some(([k,v])=>v!==prev[k])){past.push(prev);future=[]}
  ;({focus,mode,mi,group,section,query}={...prev,...next})
  side=null;limit=3;expandedNodes.clear()
  reveal()
  render()
}
function moveHistory(a,b){if(a.length){b.push(snapshot());navigate(a.pop(),false)}}
function navigateType(id,i=-1,view='deps'){
  navigate({focus:id,mode:view,mi:i,section:'',group:'',query:''})
}
function context(){
  $('.no-services')?.remove()
  const t=types[focus]
  const crumb=section?featureInfo(section)[0]:inConfig()?project.name:mode==='architecture'?group||project.name:mode==='patterns'?'Wzorce w projekcie':t?.name||project.name
  const prefix=section||['architecture','patterns','config'].includes(mode)?'':(t?.pkg||'')
  const historyButton=(name,arr,ico,label)=>`<button data-act="${name}" title="${label}" ${arr.length?'':'disabled'}>${icon(ico,16)}</button>`
  $('#context').innerHTML=`<div class="history">${historyButton('back',past,'arrow-left','Wstecz')+historyButton('forward',future,'arrow-right','Dalej')}</div>
    <span class="crumb">${prefix?icon('package',15)+'<span class="truncate">'+esc(prefix)+'</span>'+icon('chevron-right',14):''}
    ${inConfig()?icon('folder'):!section&&t&&!['architecture','patterns'].includes(mode)?mark(t):''}<strong class="truncate">${esc(crumb)}</strong></span>
    <span class="spacer"></span>
    ${!section&&t&&['deps','flow','hierarchy'].includes(mode)?btn(sourceAct(t,mi>=0?t.methods[mi].line:t.line),'code-xml','Zobacz kod źródłowy','outline','Kod źródłowy'):''}`
}
function render(){
  header()
  sidebar()
  tabs()
  status()
  details()
  view()
}
function view() {
  context()
  const content=$('#content')
  if(mode==='system'&&!section) {
    content.hidden=true
    $('#canvas').hidden=false
    return system.show()
  }
  const listMode=!!section||inConfig()||mode==='patterns'||mode==='architecture'||mode==='flow'||!types.length
  content.hidden=!listMode
  $('#canvas').hidden=listMode
  if(listMode){
    if(inConfig())config.show()
    else if(inAtlas())atlas.show()
    else if(section||mode==='patterns') catalog()
    else if(mode==='architecture'||!types.length) architecture()
    else flow()
    content.scrollTop=0
  }else graph()
}

function graph(){
  const center=types[focus], hierarchy=mode==='hierarchy'
  const selections=[],wires=[]
  let totalHidden=0
  function select(inbound) {
    const groups=new Map()
    const related=inbound?incoming[focus]:outgoing[focus]
    for(const l of related) {
      const t=types[inbound?l.from:l.to]
      if(t===center||!enabled(t)||!visibleLink(l)) continue
      if(hierarchy&&!hierarchyKinds.has(l.kind))continue
      if(!hierarchy&&!prefs.values&&(!relationKinds.has(l.kind)||(!isData(center)&&isData(t)&&l.kind==='call')))continue
      if(!groups.has(t))groups.set(t,[])
      groups.get(t).push(l)
    }
    const score=([t,ls])=> (ls.some(l=>l.kind==='call')?30:0)+(ls.some(l=>l.kind==='field')?15:0)+
      (ls.some(l=>['implements','nested','extends'].includes(l.kind))?28:0)+
      (t.role==='controller'?4:t.role==='repository'?4:t.role==='client'?3:0)+
      (mi>=0&&ls.some(l=>(inbound?l.target:l.method)===mi)?50:0)
    const entries=[...groups].sort((a,b)=>score(b)-score(a))
    totalHidden+=Math.max(0,entries.length-limit)
    for(const [t,ls] of entries.slice(0,limit)){
      const existing=selections.find(s=>s.t===t)
      if(!existing)selections.push({t,col:inbound?-1:1,ls})
      else existing.ls.push(...ls)
      const calls=ls.filter(l=>l.kind==='call')
      const dedup=new Set()
      for(const l of calls.length?calls:[ls[0]]) {
        const key=l.method+'-'+l.target+'-'+l.label
        if(dedup.has(key))continue
        dedup.add(key)
        const text=linkLabels[l.kind]+' · '+types[l.from].name+' → '+types[l.to].name+' · '+l.label+(l.kind==='call'?'()':'')+' · L'+l.line
        wires.push({from:l.from,to:l.to,source:l.kind==='field'?'f'+l.label:l.method,target:l.target,
          label:text,dashed:l.kind!=='call',click:()=>source(types[l.from].file,l.line)})
      }
    }
  }
  if(direction!=='out')select(true)
  if(direction!=='in')select(false)
  const specs=[{t:center,col:0,ls:selections.flatMap(s=>s.ls)},...selections].map(({t,col,ls})=>{
    const active=t===center, full=expandedNodes.has(t.id)
    const relevant=unique(ls.flatMap(l=>l.from===t.id?[l.method]:[l.target])).filter(i=>i>=0)
    const ms=methods(t)
    const rows=[]
    if(hierarchy) {
      for(const l of ls.filter(l=>l.from===t.id)){
        const dest=types[l.to]
        rows.push({id:l.kind==='field'?'f'+l.label:'h'+l.to,tip:linkLabels[l.kind]+' · '+l.label,action:go(dest),
          html:icon(l.kind==='nested'?'boxes':'git-merge',14)+'<span class="truncate">'+esc(linkLabels[l.kind])+' · '+esc(dest.name)+'</span>'})
      }
    }
    const take=active?7:4
    const sorted=ms.length>take&&!full?[...ms].sort((a,b)=>Number(relevant.includes(b.i))-Number(relevant.includes(a.i))):ms
    if(!hierarchy||!rows.length) for(const m of sorted){
      const f=m.features.find(f=>f.kind==='schedule')
      const info=m.features.map(f=>f.detail).join(' · ')
      const detail=signature(m)+(info?'\n'+info:'')
      const hint=m.features.some(f=>f.kind==='transaction')?'database':m.access==='private'?'lock-keyhole':''
      const params=ms.some(o=>o.i!==m.i&&o.name===m.name)?m.params.replace(/\s+\w+(?=,|$)/g,''):''
      rows.push({id:m.i,tip:detail,selected:active&&mi===m.i,action:'method:'+t.id+':'+m.i,
        html:`<span class="method-icon">${methodIcon(m)}</span><span class="truncate">${esc(m.name)}<span class="parens">(${esc(params)})</span></span>${hint?'<span class="hint">'+icon(hint,13)+'</span>':''}${f?'<span class="crontip">'+esc(f.detail.replace(/^@Scheduled\s*(cron\s*=\s*)?/,''))+'</span>':''}`})
    }
    if(!rows.length) for(const f of fields(t)){
      rows.push({id:'f'+f.name,tip:f.type+' '+f.name,action:sourceAct(t,f.line),html:icon('box',13)+'<span class="truncate">'+esc(f.name)+'</span><span class="hint truncate">'+esc(f.type)+'</span>'})
    }
    const unresolved=unique(ls.filter(l=>l.kind==='call'&&l.target<0&&l.to===t.id&&!t.methods.some(m=>m.name===l.label)).map(l=>l.label))
    for(const name of unresolved){
      const l=ls.find(l=>l.label===name)
      rows.push({id:'u'+name,tip:'Miejsce wywołania · deklaracja poza indeksem',action:sourceAct(types[l.from],l.line),html:icon('arrow-up-right',13)+'<span class="truncate">'+esc(name)+'()</span>'})
      for(const w of wires)if(w.to===t.id&&w.target<0&&w.label.includes(' · '+name+'()'))w.target='u'+name
    }
    const shown=full?rows:rows.slice(0,take)
    let foot=rows.length>take?btn('expandNode:'+t.id,full?'chevron-up':'chevron-down','Zmień liczbę wierszy','nodefoot',full?'Zwiń':'+ '+(rows.length-take)+' więcej'):''
    if(!rows.length)foot='<div class="nodefoot">'+esc(t.kind)+' · '+esc(t.annotations.filter(a=>prefs.boiler||!isBoiler(a)).slice(0,2).join(' · '))+'</div>'
    const width=Math.min(328,Math.max(active?260:246,Math.ceil(t.name.length*8.15+92)))
    return {id:t.id,type:t,col,active,width,action:active?'inspect:'+t.id:go(t),more:'inspect:'+t.id,rows:shown,foot}
  })
  draw(specs,wires,{map:prefs.map})
  if(totalHidden)$('#context').insertAdjacentHTML('beforeend',btn('moreLinks','plus','Pokaż dalsze powiązania','outline',totalHidden+' powiązań'))
  if(!selections.length)$('#context').insertAdjacentHTML('beforeend',btn('filters','list-filter','Zmień zakres','outline','Brak powiązań w filtrze'))
}
function details(){
  const panel=$('#details')
  if(side===null){panel.hidden=true;return}
  const t=types[side.id], m=t.methods[side.i]
  const endpointId=system.endpointId(t.id,side.i)
  panel.hidden=false
  const lines=features.filter(v=>v.t===t&&(!m||v.i===side.i))
  const annotations=(m||t).annotations.filter(a=>prefs.boiler||!isBoiler(a))
  const relate=inbound=>{
    const ls=(inbound?incoming[t.id]:outgoing[t.id]).filter(l=>visibleLink(l)&&enabled(types[inbound?l.from:l.to])&&
      (m?(inbound?l.target:l.method)===side.i:l.from!==l.to))
    const seen=new Set()
    return ls.sort((a,b)=>Number(b.kind==='call')-Number(a.kind==='call')).map(l=>{
      const dest=types[inbound?l.from:l.to], k=dest.id+'-'+l.label
      if(seen.has(k))return ''
      seen.add(k)
      return `<button class="item" data-act="${go(dest,inbound?l.method:l.target)}" title="${esc(dest.qualified)}">${mark(dest)}<span><b>${esc(dest.name)}</b><small>${linkLabels[l.kind]} · ${esc(l.label)}${l.kind==='call'?'()':''}</small></span>${icon('chevron-right',14)}</button>`
    }).join('')
  }
  const block=(name,body)=>body?'<div class="block"><h4>'+name+'</h4>'+body+'</div>':''
  panel.innerHTML=`<div class="pane-title"><strong>Szczegóły</strong><span class="spacer"></span>${btn('closeSide','x','Zamknij szczegóły')}</div>
    <div class="sidebody"><div class="intro" style="--c:${role(t)[2]}">
      <div class="kicker">${mark(t,17)}${role(t)[0]} · ${esc(t.kind)}</div>
      <h2>${esc(m?m.name+'()':t.name)}</h2>
      <p>${esc(m?t.qualified:t.pkg)}</p>${m?'<code>'+esc(signature(m))+'</code>':''}
      <div class="tags">${annotations.map(a=>'<span>@'+esc(a)+'</span>').join('')}</div>
      <div class="actions">${btn(sourceAct(t,m?.line??t.line),'code-xml','Zobacz źródło','outline','Kod · L'+(m?.line??t.line))}
      ${m?btn('trace:'+t.id+':'+side.i,'workflow','Bezpośrednie wywołania','outline','Wywołania'):btn(go(t),'focus','Wyśrodkuj klasę','outline','Wyśrodkuj')}
      ${endpointId>=0?btn('sysEndpoint:'+endpointId,'route','Pokaż przebieg wywołań','outline','Przepływ'):''}</div></div>
    ${block('Spring i Java',lines.map(({f,i})=>btn(sourceAct(t,f.line),featureInfo(f.kind)[1],'Otwórz w kodzie','item','<span>'+esc(f.detail)+'<small>'+esc(t.methods[i]?.name||t.name)+' · L'+f.line+'</small></span>')).join(''))}
    ${block('Możliwe wzorce',t.patterns.map(f=>btn('pOpen:'+patterns.findIndex(p=>p.f===f),'shapes','Otwórz diagram wzorca','item','<span>'+esc(f.kind)+'<small>'+esc(f.detail)+'</small></span>')).join(''))}
    ${!m?block('Metody',methods(t).map(m=>btn('method:'+t.id+':'+m.i,'',signature(m),'item',methodIcon(m)+'<span>'+esc(m.name)+'()<small>'+esc(m.returns)+'</small></span>')).join(''))+
      block('Pola',fields(t).map(f=>btn(sourceAct(t,f.line),'box','Otwórz pole','item','<span>'+esc(f.name)+'<small>'+esc(f.type)+'</small></span>')).join('')):''}
    ${block('Zależności wychodzące',relate(false))}${block('Powiązania przychodzące',relate(true))}
    </div>`
  panel.querySelector('.sidebody').scrollTop=0
}
function inspect(id,i=-1){
  side={id,i}
  details()
  tabs()
}
function heading(ico,title,subtitle){
  return `<div class="pagehead"><span class="bigicon">${icon(ico,23)}</span><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div></div>`
}
function flow(){
  const t=types[focus], ms=methods(t)
  if(!ms.some(m=>m.i===mi))mi=ms.find(m=>outgoing[focus].some(l=>l.method===m.i&&l.kind==='call'))?.i??ms[0]?.i??-1
  const m=t.methods[mi]
  const calls=outgoing[focus].filter(l=>l.method===mi&&['call','new'].includes(l.kind)&&enabled(types[l.to])&&visibleLink(l))
  const prior=incoming[focus].filter(l=>l.target===mi&&l.kind==='call'&&enabled(types[l.from])&&visibleLink(l))
  const variants=incoming[focus].filter(l=>['implements','extends'].includes(l.kind)&&enabled(types[l.from])).flatMap(l=>{
    const impl=types[l.from]
    return methods(impl).filter(v=>v.name===m?.name).map(v=>
      btn('trace:'+impl.id+':'+v.i,'git-fork',signature(v),'item',esc(impl.name)+'.'+esc(signature(v))))
  })
  const step=(l,i,back=false)=>{
    const dest=types[back?l.from:l.to], target=back?l.method:l.target
    const name=dest.methods[target]?.name??(back?'inicjalizacja':l.label)
    const follow=target>=0?'trace:'+dest.id+':'+target:go(dest)
    return `<div class="step" style="--c:${role(dest)[2]}"><span class="number">${back?icon('arrow-down',15):i+1}</span>
      <div class="stepcard"><button class="item" data-act="${follow}">${mark(dest,20)}<span><b>${esc(dest.name)}.${esc(name)}()</b><small>${esc(dest.pkg)} · ${target<0?'bez jednoznacznej deklaracji':role(dest)[0]}</small></span></button>
      ${btn(sourceAct(types[l.from],l.line),'code-xml','Miejsce wywołania','outline','L'+l.line)}
      ${btn(follow,'arrow-right',target>=0?'Śledź dalej':'Przejdź do typu')}</div></div>`
  }
  $('#content').innerHTML=heading('route','Przepływ wywołań','Bezpośrednie wywołania w kolejności zapisu w źródle. Wybierz krok, aby przejść głębiej.')+
    `<div class="flowselect">${mark(t,20)}<strong>${esc(t.name)}</strong><select id="flowMethod" aria-label="Metoda">${ms.map(o=>`<option value="${o.i}" ${o.i===mi?'selected':''}>${esc(signature(o))}</option>`).join('')}</select>
    ${system.endpointId(t.id,mi)>=0?btn('sysEndpoint:'+system.endpointId(t.id,mi),'route','Pokaż przebieg wywołań','outline','Przepływ'):''}
    ${btn(sourceAct(t,m?.line||t.line),'code-xml','Pokaż kod','outline','Kod')}</div>
    ${variants.length?'<h4>Możliwe implementacje</h4>'+variants.join(''):''}
    ${prior.length?'<h4>Wywoływana przez</h4>'+prior.map((l,i)=>step(l,i,true)).join(''):''}
    <h4>Wywołania w metodzie</h4>${calls.length?calls.map((l,i)=>step(l,i)).join(''):'<p class="empty">Brak rozpoznanych wywołań wewnątrz projektu.</p>'}`
  $('#flowMethod').onchange=e=>navigate({mi:Number(e.target.value)})
}
function architecture(){
  const all=types.filter(enabled), modules=unique(all.map(t=>fileOf(t).module))
  const moduleMode=modules.length>1&&!group
  const scope=group?all.filter(t=>fileOf(t).module===group):all
  const key=t=>moduleMode?fileOf(t).module:t.pkg||'(bez pakietu)'
  const groups=new Map()
  for(const t of scope){
    const k=key(t)
    if(!groups.has(k))groups.set(k,{items:[],deps:new Map()})
    const g=groups.get(k)
    g.items.push(t)
    for(const l of outgoing[t.id]){
      const to=types[l.to], dest=key(to)
      if(!visibleLink(l)||!enabled(to)||k===dest||group&&fileOf(to).module!==group)continue
      g.deps.set(dest,(g.deps.get(dest)||0)+1)
    }
  }
  const title=moduleMode?'Moduły projektu':'Pakiety'
  const cards=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b))
  $('#content').innerHTML=heading('boxes',title+' · '+groups.size,'Liczby przy zależnościach oznaczają odwołania do typów w innych '+(moduleMode?'modułach.':'pakietach.'))+
    (group?btn('mode:architecture','arrow-left','Wszystkie moduły','outline','Wszystkie moduły'):'')+
    `<div class="architecture">${cards.map(([k,g],i)=>{
      const action=moduleMode?'module:'+modules.indexOf(k):'package:'+g.items[0].id
      return `<article class="group" id="group${i}"><button data-act="${action}">${icon(moduleMode?'boxes':'package',21)}<span>${esc(k)}</span>${icon('chevron-right')}</button>
      <p>${g.items.length} typów · ${g.deps.size} zależności</p>
      <div class="chips">${unique(g.items.map(t=>t.role)).map(r=>{const t={role:r};return `<span title="${role(t)[0]}">${mark(t,14)}${g.items.filter(t=>t.role===r).length}</span>`}).join('')}</div>
      <div class="dep-list">${[...g.deps].sort((a,b)=>b[1]-a[1]).map(([dest,n])=>btn('jump:'+cards.findIndex(([c])=>c===dest),'arrow-up-right',dest,'','<span class="truncate">'+esc(dest)+'</span><small>'+n+'</small>')).join('')}</div></article>`
    }).join('')}</div>`+(groups.size?'':'<p class="empty">Brak deklaracji typów. Pliki otworzysz w eksploratorze.</p>')
}
function catalog(){
  const spring=!!section, records=spring?features:patterns
  const groups=spring?Object.keys(featKinds):unique(patterns.map(({f})=>f.kind))
  const count=k=>records.filter(({t,f})=>enabled(t)&&kindOf(f)===k).length
  const list=records.filter(({t,f})=>enabled(t)&&(spring?kindOf(f)===section:!query||f.kind===query))
  $('#content').innerHTML=(spring?heading(featureInfo(section)[1],featureInfo(section)[0]+' · '+list.length,'Wybierz element, aby zobaczyć jego zależności lub deklarację.'):
    heading('shapes','Wzorce w projekcie · '+list.length,'Sugestie na podstawie struktury kodu, nazw i adnotacji. Każda zawiera uzasadnienie.'))+
    '<div class="chips filterchips">'+(!spring?btn('pattern:-1','','Pokaż wszystkie',!query?'selected':'','Wszystkie'):'')+
    groups.map((k,i)=>btn(spring?'features:'+k:'pattern:'+i,spring?featureInfo(k)[1]:'',k,(spring?section:query)===k?'selected':'',esc(spring?featureInfo(k)[0]:k)+' · '+count(k))).join('')+'</div>'+
    (list.length?list.map(({t,f,i})=>`<article class="catalog-row"><button data-act="${go(t,i)}">${spring?mark(t,20):icon('shapes',20)}
      <span><b>${esc(spring?f.detail:f.kind)}</b> ${spring?'':certaintyBadge(confidence(t,f))}<small>${esc(fileOf(t).module)} · ${esc(t.name)}${i>=0?'.'+esc(t.methods[i].name)+'()':''}</small>${spring?'':'<p>'+esc(f.detail)+'</p>'}</span></button>
      ${!spring?btn('pOpen:'+patterns.findIndex(p=>p.f===f),'workflow','Otwórz diagram wzorca','outline','Diagram'):''}
      ${system.endpointId(t.id,i,section==='http'?f.detail:'',f.line)>=0?btn('sysEndpoint:'+system.endpointId(t.id,i,section==='http'?f.detail:'',f.line),'route','Pokaż przebieg wywołań','outline','Przepływ'):''}
      ${i>=0?btn('trace:'+t.id+':'+i,'route','Zobacz przepływ'):''}${btn(sourceAct(t,f.line),'code-xml','Otwórz kod','outline','L'+f.line)}</article>`).join(''):'<p class="empty">Brak wyników w tym zakresie.</p>')
}

function showDialog(title,html,cls=''){
  modal.className=cls
  modal.innerHTML=`<div class="pane-title"><strong>${esc(title)}</strong><span class="spacer"></span>${btn('close','x','Zamknij')}</div><div class="dialogBody">${html}</div>`
  if(!modal.open)modal.showModal()
}
async function source(file,line){
  try {
    const data=await (await request('source/'+rev+'/'+file)).text()
    const lines=data.split('\n')
    sourceState={file,line,lines}
    showDialog(files[file].path,`<div class="code-tools">${icon('lock-keyhole',14)} Tylko odczyt <span class="spacer"></span>${icon('search',15)}<input id="findSource" placeholder="Znajdź w pliku" aria-label="Znajdź w pliku"><span id="matches"></span>${btn('prevMatch','arrow-up','Wstecz')+btn('nextMatch','arrow-down','Dalej')}</div>
      <div class="source" tabindex="0">${highlight(lines).map((text,i)=>`<div id="L${i+1}" class="line ${line===i+1?'here':''}"><span>${i+1}</span><code>${text||' '}</code></div>`).join('')}</div>`,'reader')
    $('#L'+line)?.scrollIntoView({block:'center'})
    $('#findSource').oninput=()=>searchSource(0)
    $('#findSource').onkeydown=e=>{if(e.key==='Enter')searchSource(e.shiftKey?-1:1)}
  }catch(e){notify(e.message)}
}
function searchSource(delta){
  const q=$('#findSource').value.toLowerCase(),s=sourceState
  const lines=q?s.lines.flatMap((l,i)=>l.toLowerCase().includes(q)?[i+1]:[]):[]
  s.pos=delta&&lines.length?((s.pos||0)+lines.length+delta)%lines.length:0
  $('#matches').textContent=q?(lines.length?s.pos+1:0)+' / '+lines.length:''
  $('.line.here')?.classList.remove('here')
  const target=$('#L'+(q?lines[s.pos]:s.line))
  target?.classList.add('here')
  target?.scrollIntoView({block:'center'})
}
function search(scope=null){
  showDialog(scope?'Typy w pakiecie '+scope.pkg:'Szukaj w projekcie',
    `<div class="input">${icon('search',18)}<input id="searchBox" placeholder="Klasa, metoda, pole, plik lub fraza…" autocomplete="off"></div>
    <div id="results"></div>`,'finder')
  const input=$('#searchBox'), results=$('#results')
  let selected=0, timer
  function select(index){
    const choices=[...results.querySelectorAll('button')]
    choices[selected]?.classList.remove('highlight')
    selected=Math.max(0,Math.min(choices.length-1,index))
    choices[selected]?.classList.add('highlight')
    choices[selected]?.scrollIntoView({block:'nearest'})
  }
  function update(){
    clearTimeout(timer)
    const q=input.value.toLowerCase().trim(), rows=[]
    for(const t of types) {
      if(!enabled(t)||(scope&&(scope.pkg!==t.pkg||fileOf(scope).module!==fileOf(t).module)))continue
      const addRow=(sort,action,title,hint)=>rows.push({sort,html:`<button class="item" data-act="${action}">${mark(t,18)}<span><b>${esc(title)}</b><small>${esc(hint)}</small></span>${icon('arrow-right',14)}</button>`})
      if(!q||[t.qualified,fileOf(t).path,role(t)[0],...t.annotations].some(s=>s.toLowerCase().includes(q)))addRow(t.name.toLowerCase().startsWith(q)?0:2,go(t),t.name,t.qualified+' · '+fileOf(t).module)
      if(!q)continue
      for(const m of methods(t))if([m.name,...m.features.map(f=>f.detail)].some(s=>s.toLowerCase().includes(q)))
        addRow(1,'findMethod:'+t.id+':'+m.i,t.name+'.'+m.name+'()',signature(m))
      for(const f of fields(t))if(f.name.toLowerCase().includes(q))addRow(2,sourceAct(t,f.line),t.name+'.'+f.name,fileOf(t).path)
    }
    const max=scope?rows.length:100
    results.innerHTML='<h4>Symbole · '+rows.length+(rows.length>max?' · pierwsze '+max:'')+'</h4>'+rows.sort((a,b)=>a.sort-b.sort).slice(0,max).map(r=>r.html).join('')+'<div id="textMatches"></div>'
    select(0)
    if(q.length<2||scope)return
    timer=setTimeout(async()=>{
      try{
        const matches=await (await request('search/'+rev,q)).json()
        if(input.value.trim().toLowerCase()!==q||!input.isConnected)return
        const hits=matches.filter(r=>prefs.tests||!files[r.file].test)
        $('#textMatches').innerHTML='<h4>W kodzie · '+hits.length+(matches.length===150?' (limit wyników)':'')+'</h4>'+hits.map(r=>btn('source:'+r.file+':'+r.line,'code-xml','Zobacz kod','item','<span><b>'+esc(r.text)+'</b><small>'+esc(files[r.file].path)+' · '+r.line+'</small></span>')).join('')
        select(selected)
      }catch(e){notify(e.message)}
    },160)
  }
  input.oninput=update
  input.onkeydown=e=>{
    if(['ArrowDown','ArrowUp','Enter'].includes(e.key))e.preventDefault()
    if(e.key==='ArrowDown')select(selected+1)
    if(e.key==='ArrowUp')select(selected-1)
    if(e.key==='Enter')results.querySelector('.highlight')?.click()
  }
  input.focus()
  update()
}
async function projectMenu(anchor,actions=''){
  menu(anchor,actions+'<h4>Ostatnio otwarte projekty</h4><div class="recent-list"></div>')
  const list=popup.querySelector('.recent-list')
  try{
    const rows=await (await request('recent')).json()
    list.innerHTML=rows.map(r=>btn('reopen:'+r.id,r.active?'check':'folder',r.path,'recent-entry'+(r.active?' active':''),
      `<span class="truncate">${esc(r.name)}<small class="truncate">${esc(r.path)}</small></span>`)).join('')||
      '<p>Otwórz projekt z dysku, aby dodać go do historii.</p>'
  }catch(e){list.textContent=e.message}
}
function menu(anchor,html){
  const b=anchor.getBoundingClientRect()
  popup.innerHTML=html
  popup.hidden=false
  popup.style.left=Math.max(8,Math.min(b.left,innerWidth-popup.offsetWidth-12))+'px'
  popup.style.top=(b.bottom+7)+'px'
}
function option(key,label){
  return btn('toggle:'+key,prefs[key]?'check':'','Przełącz '+label,'option '+(prefs[key]?'checked':''),label)
}
function help(){
  showDialog('Jak korzystać z Javiz',`
    <p>Wybierz <b>Otwórz projekt</b> i wskaż katalog z kodem Java. Indeks jest lokalny. Po zmianach w plikach użyj przycisku odświeżania przy pakietach.</p>
    <h4>Przepływ od żądania do odpowiedzi</h4>
    <p>Wybierz endpoint po lewej. Czytaj diagram z góry na dół. Numery wskazują kolejność wejścia do metod. Kliknięcie kroku otwiera kod, a przycisk ze statusem HTTP przenosi do odpowiedzi.</p>
    <p><b>Logika biznesowa</b> pokazuje najważniejsze operacje. Najedź na ikonkę po prawej stronie kroku, aby sprawdzić m.in. walidację, błędy i pamięć podręczną. Kliknięcie otwiera listę miejsc w kodzie. <b>Szczegóły</b> zachowują pełną kolejność i osobne ustawienia wariantów.</p>
    <p>Zielona linia prowadzi przez przewidywaną ścieżkę sukcesu. Pod warunkiem kliknij przerywaną gałąź, aby rozwinąć alternatywę w tym samym miejscu. Kliknij ponownie, żeby ją zwinąć. Możesz otworzyć kilka gałęzi jednocześnie, również zagnieżdżonych. Kliknięcie warunku przenosi do kodu.</p>
    <p>W panelu <b>Warianty</b> możesz zmienić założenia głównego przebiegu. Własny wybór jest oznaczony na złoto. <b>Szczegóły</b> odsłaniają warunki techniczne i operacje pomocnicze. Diagram pokazuje jedną iterację pętli. Prace asynchroniczne są zaznaczone w miejscu ich zlecenia.</p>
    <p>Przebieg jest oszacowaniem na podstawie kodu. Rzeczywista kolejność może zależeć od danych, konfiguracji i wykonania zadań równoległych.</p>
    <h4>Mapa systemu</h4>
    <p>Strzałki pokazują kierunek komunikacji między usługami. Kliknij przewód, aby zobaczyć obie strony połączenia, kod i prowadzące do niego endpointy. W przepływie kliknij krok wywołania HTTP lub publikacji wiadomości.</p>
    <h4>Konfiguracja</h4>
    <p>Wybierz technologię, moduł, profil albo plik. Rozwiń klucz, żeby porównać jego wartości lub przejść do powiązanych deklaracji. Dopasowanie prefiksu wskazuje możliwą klasę konfiguracji. Zakładki z kodem uwzględniają moduł, niezależnie od profilu i pliku.</p>
    <p>Javiz pokazuje lokalne deklaracje. Nie pobiera danych z usług ani środowiska procesu i nie wyznacza ostatecznej wartości po uruchomieniu Springa. Maskowanie jest heurystyczne. Przed udostępnieniem zrzutu ekranu sprawdź widoczne dane.</p>
    <h4>Wzorce</h4>
    <p>W menu nazwy projektu wybierz <b>Przykłady 22 wzorców</b>, aby zobaczyć wszystkie grupy z katalogu Refactoring.Guru na przykładach w Javie. Liczniki pokazują liczbę wykrytych rodzajów względem wielkości grupy. Architektura i dane to dodatkowe schematy Javiz.</p>
    <p>Przegląd pokazuje wykryte wzorce i liczbę wystąpień każdego z nich. Rozwiń „Niewykryte wzorce”, aby poznać także pozostałe schematy. Wybierz zakładkę nad diagramem lub kliknij rolę, aby przejść od schematu przez klasy i metody do źródeł.</p>
    <p>Wskaźnik ról opisuje pokrycie schematu w bieżącym zakresie plików. Jest to sugestia oparta na strukturze projektu. Puste miejsce może oznaczać również zależność zewnętrzną lub kod niewidoczny w indeksie.</p>
    <h4>Graf zależności</h4>
    <p>Po lewej są użytkownicy klasy, po prawej jej zależności. Linia ciągła oznacza wywołanie, przerywana inną relację. Kliknij przewód, aby zobaczyć jego źródło. Nagłówek karty zmienia centrum grafu, a metoda otwiera szczegóły.</p>
    <p>Przeciągaj tło lub karty i zmieniaj skalę kółkiem myszy. W filtrach włączysz testy, proste akcesory i powiązania przez typy danych.</p>
    <h4>Analiza statyczna</h4>
    <p>Javiz odczytuje składnię bez budowania projektu. Wykrywa bezpośrednie zależności. Nie odtwarza dynamicznego wyboru implementacji, refleksji ani całego kodu generowanego. Źródła pokazuje w całości.</p>
    <p>W hierarchii pola reprezentują możliwą kompozycję. Wzorce są sugestiami, a harmonogramy i wątki wynikają z deklaracji w kodzie.</p>
    <h4>Skróty</h4><p><kbd>Ctrl K</kbd> Wyszukiwanie &nbsp; <kbd>F</kbd> Dopasuj graf &nbsp; <kbd>Alt ← / →</kbd> Historia &nbsp; <kbd>Esc</kbd> Zamknij panel</p>`)
}
function toggle(key){
  prefs[key]=!prefs[key]
  save()
  if(key==='map'){if(!$('#canvas').hidden)view();return}
  if(key==='boiler')prepareSystem()
  if(key==='tests'){
    atlas?.detach()
    atlas=null
    if(!types.some(enabled)&&types.length){prefs.tests=true;save();notify('Projekt zawiera tylko typy testowe.');return}
    config=null
    past=[];future=[]
    if(types[focus]&&!enabled(types[focus])){focus=types.find(enabled).id;mi=-1;side=null}
    if(side&&!enabled(types[side.id]))side=null
    if(mode!=='system')group=''
    buildTree();reveal()
  }
  render()
}
function action(text,el){
  const [a,v,w]=text.split(':'),id=Number(v),i=Number(w)
  const t=types?.[id]
  if(modal.open&&!['prevMatch','nextMatch'].includes(a))modal.close()
  if(a.startsWith('sys'))return system.action(a,id,i)
  if(inConfig()&&a==='cfg')return config.action(v,i,el)
  switch(a){
    case 'open':case 'refresh':case 'demo':case 'catalog':case 'cinema':case 'cinema-folder':return load(a)
    case 'chooseDemo':return showDialog('Kino Orbita · projekt demonstracyjny',
      '<p>Sprzedaż biletów od rezerwacji miejsc po płatność i wydanie biletu. Projekt zawiera 26 wzorców i harmonogram zwalniania miejsc.</p>'+
      btn('cinema','circle-play','Otwórz Kino Orbita','primary','Otwórz demo')+' '+
      btn('cinema-folder','folder-open','Wybierz folder demo w oknie systemowym','outline','Wybierz folder demo…'))
    case 'retry':return load('index')
    case 'recent':return projectMenu(el)
    case 'reopen':return load('recent/'+v)
    case 'project':return projectMenu(el,btn('open','folder-open','Otwórz projekt','','Otwórz projekt')+btn('refresh','refresh-cw','Odśwież indeks','','Odśwież indeks')+btn('chooseDemo','circle-play','Otwórz demo rezerwacji i sprzedaży biletów','','Kino Orbita · demo 26 wzorców')+btn('demo','boxes','Projekt przykładowy','','Projekt przykładowy')+
      btn('catalog','shapes','Otwórz przykłady wszystkich 22 wzorców','','Przykłady 22 wzorców'))
    case 'settings':return menu(el,'<h4>Ustawienia widoku</h4>'+option('map','Minimapa')+option('boiler','Pokaż boilerplate')+option('tests','Pokaż testy')+option('values','Typy danych i sygnatury')+btn('help','circle-help','Pomoc','','Pomoc i skróty'))
    case 'filters':return menu(el,'<h4>Zakres indeksu</h4>'+option('tests','Pokaż testy')+option('boiler','Pokaż boilerplate')+option('values','Typy danych i sygnatury')+
      '<h4>Kierunek grafu</h4>'+[['both','Oba kierunki'],['in','Przychodzące'],['out','Wychodzące']].map(([key,label])=>btn('dir:'+key,key===direction?'circle-dot':'',label,'option '+(key===direction?'checked':''),label)).join(''))
    case 'dir':direction=v;return view()
    case 'toggle':return toggle(v)
    case 'map':return toggle('map')
    case 'search':return search()
    case 'package':return search(t)
    case 'help':return help()
    case 'hideTree':$('#sidebar').hidden=!$('#sidebar').hidden;return tabs()
    case 'reveal':reveal();return renderTree()
    case 'collapse':expanded.clear();return renderTree()
    case 'expand':{
      const k=branches[id].key
      if(expanded.has(k))expanded.delete(k);else expanded.add(k)
      return renderTree()
    }
    case 'expandNode':
      if(expandedNodes.has(id))expandedNodes.delete(id);else expandedNodes.add(id)
      return graph()
    case 'moreLinks':limit+=4;return view()
    case 'features':return navigate({section:v,query:''})
    case 'mode':return v==='journey'?system.action('sysHome'):navigate({mode:v,section:'',group:'',query:''})
    case 'module':return navigate({group:unique(types.filter(enabled).map(t=>fileOf(t).module))[id]})
    case 'jump':{
      const card=$('#group'+id)
      document.querySelectorAll('.group.highlight').forEach(el=>el.classList.remove('highlight'))
      card?.classList.add('highlight');return card?.scrollIntoView({block:'center'})
    }
    case 'pattern':return navigate({query:unique(patterns.map(({f})=>f.kind))[id]||''})
    case 'pList':return navigate({mode:'patterns',group:'catalog',query:'',section:'',mi:-1})
    case 'pLearn':return navigate({mode:'patterns',group:'',section:'',mi:-1,query:'learn-'+id})
    case 'pOpen':
      if(innerWidth<=840)$('#sidebar').hidden=true
      return navigate({mode:'patterns',group:'',section:'',mi:-1,focus:patterns[id].t.id,query:id})
    case 'go':return navigateType(id,i,mode==='hierarchy'&&!section?'hierarchy':'deps')
    case 'method':return inspect(id,i)
    case 'findMethod':navigateType(id,i);return inspect(id,i)
    case 'inspect':return inspect(id)
    case 'trace':return navigateType(id,i,'flow')
    case 'details':
      if(!side&&inAtlas()&&atlas.selected())return inspect(atlas.selected().t.id)
      if(!side&&types[focus])return inspect(focus,mi)
    case 'closeSide':side=null;details();return tabs()
    case 'back':return moveHistory(past,future)
    case 'forward':return moveHistory(future,past)
    case 'source':return source(id,i)
    case 'nextMatch':return searchSource(1)
    case 'prevMatch':return searchSource(-1)
    case 'full':return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>notify('Tryb pełnoekranowy jest niedostępny.'))
    case 'warnings':return showDialog('Ostrzeżenia indeksu',project.warnings.map(w=>'<p>'+esc(w)+'</p>').join(''))
    default:if(inAtlas()&&a.startsWith('p'))return atlas.action(a,id,i,el)
      graphCommand(a)
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-act]')
  const same=button&&button.dataset.act===popup.dataset.trigger&&!popup.hidden
  popup.hidden=true
  if(e.target===modal)modal.close()
  if(!button||same)return
  popup.dataset.trigger=button.dataset.act
  action(button.dataset.act,button)
})
document.addEventListener('keydown',e=>{
  if(!project)return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search();return}
  if(modal.open)return
  if(e.key==='Escape'){if(!popup.hidden)popup.hidden=true;else action('closeSide');return}
  if(e.target.matches('input,select'))return
  if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();action(e.key==='ArrowLeft'?'back':'forward')}
  if(!e.ctrlKey&&e.key.toLowerCase()==='f')fit()
})
document.addEventListener('fullscreenchange',tabs)
setInterval(async()=>{
  if(!project)return
  try {
    if(await (await request('ping')).text()!==rev)notify('Indeks zmienił się w innej karcie. Odśwież stronę.')
  }catch{notify('Utracono połączenie. Uruchom Javiz ponownie.')}
},30000)
if(innerWidth<=840)$('#sidebar').hidden=true
load('index')
