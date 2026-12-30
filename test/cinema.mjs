import {preview} from './preview.mjs'
import {shapes} from '../web/patterns.js'
import assert from 'node:assert/strict'

await preview(null,async(page,errors)=>{
  const click=name=>page.locator('[data-act="'+name+'"]').first().click()
  await click('project')
  await click('chooseDemo')
  await page.locator('dialog [data-act="cinema-folder"]').waitFor()
  await click('cinema')
  await page.locator('.project').filter({hasText:'kino-orbita'}).waitFor()
  await click('mode:journey')
  assert.equal(await page.locator('.flow-entry').count(),4)
  const starts=await page.locator('.flow-home').innerText()
  assert.match(starts,/\/rezerwacje\/\{id\}\/platnosc/)
  assert.match(starts,/KasaBiletowa\.zwolnijWygasleBlokady/)
  await page.screenshot({path:'out/Cinema.png'})
  await click('mode:patterns')
  assert.equal(await page.locator('.p-tile').count(),Object.keys(shapes).length)
  assert.equal(await page.locator('.p-absent button').count(),0)
  assert.equal(await page.locator('.p-tile .p-ranks').count(),26)
  await page.screenshot({path:'out/Confidence.png'})
  const entries=page.locator('.p-result')
  for(const rank of [1,2,3]){
    await page.locator('#p-rank').selectOption(String(rank))
    assert.ok(await entries.count()>0)
    assert.equal(await entries.locator('.rank-'+rank).count(),await entries.count())
    await entries.first().click()
    await page.locator('.p-explanation .rank-'+rank).waitFor()
    assert.match(await page.locator('.p-score').innerText(),/3\/3/)
    if(rank===1)await page.screenshot({path:'out/Certainty.png'})
  }
  await click('pList')
  assert.ok(await page.locator('.catalog-row .p-confidence').count()>=26)
  assert.deepEqual(errors,[])
  console.log('Kino Orbita · dialog, HTTP, harmonogram, start, 26 wzorców')
})
