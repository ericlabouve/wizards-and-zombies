import assert from 'node:assert/strict'
import test from 'node:test'
import {packInput, unpackInput, packFrame, unpackFrame} from './wire.mjs'
import {Room} from './room.mjs'

for(const version of [1,2,3])test('v'+version+' exact round trip across idle, wraparound, mixed motion, spells and reconnects', () => {
  let seed = 314159
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) >>> 16
  for (let count = 1; count <= 4; count++) {
    let prev, decoded
    const frame = new Uint8Array(4 + count * 10)
    const view = new DataView(frame.buffer)
    for (let tick = 1; tick <= 5000; tick++) {
      if (tick % 137 === 0) prev = decoded = undefined
      view.setUint32(0, tick, true)
      for (let i = 0; i < count; i++) {
        const p = 4 + 10 * i, controls = frame.subarray(p, p + 10)
        const before = prev?.subarray(p, p + 10)
        switch (rand() % 5) {
          case 0: break
          case 1:
            for (let k = 2; k < 10; k++) controls[k] = rand()
            break
          case 2: controls[7] = rand() % 11 - 1; break
          default:
            for (const k of [2,3,6]) controls[k] += (rand() & 15) - 8
            view.setUint16(p+4, view.getUint16(p+4,true) + (rand() & 4095) - 2048, true)
        }
        const input = packInput(controls,before,version)
        assert.ok(input.length <= (version === 2 ? 10 : 9))
        assert.deepEqual(unpackInput(input,before,version),controls)
      }
      const packed = packFrame(frame,prev,version)
      assert.ok(packed.length <= 1 + count * (version === 2 ? 10 : 9))
      decoded = unpackFrame(packed,decoded,tick,count,version)
      assert.deepEqual(decoded,frame)
      prev = frame.slice()
    }
  }
})

test('malformed, truncated and misordered records fail closed', () => {
  for (const bad of [[],[1],[255,1],[0,1],[0,1,2],[1,2,3]]) {
    assert.throws(()=>unpackInput(Uint8Array.from(bad)))
  }
  for (const bad of [[],[0],[0x12],[0x11],[0x11,128],[0x11,0,1,2],[0x10,1]]) {
    assert.throws(()=>unpackFrame(Uint8Array.from(bad),null,1,1))
  }
})

test('held casts, short taps, release, timeouts and inactive cameras', () => {
  const room = new Room()
  const peer = {compact:true,send(){},reject:assert.fail}
  room.phase = 'play'
  const player = peer.player = {input:Buffer.alloc(10),peer}
  room.players = [player]
  let baseline
  function send(slot, flags) {
    const packet = Buffer.alloc(10)
    packet.writeInt8(slot,7)
    packet.writeUInt16LE(flags|512,8)
    room.input(peer,packInput(packet,baseline))
    baseline = packet
  }
  function step(slot, age = 1) {
    room.broadcast(player.received+age)
    const f = room.history[room.tick]
    assert.equal(f.readInt8(11),slot)
    assert.equal(f.readUInt16LE(12),512)
  }
  send(0,16384);step(0);step(0);step(0)
  send(-1,0);step(-1)
  send(3,0);send(-1,0);step(3);step(-1)
  send(2,16384);step(2);step(-1,251);step(-1,300)
  send(2,16384);step(2)
})

for (const version of [2,3]) test('v'+version+' preserves boundaries, wrapped angles, every mask and mixed seat offsets', () => {
  const prev=Buffer.alloc(10)
  prev.writeUInt16LE(65530,4)
  const next=Buffer.from(prev)
  for (const yaw of [-32768,-2048,-1024,-512,-16,-15,0,15,16,511,512,1023,2047,32767]) {
    for (const pitch of [-5,-4,-3,-2,0,1,2,3,4]) for (const x of [-9,-8,-4,-2,-1,0,1,2,3,4,7,8]) {
      next.writeUInt16LE((yaw+65530)&65535,4)
      next.writeInt8(pitch,6)
      next.writeInt8(x,2)
      const data=packInput(next,prev,version)
      assert.deepEqual(unpackInput(data,prev,version),new Uint8Array(next))
      if (!x&&!pitch&&Math.abs(yaw)<=15) assert.equal(data.length,version===3&&!yaw?0:1)
    }
  }
  for(let mask=0;mask<256;mask++){
    const raw=new Uint8Array(44)
    raw[0]=1
    for (let i=0;i<4;i++) for(let j=0;j<8;j++) {
      if(((mask+i)&255)&(1<<j)) raw[6+10*i+j]=i+j+1
    }
    const packed=packFrame(raw,null,version)
    assert.deepEqual(unpackFrame(packed,null,1,4,version),raw)
  }
})

