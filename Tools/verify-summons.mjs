// Run from repository root after building. Real WASM, with independent camera seats.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {creation,firstCreation,lastCreation,operations,invokeCreation,castDesign} from '../Server/creation.mjs'
import {spellAtLevel} from '../Server/power.mjs'
import {creationCost} from '../Web/spellDetails.mjs'
async function bundled(path){
  const bundle=await build({entryPoints:[path],format:'esm',bundle:true,write:false,
    banner:{js:'const document={querySelector:()=>null}'}})
  return import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
}
const {GroundHistory}=await bundled('Web/groundHistory.js')
import {phoenix,jellyfish} from '../Web/creationExamples.mjs'
const wasm=await WebAssembly.compile(readFileSync('.web-build/game.wasm'))
const make=()=>new WebAssembly.Instance(wasm).exports
const core=make()
const data=new Float32Array(core.memory.buffer,core.beginRun(0,0,1234),8192)
const step=(move=0)=>core.advance(.025,move,0,0,-1,0,-1,0)
for(let i=0;i<110;i++)step()
const before=data.slice()
core.invoke(0,37)
for(let i=0;i<40;i++)step(.25)
assert.equal(before[10],data[10])
assert.notEqual(before[32],data[32])
assert.deepEqual(before.slice(48,800),data.slice(48,800))
core.invoke(0,0)
step()
assert.ok(data[10]>before[10])
core.invoke(0,1)
step()
assert.equal(data[3500],1)
core.invoke(0,3)
step()
assert.equal(data[3500],1)
core.beginRun(1,2,1234)
core.configureParty(2,0,2,1)
core.invoke(1,37)
step()
assert.ok(data[10]>0&&data[3515]>0)
for(const map of [0,1,2,3]){
  const peers=Array.from({length:4},(_,i)=>{
    const game=make()
    game.beginRun(0,map,1234)
    const d=new Float32Array(game.memory.buffer,game.onlineParty(4,0,1,2,3,i,1),8192)
    return {d,h:new GroundHistory(game,d,i,4)}
  })
  for(let tick=1;tick<=400;tick++){
    const f=new DataView(new ArrayBuffer(44))
    f.setUint32(0,tick,true)
    for(let seat=0;seat<4;seat++){
      const code=tick===40?37:tick===72?0:tick===90?[1,5,27,34][seat]:-1
      f.setInt8(11+seat*10,code<0?-1:code+10)
    }
    for(const [i,{h,d}] of peers.entries()){
      h.step(f)
      if(tick===60)assert.ok(d[3505]>0&&d[10]>1.95)
      if(tick===91)assert.equal(d[3500],[1,5,27,34][i])
      if(tick%60===0)assert.equal(h.digest(),peers[0].h.digest())
    }
  }
  for(const {h} of peers)assert.ok(h.repair(h.tick,h.digest()))
}
console.log('Solo freeze, movement, cooldown, co-op, four-seat replay and checksums passed across four maps.')

