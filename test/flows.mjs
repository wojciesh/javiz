import {preview} from './preview.mjs'
import assert from 'node:assert/strict'

for(const sample of process.argv.slice(2)){
  await preview(sample,async(p,errors)=>{
    const choose=a=>p.locator('[data-act="'+a+'"]').first().click()
    const indexer=/daletAssetIndexer/i.test(sample)
    if(indexer){
      assert.ok(await p.locator('.j-brand').filter({hasText:'Elasticsearch'}).count())
      await p.screenshot({path:'out/Elasticsearch.png'})
      await choose('sysTechnical')
      assert.ok(await p.locator('.j-step').count()>100)
      await choose('sysLogic')
    }
    await choose('sysChoose')
    const ids=await p.locator('.endpoint').evaluateAll(rows=>rows.map(r=>r.dataset.act))
    assert.ok(ids.length)
    let simple=0,all=0
    await p.setViewportSize({width:1280,height:720})
    for(const id of ids){
      const stats=await p.evaluate(id=>{
        const act=a=>document.querySelector('[data-act="'+a+'"]').click()
        act(id)
        act('sysLogic')
        const text=document.querySelector('.j-diagram').textContent
        const short=document.querySelectorAll('.j-step').length-2
        const decisions=[...document.querySelectorAll('.j-test')].map(e=>e.textContent)
        const bad=decisions.some(line=>/cache|try \/ catch|nonNull\(|isNull\(/i.test(line))
        const reader=document.querySelector('.j-scroll')
        const overflow=reader.scrollWidth>reader.clientWidth+1
        const end=document.querySelector('.j-finish').textContent
        act('sysTechnical')
        return {short,bad,overflow,text,end,endFull:document.querySelector('.j-finish').textContent,
          full:document.querySelectorAll('.j-step').length-2}
      },id)
      assert.equal(stats.bad,false,id)
      assert.equal(stats.overflow,false,id)
      assert.doesNotMatch(stats.text,/undefined|NaN|Przekroczono limit analizy|Brak poprawnego zwrotu/,id)
      assert.ok(stats.short>0&&stats.short<=stats.full,id)
      assert.equal(stats.end,stats.endFull,id)
      if(/auth\/verify/.test(stats.text))assert.match(stats.text,/TokenVerificationService/)
      simple+=stats.short
      all+=stats.full
    }
    assert.deepEqual(errors,[])
    console.log('Przepływy OK ·',ids.length,'endpointów ·',simple,'kroków biznesowych /',all,'w szczegółach')
  })
}
