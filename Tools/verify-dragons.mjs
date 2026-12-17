import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// Only the benchmark edition exposes the helpers that open rooms, deliver a
// finishing hit, and skip the ordinary zombie kills between boss encounters.
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
  // Keep real controllers from steering the fixture or changing menus.
  await page.addInitScript(()=>Object.defineProperty(navigator,'getGamepads',{value:()=>[]}))
  const faults=[]
  page.on('pageerror',e=>faults.push(e.message))
  page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,300))})
  const state=()=>page.evaluate(()=>dragonProbe())
  const wait=id=>page.waitForFunction(id=>dragonProbe().state===id,id,{timeout:18000})
  const snap=name=>page.screenshot({path:'.web-build/'+name+'.jpg',type:'jpeg',quality:89})
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  const record=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nightwardBossRecord')))
  await page.evaluate(()=>{localStorage.nightwardV1='[7,4,2]'})
  await page.reload()
  await page.waitForSelector('.records dd')
  assert.deepEqual(await page.locator('.records dd').allTextContents(),['7','—','0 / 5'])
  for(let map=0;map<3;map++){
    if(map>0){
      await page.click('[data-action=settings]');await page.click('[data-action=perspective]');await page.click('[data-action=back]')
    }
    await page.click('[data-action=choose]');await page.click('[data-action=map'+map+']');await page.click('[data-action=hero0]')
    await page.click('[data-action=start]');await page.waitForFunction(()=>inspectGame().screen==='play')
    const first=await state()
    assert.equal(first.state,0)
    assert.ok(first.visible)
    assert.equal(first.maxHp,[4380,4950,4140][map])
    if(!map)assert.equal(await record(),null)
    const allOpen=map===1
    await page.evaluate(all=>openDragonRoom(all),allOpen)
    await wait(1)
    const sleep=await state()
    // Stay in the starting room: no boss click, walking or controller input.
    await wait(2)
    assert(Math.abs((await state()).time-sleep.time-3)<.35)
    let previousRoom
    for(let round=1;round<=3;round++){
      const boss=await state()
      assert.equal(boss.round,round);assert.equal(boss.power,1.5**(round-1))
      assert(Math.abs(boss.maxHp/sleep.maxHp-boss.power)<.005)
      if(round>1)assert.notEqual(boss.room,previousRoom)
      await page.evaluate(()=>watchDragon())
      await wait(3)
      if(round===3)await page.evaluate(()=>dragonCrowd())
      await page.evaluate(()=>defeatGuardian())
      if(round===3)break
      await wait(9)
      if(!map)await page.waitForFunction(n=>JSON.parse(localStorage.nightwardBossRecord).defeated===n,round,{timeout:2000})
      await page.waitForFunction(()=>dragonProbe().y>3&&dragonProbe().visualY>2)
      if(map===2&&round===1)await snap('guardian-liftoff')
      await wait(10)
      previousRoom=boss.room
      await page.evaluate(()=>endDragonWave())
      await page.waitForFunction(n=>dragonProbe().round===n,round+1)
      const relocated=await state()
      assert.notEqual(relocated.room,previousRoom)
      if(!allOpen){
        assert.equal(relocated.opened&(1<<relocated.room),0)
        assert.equal(relocated.state,0)
        assert.ok(relocated.visible)
        await page.evaluate(()=>openDragonRoom(false))
      }
      await wait(1);await wait(2)
    }
    await wait(7);await wait(11)
    assert((await state()).frozen)
    const undead=()=>page.evaluate(()=>crowd())
    assert.equal(await undead(),44)
    await wait(12)
    assert((await state()).frozen)
    await page.evaluate(()=>watchDragon(8,.37))
    await page.waitForFunction(()=>dragonProbe().state===12&&dragonProbe().phase>.50)
    if(map===2)await snap('big-mamma-descends')
    await wait(2)
    const mother=await state()
    if(!map)assert.deepEqual(await record(),{reached:4,defeated:3,map})
    assert.equal(mother.frozen,false);assert.equal(mother.power,4.5);assert.equal(mother.scale,2)
    assert(Math.abs(mother.maxHp/sleep.maxHp-4.5)<.005)
    assert(Math.abs(mother.visualScale-2)<.01)
    await page.evaluate(()=>watchDragon(6.5,.14))
    await wait(5)
    if(map===2)await snap('big-mamma-fire')
    const report=await page.evaluate(async()=>{
      let last=performance.now(),start=last,count=0,slow=0
      while(last-start<3500){
        await new Promise(requestAnimationFrame)
        const now=performance.now();if(now-last>33.4)slow++;last=now;count++
      }
      return {fps:Math.round(1000*count/(last-start)),framesOver33ms:slow,undead:crowd(),gpu:gpuName()}
    })
    await page.evaluate(()=>watchDragon(2,.28))
    await wait(13)
    const before=await page.evaluate(()=>shardTotal())
    await page.evaluate(()=>defeatGuardian())
    await wait(11)
    const reward=await page.evaluate(()=>shardTotal())-before
    assert(reward>=50&&reward<=60,`Big Mamma dropped ${reward} shards`)
    report.motherShards=reward
    const panic=await state()
    assert.equal(panic.frozen,false)
    const distance=([x,z])=>Math.hypot(x-panic.x,z-panic.z)
    const start=await page.evaluate(()=>hordePositions())
    await page.evaluate(()=>watchDragon(10,.62))
    await wait(12)
    const fleeing=await page.evaluate(()=>hordePositions())
    report.fleeing=fleeing.filter((p,i)=>distance(p)>distance(start[i])+.5).length
    assert(report.fleeing>0,'Expected the horde to flee')
    await page.waitForFunction(()=>dragonProbe().state===12&&dragonProbe().phase>.47)
    const swoop=await state()
    assert.equal(swoop.round,5);assert(swoop.horns&&!swoop.frozen)
    const displacement=Math.hypot(swoop.visualX-swoop.x,swoop.visualZ-swoop.z)
    // Mount Pyre erupts vertically through the Caldera, the other maps bank in.
    assert(swoop.visualY>1)
    if(map===1)assert(displacement<.01&&Math.abs(swoop.visualY-swoop.y)<.01)
    else assert(displacement>1)
    await snap('big-daddy-swoop-'+map)
    await wait(2)
    const father=await state()
    if(!map)assert.deepEqual(await record(),{reached:5,defeated:4,map})
    assert.equal(father.power,mother.power*1.5)
    assert.equal(father.scale,mother.scale*1.5)
    assert.equal(father.visualScale,father.scale)
    assert(Math.abs(father.maxHp/mother.maxHp-1.5)<.005)
    assert(Math.hypot(father.visualX-father.x,father.visualY,father.visualZ-father.z)<.01)
    await page.evaluate(()=>watchDragon(10,.45))
    await page.waitForFunction(()=>dragonProbe().state===2&&dragonProbe().phase>.36)
    await snap('big-daddy-roar-'+map)
    await page.evaluate(()=>watchDragon(4,.40))
    await wait(13)
    const previous=await page.evaluate(()=>shardTotal())
    await page.evaluate(()=>defeatGuardian())
    await wait(8)
    report.fatherShards=await page.evaluate(()=>shardTotal())-previous
    assert(report.fatherShards>=75&&report.fatherShards<=90,`Big Daddy dropped ${report.fatherShards} shards`)
    await page.evaluate(()=>endDragonWave())
    await page.waitForTimeout(400)
    assert.equal((await state()).state,8)
    console.log('Guardian cycle, Big Mamma and Big Daddy passed',map,JSON.stringify(report))
    await page.keyboard.press('p');await page.click('[data-action=home]')
  }
  await page.reload()
  await page.waitForSelector('.records dd')
  const stats=await page.locator('.records dd').allTextContents()
  assert(Number(stats[0])>=15)
  assert.match(stats[1],/^#5 · Big Daddy$/i)
  assert.equal(stats[2],'5 / 5')
  await snap('endless-records')
  assert.deepEqual(faults,[])
}finally{await browser.close()}
