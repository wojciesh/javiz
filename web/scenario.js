import {methodKey} from './network.js'

const empty={body:[],summary:'',input:'',status:''}
const ignored=/^(?:hashCode|equals|toString|builder|toBuilder|values|valueOf|toDto|fromDto|copyOf|empty|getClass)$/
const auxiliary=/cache|logger|logging|diagnostic|properties|exception|telemetry|metric|headerprovider|mapper|configuration|constants|utils?$/i
const infrastructure=/^(?:warn|log(?:[A-Z]|$)|debug|trace|recordMetric|toDto|fromDto|mapTo|toJson|fromJson|toString|checkNotNull|registerFailure|throwIf)/
const operation=/^(?:require|validate|authorize|authenticate|verify|register|check|refresh|approve|load|process|resolve|compute|calculate|create|merge|persist|save|update|delete|send|publish|encode|decode|convert|assign|apply|reserve|fetch|store|write|filter|build|charge|refund|transform|cancel|notify|confirm|order|upload|execute|handle|grant|lookup)/
const dataType=t=>['dto','record','entity','enum','config','mapper','annotation_type'].includes(t.role)
const clientCall=/^(?:uri|exchange|getForObject|getForEntity|postForEntity|postForObject|patchForObject|send|convertAndSend|sendAsync|get|put|post|patch|delete)$/
const keyOf=op=>op.text.split('.').at(-1)
const targetType=type=>type.replace(/^(?:ResponseEntity|HttpEntity|Mono|CompletableFuture|Callable|DeferredResult|CompletionStage)<(.+)>$/,'$1')

function business(t,m,depth) {
  if(!m||m.boiler||dataType(t)||ignored.test(m.name)||auxiliary.test(t.name)||infrastructure.test(m.name))return false
  if(/cache|^currentAuthorization|^getHeader|^buildRequest|^consulKey|^requireNotBlank|^getToken/i.test(m.name))return false
  if(depth===1)return true
  if(m.access==='private')return operation.test(m.name)&&depth<5&&!/^build.*(?:Url|Uri|Request)/.test(m.name)
  if(t.role==='component'&&depth<=3&&!/^get[A-Z]/.test(m.name))return true
  return ['service','client','repository','controller','listener'].includes(t.role)||
    operation.test(m.name)||/(?:Provider|Registry|Resolver|Processor|Handler|Calculator|Gateway|Validator|Adapter|Repository|Facade|UseCase|Factory)$/.test(t.name)
}

function resultOf(m,plan,ret) {
  if(ret.failed)return ret
  const variable=/ResponseEntity|HttpEntity|ServerResponse|ModelAndView|HttpServletResponse/.test(m.returns+m.params)
  const status=ret.status||plan.status||(variable?'':'200')
  const type=['204','205','304'].includes(status)?'void':targetType(targetType(m.returns))
  return {status,type,implicit:!ret.status&&!plan.status&&!!status,line:ret.line||plan.line||m.line}
}

