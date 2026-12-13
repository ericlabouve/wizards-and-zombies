import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
const page=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
page.setDefaultTimeout(10000)
const faults=[]
page.on('pageerror',err=>faults.push(err.message))
page.on('console',msg=>{if(msg.type()==='error')faults.push(msg.text().slice(0,350))})
await page.addInitScript(()=>{
  window.simPad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),mapping:'standard'}
  Object.defineProperty(navigator,'getGamepads',{value:()=>window.simPad?[window.simPad]:[]})
})
await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
const inspect=()=>page.evaluate(()=>window.inspectGame())
const press=async(i,v)=>{await page.evaluate(([n,pressed])=>window.simPad.buttons[n]={pressed,value:+pressed},[i,v]);await page.waitForTimeout(100)}
const tap=async(i)=>{await press(i,true);await press(i,false)}
await tap(0)
assert.equal((await inspect()).screen,'choose')
await tap(15);await tap(0)
await page.click('[data-action=start]')
await page.waitForFunction(()=>window.inspectGame().screen==='play')
await press(7,true)
await page.waitForFunction(()=>inspectGame().state[14]>0)
await press(7,false)
const before=await inspect()
await page.evaluate(()=>window.simPad.axes=[.8,-.65,.8,0])
await page.waitForTimeout(400)
await page.evaluate(()=>window.simPad.axes=[0,0,0,0])
const after=await inspect()
assert(Math.hypot(after.state[32]-before.state[32],after.state[33]-before.state[33])>.35)
await tap(4);assert((await inspect()).state[15]>0,'LB starts a ward')
await page.waitForTimeout(650)
await tap(5);assert((await inspect()).state[16]>0,'RB starts the equipped spell')
await tap(0);assert((await inspect()).state[7]>0)
await tap(9);assert.equal((await inspect()).screen,'pause')
await page.click('[data-action=settings]');await page.click('[data-action=perspective]');assert.equal((await inspect()).firstPerson,true)
await page.click('[data-action=back]');await page.click('[data-action=resume]');assert.equal((await inspect()).screen,'play')
await tap(3);assert.equal((await inspect()).screen,'book')
await tap(3);assert.equal((await inspect()).screen,'pause')
await tap(0);assert.equal((await inspect()).screen,'play')
await page.evaluate(()=>window.simPad=null);await page.waitForTimeout(100)
assert.equal((await inspect()).screen,'pause')
console.log('Simulated Xbox layout passed menu navigation, camera switch, movement, independent look, casts, jump, spellbook and disconnect pause.')
await page.click('[data-action=home]')
await page.click('[data-action=settings]');await page.click('[data-action=perspective]');await page.click('[data-action=back]')
for(let m=0;m<3;m++){
  await page.click('[data-action=choose]')
  await page.click('[data-action=map'+m+']');await page.click('[data-action=hero0]')
  await page.click('[data-action=start]')
  await page.waitForFunction(()=>window.inspectGame().screen==='play')
  const row=await page.evaluate(()=>window.atGate())
  assert(row>=0)
  await page.keyboard.press('f')
  await page.waitForFunction(i=>(inspectGame().state[24]&(1<<i))!==0,row)
  await page.waitForTimeout(350)
  await page.evaluate(()=>window.siege())
  await page.keyboard.down('z')
  await page.keyboard.press('5')
  await page.keyboard.press('2')
  await page.waitForTimeout(1800)
  const result=await page.evaluate(async()=>{
    let times=[],start=performance.now(),previous=start,simStart=window.inspectGame().state[10]
    while(performance.now()-start<5000){
      await new Promise(requestAnimationFrame)
      const time=performance.now();times.push(time-previous);previous=time
    }
    times.sort((a,b)=>a-b)
    const s=window.inspectGame()
    return {gpu:window.gpuName(),active:window.crowd(),fps:Number((1000*times.length/(previous-start)).toFixed(1)),p95ms:times[Math.floor(times.length*.95)],framesOver33ms:times.filter(ms=>ms>33.4).length,renderSize:[s.renderWidth,s.renderHeight],draws:s.draws,triangles:s.tri,wave:s.state[0],hp:s.state[36],screen:s.screen,simTime:s.state[10]-simStart}
  })
  await page.keyboard.up('z')
  console.log('Map',m,JSON.stringify(result));assert.equal(result.screen,'play');assert(result.simTime>3.5)
  await page.keyboard.press('p')
  await page.click('[data-action=home]')
}
await b.close()
assert.deepEqual(faults,[])
