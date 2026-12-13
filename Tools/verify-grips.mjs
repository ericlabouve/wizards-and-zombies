import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=metal']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  const click=action=>page.click('[data-action="'+action+'"]')
  const probe=()=>page.evaluate(()=>inspectGame())
  await click('settings')
  assert.match(await page.locator('[data-action="hand-style"]').innerText(),/Modeled/)
  await click('hand-style');await page.reload();await click('settings')
  assert.match(await page.locator('[data-action="hand-style"]').innerText(),/Illustrated/)
  await click('hand-style')
  await click('perspective');await click('back')
  await click('adventure');await click('hero2');await click('start')
  await page.waitForFunction(()=>inspectGame().screen==='play'&&inspectGame().handsReady<.1)
  assert.equal((await probe()).firstPerson,true)
  const initial=(await probe()).illustratedHands
  assert.equal(initial,false)
  for(const style of [!initial,initial]){
    await page.keyboard.press('p');await click('settings')
    const before=await probe()
    const previewFrame=await page.evaluate(()=>{
      document.querySelector('[data-action="hand-style"]').click()
      return handPreviewFrame()
    })
    if(style)await page.waitForFunction(frame=>handPreviewFrame()>frame,previewFrame)
    assert.equal((await probe()).illustratedHands,style)
    assert.equal((await probe()).firstPerson,true)
    assert.deepEqual((await probe()).state,before.state)
    await click('back');await click('resume')
    await page.mouse.down({button:'right'})
    await page.waitForFunction(()=>inspectGame().handsReady>.95)
    await page.mouse.up({button:'right'})
    await page.keyboard.down('z')
    await page.waitForFunction(()=>inspectGame().state[28]!==0)
    await page.keyboard.up('z')
    await page.waitForFunction(()=>inspectGame().handsReady<.1)
  }
  await page.keyboard.press('p');await click('settings');await click('hand-style');await click('back');await click('home')
  await page.reload();await click('settings')
  assert(await page.locator('[data-action="hand-style"]').textContent().then(s=>s.includes(initial?'Modeled':'Illustrated')))
  assert.deepEqual(errors,[])
  console.log('Both hand styles lowered at rest, raised on focus, cast from pause/resume, and persisted across reload.')
}finally{await browser.close()}
