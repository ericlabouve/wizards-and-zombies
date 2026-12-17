// node Tools/verify-online-traffic.mjs
// Deterministic synthetic controls, no live connections or render loop. Compare
// both codecs on the same packets, which go through Room's real input merge
// and tick logic. Rates exclude login, stats, checksums, TLS, TCP and relay.
// WebSocket framing estimates assume a masked uplink and unmasked downlink.
import assert from 'node:assert/strict'
import {Room} from '../Server/room.mjs'
import {packInput, unpackInput, packFrame, unpackFrame} from '../Server/wire.mjs'
import {packReplay, splitReplay} from '../Server/replay.mjs'

const seconds = 120, hz = 30, step = 1000/hz
const leave = 70*hz, resume = 90*hz, capacity = 40*hz
const profiles = ['idle','walk','sweep','mouse','trackpad','pad','lock','flight','boxing','mixed','fuzz']
const clamp = (v,a,b) => Math.min(b,Math.max(v,a))
const byte = v => Math.round(clamp(v,-1,1)*127)

function controls(name, seat) {
  if (name === 'mixed') name = ['mouse','pad','trackpad','lock'][seat]
  let seed = 142811 + 7727*seat
  const random = () => ((seed = Math.imul(seed,1664525) + 1013904223) >>> 0)/4294967296
  const chance = p => random() < p
  const held = (t,period,duration) => (t + seat*.341) % period < duration
  const fps = [60,60,120,90][seat]
  const packets = []
  let time=random()*12, last=-Infinity, motion=0, actions=0, lastSlot=-1, arrival=0
  let yaw=seat*.35, pitch=-.12, turn=0, lift=0, dx=0, dz=0, nextMotion=0, nextAim=0
  let aimX=0, aimY=0, moveX=0, moveY=0, cast=false, guard=false
  let swipe=0, speed=0, speedY=0, swipeStart=0, jumpTime=0

  while (time < seconds*1000) {
    // Vary the render cadence and occasionally miss a frame.
    const dt = (1 + (random()-.5)*.15 + Number(chance(.014)))/fps
    time += dt*1000
    if (time > seconds*1000) break
    const t = time*.001
    const focus = held(t,5.14,1.65)
    const mouse = name === 'mouse' || name === 'trackpad'
    const busy = mouse || name === 'pad' || name === 'lock'
    let x=0, z=0, flags=512, slot=-1, repeat=false

    // Interpolate towards new movement/look stick targets with a dead zone.
    if (t >= nextMotion) {
      nextMotion = t + .26 + 2*random()
      const a = 2*Math.PI*random(), scale = chance(.15) ? 0 : chance(.60) ? 1 : .3+.7*random()
      moveX = scale*Math.sin(a)
      moveY = scale*Math.cos(a)
    }
    if (t >= nextAim) {
      nextAim = t + .11 + 1.45*random()
      aimX = chance(.28) ? 0 : 2*random()-1
      aimY = chance(.50) ? 0 : random()*.6-.3
    }
    const smooth = (p,q,s) => p+(q-p)*(1-Math.exp(-dt*s))
    dx = smooth(dx,moveX,12)
    dz = smooth(dz,moveY,12)
    turn = smooth(turn,aimX,10)
    lift = smooth(lift,aimY,10)
    const jitter = v => Math.abs(v)<.1 ? 0 : clamp(v+(random()-.5)*.017,-1,1)

    // Web/game.js camera sensitivity, pitch limits and heading-relative motion.
    if (name === 'walk') {
      z = Number(held(t,6.91,5.55))
      x = Number(held(t,2.57,.67))
      yaw = 0
    } else if (name === 'sweep') {
      yaw += dt*1.86
      z = 1
    } else if (mouse) {
      if (t >= swipe) {
        swipeStart = t
        swipe = t + .23 + random()*(name === 'mouse' ? .77 : 1.8)
        speed = (2*random()-1)*(name === 'mouse' ? 22 : 40)
        speedY = (2*random()-1)*4
      }
      const u = (t-swipeStart)/(swipe-swipeStart)
      const weight = name === 'mouse' ? 1 : Math.max(0,Math.sin(Math.PI*Math.min(1,4*u)))
      const sensitivity = focus ? .0012 : .0024
      yaw += Math.round((speed+5*(random()-.5))*weight*dt*60)*sensitivity
      pitch -= Math.round((speedY+4*(random()-.5))*weight*dt*60)*sensitivity
      x = moveX<-.45 ? -1 : moveX>.45 ? 1 : 0
      z = moveY<-.75 ? -1 : moveY>.05 ? 1 : 0
    } else if (name === 'pad' || name === 'lock') {
      x = jitter(dx)
      z = jitter(dz)
      yaw += jitter(turn)*(focus ? 1.54 : 2.86)*dt
      pitch -= jitter(lift)*(focus ? .92 : 1.77)*dt
      if (name === 'lock') {
        const target = .8*Math.sin(t*.78)+.6*Math.cos(t*.24)+.082*Math.sin(t*4.1)
        yaw = smooth(yaw,target,12)
        pitch = smooth(pitch,.18*Math.cos(t*.67)-.12,12)
      }
    }
    if (busy) {
      if (focus) flags |= mouse ? 260 : 4
      if (held(t,4.84,.97)) flags |= 8
      if (t > jumpTime) {
        jumpTime = t+.8+2.7*random()
        flags |= 1
      }
      if (chance(dt*.27)) flags |= 2 | (1+Math.floor(random()*5))<<10
      if (chance(dt*.31)) slot = 1+Math.floor(random()*9)
      else if (held(t,1.712,.936)) {
        slot = 0
        repeat = true
        flags |= 16384
      }
    }
    pitch = clamp(pitch,-.72,.5)
    const s = Math.sin(yaw), c = Math.cos(yaw)
    let mx=c*x+s*z, mz=s*x-c*z, heading=yaw*32768/Math.PI
    if (name === 'flight' || name === 'boxing') {
      const flying = name === 'flight'
      mx = flying ? jitter(dx) : 0
      mz = flying ? jitter(dz) : 0
      pitch = 0
      const right = flying ? held(t,1.49,.58) : held(t,.36,.074)
      const left = flying ? held(t,3.93,.83) : held(t+.155,.36,.065)
      heading = (right&&!cast ? 272 : 0) | (left&&!guard ? 1 : 0)
      flags = 64 | (right ? 3072 : 0) | (left ? 520 : 0) | (flying&&held(t,7.4,.33) ? 8192 : 0)
      if (flying && right && !cast) slot = 0
      cast = right
      guard = left
    }
    const raw = Buffer.from([0,0,byte(mx),byte(mz),heading,heading>>8,byte(pitch),slot,flags,flags>>8])
    if (name === 'fuzz') {
      for (let i=2; i<10; i++) raw[i] = Math.floor(256*random())
      raw[7] = Math.floor(11*random())-1
    }

    // Web/online.js sends button edges immediately and refreshes held states.
    const move = raw.readUInt32LE(2), act = raw.readUInt32LE(6)
    const specialEdge = (flags&64) && ((act^actions)&(8192<<16))
    const impulse = slot>=0 && (!repeat || slot!==lastSlot) || (flags&51) || ((flags&64)&&heading) || specialEdge
    const inactive = slot<0 && !raw.readInt16LE(2) && !(flags&~(flags&64 ? 68 : 512))
    const edge = slot!==lastSlot || ((act^actions)&((flags&64 ? 0x3e4c : 0x438c)<<16)) ||
      !(move&65535)!==!(motion&65535)
    if (!impulse && !edge && (time-last<15 || move===motion && act===actions &&
        (inactive || time-last<(slot>=0&&!repeat ? 31 : 110)))) continue
    lastSlot = slot
    motion = move
    actions = act
    last = time
    // Ordered delivery with a different path delay per player, plus jitter.
    arrival = Math.max(arrival,time+15+seat*10+7*(random()-.5)+(chance(.007) ? 40 : 0))
    packets.push({arrival,raw})
  }
  return packets
}

