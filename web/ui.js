export const $ = sel => document.querySelector(sel)
export const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const icon = (name, size=16) => `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="icons.svg#${name}"></use></svg>`
export const btn = (act, ico, title, cls='', label='') =>
  `<button class="${cls}" data-act="${act}" aria-label="${esc(title)}" title="${esc(title)}">${ico?icon(ico):''}${label}</button>`
export const roles = {
  microservice:['Mikroserwis','server','#52d9c0'],
  controller:['Kontroler','globe','#b494ff'], service:['Serwis','layers','#45debf'],
  scheduler:['Harmonogram','clock-3','#ffb45c'], repository:['Repozytorium','database','#65acff'],
  entity:['Encja','box','#70c1ff'], dto:['DTO','braces','#8fbbff'],
  component:['Komponent','component','#74ddcf'], application:['Aplikacja','circle-play','#91d773'],
  config:['Konfiguracja','settings','#b5bbcc'], client:['Klient','plug','#fb90bb'],
  listener:['Nasłuch','radio','#ed9ffb'], advice:['Obsługa błędów','triangle-alert','#fe8f92'],
  mapper:['Mapper','shuffle','#e7c56e'], enum:['Enum','list','#f2be69'],
  interface:['Interfejs','brackets','#7bd4f9'], record:['Rekord','braces','#acbafe'],
  annotation_type:['Adnotacja','bookmark','#e7b6fc'], class:['Klasa','box','#9db2d5'],
  module:['Moduł','boxes','#45debf'], package:['Pakiet','package','#93baff'],
  file:['Plik','file-code-2','#acbbd4']
}
export const role = type => roles[type.role] || roles.class
export const mark = (type,size=15) => `<span class="mark" style="color:${role(type)[2]}">${icon(role(type)[1],size)}</span>`
export const featKinds = {
  http:['Endpointy HTTP','globe','#b494ff'], schedule:['Harmonogramy','clock-3','#ffb45c'],
  thread:['Wątki i async','zap','#63c7fc'], event:['Zdarzenia','radio','#f694ce'],
  bean:['Beany','box','#45debf'], transaction:['Transakcje','database','#89abff'],
  client:['Klienci HTTP','plug','#fb90bb'], cache:['Pamięć podręczna','hard-drive','#e7c56e'],
  exception:['Obsługa wyjątków','triangle-alert','#fe8f92']
}
export const featureInfo = kind => featKinds[kind==='async'?'thread':kind] || ['Spring','leaf','#91d773']
export const linkLabels = {
  call:'Wywołanie', field:'Pole', inject:'Konstruktor', signature:'Sygnatura', uses:'Typ lokalny',
  new:'Tworzenie', implements:'Implementacja', extends:'Dziedziczenie', nested:'Zagnieżdżenie', permits:'Dozwolony podtyp'
}
export function methodIcon(m) {
  const f=m.features.find(f=>['http','schedule','async','event','thread','bean'].includes(f.kind))
  if (f?.kind==='http') {
    const verb=f.detail.split(' ')[0]
    return `<small class="verb ${verb}">${verb==='DELETE'?'DEL':esc(verb)}</small>`
  }
  if(f) return icon(featureInfo(f.kind)[1],14)
  return `<i class="function">ƒ</i>`
}
export const isBoiler = a=>['Data','Getter','Setter','Builder','SuperBuilder','Slf4j','Log','ToString','NoArgsConstructor','AllArgsConstructor','RequiredArgsConstructor','EqualsAndHashCode','Value','With','Accessors'].includes(a)
export function highlight(lines) {
  let comment=false,block=false
  const token=/\/\/.*|\/\*|\*\/|"""|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|@[\w.]+|\b(?:package|import|public|private|protected|final|abstract|static|class|interface|record|enum|extends|implements|void|if|else|throw|throws|try|catch|finally|return|new|for|while|do|switch|case|break|continue|default|var|instanceof|this|super|true|false|null|int|double|long|float|byte|short|char|boolean|synchronized|volatile|sealed|permits|yield)\b|\b[\d.]+\b|\b[A-Z]\w*\b|\b\w+(?=\s*\()/g
  return lines.map(line=>{
    let result='', pos=0
    const code=(c,s)=>'<span class="src-'+c+'">'+esc(s)+'</span>'
    while(pos<line.length) {
      if(comment||block) {
        const end=block?'"""':'*/', i=line.indexOf(end,pos)
        result+=code(block?'str':'comment',line.slice(pos,i<0?undefined:i+end.length))
        if(i<0) break
        pos=i+end.length
        block=comment=false
        continue
      }
      token.lastIndex=pos
      const m=token.exec(line)
      if(!m) {result+=esc(line.slice(pos));break}
      const s=m[0]
      result+=esc(line.slice(pos,m.index))
      if(s==='/*') comment=true
      if(s==='"""') block=true
      const css=s.startsWith('/')?'comment':/^["']/.test(s)?'str':s.startsWith('@')?'ann':/^[A-Z]/.test(s)?'type':/^\d/.test(s)?'num':line[token.lastIndex]==='('?'func':'key'
      result+=code(css,s)
      pos=token.lastIndex
    }
    return result
  })
}
