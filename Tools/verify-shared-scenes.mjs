// After packaging, run node Tools/verify-shared-scenes.mjs for chapters 2–4.
// Add --tribunal for a separate chapter 1 test. Only that test uses a
// temporary scene-start fixture, so it needn't play through ten encounters.
// --slow-load stalls P4's voice bank for four seconds, testing chapter 3
// first. With --tribunal it stalls a summit image during the crossing instead.
// --jitter adds reproducible variation and occasional ordered stalls.
// --reconnect drops P4 during a cinematic, testing v3 batch replay. Combined
// with --tribunal --slow-load, it also drops P4 during the crossing barrier.
// Render timestamps describe callback completion, not physical display or
// speaker output. Set SCENE_BUILD to compare a saved package on the same host.
// Neither test changes the packaged game or connects to a deployed server.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {createServer as proxy, connect} from 'node:net'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'
import {createServer} from '../Server/server.mjs'
import {createVerifier} from '../Server/password.mjs'

const tribunal = process.argv.includes('--tribunal')
const reconnect=process.argv.includes('--reconnect')
const jitter=process.argv.includes('--jitter')
const slowLoad=process.argv.includes('--slow-load')
const {rate,table}=JSON.parse(readFileSync('Web/Audio/story.json'))
const clips=Object.fromEntries(Object.entries(table).flatMap(([speaker,lines])=>
  Object.entries(lines).map(([line,[,count]])=>[count*2,{speaker,line}])))
const spoken=new Set(Object.values(clips).map(c=>c.line))
const summitTitle='High above the Drowned Reliquary'
const heroes = JSON.parse(readFileSync('Web/magic.json'))
const hostWizard = 2
const clients = [], errors = []
const partyNames=['Fern','Sage','Ash','Ivy']
const all = fn => Promise.all(clients.map(fn))
const click = (page, id) => page.locator('[data-action="' + id + '"]').click()

// Keep the real online simulation. Only set the initial position, completed
// dungeon rooms and encounter state before loading the arena. The Use action,
// all dialogue, camera cuts, boss transition and timers are the game's own.
function tribunalWasm(original) {
  const zig = 'node_modules/@oven/zig-' + process.platform + '-' + process.arch + '/zig' + (process.platform === 'win32' ? '.exe' : '')
  const brew = '/opt/homebrew/opt/llvm/bin/clang++'
  const cxx = process.env.WASM_CXX || (existsSync(brew) ? brew : existsSync(zig) ? zig : 'clang++')
  const ld = process.env.WASM_LD || (existsSync(zig) ? zig : 'wasm-ld')
  const dir = mkdtempSync('.web-build/shared-scenes-')
  const obj = join(dir, 'fixture.o'), wasm = join(dir, 'fixture.wasm')
  const exports = WebAssembly.Module.exports(new WebAssembly.Module(Buffer.from(original, 'base64')))
  try {
    const source = `#include "Web/bridge.cpp"
extern "C" void sceneEscape(){game.beginEscape();}
extern "C" float* sceneStart(){
    game.enterDungeon();
    game.opened=31;game.rebuildMap();game.enterChapter(5);
    game.living=game.pending=0;game.awaitingRoom=false;game.clueGiven=true;
    for(auto& e:game.dead)e={};
    for(int i=0;i<game.localPlayers;i++){
        game.party[i].p=game.dragon.p+V{1.25f*(i-1.5f),-3.8f};
        game.party[i].dir={0,1};
        game.player(i).buyDelay=0;
    }
    return snapshot();
}`
    execFileSync(cxx, [...(cxx===zig?['clang']:[]), '-std=c++17','--target=wasm32','-ffreestanding',
      '-fno-exceptions','-fno-rtti','-O3','-I.','-x','c++','-c','-','-o',obj], {input:source})
    execFileSync(ld, [...(ld===zig?['wasm-ld']:[]), '--no-entry','-z','stack-size=262144',
      ...exports.filter(e=>e.kind==='function').map(e=>'--export='+e.name),
      '--export=sceneStart','--export=sceneEscape','--export-memory','--strip-all',obj,'-o',wasm])
    return readFileSync(wasm, 'base64')
  } finally { rmSync(dir, {recursive:true, force:true}) }
}

