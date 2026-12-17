import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const make=index=>({id:'Xbox test '+index,index,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))})
    const pads=[make(0),make(1)]
    window.testPads=pads
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads.map(p=>p.connected?p:null)})
  })
  const probe=()=>page.evaluate(()=>coopProbe())
  const click=id=>page.click('[data-action="'+id+'"]')
  const wait=s=>page.waitForFunction(id=>document.querySelector('[data-action="'+id+'"]'),s)
  const axes=(id,values)=>page.evaluate(([i,a])=>testPads[i].axes=a,[id,values])
  const press=async(i,n)=>{
    await page.evaluate(([i,n])=>{testPads[i].buttons[n]={pressed:true,value:1}},[i,n])
    await page.waitForTimeout(100)
    await page.evaluate(([i,n])=>{testPads[i].buttons[n]={pressed:false,value:0}},[i,n])
  }
  async function choosePair(){
    await click('edit-seat-1');await click('hero0')
    await click('edit-seat-2');await click('hero2')
  }
  async function start(){
    await click('start')
    await page.waitForFunction(()=>typeof coopProbe==='function'&&document.querySelector('#loading').hidden&&document.querySelector('#menu').childElementCount===0)
  }
  const pause=async()=>{await page.keyboard.press('p');await wait('resume')}
  const home=async()=>{await pause();await click('home')}
  const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  await page.goto(pathToFileURL(resolve('.web-build/benchmark.html')).href)
  await click('choose');await click('players');await click('cpu-fill');await choosePair()
  await page.evaluate(()=>{testPads[1].connected=false})
  await page.waitForFunction(()=>document.querySelector('#controller-seats')?.textContent.includes('1 / 2'))
  assert(await page.locator('[data-action=start]').isDisabled())
  await page.evaluate(()=>{testPads[1].connected=true})
  await start()
  let state=await probe()
  assert.equal(state.party,2);assert.equal(state.players,2);assert.equal(state.shared,1);assert.deepEqual(state.selected,[0,2])
  assert(state.camera[1]>15)
  const baseHeight=state.camera[1]
  await page.evaluate(()=>{coopTrial(0);for(const p of testPads)p.buttons[6]={pressed:true,value:1}})
  await page.waitForFunction(()=>coopProbe().locked.every(Boolean),null,{timeout:3000})
  state=await probe()
  assert.deepEqual(state.targets,[1,0])
  assert.equal(state.camera[1],baseHeight)
  await page.waitForTimeout(400)
  await page.screenshot({path:'.web-build/duo-lock.jpg',quality:92})
  await page.evaluate(()=>{for(const p of testPads)p.buttons[6]={pressed:false,value:0}})
  await page.waitForFunction(()=>!coopProbe().locked.some(Boolean))
  await page.evaluate(()=>coopTrial(2))
  await axes(0,[1,0,0,-1]);await axes(1,[-1,0,0,-1])
  await page.waitForFunction(()=>{const p=coopProbe().position;return p[0]-p[2]>22},null,{timeout:6000})
  await axes(0,[0,0,0,0]);await axes(1,[0,0,0,0])
  state=await probe();assert(distance(state.position.slice(0,2),state.position.slice(2))>22,JSON.stringify(state))
  assert(state.camera[1]>baseHeight+1,JSON.stringify(state))
  assert(state.position[0]>0&&state.position[2]<0,JSON.stringify(state))
  await press(1,0);assert((await probe()).jump[1]>0)
  const before=(await probe()).mana;await press(1,7);let after=(await probe()).mana;assert(after[1]<before[1]);assert.equal(after[0],before[0])
  await page.screenshot({path:'.web-build/duo-overhead.jpg',quality:90})
  // The camera follows both wizards to opposite corners, even on the
  // first frame after a long teleport, and a view switch must not move them.
  await page.evaluate(()=>coopTrial(3))
  await page.waitForFunction(()=>coopProbe().camera[1]>48)
  const corners=await probe()
  assert(distance(corners.position.slice(0,2),corners.position.slice(2))>60)
  for(const [x,y,z] of corners.framing)assert(Math.abs(x)<.91&&Math.abs(y)<.71&&z<1,JSON.stringify(corners))
  await page.waitForFunction(()=>dragonProbe().walked>6,null,{timeout:12000})
  const guardian=await page.evaluate(()=>dragonProbe())
  assert.equal(guardian.prey,1)
  assert(Math.hypot(guardian.x-guardian.visualX,guardian.z-guardian.visualZ)<.01)
  await page.screenshot({path:'.web-build/duo-corners.jpg',quality:92})
  for(let i=0;i<2;i++){
    await pause();await click('settings');await click('perspective');await click('back');await click('resume')
    state=await probe();assert.equal(state.shared,i);assert.deepEqual(state.position,corners.position)
  }
  await page.evaluate(()=>{coopTrial(2);coopTrial(1)})
  await axes(1,[-1,0,0,0])
  await page.waitForFunction(()=>{const s=coopProbe();return s.position[0]-s.position[2]>20},null,{timeout:4000})
  await page.waitForTimeout(1900)
  await axes(1,[0,0,0,0])
  state=await probe();assert.equal(state.hp[0],0)
  assert(Math.abs(state.camera[0]-state.position[2])<2.2 && state.camera[1]<baseHeight+.6,JSON.stringify(state))
  await page.screenshot({path:'.web-build/duo-survivor.jpg',quality:92})
  await page.evaluate(()=>coopTrial(2))
  await pause();await click('settings');await click('perspective');await click('back');await click('resume')
  state=await probe();assert.equal(state.shared,0);assert.equal(state.firstPerson,true);assert(state.partnerCamera)
  assert(Math.abs(state.aspect-.8)<.04,JSON.stringify(state))
  await axes(1,[0,-1,.5,0]);await page.waitForTimeout(650);await axes(1,[0,0,0,0])
  const roaming=await probe()
  assert(distance(state.position.slice(0,2),roaming.position.slice(0,2))<.01)
  assert(distance(state.position.slice(2),roaming.position.slice(2))>.3)
  await page.screenshot({path:'.web-build/duo-split.jpg',quality:90})
  await page.evaluate(()=>{testPads[0].connected=false});await wait('resume')
  await page.evaluate(()=>{testPads[0].connected=true});await click('resume')
  // Reassign the two controllers independently, including a trigger swap.
  const controls=async()=>{await click('settings');await click('help');await click('preset-xbox')}
  const binding=action=>page.locator('[data-action=bind-'+action+'] kbd').textContent()
  await pause();await controls();await click('control-seat-0')
  await click('bind-use');await press(0,5)
  assert.equal(await binding('use'),'RB')
  assert.equal(await binding('special'),'X')
  await click('control-seat-1')
  assert.equal(await binding('use'),'X')
  await click('bind-jump');await press(0,4)
  assert.equal(await page.locator('[data-action=bind-jump]').getAttribute('aria-pressed'),'true','P1 captured a P2 assignment')
  await press(1,1);assert.equal(await binding('jump'),'B')
  await click('bind-primary');await press(1,6)
  assert.equal(await binding('primary'),'LT')
  assert.equal(await binding('focus'),'RT')
  await click('control-seat-0')
  assert.equal(await binding('jump'),'A')
  assert.equal(await binding('primary'),'RT')
  await click('back');await click('back');await click('resume')
  await press(1,0);assert.equal((await probe()).jump[1],0,'P2 still jumps with A')
  await press(1,1);state=await probe();assert(state.jump[1]>0&&state.jump[0]===0)
  await press(0,0);assert((await probe()).jump[0]>0)
  const mana=(await probe()).mana
  await press(1,6);assert((await probe()).mana[1]<mana[1],'P2 custom trigger did not cast')
  // The first physical controller becomes P2 in the mixed setup. The
  // bindings should follow the player through a reload and this switch.
  await home();await page.reload();await click('adventure');assert.equal(await page.locator('[data-action=cpu-fill]').count(),0)
  await click('seats');await choosePair();await start();state=await probe();assert.equal(state.party,2);assert.equal(state.players,2)
  const p=state.position;await axes(0,[1,0,0,0]);await page.waitForTimeout(450);await axes(0,[0,0,0,0])
  state=await probe();assert(distance(p.slice(0,2),state.position.slice(0,2))<.01);assert(distance(p.slice(2),state.position.slice(2))>.5)
  await press(0,1);state=await probe();assert(state.jump[1]>0&&state.jump[0]===0,'Mixed mode lost P2 jump')
  await home();await controls();await click('control-seat-1')
  assert.equal(await binding('primary'),'LT')
  await click('reset-controls')
  assert.equal(await binding('jump'),'A')
  assert.equal(await binding('primary'),'RT')
  await click('control-seat-0')
  assert.equal(await binding('use'),'RB','P2 reset erased P1 controls')
  await click('reset-controls');await click('back');await click('back')
  await click('choose');await click('cpu-fill');await choosePair();await start();assert.equal((await probe()).party,4)
  await home();await click('choose');await click('players');await click('cpu-fill');await click('hero0');await start();assert.equal((await probe()).party,1)
  await page.evaluate(()=>{coopTrial(0);testPads[0].buttons[6]={pressed:true,value:1}})
  await page.waitForFunction(()=>inspectGame().fov<49)
  assert.equal((await probe()).locked[0],0,'first-person focus remains manual')
  await page.evaluate(()=>testPads[0].buttons[6]={pressed:false,value:0})
  async function changeView(){
    await pause();await click('settings');await click('perspective');await click('back');await click('resume')
  }
  await changeView()
  await page.evaluate(()=>testPads[0].buttons[6]={pressed:true,value:1})
  await page.waitForFunction(()=>inspectGame().fov<49)
  assert.equal((await probe()).locked[0],0,'solo third-person defaults to manual')
  async function cycleAim(){
    await pause();await click('settings');await click('auto-aim');await click('back');await click('resume')
  }
  await cycleAim()
  await page.waitForFunction(()=>coopProbe().locked[0]===1,null,{timeout:3000})
  await page.waitForTimeout(500)
  await page.screenshot({path:'.web-build/solo-lock.jpg',quality:92})
  await page.evaluate(()=>testPads[0].buttons[6]={pressed:false,value:0})
  await page.waitForFunction(()=>!coopProbe().locked[0]&&inspectGame().fov>49)
  await cycleAim()
  assert.equal(await page.evaluate(()=>localStorage.nightwardEndlessAim),'Always off')
  await page.evaluate(()=>testPads[0].buttons[6]={pressed:true,value:1})
  await page.waitForFunction(()=>inspectGame().fov<49)
  assert.equal((await probe()).locked[0],0,'always off disables focus lock')
  await page.evaluate(()=>testPads[0].buttons[6]={pressed:false,value:0})
  await cycleAim()
  await changeView()
  if(process.argv.includes('--benchmark')){
    await home();await click('choose');await click('players');await click('seats');await click('cpu-fill');await click('map2');await choosePair()
    await start();await page.evaluate(()=>siege())
    for(let pass=0;pass<2;pass++){
      if(pass){await pause();await click('settings');await click('perspective');await click('back');await click('resume')}
      await page.waitForTimeout(2200)
      const report=await page.evaluate(async()=>{
        const start=performance.now();let last=start,frames=0,slow=0
        testPads[0].buttons[7]={pressed:true,value:1};testPads[1].buttons[7]={pressed:true,value:1}
        while(last-start<8000){await new Promise(requestAnimationFrame);const t=performance.now();if(t-last>33.4)slow++;frames++;last=t}
        testPads[0].buttons[7]={pressed:false,value:0};testPads[1].buttons[7]={pressed:false,value:0}
        return {perspective:coopProbe().firstPerson?'split first person':'shared overhead',
          fps:+(frames*1000/(last-start)).toFixed(1),over33ms:slow,undead:crowd(),scale:inspectGame().resolution,gpu:gpuName()}
      })
      assert.equal(report.undead,44);console.log(JSON.stringify(report))
    }
  }
  assert.deepEqual(errors,[])
  console.log('Passed both input setups, independent binding capture, persistence and reset, per-seat movement/aim/cast/jump, unrestricted shared camera and view switching, split views, disconnect/reconnect, Adventure duo and Survival party sizes 1, 2, 4.')
}finally{await browser.close()}
