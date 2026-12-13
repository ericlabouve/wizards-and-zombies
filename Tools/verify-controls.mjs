import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await b.newPage({viewport:{width:1280,height:720}})
  const faults=[];page.on('pageerror',e=>faults.push(e.message))
  await page.addInitScript(()=>{
    const controller={mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[controller]})
    window.testPad=controller
  })
  const click=a=>page.locator('[data-action="'+a+'"]').first().click()
  const state=()=>page.evaluate(()=>window.inspectGame())
  const padKey=async i=>{
    await page.evaluate(n=>testPad.buttons[n]={pressed:true,value:1},i)
    await page.waitForTimeout(110)
    await page.evaluate(n=>testPad.buttons[n]={pressed:false,value:0},i)
    await page.waitForTimeout(90)
  }
  const enter=async()=>{await click('back');await click('back');await click('choose');await click('hero0');await click('start');await page.waitForFunction(()=>inspectGame().screen==='play')}
  const leave=async()=>{await page.keyboard.press('Escape');await click('home');await click('settings');await click('help')}
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href);await click('settings');await click('help')
  for(const id of ['laptop','mouse','xbox']){
    await click('preset-'+id)
    await page.screenshot({path:'.web-build/controls-'+id+'.png'})
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.nightwardControls).preset),id)
  }
  await click('preset-laptop')
  assert.equal(await page.locator('[data-action=bind-next] kbd').innerText(),'Tab')
  assert.equal(await page.locator('[data-action=bind-book] kbd').innerText(),'B')
  assert.equal(await page.locator('[data-action=bind-primary] span').innerText(),'Cast selected spell')
  // Upgrade the original Tab-for-book layout and retain the player's custom interact key.
  await page.evaluate(()=>{
    const config=JSON.parse(localStorage.nightwardControls)
    config.layouts.laptop.next='KeyR';config.layouts.laptop.book='Tab';config.layouts.laptop.use='KeyJ';config.layouts.laptop.dash='KeyU';delete config.layouts.laptop.jump
    delete config.laptopCycle;localStorage.nightwardControls=JSON.stringify(config)
  })
  await page.reload();await click('settings');await click('help')
  assert.equal(await page.locator('[data-action=bind-jump] kbd').innerText(),'U')
  assert.deepEqual(await page.evaluate(()=>{const k=JSON.parse(localStorage.nightwardControls).layouts.laptop;return [k.next,k.book,k.use]}),['Tab','KeyB','KeyJ'])
  await page.locator('[data-physical=KeyQ]').click()
  await page.locator('[data-physical=KeyH]').click()
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.nightwardControls).layouts.laptop.ward),'KeyH')
  await click('bind-primary');await page.keyboard.press('g')
  await page.reload();await click('settings');await click('help')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.nightwardControls).layouts.laptop.primary),'KeyG')
  await enter()
  await page.waitForFunction(()=>document.pointerLockElement===document.getElementById('world'))
  const start=await state()
  await page.keyboard.down('w');await page.keyboard.down('ArrowRight');await page.keyboard.down('g')
  await page.waitForFunction(start=>{
    const moved=inspectGame()
    return Math.abs(moved.yaw-start.yaw)>.3&&Math.hypot(start.state[32]-moved.state[32],start.state[33]-moved.state[33])>.5&&moved.state[14]>0
  },start,{timeout:8000})
  const moved=await state()
  await page.keyboard.up('w');await page.keyboard.up('ArrowRight');await page.keyboard.up('g')
  assert(Math.abs(moved.yaw-start.yaw)>.3&&Math.hypot(start.state[32]-moved.state[32],start.state[33]-moved.state[33])>.5)
  assert(moved.state[14]>0)
  await leave();await click('reset-controls')
  await enter()
  async function checkTrackpadAim(firstPerson){
    await page.waitForFunction(()=>document.pointerLockElement===document.getElementById('world'))
    const before=await state()
    assert.equal(before.firstPerson,firstPerson)
    await page.mouse.move(640,360)
    const origin=await state()
    const vertical=origin.pitch>0?1:-1
    await page.mouse.move(724,360+41*vertical,{steps:5})
    await page.waitForFunction(({yaw,pitch,vertical})=>{
      const now=inspectGame()
      return now.yaw>yaw+.1&&(pitch-now.pitch)*vertical>.04
    },{yaw:origin.yaw,pitch:origin.pitch,vertical})
    assert.equal((await state()).state[14],0,'Sliding alone must not cast')
  }
  await checkTrackpadAim(false)
  await page.keyboard.press('p')
  await page.waitForFunction(()=>!document.pointerLockElement)
  await click('settings');await click('perspective');await click('back');await click('resume')
  await checkTrackpadAim(true)
  await page.mouse.down()
  await page.waitForFunction(()=>inspectGame().state[14]>0)
  await page.mouse.up()
  await page.keyboard.press('Tab')
  assert.equal((await state()).laptopSpell,1)
  assert.equal((await state()).screen,'play')
  await page.mouse.down()
  await page.waitForFunction(()=>inspectGame().state[15]>0)
  await page.mouse.up()
  await page.keyboard.press('Tab')
  assert.equal((await state()).laptopSpell,2)
  await page.mouse.down()
  await page.waitForFunction(()=>inspectGame().state[16]>0)
  await page.mouse.up()
  await page.keyboard.press('Tab')
  assert.equal((await state()).laptopSpell,0)
  await page.keyboard.press('t')
  assert.equal((await state()).laptopSpell,2)
  await page.keyboard.press('b')
  assert.equal((await state()).screen,'book')
  await page.keyboard.press('b')
  assert.equal((await state()).screen,'pause')
  await click('resume')
  await leave()
  await click('preset-mouse')
  const mouseLayout=()=>page.evaluate(()=>JSON.parse(localStorage.nightwardControls).layouts.mouse)
  const expected={primary:'Mouse0',ward:'Mouse2',focus:'WheelFocus',special:'MouseBoth',prev:'KeyQ',next:'KeyE'}
  const defaults=await mouseLayout()
  for(const [action,code] of Object.entries(expected)){
    assert.equal(defaults[action],code)
    assert.equal(await page.locator('[data-physical="'+code+'"]').getAttribute('data-mark'),action)
  }
  assert.equal(await page.locator('[data-action=bind-special] kbd').innerText(),'LMB + RMB')
  assert.equal(await page.locator('[data-action=bind-focus] kbd').innerText(),'Wheel ↑ / ↓')
  assert.equal(await page.locator('[data-action^=bind-look]').count(),0)
  // The original two-button layout saved defaults even for unchanged actions.
  // Upgrade just the old pair, then check that a deliberate swap stays swapped.
  await page.evaluate(()=>{
    const config=JSON.parse(localStorage.nightwardControls)
    Object.assign(config.layouts.mouse,{primary:'Mouse2',ward:'Mouse0',use:'KeyJ'})
    config.mouseGestures=true
    localStorage.nightwardControls=JSON.stringify(config)
  })
  await page.reload();await click('settings');await click('help')
  assert.deepEqual(await mouseLayout(),{...defaults,use:'KeyJ'})
  assert.equal(await page.locator('[data-action=bind-primary] kbd').innerText(),'LMB')
  assert.equal(await page.locator('[data-action=bind-ward] kbd').innerText(),'RMB')
  await click('bind-primary');await page.locator('[data-physical=Mouse2]').click()
  await page.reload();await click('settings');await click('help')
  assert.deepEqual(await mouseLayout(),{...defaults,primary:'Mouse2',ward:'Mouse0',use:'KeyJ'})
  // Load a pre-gesture mouse layout, preserving a custom interaction key.
  await page.evaluate(()=>{
    const config=JSON.parse(localStorage.nightwardControls)
    Object.assign(config.layouts.mouse,{primary:'Mouse0',ward:'KeyQ',special:'KeyE',focus:'Mouse2',prev:'KeyT',next:'KeyR',
      lookLeft:'ArrowLeft',lookRight:'ArrowRight',lookUp:'ArrowUp',lookDown:'ArrowDown',use:'KeyJ'})
    delete config.mouseGestures
    localStorage.nightwardControls=JSON.stringify(config)
    // Three equipped choices make forward and backward cycling distinguishable.
    localStorage.nightwardWizard0=JSON.stringify({xp:200,chest:128})
  })
  await page.reload();await click('settings');await click('help')
  const upgraded=await mouseLayout()
  assert.equal(upgraded.use,'KeyJ')
  for(const [action,code] of Object.entries(expected))assert.equal(upgraded[action],code)
  assert(!Object.values(upgraded).some(code=>code.startsWith('Arrow')))
  await click('reset-controls')
  await click('back');await click('back');await click('adventure');await click('hero0');await click('start')
  await page.waitForFunction(()=>inspectGame().screen==='play'&&document.pointerLockElement)
  const aim=await state()
  await page.keyboard.down('ArrowRight');await page.keyboard.down('ArrowUp')
  await page.waitForFunction(t=>inspectGame().state[10]>t+.18,aim.state[10])
  await page.keyboard.up('ArrowRight');await page.keyboard.up('ArrowUp')
  assert.equal((await state()).yaw,aim.yaw);assert.equal((await state()).pitch,aim.pitch)
  await page.mouse.move(640,360);const mouseStart=await state()
  await page.mouse.move(760,360,{steps:3})
  assert((await state()).yaw>mouseStart.yaw+.1)
  await page.mouse.wheel(0,-100)
  await page.waitForFunction(()=>inspectGame().fov<49)
  await page.mouse.wheel(0,-100)
  assert.equal((await state()).spell,2)
  await page.mouse.wheel(0,100)
  await page.waitForFunction(()=>inspectGame().fov>60)
  assert.equal((await state()).spell,2)
  for(const [key,slot] of [['q',7],['e',2],['e',3],['t',3],['r',3]]){
    await page.keyboard.press(key)
    assert.equal((await state()).spell,slot)
  }
  async function chord(first,second,slot){
    await page.mouse.down({button:first});await page.mouse.down({button:second})
    await page.waitForFunction(i=>inspectGame().state[14+i]>0,slot,{timeout:4000})
    await page.mouse.up({button:second})
    await page.waitForFunction(()=>inspectGame().state[28]===0)
    await page.mouse.up({button:first})
    assert.deepEqual((await state()).state.slice(14,16),[0,0],'chord must consume both single clicks')
  }
  await chord('left','right',3)
  await page.keyboard.press('q')
  await chord('right','left',2)
  await page.mouse.click(640,360,{button:'right'})
  await page.waitForFunction(()=>inspectGame().state[15]>0)
  await page.waitForFunction(()=>inspectGame().state[28]===0)
  await page.mouse.down({button:'left'})
  await page.waitForFunction(()=>inspectGame().state[14]>0)
  await page.mouse.up({button:'left'})
  await leave()
  for(const button of [1,0]){
    const id='xbox'
    await click('preset-'+id)
    if(button===1){await click('bind-jump');await padKey(1)}else await click('reset-controls')
    await enter()
    const ground=await page.evaluate(()=>({pose:jumpView(),position:inspectGame().state.slice(32,34)}))
    await padKey(button)
    const airborne=await page.evaluate(()=>({pose:jumpView(),position:inspectGame().state.slice(32,34)}))
    assert(airborne.pose.height>.25,'controller jump: '+id)
    assert(Math.abs(airborne.pose.body-airborne.pose.height)<.01)
    assert(airborne.pose.eye>ground.pose.eye+.2)
    assert.deepEqual(airborne.position,ground.position)
    await page.waitForFunction(()=>jumpView().height===0)
    assert.equal(await page.evaluate(()=>jumpView().body),0)
    await padKey(7);assert((await state()).state[14]>0,'controller primary: '+id)
    await padKey(9);assert.equal((await state()).screen,'pause')
    await click('home');await click('settings');await click('help')
  }
  assert.deepEqual(faults,[])
  console.log('Three layouts, persistent key reassignment, arrow-key look, Tab cycling, selected trackpad casting, wraparound, B spellbook and one-finger trackpad aiming in both views, mouse migration, wheel focus, Q/E, both click orders, single casts, and default and remapped XBox controls passed.')
}finally{await b.close()}
