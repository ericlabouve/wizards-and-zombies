import test from 'node:test'
import assert from 'node:assert/strict'
import {readTiming,creationTimer,totalTime} from '../Web/spellTiming.mjs'
import {creationCost} from '../Web/spellDetails.mjs'
const settings={model:'test',effort:'medium'}
test('stage times include repeated work and each attempt is monotonic and stays below 100 until success',()=>{
  let t=0
  const timer=creationTimer([],settings,()=>t)
  const rows=[[0,4000],[6,950],[7,8000],[1,25000],[2,100],[4,1000],[1,50000],[2,120],[3,3]]
  let last=0
  for(const [id,ms] of rows){
    timer.advance(id)
    t+=ms
    const {percent,repair}=timer.snapshot()
    assert.equal(repair,t>38050)
    assert.ok(percent>=last&&percent<100)
    last=percent
  }
  assert.deepEqual(timer.finish(),rows)
  assert.equal(totalTime(rows),'89.2s')
})
test('only matching model and effort affect the prediction, with outlier resistance',()=>{
  let t=0
  const sample=ms=>({...settings,timing:[[0,4000],[1,ms]]})
  const timer=history=>creationTimer(history,settings,()=>t)
  const runs=[timer([]),timer([sample(90000),sample(90000),sample(1)]),timer([{...sample(1),effort:'low'}])]
  for(const r of runs)r.advance(1)
  t=20000
  const [cold,slow,other]=runs.map(r=>r.snapshot().percent)
  assert.ok(slow<cold)
  assert.equal(cold,other)
  for(const bad of [null,[],[[0,1e10]],[[0,-1]],[[13,3]],['hi']])assert.equal(readTiming(bad),undefined)
})
test('mana cost matches simulation tiers',()=>{
  const cost=(duration,op='wait',s=100,r=16,seconds=.5)=>creationCost.mana({duration,program:[[op,seconds,s,r]]})
  assert.deepEqual([1,5,6,15,16,30,31,60,61,120].map(d=>cost(d)),[10,10,20,20,30,30,40,40,50,50])
  assert.equal(cost(120,'burst'),50)
  assert.equal(cost(120,'cataclysm'),100)
  assert.ok(cost(10,'burst',50,3)<cost(10,'burst',100,3))
  assert.ok(cost(10,'barrier',0,3)>cost(10,'shield',100,3))
  assert.equal(creationCost.cooldown,0)
})
