import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readdirSync,statSync} from 'node:fs'
const scores=readdirSync('Web/Audio').filter(file=>file.endsWith('.adpcm'))
const frames=file=>statSync('Web/Audio/'+file).size
const tracks={}
for(const name of ['stormflight','tempest']){
  const file=name+'.adpcm'
  tracks[name]=frames(file)
  assert.deepEqual(scores.filter(other=>frames(other)===tracks[name]),[file],name+' must have a distinct loop length')
}
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,240));console.log(errors.at(-1))}})
  await p.addInitScript(()=>{
    if(location.hash==='#sky'){
      // Sparse spellbooks make accidental access to locked spells easy to spot.
      for(const [hero,chest] of [[0,1<<9],[1,(1<<8)|(1<<9)],[3,(1<<7)|(1<<9)]])
        localStorage.setItem('nightwardWizard'+hero,JSON.stringify({xp:0,chest}))
    }
    window.scoreLoops=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      start.apply(this,args)
      if(!this.loop)return
      const stem={frames:this.buffer.length,start:args[0]}
      window.scoreLoops.push(stem)
      this.addEventListener('ended',()=>window.scoreLoops.splice(window.scoreLoops.indexOf(stem),1),{once:true})
    }
    window.pads=[0,1].map(index=>({id:'Test '+index,index,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads})
  })
  const click=id=>p.click('[data-action="'+id+'"]'),press=k=>p.keyboard.press(k)
  const shot=name=>p.screenshot({path:'.web-build/sky-'+name+'.jpg',quality:93})
  const wait=ms=>p.waitForTimeout(ms)
  const probe=()=>p.evaluate(()=>flightProbe())
  const stage=n=>p.waitForFunction(n=>flightProbe().stage===n,n,{timeout:16000})
  const checkTrack=async(name,scene)=>{
    const {stage,phase,loops}=await p.evaluate(()=>{
      const {stage,phase}=flightProbe()
      return {stage,phase,loops:window.scoreLoops}
    })
    assert.equal(stage,scene==='summit'?'summit':'flight')
    if(stage==='flight')assert.equal(phase,scene)
    assert.deepEqual(loops.map(stem=>stem.frames),[tracks[name],tracks[name]],scene+' should play '+name)
    assert.equal(loops[0].start,loops[1].start,name+' stems should start together')
  }
  const cmd=x=>p.evaluate(x=>flightTrial(x),x)
  const view=async()=>{await press('p');await click('settings');await click('perspective');await click('back');await click('resume')}
  const url=pathToFileURL(resolve('.web-build/benchmark.html')).href
  await p.goto(url+'#sky')
  await p.waitForFunction(()=>document.getElementById('selectionLevel').naturalWidth>0);await shot('level')
  await click('hero0');await click('start');await stage('summit')
  await wait(2820);await shot('mount')
  await checkTrack('stormflight','summit')
  await wait(1120);await shot('launch')
  await wait(3370);await shot('team')
  await stage('flight')
  const start=await probe()
  assert.equal(start.party[0].level,2)
  assert.equal(start.party[0].learned,15|1<<9)
  assert.equal(start.party[0].selected,2)
  await p.waitForFunction(()=>observeFlight().players[0].speed>43,null,{timeout:2500})
  await p.keyboard.down('f')
  await p.waitForFunction(()=>observeFlight().shots.some(s=>s.kind==='bolt'&&s.slot===0))
  await p.waitForFunction(()=>observeFlight().target.slow>0)
  await p.keyboard.up('f')
  assert(await p.evaluate(()=>observeFlight().target.hp===observeFlight().target.maxHp))
  await shot('course')
  await checkTrack('stormflight','race')
  await press('Tab')
  await p.waitForFunction(()=>flightProbe().party[0].selected===3)
  await press('Tab')
  await p.waitForFunction(()=>flightProbe().party[0].selected===9)
  await p.keyboard.down('e')
  await p.waitForFunction(()=>flightProbe().party[0].cds[9]>0)
  await p.keyboard.up('e')
  await p.waitForFunction(()=>flightProbe().party[0].cast===0)
  await press('3')
  await p.waitForFunction(()=>flightProbe().party[0].cds[2]>0)
  await p.keyboard.down('a');await wait(430);await p.keyboard.up('a')
  assert((await probe()).party[0].x<0)
  await view();await wait(830);await shot('horn')
  await view()
  const stats=await p.evaluate(async()=>{
    const deltas=[];let t0=performance.now(),t=t0
    while(t-t0<3600){
      await new Promise(requestAnimationFrame)
      const a=performance.now();deltas.push(a-t);t=a
    }
    const state=inspectGame()
    return {fps:deltas.length*1000/(t-t0),p95:deltas.sort((a,b)=>a-b)[Math.floor(deltas.length*.95)],resolution:state.resolution,draws:state.draws}
  })
  console.log(stats)
  await shot('hazards')
  await cmd('lose');await stage('lost');await shot('loss')
  const loss=await probe()
  assert.equal(loss.time,150)
  assert.equal(loss.reason,'timeout')
  await p.waitForFunction(()=>flightProbe().screen==='lost');await click('start')
  await stage('summit');await press('Enter');await stage('flight')
  assert((await probe()).time<1)
  await cmd('close')
  await p.waitForFunction(()=>flightProbe().phase==='aster')
  await p.keyboard.down('f');await wait(1650);await shot('aster')
  assert((await probe()).time>150,'The chase deadline must allow a late duel')
  await checkTrack('tempest','aster')
  await cmd('hit');await stage('dragon');await wait(2560);await shot('summon')
  await stage('flight');await wait(2500);await shot('dragon')
  assert((await probe()).time>150,'The chase deadline must allow the dragon fight')
  await checkTrack('tempest','dragon')
  await cmd('hit');await stage('won');await p.keyboard.up('f')
  await wait(1680);await shot('fall')
  await wait(3760);await shot('landing')
  await wait(1970);await shot('corner')
  await stage('plea')
  assert.equal((await probe()).cleared,2)
  await p.goto(url+'#adventure');await p.reload()
  assert.equal((await probe()).cleared,2)
  assert.equal(await p.locator('[data-action=chapter3]').getAttribute('aria-pressed'),'true')
  await click('chapter2')
  await click('players');await click('edit-seat-1');await click('hero1');await click('edit-seat-2');await click('hero3')
  await click('start');await stage('summit');await cmd('skip');await stage('flight')
  await p.evaluate(()=>{pads[0].axes[0]=-.7;pads[1].axes[0]=.7})
  await wait(700);await shot('pair')
  const [a,b]=(await probe()).party
  assert(a.x<-3&&b.x>3)
  assert(a.speed>40&&b.speed>40)
  assert.deepEqual([a.level,b.level],[2,2])
  assert.deepEqual([a.learned,b.learned],[15|(1<<8)|(1<<9),15|(1<<7)|(1<<9)])
  // P1 cycles forward through the level-two spell to 8. P2 goes backward to 9.
  await p.evaluate(()=>pads.forEach((p,i)=>{p.axes[0]=0;p.buttons[15-i].pressed=true}))
  await p.waitForFunction(()=>flightProbe().party.every((p,i)=>p.selected===(i?9:3)))
  await p.evaluate(()=>pads[0].buttons[15].pressed=false)
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await p.evaluate(()=>pads[0].buttons[15].pressed=true)
  await p.waitForFunction(()=>flightProbe().party.every((p,i)=>p.selected===8+i))
  await p.evaluate(()=>pads.forEach((p,i)=>{p.buttons[15-i].pressed=false;p.buttons[5].pressed=true}))
  await p.waitForFunction(()=>flightProbe().party.every((p,i)=>p.cds[8+i]>0))
  await p.evaluate(()=>pads.forEach(p=>{p.buttons[5].pressed=false;p.buttons[7].pressed=true}))
  await p.waitForFunction(()=>flightProbe().party.every(p=>p.cds[0]>0))
  await p.evaluate(()=>pads.forEach(p=>p.buttons[7].pressed=false))
  await view();await wait(550);await shot('split')
  await press('p');await click('home');await click('settings');await click('reset-progress')
  await click('cancel-reset');assert.equal((await probe()).cleared,2)
  await p.evaluate(()=>{localStorage.nightwardV1='[4,5,6]';localStorage.nightwardWizard0='{"xp":2700,"chest":128}'})
  await click('reset-progress');await click('confirm-reset')
  assert.equal(await p.evaluate(()=>localStorage.getItem('nightwardWizard0')),null)
  assert.equal(await p.evaluate(()=>localStorage.nightwardV1),'[4,5,6]')
  await p.reload();assert.equal((await probe()).cleared,0)
  assert.match(await p.locator('#menu').innerText(),/choose starting level/i)
  for(const level of [1,2,3,4]){
    const button=p.locator('[data-action="chapter'+level+'"]')
    assert.equal(await button.getAttribute('aria-pressed'),String(level===1))
    assert(await button.isEnabled())
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
  }
  assert.equal((await probe()).cleared,0)
  assert.deepEqual(errors,[])
  console.log('Stormflight scenes, music, input, retry, both bosses, co-op, views, saves and reset passed.')
}finally{await browser.close()}
