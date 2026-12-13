import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../Web/embersTrial.js',import.meta.url))
const {trial,memories}=await import('data:text/javascript;base64,'+source.toString('base64'))
const profiles=[{maxHp:100,level:1},{maxHp:110,level:3}]
const held={cast:true},free={}
const frame=(g,input,dt=.05)=>g.step(dt,g.players.map((p,i)=>typeof input==='function'?input(p,i):input))
const stage=(g,name)=>assert.equal(g.stage,name,'Expected '+name+' during round '+(g.round+1)+', got '+g.stage+' '+g.reason)
const bank=g=>g.players.map(p=>p.tokens)
function advance(g,seconds,input=free,dt=.05){
  for(let f=0;f<Math.round(seconds/dt);f++)frame(g,input,dt)
}
function retry(g){
  stage(g,'miss')
  advance(g,1.75,held);stage(g,'miss')
  frame(g,free);stage(g,'ready')
}
function playCue(g,name){
  stage(g,name);assert(g.cue[2].length)
  g.step(g.cue[1],g.players.map(()=>free))
}
assert.equal(memories.length,3)

// Verify a quick cast, a fully charged one and clamping on longer holds.
// No projectile should leave the wand before release.
function cast(duration,level=1){
  const g=trial([{maxHp:100,level}],false,()=>.5)
  g.enter('duel')
  const p=g.players[0]
  advance(g,duration,held)
  assert.equal(p.shots,0)
  assert(Math.abs(p.charge-Math.min(1,duration/2))<.03)
  frame(g,free)
  const b=g.bolts.find(b=>b.owner===0)
  assert(b&&b.vz<0)
  assert(p.cool>0&&p.shots===1&&p.mana<p.maxMana)
  assert.equal(p.charge,0)
  return b.power
}
const base=cast(.05),full=cast(2)
assert.equal(base,32);assert.equal(full,312)
assert.equal(cast(2.25),full)
assert.equal(cast(2,3),1.5*full)
{
  const g=trial(profiles,false,()=>.5)
  g.enter('duel')
  advance(g,.5,(_,i)=>({cast:i===0,x:1}))
  const [a,b]=g.players
  assert(a.x+1.15<b.x-1.15,'Charging should slow movement')
  assert(a.charge>0&&b.charge===0)
  frame(g,free)
  assert.equal(g.bolts.filter(b=>b.owner===0).length,1)
  assert.equal(b.shots,0)
  advance(g,1)
  assert.equal(a.mana,a.maxMana)
}
{
  const g=trial(profiles,false,()=>.5)
  g.enter('duel')
  const p=g.players[0]
  p.tokens=3
  for(const [i,count] of [3,9,1].entries()){
    g.bolts.length=0;p.burst=0;p.cool=0
    frame(g,held)
    frame(g,(_,seat)=>({special:seat===0}))
    assert.equal(p.tokens,2-i)
    const burst=g.bolts.filter(b=>b.owner===0)
    assert.equal(burst.length,count)
    assert(burst.every(b=>b.spell===i))
  }
  assert.equal(p.next,0)
}

