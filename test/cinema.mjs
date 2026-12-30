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
  await page.screenshot({path:'out/Cinema.png'})
  await click('mode:patterns')
  assert.equal(await page.locator('.p-tile').count(),Object.keys(shapes).length)
  assert.equal(await page.locator('.p-absent button').count(),0)
  assert.deepEqual(errors,[])
  console.log('Kino Orbita · dialog, HTTP, harmonogram, start, 26 wzorców')
})
