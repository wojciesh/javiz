import assert from 'node:assert/strict'
import {patternIndex} from '../web/patterns.js'

const files=[{test:false},{test:true}]
const types=['PriceStrategy','Shop','Regular','Discount','PriceChanged','Listener','Publisher'].map((name,id)=>({
  id,name,methods:[],line:id+1,patterns:[],file:id===3?1:0
}))
const method=(name,params='',features=[])=>({line:15,returns:'int',name,params,features})
types[0].patterns=[{kind:'Strategy',line:1,detail:'Strategy'}]
for(const id of [0,2,3])types[id].methods.push(method('price'))
types[5].patterns=[{kind:'Observer',line:15,detail:'notify()'}]
types[5].methods.push(method('notify','PriceChanged event',[{kind:'event',detail:'@EventListener'}]))
types[6].methods.push(method('send','',[{kind:'event',detail:'publishEvent(PriceChanged)',line:17}]))
const links=[{from:1,to:0,kind:'field',label:'strategy',line:7,method:-1},
  ...[2,3].map(from=>({from,to:0,kind:'implements',line:3,method:-1}))]
const data={types,files,links}
const index=tests=>patternIndex(data,tests)
const strategy=tests=>index(tests).find(e=>e.kind==='Strategy')
const observer=()=>index(false).find(e=>e.kind==='Observer')
assert.equal(strategy(false).filled,2)
assert.equal(strategy(false).slots[2].items.length,1)
assert.equal(strategy(true).filled,3)
assert.equal(strategy(false).id,strategy(true).id)
assert.deepEqual(strategy(true).slots[2].items.map(i=>i.name),['Regular','Discount'])
assert.equal(strategy(false).slots[2].items[0].sites[0].line,15)
assert.equal(observer().slots[0].items[0].sites[0].line,17)
// Jednakowe nazwy w różnych pakietach bez powiązania w indeksie nie są dowodem.
types.push({...types[4],id:types.length})
assert.equal(observer().slots[0].filled,false)
links.push({from:5,to:4,method:0,kind:'signature'},{from:6,to:4,method:0,kind:'new'})
assert.equal(observer().slots[0].filled,true)
types[2].patterns.push({kind:'Adapter',line:3,detail:'Adapter'})
types[1].patterns.push({kind:'Facade',line:2,detail:'Facade'})
links.push({from:2,to:5,kind:'call',label:'notify',line:18,method:0,target:0},
  {from:1,to:2,kind:'field',label:'regular',line:4,method:-1})
const adapter=index(false).find(e=>e.kind==='Adapter')
const facade=index(false).find(e=>e.kind==='Facade')
assert.deepEqual(adapter.slots.map(s=>s.items[0].name),['PriceStrategy','Regular','Listener'])
assert.equal(facade.slots[2].items.length,2)
assert.equal(facade.slots[0].filled,false)
console.log('Wzorce OK · role, filtrowanie testów, typ zdarzenia i niejednoznaczność')