// Keep both wizards still for the first enemy volley. An inhaling wizard
// takes up to twice the damage. A ward cannot be raised mid-inhale.
{
  const g=trial(profiles,false,()=>.5)
  g.enter('duel')
  g.players[1].tokens=2
  advance(g,3.4,(_,seat)=>seat?{cast:true,guard:true}:free)
  assert.deepEqual(g.players.map(p=>p.maxHp-p.hp),[22,44])
  assert.equal(g.players[1].tokens,2)
}
// The closest surviving enemy should be targeted on release. This checks
// actual projectile direction, then removal of a defeated clone from aim.
{
  const g=trial(profiles,false,()=>.5)
  g.phase=2;g.enter('duel')
  advance(g,1.1,(_,i)=>({x:i?1:-1}))
  advance(g,.2,held);frame(g,free)
  assert.deepEqual(g.players.map(p=>p.target),[1,2])
  for(const b of g.bolts){
    const p=g.players[b.owner],target=g.enemies[p.target]
    assert(b.vz<0)
    const flightTime=(target.z-p.z)/b.vz
    assert(Math.abs(p.x+flightTime*b.vx-target.x)<1)
  }
  g.enemies[1].hp=g.enemies[2].hp=0
  frame(g,free)
  assert(g.players.every(p=>p.target===0))
}
function measure(g,name){
  if(g.players.length===2){
    g.step(.05,[held,free]);stage(g,'ready')
    frame(g,free)
    assert.equal(g.players[0].ready,name!=='draw')
    if(name!=='draw'){
      g.step(.05,[free,held]);stage(g,name)
      return
    }
  }
  frame(g,held);stage(g,name)
}
function taps(g,presses){
  measure(g,'taps')
  assert(g.players.every(p=>p.taps===1))
  // One edge per tap. Repeated frames with the same input must never count.
  for(let f=1;f<=200&&g.stage==='taps';f++){
    frame(g,(_,i)=>({cast:f>=8&&f%8<3&&Math.floor(f/8)<presses[i]}))
  }
  assert.equal(g.boss.taps,20)
  assert.deepEqual(g.players.map(p=>p.taps),presses)
}
function chase(g,dt,follow){
  measure(g,'inhale')
  advance(g,1,free,dt);stage(g,'inhale')
  advance(g,.4,free,dt);stage(g,'rings')
  for(let f=0;g.stage==='rings'&&f<19/dt;f++){
    frame(g,(p,i)=>{
      const next=g.rings.find(r=>r.seat===i&&r.z<=3.6)
      return {x:!follow?Math.sign(p.x)||1:next?Math.sign(next.x-p.x):0}
    },dt)
  }
  assert.equal(g.boss.catches,7)
  return g.players.map(p=>p.catches)
}

