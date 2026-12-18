import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  const click=id=>page.click('[data-action='+id+']')
  const ready=()=>page.waitForFunction(()=>inspectGame().screen==='play')
  const state=()=>page.evaluate(()=>rideState())
  const changeView=async()=>{await page.keyboard.press('p');await click('settings');await click('perspective');await click('back');await click('resume')}
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  for(const map of [0,1,2,4]){
    await click('choose');await click('map'+map);await click('hero'+(map%4));await click('start');await ready()
    assert.equal((await state()).visible,false)
    await page.evaluate(()=>visitGuide());await page.waitForFunction(()=>inspectGame().state[25]===9)
    // A wardable breach shares the forge approach. Face away from its sill to use the nearby mount.
    if(await page.evaluate(()=>breachState().site>=0)){
      await page.keyboard.down('ArrowRight')
      try{await page.waitForFunction(()=>breachState().site<0)}finally{await page.keyboard.up('ArrowRight')}
    }
    await page.keyboard.press('f');await page.waitForFunction(()=>rideState().state[1]===1)
    await page.evaluate(()=>practiceRide());await page.waitForFunction(()=>inspectGame().state[25]===10)
    const seated=await state()
    assert(seated.visible&&seated.state[6]===1&&seated.height>.4&&seated.knee>1)
    await page.keyboard.down('w')
    await page.waitForFunction(([x,z])=>{
      const mount=rideState()
      return Math.abs(mount.foreleg)>.075&&Math.hypot(mount.state[2]-x,mount.state[3]-z)>.24
    },seated.state.slice(2,4))
    await page.keyboard.up('w')
    assert(Math.hypot(...(await state()).state.slice(2,4).map((v,i)=>v-seated.state[2+i]))>.03)
    if(map===4){
      await page.evaluate(()=>rideCrest())
      await page.keyboard.press('Space')
      await page.waitForFunction(()=>rideState().state[7]>7)
      await page.keyboard.down('w')
      try{
        await page.waitForFunction(()=>rideState().state[3]<3.4)
        await page.screenshot({path:'.web-build/brine-charge.jpg',quality:91})
      }finally{await page.keyboard.up('w')}
      assert((await state()).state[7]>4)
    }
    await page.keyboard.press('q');await page.waitForFunction(()=>inspectGame().state[15]>0)
    await changeView()
    assert.equal((await page.evaluate(()=>inspectGame())).firstPerson,true)
    assert((await state()).eye>2.2)
    await page.mouse.down();await page.waitForFunction(()=>inspectGame().state[14]>0);await page.mouse.up()
    await page.keyboard.press('f');await page.waitForFunction(()=>rideState().state[1]===0)
    const down=await state()
    assert(down.knee<.9&&down.height===0&&down.eye<1.8&&down.state[7]===0)
    await changeView();await page.keyboard.press('p');await click('home')
  }
  await click('adventure');await click('hero0');await click('start');await ready()
  assert.equal((await state()).visible,undefined)
  assert.deepEqual(errors,[])
  console.log('All four survival maps passed hidden-site discovery, mounting, gait, seated combat, both camera modes and dismount. Adventure loaded cleanly afterward.')
}finally{await browser.close()}
