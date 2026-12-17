import test from 'node:test'
import assert from 'node:assert/strict'
import {spellTitle,spellDetails} from '../Web/spellDetails.mjs'

test('titles use the requested subject and remove spoken instructions',()=>{
  assert.equal(spellTitle('A tidal wave.'),'Tidal Wave')
  assert.equal(spellTitle('Please summon a wolf to defend me!'),'Wolf')
  assert.equal(spellTitle('Conjure a wheel of ice that explodes.'),'Wheel of Ice')
  assert.equal(spellTitle('Add sparks','Tidal Wave'),'Tidal Wave - Sparks')
  assert.ok([...spellTitle('a '+'a'.repeat(64))].length<=48)
})

test('only include effects that start within the lifetime',()=>{
  const program=[['push',.25,100,5],['strike',.5,100,4],['rain',.25,100,4]]
  const effects=spellDetails({duration:4.2,program})
  assert.deepEqual(effects.categories,['Control','Attack'])
  assert.equal(effects.hits,13)
  assert.equal(effects.damage,4*5+48*4+12*4)
  assert.match(effects.lines[0],/5× 4 damage/)
  assert.equal(spellDetails({duration:4,program}).hits,12)
})
test('delayed bursts scale with wait and cap at 120, repeated bursts use 32',()=>{
  const program=[['wait',5,0,1],['burst',.5,80,6]]
  assert.equal(spellDetails({duration:5.5,program}).damage,96)
  assert.equal(spellDetails({duration:11,program}).damage,51.2)
})
test('support and movement report utility without implying damage',()=>{
  const {categories,lines,damage}=spellDetails({duration:3,program:[
    ['heal',1,80,3],['shield',1,100,4],['mark',1,50,6]
  ]})
  assert.deepEqual(categories,['Healing','Defense','Support'])
  assert.equal(damage,0)
  assert.match(lines[0],/8 HP/)
  assert.match(lines[1],/40 HP/)
  assert.match(lines[2],/22.5% more damage for 2s/)
  assert.deepEqual(spellDetails({duration:1,program:[['orbit',1,80,3]]}).categories,['Summon'])
})