// A deterministic sample at low, medium and high render cadence. Verify
// every seat has a viable route without modifying any position or ring.
for(const fps of [20,30,60]){
  const totals=[]
  for(let seed=1;seed<=8;seed++){
    let state=seed
    const g=trial(profiles,false,()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
    g.round=2;g.enter('ready')
    totals.push(...chase(g,1/fps,true))
  }
  console.log('Ring catches at',fps,'fps:',Math.min(...totals),'to',Math.max(...totals),'of 16')
  assert(Math.min(...totals)>7&&Math.max(...totals)<=16)
}

for(const n of [1,2]){
  const party=profiles.slice(0,n)
  const g=trial(party,false,()=>.5)
  for(const name of ['plea','terms','college','spark','comets','bloom','eclipse'])playCue(g,name)
  stage(g,'ready');assert.equal(g.limit,.85)
  measure(g,'draw')
  g.step(g.delay-.1,n===1?[free]:[held,free])
  retry(g)
  measure(g,'draw')
  g.step(g.delay+.1,n===1?[held]:[free,held])
  frame(g,held,g.limit);retry(g)
  assert.deepEqual(bank(g),party.map(()=>0))
  measure(g,'draw')
  frame(g,held,g.delay);stage(g,'draw')
  frame(g,free,.12);stage(g,'reward')
  assert.deepEqual(bank(g),party.map(()=>3))
  advance(g,2.75);stage(g,'ready')
  assert.equal(g.round,1)
  taps(g,party.map(()=>20));retry(g)
  assert.deepEqual(bank(g),party.map(()=>3))
  taps(g,[21,13].slice(0,n));stage(g,'reward')
  assert.equal(g.players[0].bonus,3)
  if(n===2)assert(g.players[1].bonus<3)
  advance(g,2.75);stage(g,'ready')
  assert.equal(g.round,2)
  const tokens=bank(g)
  chase(g,.05,false);retry(g)
  assert.deepEqual(bank(g),tokens)
  const catches=chase(g,.05,true)
  stage(g,'reward')
  assert(Math.max(...catches)>7)
  for(const p of g.players)if(p.catches===Math.max(...catches))assert.equal(p.bonus,3)
  advance(g,2.75)
  playCue(g,'betrayal');stage(g,'briefing')
  advance(g,1);stage(g,'briefing')
  frame(g,held);stage(g,'duel')
  assert.equal(g.phase,1)
  const winnings=bank(g)
  frame(g,free)
  frame(g,{guard:true});frame(g,{guard:true})
  for(const [i,p] of g.players.entries())assert.equal(p.tokens,winnings[i]-1)
  // Standing still loses. A retry restores tokens and health.
  for(let f=0;f<1200&&g.stage==='duel';f++)frame(g,free)
  stage(g,'fallen');assert.deepEqual(bank(g),winnings)
  advance(g,1.5);stage(g,'fallen')
  frame(g,held);stage(g,'duel')
  for(const p of g.players)assert.equal(p.hp,p.maxHp)
  for(const phase of [1,2]){
    assert.equal(g.phase,phase)
    assert.equal(g.enemies.length,phase===1?1:3)
    assert(g.enemies.every(e=>e.hp===e.maxHp))
    if(phase===2){
      const remaining=bank(g)
      for(let f=0;f<1200&&g.stage==='duel';f++)frame(g,free)
      stage(g,'fallen')
      advance(g,1.5);frame(g,held)
      stage(g,'duel');assert.equal(g.phase,2)
      assert.deepEqual(bank(g),remaining)
      assert(g.enemies.length===3&&g.enemies.every(e=>e.hp===e.maxHp))
    }
    // Move out of telegraphed volleys. Spend tokens on infused shots, then
    // use repeated full casts, allowing for normal mana and cooldown limits.
    for(let f=0;f<1800&&g.stage==='duel';f++){
      frame(g,(p,i)=>({x:Math.sign(Math.cos(f*.045))*(i?-1:1),cast:p.charge<1,special:p.charge>=1}))
    }
    assert.equal(g.stage,phase===1?'split':'gloves',JSON.stringify({phase,n,left:g.enemies.map(e=>e.hp),age:g.clock}))
    if(phase===1){
      stage(g,'split')
      if(n===1)advance(g,3.5)
      else g.skip()
      stage(g,'duel')
    }
  }
  stage(g,'gloves');assert.equal(g.bolts.length,0)
  assert(g.voice.includes('Lefty and Righty'))
  if(n===1)playCue(g,'gloves')
  else g.skip()
  stage(g,'boxingReady')
  const finalTokens=bank(g)
  advance(g,3,{cast:true,guard:true,special:true})
  stage(g,'boxingReady')
  advance(g,2,{left:true,right:true})
  stage(g,'boxing')
  assert.equal(g.punches,n*2)
  assert.deepEqual(bank(g),finalTokens)
  assert.equal(g.bolts.length,0)
  advance(g,g.punchLimit+1,{left:true,right:true})
  stage(g,'boxingMiss')
  frame(g,free)
  frame(g,(_,i)=>i?free:{leftTaps:4,rightTaps:5})
  stage(g,'boxing');assert.equal(g.punches,9)
  for(let i=0;i<90;i++){
    frame(g,(_,seat)=>seat===i%n?{left:i%2===0,right:i%2===1}:free,.12)
  }
  assert.equal(g.punches,99)
  stage(g,'boxing')
  frame(g,{left:true,right:true})
  stage(g,'knockout')
  assert.equal(g.punches,100)
  assert.equal(g.players.reduce((sum,p)=>sum+p.punches,0),100)
  assert.deepEqual(bank(g),finalTokens)
  advance(g,1.55)
  stage(g,'smoke');assert.equal(g.bolts.length,0)
  playCue(g,'smoke');stage(g,'escape')
  advance(g,4.85);stage(g,'trail')
  for(const [i,t] of g.traces.entries()){
    for(let f=0;f<120&&!t.found;f++)
      frame(g,(p,j)=>j===i%n?{x:t.x-p.x,y:p.z-t.z}:free)
    assert(t.found)
  }
  stage(g,'end')
  const resume=trial(party,true)
  stage(resume,'escape')
  resume.skip();stage(resume,'trail')
  const skip=trial(party)
  skip.skip();stage(skip,'ready')
}
console.log('Ember trials passed for solo and duo, including timing, tapping, rings, charged spells, both duel phases, the timed boxing round, escape and trail.')
