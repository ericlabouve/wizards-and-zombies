import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const faults=[]
  page.on('pageerror',e=>faults.push(e.message))
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  const click=id=>page.locator('[data-action="'+id+'"]').click()
  await click('choose')
  await click('map2');await click('hero0')
  await click('start')
  await page.waitForFunction(()=>inspectGame().screen==='play')
  await page.evaluate(()=>visitBreach())
  await page.waitForFunction(()=>breachState().site===0)
  // A tap still casts at the entrance. A long press channels a wall.
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForFunction(()=>inspectGame().state[14]>0)
  await page.mouse.down()
  await page.waitForFunction(()=>breachState().progress>.15)
  await page.mouse.up()
  await page.waitForFunction(()=>breachState().progress===0)
  assert.equal(await page.evaluate(()=>breachState().hp),0)
  await page.mouse.down()
  await page.waitForFunction(()=>breachState().hp===1)
  await page.mouse.up()
  await page.evaluate(()=>approachBreach())
  await page.waitForFunction(()=>breachState().phase===2&&breachState().hp<1)
  await page.screenshot({path:'.web-build/ward-under-attack.jpg',type:'jpeg',quality:88})
  await page.waitForFunction(()=>breachState().phase===3&&breachState().lift>.7,null,{timeout:60000})
  await page.screenshot({path:'.web-build/vaulting-zombie.jpg',type:'jpeg',quality:88})
  await page.waitForFunction(()=>breachState().phase===0&&breachState().hp===0)
  assert.deepEqual(faults,[])
  console.log('Browser playtest passed: tap to cast, interrupted hold, full hold, claw damage, vault and landing.')
}finally{await browser.close()}