function simulate(streams, disconnected=false) {
  const room = new Room()
  room.phase = 'play'
  const positions = [0,0,0,0], frames = []
  const peers = streams.map(() => {
    const peer = {wire:3,compact:true,reject:assert.fail,send(frame){this.lastFrame=frame}}
    const input = Buffer.alloc(10)
    input[7] = 255
    peer.player = {input,peer}
    room.players.push(peer.player)
    return peer
  })
  for (let tick=1; tick<=seconds*hz; tick++) {
    const now = tick*step
    for (let i=0; i<4; i++) {
      let n = positions[i]
      const packets = streams[i], peer = peers[i]
      if (disconnected && i===3 && tick>leave) {
        peer.player.peer = null
        if (tick>resume) {
          // Reattach with the last replay baseline. The input stream starts
          // fresh from the latest controls, without flushing old impulses.
          while (n<packets.length && packets[n].arrival<=now) n++
          peer.player.peer = peer
          peer.lastFrame = room.history[room.tick%capacity]
          peer.lastInput = null
          room.input(peer,packInput(packets[n-1].raw,null,3))
          peer.player.received = now
        }
        continue
      }
      while (n<packets.length && packets[n].arrival<=now) {
        const {raw,arrival} = packets[n]
        room.input(peer,packInput(raw,packets[n-1]?.raw,3))
        peer.player.received = arrival
        n++
      }
      positions[i] = n
    }
    room.broadcast(now)
    const frame = Buffer.from(peers[0].lastFrame)
    // Connection-local sequence numbers are implicit in both codecs.
    for (let i=0; i<4; i++) frame.writeUInt16LE(0,4+i*10)
    frames.push(frame)
    if (disconnected && tick===resume+1) break
  }
  return frames
}

