import {preview} from './preview.mjs'
import assert from 'node:assert/strict'

for(const sample of ['test/fixtures/tasks',...process.argv.slice(2)]){
  await preview(sample,async(p,errors)=>{
    const act=a=>p.locator('[data-act="'+a+'"]').first().click()
    await act('mode:journey')
    const home=p.locator('.flow-home')
    await home.waitFor()
    const counts=await p.locator('.flow-filters button').allTextContents()
    console.log('Punkty startowe',counts)
    const fixture=sample==='test/fixtures/tasks'
    if(fixture){
      assert.equal(counts.length,5)
      await p.locator('#endpointSearch').fill('Timer.schedule')
      assert.equal(await home.locator('.flow-entry').count(),1)
      await home.locator('.flow-entry').click()
      await act('sysTechnical')
      const timer=await p.locator('.j-diagram').textContent()
      assert.match(timer,/cancelExpired/)
      assert.doesNotMatch(timer,/countSales|printTickets|HTTP|sellTickets|ignore/)
      await act('mode:journey')
      await p.locator('.flow-filters button').filter({hasText:'Wątki'}).click()
      await home.locator('.flow-entry').filter({hasText:'ExecutorService.execute'}).click()
      await act('sysTechnical')
      assert.match(await p.locator('.j-diagram').textContent(),/exportSales/)
      await act('sysHome')
    }else{
      assert.equal(counts.length,6)
      await p.screenshot({path:'out/Starts.png'})
      await p.locator('.flow-filters button').filter({hasText:'Harmonogramy'}).click()
      await home.locator('.flow-entry').first().click()
      await p.screenshot({path:'out/Job.png'})
      await act('sysHome')
    }
    await p.locator('#endpointSearch').fill(' ')
    await p.locator('#endpointSearch').fill('')
    const starts=await p.evaluate(()=>{
      document.querySelectorAll('.task-branch').forEach(el=>el.open=true)
      return [...document.querySelectorAll('.job-entry')].map(e=>e.dataset.act)
    })
    assert.equal(starts.length,Number.parseInt(counts[0])-Number.parseInt(fixture?'0':counts[1]))
    for(const id of starts){
      const text=await p.evaluate(id=>{
        const act=a=>document.querySelector('[data-act="'+a+'"]').click()
        act(id)
        const end=document.querySelector('.j-finish').textContent
        act('sysTechnical')
        return end+document.querySelector('.j-finish').textContent
      },id)
      assert.doesNotMatch(text,/undefined|NaN|HTTP|Odpowiedź/,id)
    }
    await act('mode:journey')
    await p.setViewportSize({width:390,height:810})
    assert.ok(await home.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    assert.deepEqual(errors,[])
  })
}