function instrument() {
  let html = readFileSync(process.env.SCENE_BUILD || 'Play Nightward.html','utf8')
  // Observe each *consumed* input, including intermediate catch-up steps
  // that have no visible browser frame. Never inject or reorder commands.
  function insert(pattern, transform) {
    const match = pattern.exec(html)
    assert.ok(match, 'Packaged game no longer matches ' + pattern)
    html = html.slice(0, match.index) + transform(...match) + html.slice(match.index + match[0].length)
  }
  insert(/let ([\w$]+)=[\w$]+\.queue\.shift\(\);/, (s,frame) => s+'window.sceneWatch.tick('+frame+');')
  insert(/let [\w$]+=([\w$]+)\.onlineStep\([^;]+;/, (s,flight) => s+'window.sceneWatch.phase('+flight+'.stage);')
  if (tribunal) insert(/AGFzbQE[A-Za-z0-9+/=]{2048,}/, tribunalWasm)
  return html
}

function observe({rate,clips,summitTitle}) {
  // Epoch timestamps are comparable across isolated tabs on the same machine.
  // Mark the end of the animation callback, not intermediate catch-up ticks.
  const now=()=>performance.timeOrigin+performance.now()
  const watch = window.sceneWatch = {
    stages:[], lines:[], commands:[], tickNo:0, frames:[], captions:[], inputs:[], pending:[],
    render() {
      if (!this.chapter || document.getElementById('loading')?.hidden===false) return
      const at=now()
      if(this.current!=null && this.frames.at(-1)?.[1]!==this.current) {
        const text=document.querySelector('.story-sub p')?.textContent
        const dialogue=typeof this.current==='number'||this.current==='pursuit'
        // A cinematic can defer its first visible card after its entry tick.
        if(dialogue && (!text || text===this.captions.at(-1)?.[1]))return
        if(this.current==='play' && text)return
        this.frames.push([this.tickNo,this.current,at])
        if(dialogue)this.pending.push(text)
      }
      for (const text of this.pending) this.captions.push([this.tickNo,text,at])
      this.pending=[];this.dirty=false
    },
    tick(frame) {
      const tick=frame.getUint32(0,true)
      if(tick!==this.tickNo+1)this.syncEvents.push(['gap',this.tickNo,tick])
      this.tickNo=tick
      for (let i=0;i<4;i++) {
        const flags=frame.getUint16(12+10*i,true)
        if (flags&48) this.commands.push([this.tickNo,i+1,flags&48])
      }
    },
    phase(value) {
      if (value!==this.current) {this.stages.push([this.tickNo,value]);this.dirty=true}
      this.current=value
    }
  }
  // Dialogue clips have distinct frame counts. Observe scheduling rather
  // than assuming a rendered caption proves the corresponding sound started.
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args) {
    const clip=this.buffer?.sampleRate===rate && clips[this.buffer.length]
    if(watch.chapter && clip)watch.voices.push([watch.tickNo,clip.line,now(),clip.speaker])
    return start.apply(this,args)
  }
  window.WebSocket=new Proxy(window.WebSocket,{
    construct(target,args) {
      const ws=Reflect.construct(target,args)
      let first=true
      ws.addEventListener('message',({data})=>{
        if(typeof data!=='string'){
          if(first && data.byteLength>=9){
            const header=new DataView(data)
            if(header.getUint8(0)===0)watch.replay={
              start:header.getUint32(1,true),count:header.getUint16(5,true),bytes:data.byteLength
            }
          }
          first=false
          return
        }
        const msg=JSON.parse(data)
        if(msg.t==='desync'||msg.t==='repair')watch.syncEvents.push([msg.t,msg.tick])
        if(msg.t!=='room' || msg.phase!=='play')return
        watch.p4Online=msg.players[3]?.online
        watch.playAt??=now()
        watch.compensation??=msg.movieDelay
        if(msg.scene===2 && !msg.loadingScene)watch.summitAt??=now()
      })
      return ws
    }
  })
  const request=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=callback=>request(time=>{
    callback(time)
    if(watch.dirty) watch.render()
  })
  addEventListener('keydown',e=>{
    if(watch.chapter && !e.repeat && e.key==='Enter')watch.inputs.push(['Enter',now()])
  },true)
  addEventListener('click',e=>{
    const action=e.target.closest('[data-action]')?.dataset.action
    if(watch.chapter && ['story-skip','story-next','cross'].includes(action))watch.inputs.push([action,now()])
  },true)
  const draw=CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText=function(line,...args) {
    if (this.canvas.id==='hud' && (watch.chapter>1 || (watch.chapter===1 && line===summitTitle))) {
      const text=String(line)
      if (!watch.lines.some(entry=>entry[1]===text)) {
        watch.lines.push([watch.tickNo,text]);watch.pending.push(text);watch.dirty=true
      }
    }
    return draw.call(this,line,...args)
  }
  WebAssembly.Instance = new Proxy(WebAssembly.Instance, {
    construct(target,args) {
      const instance=Reflect.construct(target,args), api=instance.exports
      if (!api.onlineParty) return instance
      Object.defineProperty(instance,'exports',{value:{
        ...api,
        onlineParty(...args) {
          watch.chapter=args[6];watch.tickNo=0;watch.current=null
          watch.stages=[];watch.commands=[];watch.lines=[]
          watch.replay=null;watch.syncEvents=[];watch.voices=[];watch.playAt=watch.summitAt=watch.compensation=null
          watch.frames=[];watch.captions=[];watch.inputs=[];watch.pending=[];watch.dirty=false
          const p=api.onlineParty(...args)
          return api.sceneStart ? api.sceneStart() : p
        },
        onlineTick(dt) {
          // Trigger the defeat on the first shared tick. Setting beat 8 at
          // load time would start the voice before the shared frame clock.
          if (api.sceneEscape && watch.escape && watch.tickNo===1) api.sceneEscape()
          const p=api.onlineTick(dt)
          const d=new Float32Array(api.memory.buffer,p,8192)
          watch.near=d[25];watch.boss=d[1850]
          watch.phase(d[1871]?'pursuit':d[1870]||'play')
          return p
        }
      }})
      return instance
    }
  })
}

