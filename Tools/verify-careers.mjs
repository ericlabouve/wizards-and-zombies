import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const faults=[]
  page.on('pageerror',error=>faults.push(error.message))
  await page.addInitScript(()=>{
    const pads=[0,1].map(index=>({index,id:'Xbox '+index,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
  })
  const click=id=>page.locator('[data-action="'+id+'"]').click()
  const waitForScreen=name=>page.waitForFunction(s=>inspectGame().screen===s,name)
  const start=async()=>{await click('start');await waitForScreen('play')}
  const profiles=()=>page.evaluate(()=>[0,1].map(id=>JSON.parse(localStorage['nightwardWizard'+id])))
  const probe=()=>page.evaluate(()=>careerProbe())
  const checkSelection=async expected=>{
    const tiles=page.locator('[data-wizard][aria-pressed="true"]')
    const picks=await tiles.evaluateAll(items=>items.map(tile=>[Number(tile.dataset.picks),Number(tile.dataset.wizard)]))
    assert.deepEqual(picks,expected.map((wizard,index)=>[index+1,wizard]))
    const text=await page.locator('#menu').evaluate(el=>{
      const copy=el.cloneNode(true)
      for(const chapter of copy.querySelectorAll('.chapter-row,.chapter-stats,[data-action="start"]'))chapter.remove()
      return copy.textContent
    })
    assert.doesNotMatch(text,/press(?:es)? A to confirm|select a wizard and press|level \d|starcaller|north observatory|star needle|live coal/i)
  }
  const home=async()=>{await page.keyboard.press('p');await click('home')}
  const choosePair=async()=>{
    await click('edit-seat-1');await click('hero0')
    await click('edit-seat-2');await click('hero1')
  }
  const saved=[{xp:180,chest:128},{xp:450,chest:256}]
  const starter={level:1,xp:0,learned:7,maxMana:100}
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  await page.evaluate(saves=>saves.forEach((save,id)=>localStorage.setItem('nightwardWizard'+id,JSON.stringify(save))),saved)
  await page.reload()

  for(const count of [1,2]){
    await click('choose')
    if(count===2){await click('players');await choosePair()}
    else await click('hero0')
    await checkSelection(count===1?[0]:[0,1])
    await start()
    assert.deepEqual(await probe(),Array(count).fill(starter))
    // The fixture awards a level and a chest spell, then triggers the real results menu.
    await page.evaluate(()=>finishCareerRun())
    await waitForScreen('over')
    for(const player of await probe()){
      assert.equal(player.level,2)
      assert.equal(player.learned,15|512)
    }
    assert.deepEqual(await profiles(),saved)
    await start()
    assert.deepEqual(await probe(),Array(count).fill(starter))
    await home()
    assert.deepEqual(await profiles(),saved)
  }

  await click('adventure')
  assert.match(await page.locator('#menu').innerText(),/choose starting level/i)
  for(const level of [1,2,3,4]){
    const button=page.locator('[data-action="chapter'+level+'"]')
    assert.equal(await button.getAttribute('aria-pressed'),String(level===1))
    assert(await button.isEnabled())
  }
  await choosePair()
  await checkSelection([0,1])
  await start()
  assert.deepEqual(await probe(),[starter,starter])
  assert.deepEqual(await profiles(),saved)
  await page.evaluate(()=>finishCareerRun());await waitForScreen('over')
  const best=[{xp:200,chest:128|512},{xp:450,chest:256|512}]
  assert.deepEqual(await profiles(),best)

  // Both fresh and retry start empty. A direct continuation takes only the
  // XP and spells earned during the current run, even with a better save.
  await start()
  assert.deepEqual(await probe(),[starter,starter])
  await page.evaluate(()=>caveTrial(0))
  await page.waitForFunction(()=>caveProbe().ready)
  await page.evaluate(()=>skipToSummit())
  await waitForScreen('pursuit');await click('cross')
  const summit=()=>page.waitForFunction(()=>flightProbe().stage==='summit')
  const riders=()=>page.evaluate(()=>flightProbe().party.map(p=>[p.level,p.learned]))
  await summit()
  assert.deepEqual(await riders(),[[2,15|512],[2,15|512]])
  assert.deepEqual(await profiles(),best)
  assert.equal(await page.evaluate(()=>flightProbe().cleared),1)

  // Direct starts use the chapter's level while preserving each wizard's chest spells.
  await page.reload();await click('adventure');await click('chapter2')
  await choosePair();await start();await summit()
  assert.deepEqual(await riders(),[[2,15|128|512],[2,15|256|512]])
  assert.deepEqual(await probe(),best.map(({chest})=>({level:2,xp:200,learned:15|chest,maxMana:100})))
  assert.deepEqual(await profiles(),best)

  // Solo returns to level one too, with the in-game spellbook reflecting
  // the current run. An existing higher XP record must survive a real kill.
  await page.reload()
  await click('adventure');await click('chapter1');await click('players');await click('hero0')
  await checkSelection([0])
  await click('hero2')
  await checkSelection([2])
  await click('hero0');await start()
  assert.deepEqual(await probe(),[starter])
  await page.keyboard.press('b')
  const book=page.locator('.grid .row')
  assert.match(await book.nth(0).innerText(),/✓ Starter/i)
  for(const slot of [3,7,9])assert.doesNotMatch(await book.nth(slot).innerText(),/✓/)
  await click('back');await click('resume')
  await waitForScreen('play')
  await page.keyboard.down('w')
  try{await page.waitForFunction(()=>meadowProbe().started)}finally{await page.keyboard.up('w')}
  await page.waitForFunction(()=>crowd()>0)
  await page.mouse.down()
  try{
    await page.waitForFunction(()=>{
      aimMeadowEnemy()
      return careerProbe()[0].xp>0
    },undefined,{timeout:30000})
  }finally{await page.mouse.up()}
  assert.deepEqual(await profiles(),best)
  await page.reload();await click('adventure');await click('chapter1');await click('hero0');await start()
  assert.deepEqual(await probe(),[starter])

  // Even a large XP record is preserved separately from chapter-start XP.
  const high=[{xp:5160,chest:128},{xp:16777217,chest:256}]
  await page.evaluate(saves=>saves.forEach((save,id)=>localStorage.setItem('nightwardWizard'+id,JSON.stringify(save))),high)
  for(const [level,xp,spells,stage] of [[3,450,15,'plea'],[4,763,31,'escape']]){
    await page.reload()
    await click('adventure');await click('chapter'+level)
    if(level===3)await click('players')
    await choosePair();await start()
    await page.waitForFunction(s=>emberProbe()?.stage===s,stage)
    assert.deepEqual(await probe(),high.map(({chest})=>({level,xp,learned:spells|chest,maxMana:110})))
    const players=await page.evaluate(()=>emberProbe().players.map(p=>[p.level,p.hp,p.maxHp,p.mana,p.maxMana,p.attack]))
    assert.deepEqual(players,Array(2).fill([level,110,110,110,110,1.5]))
    assert.deepEqual(await profiles(),high)
  }
  assert.deepEqual(faults,[])
  console.log('Fresh solo and duo runs, highest Adventure XP, combined chest discoveries, exact campaign handoff and chapter replay passed.')
}finally{await browser.close()}
