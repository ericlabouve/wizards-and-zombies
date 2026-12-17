import test from 'node:test'
import assert from 'node:assert/strict'
import {fitAnimation} from './fitAnimation.mjs'
import {creation} from './creation.mjs'
const keys=Array.from({length:41},(_,i)=>[i/10,0,i===20?2:0,0,0,0,0,1])
const raw={name:'Sentinel',palette:['#ffffff','#ffbb11'],duration:4,
  program:[['seek',.5,100,3],['strike',.5,100,3]],
  parts:Array.from({length:5},()=>[-1,'orb',0,0,1,0,1,1,1]),
  tracks:Array.from({length:5},(_,i)=>[i,keys])}
test('preserve dense tracks and preserve key poses, combat, and source',()=>{
  assert.ok(creation(raw))
  const {design}=fitAnimation(raw)
  assert.deepEqual(creation(design),design)
  assert.deepEqual(design.program,raw.program)
  assert.equal(design.tracks.flatMap(t=>t[1]).length,205)
  for(const [,poses] of design.tracks){
    assert.ok(poses.length===41&&poses.some(k=>k[2]===2))
    assert.equal(poses[0][0],0)
    assert.equal(poses.at(-1)[0],4)
  }
  assert.equal(keys.length,41)
})
test('bad instruction, bad pose and broken rig still fail closed',()=>{
  assert.equal(fitAnimation({...raw,program:[['strike',1,800,9]]}).reason,'program')
  assert.equal(fitAnimation({...raw,tracks:[[0,[keys[3],keys[1]]]]}).reason,'poses')
  assert.equal(fitAnimation({...raw,parts:[[0,'orb',0,0,1,0,1,1,1]]}).reason,'rig')
})
