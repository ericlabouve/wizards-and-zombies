import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Build an isolated client in memory. Never touch the packaged game, the
// normal browser profile, or any local or remote multiplayer server.
const js=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import {skyChapter} from './Web/skyChapter.js'
    import {emberChapter} from './Web/emberChapter.js'
    import heroes from './Web/magic.json'
    import {Scene,WebGLRenderer,Vector3,PerspectiveCamera} from 'three'
    import {drawHUD} from './Web/hud.js'
    import {sendFlight,flightSeat} from './Web/online.js'
    import {createSchoolMagic} from './Web/schoolMagic.js'
    window.client={skyChapter,emberChapter,heroes,Scene,WebGLRenderer,drawHUD,createSchoolMagic,Vector3,PerspectiveCamera,sendFlight,flightSeat}
  `},
  loader:{'.jpg':'dataurl','.png':'dataurl','.webp':'dataurl','.adpcm':'base64','.pcm':'base64'},
  write:false,bundle:true
})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--ignore-gpu-blocklist']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1120,height:700}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
  await page.setContent('<canvas id="hud" width="1120" height="700"></canvas>')
  await page.addScriptTag({content:js.outputFiles[0].text})
  await page.evaluate(arena)
  for(const chapter of [2,3]){
    await page.evaluate(stationary,chapter)
    const before=await page.screenshot()
    await page.evaluate(()=>window.checkRetained())
    const after=await page.screenshot()
    assert(before.equals(after),'Chapter '+chapter+' changed without a tick')
    assert(after.length>50000,'Unexpectedly blank frame')
    await page.evaluate(()=>window.finishRetained())
  }
  for(const count of [4,3,2,1])console.log(await page.evaluate(exercise,count))
  assert.deepEqual(errors,[])
}finally{await browser.close()}

function exercise(count){
  const {skyChapter,emberChapter,heroes,Scene,WebGLRenderer}=window.client
  const renderer=new WebGLRenderer()
  renderer.setSize(innerWidth,innerHeight)
  let camera,frames=0
  const render=renderer.render.bind(renderer)
  renderer.render=(scene,eye)=>{camera=eye;frames++;render(scene,eye)}
  function check(pass,message){if(!pass)throw Error(count+'P '+message)}
  const ids=[2,0,3,1].slice(0,count)
  const roster=['Nova Vale','Rune','Míra','WWWWWWWWWWWWWWWWWWWW'].slice(0,count).map(name=>({name}))
  function checkTags(render){
    const ctx=document.getElementById('hud').getContext('2d'),fill=ctx.fillText,tags=[]
    ctx.fillText=function(line,...args){
      if(this.textAlign==='center'&&/600 1[45]px Barlow/.test(this.font)){
        const name=String(line).replace(/ · You$/,'')
        check(!/^P[1-4]$/.test(name),'numbered online tag')
        const index=roster.findIndex(p=>p.name===name)
        if(index>=0){
          check(this.fillStyle===heroes[ids[index]].color.toLowerCase(),'tag on wrong wizard')
          tags.push(name)
        }
      }
      fill.call(this,line,...args)
    }
    try{render()}finally{ctx.fillText=fill}
    if(count>1)check(tags.length>0,'missing name above wizard in '+client.stage)
  }
  const profiles=ids.map((id,i)=>({spells:heroes[id].spells,maxHp:110+5*i,maxMana:120,level:3+i,learned:1023}))
  const controls=()=>'WASD fly  ·  Space drift  ·  Click cast  ·  Q defend  ·  E equipped'
  const inputs=callback=>ids.map((_,i)=>callback?.(i)??{})
  // Exercise the real keyboard/controller counters in the same seat order
  // on both clients, including a press and release between browser draws.
  function buffered(callback){
    const frame=new DataView(new ArrayBuffer(4+10*count))
    inputs(callback).forEach((a,i)=>{
      const p=4+10*i
      window.client.sendFlight({input(x,y,taps,pitch,slot,bits){
        frame.setUint16(p+4,taps,true);frame.setInt8(p+6,Math.round(pitch*127));frame.setInt8(p+7,slot);frame.setUint16(p+8,bits,true)
      }},{presses:0,...a},false,client.stage)
    })
    return inputs(i=>window.client.flightSeat(frame,i))
  }
  for(const [before,after] of [['won','plea'],['smoke','escape']]){
    const frame=new DataView(new ArrayBuffer(14))
    window.client.sendFlight({input(x,y,taps,pitch,slot,bits){
      frame.setInt8(10,Math.round(pitch*127));frame.setUint16(12,bits,true)
    }},{},true,before)
    check(window.client.flightSeat(frame,0,before).skip,'missing skip '+before)
    check(!window.client.flightSeat(frame,0,after).skip,'stale skip '+after)
  }
  const skip=inputs(i=>({skip:i===count-1})),hold=inputs(()=>({cast:true}))
  let client,peer
  function open(chapter){
    const create=seat=>chapter===2?skyChapter(new Scene(),renderer,ids,controls,profiles,seat,roster):
      emberChapter(new Scene(),renderer,ids,profiles,chapter===4,()=>true,seat,17235,roster)
    client=create(count-1)
    // A separate P1 instance receives the very same inputs but renders only
    // a few times. Random numbers used in drawing cannot affect the trial.
    peer=count===4?create(0):null
    check(client.race.players.length===count,'wrong party size')
    for(const [i,p] of client.race.players.entries())check(p.maxHp===profiles[i].maxHp,'profile mismatch')
  }
  function close(){client.dispose();peer?.dispose()}
  function step(input=inputs()){
    const before=frames
    const result=client.onlineStep(input)
    if(peer)check(peer.onlineStep(input)===result&&peer.stage===client.stage,'different transitions')
    check(before===frames,'tick rendered')
    return result
  }
  function until(stage,input,limit=600){
    while(client.stage!==stage&&limit-->0)step(typeof input==='function'?input():input)
    check(client.stage===stage,'expected '+stage+', saw '+client.stage)
  }
  function draw(first=false,who=client){
    const before=frames,state=JSON.stringify(who.race)
    who.draw(0,[],first,60)
    check(frames===before+1&&Math.abs(camera.aspect-innerWidth/innerHeight)<1e-6,'expected one full viewport')
    check(JSON.stringify(who.race)===state,'draw changed simulation')
    if(peer)check(JSON.stringify(peer.race)===JSON.stringify(client.race),'clients diverged during '+who.stage)
  }
  open(2)
  draw()
  step(skip)
  const cycled=buffered(i=>i===count-1?{cycle:1,cast:true,guard:true,special:true}:{})
  check(cycled.at(-1).slot===-1&&cycled.at(-1).special,'equipped spell sent a stale direct slot')
  step(cycled)
  const race=client.race
  const self=race.players.at(-1)
  check(self.cds[0]&&self.cds[1]&&self.cds[3]&&!self.cds[2],'cycled special used the wrong slot')
  step(buffered(i=>i===count-1?{slot:4}:{}))
  check(self.cds[4]&&!race.players.slice(0,-1).some(p=>p.cds.some(Boolean)),'digit cast crossed seats')
  for(let f=2;f<30;f++)step()
  check(self.selected===3&&race.players.slice(0,-1).every(p=>p.selected===2),'spell cycle leaked to peer')
  draw(true)
  const expected=p=>p.x+1.34*p.bank
  check(Math.abs(camera.position.x-expected(self))<1e-5,'wrong first person rider')
  checkTags(()=>draw(false))
  check(Math.abs(camera.position.x-self.x*.91)<1e-5,'wrong chase camera')
  if(peer){
    draw(true,peer)
    check(Math.abs(camera.position.x-expected(race.players[0]))<1e-5,'wrong peer camera')
  }
  // Run a complete pursuit without edits to health, clocks, distance or damage.
  for(let frame=0;frame<12000&&client.stage!=='won';frame++){
    if(client.stage==='dragon'){draw();step(skip);continue}
    check(client.stage==='flight','unexpected flight loss')
    const cmd=race.players.map((p,i)=>{
      const incoming=race.bolts.find(b=>b.player===i&&(b.fire||b.warning>.35))
      const x=incoming&&!incoming.fire?(incoming.aimX<0?4:-4):race.target.x*.55
      const y=incoming?.fire?(incoming.aimY<5.5?8:0):race.target.y
      return {x:Math.abs(p.x-x)>1?Math.sign(x-p.x):0,y:Math.abs(y-p.y)>.85?Math.sign(y-p.y):0,cast:true,guard:true}
    })
    step(cmd)
    if(frame===40)draw(true)
  }
  check(client.stage==='won','did not beat Vyr')
  draw()
  check(step(skip)==='won','victory transition')
  close()
  if(count===4){
    open(2)
    step(skip)
    for(const c of [client,peer])c.race.players.at(-1).hp=0
    step()
    draw(true)
    check(Math.abs(camera.position.x-expected(client.race.players[0]))<1e-5,'fallen rider spectator')
    until('lost',inputs(()=>({x:-1,y:1,guard:true})),4600)
    check(step(skip)==='lost','party loss transition')
    close()
  }
  open(3)
  const game=client.trial
  step(skip)
  step(hold);step()
  check(client.stage==='miss','early release')
  until('ready')
  step(hold)
  for(let i=0;i<110&&game.age<game.delay;i++)step(hold)
  draw()
  step()
  check(client.stage==='reward','draw not won')
  until('ready')
  if(count>1){
    step(buffered(i=>({presses:i?0:5})))
    step(buffered(i=>({presses:i?0:4})))
    check(client.stage==='ready','started before the last player joined')
  }
  step(buffered(i=>({presses:i+2,cast:true})))
  const expectedTaps=inputs(i=>i+2+Number(count>1&&i===0))
  step(buffered(()=>({cast:true})))
  step()
  step(buffered(()=>({cast:true})))
  check(game.players.every((p,i)=>p.taps===expectedTaps[i]),'lost opening taps or counted a held refresh')
  for(let i=0;i<5;i++)step(buffered(()=>({presses:10})))
  step(buffered(i=>({presses:11-expectedTaps[i]})))
  until('reward')
  check(game.players.every(p=>p.taps===61&&p.bonus===3),'tie or tap count mismatch')
  until('ready')
  step(hold)
  until('tunnel')
  for(let i=0;client.stage==='tunnel'&&i<550;i++){
    step(inputs(seat=>{
      const lane=(seat-(count-1)*.5)*7.3*Math.min(1,2/count)
      return {x:Math.sign(lane+game.tunnelX-game.players[seat].x)}
    }))
    if(i===80)checkTags(()=>draw())
  }
  check(game.players.every(p=>p.insideTime>=16),'unreachable tunnel')
  until('betrayal')
  step(skip)
  check(client.stage==='duelReady','missing ready prompt')
  step(hold)
  const aimed=buffered(i=>({aim:i%2?1.45:-2.7,cast:true}))
  step(aimed)
  check(game.players.every((p,i)=>Math.abs(p.aim-(i%2?1.45:-2.7))<.013),'duel aim lost')
  step()
  const wizard=game.players.at(-1),tokens=wizard.tokens
  step(buffered(i=>i===count-1?{slot:1,rightTaps:1}:{}))
  check(wizard.guard>0&&wizard.tokens===tokens-1&&!game.players.slice(0,-1).some(p=>p.guard),'quick ward missed or crossed seats')
  step(buffered(i=>i===count-1?{slot:1,guard:true}:{}))
  check(wizard.tokens===tokens-1,'held ward charged twice')
  const trigger=buffered(()=>({rightTaps:1,presses:1}))
  for(let i=0;i<100;i++)step()
  step(trigger)
  check(game.players.every(p=>p.shots===2&&!p.guard)&&wizard.tokens===tokens-1,'RT tap spent a ward')
  // Lose once, then complete both phases at full health with actual
  // charged smoke, infused shots and steering on every seat.
  until('fallen',undefined,3000)
  until('duel',inputs(()=>({presses:1})))
  for(const next of ['split','gloves']){
    for(let f=0;f<4500&&client.stage==='duel';f++){
      step(inputs(i=>{
        const p=game.players[i],a=f/30*.75+i*Math.PI/2
        const e=game.enemies.filter(e=>e.hp).sort((a,b)=>a.maxHp-b.maxHp)[0]
        return {x:Math.cos(a),y:Math.sin(a),aim:Math.atan2(e.x-p.x,p.z-e.z),
          cast:p.charge<1,special:p.charge>=1}
      }))
      if(f===16||f===64)draw()
    }
    check(client.stage===next,'missed '+next)
    draw()
    step(skip)
  }
  step(buffered(i=>i===count-1?{leftTaps:4,rightTaps:5,right:true}:{}))
  for(let i=0;i<12;i++)step(buffered(()=>({right:true})))
  check(game.punches===9&&game.players.at(-1).punches===9,'batched punches or held trigger')
  until('boxingMiss',undefined,3800)
  check(game.boss.punches===300&&game.punches===9,'Aster did not win at 300')
  for(let i=0;i<35;i++)step()
  until('knockout',inputs(()=>({leftTaps:1,rightTaps:1})))
  check(game.punches===300&&game.boss.punches<300&&game.players.every(p=>p.punches>0),'boxing count')
  draw()
  until('smoke')
  check(step(skip)==='veil','veil transition')
  check(step(skip)===''&&client.stage==='trail','duplicate chapter transition')
  draw()
  let complete=''
  for(let f=0;f<300&&complete==='';f++){
    const target=game.traces.find(t=>!t.found)
    complete=step(inputs(i=>i===count-1?{x:target.x-game.players[i].x,y:game.players[i].z-target.z}:{}))
  }
  check(complete==='complete','trail completion')
  draw()
  close()
  open(4)
  check(client.stage==='escape'&&step(skip)===''&&client.stage==='trail','direct epilogue')
  close()
  // The same constructors with no online seat retain the original local
  // clock and two viewport first-person layout.
  if(count===2){
    const sky=skyChapter(new Scene(),renderer,ids,controls,profiles)
    sky.skip()
    const before=frames
    sky.draw(1/30,inputs(),true,60)
    check(sky.stage==='flight'&&frames===before+2&&!renderer.getScissorTest(),'local split view')
    sky.draw(1/30,inputs(),false,60)
    check(sky.race.time>0&&frames===before+3,'local shared view')
    sky.dispose()
    const ember=emberChapter(new Scene(),renderer,ids,profiles,false,()=>true)
    ember.skip()
    ember.draw(1/30,hold,false,60)
    check(ember.stage==='draw','local trial clock')
    ember.dispose()
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return count+'P flight, cameras, trials, retries, boxing and epilogue passed'
}

// The bridge transposes our actor to index zero. Place the sentry and
// a jumping ward caster in the two slots unavailable in local play.
function arena(){
  const {Scene,Vector3,PerspectiveCamera,drawHUD,createSchoolMagic}=window.client
  const scene=new Scene(),magic=createSchoolMagic(scene),d=new Float32Array(8192)
  d[2438]=d[2439]=4
  d[8]=d[2049]=d[2051]=-1
  d[1960]=1;d[1962]=100;d[1964]=100
  for(const [i,id] of [1,3,2,0].entries()){
    const p=32+16*i
    d[p]=i-1;d[p+1]=-3;d[p+4]=d[p+5]=100;d[p+6]=id
    d[2532+i]=-1
  }
  d[92]=60;d[2524]=1.15
  d.set([15,3,2,-3,2,-8,.2,1],800)
  magic.event(d,800,new Vector3(2,2,-3),false)
  d.set([96,4,-6],2521)
  magic.update(1/30,d)
  const [ward,plant]=scene.children
  if(!plant||plant.position.x!==4||plant.position.z!==-6)throw Error('P3 sentry missing')
  if(!ward||ward.position.y!==d[2524])throw Error('P4 jump missing')
  d.set([40,2,4,-6,2,-10,.15,8],800)
  magic.event(d,800,null,false)
  magic.view(true,true)
  d[2524]=0;d[1971]=1;d[2451]=3
  magic.update(1/30,d)
  if(scene.children.length!==2||ward.position.y!==.66)throw Error('P4 effect did not follow mount')
  d[92]=d[2521]=0
  magic.update(1,d)
  if(scene.children.length)throw Error('Remote effects did not expire')
  magic.clear()
  const camera=new PerspectiveCamera(60,1.6,.05,500),project=new Vector3()
  camera.position.set(0,1.7,4);camera.updateMatrixWorld()
  const ctx=document.getElementById('hud').getContext('2d'),fill=ctx.fillText
  const labels=[]
  ctx.fillText=function(...args){labels.push(args[0]);fill.apply(this,args)}
  const players=['Nova Vale','Rune','Míra','Vesper.4'].map(name=>({name}))
  const draw=()=>drawHUD(d,1,0,0,2,2,false,null,null,60,0,0,null,0,null,{camera,project,players,seat:3})
  d[84]=0;d[25]=12
  draw()
  if(!labels.includes('Revive teammate')||!labels.includes('Nova Vale  ·  Down')||!labels.includes('Rune')||!labels.includes('Míra')||labels.includes('Vesper.4')||!labels.includes('Menu')||labels.includes('Spellbook'))
    throw Error('Incorrect online rescue HUD')
  labels.length=0;d[36]=0
  draw()
  if(!labels.includes('Waiting for rescue or a wave clear')||labels.includes('Revive teammate'))throw Error('Incorrect fallen HUD')
  ctx.fillText=fill
}

// Use the real browser compositor. A WebGL framebuffer readback can be
// blank after presentation even when the retained image is still visible.
function stationary(chapter){
  const {skyChapter,emberChapter,heroes,Scene,WebGLRenderer}=window.client
  const renderer=new WebGLRenderer(),scene=new Scene(),ids=[0,1,2,3]
  const hud=document.querySelector('#hud'),ctx=hud.getContext('2d')
  renderer.setSize(innerWidth,innerHeight)
  const canvas=renderer.domElement
  canvas.style.cssText='position:fixed;inset:0'
  hud.style.cssText='position:fixed;inset:0'
  hud.before(canvas)
  const profiles=ids.map(id=>({spells:heroes[id].spells,maxHp:110,level:3,learned:1023}))
  const play=chapter===2?skyChapter(scene,renderer,ids,()=>'',profiles,3):
    emberChapter(scene,renderer,ids,profiles,false,()=>true,3,14)
  let draws=0
  const render=renderer.render.bind(renderer)
  renderer.render=(...args)=>{draws++;render(...args)}
  const step=action=>play.onlineStep(ids.map(()=>action))
  const draw=()=>play.draw(0,[],false,60)
  for(let i=0;i<30;i++)step({})
  draw()
  const pixels=ctx.getImageData(0,innerHeight-57,innerWidth,56).data
  if(!pixels.some((v,i)=>i%4===0&&v>200))throw Error('Missing caption')
  step({skip:true})
  if(chapter===3)step({cast:true})
  for(let i=0;i<30;i++)step({cast:true})
  draw()
  window.checkRetained=async()=>{
    const initial=draws
    for(let i=0;i<5;i++){
      await new Promise(requestAnimationFrame)
      draw()
    }
    if(draws!==initial)throw Error('Redundant WebGL frame between ticks')
  }
  window.finishRetained=()=>{
    const initial=draws
    renderer.setPixelRatio(.75)
    draw()
    if(draws!==initial+1)throw Error('Resize left a blank frame')
    play.dispose();renderer.dispose();renderer.forceContextLoss()
    canvas.remove()
    delete window.checkRetained
    delete window.finishRetained
  }
}
