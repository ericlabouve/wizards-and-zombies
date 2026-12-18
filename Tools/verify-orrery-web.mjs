// Run after npm run build and node Tools/prepare-benchmark.mjs.
// Dedicated test contexts never inherit the player's saves or controller input.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const url=pathToFileURL(resolve('.web-build/benchmark.html')).href
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
async function run(mode,first,duo,lite){
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(0,400))})
  const click=id=>p.click('[data-action="'+id+'"]')
  const snap=id=>p.screenshot({path:'.web-build/orrery-'+mode+'-'+id+'.jpg',quality:91})
  await p.addInitScript(first=>{
    localStorage.nightwardView=first?'first':'third'
    const pads=[0,1].map(index=>({index,id:'Xbox '+index,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
  },first)
  try{
    if(mode==='wardrobe')await p.addInitScript(()=>{
      localStorage.nightwardBossRecord=JSON.stringify({map:1,reached:5,defeated:4})
      localStorage.nightwardV1='[18,24,3,0]'
    })
    await p.goto(url+(lite?'#xbox':''))
    await click('choose')
    if(duo){await click('players');await click('cpu-fill')}
    assert.equal((await p.locator('[data-action="map4"]').innerText()).trim().toLowerCase(),"astra's world")
    await click('map4')
    if(duo)await click('edit-seat-1')
    await click('hero0')
    if(duo){await click('edit-seat-2');await click('hero2')}
    await click('start')
    await p.waitForFunction(()=>window.orreryProbe&&document.querySelector('#loading').hidden&&!document.querySelector('#menu').childElementCount)
    const info=await p.evaluate(()=>({...coopProbe(),...orreryProbe()}))
    assert.equal(info.firstPerson,first)
    assert.equal(info.players,duo?2:1)
    assert.equal(info.lite,lite)
    if(duo)assert.equal(info.shared,first?0:1)
    if(mode.startsWith('slalom')){
      await p.evaluate(()=>visitPassage())
      await p.keyboard.down('w')
      await p.waitForFunction(()=>orreryProbe().air>0)
      await p.keyboard.up('w')
      await p.waitForFunction(()=>orreryProbe().lift>7.99)
      await snap('fork')
      // The portal faces south. Simulate normal directional key presses
      // through the crossing and take both colours before a jump dive.
      await p.evaluate(()=>{
        const keys=['a','d','w','s'],held=new Set()
        function fly(){
          const {rings:r,air,at:[x,z]}=orreryProbe()
          const i=r[0]%2?7:4,dx=r[i]-x,dz=r[i+1]-z
          const keep=air>.6&&r[0]<7
          const down=[dx>.4,dx<-.4,dz>.4,dz<-.4]
          keys.forEach((key,n)=>{
            if(!!(keep&&down[n])===held.has(key))return
            if(keep&&down[n])held.add(key)
            else held.delete(key)
            window.dispatchEvent(new KeyboardEvent(held.has(key)?'keydown':'keyup',{
              key,code:'Key'+key.toUpperCase(),bubbles:true
            }))
          })
          if(keep)requestAnimationFrame(fly)
        }
        fly()
      })
      await p.waitForFunction(()=>orreryProbe().rings[0]>=2||!orreryProbe().air)
      await snap('chain')
      await p.waitForFunction(()=>orreryProbe().rings[0]===7||!orreryProbe().air)
      const a=await p.evaluate(()=>orreryProbe())
      await snap('charged')
      assert.equal(a.rings[0],7,JSON.stringify(a.rings)+' '+a.at)
      await p.keyboard.press('Space',{delay:90})
      await p.waitForFunction(()=>orreryProbe().rest>0)
      assert.deepEqual(errors,[])
      console.log(mode,'seven rings, chain',a.rings[1],'time to spare',a.air.toFixed(2))
      return
    }
    if(mode.startsWith('hour')){
      await p.evaluate(()=>visitDescent(5))
      await p.waitForFunction(()=>orreryProbe().stage===6)
      await p.waitForFunction(()=>orreryProbe().state===3)
      await snap('arrival')
      await p.waitForFunction(()=>orreryProbe().state===4)
      const b=await p.evaluate(()=>orreryProbe())
      assert.deepEqual([b.stage,b.depth,b.bossHP,b.move],[6,3,duo?48000:32000,6])
      await p.waitForFunction(()=>orreryProbe().state===5&&orreryProbe().phase>.28)
      await snap('sweep')
      await p.evaluate(()=>visitDescent(6))
      await p.waitForFunction(()=>orreryProbe().state===7&&orreryProbe().phase>.12)
      await snap('broken')
      await p.waitForFunction(()=>orreryProbe().phase>.54)
      await snap('release')
      await p.waitForFunction(()=>orreryProbe().phase>.78)
      await snap('eclipse')
      await p.waitForFunction(()=>orreryProbe().fall===4)
      await p.waitForFunction(()=>orreryProbe().cycle===1)
      assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.nightwardBossRecord)),{map:4,reached:6,defeated:6})
      assert.deepEqual(errors,[])
      console.log(mode,'sixth boss, reversal, defeat and cycle 2')
      return
    }
    if(mode.startsWith('scars')){
      for(let stage=1;stage<=5;stage++){
        for(const turn of [0,1]){
          await p.evaluate(([stage,turn])=>visitCourt(stage,4+200*turn,.18),[stage,turn])
          await p.waitForTimeout(217)
          const a=await p.evaluate(()=>orreryProbe())
          assert.deepEqual([a.cycle,a.stage],[turn,stage])
          await snap('guardian-'+stage+'-'+turn)
        }
      }
      assert.deepEqual(errors,[])
      console.log(mode,'five guardians before and after the first return')
      return
    }
    if(mode.startsWith('breaker')){
      for(let z=0;z<4;z++){
        await p.evaluate(z=>visitBreaker(z),z)
        await p.waitForFunction(()=>tideProbe().arrival<.65)
        await snap('surf-'+z)
        await p.waitForFunction(()=>tideProbe().arrival<.36)
        await p.keyboard.press('Space',{delay:82})
        await p.waitForFunction(()=>tideProbe().outcome!==0)
        assert.equal(await p.evaluate(()=>tideProbe().outcome),-2)
      }
      assert.deepEqual(errors,[])
      console.log(mode,'four crests drawn and jumped')
      return
    }
    if(mode.startsWith('eclipse')){
      if(!first&&!duo){
        await p.keyboard.down('w')
        await p.waitForFunction(()=>orreryProbe().at[1]<4)
        await p.keyboard.up('w')
        await p.evaluate(()=>visitStrand(0,9,0,.23))
        await p.waitForTimeout(380)
        await snap('home')
      }
      await p.evaluate(()=>visitDescent(4))
      for(const t of [.12,.30,.5,.625,.8,.93]){
        await p.waitForFunction(t=>orreryProbe().fraction>=t,t)
        await snap('return-'+Math.round(t*100))
      }
      await p.waitForFunction(()=>orreryProbe().cycle===1)
      const a=await p.evaluate(()=>orreryProbe())
      assert.deepEqual([a.wave,a.mask,a.stage,a.state,a.depth,a.fall],[16,0,1,0,0,0])
      assert.deepEqual(a.at,[0,9])
      assert.equal(a.bossHP,duo?8400:4800)
      await p.waitForTimeout(330)
      await snap('shore')
      if(!first&&!duo){
        await p.evaluate(()=>lookDown())
        await p.waitForTimeout(620)
        await snap('footsteps')
      }
      assert.deepEqual(errors,[])
      console.log(mode,'back at the starting beach, wave 16, all gates closed, Bell Prior HP',a.bossHP)
      return
    }
    if(mode.startsWith('banner')){
      // Confirm what each viewer actually reads. A single fixed strike
      // marks both nearby seats. Only one player sidesteps at first.
      await p.evaluate(()=>{
        window.tells=[]
        const g=document.querySelector('#hud').getContext('2d'),draw=g.fillText
        g.fillText=function(s,...args){
          if(/Pendulum|Leave the mark/.test(s)&&tells.at(-1)!==s)tells.push(s)
          draw.call(this,s,...args)
        }
        visitCourt(1,104,0)
      })
      await p.waitForFunction(()=>tells.includes('Pendulum · Leave the mark'))
      const step=(seat,amount)=>p.evaluate(([i,a])=>{navigator.getGamepads()[i].axes[0]=a},[seat,amount])
      assert.equal(await p.evaluate(()=>orreryProbe().footing[0]),-1)
      if(duo){
        await step(1,1)
        await p.waitForFunction(()=>tells.includes('P1 · Leave the mark'),null,{timeout:1500})
        await step(1,0)
        assert.deepEqual(await p.evaluate(()=>orreryProbe().footing),[-1,1])
        await snap('one')
      }
      await step(0,-1)
      await p.waitForFunction(()=>tells.includes('Pendulum · Clear'),null,{timeout:1500})
      await step(0,0)
      await snap('clear')
      assert.deepEqual(errors,[])
      console.log(mode,await p.evaluate(()=>tells))
      return
    }
    if(mode.startsWith('valve')){
      const state=()=>p.evaluate(()=>wardProbe())
      assert.deepEqual((await state()).eyes,[1,1,0,0,0,0])
      await p.evaluate(()=>terrace(-4.53,-3,-Math.PI/2,-.37))
      await p.waitForFunction(()=>wardProbe().site===0&&wardProbe().eyes.every(n=>n===1))
      await snap('open')
      await p.keyboard.down('KeyF')
      try{
        await p.waitForFunction(()=>wardProbe().progress>.23)
        assert.equal((await state()).eyes[0],1)
        await p.waitForFunction(()=>wardProbe().health===1&&wardProbe().eyes[0]===0)
      }finally{await p.keyboard.up('KeyF')}
      assert.deepEqual((await state()).eyes,[0,1,1,1,1,1])
      await snap('closed')
      await p.keyboard.press('Escape')
      const plate=p.locator('.orrery-chart canvas')
      await plate.waitFor()
      assert.match(await plate.getAttribute('aria-label'),/Warded shells 1 of 6/)
      await snap('chart')
      assert.deepEqual(errors,[])
      console.log(mode,'First-person ward closes only the targeted eye')
      return
    }
    if(mode.startsWith('voices')){
      const pause=async()=>{
        await p.keyboard.press('Escape')
        await p.waitForSelector('.orrery-chart canvas')
      }
      const tap=async j=>{
        for(const pressed of [true,false]){
          await p.evaluate(([j,pressed])=>{navigator.getGamepads()[0].buttons[j]={pressed,value:+pressed}},[j,pressed])
          await p.waitForTimeout(93)
        }
      }
      const canvas=p.locator('.pearl-voices canvas')
      const line=()=>canvas.getAttribute('aria-label')
      await pause()
      assert.equal(await canvas.count(),0)
      await click('resume')
      await p.evaluate(()=>visitNacre(6.1))
      await p.waitForFunction(()=>orreryProbe().trail&&!orreryProbe().passage)
      await pause()
      await tap(13);await tap(0)
      assert(await canvas.isVisible())
      assert.match(await line(),/Arrival Court. Unfound/)
      await tap(14)
      assert.match(await line(),/Crown of Noon. Unfound/)
      await tap(1)
      assert(await canvas.isHidden())
      await click('resume')
      // Start in a different chamber so a counter cannot impersonate
      // the latest witness. Finish in the arrival court.
      await p.evaluate(()=>{
        window.heard=[]
        const g=document.querySelector('#hud').getContext('2d'),draw=g.fillText
        g.fillText=function(s,...args){
          if(/The weaver|Manta Quay/.test(s))heard.push(s)
          draw.call(this,s,...args)
        }
      })
      for(const i of [1,6,2,4,3,5,0]){
        await p.evaluate(i=>visitPearl(i),i)
        await p.waitForFunction(i=>orreryProbe().caught&(1<<i),i)
        if(i===1){
          await p.waitForFunction(()=>heard.some(s=>s.includes('The weaver')&&s.includes('1/7')))
          await snap('caught')
          const copies=await p.evaluate(async()=>{
            heard=[]
            await new Promise(requestAnimationFrame)
            return heard.filter(s=>s.includes('The weaver')).length
          })
          assert.equal(copies,first&&duo?2:1)
          await pause();await click('pearl-voices')
          assert.match(await line(),/The weaver/)
          await click('resume')
        }
      }
      await p.waitForFunction(()=>heard.some(s=>s.includes('Sky gate open')))
      await p.evaluate(()=>visitDescent(3,.98))
      await p.waitForFunction(()=>orreryProbe().depth===3)
      await pause();await click('pearl-voices')
      const plates=new Set()
      for(let i=0;i<7;i++){
        assert.match(await line(),/“.*”/)
        plates.add(await canvas.evaluate(c=>c.getContext('2d').getImageData(540,204,316,334).data.reduce((a,b)=>Math.imul(a,31)+b,0)))
        if(i===2)await snap('shell')
        await tap(15)
      }
      assert.equal(plates.size,7)
      const box=await canvas.boundingBox()
      await canvas.click({position:{x:box.width*506/700,y:box.height*636/700}})
      assert.match(await line(),/ferryman/)
      await click('pearl-voices')
      assert(await canvas.isHidden())
      await click('resume')
      await p.waitForFunction(()=>document.querySelector('#menu').childElementCount===0)
      assert.deepEqual(errors,[])
      console.log('Hidden clues, all seven memories, shared pickups, controller and mouse passed')
      return
    }
    if(mode==='recap'){
      for(const reduced of [false,true]){
        await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
        await p.evaluate(()=>siege(1))
        await p.waitForTimeout(reduced?1420:9400)
        await p.evaluate(()=>loseCourt())
        await p.waitForSelector('.last-watch')
        const {samples,down}=await p.evaluate(()=>lastStand())
        assert.deepEqual(down,[true,true])
        assert(reduced?samples<22:samples>=55&&samples<=81)
        const title=p.locator('.orrery-chart .kicker')
        const legend=p.locator('.last-watch span').nth(1)
        assert.equal(await legend.evaluate(el=>getComputedStyle(el,'::before').content.includes('●')),true)
        assert.match(await title.textContent(),reduced?/Last stand/:/before defeat/)
        await snap(reduced?'still':'recap')
        if(!reduced){
          await p.waitForFunction(()=>document.querySelector('.orrery-chart .kicker').textContent.includes('Last stand'))
          await snap('ending')
          await click('start')
          await p.waitForFunction(()=>document.querySelector('#loading').hidden&&!document.querySelector('#menu').childElementCount)
          assert((await p.evaluate(()=>lastStand())).samples<12)
        }
      }
      assert.deepEqual(errors,[])
      console.log('Final approach, both fallen players, retry and reduced motion passed')
      return
    }
    if(mode==='wardrobe'){
      // Reaching the same number keeps the old arena until the win.
      const best=()=>p.evaluate(()=>JSON.parse(localStorage.nightwardBossRecord))
      await p.evaluate(()=>visitCourt(5,3))
      await p.waitForFunction(()=>orreryProbe().stage===5)
      assert.deepEqual(await best(),{map:1,reached:5,defeated:4})
      await p.evaluate(()=>visitCourt(5,8))
      await p.waitForFunction(()=>JSON.parse(localStorage.nightwardBossRecord).defeated===5)
      assert.deepEqual(await best(),{map:4,reached:5,defeated:5})
      assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.nightwardV1).slice(0,3)),[18,24,3])
      // Check the material bound by the live renderer, including reused
      // enemy templates after leaving and returning to the Orrery.
      const swarm=async zone=>{
        await p.evaluate(z=>siege(z),zone)
        await p.waitForFunction(()=>drownedWardrobe().length>=16)
        await p.waitForTimeout(500)
        const visible=await p.evaluate(()=>drownedWardrobe())
        assert(visible.length>=16&&visible.every(n=>n===zone))
      }
      for(const zone of [0,1,2,3])await swarm(zone)
      for(const map of [0,1,2,4]){
        await p.keyboard.press('Escape')
        await click('home')
        assert.match(await p.locator('.records').textContent(),/Last Astronomer/i)
        await click('choose')
        await click('map'+map)
        await click('hero0')
        await click('start')
        await p.waitForFunction(()=>document.querySelector('#loading').hidden&&!document.querySelector('#menu').childElementCount)
        await swarm(map===4?1:-1)
      }
      assert.deepEqual(errors,[])
      console.log('Wardrobe follows all four shores and resets on other maps')
      return
    }
    await p.evaluate(()=>visitNacre(4.6))
    await p.waitForFunction(()=>orreryProbe().passage>0)
    await snap('whale')
    await p.waitForFunction(()=>orreryProbe().passage===0)
    assert((await p.evaluate(()=>orreryProbe().trail))===1)
    await snap('trail')
    for(let i=0;i<7;i++){
      await p.evaluate(i=>visitPearl(i),i)
      await p.waitForFunction(i=>orreryProbe().caught&(1<<i),i)
    }
    await p.waitForFunction(()=>orreryProbe().chorus>0)
    await p.waitForTimeout(1050)
    await snap('reward')
    {
      await p.evaluate(()=>visitPassage())
      await p.waitForTimeout(950)
      await snap('door')
      if(duo)await p.evaluate(y=>{navigator.getGamepads()[0].axes[1]=y},first?-1:1)
      else await p.keyboard.down('w')
      await p.waitForFunction(()=>orreryProbe().lift>=7.99)
      await p.waitForTimeout(750)
      if(duo)await p.evaluate(()=>{navigator.getGamepads()[0].axes[1]=0})
      else await p.keyboard.up('w')
      const frame=await snap('sky')
      const contrast=await p.evaluate(async encoded=>{
        const img=new Image()
        img.src='data:image/jpeg;base64,'+encoded
        await img.decode()
        const canvas=document.createElement('canvas')
        canvas.width=64;canvas.height=36
        const ctx=canvas.getContext('2d')
        ctx.drawImage(img,0,0,64,36)
        const pixels=ctx.getImageData(10,9,44,17).data
        let sum=0,sum2=0
        for(let j=0;j<pixels.length;j+=4){
          const value=(pixels[j]+pixels[j+1]+pixels[j+2])/3
          sum+=value;sum2+=value*value
        }
        const n=pixels.length/4
        return Math.sqrt(sum2/n-(sum/n)**2)
      },frame.toString('base64'))
      assert(contrast>6,mode+' flight world was blank')
      if(duo){
        await p.evaluate(()=>{navigator.getGamepads()[0].buttons[0]={value:1,pressed:true}})
        await p.waitForTimeout(125)
        await p.evaluate(()=>{navigator.getGamepads()[0].buttons[0]={value:0,pressed:false}})
      }else await p.keyboard.press('Space',{delay:125})
      await p.waitForFunction(()=>orreryProbe().rest>0)
      assert.equal(await p.evaluate(()=>orreryProbe().lift),0)
      await snap('dive')
    }
    for(const depth of [1,2]){
      await p.evaluate(i=>visitDescent(i),depth)
      await p.waitForFunction(i=>orreryProbe().fall===i&&orreryProbe().fraction>.39,depth)
      await snap('fall-'+depth)
      await p.waitForFunction(i=>orreryProbe().depth===i&&!orreryProbe().fall,depth)
      await p.waitForTimeout(280)
      await snap('arrival-'+depth)
    }
    if(!duo){
      await p.evaluate(()=>{terrace(0,9,0,-.08);siege();courtLoot()})
      await p.waitForFunction(()=>visibleDrops()[0]===68)
      const [shards,mana]=await p.evaluate(()=>visibleDrops())
      assert.deepEqual([shards,mana],[68,15])
      await snap('crowd')
    }
    for(const key of [1,0]){
      await p.evaluate(k=>visitCoffer(k),key)
      await p.waitForTimeout(240)
      const before=await p.evaluate(()=>orreryProbe())
      assert.equal(before.keys,key)
      assert.equal(before.shards,key?0:400)
      await snap(key?'key':'lock')
      await p.keyboard.press('KeyF',{delay:85})
      await p.waitForFunction(()=>orreryProbe().coffer>0)
      await p.waitForTimeout(650)
      const after=await p.evaluate(()=>orreryProbe())
      assert.equal(after.keys,0)
      assert.equal(after.shards,0)
      await snap(key?'key-prize':'paid-prize')
      await p.waitForFunction(()=>!orreryProbe().coffer)
    }
    await p.evaluate(()=>visitRegent())
    await p.waitForFunction(()=>orreryProbe().ink===1)
    await p.waitForTimeout(720)
    await snap('regent')
    await p.waitForFunction(()=>orreryProbe().ink===3)
    await p.evaluate(()=>visitSurf())
    await p.waitForFunction(duo=>orreryProbe().rides.slice(0,duo?2:1).every(r=>r>0&&r<7.2),duo)
    await snap('surf')
    for(const i of [1,2,3,4,5]){
      await p.evaluate(i=>visitCourt(i,4,.12),i)
      await p.waitForTimeout(410)
      const a=await p.evaluate(()=>orreryProbe())
      assert.equal(a.stage,i)
      assert.deepEqual(a.rides,[0,0])
      await snap(i)
      if(i===1){
        assert.equal(a.move,1)
        assert(!a.jumpDue)
        await p.waitForFunction(()=>orreryProbe().state===5&&orreryProbe().jumpDue)
        await snap('resonance')
      }
      if(i===4){
        assert.equal(a.move,9)
        assert(a.twin.every(Number.isFinite))
        assert(Math.abs(a.twin[6])>.1)
        await p.waitForFunction(()=>orreryProbe().state===5&&orreryProbe().jumpDue)
        await snap('shears')
      }
      if(i===3){
        await p.evaluate(()=>visitCourt(3,104,.4))
        await p.waitForTimeout(520)
        await snap('moon')
      }
    }
    // Replay a sidestep that used to hide Elara against the Crown sill.
    if(mode==='shoulder'){
      for(const [x,z,a] of [[4,-8.5,0],[-9,-1,Math.PI/2],[0,22.8,0]]){
        await p.evaluate(args=>terrace(...args),[x,z,a])
        await p.waitForTimeout(240)
        const {camera,position,shown}=await p.evaluate(()=>coopProbe())
        assert(shown[0]&&Math.hypot(position[0]-camera[0],position[1]-camera[2])>3.6)
      }
      await snap('cutaway')
    }
    for(const i of [1,5]){
      await p.evaluate(i=>visitCourt(i,104,.22),i)
      await p.waitForTimeout(410)
      assert.equal(await p.evaluate(()=>orreryProbe().move),i===1?2:5)
      await snap('mark-'+i)
      await p.waitForFunction(()=>orreryProbe().state===5)
      await snap('impact-mark-'+i)
    }
    await p.evaluate(()=>visitCourt(4,11,.6))
    await p.waitForFunction(()=>orreryProbe().state===12)
    await p.waitForTimeout(1580)
    await snap('astronomer')
    await p.waitForFunction(()=>orreryProbe().stage===5&&orreryProbe().state===2)
    await p.evaluate(()=>visitCourt(5,7,0))
    for(const t of [.12,.48,.87,1]){
      await p.waitForFunction(n=>orreryProbe().dawn>=n,t)
      await snap('dawn-'+Math.round(t*100))
    }
    assert.equal((await p.evaluate(()=>orreryProbe())).state,8)
    await p.evaluate(()=>visitNewt(1,.68))
    const phase=async(n,t=0)=>p.waitForFunction(([n,t])=>{
      const [state,progress]=orreryProbe().newt
      return state===n&&progress>=t
    },[n,t],{timeout:6500})
    await phase(2,.4)
    await snap('ripple')
    await phase(3,.27)
    await snap('breach')
    await phase(4,.16)
    await snap('newt')
    const {newt}=await p.evaluate(()=>orreryProbe())
    assert(newt[9]>0&&newt[10]>0)
    assert(Math.hypot(newt[2]-newt[18],newt[3]-newt[19])>1)
    await phase(5,.14)
    await snap('snap')
    await phase(6)
    await p.evaluate(()=>visitNewt(2,.35,1))
    await phase(4)
    assert.equal((await p.evaluate(()=>orreryProbe().newt[8])),1)
    await snap('trapped')
    await p.evaluate(()=>visitNewt(7,.1))
    await phase(7,.2)
    await snap('shatter')
    await phase(0)
    assert.equal((await p.evaluate(()=>orreryProbe().keys)),1)
    for(const t of [.24,.57,.79]){
      await p.waitForFunction(time=>orreryProbe().fall===3&&orreryProbe().fraction>=time,t)
      await snap('impact-'+Math.round(t*100))
    }
    await p.waitForFunction(()=>orreryProbe().depth===3&&!orreryProbe().fall)
    await p.waitForTimeout(400)
    await snap('strand')
    const jump=async()=>{
      if(!duo)return p.keyboard.press('Space',{delay:88})
      const tap=pressed=>p.evaluate(down=>{
        navigator.getGamepads()[0].buttons[0]={value:Number(down),pressed:down}
      },pressed)
      await tap(true)
      await p.waitForTimeout(88)
      await tap(false)
    }
    await jump()
    await p.waitForFunction(()=>jumpView().height>1.4)
    await jump()
    await p.waitForFunction(()=>jumpView().height===0,null,{timeout:450})
    await p.waitForTimeout(90)
    await snap('salt-break')
    await p.evaluate(()=>{visitPassage();visitStrand(-14,-19,-.19,.028)})
    await p.waitForFunction(()=>orreryProbe().depth===3&&orreryProbe().caught===127)
    await p.waitForTimeout(200)
    await snap('lanterns')
    await p.evaluate(()=>visitSurf())
    await p.waitForFunction(()=>orreryProbe().rides[0]>0)
    await p.waitForFunction(()=>!orreryProbe().rides.some(Boolean))
    if(mode==='shoulder'){
      for(const zone of [1,2,3]){
        await p.evaluate(z=>z===3?visitStrand(-4,9,0,-.18):visitDescent(z,.999),zone)
        await p.waitForFunction(z=>!orreryProbe().fall&&orreryProbe().depth===z&&tideProbe().arrival<1,zone)
        const dir=await p.evaluate(()=>tideProbe())
        assert(Math.abs(dir.x*dir.z)>.49&&dir.outcome===0)
        await snap('crossing-'+zone)
        await p.waitForFunction(()=>tideProbe().arrival<.38)
        await p.keyboard.press('Space',{delay:100})
        await p.waitForFunction(()=>tideProbe().outcome!==0)
        const after=await p.evaluate(()=>tideProbe())
        assert.equal(after.outcome,-2)
        assert(Math.abs(after.arrival)<.15)
      }
    }
    assert.deepEqual(errors,[])
    console.log(mode,'passed Nacre, flight, two descents, Regent, five guardians, daybreak, chest, Glass Newt, crash landing, Salt Break and timed skiff')
  }catch(e){
    console.error(mode,errors)
    await snap('failure')
    throw e
  }finally{await p.close()}
}
try{
  for(const profile of [['shoulder',false,false,false],['eyes',true,false,false],['shared',false,true,false],['split',true,true,true],['wardrobe',false,false,false],['valve',true,false,false],['valve-lite',true,false,true],['voices',false,true,false],['voices-split',true,true,true],['voices-solo',true,false,false],['banner',true,false,false],['banner-duo',false,true,false],['recap',false,true,false],['slalom',false,false,false],['slalom-eyes',true,false,true],['hour',false,false,false],['hour-lite',true,true,true],['scars',false,false,false],['scars-lite',true,false,true],['breaker',false,false,false],['breaker-lite',true,false,true],['eclipse',false,false,false],['eclipse-eyes',true,false,false],['eclipse-shared',false,true,false],['eclipse-split',true,true,true]])
    if(process.argv.length<3||process.argv.includes(profile[0]))await run(...profile)
}finally{await browser.close()}