// Real HTTP, sign-in, room, binary frames and browser input. Delay only
// WebSocket traffic, sequentially assigning 0, 40, 80 and 120 ms round trips.
const address='127.0.0.1', password=randomBytes(24).toString('hex')
let browser, server, sockets=0, disconnects=0, fourthLink
const delay=proxy(client=>{
  const backend=connect(server.address().port,address)
  const close=()=>{client.destroy();backend.destroy()}
  for (const stream of [client,backend]) {
    stream.setNoDelay(true);stream.on('error',close);stream.on('close',close)
  }
  client.once('data',first=>{
    if (!first.toString('ascii',0,12).startsWith('GET /online ')) {
      backend.write(first);client.pipe(backend).pipe(client);return
    }
    const ms=20*Math.min(sockets++,3)
    if(ms===60)fourthLink=client
    const forward=dest=>{
      // A delayed segment also holds later segments behind it. Independent
      // timers would reorder bytes and corrupt the WebSocket stream.
      const queue=[]
      let seq=dest===client?17:31
      function drain(){
        while(queue.length && queue[0].at<=performance.now()){
          const {chunk}=queue.shift()
          if(!dest.destroyed)dest.write(chunk)
        }
        if(queue.length)setTimeout(drain,Math.ceil(queue[0].at-performance.now()))
      }
      return chunk=>{
        const extra=jitter && ms ? (++seq%97===0?36:(seq*7)%17-8) : 0
        queue.push({chunk,at:performance.now()+ms+extra})
        if(queue.length===1)setTimeout(drain,ms+extra)
      }
    }
    const up=forward(backend)
    // Model a real outage even with the client's fast first retry. Keep
    // the first rejoin in flight across the ground journal boundary.
    if(sockets===5)setTimeout(()=>up(first),650)
    else up(first)
    client.on('data',up);backend.on('data',forward(client))
  })
})

