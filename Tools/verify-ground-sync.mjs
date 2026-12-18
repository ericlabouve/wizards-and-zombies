// Run after npm run build. Four independent instances of the browser's WASM
// core, no WebGL or network required. Standard runs start from a clean game.
// --voyage uses only the release game and simulated controller input.
// --descents adds scripted setups using Tools/prepare-benchmark.mjs.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {packFrame, unpackFrame, WIRE} from '../Server/wire.mjs'

// Online reads the server build tag at import time. Node has no page metadata.
const js = await build({banner:{js:'const document={querySelector:()=>null}'},entryPoints:['Web/groundHistory.js'], format:'esm', bundle:true, write:false})
const {GroundHistory} = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'))
const wasm = await WebAssembly.compile(readFileSync('.web-build/game.wasm'))
const heroes = [3,2,0,1]
function player(map, seat, seed, source=wasm, count=4) {
  const core = new WebAssembly.Instance(source).exports
  core.beginRun(heroes[0], map, seed)
  const ptr = core.onlineParty(count, ...heroes, seat, 1)
  const d = new Float32Array(core.memory.buffer, ptr, 8192)
  return {core,d,history:new GroundHistory(core,d,seat,count),count,seat,waypoint:0,duelTicks:0,simMs:0}
}

// Walk through every door of the meadow and the dungeon in order. A sealed
// door blocks movement until the party clears the room and a Use succeeds.
const meadow = [[-14,18],[-14,11],[-11,0],[-11,-12],[0,-12],[13,-12],[13,0],[13,10],[15,17]]
const cave = [[0,15],[-7.5,15],[-15,15],[-15,0],[-15,-15],[-7.5,-15],[0,-15],[0,-7],[7.5,-7],[17,-7],[17,0],[17,11]]
function input(frame, tick, map, client) {
  const {d,seat} = client, x = d[32], z = d[33]
  let mx, mz
  if (map === 3) {
    const route = d[1980] ? meadow : cave
    if (client.outside !== d[1980]) {
      client.waypoint = 0
      client.outside = d[1980]
    }
    const [tx,tz] = route[client.waypoint]
    const dist = Math.hypot(tx-x,tz-z)
    if (dist < .33 && client.waypoint+1 < route.length) client.waypoint++
    mx = (tx-x)/Math.max(1,dist)
    mz = (tz-z)/Math.max(1,dist)
  } else {
    const phase = tick*.023 + seat*Math.PI/2
    mx = .4*Math.cos(phase)
    mz = .4*Math.sin(phase)
  }
  let best = Infinity, yaw = tick*90+seat*10000
  function aim(i) {
    const dx = d[i]-x, dz = d[i+1]-z, dist = dx*dx+dz*dz
    if (dist < best) {
      best = dist
      yaw = Math.atan2(dx,-dz)*32768/Math.PI
    }
  }
  for (let i=96; i<800; i+=16) if (d[i+4]>0) aim(i)
  if (d[1850]>=2 && d[1850]<=6) aim(1851)
  // Alternate first-person manual aiming and third-person auto lock.
  let flags = 4 | ((Math.floor(tick/300)+seat)%2 ? 512 : 0)
  let slot = tick%240<12 ? 1 : tick%175<10 ? 2 : tick%320<20 && (d[5]&8) ? 3 : 0
  if (tick%123===seat) flags |= 1
  if (d[25]>=0 && tick%10===seat) flags |= 2 | ((d[25]+1)<<10)
  // Pause fire just long enough for Aster to prepare his first mirror.
  if (map===3 && d[1850]>=2 && !d[1870] && client.duelTicks++<180) slot = -1
  if (d[1870]) {
    flags = 0
    slot = -1
    // Two seats press Next on the same tick. A late Skip from the old
    // line, or a different chapter, must not advance the following line.
    if (d[1870]===1 && client.history.storyTicks===12 && seat>=2) flags = 16 | (1<<10)
    if (d[1870]===2 && client.history.storyTicks===2) flags = 32 | ((seat===1 ? 11 : 1)<<10)
  }
  const p = 4+seat*10
  frame.setInt8(p+2,Math.round(mx*127))
  frame.setInt8(p+3,Math.round(mz*127))
  frame.setInt16(p+4,yaw,true)
  frame.setInt8(p+6,-10)
  frame.setInt8(p+7,slot)
  frame.setUint16(p+8,flags,true)
}

