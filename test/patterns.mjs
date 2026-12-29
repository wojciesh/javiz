import {preview} from './preview.mjs'
import {shapes} from '../web/patterns.js'
import assert from 'node:assert/strict'

for(const sample of process.argv.slice(2)){
  await preview(sample,async(p,errors)=>{
    const act=a=>p.locator('[data-act="'+a+'"]').first().click()
    const capture=async name=>{
      await p.waitForTimeout(120)
      await p.screenshot({path:'out/'+name+'.png'})
    }
    const indexer=/daletAssetIndexer/i.test(sample)
    const connector=/cn-mediaconnector/i.test(sample)
    if(connector){
      await p.locator('#endpointSearch').fill('GET /api/v1/assets/by-ids')
      await p.locator('.endpoint').first().click()
      await act('sysTechnical')
      const owner=p.locator('.j-test').filter({hasText:'nonNull(daletAsset.id())'}).locator('.j-owner').first()
      assert.equal(await owner.innerText(),'AssetMapper')
      await owner.evaluate(n=>n.scrollIntoView({block:'center'}))
      await capture('Condition')
    }
    await act('mode:patterns')
    if(indexer||connector){
      await capture('Catalog'+(indexer?'Indexer':'Connector'))
      for(const tech of ['Consul',indexer?'Elasticsearch':'Redis']){
        const box=p.locator('.p-stack details').filter({has:p.locator('summary').filter({hasText:tech})})
        await box.locator('summary').click()
        await box.locator('button').first().click()
        await p.waitForSelector('.reader .here')
        await p.keyboard.press('Escape')
      }
    }
    const kinds=await p.locator('.p-tile').count()
    const absent=await p.locator('.p-absent button').count()
    assert.equal(kinds+absent,Object.keys(shapes).length)
    if(absent)await p.locator('.p-absent summary').click()
    for(let i=0;i<absent;i++){
      await p.locator('.p-absent button').nth(i).click()
      assert.equal(await p.locator('.p-levels').innerText(),'Schemat')
      assert.ok(await p.locator('.p-links text').count()>=2)
      assert.equal(await p.locator('.p-study .p-overview p').count(),3)
      assert.equal(await p.locator('.p-study [data-act^="source:"]').count(),0)
      if(!i&&indexer)await capture('Scheme')
      await act('back')
    }
    const ids=await p.locator('.p-result').evaluateAll(nodes=>nodes.map(n=>n.dataset.act))
    assert.ok(ids.length)
    const width=1280
    await p.setViewportSize({width,height:720})
    const visited=await p.evaluate(ids=>{
      const all=new Set()
      for(const id of ids){
        document.querySelector('[data-act="'+id+'"]').click()
        const text=document.querySelector('.p-workspace').textContent
        if(/undefined|\[object Object\]/.test(text))throw Error(id+' błędna etykieta')
        const nodes=document.querySelectorAll('.p-node')
        if(nodes.length<3||document.querySelectorAll('.p-links text').length<2)throw Error(id+' brak diagramu')
        for(const node of nodes)if(node.scrollWidth>node.clientWidth+1)throw Error(id+' przepełnienie '+node.textContent)
        const content=document.querySelector('#content')
        if(content.scrollWidth>content.clientWidth+1)throw Error(id+' schemat szerszy niż okno')
        all.add(document.querySelector('#context .crumb').textContent)
      }
      return [...all]
    },ids)
    for(const kind of visited){
      await p.locator('#p-filter').selectOption(kind)
      await p.locator('.p-result').first().click()
      await act('pLevel:3')
      await p.waitForSelector('.p-source .here')
      assert.equal(await p.locator('.p-source .here').count(),1)
      await act('pLevel:1')
    }
    await p.setViewportSize({width:1536,height:960})
    await p.locator('#p-filter').selectOption('Strategy')
    if(indexer)await p.locator('#p-search').fill('AssetInfoValueStrategy')
    await p.locator('.p-result').first().click()
    await p.locator('.p-stage').hover()
    await p.mouse.wheel(0,100)
    await p.waitForTimeout(100)
    assert.equal(await p.locator('.p-stage').getAttribute('data-level'),'1')
    assert.equal(await p.locator('.p-scale').count(),0)
    await act('pLevel:0')
    await p.waitForSelector('.p-stage[data-level="0"]')
    if(indexer)await capture('PatternSchema')
    await act('pLevel:3')
    await p.waitForSelector('.p-source .here')
    await act('pLevel:1')
    if(indexer){
      await capture('PatternClasses')
      await act('pNext:2')
      assert.match(await p.locator('.p-pager').last().textContent(),/3–4/)
      await act('pPrev:2')
      await act('pPick:2:1')
      await capture('PatternMethods')
      await p.locator('.p-site').filter({hasText:'resolve('}).first().click()
      await p.waitForSelector('.p-source .here')
      assert.match(await p.locator('.p-source').textContent(),/resolve\(/)
      await capture('PatternCode')
      await act('pPrev:2')
      await p.waitForSelector('.p-source .here')
      assert.match(await p.locator('.p-choices .on').textContent(),/resolve\(/)
      await p.locator('#p-search').fill('')
      await p.locator('#p-filter').selectOption('Observer')
      await p.locator('.p-result').filter({hasText:'MetaFieldDiscovery'}).first().click()
      assert.deepEqual(await p.locator('.p-node strong').allTextContents(),['DaletSystemAuthService','DaletSessionRenewedEvent','MetaFieldDiscovery'])
      await act('pPick:0:0')
      await act('pLevel:3')
      await p.waitForSelector('.p-source .here')
      assert.match(await p.locator('.p-source .here').textContent(),/publishEvent/)
      await capture('Observer')
    }
    await act('filters')
    await act('toggle:tests')
    assert.ok(await p.locator('.p-node').count()>=3)
    await act('pList')
    await p.locator('.catalog-row [data-act^="pOpen"]').first().click()
    await p.waitForSelector('.p-node')
    await act('back')
    assert.ok(await p.locator('.catalog-row').count()>0)
    assert.deepEqual(errors,[])
    console.log('Wzorce OK ·',ids.length,'diagramów ·',visited.join(', '))
  })
}