async function rejoinGuest(atBarrier=false) {
  const [host,,,guest]=clients
  assert.equal(sockets,4+disconnects)
  const oldLink=fourthLink
  disconnects++
  oldLink.destroy()
  await host.waitForFunction(()=>sceneWatch.p4Online===false)
  await host.waitForFunction(()=>sceneWatch.p4Online===true)
  assert.equal(sockets,4+disconnects)
  assert.notEqual(fourthLink,oldLink)
  if(atBarrier)return
  const target=await host.evaluate(()=>sceneWatch.tickNo)
  await guest.waitForFunction(t=>sceneWatch.tickNo>=t,target)
  const replay=await guest.evaluate(()=>sceneWatch.replay)
  assert.ok(replay?.count>=12,'No batch replay on cinematic reconnect')
  if(tribunal)assert.ok(replay.start<=150 && replay.start+replay.count>150,'Missed journal checkpoint')
  console.log('P4 resumed via batch replay',replay)
}

let delayedRequest=false
async function stallAsset(pattern) {
  await clients[3].route(pattern,async route=>{
    delayedRequest=true
    await sleep(4000)
    await route.continue()
  },{times:1})
}

async function mode() {
  await all(async p=>{
    await p.waitForSelector('[data-action=adventure]')
    const roster=await p.locator('.party-names').innerText()
    for (const name of partyNames) assert.ok(roster.toLowerCase().includes(name.toLowerCase()),'Missing '+name+' from roster')
    assert.equal(await p.locator('#party-name, [data-action=ready]').count(),0)
  })
}

async function start(chapter,escape=false) {
  const host=clients[0]
  await all(p=>p.evaluate(value=>{sceneWatch.chapter=0;sceneWatch.escape=value},escape))
  await click(host,'adventure')
  await all(p=>p.waitForSelector('[data-action=chapter1]'))
  await click(host,'pick'+hostWizard)
  await click(host,'chapter'+chapter)
  for (const page of clients) await click(page,'ready')
  await click(host,'start')
  await all(p=>p.waitForFunction(c=>sceneWatch.chapter===c && sceneWatch.tickNo>1,chapter))
  assert.equal(sockets,4+disconnects,'Expected one delayed WebSocket per seat')
}