function advance(client, raw, tick) {
  const {core,d,seat,history} = client, beat = d[1870]
  let frame = raw
  if (seat) {
    // One client consumes raw frames. The others decode the first two
    // codecs and the current codec with full baselines on reconnect.
    const version = seat===client.count-1 ? WIRE : seat
    if (version===WIRE && tick%137===0) {
      client.previousRaw = client.prev = undefined
      core.setSharedCamera(tick&1) // extra snapshot from a local settings change
    }
    const rawBytes = new Uint8Array(raw.buffer)
    const bytes = packFrame(rawBytes,client.previousRaw,version)
    client.previousRaw = rawBytes
    client.bytes=(client.bytes||0)+bytes.byteLength
    client.prev = unpackFrame(bytes,client.prev,tick,client.count,version)
    for (let i=0;i<rawBytes.length;i++) if (client.prev[i]!==rawBytes[i])
      assert.fail('Wire '+version+' decoded tick '+tick+' byte '+i+' incorrectly')
    frame = new DataView(client.prev.buffer)
  }
  const elapsed = history.storyTicks
  const start = performance.now()
  history.step(frame)
  client.simMs += performance.now()-start
  if (beat===2 && d[1870]!==beat) assert.equal(elapsed+1,225,'Stale skip advanced a new scene')
}

// Compare exact values each tick. Only the local HUD, seat transposition
// and private loot masks should differ. Empty rows can contain stale data.
const playerEvents = new Set([0,1,3,4,6,7,8,9,10,11,12,13,14,15,19,27,28,29,30,33,40,42])
function compare(ref, {d,seat}, map, tick) {
  const swap = i => i===0 ? seat : i===seat ? 0 : i
  function check(a,n,b=a) {
    for (let j=0;j<n;j++) if (ref[a+j]!==d[b+j])
      assert.fail('Map '+map+' tick '+tick+' seat '+seat+' snapshot '+(b+j)+' expected '+ref[a+j]+', got '+d[b+j])
  }
  for (const i of [0,1,4,6,9,10,12,24,26,2048,2438,2439,4096]) check(i,1)
  check(96,704) // all 44 enemies including position, health, aim, stun and movement
  check(1850,17)
  assert.equal(swap(d[1867]),ref[1867])
  check(1868,12)
  check(1952,5)
  check(1970,8)
  check(1980,5)
  check(1990,8)
  check(2000,36)
  check(2056,8*d[2048])
  check(2200,44*4)
  check(2540,16)
  check(3100,90)
  if(map===4){
    check(2140,7);check(2151,21);check(3449,3)
    check(3200,50);check(3262,12);check(3278,22);check(3412,10);check(3426,21)
    for(let i=0;i<4;i++){
      check(2147+i,1,2147+swap(i))
      check(3250+3*i,3,3250+3*swap(i))
      check(3274+i,1,3274+swap(i))
      check(3380+8*i,8,3380+8*swap(i))
      check(3459+10*i,10,3459+10*swap(i))
    }
  }
  if (d[1971]) assert.equal(swap(d[2451]),ref[2451])
  for (let i=0;i<4;i++) {
    check(32+16*i,16,32+16*swap(i))
    check(2500+8*i,8,2500+8*swap(i))
    check(2532+i,1,2532+swap(i))
  }
  for (let i=800;i<800+8*d[12];i+=8) {
    check(i,1)
    assert.equal(playerEvents.has(d[i]) ? swap(d[i+1]) : d[i+1],ref[i+1],'Event owner')
    check(i+2,6)
  }
  for (let i=0;i<d[1879];i++) {
    const p = i<8 ? 1880+9*i : 2560+9*(i-8)
    check(p,7)
    assert.equal(swap(d[p+7]),ref[p+7],'Mirror owner')
    check(p+8,1)
  }
  check(3300,ref[3300]?61:1)
  for (let i=0;i<d[4096];i++) check(4098+i*3,2)
}

