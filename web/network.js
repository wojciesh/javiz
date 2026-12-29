// Graf metod i możliwych przejść między usługami. Kluczem jest para (typ, metoda).
export const methodKey=(id,method)=>id+':'+method
const signature=m=>m.params.replace(/\s+\w+(?=,|$)/g,'').replaceAll(' ','')
export function indexNetwork(project,visible=()=>true){
  const {types,files,links,network}=project
  const {services,endpoints,transfers}=network
  const moduleOf=id=>types[id]?files[types[id].file].module:null
  const serviceOf=id=>services.findIndex(s=>s.module===moduleOf(id))
  const edges=new Map(),children=new Map()
  function append(map,key,value){
    if(!map.has(key))map.set(key,[])
    map.get(key).push(value)
  }
  function edge(l,kind){
    const from=methodKey(l.from,l.method),to=methodKey(l.to,l.target)
    if(!edges.get(from)?.some(e=>e.to===to&&e.kind===kind&&e.line===l.line))
      append(edges,from,{from,to,kind,line:l.line,link:l})
  }
  const main=id=>types[id]&&!files[types[id].file].test
  for(const l of links){
    if(!main(l.from)||!main(l.to))continue
    if(l.kind==='extends'||l.kind==='implements')append(children,l.to,l.from)
    if(l.method<0||!visible(l))continue
    if(l.kind==='call'){
      if(l.target>=0)edge(l,'call')
      else {
        const possible=types[l.to].methods.flatMap((m,i)=>m.name===l.label?[i]:[])
        for(const target of possible)edge({...l,target},'candidate')
      }
    }
    if(l.kind==='new'){
      const t=types[l.to]
      t.methods.forEach((m,target)=>{
        if(m.name===t.name&&m.returns===''&&visible({...l,kind:'call',target}))edge({...l,target},'constructor')
      })
    }
  }
  // Rozwiń również interfejsy pośrednie. Nie łącz implementacji na podstawie samej nazwy metody.
  for(const [id,direct] of children){
    const descendants=new Set(direct)
    for(const child of descendants)for(const next of children.get(child)||[])descendants.add(next)
    const t=types[id]
    t.methods.forEach((method,mi)=>{
      if(method.access==='private'||!method.returns)return
      for(const to of descendants) {
        const impl=types[to]
        const named=impl.methods.map((m,i)=>({m,i})).filter(({m})=>m.name===method.name&&m.access!=='private')
        for(const {m,i} of named){
          if(signature(m)!==signature(method))continue
          const l={from:id,method:mi,to,target:i,line:m.line}
          if(visible({...l,kind:'call'})){
            edge(l,'implementation')
          }
        }
      }
    })
  }
  const internal=[]
  for(const [id,l] of transfers.entries()){
    if(l.to>=0&&l.target>=0)edge({...l,id},'remote')
    if(serviceOf(l.from)>=0&&serviceOf(l.to)>=0&&serviceOf(l.from)!==serviceOf(l.to))internal.push({...l,id})
  }
  // Wyszukiwanie wstecz od granic serwisów pozwala filtrować endpointy bez rozwijania każdego grafu.
  const backwards=new Map()
  for(const group of edges.values())for(const e of group)append(backwards,e.to,e.from)
  function origins(link){
    const sources=new Set([methodKey(link.from,link.method)])
    for(const k of sources)for(const parent of backwards.get(k)||[])sources.add(parent)
    return endpoints.flatMap((e,id)=>sources.has(methodKey(e.type,e.method))?[id]:[])
  }
  const crossing=new Set(internal.filter(l=>l.target>=0).map(l=>methodKey(l.from,l.method)))
  for(const k of crossing)for(const parent of backwards.get(k)||[])crossing.add(parent)
  return {services,endpoints,internal,serviceOf,origins,
    implementations:(id,mi)=>(edges.get(methodKey(id,mi))||[]).filter(e=>e.kind==='implementation').map(e=>e.link),
    crosses:e=>crossing.has(methodKey(e.type,e.method))}
}