async function phase(stage) {
  await all(p=>p.waitForFunction(s=>sceneWatch.current===s && sceneWatch.frames.at(-1)?.[1]===s,stage))
}
async function caption(text) {
  await all(p=>p.waitForFunction(t=>sceneWatch.captions.some(v=>v[1]===t),text))
}
const skews={stages:[],captions:[],voices:[]}
function timing(snapshots,required,domCaptions) {
  const first=snapshots[0]
  function skew(bucket,times) {
    const offsets=times.map(t=>Math.round(t-Math.min(...times)))
    bucket.push(Math.max(...offsets))
    return offsets.join('/')
  }
  const stages=first.frames.map(([,stage],i)=>{
    const times=snapshots.map(s=>s.frames[i][2])
    const tick=first.stages[i][0]-Number(stage==='summit'&&i>0)
    const seat=first.commands.find(c=>c[0]===tick)?.[1]
    if(!seat)return [stage,skew(skews.stages,times)]
    // For simultaneous presses, attribute latency to the accepted input.
    const [action,at]=snapshots[seat-1].inputs[0]
    return [stage,skew(skews.stages,times),'P'+seat+' '+action+' to all '+Math.round(Math.max(...times)-at)+' ms']
  })
  const captions=first.captions.filter(([,text])=>required.includes(text)||domCaptions)
    .map(([,text])=>[text.slice(0,20),skew(skews.captions,snapshots.map(s=>s.captions.find(([,t])=>t===text)[2]))])
  const voices=first.voices.map(([,text],i)=>[text.slice(0,20),skew(skews.voices,snapshots.map(s=>s.voices[i][2]))])
  const firstCaptionAfterPlay=snapshots.map(s=>Math.round(s.captions[0][2]-s.playAt))
  const firstVoiceAfterPlay=snapshots.map(s=>s.voices.length?Math.round(s.voices[0][2]-s.playAt):null)
  const compensation=snapshots.map(s=>s.compensation)
  console.log('Offsets from earliest, ms (P1/P2/P3/P4)',{
    stages,captions,voices,firstCaptionAfterPlay,firstVoiceAfterPlay,compensation
  })
}
async function finish(expected, command, required=[], domCaptions=0) {
  const snapshots=await all(p=>p.evaluate(()=>({
    stages:sceneWatch.stages, commands:sceneWatch.commands,syncEvents:sceneWatch.syncEvents,
    playAt:sceneWatch.playAt,summitAt:sceneWatch.summitAt,compensation:sceneWatch.compensation,
    voices:sceneWatch.voices,lines:sceneWatch.lines,frames:sceneWatch.frames,
    captions:sceneWatch.captions,inputs:sceneWatch.inputs
  })))
  const first=snapshots[0]
  assert.deepEqual(first.stages.map(s=>s[1]),expected)
  assert.deepEqual(first.commands.map(c=>c.slice(1)),command)
  for (const p of snapshots) {
    assert.deepEqual(p.syncEvents,[],'Skipped a tick or needed synchronization repair')
    assert.deepEqual(p.stages,first.stages,'Different transition ticks')
    assert.deepEqual(p.frames.map(s=>s[1]),expected,'Stage skipped at render time')
    if(domCaptions)assert.equal(p.captions.length,domCaptions+required.length)
    assert.ok(p.playAt,'Missing room play signal')
    assert.deepEqual(p.voices.map(v=>v[1]),first.voices.map(v=>v[1]),'Voice order mismatch')
    assert.ok(p.captions[0]?.[2]>=p.playAt,'Visible caption before party ready')
    assert.ok(p.voices.every(v=>v[2]>=p.playAt),'Spoken line before party ready')
    if(required.includes(summitTitle)) {
      const title=p.captions.find(v=>v[1]===summitTitle)
      assert.ok(p.summitAt && title?.[2]>=p.summitAt,'Summit visible before transition completed')
    }
    for(const [,line,,speaker] of p.voices){
      assert.equal(speaker,table.Aster[line]?'Aster':heroes[hostWizard].name,'Wrong voice for '+line)
    }
    for(const [,text] of p.captions) {
      if((domCaptions || required.includes(text)) && spoken.has(text))
        assert.equal(p.voices.filter(v=>v[1]===text).length,1,'Missing or repeated audio for '+text)
    }
    assert.deepEqual(p.commands,first.commands,'Different input ticks')
    const seen=p.lines.filter(([,text])=>required.includes(text))
    assert.deepEqual(seen.map(v=>v[1]),required,'Missing or out-of-order HUD captions')
  }
  timing(snapshots,required,domCaptions)
  if (command.length) {
    const crossing=expected.at(-1)==='summit'
    const trigger=first.commands.at(-1)[0]
    // Crossing loads the next scene before consuming its first tick.
    assert.equal(first.stages.at(-1)[0],trigger+Number(crossing),'Group skip took effect on the wrong tick')
  }
  assert.deepEqual(errors,[])
  console.log({stages:first.stages, commands:first.commands, captions:required.length+domCaptions})
  if (expected.at(-1)==='trail') {
    // Starting columns 1, 2 and 4 intersect all three echoes on a straight
    // walk forward. Let the campaign finish naturally without a host End.
    // P3 keeps the pause menu open while the others finish.
    await clients[2].keyboard.press('Escape')
    await clients[2].waitForSelector('[data-action=resume]')
    await all((p,i)=>i===2?null:p.keyboard.down('w'))
    await phase('end')
    await all((p,i)=>i===2?null:p.keyboard.up('w'))
    await mode()
    const results=await all(p=>p.evaluate(()=>({
      victory:sceneWatch.stages.at(-1),sync:sceneWatch.syncEvents
    })))
    for(const result of results){
      assert.deepEqual(result.sync,[],'Skipped a tick during the final walk')
      assert.deepEqual(result.victory,results[0].victory,'Different victory tick')
    }
    assert.equal(sockets,4+disconnects,'Campaign finish reconnected the party')
    assert.deepEqual(errors,[])
    console.log('Natural Adventure finish returned all four players to mode selection')
  } else {
    await clients[0].keyboard.press('Escape')
    await click(clients[0],'end')
    await mode()
  }
  await sleep(150)
  return first
}

