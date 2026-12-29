import {$,esc,icon,btn,role} from './ui.js'
import {draw,focusNode} from './graph.js'
import {indexNetwork,methodKey} from './network.js'
import {journeyView} from './journey.js'

const palette=['#58dfc2','#80b5ff','#b599ff','#f9b666','#fa96c6','#7dd9ee','#a7d879','#fb967b']
const color=i=>palette[(i+palette.length)%palette.length]
const verb=v=>`<span class="verb ${esc(v)}">${esc(v==='DELETE'?'DEL':v)}</span>`
const noun=(n,singular,few,many)=>n+' '+(n===1?singular:n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?few:many)
const endpointCount=n=>noun(n,'endpoint','endpointy','endpointów')
const countCalls=n=>noun(n,'wywołanie','wywołania','wywołań')
const searchText=s=>s.toLocaleLowerCase('pl').trim()
const unique=items=>[...new Set(items)]

export function systemView(project,host) {
  const {types,files,network}=project
  const graph=indexNetwork(project,host.visible)
  const {services,endpoints,internal,trace,crosses,serviceOf,unresolved,origins}=graph
  const journey=journeyView(project,graph,host.dialog)
  const name=id=>services[serviceOf(id)]?.name||files[types[id].file].module
  const groups=services.map((s,i)=>({
    ...s,i,
    entries:endpoints.flatMap((e,id)=>serviceOf(e.type)===i?[{...e,id}]:[]),
    sent:internal.filter(l=>serviceOf(l.from)===i),
    received:internal.filter(l=>serviceOf(l.to)===i),
    unknown:network.transfers.filter(l=>serviceOf(l.from)===i&&l.target<0)
  }))
  const related=groups.filter(s=>s.sent.length||s.received.length)
  const order=[...related,...groups.filter(s=>!related.includes(s))]
  let term='',onlyCross=false,open=new Set(),current=-1,subset=false,lastTrace=null,display=''
  let lastEndpoint=Math.max(0,endpoints.findIndex(crosses))
  const source=(id,line)=>'source:'+types[id].file+':'+line
  const showMap=()=>host.navigate({mode:'system',query:'',group:'',section:''})
  function go(id,view='journey') {
    const endpoint=endpoints[id]
    if(!endpoint)return
    if((term&&!$('#serviceTree [data-act="sysEndpoint:'+id+'"]'))||(onlyCross&&!crosses(endpoint))){
      term='';onlyCross=false
    }
    open.add(serviceOf(endpoint.type))
    if(innerWidth<=840)$('#sidebar').hidden=true
    host.navigate({mode:'system',query:id,group:view,section:'',focus:endpoint.type,mi:endpoint.method})
  }
  function lists(){
    const items=$('#serviceTree')
    if(!items)return
    const searching=!!term||onlyCross
    let total=0
    items.innerHTML=groups.map(s=>{
      const list=s.entries.filter(e=>(!onlyCross||crosses(e))&&searchText(s.name+' '+e.verb+' '+e.path+' '+types[e.type].name+' '+types[e.type].methods[e.method].name).includes(term))
      if(searching&&!list.length)return ''
      total+=list.length
      const expanded=searching||open.has(s.i)
      return `<section class="serviceBranch" style="--c:${color(s.i)}">
        <button data-act="sysBranch:${s.i}" aria-expanded="${expanded}" title="${esc(s.module)}">${icon(expanded?'chevron-down':'chevron-right',14)}${icon('server',16)}
          <strong class="truncate">${esc(s.name)}</strong><small>${list.length}</small></button>
        ${expanded?list.map(e=>{
          const m=types[e.type].methods[e.method]
          const tip=e.verb+' '+e.path+' · '+types[e.type].name+'.'+m.name+'()'
          return `<button class="endpoint ${current===e.id?'chosen':''}" data-act="sysEndpoint:${e.id}" title="${esc(tip)}">
            ${verb(e.verb)}<span>${esc(e.path).replaceAll('/','<wbr>/')}</span>${crosses(e)?'<i title="Przechodzi do innego serwisu">'+icon('arrow-right-left',13)+'</i>':''}</button>`
        }).join('')||'<p class="empty">Brak endpointów HTTP.</p>':''}</section>`
    }).join('')||'<p class="empty">Brak pasujących endpointów.</p>'
    $('#serviceCount').textContent=endpointCount(total)
  }
  function sidebar(query,group){
    current=query===''?-1:Number(query)
    if(current>=0)lastEndpoint=current
    display=group
    subset=group==='route'
    const s=$('#sidebar'),scroll=$('#serviceTree')?.scrollTop||0
    s.innerHTML=`<div class="pane-title"><strong>Endpointy</strong><span class="spacer"></span>${btn('hideTree','panel-left','Ukryj mikroserwisy')}</div>
      <button class="map-link ${current<0?'chosen':''}" data-act="sysMap">${icon('network',17)} Mapa systemu<span class="spacer"></span>${services.length}</button>
      <label class="endpoint-search">${icon('search',15)}<input id="endpointSearch" aria-label="Szukaj endpointu" placeholder="Szukaj endpointu…" value="${esc(term)}"></label>
      <button class="cross-filter ${onlyCross?'checked':''}" data-act="sysCross" aria-pressed="${onlyCross}">${icon('arrow-right-left',15)} Między serwisami <small>${endpoints.filter(crosses).length}</small></button>
      <div class="tree-title"><span id="serviceCount"></span><span class="spacer"></span>${btn('sysCollapse','chevrons-down-up','Zwiń wszystkie')}</div>
      <div id="serviceTree"></div>
      <div class="sys-key"><span>${icon('arrow-right-left',14)} Przepływ między serwisami</span>
      <button data-act="sysUnknown">${icon('circle-help',14)} Nieustalone cele <small>${network.transfers.filter(l=>l.target<0).length}</small></button></div>`
    if(current>=0)open.add(serviceOf(endpoints[current].type))
    $('#endpointSearch').oninput=e=>{term=searchText(e.target.value);lists()}
    $('#endpointSearch').onkeydown=e=>{if(e.key==='Enter')$('#serviceTree .endpoint')?.click()}
    lists()
    $('#serviceTree').scrollTop=scroll
    $('.endpoint.chosen')?.scrollIntoView({block:'nearest'})
  }
  function context(body) {
    const ctx=$('#context')
    for(const child of [...ctx.children])if(!child.classList.contains('history'))child.remove()
    ctx.insertAdjacentHTML('beforeend',body)
  }
  function openService(i){
    if($('#sidebar').hidden)host.showSidebar()
    term='';onlyCross=false
    open=new Set([i])
    sidebar(current<0?'':current,display)
    const entry=$('[data-act="sysBranch:'+i+'"]')
    entry?.scrollIntoView({block:'nearest'})
    if(!groups[i].entries.length)connections(i)
  }
  function connectionRow(l){
    const from=types[l.from],to=types[l.to]
    const destination=to?name(l.to):'Nieustalony cel'
    const path=l.protocol==='HTTP'?l.route:l.protocol+' · '+l.route
    const endpoint=endpoints.findIndex(e=>e.type===l.to&&e.method===l.target)
    const starts=origins(l)
    const upstream=starts.length?`<details class="origins" ${starts.length<=8?'open':''}><summary>Endpointy prowadzące do wywołania · ${starts.length}</summary>${starts.map(id=>{
      const e=endpoints[id]
      return btn('sysEndpoint:'+id,'route','Pokaż przebieg żądania','item','<span>'+esc(e.verb+' '+e.path)+'<small>'+esc(name(e.type))+'</small></span>')
    }).join('')}</details>`:''
    return `<article class="connection"><b>${esc(name(l.from))} → ${esc(destination)}</b>
      <code>${esc(path)}</code><p>${esc(l.evidence)}</p>
      ${btn(source(l.from,l.line),'code-xml','Zobacz miejsce wywołania','item',esc(from.name)+'.'+esc(from.methods[l.method].name)+'() · L'+l.line)}
      ${l.target>=0?btn(source(l.to,to.methods[l.target].line),'code-xml','Zobacz odbiorcę','item',esc(to.name)+'.'+esc(to.methods[l.target].name)+'()'):''}
      ${endpoint<0?'':btn('sysEndpoint:'+endpoint,'route','Śledź od miejsca odbioru','outline','Dalej od odbiorcy')}${upstream}</article>`
  }
  function connections(i,filter){
    const s=groups[i]
    const ls=filter||[...s.sent,...s.received,...s.unknown.filter(l=>l.to<0)]
    const title=s?'Komunikacja · '+s.name:'Wywołania bez ustalonego celu'
    host.dialog(title,ls.map(connectionRow).join('')||'<p>Brak wykrytych wywołań zdalnych w tym zakresie.</p>')
  }
  function overview(){
    lastTrace=null
    context(`<strong class="truncate">Mapa systemu</strong><span class="sys-summary">${noun(groups.length,'mikroserwis','mikroserwisy','mikroserwisów')} · ${endpointCount(endpoints.length)}</span>
      <span class="spacer"></span>${btn('sysConnections','arrow-right-left','Wywołania między usługami','outline',countCalls(internal.length))}${btn('sysChoose','search','Znajdź endpoint','primary','Wybierz endpoint')}`)
    const nodes=[],wires=[]
    const columns=groups.length>6?Math.ceil(Math.sqrt(groups.length)):groups.length>4?3:2
    for(const [pos,s] of order.entries()){
      const rows=[{id:'http',tip:'Pokaż endpointy w panelu po lewej',action:'sysOpen:'+s.i,
        html:icon('globe',15)+'<span>'+endpointCount(s.entries.length)+' HTTP</span>'+icon('chevron-right',15)}]
      const directions=[[s.sent,true],[s.received,false]]
      if(s.received.some(l=>order.indexOf(groups[serviceOf(l.from)])<pos))directions.reverse()
      for(const [ls,out] of directions){
        const byDest=unique(ls.map(l=>serviceOf(out?l.to:l.from)))
        for(const target of byDest){
          const group=ls.filter(l=>serviceOf(out?l.to:l.from)===target)
          const protocols=unique(group.map(l=>l.protocol))
          const text=protocols.join(', ')+' · '+group.map(l=>l.route).join(', ')
          rows.push({id:(out?'to':'from')+target,tip:text,action:'sysPair:'+(out?s.i:target)+':'+(out?target:s.i),
            html:icon(out?'arrow-right':'arrow-left',15)+'<span class="truncate">'+esc(groups[target].name)+'</span><small>'+esc(protocols.join('/'))+(group.length>1?' ×'+group.length:'')+'</small>'})
          if(out)wires.push({from:s.i,to:target,source:'to'+target,target:'from'+s.i,arrow:true,remote:true,
            label:text,color:color(s.i),dashed:group.every(l=>l.inferred),click:()=>connections(s.i,group)})
        }
      }
      if(rows.length===1)rows.push({id:'empty',tip:'Brak wykrytych wywołań między usługami projektu',action:'sysConnections:'+s.i,
        html:icon('circle-dashed',15)+'<span class="muted">Brak połączeń w projekcie</span>'})
      const foot=btn('sysConnections:'+s.i,'activity','Przejrzyj połączenia','nodefoot',s.sent.length+' wych. · '+s.received.length+' przych.'+(s.unknown.length?' · '+s.unknown.length+' nieust.':''))
      nodes.push({id:s.i,type:{role:'microservice',name:s.name},col:pos%columns,action:'sysOpen:'+s.i,
        more:s.application>=0?'inspect:'+s.application:'sysConnections:'+s.i,tip:s.module+' · pokaż endpointy',
        width:260,cls:'micro',color:color(s.i),rows,foot})
    }
    const layout=(list,place)=>{
      let y=0
      for(let pos=0;pos<list.length;pos+=columns){
        const batch=list.slice(pos,pos+columns)
        batch.forEach((n,j)=>{n.x=(j+(Math.min(columns,list.length)-batch.length)/2)*366;n.y=y;place(n)})
        y+=Math.max(...batch.map(n=>n.h))+58
      }
    }
    draw(nodes,wires,{directed:true,map:host.map(),layout})
    if(!nodes.length)$('#context').insertAdjacentHTML('afterend','<div class="no-services">Nie znaleziono aplikacji Spring Boot, kontrolerów ani odbiorców wiadomości.</div>')
  }

  function pathView(){
    const endpoint=endpoints[current]
    const path=trace(endpoint)
    lastTrace=path
    const compact=!!(subset&&path.cross.length)
    const nodes=[],wires=[],seen=new Set()
    const visible=[...path.nodes].filter(([key])=>!compact||path.route.has(key))
    const relevant=path.wires.filter(w=>!compact||(path.route.has(w.from)&&path.route.has(w.to)))
    const remoteKeys=new Set(path.cross.flatMap(w=>[w.from,w.to]))
    const recurring=new Set(relevant.filter(w=>w.from===w.to).map(w=>w.from))
    const depths=visible.map(([,n])=>n.depth)
    const folded=visible.length>3&&visible.length<=15&&unique(depths).length===visible.length
    const title=endpoint.verb+' '+endpoint.path
    const controls=`<div class="trace-actions">
      ${btn('sysEndpoint:'+current,'route','Ścieżka sukcesu','outline','Przepływ')}
      <button class="endpoint-label" data-act="sysChoose" title="${esc(title)}">${verb(endpoint.verb)}<span class="truncate">${esc(endpoint.path)}</span>${icon('chevron-down',14)}</button>
      <span class="spacer"></span>
      <div class="segments">${btn('sysFull','workflow','Wszystkie osiągalne metody',compact?'':'checked','Cały graf · '+path.nodes.size)}
        ${path.cross.length?btn('sysRoute','arrow-right-left','Tylko drogi prowadzące do innych usług',compact?'checked':'','Między serwisami · '+path.cross.length):''}</div></div>
      <div class="trace-caption">${btn('sysRoot','crosshair','Ustaw widok na początku','trace-home',esc(name(endpoint.type)))}
        <span>${unique(visible.map(([,n])=>n.id)).length} typów</span>
        ${path.unknown.length?btn('sysGaps','circle-help','Zobacz nierozpoznane wywołania zdalne','trace-gaps','Nieustalone cele · '+path.unknown.length):''}
        <span class="spacer"></span>${path.cross.map((e,i)=>btn('sysCenter:'+i,'arrow-up-right',e.link.route+' · wyśrodkuj przejście','jump-link',esc(name(e.link.to))+' · '+esc(e.link.protocol))).join('')}
        ${path.cross.length?'':'<span>Brak potwierdzonego przejścia do innej usługi</span>'}</div>`
    context(controls)
    $('#context').classList.add('trace-context')
    for(const [key,n] of visible) {
      const t=types[n.id],m=t.methods[n.mi],svc=serviceOf(t.id)
      const info=unresolved.get(key),remote=path.cross.find(e=>e.from===key)
      const marked=remoteKeys.has(key)||path.root===key
      const note=remote?remote.link.route:info?'Nieustalony cel · '+info.length:recurring.has(key)?'Rekurencja':''
      const footer=note?btn(remote?'sysLink:'+remote.link.id:info?'sysUnresolved:'+key:source(n.id,m.line),
        remote?'arrow-right-left':info?'circle-help':'refresh-cw',note,'nodefoot','<span class="truncate">'+esc(note).replaceAll('/','<wbr>/')+'</span>'):''
      nodes.push({id:key,type:t,col:n.depth,color:color(svc),active:marked,cls:'call-node'+(path.cross.length&&!path.route.has(key)?' branch-node':''),
        label:(n.depth===0?'Start · ':'')+name(t.id),tip:t.qualified+' · '+m.name+'('+m.params+')',
        action:'method:'+key,more:source(n.id,m.line),width:260,foot:footer,
        rows:[{id:'m',tip:'Otwórz źródło · '+m.name+'('+m.params+')',action:source(n.id,m.line),
          html:icon('square-function',14)+'<span class="truncate">'+esc(m.name)+'()</span><small>L'+m.line+'</small>'}]})
    }
    for(const e of relevant){
      const k=e.from+'>'+e.to+'_'+e.kind
      if(seen.has(k)||e.from===e.to)continue
      seen.add(k)
      const l=e.link,remote=e.kind==='remote',dispatch=e.kind==='implementation'
      const description=remote?l.protocol+' · '+l.route:dispatch?'Możliwa implementacja':e.kind==='candidate'?'Możliwe przeciążenie':'Wywołanie'
      const strong=path.route.has(e.from)&&path.route.has(e.to)
      wires.push({from:e.from,to:e.to,source:'m',target:dispatch?'m':'head',
        arrow:true,remote,badge:remote?l.protocol:'',color:remote?'#ffba63':strong?'#58dfc2':'#7187a6',
        dashed:dispatch||e.kind==='candidate'||l.inferred,label:description+' · L'+l.line,
        click:remote?()=>connections(serviceOf(l.from),[l]):()=>host.source(types[dispatch?l.to:l.from].file,l.line)})
    }
    const layout=folded?(list,place)=>{
      const columns=list.length<=4?2:3
      let y=0
      for(let pos=0;pos<list.length;pos+=columns) {
        const batch=list.slice(pos,pos+columns)
        batch.forEach((n,j)=>{n.x=(pos/columns%2===0?j:columns-j-1)*365;n.y=y;place(n)})
        y+=Math.max(...batch.map(n=>n.h))+48
      }
    }:null
    draw(nodes,wires,{directed:true,layout,fold:folded,root:path.root,map:host.map(),gapX:100,gapY:32,top:106})
  }
  function show(){
    $('.no-services')?.remove()
    if(display!=='journey')$('.journey')?.remove()
    if(current<0)overview()
    else if(display==='journey')journey.show(current)
    else pathView()
  }
  function action(act,id,i) {
    switch(act){
      case 'sysMap':return showMap()
      case 'sysOpen':return openService(id)
      case 'sysChoose':{
        if($('#sidebar').hidden)host.showSidebar()
        const input=$('#endpointSearch')
        input.focus();input.select()
        if(!term&&!onlyCross){open=new Set(services.map((s,i)=>i));lists()}
        return
      }
      case 'sysEndpoint':return go(id)
      case 'sysFull':return go(current,'full')
      case 'sysRoute':return go(current,'route')
      case 'sysLast':return go(lastEndpoint)
      case 'sysRoot':return focusNode(lastTrace.root,true)
      case 'sysCenter':return focusNode(lastTrace.cross[id].from,true)
      case 'sysGaps':return connections(-1,lastTrace.unknown)
      case 'sysUnresolved':return connections(-1,unresolved.get(methodKey(id,i)))
      case 'sysLink':return connections(serviceOf(network.transfers[id].from),[network.transfers[id]])
      case 'sysCross':
        onlyCross=!onlyCross;term=''
        return sidebar(current<0?'':current,display)
      case 'sysBranch':
        if(term||onlyCross){term='';onlyCross=false;open=new Set([id]);return sidebar(current<0?'':current,display)}
        if(open.has(id))open.delete(id);else open.add(id)
        return lists()
      case 'sysCollapse':
        open.clear();term='';onlyCross=false
        $('#endpointSearch').value=''
        $('.cross-filter').classList.remove('checked')
        $('.cross-filter').setAttribute('aria-pressed','false')
        return lists()
      case 'sysPair':return connections(id,groups[id].sent.filter(l=>serviceOf(l.to)===i))
      case 'sysConnections':return Number.isFinite(id)?connections(id):host.dialog('Komunikacja między serwisami',internal.map(connectionRow).join('')||'<p>Brak rozpoznanych połączeń między usługami.</p>')
      case 'sysUnknown':return connections(-1,network.transfers.filter(l=>l.target<0))
      default:return journey.action(act,id,i)
    }
  }
  return {sidebar,show,action,go,initial:lastEndpoint,endpointId:(id,i,route)=>endpoints.findIndex(e=>e.type===id&&e.method===i&&(!route||route===e.verb+' '+e.path))}
}
