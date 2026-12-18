// node --experimental-default-type=module Tools/verify-orrery-watch.mjs
import assert from 'node:assert/strict'
import {lastWatch} from '../Web/lastWatch.js'

// One local chart per client. No DOM, wall clock or WebGL needed.
for(const hz of [30,60,120]){
  const d=new Float32Array(3600)
  d[3280]=1;d[3283]=32;d[2048]=7;d[2438]=4
  const watch=lastWatch()
  watch.observe(d)
  assert.equal(watch.witness.until,0,'existing pearls should arrive silently')
  d[10]=1/hz;d[3283]|=2
  watch.observe(d)
  assert.equal(watch.witness.index,1,'read a discovery between chart frames')
  assert(watch.witness.until>3.4)
  // Begin on the beach with all six wards intact. Break them on
  // successive seconds and check every frame after the buffer wraps.
  for(let tick=2;tick<=hz*20;tick++){
    const t=d[10]=tick/hz
    for(let j=0;j<6;j++)d[2062+j*8]=Math.min(1,Math.max(0,14+j-t))
    for(let i=0;i<4;i++)d[32+16*i]=t*.5+i
    watch.observe(d)
  }
  d[10]+=1/hz;d[9]=1;d[32]=-4
  watch.observe(d)
  const old=d.slice(),run=watch.ending(d),last=run.frames.length-1
  assert(last>=76&&last<=80)
  assert(run.time(last)-run.time(0)<=8)
  assert.equal(run.show(last)[32],-4,'include the exact defeat step')
  for(let i=last-1;i>=0;i--){
    const view=run.show(i),t=run.time(i)
    assert(t<run.time(i+1))
    for(let j=0;j<6;j++){
      const hp=Math.min(1,Math.max(0,14+j-t))
      assert(Math.abs(view[2062+8*j]-hp)<.00001,'wrong ward strength')
    }
    for(let j=0;j<4;j++)assert(Math.abs(view[32+16*j]-t*.5-j)<.00001)
  }
  assert.deepEqual(d,old,'reviewing the chart changed the source snapshot')
  d[9]=0
  for(const key of [24,3412,10]){
    d[10]+=.5;watch.observe(d)
    if(key===10){d[10]=1;d[3283]=0}
    else d[key]++
    watch.observe(d)
    assert.equal(watch.ending(d).frames.length,1,'stale trail across a gate, landing or rewind')
  }
  assert.equal(watch.witness.until,0)
  console.log(hz+' Hz · all six wards, four paths, discovery, last step, rollover and reset passed')
}
