import assert from 'node:assert/strict'
import {shoreWater} from '../Web/shoreWater.js'
import {footfalls} from '../Web/footfalls.js'

for(const reduced of [false,true]){
  const state=new Float32Array(3500)
  const field=shoreWater(reduced)
  const {data,width:n}=field.normals.image
  const {step,disturb}=field
  const idle=()=>data.every(v=>v===128)
  const energy=()=>data.reduce((s,v)=>s+Math.abs(v-128),0)
  function advance(duration){
    const start=state[10],count=Math.max(1,Math.round(duration*60))
    for(let i=1;i<=count;i++){
      state[10]=start+i*duration/count
      field.update(state)
    }
  }

  advance(.1)
  assert(idle())
  assert.equal(step(0,7,0,.165),false)
  assert.equal(step(-7,7,0,.165),true)
  advance(.05)
  assert(!idle())
  const version=field.normals.version
  for(let i=0;i<80;i++)field.update(state)
  assert.equal(field.normals.version,version,'pause / second camera')
  advance(.36)
  let distant=0
  for(let i=0;i<n*n;i++){
    const x=48*((i%n+.5)/n-.5),z=48*((Math.floor(i/n)+.5)/n-.5)
    if(Math.hypot(x+7,z-7)>1.2)distant+=Math.abs(data[4*i]-128)
  }
  assert(distant>0)
  const strong=energy()
  advance(1.25)
  assert(energy()<strong)
  advance(.5)
  assert(idle())
  const trace=footfalls(()=>.9,step)
  const sole={}
  for(const [time,x,y] of [[0,-7,0],[.18,-6.68,.2],[.3,-6.48,.01]]){
    trace.plant(sole,{x,z:7},y,1,0,.15,.24,true,1,time)
  }
  trace.draw(.3,()=>assert.fail('wet steps should leave no dry stamp'))
  advance(.1)
  assert(!idle())
  state[3412]=1
  advance(.1)
  assert(idle(),'waves must clear during descent')
  assert.equal(step(20,-16,1,.15),true,'melt pool')
  assert.equal(step(11,9,1,.15),false,'chalk shelf')
  for(let i=0;i<4;i++){
    const seat=32+i*16
    state[seat+4]=100
    state[seat]=-.9
    state[2500+8*i]=.6
    advance(.1)
    state[2500+8*i]=0
    advance(.15)
    assert(!idle(),'landing seat '+i)
    state[10]=0
    field.update(state)
    assert(idle(),'rewind')
  }
  state[3412]=2
  advance(.1)
  assert(!step(-7,7,0,.165))
  disturb(-7,7,3)
  advance(.23)
  assert(idle(),'bronze deck')
  state[3412]=3
  advance(.1)
  assert(step(-3,0,0,.165))
  for(let i=0;i<180;i++){
    disturb(0,0,4)
    disturb(2,0,2)
    disturb(-23.99,24,3)
    advance(1/60)
    assert.equal(data[0],128)
    assert.equal(data[(n*n-1)*4],128)
  }
  assert(!idle())
  advance(2.2)
  assert(idle())
  field.normals.dispose()
  console.log(n+'² water passed · pause, propagation, decay, footprints, four landings, all depths, repeated overlapping impacts')
}