// Both players see the same caption when they click. Different round trips
// make the second request arrive after the first has already changed scenes.
async function simultaneous(action) {
  const at=Date.now()+400
  const captions=await Promise.all([clients[0],clients[3]].map(p=>p.evaluate(async ({at,action})=>{
    await new Promise(done=>setTimeout(done,Math.max(0,at-Date.now())))
    const caption=document.querySelector('.story-sub p').textContent
    document.querySelector('[data-action="'+action+'"]').click()
    return caption
  },{at,action})))
  assert.equal(captions[0],captions[1],'Players did not click on the same dialogue')
  await all(p=>p.waitForFunction(()=>sceneWatch.commands.length>=2&&sceneWatch.tickNo>=sceneWatch.commands[1][0]+5))
  const commands=await clients[0].evaluate(()=>sceneWatch.commands)
  assert.ok(commands[0][0]<commands[1][0],'No delayed click reached the following scene')
}

async function ground() {
  console.log('Chapter 1 uses the temporary tribunal scene-start fixture')
  await start(1)
  await all(p=>p.waitForFunction(()=>sceneWatch.near===8))
  await clients[3].keyboard.press('f')
  async function dialogue(beat, text) {
    await phase(beat)
    await all(async p=>{
      const card=p.locator('.story-sub')
      await card.waitFor({state:'visible'})
      assert.equal(await card.locator('p').textContent(),text)
      assert.equal(await card.locator('h3').textContent(),beat===2||beat==='pursuit'?heroes[hostWizard].name:'Aster')
    })
  }
  await dialogue(1,'I raised the gravedigger first. Guess who dug up the rest?')
  if(reconnect){
    await clients[0].waitForFunction(()=>sceneWatch.tickNo>=135)
    await rejoinGuest()
  }
  await dialogue(2,'Come home, Aster. Let them rest. You can still stop this.')
  await simultaneous('story-next')
  await all(async p=>assert.equal(await p.evaluate(()=>sceneWatch.current),3,'A delayed Continue advanced two lines'))
  await dialogue(3,'Stop? I sent a dead man home last night. His wife opened the door.')
  await click(clients[2],'story-skip')
  await phase('play')
  await all(p=>p.waitForFunction(()=>!document.querySelector('.story-sub') && sceneWatch.boss>=2))
  const {stages,commands}=await finish(['play',1,2,3,'play'],[[1,16],[4,16],[3,32]],[],3)
  assert.equal(stages[2][0]-stages[1][0],225,'Auto-advance clock')
  assert.equal(stages[3][0],commands[0][0],'Continue acted on the wrong tick')

  console.log('Starting the escape fixture at the end of the duel')
  await start(1,true)
  await dialogue(8,'You won this time. Think I’m running scared?')
  await dialogue(9,'I’m leaving so I can break you on my terms.')
  await dialogue(10,'Catch me if you can, lil’ bitches!')
  await simultaneous('story-skip')
  await all(async p=>assert.equal(await p.evaluate(()=>sceneWatch.current),'pursuit','Delayed Skip jumped over the crossing'))
  await dialogue('pursuit','That’s the storm peak. I know a shorter way.')
  if(slowLoad)await stallAsset('**/art/**')
  await click(clients[1],'cross')
  if(slowLoad && reconnect){
    await clients[3].waitForSelector('#loading',{state:'visible'})
    await rejoinGuest(true)
  }
  await phase('summit');await caption(summitTitle)
  const escape=await finish([8,9,10,'pursuit','summit'],[[1,32],[4,32],[2,32]],[summitTitle],4)
  assert.equal(escape.stages[3][0],escape.commands[0][0],'Skip acted on the wrong tick')
}

