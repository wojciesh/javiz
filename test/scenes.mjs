import {preview} from './preview.mjs'
import assert from 'node:assert/strict'

await preview('kino-orbita',async(p,errors)=>{
  const act=a=>p.locator('[data-act="'+a+'"]').first().click()
  const open=async text=>{
    await act('mode:journey')
    await p.locator('.flow-entry').filter({hasText:text}).click()
    await act('sysScenes')
  }
  await open('platnosc')
  await p.locator('.sc-player [data-move="1"]').click()
  assert.match(await p.locator('.sc-info').innerText(),/KasaBiletowa.zaplac/)
  await p.locator('.crew-list button').filter({hasText:'KoordynatorHolu'}).click()
  assert.match(await p.locator('.sc-side').innerText(),/Observer/)
  assert.match(await p.locator('.sc-side').innerText(),/BramkaBiletowa/)
  await p.screenshot({path:'out/Team.png'})
  await p.locator('.crew-message .sc-code').click()
  assert.match(await p.locator('.reader .here').innerText(),/poSprzedazy/)
  await p.keyboard.press('Escape')
  const slider=p.locator('.sc-player input')
  await slider.fill('0')
  await p.locator('.sc-player select').selectOption('4')
  await p.locator('.sc-play').click()
  await p.waitForFunction(()=>+document.querySelector('.sc-player input').value>0)
  await p.locator('.sc-play').click()
  assert.equal(await p.locator('.sc-play').getAttribute('aria-label'),'Odtwórz')
  await act('sysDiagram')
  await p.locator('.j-start').waitFor()
  await open('zwolnijWygasleBlokady')
  assert.match(await p.locator('.crew-area').innerText(),/ZwolnijMiejsca/)
  for(const width of [1280,640,390]){
    await p.setViewportSize({width,height:720})
    assert.ok(await p.locator('.sc-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  assert.deepEqual(errors,[])
  console.log('Edge OK · Zespół, role, źródło, odtwarzanie, harmonogram')
})
