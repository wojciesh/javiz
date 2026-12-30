import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
export async function preview(sample,run){
  const command=process.env.JAVIZ_EXE||'java'
  const args=process.env.JAVIZ_EXE?[]:['-cp','out;out/snakeyaml-2.5.jar;.', 'javiz.Main']
  const temp=process.env.JAVIZ_HOME?null:await mkdtemp(join(tmpdir(),'javiz-preview-'))
  const env=temp?{...process.env,JAVIZ_HOME:temp}:process.env
  const child=spawn(command,[...args,'--headless',...(sample?['--project',sample]:[])],{env,stdio:['ignore','pipe','inherit'],windowsHide:true})
  let browser
  try {
    const [url]=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Nie udało się uruchomić Javiz')})])
    browser=await chromium.launch({channel:'msedge',headless:true})
    const page=await browser.newPage({viewport:{width:1536,height:960}})
    page.setDefaultTimeout(5000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    await page.goto(url.toString().trim())
    await page.locator('.node:visible,.j-start,.flow-home').first().waitFor()
    await page.evaluate(()=>document.fonts.ready)
    await run(page,errors)
  } finally {
    await browser?.close()
    child.kill()
    if(temp)await rm(temp,{recursive:true,force:true})
  }
}
if(process.argv[1].endsWith('preview.mjs')){
  await preview(process.argv[2],async page=>{
    for(const [width,height] of [[1536,960],[1280,720]]){
      await page.setViewportSize({width,height})
      await page.waitForTimeout(300)
      await page.screenshot({path:'out/'+(process.argv[2]?'real':'demo')+width+'.png'})
    }
  })
}