function measure(streams, frames, version) {
  let up=0, down=0, n=0, before, decoded
  for (const stream of streams) {
    let prev, received
    for (const {raw} of stream) {
      const bytes = packInput(raw,prev,version)
      if (version===3) assert.notEqual(bytes[0],0x68,'Reserved for the state checksum')
      received = unpackInput(bytes,received,version)
      assert.ok(raw.equals(received),'Changed input')
      prev = raw
      up += bytes.length
      n++
    }
  }
  for (const frame of frames) {
    const bytes = packFrame(frame,before,version)
    decoded = unpackFrame(bytes,decoded,frame.readUInt32LE(),4,version)
    assert.ok(frame.equals(decoded),'Changed shared frame')
    before = frame
    down += bytes.length
  }
  return [up/(4*seconds), down/seconds, (up+6*n)/(4*seconds), (down+2*frames.length)/seconds]
}

// A 20-second interruption crosses the history ring's wrap point. Start
// replay with a fresh connection baseline, then verify the first live tick.
function replay(streams) {
  const frames = simulate(streams,true)
  const first=leave+1, last=resume
  const history = new Array(capacity)
  let separateV2=0, separateV3=0, previous
  for (let tick=first; tick<=last; tick++) {
    const frame = frames[tick-1]
    history[tick%capacity] = frame
    separateV2 += 2+packFrame(frame,previous,2).length
    separateV3 += 2+packFrame(frame,previous,3).length
    previous = frame
  }
  const block = packReplay(history,capacity,first,last)
  const packets = splitReplay(block,first)
  assert.equal(packets.length,last-first+1)
  packets.push(packFrame(frames[last],previous,3))
  let decoded
  for (const [i,bytes] of packets.entries()) {
    decoded = unpackFrame(bytes,decoded,first+i,4,3)
    assert.ok(frames[first+i-1].equals(decoded),'Replay or first live frame diverged')
  }
  const batchV3 = block.length + (block.length<126 ? 2 : 4)
  assert.ok(batchV3 < separateV3)
  return {separateV2,separateV3,batchV3}
}

const round = x => Number(x.toFixed(1))
for (const profile of profiles) {
  const streams = [0,1,2,3].map(seat => controls(profile,seat))
  const frames = simulate(streams)
  const v2 = measure(streams,frames,2), v3 = measure(streams,frames,3)
  if (profile==='mixed' || profile==='flight' || profile==='pad') {
    assert.ok(v3[0]<v2[0] && v3[1]<v2[1],profile+' payload regressed')
  }
  console.log(JSON.stringify({
    profile, seconds, seats:4,
    perPlayerBytesPerSecond:{
      format:['up','down','upWithWebSocket','downWithWebSocket'],
      v2:v2.map(round),v3:v3.map(round)
    },
    replayBytesWithWebSocket:replay(streams)
  }))
}
