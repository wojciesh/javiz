import {preview} from './preview.mjs'
import assert from 'node:assert/strict'

// Rozszerzona regresja na wskazanych lokalnych projektach, bez wbudowanych ścieżek użytkownika.
for(const sample of process.argv.slice(2)){
  await preview(sample,async(p,errors)=>{
    if(await p.locator('[data-act=sysChoose]').count())await p.locator('[data-act=sysChoose]').click()
    const ids=await p.locator('#serviceTree [data-act^="sysEndpoint:"]').evaluateAll(list=>list.map(b=>b.dataset.act))
    assert.ok(ids.length)
    let comparisons=0,max=0
    for(const id of ids){
      const stats=await p.evaluate(id=>{
        const q=sel=>document.querySelector(sel)
        const act=key=>q('[data-act="'+key+'"]').click()
        act(id)
        if(q('[data-act=sysScenes]'))act('sysScenes')
        const view=name=>q('[data-scene='+name+']').click()
        const verify=(selector)=>{
          const current=q(selector)
          if(!current||/NaN|undefined/.test(current.innerText))throw Error(id+' · '+selector)
        }
        view('machine')
        const pair=!q('.me-split').disabled
        if(pair)q('.me-split').click()
        verify('.me-panel')
        if(pair)verify('.me-double')
        const size=+q('.sc-player input').max+1
        view('city')
        verify('.city-method')
        view('team')
        verify('.crew-talk')
        act('sysDiagram')
        return {size,pair}
      },id)
      if(stats.pair)comparisons++
      max=Math.max(max,stats.size)
      assert.deepEqual(errors,[],id)
    }
    console.log('Edge OK ·',ids.length,'startów × 3 widoki,',comparisons,'porównań, maks.',max,'kroków')
  })
}
