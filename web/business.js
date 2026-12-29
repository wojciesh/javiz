import {integration,operationLabel} from './technology.js'

export const notes=[
  ['Pamięć podręczna','timer','#b69bff','Dane mogą pochodzić z pamięci podręcznej. W Szczegółach sprawdzisz obsługę trafienia i odświeżenia.'],
  ['Walidacja i warunki wstępne','circle-check','#7ebdff','Przebieg zakłada, że dane spełniają warunki potrzebne do dalszych operacji.'],
  ['Obsługa błędów','triangle-alert','#edb571','Te zdarzenia mogą przerwać lub zmienić przebieg. Obsługę błędu rozwiniesz w Szczegółach.'],
  ['Dostęp i uwierzytelnienie','key-round','#ec9cc9','Kod ustala tożsamość lub uprawnienia potrzebne do wykonania operacji.'],
  ['Operacje techniczne','settings','#9fafc5','Krok obejmuje również operacje pomocnicze. Ich kolejność zobaczysz w Szczegółach.'],
  ['Zlecenie pracy w tle','zap','#f296c4','Wynik zleconego zadania może być dostępny dopiero po wysłaniu odpowiedzi.']
]
const CACHE=0,CHECK=1,ERROR=2,ACCESS=3,TECH=4,ASYNC=5
const cache=/cache|caching|memoiz/i
const checks=/^(?:require|validate|verify|assert|ensureReady|check(?:Not|Valid|Required))|Validator$|ReadinessGate|MaintenanceMarker/
const technical=/PagingRules|PayloadBuilder|Configuration|Properties|(?:Uri|Url|Request|Header|Dsl)Builder|(?:Http|Exchange)Client$|ThreadLocal|RequestContext|RuntimeMode|(?:Data|Page|Request|Input|State)Normalizer|ErrorTranslation|Exception$|(?:Metric|Metrics|Telemetry|Logging|ClientFactory|ClientProvider)$/
const housekeeping=/^(?:exchange|executeWithRetry|withClient|withEsErrorTranslation|prepareHeaders|currentAuthorizationHeader|addAuthorization|buildRequest|build.*(?:Url|Uri)|getRequest|getBody|log[A-Z]|isDemoOffline|wasRetired|client|opsFor|indexOps|initialize|ensureInitialized|ensure.*IndexExists|ensure.*DocumentExists|normalize)/
const readWrite=/^(?:read|find|load|save|write|update|delete|list|search|store|fetch|resolve|create|publish|send|reserve|release|process|apply|charge|cancel|notify|confirm|refund|approve|reject|submit|persist|calculate|reindex|refresh|generate|grant|assign|remove|copy|transfer|filter|merge|import|export|upload|download|schedule|start|stop|emit|count|insert|register|dispatch|handle|enrich|build|put|post|patch|get[A-Z])/
const primary=/(?:Service|UseCase|Facade|Repository|Client|Gateway|Processor|Handler|Command|Port|Publisher|Sender)$/
const failure=arm=>{
  const last=arm.body.at(-1)
  return last?.kind==='fail'||last?.kind==='return'&&/^[45]\d\d$/.test(last.text)||
    arm.body.some(op=>/^(?:badRequest|notFound|forbidden|internalServerError|throwIf|rejectWithError)$/.test(op.text))
}
function effect(body){
  return body.some(op=>{
    switch(op.kind){
      case 'external':case 'async':return !cache.test(op.text)&&!checks.test(op.text.split('.').at(-1))
      case 'invoke':return readWrite.test(op.text)&&!housekeeping.test(op.text)
      case 'if':case 'switch':case 'loop':case 'try':case 'callback':return op.arms.some(a=>!failure(a)&&effect(a.body))
      case 'value':return !/^(?:null|false|true|(?:Optional|List|Map|Set)\.empty\(|ResponseEntity\.)/.test(op.text)
      default:return false
    }
  })
}
function decision(s,t,m){
  const {kind,text,arms}=s.op
  if(/^(?:!?refreshed|!?success)$/.test(text))return TECH
  if(cache.test(text)||cache.test(t.name))return CACHE
  if(kind==='catch')return ERROR
  if(kind==='guard')return arms.some(failure)?ERROR:CHECK
  if(kind==='logic')return CHECK
  if(!s.business||technical.test(t.name)||housekeeping.test(m.name)||checks.test(t.name)||checks.test(m.name))return TECH
  if(/(?:\b(?:isNull|nonNull|isBlank|isEmpty|isPresent|isValid|isNotBlank|isNotEmpty|hasText)\s*\(|\bnull\b|Wartość jest dostępna|requestContext|header|timeout|retry|isDemoOffline|\.found\(|\.statusCode\(|exception|error|failed|fallback)/i.test(text))return CHECK
  const allowed=arms.flatMap((arm,i)=>failure(arm)?[]:[i])
  if(allowed.length<2||!allowed.includes(s.choice.selected))return ERROR
  if(kind!=='switch'&&!arms.some(a=>effect(a.body))&&!arms.some(a=>a.body.at(-1)?.text==='204'))return CHECK
  return allowed
}

function prominent(s,t,m,depth){
  if(!s.business)return false
  if(s.kind==='external')return depth<=4
  if(depth<=2)return true
  const operation=readWrite.test(m.name)&&m.access!=='private'
  if(depth<=4)return primary.test(t.name)||operation
  return depth<=7&&primary.test(t.name)&&operation
}

function reason(t,name,tech,depth){
  if(depth>1&&/(?:IndexOperations|DatasetAccess|Index(?:er)?State(?:Provider|Factory)|StateStoreProvider|ProgressStore|ClientAccess)$/.test(t.name))return TECH
  if(cache.test(name)||cache.test(t.name)||tech?.name==='Pamięć podręczna')return CACHE
  if(checks.test(name)||checks.test(t.name))return CHECK
  if(/AuthorizationHeader|RequestContext|AccessGuard|AccessControl|AuthorizationProvider/.test(t.name)||/^(?:addAuthorization|currentAuthorization)/.test(name))return ACCESS
  if(technical.test(t.name)||housekeeping.test(name)||tech?.name==='Jackson'||tech?.name==='Spring HTTP')return TECH
  return null
}

// Zachowaj kolejność z planu. Zakresy kończą się przy powrocie z konkretnego
// wywołania, również jeśli ta sama metoda występuje w scenariuszu kilka razy.
export function businessPath(types,steps,start,offset=0){
  const result=[],stack=[]
  function note(owner,kind,s,text){
    if(!owner)return
    owner.notes??=new Map()
    if(!owner.notes.has(kind))owner.notes.set(kind,new Map())
    const list=owner.notes.get(kind)
    const key=s.id+':'+s.line+':'+text
    if(!list.has(key))list.set(key,{id:s.id,line:s.line,text})
  }
  for(const [i,s] of steps.entries()){
    while(stack.length&&stack.at(-1).end<=i+offset)stack.pop()
    const frame=stack.at(-1)
    const t=types[s.id],m=t.methods[s.mi]
    const parent=frame?.owner||start
    const tech=integration(s,t)
    const external=s.kind==='external'
    const name=external?s.title.split('.').at(-1).replace('()',''):m.name
    const title=external?s.title:t.name+'.'+name+'()'
    const depth=s.depth-(frame?.base||0)
    const grouped=frame?.group
    const keep=(data={})=>{
      const row={...s,...data,business:true}
      result.push(row)
      return row
    }
    if(s.kind==='decision'){
      const d=decision(s,t,m)
      const details=s.op.arms.filter(failure).map(a=>a.body.at(-1)?.text).filter(Boolean)
      const message=(s.op.kind==='catch'?s.op.arms.slice(1).map(a=>a.label).join(', '):s.op.text)+
        (details.length?' → '+details.join(', '):'')
      if(Array.isArray(d)&&!grouped&&depth<=4){
        keep({allowed:d})
        if(d.length<s.op.arms.length)note(parent,ERROR,s,message)
      }else note(parent,Array.isArray(d)?TECH:d,s,message||title)
      continue
    }
    if(s.kind==='rules'||s.kind==='statement')continue
    if(s.kind==='remote'&&!s.target&&s.link.route==='HTTP …'&&parent&&parent!==start){
      note(parent,TECH,s,'HTTP · '+title)
      continue
    }
    if(s.kind==='async'&&s.caller==null&&depth>1){
      note(parent,ASYNC,s,title+' · '+s.title)
      continue
    }
    if(s.kind==='cycle'&&depth>3){note(parent,TECH,s,'Cykl · '+s.title);continue}
    if(!external&&s.kind!=='call'){
      const row=keep()
      if(s.kind==='remote'&&s.target){
        // Początek zdalnego kontrolera ma własną głębokość i własne adnotacje.
        stack.push({end:s.methodEnd??i+offset+1,owner:row,base:s.depth+1})
      }
      continue
    }
    let owner=parent,group=grouped
    const why=reason(t,name,tech,depth)
    const label=tech&&operationLabel(tech,name)
    const previous=result.at(-1)
    const duplicate=parent?.summary&&parent.summary===s.summary
    if(label&&previous?.tech===tech&&previous.id===s.id&&previous.mi===s.mi&&previous.caption===label&&
        /^(Odczyt|Sprawdzenie)/.test(label)){
      owner=previous
      group=tech
      note(owner,TECH,s,'Kolejny odczyt · '+title)
    }else if(grouped&&(!tech||tech===grouped)){
      if(why!==null||tech||external)note(parent,why??TECH,s,title)
    }else if(why!==null||external&&/^IndexOperations\./.test(title)){
      note(parent,why??TECH,s,title)
    }else if(label&&tech!==grouped){
      owner=keep({tech,caption:label})
      group=tech
    }else if(!duplicate&&!grouped&&prominent(s,t,m,depth)){
      owner=keep()
    }else if(tech||s.business)note(parent,TECH,s,title)
    if(!external){
      for(const a of m.annotations){
        if(cache.test(a))note(owner,CACHE,s,'@'+a)
        if(/^(?:Transactional|Retryable|CircuitBreaker|Timed)$/.test(a))note(owner,TECH,s,'@'+a)
      }
      stack.push({end:s.methodEnd,owner,group,base:frame?.base||0})
    }
  }
  // Weryfikacja tokenu lub odczyt ustawienia może być całą treścią endpointu.
  if(start&&!result.length){
    const only=steps.find(s=>{
      if(s.kind!=='call'&&s.kind!=='external')return false
      const t=types[s.id],m=t.methods[s.mi]
      return s.depth<=1&&m.returns&&m.returns!=='void'&&!m.boiler&&
        !cache.test(t.name+m.name+(s.title||''))&&!housekeeping.test(m.name)
    })
    if(only)result.push({...only,business:true})
  }
  return result
}