export function scenarios(project,network){
  const {types,files,program}=project
  const plans=new Map(program.methods.map(p=>[methodKey(p.type,p.method),p]))
  const remotes=new Map()
  project.network.transfers.forEach((l,id)=>{
    const key=methodKey(l.from,l.method)
    if(!remotes.has(key))remotes.set(key,[])
    remotes.get(key).push({...l,id})
  })
  const planOf=(type,mi)=>plans.get(methodKey(type,mi))||empty
  const name=id=>network.services[network.serviceOf(id)]?.name||files[types[id].file].module
  const service=id=>network.serviceOf(id)
  function run(endpoint,picks=new Map()){
    const steps=[],choices=[],stack=new Set(),calls=[]
    let visited=0,truncated=false
    const add=(frame,kind,line,data={})=>{
      const row={kind,id:frame.id,mi:frame.mi,line,depth:frame.depth,service:service(frame.id),business:true,
        loop:frame.loop||'',...data}
      steps.push(row)
      return row
    }
    function choose(frame,where,title,options,preferred=0,configurable=true){
      const key=frame.key+'/'+where
      const value=picks.get(key)??preferred
      const selected=options[value]!==undefined?value:preferred
      const entry={key,title,options,selected,preferred,id:frame.id,mi:frame.mi,line:frame.at,at:steps.length}
      if(configurable)choices.push(entry)
      return entry
    }
    function execute(id,mi,parent,site,where,forced=false){
      const t=types[id],m=t.methods[mi]
      const callback=!parent&&where==='root'&&endpoint.body!=null
      const plan=callback?{...empty,line:endpoint.line,body:endpoint.body}:planOf(id,mi)
      const key=methodKey(id,mi),depth=parent?parent.depth+1:0
      if(!m)return {}
      if(stack.has(key)){
        add(parent,'cycle',site.line,{title:t.name+'.'+m.name+'()',business:true})
        return {cycle:true}
      }
      if(depth>100||++visited>1800){truncated=true;return {}}
      const frame={id,mi,depth,statuses:new Map(),key:parent?parent.key+'/'+where+'@'+key:key,at:plan.line||m.line,
        loop:parent?.loop||'',pending:[...(remotes.get(key)||[])],deferred:[],forks:[],
        visible:forced||depth===1||business(t,m,depth)}
      let caption=plan.summary,contract=''
      if(!callback&&!plan.body.length&&!frame.pending.length) {
        const choices=network.implementations(id,mi).filter(l=>!stack.has(methodKey(l.to,l.target)))
        if(choices.length){
          const preferred=Math.max(0,choices.findIndex(l=>!/(Demo|Test|Mock|Fallback|Offline|NoOp|Stub|Fake)/i.test(types[l.to].name)))
          const pick=choices.length===1?0:choose(frame,'dispatch',t.name+'.'+m.name+'()',choices.map(l=>types[l.to].name),preferred).selected
          const l=choices[pick]
          contract=t.name
          stack.add(key)
          const result=execute(l.to,l.target,parent,{...site,contract,summary:caption},where+'-impl',forced)
          stack.delete(key)
          return result
        }
      }
      if(!forced && (m.annotations.includes('Async')||t.annotations.includes('Async'))&&parent&&parent.id!==id){
        add(frame,'async',frame.at,{title:t.name+'.'+m.name+'()',summary:caption,caller:parent.id,callLine:site.line})
        return {}
      }
      const show=!forced&&parent
      if(show) {
        const row=add(frame,'call',frame.at,{summary:caption||site.summary||'',contract:site.contract||'',
          caller:parent.id,callLine:site.line,business:business(t,m,depth)})
        calls.push(row)
        frame.call=row
      }
      stack.add(key)
      if(!m.boiler){
        if(!callback&&!plan.body.length)for(const l of frame.pending)transfer(frame,l,'proxy'+l.id)
        frame.exit=block(frame,plan.body,'main')
        // Metoda pomocnicza może tylko zbudować żądanie, które wyśle jej wywołujący.
        if(parent&&/Request\w*Spec/.test(m.returns))parent.deferred.push(...frame.deferred)
        else while(frame.deferred.length&&!truncated)frame.deferred.shift()()
      }
      stack.delete(key)
      if(frame.call){
        frame.call.methodEnd=steps.length
        frame.call.value=frame.exit?.value
        if(frame.exit?.failed)frame.call.exception=frame.exit
      }
      for(const row of frame.forks){
        row.methodEnd=steps.length
        row.methodExit=frame.exit
      }
      if(!parent&&endpoint.group)return frame.exit?.failed?{...frame.exit,status:''}:{line:frame.exit?.line||(callback?endpoint.line:m.end)}
      return resultOf(m,plan,frame.exit||{})
    }
    function transfer(frame,l,where){
      const message=l.protocol!=='HTTP'
      const request=add(frame,message?'message':'remote',l.line,{link:l,target:l.to>=0?name(l.to):'',title:l.route})
      if(message||l.target<0||l.to<0)return
      const result=execute(l.to,l.target,frame,{line:l.line},where+'-remote',true)
      request.methodEnd=steps.length
      if(!result.cycle&&!truncated)add(frame,'reply',result.line||l.line,{id:l.to,mi:l.target,service:service(l.to),result,target:name(frame.id),link:l})
    }
    function invocation(frame,op,where){
      const method=keyOf(op)
      const target=program.targets[op.site]
      const dest=target&&types[target.type]
      if(frame.deferred.length&&/^(retrieve|exchange|exchangeToMono|exchangeToFlux)$/.test(method)){
        frame.deferred.shift()()
        return
      }
      if(clientCall.test(method)){
        // .uri(...) określa adres, a wysyłka następuje dopiero po przygotowaniu nagłówków.
        const found=frame.pending.find(l=>l.line===op.line)
        const builder=/^(RestClient|WebClient)\./.test(op.text)&&/^(get|post|put|delete|patch)$/.test(method)
        if(found&&!builder){
          frame.pending=frame.pending.filter(l=>l!==found)
          if(method==='uri')frame.deferred.push(()=>transfer(frame,found,where))
          else transfer(frame,found,where)
          return
        }
        if(builder)return
      }
      if(dest){
        if(target.method>=0){
          return execute(dest.id,target.method,frame,op,where)
        }
        const variants=dest.methods.map((m,i)=>({m,i})).filter(({m})=>m.name===method&&!m.boiler)
        if(variants.length){
          const picked=variants.length===1?0:choose(frame,where,method+'()',variants.map(({m})=>m.params||'()')).selected
          return execute(dest.id,variants[picked].i,frame,op,where)
        }else if(!dataType(dest)&&dest.role==='repository'){
          add(frame,'external',op.line,{title:dest.name+'.'+method+'()',role:dest.role})
        }
      }else if(op.kind==='external'&&!/^(?:getClass|toString|equals|hashCode|method)$/.test(method)&&!op.text.startsWith('ObjectProvider.')){
        add(frame,'external',op.line,{title:op.text+'()',business:!auxiliary.test(op.text)&&!infrastructure.test(method)})
      }
    }
    function fork(frame,op,where){
      const configurable=!['guard','catch','logic'].includes(op.kind)
      const choice=choose(frame,where,op.text,op.arms.map(a=>a.label),op.site,configurable)
      const pick=choice.selected
      const visible=op.kind!=='logic'&&(frame.visible||frame.depth<=2||/cached|cacheHit|isValid|authorized/i.test(op.text))
      const row=add(frame,'decision',op.line,{business:visible||pick!==op.site,choice,op,start:steps.length+1})
      frame.forks.push(row)
      const exit=block(frame,op.arms[pick].body,where+'-'+pick+'.')
      row.end=steps.length
      // Nie znamy hierarchii wyjątków ani rzeczywistej obsługi w catch.
      row.exit=op.kind==='catch'&&!pick&&exit?.failed?{...exit,status:'',caught:true}:
        op.kind==='switch'&&exit?.break?null:exit
      if(row.exit?.failed&&choice.selected!==choice.preferred)row.exit.chosen=true
      if(!row.business&&op.kind!=='logic'){
        for(let i=row.start;i<row.end;i++)if(steps[i].business){row.business=true;break}
      }
      return row.exit
    }
    function block(frame,ops,prefix){
      for(const [i,op] of ops.entries()){
        if(truncated)return {}
        const where=prefix+i
        frame.at=op.line
        switch(op.kind){
          case 'invoke':case 'external':{
            const start=steps.length
            const result=invocation(frame,op,where)
            const previous=ops[i-1]
            if(previous?.kind==='new'&&previous.line===op.line&&steps[start]?.kind==='call')
              steps[start].created=previous.text
            if(propagates(result))return result
            break
          }
          case 'new':{
            const target=program.targets[op.site]
            if(!target)break
            const t=types[target.type],constructors=t.methods.flatMap((m,mi)=>!m.returns&&!m.boiler?[mi]:[])
            if(constructors.length===1&&!dataType(t)){
              const result=execute(t.id,constructors[0],frame,op,where)
              if(propagates(result))return result
            }
            break
          }
          case 'if':case 'switch':case 'guard':case 'catch':case 'logic':{
            const result=fork(frame,op,where)
            if(result)return result
            break
          }
          case 'statement':add(frame,'statement',op.line,{title:op.text,business:false});break
          case 'status':{
            const [name,value]=op.text.split('=')
            frame.statuses.set(name,value)
            break
          }
          case 'return':return {line:op.line,status:op.text.startsWith('@')?frame.statuses.get(op.text.slice(1)):op.text,
            value:ops[i-1]?.kind==='value'?ops[i-1].text:''}
          case 'fail':return {failed:true,line:op.line,value:op.text,id:frame.id,mi:frame.mi,status:op.site>=100?String(op.site):''}
          case 'break':return {break:true,line:op.line}
          case 'skip':return {skip:true,line:op.line}
          case 'try':{
            const result=block(frame,op.arms[0].body,where+'t')
            const last=block(frame,op.arms[1].body,where+'f')
            if(last||result)return last||result
            break
          }
          case 'loop':case 'callback':{
            const before=frame.loop
            if(op.kind==='loop'){
              frame.loop=op.text||'Pętla'
              const checks=op.arms[0].body.filter(o=>o.kind==='guard')
              if(checks.length>=2&&!auxiliary.test(types[frame.id].name))add(frame,'rules',op.line,{checks})
            }
            const result=block(frame,op.arms[0].body,where+'c')
            frame.loop=before
            if(op.kind==='loop'&&result&&!result.skip&&!result.break)return result
            break
          }
          case 'async':add(frame,'async',op.line,{title:op.text+'()'});break
        }
      }
    }
    // Domyślna symulacja jednej iteracji lub jednej implementacji może kończyć się
    // wyjątkiem. Poza daną metodą przenosimy jawny status albo wybrany wariant błędu.
    function propagates(result){
      return result?.failed&&(result.status||result.chosen)
    }
    const root=types[endpoint.type],m=root.methods[endpoint.method],plan=planOf(endpoint.type,endpoint.method)
    const result=execute(root.id,endpoint.method,null,null,'root',true)
    if(!steps.some(s=>s.business)) {
      const first=calls.find(s=>!types[s.id].methods[s.mi].boiler)
      if(first)first.business=true
    }
    return {root,m,plan,steps,choices,result,truncated}
  }
  // Alternatywę obliczamy dopiero po rozwinięciu, w tym samym kontekście wywołania.
  // Zakres kończy się przy złączeniu gałęzi albo przy wcześniejszym wyjściu z metody.
  function preview(endpoint,picks,row,arm){
    const overrides=new Map(picks).set(row.choice.key,arm)
    const alt=run(endpoint,overrides)
    const branch=alt.steps.find(s=>s.choice?.key===row.choice.key)
    if(!branch)return {steps:[],truncated:true}
    const remainder=row.exit&&!branch.exit&&!row.exit.skip&&!row.exit.break
    const end=remainder?branch.methodEnd:branch.end
    return {steps:alt.steps.slice(branch.start,end),offset:branch.start,picks:overrides,
      exit:remainder?branch.methodExit:branch.exit,truncated:alt.truncated&&end===alt.steps.length}
  }
  return {run,preview,name,service}
}