// Each browser receives its own catalog after the game has begun. Replay must
// resolve the same signed slot bytes, including 127, from a pre-cast checkpoint.
const ids=[firstCreation,firstCreation+1,lastCreation-1,lastCreation]
const clients=ids.map((_,seat)=>{
  const game=make(),catalog=new Map()
  game.beginRun(0,0,1234)
  const d=new Float32Array(game.memory.buffer,game.onlineParty(4,0,1,2,3,seat,1),8192)
  return {d,catalog,h:new GroundHistory(game,d,seat,4,catalog)}
})
let checkpoint
for(let tick=1;tick<=210;tick++){
  const f=new DataView(new ArrayBuffer(44))
  f.setUint32(0,tick,true)
  ids.forEach((id,seat)=>f.setInt8(11+seat*10,tick===70?10+id:-1))
  for(const [seat,{h,d,catalog}] of clients.entries()){
    if(tick===68)ids.forEach((id,i)=>catalog.set(id,creation(i%2?jellyfish:phoenix)))
    h.step(f)
    if(tick===70||tick===115){
      for(const [i,id] of ids.entries()){
        const actor=i===seat?0:i===0?seat:i
        const p=3540+6*actor
        const index=tick===70?0:i%2?1:2
        const scaled=spellAtLevel(catalog.get(id),1)
        const [op,,strength,radius]=scaled.program[index]
        assert.equal(d[3576+actor],10)
        assert.ok(Math.abs(d[3506+10*actor]-5+(tick-69)/30)<.00002)
        assert.equal(d[3500+10*actor],id)
        assert.equal(d[p],operations.indexOf(op))
        assert.ok(d[p+1]>0)
        assert.equal(d[p+4],Math.fround(strength))
        assert.equal(d[p+5],Math.fround(radius))
      }
    }
    if(tick%15===0)assert.equal(h.digest(),clients[0].h.digest())
  }
  if(tick===135)checkpoint=clients[0].h.digest()
}
const finalDigest=clients[0].h.digest()
for(const {h,d} of clients){
  const original=d.slice(3500,3564)
  d[3545]+=1
  assert.notEqual(h.digest(),finalDigest)
  assert.ok(h.repair(135,checkpoint))
  assert.equal(h.repairedDigest,checkpoint)
  assert.equal(h.digest(),finalDigest)
  assert.deepEqual(d.slice(3500,3564),original)
}
console.log('Four independent summon catalogs, signed slot limits, command progression and checkpoint repair passed.')

// Each caster spends their own level's mana price. Seat zero in the second
// run has more XP than its peers. Even when someone else owns the camera,
// its overlapping casts must keep full power past the starter expiry.
const {CastCatalog}=await bundled('Web/online.js')
const ward=creation({...phoenix,duration:120,program:[['barrier',.5,100,16]]})
const eruption=creation({...phoenix,duration:120,program:[['burst',.5,100,16]]})
assert.equal(creationCost.mana(ward),50)
assert.equal(creationCost.mana(eruption),50)
for(const firstLevel of [1,20]){
  const shared=ids.map((_,seat)=>{
    const game=make(),catalog=new CastCatalog()
    game.beginRun(0,0,1234)
    const d=new Float32Array(game.memory.buffer,game.onlineParty(4,0,1,2,3,seat,1),8193+17*252)
    game.restoreProgress(game.startingXP(firstLevel),0)
    const h=new GroundHistory(game,d,seat,4,catalog)
    // Both designs occupy the same signed slot on consecutive ticks.
    catalog.register({id:38,since:3,art:1},ward,h)
    catalog.register({id:38,since:4,art:81},eruption,h)
    return {h,d,seat}
  })
  for(let tick=1;tick<=180;tick++){
    const f=new DataView(new ArrayBuffer(44))
    f.setUint32(0,tick,true)
    ids.forEach((_,i)=>f.setInt8(11+i*10,tick===3||tick===4?48:-1))
    for(const {d,h,seat} of shared){
      h.step(f)
      if(tick>=4){
        const count=tick<152?4:firstLevel===20?1:0
        assert.equal(d[8192],count)
        for(let i=0;i<4;i++){
          const level=i===0?firstLevel:1
          const actor=i===0?seat:i===seat?0:i
          const active=tick<153||level===20
          assert.equal(d[3564+actor],active?81:0)
          assert.equal(d[3576+actor],active?creationCost.mana(eruption,level):0)
          if(active)assert.equal(d[3540+6*actor],operations.indexOf(level===20?'burst':'strike'))
          if(i<count){
            assert.equal(d[8202+17*i],1)
            assert.equal(d[8199+17*i],creationCost.mana(ward,level))
            assert.equal(d[8204+17*i],operations.indexOf(level===20?'barrier':'shield'))
          }
        }
      }
      assert.equal(h.digest(),shared[0].h.digest())
    }
    if(tick===80)checkpoint=shared[0].h.digest()
  }
  for(const {h} of shared)assert.ok(h.repair(80,checkpoint))
}
console.log('Eight overlapping casts, recycled wire IDs, independent caster levels, five-second expiration and replay passed.')

