import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Run against the private benchmark bundle. Neither session reads or writes a
// profile from the user's browser. Render the scenes with sound output muted.
const url=pathToFileURL(resolve('.web-build/benchmark.html')).href+'#adventure'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
try{
  for(const count of [1,2])await exercise(count)
}finally{await browser.close()}

async function exercise(count){
  const duo=count===2
  const page=await browser.newPage({viewport:{width:1120,height:700}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:45000})
  const stage=s=>wait(expected=>window.emberProbe?.()?.stage===expected,s)
  const photo=name=>page.screenshot({path:'.web-build/trial-'+count+'p-'+name+'.jpg',quality:90})
  const click=id=>page.locator('[data-action="'+id+'"]').click()
  const saved=()=>page.evaluate(()=>Number(localStorage.nightwardAdventureCleared))
  const checkpoint=async n=>assert.equal(await page.getAttribute('[data-action=chapter'+n+']','aria-pressed'),'true')
  const press=(index,...values)=>page.evaluate(({index,values})=>{
    values.forEach((held,i)=>{window.pads[i].buttons[index]={pressed:held,value:Number(held)}})
  },{index,values})
  const hold=async active=>{
    if(duo)await press(7,active,active)
    else if(active)await page.mouse.down()
    else await page.mouse.up()
  }
  const age=seconds=>page.evaluate(t=>{emberProbe().age=t},seconds)
  try{
    await page.addInitScript(duo=>{
      localStorage.nightwardAdventureCleared??='2'
      window.pulses=[[],[]]
      window.pads=Array.from({length:duo?2:0},(_,index)=>({
        index,id:'Xbox '+index,mapping:'standard',connected:true,axes:[0,0,0,0],
        vibrationActuator:{
          playEffect(name,params){
            pulses[index].push({name,...params})
            return Promise.resolve('complete')
          }
        },
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))
      }))
      Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads})
    },duo)
    await page.goto(url)
    await checkpoint(3)
    if(duo)for(const key of ['players','edit-seat-1','hero1','edit-seat-2','hero2'])await click(key)
    else await click('hero0')
    await click('start');await stage('plea')
    assert.deepEqual(await page.evaluate(()=>emberProbe().players.map(p=>[p.level,p.hp,p.mana,p.attack])),Array(count).fill([3,110,110,1.5]))
    assert.equal(await page.evaluate(()=>emberProbe().players.length),count)
    if(duo){
      await press(3,true);await stage('ready');await press(3,false)
    }else{
      for(const next of ['terms','college','spark','comets','bloom','eclipse','ready']){
        await page.evaluate(()=>{const g=emberProbe();g.age=g.cue[1]})
        await stage(next)
      }
      await page.mouse.move(550,350)
    }
    await wait(()=>emberProbe().age>.45);await photo('ready')
    console.log(count+'P intro passed')
    if(duo){
      await press(7,true,false)
      await wait(()=>emberProbe().players[0].held)
      assert.equal(await page.evaluate(()=>emberProbe().stage),'ready')
    }
    await hold(true);await stage('draw')
    if(duo)await press(7,true,false)
    else await hold(false)
    await stage('miss')
    assert.match(await page.evaluate(()=>emberProbe().reason),duo?/P2.*Too early/:/Too early/)
    await hold(false);await age(1.75);await stage('ready')
    await hold(true);await stage('draw')
    await page.evaluate(()=>{const g=emberProbe();g.age=g.delay+g.limit})
    await stage('miss')
    assert.match(await page.evaluate(()=>emberProbe().reason),/Too late/)
    await hold(false);await age(1.75);await stage('ready')
    assert(await page.evaluate(()=>emberProbe().players.every(p=>!p.tokens&&!p.time)))
    assert.equal(await saved(),2)
    await hold(true);await stage('draw')
    await page.evaluate(()=>{const g=emberProbe();g.age=g.delay-.05})
    await wait(()=>emberProbe().age>=emberProbe().delay)
    await hold(false);await stage('reward')
    assert(await page.evaluate(()=>emberProbe().players.every(p=>p.tokens>0)))
    await age(2.75);await stage('ready')

    // Keep the button down to verify a held trigger only counts as one tap.
    await hold(true);await stage('taps')
    await wait(()=>emberProbe().age>.3)
    assert(await page.evaluate(()=>emberProbe().players.every(p=>p.taps===1)))
    await hold(false);await age(9.95);await stage('miss')
    await age(1.75);await stage('ready')
    // Send actual RT or F transitions, each separated by at least one frame.
    for(let i=1;i<=23;i++){
      if(duo&&i===1){
        await press(7,true,false)
        await wait(()=>emberProbe().players[0].ready)
        await press(7,false,false)
        await wait(()=>!emberProbe().players[0].held)
        await press(7,false,true)
      }else if(duo)await hold(true)
      else await page.keyboard.down('f')
      await wait(n=>emberProbe().stage==='taps'&&emberProbe().players.every(p=>p.taps===n),i)
      if(duo)await hold(false)
      else await page.keyboard.up('f')
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    }
    await photo('taps')
    await stage('reward')
    assert(await page.evaluate(()=>emberProbe().players.every(p=>p.bonus===3)))
    await age(2.75);await stage('ready')
    console.log(count+'P release and tap rounds passed')

    if(duo){
      await press(7,false,true)
      await wait(()=>emberProbe().players[1].ready)
      await hold(false)
      await wait(()=>!emberProbe().players[1].held)
      await press(7,true,false)
    }else await hold(true)
    await stage('inhale');await hold(false)
    await stage('rings')
    // Follow the nearest ring with ordinary left/right movement. Alternate
    // keyboard keys via DOM events so the pilot and game see the same frames.
    await page.evaluate(duo=>{
      let move=0
      function steer(){
        const g=emberProbe(),active=g?.stage==='rings'
        g.players.forEach((p,i)=>{
          const r=g.rings.find(r=>r.seat===i&&r.z<=3.6)
          // Vary P2's catch total so swapped or duplicated pulses fail.
          const next=active&&i===1&&g.age<3?1:active&&r?Math.sign(r.x-p.x):0
          if(duo)pads[i].axes[0]=next
          else if(move!==next){
            const emit=(type,x)=>window.dispatchEvent(new KeyboardEvent(type,{code:x<0?'KeyA':'KeyD'}))
            if(move)emit('keyup',move)
            if(next)emit('keydown',next)
            move=next
          }
        })
        if(active)requestAnimationFrame(steer)
      }
      steer()
    },duo)
    await wait(()=>emberProbe().age>6);await photo('rings')
    await wait(()=>emberProbe().stage!=='rings')
    assert.equal(await page.evaluate(()=>emberProbe().stage),'reward')
    assert(await page.evaluate(()=>Math.max(...emberProbe().players.map(p=>p.catches))>emberProbe().boss.catches))
    if(duo){
      const {counts,effects}=await page.evaluate(()=>({counts:emberProbe().players.map(p=>p.catches),effects:pulses}))
      assert(counts[0]>counts[1]&&counts[1]>0)
      assert.deepEqual(effects.map(list=>list.length),counts)
      assert(effects.flat().every(e=>e.name==='dual-rumble'&&e.duration>0&&e.weakMagnitude>0))
    }
    await age(2.75);await stage('betrayal')
    console.log(count+'P ring round passed')

    await page.keyboard.press('Enter');await stage('briefing');await photo('briefing')
    await hold(true);await stage('duel');await hold(false)
    if(duo)await press(4,true,true)
    else await page.keyboard.down('q')
    await wait(()=>emberProbe().players.every(p=>p.guard>0))
    if(duo)await press(4,false,false)
    else await page.keyboard.up('q')

    // Check the normal charge and infused release before shortening enemy HP.
    const cast=async special=>{
      await hold(true)
      await wait(()=>emberProbe().players.every(p=>p.charge>.18))
      if(special){
        await photo('charge')
        if(duo)await press(5,true,true)
        else await page.keyboard.down('e')
      }
      await hold(false)
      await wait(()=>emberProbe().players.every(p=>p.charge===0&&p.shots>0))
      if(special){
        if(duo)await press(5,false,false)
        else await page.keyboard.up('e')
        assert(await page.evaluate(()=>emberProbe().players.every(p=>p.next===1)))
      }
    }
    await cast(true)
    await wait(()=>emberProbe().boss.hp<emberProbe().boss.maxHp&&!emberProbe().bolts.some(b=>b.owner>=0))
    await page.evaluate(()=>{emberProbe().boss.hp=1})
    for(let i=0;i<8&&await page.evaluate(()=>emberProbe().stage==='duel');i++){
      await cast(false)
      await wait(()=>emberProbe().stage!=='duel'||!emberProbe().bolts.some(b=>b.owner>=0))
    }
    await stage('split');await wait(()=>emberProbe().age>1.65);await photo('split')
    assert.equal(await saved(),2)
    if(duo){await press(3,true);await stage('duel');await press(3,false)}
    await stage('duel')
    assert.deepEqual(await page.evaluate(()=>[emberProbe().phase,emberProbe().enemies.length]),[2,3])
    await wait(()=>emberProbe().age>.45);await photo('clones')
    await page.evaluate(()=>emberProbe().enemies.forEach(e=>e.hp=1))
    for(let i=0;i<15&&await page.evaluate(()=>emberProbe().stage==='duel');i++){
      await cast(false)
      await wait(()=>emberProbe().stage!=='duel'||!emberProbe().bolts.some(b=>b.owner>=0))
    }
    await stage('gloves')
    assert(await page.evaluate(()=>emberProbe().enemies.every(e=>e.hp===0)&&!emberProbe().brutes.length))
    await wait(()=>emberProbe().age>1.55);await photo('gloves')
    await age(5.68);await photo('reply')
    if(duo){await press(3,true);await stage('boxingReady');await press(3,false)}
    await stage('boxingReady');await photo('guard')
    assert.equal(await saved(),2)
    // Drive the real trigger polling or keyboard and mouse event handlers.
    await page.evaluate(async duo=>{
      const frame=()=>new Promise(r=>requestAnimationFrame(r))
      for(let i=0;i<(duo?50:100);i++){
        if(duo){
          for(const [seat,pad] of pads.entries()){
            const left=(seat+i)%2===0
            pad.buttons[6]={pressed:left,value:Number(left)}
            pad.buttons[7]={pressed:!left,value:Number(!left)}
          }
        }else if(i%4<2){
          const code=i%2?'KeyJ':'KeyF'
          for(const event of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(event,{code}))
        }else{
          const button=i%2?2:0
          document.getElementById('world').dispatchEvent(new MouseEvent('mousedown',{button,bubbles:true}))
          window.dispatchEvent(new MouseEvent('mouseup',{button}))
        }
        await frame();await frame()
        const g=emberProbe()
        if(g.punches!==(i+1)*g.players.length)throw Error('Incorrect punch count at '+i)
        if(i<5&&!g.players.every((p,seat)=>p.hand===((i+seat)%2?1:-1)))throw Error('Wrong hand')
      }
    },duo)
    await stage('knockout');await photo('knockout')
    assert.equal(await saved(),2)
    await stage('smoke')
    await page.evaluate(()=>{const g=emberProbe();g.age=g.cue[1]-.1})
    await stage('escape')
    assert.equal(await saved(),3)
    await page.keyboard.press('Enter');await stage('trail')
    console.log(count+'P duel, boxing and escape passed')
    // Drive the actual controllable characters through all three echoes.
    // Alternate sticks in co-op. Solo uses WASD one axis at a time.
    for(let i=0;i<3;i++){
      if(duo){
        await wait(i=>{
          const g=emberProbe(),p=g.players[i%2],t=g.traces[i],stick=pads[i%2].axes
          stick[0]=t.found?0:Math.max(-1,Math.min(1,t.x-p.x))
          stick[1]=t.found?0:Math.max(-1,Math.min(1,t.z-p.z))
          return t.found
        },i)
      }else{
        for(const [axis,minus,plus] of [['x','a','d'],['z','w','s']]){
          const delta=await page.evaluate(({i,axis})=>{
            const g=emberProbe(),t=g.traces[i]
            return t.found?0:t[axis]-g.players[0][axis]
          },{i,axis})
          if(Math.abs(delta)<.4)continue
          const key=delta<0?minus:plus
          await page.keyboard.down(key)
          await wait(({i,axis})=>{
            const g=emberProbe(),t=g.traces[i]
            return t.found||Math.abs(t[axis]-g.players[0][axis])<.4
          },{i,axis})
          await page.keyboard.up(key)
        }
      }
      await wait(i=>emberProbe().traces[i].found,i)
    }
    await wait(()=>inspectGame().screen==='victory')
    assert.equal(await saved(),4)
    await page.reload();await checkpoint(4)
    assert.equal(await saved(),4)
    assert.deepEqual(errors,[])
    console.log(count+'P trail and saved chapter passed')
  }catch(e){
    await photo('failure').catch(()=>{})
    console.error(await page.evaluate(()=>{
      const g=window.emberProbe?.()
      return {stage:g?.stage,age:g?.age,reason:g?.reason,players:g?.players,menu:document.querySelector('#menu')?.innerText}
    }).catch(()=>null))
    throw e
  }finally{await page.close()}
}
