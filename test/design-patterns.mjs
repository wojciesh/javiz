import assert from 'node:assert/strict'
import {preview} from './preview.mjs'
import {families,shapes} from '../web/patterns.js'

const groups=families.flatMap(f=>f.kinds)
assert.deepEqual(groups.toSorted(),Object.keys(shapes).toSorted())
assert.deepEqual(families.map(f=>f.kinds.length),[5,7,10,4])
for(const k of groups){
  const shape=shapes[k]
  assert.equal(shape.roles.length,3,k)
  assert.equal(shape.edges.length,2,k)
  assert.equal(shape.example.length,4,k)
}
await preview(null,async (p,errors)=>{
  const act=a=>p.locator('[data-act="'+a+'"]').first().click()
  const capture=async name=>{
    await p.waitForTimeout(100)
    await p.screenshot({path:'out/'+name+'.png'})
  }
  await act('project')
  await act('catalog')
  await p.waitForSelector('.p-tile')
  assert.match(await p.title(),/pattern-catalog/)
  assert.equal(await p.locator('.p-tile').count(),22)
  assert.equal(await p.locator('.p-absent button').count(),4)
  for(const [i,family] of families.entries()){
    await act('pFamily:'+i)
    const tiles=await p.locator('.p-tile strong').allTextContents()
    assert.deepEqual(tiles,i===3?[]:family.kinds)
    assert.equal(await p.locator('.p-families [aria-pressed=true] small').innerText(),
      (i===3?0:family.kinds.length)+'/'+family.kinds.length)
    if(i===1)await capture('Structural')
    if(i===2)await capture('Behavioral')
    if(i===3){
      await p.locator('.p-absent summary').click()
      assert.deepEqual(await p.locator('.p-absent button strong').allTextContents(),family.kinds)
    }
  }
  await act('pFamily:-1')
  await capture('PatternCatalog')
  const ids=await p.locator('.p-result').evaluateAll(nodes=>nodes.map(n=>n.dataset.act))
  assert.equal(ids.length,26)
  const checked=await p.evaluate(async ids=>{
    const checked=new Set()
    const find=selector=>document.querySelector(selector)
    const act=a=>find('[data-act="'+a+'"]').click()
    for(const id of ids){
      act(id)
      const kind=find('#context .crumb').textContent.trim()
      checked.add(kind)
      if(!find('.p-score')?.innerText.includes('3/3'))throw Error('Niekompletne role '+kind)
      for(let i=0;i<3;i++){
        act('pLevel:1')
        act('pRole:'+i)
        const tools=find('.p-tools')
        if(!tools)throw Error('Brak przypisania '+kind+' '+i)
        const line=tools.querySelector('[data-act^="source:"]').dataset.act.split(':').at(-1)
        act('pLevel:2')
        if(!find('.p-site'))throw Error('Brak metod '+kind+' '+i)
        act('pLevel:3')
        for(let retry=0;retry<100&&!find('.p-source .here');retry++)
          await new Promise(resolve=>setTimeout(resolve,10))
        if(!find('.p-source .here')||!find('.p-tools [data-act^="source:"]').dataset.act.endsWith(':'+line))
          throw Error('Brak kodu '+kind+' '+i+' '+line)
      }
    }
    return [...checked]
  },ids)
  assert.deepEqual(checked.toSorted(),groups.slice(0,22).toSorted())
  await p.locator('#p-filter').selectOption('State')
  await p.locator('.p-result').first().click()
  await act('pLevel:1')
  await capture('State')
  await p.locator('.p-basis').click()
  await p.waitForSelector('.reader .here')
  assert.match(await p.locator('.reader .here').textContent(),/Phase phase/)
  await p.keyboard.press('Escape')
  await p.locator('#p-filter').selectOption('')
  await p.locator('#p-search').fill('metoda wytwórcza')
  assert.equal(await p.locator('.p-result').count(),3)
  await act('project')
  await act('demo')
  await p.waitForSelector('.j-start')
  assert.deepEqual(errors,[])
  console.log('Edge OK · 22 wzorce, 26 diagramów, 78 przejść od klasy do kodu')
})