test('v2 rejects malformed escape sequences', () => {
  const prev=Buffer.alloc(10)
  for(const bytes of [[0xa0],[0xa0,1],[0xc0],[0xe0],[0xf3,1],[0xa0,255,2]]) {
    assert.throws(()=>unpackInput(Uint8Array.from(bytes),prev,2))
  }
})

test('a quick equipped spell after a cycle survives release for exactly one tick', () => {
  const r=new Room()
  const peer={compact:true,wire:2,send(){},reject:assert.fail}
  const player=peer.player={peer,input:Buffer.alloc(10)}
  player.input.writeInt8(-1,7)
  r.phase='play'
  r.players=[player]
  let previous
  const send=flags=>{
    const packet=Buffer.alloc(10)
    packet.writeInt8(-1,7)
    packet.writeUInt16LE(64|flags,8)
    r.input(peer,packInput(packet,previous,2))
    previous=packet
  }
  const step=(flags,age=1)=>{
    r.broadcast(player.received+age)
    assert.equal(r.history[r.tick].readUInt16LE(12),64|flags)
    assert.equal(r.history[r.tick].readInt8(11),-1)
  }
  send(2);send(8192);send(0);step(2|8192);step(0)
  send(8192);step(8192);step(8192);send(0);step(0)
  send(8192);step(0,251)
})

test('ground use intent survives pre-tick releases without leaking into later ticks', () => {
  const r=new Room(), peer={compact:true,wire:2,send(){},reject:assert.fail}
  const player=peer.player={peer,input:Buffer.alloc(10)}
  player.input.writeInt8(-1,7)
  r.phase='play'
  r.players=[player]
  let previous
  function send(flags=0,slot=-1) {
    const packet=Buffer.alloc(10)
    packet.writeInt8(slot,7)
    packet.writeUInt16LE(flags,8)
    r.input(peer,packInput(packet,previous,2))
    previous=packet
  }
  function step(flags,slot=-1) {
    r.broadcast(player.received+1)
    const f=r.history[r.tick]
    assert.equal(f.readUInt16LE(12),flags)
    assert.equal(f.readInt8(11),slot)
  }
  for(let which=1;which<=15;which++){
    send(2|(which<<10));send(512);step(514|(which<<10));step(512)
  }
  send(2|(1<<10));send(2|(13<<10));step(2|(13<<10))
  send(16384,0);step(0,0)
  send(0,2);send(16384,0);step(0,2);step(0,0)
  send(16384,0);send(0,4);send();step(0,4);step(0)
  send(16384,0);send();step(0,0);step(0)
})

test('v3 binary refresh requires an established baseline and keeps the tick header', () => {
  const baseline = new Uint8Array(10)
  const empty = new Uint8Array()
  assert.deepEqual([...packInput(baseline,null,3)], [0])
  assert.deepEqual(packInput(baseline,baseline,3), empty)
  assert.deepEqual(unpackInput(empty,baseline,3), baseline)
  for (const version of [1,2,3]) {
    assert.throws(() => unpackInput(empty,null,version))
    if (version < 3) assert.throws(() => unpackInput(empty,baseline,version))
    assert.throws(() => unpackFrame(empty,null,16,4,version))
  }
  const previous = new Uint8Array(44), frame = previous.slice()
  frame[0] = 255
  assert.deepEqual([...packFrame(frame,previous,3)], [0xf0])
  assert.throws(() => unpackFrame(Uint8Array.of(0xf0),previous,256,4,3))
  assert.throws(() => unpackFrame(Uint8Array.of(0xf2),previous,255,1,3))

  const r = new Room(), peer = {compact:true,wire:3,send(){},reject:assert.fail}
  const player = peer.player = {peer,input:Buffer.alloc(10)}
  r.phase = 'play'
  r.players = [player]
  baseline[2] = 127
  baseline[9] = 64 // held primary
  r.input(peer,packInput(baseline,null,3))
  r.broadcast(player.received+1)
  r.input(peer,empty)
  r.broadcast(player.received+1)
  assert.equal(r.history[2][6],127)
  assert.equal(r.history[2][11],0)
  r.broadcast(player.received+251)
  assert.equal(r.history[3][6],0)
  assert.equal(r.history[3].readInt8(11),-1)
})