function verify(map,seed) {
  const clients = heroes.map((_,i)=>player(map,i,seed)), d = clients[0].d
  let ticks = 0, reflections = 0, peakLiving = 0
  const scenes = new Set(), casts = [0,0,0,0]
  const start = performance.now()
  while (ticks<24000 && !d[1871] && !d[9]) {
    const frame = new DataView(new ArrayBuffer(44))
    frame.setUint32(0,++ticks,true)
    for (const c of clients) input(frame,ticks-1,map,c)
    for (const c of clients) {
      advance(c,frame,ticks)
      if (c.seat) compare(d,c,map,ticks)
    }
    if (ticks%150===0 || d[1871]) {
      const digest = clients[0].history.digest()
      for (const {history} of clients) assert.equal(history.digest(),digest,'Seat-dependent digest at '+ticks)
      // Re-run through the meadow/dungeon boundary, timed speech, and escape.
      if (map===3||map===4) assert.ok(clients[3].history.repair(ticks,digest))
    }
    for (let i=800;i<800+d[12]*8;i+=8) {
      if (d[i]===15) casts[d[i+1]]++
      if (d[i]===27) reflections++
    }
    let living = 0
    for (let p=100;p<800;p+=16) if (d[p]>0) living++
    peakLiving = Math.max(peakLiving,living)
    if (d[1870]) scenes.add(d[1870])
    if (map===4&&d[3281]>0) scenes.add('Nacre')
  }
  const wallMs = Math.round(performance.now()-start)
  const simMs = clients.reduce((total,c)=>total+c.simMs,0)
  console.log({map,seed,ticks,wave:d[0],kills:d[4],peakLiving,casts,reflections,scenes:[...scenes],
    wallMs,simMs:Math.round(simMs),clientTicksPerSecond:Math.round(4000*ticks/simMs)})
  assert.ok(casts.every(n=>n>40))
  if(map===4)assert.ok(scenes.has('Nacre'))
  if (map===3) {
    assert.deepEqual([...scenes],[1,2,3,4,5,6,7,8,9,10])
    assert.ok(reflections>0)
    assert.equal(d[1871],1,'Adventure did not reach portal victory')
  } else {
    assert.ok(d[0]>=10 && d[4]>=300,'Insufficient wave progression')
  }
  return peakLiving
}
for(const map of [0,1,2,3,4]){
  let peak=verify(map,0x71ca928c)
  if(map===3)continue
  // Fast kills can keep a wave below the concurrency target. Exercise
  // another spawn pattern with the same sync and progression assertions.
  if(peak<25)peak=Math.max(peak,verify(map,0x71ca928d))
  assert.ok(peak>=25,'Insufficient horde load')
}

