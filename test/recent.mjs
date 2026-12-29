import {preview} from './preview.mjs'
import assert from 'node:assert/strict'
import {mkdtemp,cp,rm,rename,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const temp=await mkdtemp(join(tmpdir(),'javiz-'))
process.env.JAVIZ_HOME=join(temp,'home')
const first=join(temp,'Zamówienia i płatności')
try{
  await cp('order-service',first,{recursive:true})
  await mkdir(process.env.JAVIZ_HOME)
  await writeFile(join(process.env.JAVIZ_HOME,'recent-projects'),first+'\n')
  await preview('test/fixtures/services',async(p,errors)=>{
    const history=()=>p.locator('[data-act="recent"]').click()
    const rows=p.locator('.recent-entry')
    await history()
    await rows.nth(1).waitFor()
    assert.equal(await rows.nth(1).getAttribute('title'),first)
    await rows.nth(1).click()
    await p.waitForFunction(()=>document.title.startsWith('Zamówienia'))
    await history()
    await rows.nth(1).waitFor()
    assert.equal(await rows.first().getAttribute('title'),first)
    assert.equal(await rows.count(),2)
    await rows.nth(1).click()
    await p.waitForFunction(()=>document.title.startsWith('services'))
    await rename(first,first+'-old')
    await history()
    await rows.nth(1).click()
    await p.locator('#notice').waitFor()
    assert.match(await p.title(),/^services/)
    assert.deepEqual(errors,[])
  })
  await preview(null,async p=>{
    await p.locator('[data-act="recent"]').click()
    await p.locator('.recent-entry').first().waitFor()
    assert.equal(await p.locator('.recent-entry').count(),2)
    assert.equal(await p.locator('.recent-entry.active').count(),0)
  })
  console.log('Historia OK · restart, polskie znaki, kolejność, znikający katalog i demo')
} finally {await rm(temp,{recursive:true,force:true})}