// Run two full minutes of real combat. Both regular and split-screen play
// keep the original drawing. An optional per-cast spending limit is temporary.
const storm=creation({...phoenix,mana:100,duration:120,program:[['cataclysm',1,100,40]]})
const starter=castDesign({...storm,castLimit:10})
assert.equal(creation(starter).castLimit,undefined)
for(let level=1;level<=20;level++){
  const game=make()
  game.beginRun(0,0,1234)
  const d=new Float32Array(game.memory.buffer,game.restoreProgress(game.startingXP(level),0),8192)
  const before=d[1963]
  const limit=Math.ceil(level/2)*10
  if(limit<100){
    // An incorrect client trying to spend a full 100 at a low level must
    // be rejected by the simulation, even with a full mana bar.
    invokeCreation(game,0,38,storm,83,19)
    game.advance(0,0,0,0,-1,0,-1,0)
    assert.equal(d[3500],0)
    assert.equal(before,d[1963])
  }
  invokeCreation(game,0,38,storm,83)
  game.advance(0,0,0,0,-1,0,-1,0)
  assert.equal(before-d[1963],limit)
  assert.equal(d[3576],limit)
  assert.equal(d[3564],83)
}
for(const count of [1,2]){
  const game=make()
  game.beginRun(0,0,1234)
  const d=new Float32Array(game.memory.buffer,game.configureParty(count,0,1,1),8193+17*252)
  game.restoreProgress(game.startingXP(20),0)
  if(count===2)game.restoreSecondProgress(game.startingXP(19),0)
  const seat=count-1
  const before=d[seat?2435:1963]
  invokeCreation(game,seat,38,starter,83)
  invokeCreation(game,seat,38,storm,83)
  game.advance(0,0,0,0,-1,0,-1,0)
  assert.equal(before-d[seat?2435:1963],110)
  assert.equal(d[3576+seat],100)
  assert.equal(d[3506+10*seat],120)
  assert.equal(d[8192],1)
  assert.equal(d[8199],10)
  assert.equal(d[8200],5)
  assert.equal(d[8202],d[3564+seat])
  for(let i=0;i<3600;i++){
    game.advance(1/30,0,0,0,-1,0,-1,0)
    if(i===0||i===3598){
      const p=3540+6*seat
      assert.equal(d[p],operations.indexOf('cataclysm'))
      assert.equal(d[p+4],100)
      assert.equal(d[p+5],40)
    }
  }
  assert.equal(d[9],0)
  assert.equal(d[3564+seat],0)
  assert.equal(d[8192],0)
  assert.ok(d[4]>0)
}
console.log('Solo and co-op per-cast mana limits and full 120-second level 19+ effects passed.')

// Check the displayed price against real mana spent, including sub-second
// commands, thresholds, armor, and long programs cut off mid-cycle.
for(let i=0;i<160;i++){
  const game=make()
  const d=new Float32Array(game.memory.buffer,game.trainingRoom(0,-1),8192)
  const program=Array.from({length:1+i%5},(_,k)=>[operations[(i+k)%operations.length],(100+(i*311+k*123)%7901)/1000,(i*7+k)%100+.5,(i+k)%40+.5])
  const cast=creation({...phoenix,duration:1+(i*727)%119001/1000,program,...(i%2?{health:1+i*3}:{})})
  const before=d[1963]
  invokeCreation(game,0,38,cast)
  game.advance(0,0,0,0,-1,0,-1,0)
  assert.equal(before-d[1963],creationCost.mana(cast),'combat and display agree on '+i)
}
console.log('160 generated programs agree on displayed and charged mana.')
