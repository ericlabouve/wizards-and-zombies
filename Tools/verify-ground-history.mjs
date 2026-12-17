// node Tools/verify-ground-history.mjs after npm run build. Use the real
// WASM privately, with a separate, uninterrupted instance as the oracle.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'

const js=await build({banner:{js:'const document={querySelector:()=>null}'},stdin:{resolveDir:process.cwd(),contents:`
  export {GroundHistory} from './Web/groundHistory.js'
  export {groundTick} from './Web/online.js'
`},format:'esm',bundle:true,write:false})
const {GroundHistory,groundTick}=await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'))
const wasm=await WebAssembly.compile(readFileSync('.web-build/game.wasm'))
const heroes=[2,1,3,0]
function client(count,seat,map){
  const core=new WebAssembly.Instance(wasm).exports
  core.beginRun(heroes[0],map,45901)
  const ptr=core.onlineParty(count,...heroes,seat,1)
  const d=new Float32Array(core.memory.buffer,ptr,8193+17*252)
  return {core,d,history:new GroundHistory(core,d,seat,count)}
}
const digestTimes=[],repairTimes=[]
for(let n=1;n<=4;n++){
  const map=n===4?0:n-1
  const players=Array.from({length:n},(_,seat)=>client(n,seat,map))
  const damaged=players.at(-1)
  const oracle=client(n,n-1,map)
  const {history,core}=damaged
  const source=client(n,0,map)
  const initial=history.digest(),d=damaged.d
  d[32]=-d[32];d[33]=-d[33]
  assert.notEqual(history.digest(),initial,'Mirrored coordinates must change digest')
  d[32]=-d[32];d[33]=-d[33]
  d[2440]=1
  assert.equal(history.digest(),initial,'Camera must stay local')
  d[2440]=0
  // Offset and reuse the same mutable view, even for 14- and 34-byte frames.
  const stride=4+n*10,frame=new DataView(new ArrayBuffer(stride+6),3,stride)
  let mounted=false,checkpoint,failedChecks=0
  for(let t=1;t<=1500;t++){
    frame.setUint32(0,t,true)
    for(let i=0;i<n;i++){
      const p=4+i*10
      let flags=4|(i===1?0:512),x=0,z=0
      if(n===4&&i===3){
        // Reach the West Crypt after the first wave and mount the centaur.
        const d=oracle.d
        x=-16-d[32]
        z=(d[32]>-15.65?7:15)-d[33]
        if((d[25]===3||d[25]===9)&&t%9===0)flags|=2|((d[25]+1)<<10)
        if(d[1971]){mounted=true;x=.45*Math.cos(t/20);z=.45*Math.sin(t/20)}
      }
      frame.setInt8(p+2,Math.round(127*Math.max(-1,Math.min(1,x))))
      frame.setInt8(p+3,Math.round(127*Math.max(-1,Math.min(1,z))))
      frame.setInt16(p+4,t*70+i*3200,true)
      frame.setInt8(p+6,-10)
      frame.setInt8(p+7,0)
      frame.setUint16(p+8,flags,true)
    }
    groundTick(oracle.core,frame,n,0,0)
    source.history.step(frame)
    const start=performance.now(),expected=source.history.digest()
    digestTimes.push(performance.now()-start)
    if(t%150===0)checkpoint=expected
    for(const player of players){
      assert.equal(player.history.step(frame),0)
      if(player!==damaged)assert.equal(player.history.digest(),expected)
    }
    if(t===70||t===211){
      // Simulate a duplicate simulation tick. The input journal stays clean.
      core.onlineTick(1/30)
      assert.notEqual(history.digest(),expected)
    }
    if(t===171||t===360){
      assert.notEqual(history.digest(),expected)
      const target=t===171?150:300
      const before=Buffer.from(new Uint8Array(core.memory.buffer))
      assert.equal(history.repair(target,(checkpoint+1)>>>0),false)
      assert.ok(before.equals(Buffer.from(core.memory.buffer)),'Failed verification must roll back')
      assert.equal(history.tick,t)
      assert.equal(history.repairedDigest,undefined)
      const started=performance.now()
      // Four-seat consensus or two-player recomputation without a trusted peer.
      assert.ok(t===171?history.repair(target,checkpoint):history.repair(target))
      repairTimes.push(performance.now()-started)
      assert.equal(history.repairedDigest,checkpoint)
      failedChecks++
    }
    if(t===1400){
      assert.equal(history.repair(1),false)
      assert.equal(history.repair(t+1),false)
      const start=performance.now()
      assert.ok(history.repair(1350,checkpoint))
      repairTimes.push(performance.now()-start)
    }
    if(t<70||(t>=171&&t<211)||t>=360){
      assert.equal(history.digest(),expected,'Drift at tick '+t)
      assert.ok(Buffer.from(damaged.d.buffer,damaged.d.byteOffset,damaged.d.byteLength).equals(
        Buffer.from(oracle.d.buffer,oracle.d.byteOffset,oracle.d.byteLength)),'Restored local HUD differs at tick '+t)
    }
  }
  if(n===4)assert.ok(mounted,'Failed to exercise the mount owner transposition')
  assert.equal(failedChecks,2)
  assert.equal(history.tick,1500)
  history.reset()
  assert.equal(history.tick,0)
  assert.equal(history.repair(1350),false)
  console.log(n+' player(s): verified drift recovery and rollback, mounted='+mounted)
}
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
console.log({digests:digestTimes.length,meanDigestUs:mean(digestTimes)*1000,
  repairs:repairTimes.length,meanRepairMs:mean(repairTimes),maxRepairMs:Math.max(...repairTimes)})
