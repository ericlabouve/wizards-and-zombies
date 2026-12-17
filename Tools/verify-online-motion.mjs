// npm run build, then exercise the packaged ground collision function
// and the independent camera component without a WebGL context.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const bundle=await build({entryPoints:['Web/onlineMotion.js'],format:'esm',bundle:true,write:false})
const {MotionPreview}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const wasm=await WebAssembly.compile(readFileSync('.web-build/game.wasm'))
let previews=0,blocked=0
for(let map=0;map<4;map++){
  const api=new WebAssembly.Instance(wasm).exports
  api.beginRun(0,map,7247)
  const ptr=api.onlineParty(4,0,1,2,3,1,1)
  const d=new Float32Array(api.memory.buffer,ptr,8192)
  const net={connected:true,queue:[],room:{pathMs:80},moveX:1,moveZ:0}
  const view=new MotionPreview()
  const draw=()=>{
    net.lastTickAt=performance.now()
    const before=d.slice()
    view.update(net,d,1/60,api.canLean)
    assert.deepEqual(d,before)
    const r=Math.hypot(view.dx,view.dz)
    assert.ok(r<=.180001)
    if(r){
      assert.equal(api.canLean(view.dx,view.dz),1)
      previews++
    }
    return r
  }
  const tap=draw()
  assert.ok(tap>.01&&tap<=.04)
  assert.equal(api.canLean(100,0),0)
  assert.ok(draw()>tap)
  for(const prop of ['casting','disconnected','catchup','fresh']){
    net.casting=prop==='casting'
    net.connected=prop!=='disconnected'
    net.queue.length=prop==='catchup'?2:0
    net.room.pathMs=prop==='fresh'?5:80
    assert.equal(draw(),0)
  }
  net.room.pathMs=80
  for(let i=0;i<120;i++){
    for(let j=0;j<4;j++)api.onlineInput(j,j===1?1:0,0,0,-1,0,-1,0,0)
    api.onlineTick(1/30)
    if(!api.canLean(.18,0)){
      blocked++
      if(draw())assert.ok(view.dx<.18)
    }else draw()
  }
}
assert.ok(blocked>20&&previews>20)
console.log({previews,blocked})
