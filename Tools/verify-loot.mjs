import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  const click=id=>page.click('[data-action="'+id+'"]')
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  await click('settings');await click('perspective');await click('back')
  for(let map=0;map<3;map++){
    await click('choose');await click('map'+map);await click('hero0');await click('start')
    await page.waitForFunction(()=>inspectGame().screen==='play')
    assert.equal(await page.evaluate(()=>inspectGame().illustratedHands),false)
    await page.evaluate(()=>visitLairDoor())
    await page.waitForFunction(()=>visibleDrops().join()==='5,5',null,{timeout:4000})
    await page.waitForTimeout(850)
    await page.screenshot({path:'.web-build/lair-door-'+map+'.jpg',quality:94})
    // A full bar leaves the mana behind. Each cast can use only the
    // number of orbs needed, even if the shard mask is already empty.
    assert.deepEqual(await page.evaluate(()=>checkOrbs(0)),[255,100,1,31<<12])
    await page.waitForFunction(()=>visibleDrops().join()==='0,5')
    assert.deepEqual(await page.evaluate(()=>checkOrbs(2)),[255,100,1,28<<12])
    await page.waitForFunction(()=>visibleDrops().join()==='0,3')
    assert.deepEqual(await page.evaluate(()=>checkOrbs(8)),[255,95,0,0])
    await page.waitForFunction(()=>visibleDrops().join()==='0,0')
    await page.keyboard.press('p');await click('home')
  }
  assert.deepEqual(errors,[])
  console.log('All three 250-shard lairs passed. Paired drops, full mana, partial collection and empty pickup layers verified.')
}finally{await browser.close()}