test('v3 exact action masks, taps, cardinal movement and simultaneous turns', () => {
  const prev = Buffer.alloc(10)
  prev[7] = 255
  prev.writeUInt16LE(65531,4)
  const check = (x,z,yaw,pitch,slot,flags,max) => {
    const next = Buffer.from(prev)
    next[2] = x
    next[3] = z
    next.writeUInt16LE((65531 + yaw) & 65535,4)
    next[6] = pitch
    next[7] = slot
    next.writeUInt16LE(flags,8)
    const data = packInput(next,prev,3)
    assert.ok(data.length <= max)
    assert.deepEqual(unpackInput(data,prev,3),new Uint8Array(next))
    assert.deepEqual(unpackInput(packInput(prev,next,3),next,3),new Uint8Array(prev))
    for (let i = 1; i < data.length; i++) assert.throws(() => unpackInput(data.subarray(0,i),prev,3))
  }
  for (const x of [0,127,-127]) for (const z of [0,127,-127]) check(x,z,0,0,-1,0,1)
  for (const yaw of [1,16,257,272,-1,-16,-257,-272]) check(0,0,yaw,0,-1,0,1)
  for (let slot=0; slot<=9; slot++) check(0,0,0,0,slot,0,1)
  for (let i=0; i<16; i++) check(0,0,0,0,-1,1<<i,1)
  for (const flags of [260,520,3072]) check(0,0,0,0,-1,flags,1)
  check(2,-3,-1,0,0,16384,3)
  check(-1,1,127,0,-1,8,3)
  check(7,-8,-512,-4,-1,8,4)
  check(-8,7,1023,1,3,0,4)
  check(5,-8,2047,7,-1,0,4)
  check(71,-84,8123,-37,8,0xe9ad,9)
  for (const bad of [[0],[0x40],[0x40,0x20],[0x68],[0x6f,1,2,3,0x40],[0x76],[0x90],[0xa0]]) {
    assert.throws(() => unpackInput(Uint8Array.from(bad),prev,3))
  }
})

test('v3 range-coded ground and flight controls match fixed protocol vectors', () => {
  const input = (x,z,yaw,pitch,slot=-1,flags=512) =>
    Uint8Array.of(0,0,x,z,yaw,yaw>>8,pitch,slot,flags,flags>>8)
  const tick = (n,...seats) => Uint8Array.of(n,0,0,0,...seats.flatMap(s => [...s]))
  const ground = input(0,-127,0,-12), flight = input(11,-125,0,0,-1,64)
  const before = tick(1,ground,ground,flight,flight)
  const after = tick(2,input(3,-127,250,-12),input(10,-126,825,-13),
    input(10,-125,272,0,0,64|3072),input(10,-124,0,0,-1,64))
  const codes = [[58,176],[61,24,56],[191,146,40],[118,15]]
  for (let i = 0; i < 4; i++) {
    const p = 4 + i * 10
    const a = before.subarray(p,p+10), b = after.subarray(p,p+10)
    const bytes = Uint8Array.from(codes[i])
    assert.deepEqual(packInput(b,a,3),bytes)
    assert.deepEqual(unpackInput(bytes,a,3),b)
    if (i < 3) assert.throws(() => unpackInput(bytes,null,3))
    assert.throws(() => unpackInput(Uint8Array.of(...bytes,0),a,3))
  }
  const encoded = Uint8Array.of(32,174,25,156,47,166,156,38)
  const legacy = Uint8Array.of(47,5,3,250,31,10,130,57,3,243,160,173,10,16,1,0,12,3,10,132)
  assert.deepEqual(packFrame(after,before,2),legacy)
  assert.deepEqual(unpackFrame(legacy,before,2,4,2),after)
  assert.deepEqual(packFrame(after,before,3),encoded)
  assert.deepEqual(unpackFrame(encoded,before,2,4,3),after)
  assert.throws(() => unpackFrame(encoded,before,3,4,3))
  assert.throws(() => unpackFrame(encoded,null,2,4,3))
  assert.throws(() => unpackFrame(encoded,before.subarray(0,34),2,3,3))
  for (let i=2; i<encoded.length; i++) assert.throws(() => unpackFrame(encoded.subarray(0,i),before,2,4,3))
  assert.throws(() => unpackFrame(Uint8Array.of(...encoded,0),before,2,4,3))
  const badPadding = encoded.slice()
  badPadding[badPadding.length-1] ^= 1
  assert.throws(() => unpackFrame(badPadding,before,2,4,3))
})
