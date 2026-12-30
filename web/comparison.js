// Dwa powiązane warunki można porównać jako jedną decyzję, gdy adapter tłumaczy
// liczbowy wynik wywołania na boolean, a klient sprawdza ten wynik bezpośrednio.
function translatedDecision(rows,index){
  const guard=rows[index],decision=rows[index-1]
  if(guard.op?.kind!=='guard'||decision?.op?.kind!=='if'||decision.op.arms.length!==2)return
  const values=decision.op.arms.map(a=>a.body.length===2&&a.body[0].kind==='value'&&a.body[1].kind==='return'?a.body[0].text:'')
  if(!values.every(v=>/^-?\d+$/.test(v)))return
  const terminal=rows.slice(0,index-1).findLast(s=>s.kind==='call'&&s.id===decision.id&&s.mi===decision.mi)
  const adapter=rows.slice(0,index-1).findLast(s=>s.kind==='call'&&s.id===terminal?.caller&&s.caller===guard.id)
  if(!adapter||!terminal||!adapter.roles.some(r=>r.pattern.kind==='Adapter'))return
  const test=adapter.value?.match(/^(?:[\w$]+\.)*([\w$]+)\(.*\) (==|!=) (-?\d+)$/)
  const predicate=guard.choice.title.match(/^\(*(!?)(?:[\w$]+\.)*([\w$]+)\(.*\)\)*$/)
  if(!test||!predicate||test[1]+'()'!==terminal.name||predicate[2]+'()'!==adapter.name)return
  const arms=values.map(v=>{
    const yes=(v===test[3])===(test[2]==='==')
    return yes===!predicate[1]?0:1
  })
  if(arms[0]===arms[1]||arms[decision.choice.selected]!==guard.choice.selected)return
  return {decision,arms,values}
}

export function alternatives(path){
  const {steps,run}=path
  const byKey=new Map(run.choices.map(choice=>[choice.key,{choice}]))
  for(const [i,s] of steps.entries()){
    if(s.choice)byKey.set(s.choice.key,{choice:s.choice,step:s,translated:translatedDecision(steps,i)})
  }
  for(const {translated} of byKey.values())if(translated)byKey.delete(translated.decision.choice.key)
  const options=[]
  for(const {choice:c,step,translated} of byKey.values()){
    c.options.forEach((value,k)=>{
      if(k===c.selected)return
      const overrides=new Map(path.picks).set(c.key,k)
      if(translated)overrides.set(translated.decision.choice.key,translated.arms.indexOf(k))
      const arm=step?.op.arms[k].body,exit=arm?.at(-1)
      const status=exit?.kind==='fail'&&exit.site>=100?String(exit.site):exit?.kind==='return'?exit.text:''
      const score=translated?9:status&&arm?.length>1?6:step?.op.kind==='switch'?4:status?3:step?.op.kind==='logic'?0:1
      const label=`L${c.line} · ${c.title} → ${value}${status&&/^\d{3}$/.test(status)?' · HTTP '+status:''}`
      options.push({choice:c,k,label,overrides,score,translated})
    })
  }
  return options.sort((a,b)=>a.choice.at-b.choice.at)
}

export function comparison(path,option,trace){
  if(!option)return {a:path,b:null,split:Infinity,length:path.steps.length}
  const b=trace(path.entry,option.overrides)
  const length=Math.max(path.steps.length,b.steps.length)
  let split=0
  while(split<length){
    const l=path.steps[split],r=b.steps[split]
    if(!l||!r||l.id!==r.id||l.mi!==r.mi||l.kind!==r.kind||l.line!==r.line||l.title!==r.title||
      l.choice?.selected!==r.choice?.selected)break
    split++
  }
  // Rozgałęzienie może zmieniać tylko wartość zwracaną przez metodę.
  return {a:path,b,split:Math.min(length-1,split),length}
}
