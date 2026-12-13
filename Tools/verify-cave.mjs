import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
  await p.addInitScript(()=>{
    const pads=[0,1].map(index=>({id:'Xbox test '+index,index,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
  })
  const click=id=>p.click('[data-action="'+id+'"]')
  const shot=name=>p.screenshot({path:'.web-build/cave-'+name+'.jpg',quality:92})
  const probe=()=>p.evaluate(()=>caveProbe())
  const toggle=async()=>{
    await p.keyboard.press('p');await click('settings');await click('perspective');await click('back');await click('resume')
    await p.waitForFunction(()=>caveProbe().ready)
  }
  await p.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  await click('adventure');await click('players')
  await click('edit-seat-1');await click('hero0');await click('edit-seat-2');await click('hero2')
  await click('start');await p.waitForFunction(()=>inspectGame().screen==='play')
  await p.evaluate(()=>caveTrial(0));await p.waitForFunction(()=>caveProbe().ready&&crowd()>0)
  await p.waitForTimeout(750);await shot('overhead')
  const entry=await probe()
  assert(entry.height>10&&entry.clips.length>0&&entry.clips.every(n=>n===1),JSON.stringify(entry))
  await toggle();assert.equal((await probe()).clips.length,0);await shot('split')
  await toggle();await p.evaluate(()=>caveTrial(2));await p.waitForTimeout(900);await shot('spread')
  assert((await probe()).height>entry.height+3)
  await p.evaluate(()=>tribunal());await p.waitForFunction(()=>inspectGame().state[25]===8)
  await p.keyboard.press('f');await p.waitForFunction(()=>inspectGame().screen==='story')
  assert.equal((await probe()).clips.length,0)
  await click('story-skip');await p.waitForFunction(()=>caveProbe().ready)
  await p.waitForFunction(()=>caveProbe().clips.length>0,null,{timeout:2500})
  await p.evaluate(()=>caveTrial(1));await p.waitForFunction(()=>inspectGame().screen==='story')
  await click('story-skip');await p.waitForFunction(()=>caveProbe().ready)
  await p.evaluate(()=>caveTrial(1))
  for(const [i,words] of ['won this time','on my terms','lil’ bitches'].entries()){
    await p.waitForFunction(n=>inspectGame().adventure[2]===n,8+i,{timeout:7000})
    assert.equal(await p.locator('.story-sub h3').innerText().then(s=>s.toLowerCase()),'aster')
    assert((await p.locator('.story-sub p').innerText()).toLowerCase().includes(words))
    await p.waitForTimeout(550);await shot('escape-'+i)
  }
  await p.waitForFunction(()=>inspectGame().screen==='pursuit')
  await p.waitForTimeout(1430);await shot('pursuit')
  assert.equal((await p.evaluate(()=>flightProbe())).cleared,1)
  await p.waitForFunction(()=>flightProbe().stage==='summit')
  await p.waitForTimeout(790);await shot('summit')
  await p.keyboard.press('p')
  await click('home');await click('adventure');await click('chapter1');await click('players');await click('hero0');await click('start')
  await p.waitForFunction(()=>inspectGame().screen==='play')
  await p.evaluate(()=>caveTrial(0));await p.waitForFunction(()=>caveProbe().ready&&crowd()>0)
  await p.waitForTimeout(500);await shot('solo')
  assert.equal((await probe()).clips.length,0)
  await p.evaluate(()=>lookDown());await p.keyboard.press('Space')
  await p.waitForFunction(()=>jumpView().height>.8,null,{timeout:3000})
  assert((await probe()).height<=4.35)
  assert.deepEqual(errors,[])
  console.log('Solo jump, dungeon roof cutaway, view changes, wide separation, duel transitions and all three portal captions passed.')
}finally{await browser.close()}
