import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const p=await b.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
  await p.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  const click=id=>p.click('[data-action='+id+']')
  await click('adventure');await click('hero0');assert(await p.getByText('The Drowned Reliquary',{exact:true}).isVisible())
  await click('start');await p.waitForFunction(()=>inspectGame().screen==='play')
  const field=await p.evaluate(()=>meadowProbe())
  assert(field.active&&!field.started&&field.partyHP.slice(1).every(h=>h===0))
  assert.equal(await p.evaluate(()=>crowd()),0)
  await p.screenshot({path:'.web-build/adventure-tutorial.jpg',quality:92})
  await p.keyboard.down('w')
  try{await p.waitForFunction(()=>meadowProbe().started,{},{timeout:9000})}finally{await p.keyboard.up('w')}
  for(let stage=0;stage<4;stage++){
    if(stage)await p.evaluate(()=>meadowWaypoint('fight'))
    await p.waitForFunction(()=>crowd()>0)
    await p.mouse.down()
    try{
      const deadline=Date.now()+26000
      while(Date.now()<deadline&&await p.evaluate(()=>meadowProbe().remaining>0)){
        await p.evaluate(()=>aimMeadowEnemy())
        await p.waitForTimeout(160)
      }
    }finally{await p.mouse.up()}
    const state=await p.evaluate(()=>meadowProbe())
    assert.equal(state.remaining,0,'Uncleared outdoor region '+stage)
    assert.deepEqual(state.partyHP.slice(1),[0,0,0])
    if(stage===3)break
    await p.evaluate(()=>meadowWaypoint('gate'))
    await p.waitForFunction(n=>meadowProbe().nearby===n,stage+1)
    await p.keyboard.press('f')
    await p.waitForFunction(n=>meadowProbe().stage===n,stage+1)
  }
  await p.evaluate(()=>meadowWaypoint('entrance'));await p.waitForFunction(()=>meadowProbe().nearby===11)
  await p.waitForTimeout(250)
  await p.screenshot({path:'.web-build/adventure-dungeon-mouth.jpg',quality:92})
  const before=await p.evaluate(()=>meadowProbe())
  await p.keyboard.press('f')
  await p.waitForFunction(()=>!meadowProbe().active&&inspectGame().screen==='play'&&crowd()>0)
  const after=await p.evaluate(()=>meadowProbe())
  assert.equal(after.shards,before.shards);assert.equal(after.level,before.level);assert.equal(after.learned,before.learned)
  assert.equal(await p.evaluate(()=>inspectGame().adventure[1]),0)
  await p.screenshot({path:'.web-build/dungeon-entry.jpg',quality:90})
  await p.evaluate(()=>tribunal());await p.waitForFunction(()=>inspectGame().state[25]===8)
  await p.keyboard.press('f');await p.waitForFunction(()=>inspectGame().screen==='story')
  assert(await p.getByText(/raised the gravedigger/).isVisible())
  await p.waitForTimeout(320);await click('story-next')
  assert(await p.getByText(/Come home, Aster/).isVisible())
  await p.waitForTimeout(260);await click('story-next')
  assert(await p.getByText(/His wife opened the door/).isVisible())
  await click('story-next')
  assert(await p.getByText(/raise the whole city/).isVisible())
  await p.waitForTimeout(350);await p.screenshot({path:'.web-build/dungeon-talk.jpg',quality:92})
  await click('story-next');await p.waitForFunction(()=>inspectGame().dragon[0]===3)
  await p.keyboard.down('z')
  await p.waitForFunction(()=>inspectGame().dragon[0]===4)
  await p.screenshot({path:'.web-build/dungeon-duel.jpg',quality:92})
  const firstScale=await p.evaluate(()=>inspectGame().asterScale)
  await p.waitForFunction(()=>inspectGame().adventure[11]>0)
  await p.screenshot({path:'.web-build/dungeon-mirror.jpg',quality:90})
  // Use the party's spells to end the first duel and let the second cinematic play.
  const deadline=Date.now()+55000
  for(let cast=0;Date.now()<deadline;cast++){
    const s=await p.evaluate(()=>inspectGame())
    if(s.screen==='story')break
    assert.equal(s.screen,'play','First duel ended at boss health '+s.dragon[5])
    await p.keyboard.press(['0','4','5','8','3'][cast%5]);await p.waitForTimeout(450)
  }
  assert.equal(await p.evaluate(()=>inspectGame().adventure[7]),1,'The first duel must end in the potion scene')
  await p.keyboard.up('z')
  assert.equal(await p.evaluate(()=>inspectGame().adventure[3]),0)
  await p.waitForFunction(()=>inspectGame().adventure[9]>.49)
  assert(await p.getByText(/should know better by now/).isVisible())
  await p.screenshot({path:'.web-build/dungeon-potion.jpg',quality:92})
  await p.waitForFunction(()=>inspectGame().adventure[9]>.86)
  await p.screenshot({path:'.web-build/dungeon-growth.jpg',quality:92})
  await p.waitForFunction(()=>inspectGame().screen==='play'&&inspectGame().adventure[7]===2&&inspectGame().asterScale>2)
  assert(Math.abs(await p.evaluate(()=>inspectGame().asterScale)-firstScale*2)<.0001)
  await p.evaluate(()=>adventureCrowd())
  await p.keyboard.down('z')
  await p.waitForTimeout(2000)
  const result=await p.evaluate(async()=>{
    const deltas=[],start=performance.now(),types=new Set();let last=start,n=crowd()
    while(last-start<12500){
      await new Promise(requestAnimationFrame)
      const now=performance.now();deltas.push(now-last);last=now
      const s=inspectGame();if(s.dragon[0]===4||s.dragon[0]===5)types.add(s.adventure[5]);n=Math.min(n,crowd())
    }
    deltas.sort((a,b)=>a-b);const s=inspectGame()
    return {fps:+(deltas.length*1000/(last-start)).toFixed(1),p95:+deltas[Math.floor(deltas.length*.95)].toFixed(1),
      p99:+deltas[Math.floor(deltas.length*.99)].toFixed(1),over33:deltas.filter(v=>v>33.4).length,foes:n,kinds:[...types],
      resolution:[s.renderWidth,s.renderHeight],gpu:gpuName(),screen:s.screen}
  })
  await p.keyboard.up('z')
  assert.equal(result.screen,'play');assert.equal(result.foes,44);assert(result.kinds.length>=2)
  console.log('Adventure duel',JSON.stringify(result));assert.deepEqual(errors,[])
  await p.keyboard.press('p');await click('home');await click('choose');await click('hero0');await click('start')
  await p.waitForFunction(()=>inspectGame().screen==='play');assert.equal(await p.evaluate(()=>inspectGame().adventure[0]),0)
}finally{await b.close()}
