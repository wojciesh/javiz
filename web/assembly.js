import {esc} from './ui.js'

const compact=(text,n)=>text.length>n?text.slice(0,n-1)+'…':text
const round=n=>Math.round(n*10)/10
const pi=Math.PI

// Rzut ortograficzny. Kamera obraca się wokół osi Z i pochyla nad płaszczyzną taśmy.
function camera(yaw,pitch){
  const c=Math.cos(yaw),s=Math.sin(yaw),v=Math.sin(pitch),u=Math.cos(pitch)
  return ([x,y,z])=>[round(410+x*c-y*s),round(143+(x*s+y*c)*v-z*u),round((x*s+y*c)*u+z*v)]
}

export function assembly(stations,level,angle,tilt,ink,lane,compactView){
  const project=camera(angle,tilt),pos=v=>project(v).slice(0,2).join(',')
  const path=points=>'M'+points.map(pos).join('L')
  const line=(points,color,w=1,opacity=1)=>`<path d="${path(points)}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${opacity}"/>`
  const grid=[]
  for(let i=-16;i<=16;i++)grid.push(line([[i*32,-290,-8],[i*32,290,-8]],'#2a4b67',.7,.48))
  for(let i=-9;i<=9;i++)grid.push(line([[-520,i*32,-8],[520,i*32,-8]],'#2a4b67',.7,.48))
  function module(station){
    const {index,offset,title,subtitle,source}=station
    const active=offset===0,x=offset*246,color=active?ink:'#7196bf'
    const a=pi/6,c=Math.cos(a),s=Math.sin(a)
    const world=([dx,dy,z])=>[x+dx*c-dy*s,dx*s+dy*c,z]
    const layers=[]
    const wire=(points,stroke,w=1)=>layers.push(line(points.map(world),stroke,w))
    function box(z,w,d,h,top,front,side,stroke='#516d87',dx=0,dy=0){
      const base=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>world([dx+u/2,dy+v/2,z]))
      const cap=base.map(([u,v])=>[u,v,z+h])
      const face=(points,fill)=>`<path d="${path(points)}Z" stroke-linejoin="round" fill="${fill}" stroke="${stroke}" stroke-width=".9"/>`
      for(let i=0;i<4;i++){
        const j=(i+1)%4,[p,q]=[project(base[i]),project(base[j])]
        if(q[0]<p[0])layers.push(face([base[i],base[j],cap[j],cap[i]],i%2?side:front))
      }
      layers.push(face(cap,top))
    }
    const size=[111,94,83][level],rows=3-level
    box(-6,140,109,7,'#162638','#0c1525','#101c2c','#2c4965')
    box(1,124,96,5,active?'#225458':'#263950','#142c41','#17253a',color)
    box(6,size+8,78,6,'#354861','#142539','#263955')
    for(let i=0;i<rows;i++){
      const z=12+i*16
      box(z,size,72,13,'#324967','#14263c','#223652')
      wire([[-size/2+6,36,z+7],[size/2-20,36,z+7]],color,2.4)
      for(let j=0;j<3;j++)wire([[size/2-15+j*4,36,z+6],[size/2-15+j*4,36,z+9]],j===0?'#ffcd85':color,2)
      for(let j=0;j<6;j++)wire([[size/2,j*7-20,z+3],[size/2,j*7-20,z+10]],'#0c1a2c',2)
    }
    const z=12+rows*16
    box(z,size+6,78,5,active?'#31556d':'#344b67','#253952','#1e334b',color)
    box(z+5,57,46,3,'#102236','#253c52','#2e4a67',color)
    for(let j=-2;j<=2;j++){
      wire([[-40,j*7,z+5],[-29,j*7,z+5]],color,1.3)
      wire([[29,j*7,z+5],[40,j*7,z+5]],color,1.3)
    }
    box(z+8,34,27,5,active?ink:'#83a3c9','#34576a','#296477',color)
    if(active)box(z+13,20,16,2,'#dcfff7',ink,ink,ink)
    const [px,py]=project([x,0,0])
    const label=`<g class="me-label" transform="translate(${px} ${py+57})">
      <rect x="-107" y="-2" width="214" height="45" rx="8" fill="#101b2c" stroke="${active?color:'#314966'}"/>
      <text y="15" font-size="14" font-weight="600" fill="${active?color:'#e4eeff'}">${esc(compact(title,24))}</text>
      <text y="33" font-size="12" fill="#aabed7">${esc(compact(subtitle,29))}</text></g>`
    return `<g data-station="${lane}-${index}" ${level===2?'data-act="'+source+'"':''} tabindex="0" role="button" aria-label="${esc(title+' · '+subtitle)}">
      <title>${esc(title+' · '+subtitle)}</title>${layers.join('')}${label}</g>`
  }
  const route=stations.map(station=>[station.offset*246,0,0])
  const rails=[]
  if(route.length>1){
    const left=route[0][0],right=route.at(-1)[0]
    rails.push(line(route,'#2c4660',28),line(route,'#111f31',23))
    for(let x=left;x<right;x+=12)rails.push(line([[x,-17,0],[x,17,0]],'#49617c',2))
    rails.push(line(route,ink,2))
  }
  const start=stations[0].offset<0?-246:-104
  const travel=path([[start,0,26],[-70,0,35],[-22,0,78],[0,0,94-level*16]])
  const packet=`<g class="me-packet" fill="${ink}" stroke="#c5fff8" stroke-width="1">
    <path d="M-11 0 0-6 11 0 0 6Z"/><path d="M-11 0 0 6V19L-11 13Z" fill="${lane?'#a4624d':'#269c91'}"/>
    <path d="M11 0 0 6V19L11 13Z" fill="${lane?'#ce7a52':'#40c9b9'}"/>
    <animateMotion dur="1.25s" path="${travel}" fill="freeze" calcMode="spline" keyTimes="0;1" keyPoints="0;1" keySplines=".23 .43 .42 1"/></g>`
  const size=compactView?'0 0 820 276':'0 -6 820 290'
  return `<svg class="me-world" viewBox="${size}" aria-label="Maszyna 3D · przeciągnij, aby obrócić widok">
    <g>${grid.join('')}${rails.join('')}</g>${stations.map(module).join('')}${packet}</svg>`
}
