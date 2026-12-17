import assert from 'node:assert/strict'
import test from 'node:test'
import {castDesign,creation} from './creation.mjs'
import {spellAtLevel,levelCap} from './power.mjs'
import {spellTitle,spellDetails} from '../Web/spellDetails.mjs'

const source={name:'Firestorm',mana:100,duration:120,
  palette:['#ff6000','#ffff60'],health:3000,parts:[[-1,'orb',0,0,.5,0,1,1,1],[0,'ring',1,0,.6,0,1,1,1]],
  tracks:[[0,[[0,0,0,0,0,0,0,1],[2,0,1,0,0,0,0,1]]]],loop:2,
  program:[['burst',.5,100,40],['heal',.5,100,32],['cataclysm',1,100,40]],
  scaling:{size:[.4,1],curves:{strength:.75,size:2,health:.8,radius:1,duration:1},actions:[10,40,100],layers:[[1,40]]}}
test('canonical design scales without editing the cache or letting author curves escape the budget',()=>{
  const saved=creation(source)
  assert.deepEqual(creation(saved),saved)
  assert.equal(spellTitle('Tear open the sky, summon a celestial titan and bombard the battlefield with meteors'),'Celestial Titan')
  let last=0
  for(let level=1;level<=22;level++){
    const result=spellAtLevel(saved,level)
    assert.equal(result.cost,levelCap(level))
    assert.ok(result.scale>=last)
    last=result.scale
    assert.equal(result.program[0][0],level<3?'strike':'burst')
    assert.equal(result.program[1][0],level<7?'wait':'heal')
    assert.equal(result.program[2][0],level<19?'wait':'cataclysm')
    assert.ok(spellDetails(result).damage/result.duration<=[10,20,35,50,65,85,110,140,180,225][result.rank]+.01)
  }
  assert.deepEqual(saved,source)
  assert.deepEqual(spellAtLevel(saved,19,10),spellAtLevel(saved,1))
  for(const bad of [null,{layers:[[0,20]]},{actions:[10]},{size:[1,.5]},{curves:{size:-1}},{curves:{unknown:1}}])
    assert.equal(creation({...source,scaling:bad}),null)
  assert.equal(castDesign({...source,castLimit:34}),null)
  assert.equal(creation({...source,castLimit:90}).castLimit,undefined)
})
test('duration preserves an explicit short countdown and cannot lose the impact of a long one',()=>{
  const bomb=creation({...source,duration:3.5,countdown:true,scaling:undefined,program:[['wait',3,0,1],['burst',.5,100,5]]})
  const small=spellAtLevel(bomb,1)
  assert.equal(small.program[0][1],3)
  assert.equal(spellDetails(small).hits,1)
  const long=creation({...bomb,duration:16.5,program:[['wait',8,0,1],['wait',8,0,1],['burst',.5,100,5]]})
  assert.equal(spellDetails(spellAtLevel(long,1)).hits,1)
})
test('pack sizes and total damage respect one shared budget',()=>{
  const group=creation({...source,program:[['pack',.1,100,18],['strike',.5,100,8]],scaling:undefined})
  for(const [rank,count] of [1,1,2,2,3,4,5,6,8,10].entries()){
    const spell=spellAtLevel(group,1+rank*2)
    assert.equal(spell.count,count)
    assert.ok(spellDetails(spell).damage/spell.duration<=[10,20,35,50,65,85,110,140,180,225][rank]+.01)
  }
})