async function summit() {
  await start(2)
  const sky=[summitTitle,'Keep up, little bones!',heroes[hostWizard].name,'The white herd knows the way. Fly!']
  if(reconnect){await caption(sky[1]);await rejoinGuest()}
  await caption(sky.at(-1))
  await clients[3].keyboard.press('Enter')
  await phase('flight');await caption('Catch Aster')
  await finish(['summit','flight'],[[4,16]],[...sky,'Catch Aster'])
}
async function college() {
  await start(3)
  const trial=['Wait! Spare my life. One last contest, by the old college rules.',
    'A wizard’s pipe. Hold the spell longer than I do, then let go before it turns on you.']
  await caption(trial[1])
  await clients[2].keyboard.press('Enter')
  await phase('ready');await caption('Hold left click or F to begin')
  await finish(['plea','terms','ready'],[[3,16]],[...trial,'Hold left click or F to begin'])
}
async function airborne() {
  if(slowLoad){await stallAsset('**/voices/**');await college()}
  await summit()
  if(!slowLoad)await college()
  await start(4)
  await phase('trail');await caption('Beyond the Veil')
  const {stages}=await finish(['escape','trail'],[],['Find the three echoes left in Aster’s wake.','Beyond the Veil'])
  assert.ok(Math.abs(stages[1][0]-144)<=1,'4.8s automatic scene end')
}

try {
  if(jitter)console.log('Jitter ±8 ms per direction, 36 ms stalls every 97 chunks on P2–4')
  const html=instrument()
  console.log('Scene test build',html.match(/name="nightward-build" content="([0-9a-f]+)"/)?.[1])
  delay.listen(0,address);await once(delay,'listening')
  const origin='http://'+address+':'+delay.address().port
  server=createServer({origin,verifier:await createVerifier(password),html})
  server.listen(0,address);await once(server,'listening')
  browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--mute-audio','--enable-gpu','--ignore-gpu-blocklist','--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows','--disable-background-timer-throttling'
  ]})
  for (let i=0;i<4;i++) {
    const context=await browser.newContext({viewport:{width:960,height:600},deviceScaleFactor:.625})
    const page=await context.newPage()
    clients.push(page);page.setDefaultTimeout(35000)
    page.on('pageerror',e=>errors.push('P'+(i+1)+' '+e.message.slice(0,250)))
    page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text().slice(0,250))})
    await page.addInitScript(observe,{rate,clips,summitTitle})
    await page.goto(origin);await page.fill('#password',password);await page.click('button')
    await click(page,'online')
    await page.fill('#party-name',partyNames[i])
    await click(page,'name')
    console.log('Joined P'+(i+1)+' with '+(40*i)+' ms added RTT')
  }
  await click(clients[0],'lock')
  await mode()
  await all(async (page,i)=>{
    if(i%2){
      await click(page,'settings')
      await click(page,'perspective')
      await click(page,'back')
    }
  })
  await mode()
  if (tribunal) await ground()
  else await airborne()
  assert.equal(sockets,4+disconnects,'Unexpected connection change during cinematic')
  if(slowLoad)assert.ok(delayedRequest,'P4 never requested the delayed asset')
  for(const [kind,values] of Object.entries(skews)){
    values.sort((a,b)=>a-b)
    const n=values.length,median=(values[Math.floor(n/2)]+values[Math.floor((n-1)/2)])/2
    console.log(kind+' skew (ms)',{n,median,max:values.at(-1)})
  }
  assert.deepEqual(errors,[])
} catch (err) {
  console.error(errors,await all(p=>p.evaluate(()=>({
    stages:sceneWatch.stages,tick:sceneWatch.tickNo,commands:sceneWatch.commands,
    frames:sceneWatch.frames,syncEvents:sceneWatch.syncEvents,voices:sceneWatch.voices,
    lines:sceneWatch.lines.slice(0,14),near:sceneWatch.near,menu:document.getElementById('menu')?.textContent.slice(0,120)
  })).catch(()=>null)))
  throw err
} finally {
  await browser?.close()
  delay.close();server?.close()
}