const cycles=process.argv.includes('--cycles')
if(process.argv.includes('--voyage')||cycles){
  const party=await build({entryPoints:['Tools/orrery-party.mjs'],format:'esm',platform:'node',bundle:true,write:false})
  const {expedition}=await import('data:text/javascript;base64,'+Buffer.from(party.outputFiles[0].contents).toString('base64'))
  for(const count of [4,3,2])for(const seed of cycles?(count===4?[113,908]:[113]):[113,441,908,7,9911,317]){
    const clients=Array.from({length:count},(_,i)=>player(4,i,seed,wasm,count))
    expedition(clients,advance,compare,cycles?(count===4&&seed===908?2:1):0)
  }
}
if(process.argv.includes('--descents')){
  const staged=await WebAssembly.compile(readFileSync('.web-build/late.wasm'))
  // The four windows share the same fight. Only slot zero stands
  // inside Sirocco's Undertow. Each other window must see itself clear.
  const views=heroes.map((_,i)=>player(4,i,0x71ca928c,staged))
  for(const c of views){
    c.core.visitCourt(2,4,0)
    c.history.reset()
    assert.equal(c.d[3233],3)
    assert.equal(c.d[3452],c.seat?1:-1)
    assert.equal(c.history.digest(),views[0].history.digest())
  }
  console.log('Four personal Undertow warnings, one shared digest')
  // Split four riders across different combinations of fixed and
  // moving gates. Each client sees its own fork in the first HUD row.
  const riders=heroes.map((_,i)=>player(4,i,0x71ca928c,staged))
  for(const c of riders){c.core.visitPassage();c.history.reset()}
  const caught=[0,0,0,0]
  for(let tick=1;tick<=455;tick++){
    const frame=new DataView(new ArrayBuffer(44))
    frame.setUint32(0,tick,true)
    for(const {seat,d} of riders){
      const o=4+10*seat
      const active=d[3380]>0,r=d[3459]
      caught[seat]=Math.max(caught[seat],r)
      const lane=seat===0?0:seat===1?1:(r+seat)%2
      const k=3463+3*lane
      const dx=(active?d[k]:0)-d[32],dz=(active?d[k+1]:22.6)-d[33]
      const span=127/Math.max(.25,Math.hypot(dx,dz))
      if(!d[3382]&&r!==7){
        frame.setInt8(o+2,Math.round(dx*span))
        frame.setInt8(o+3,Math.round(dz*span))
      }
      frame.setInt8(o+7,-1)
      frame.setUint16(o+8,r===7?1:0,true)
    }
    for(const c of riders){
      advance(c,frame,tick)
      if(c.seat)compare(riders[0].d,c,4,tick)
    }
    if(tick%53===0){
      const hash=riders[0].history.digest()
      for(const c of riders.slice(1))assert.equal(c.history.digest(),hash)
      assert(riders[3].history.repair(tick,hash))
    }
  }
  assert.deepEqual(caught,[7,7,7,7])
  assert(riders.every(c=>!c.d[3380]&&c.d[3382]>0))
  console.log('Four distinct manta courses, seven rings each and synced dives')
  for(const chapter of [1,2,0,3,4,5,6,7]){
    const clients=heroes.map((_,i)=>player(4,i,0x71ca928c,staged))
    for(const c of clients){
      if(chapter===7)c.core.visitDescent(7,0)
      else if(chapter===6)c.core.visitDescent(4,0)
      else if(chapter===5)c.core.visitNewt(7,0,0)
      else if(chapter===4)c.core.visitNewt(1,0,0)
      else if(chapter===3)c.core.visitCourt(5,7,0)
      else if(chapter)c.core.visitDescent(chapter,0)
      else c.core.visitCourt(4,4,0)
      c.history.reset()
    }
    const d=clients[0].d
    assert.equal(d[3413],chapter===7?5:chapter===6?4:chapter>=3?0:chapter)
    let landed=0,twinTicks=0,breachTicks=0,divers=0,saltReplayed=false
    const crossing=chapter===1||chapter===2||chapter===5
    let swept=0
    for(let tick=1;tick<=(chapter===6?640:crossing?900:480);tick++){
      const frame=new DataView(new ArrayBuffer(44))
      frame.setUint32(0,tick,true)
      for(const c of clients){
        input(frame,tick-1,4,c)
        if(chapter===5&&landed){
          const offset=12+c.seat*10,time=(tick-landed)%62
          const flags=frame.getUint16(offset,true)&~1
          frame.setUint16(offset,flags|Number(time===3||time===19),true)
        }
      }
      for(const c of clients){
        advance(c,frame,tick)
        if(c.seat)compare(d,c,4,tick)
      }
      if(!landed&&(chapter===7?d[1871]:chapter===5?d[3412]===3:chapter===3?d[3426]===1:!d[3413]))landed=tick
      if(crossing&&landed&&swept!==15){
        assert.equal(d[3451],35)
        assert.ok(Math.abs(d[3449]*d[3450])>.49)
        swept|=d[2143]&15
      }
      if(d[3233]===9&&d[1850]===5)twinTicks++
      if(d[3427]===3)breachTicks++
      if(chapter===5)for(let j=800;j<800+8*d[12];j+=8){
        if(d[j]===42){
          divers|=1<<d[j+1]
          // A checkpoint can land on the exact tick a remote wizard slams.
          // Verify canonical ownership on the event itself.
          const expected=clients[0].history.digest()
          for(const {history} of clients.slice(1))assert.equal(history.digest(),expected,'Salt Break at tick '+tick)
          if(!saltReplayed){assert.ok(clients[2].history.repair(tick,expected));saltReplayed=true}
        }
      }
      if(tick%75===0||tick===landed){
        const digest=clients[0].history.digest()
        for(const {history} of clients)assert.equal(history.digest(),digest)
        assert.ok(clients[3].history.repair(tick,digest))
      }
    }
    if(crossing)assert.equal(swept,15,'The diagonal crest must reach all four seats at crossing '+chapter)
    if(chapter===5){
      assert.equal(d[3412],3)
      assert.ok(landed>=193&&landed<=196)
      assert.equal(divers,15)
      assert(saltReplayed)
      console.log("Astra's World on tick",landed,'including Salt Break for all four seats')
    }else if(chapter===7){
      assert.ok(landed>=420&&landed<=421)
      for(const c of clients)assert.equal(c.d[1871],1)
      console.log('Healed world on all four clients on tick',landed)
    }else if(chapter===6){
      assert.equal(d[3456],1)
      assert.equal(d[3458],16)
      assert.equal(d[3412],0)
      assert.ok(landed>=600&&landed<=601)
      console.log('Rewound to the Salt Wake on tick',landed,'on all four clients including replay')
    }else if(chapter===4){
      assert.ok(breachTicks>0)
      console.log('Matched Glass Newt across all four seats including',breachTicks,'breach ticks')
    }else if(chapter===3){
      assert.equal(d[3426],1)
      assert.equal(d[1850],8)
      assert.ok(landed>=204&&landed<=205)
      console.log('Daybreak on tick',landed,'for all four seats')
    }else if(chapter){
      assert.equal(d[3412],chapter)
      assert.ok(landed>=155&&landed<=158)
      console.log('Depth',chapter,'landed on tick',landed,'for all four seats')
    }else{
      assert(twinTicks>=48)
      console.log('Matching attack state for all four seats across',twinTicks,'ticks of the Shears')
    }
  }
}
