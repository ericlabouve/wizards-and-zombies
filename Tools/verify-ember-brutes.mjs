import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../Web/embersTrial.js',import.meta.url))
const {trial}=await import('data:text/javascript;base64,'+source.toString('base64'))
const frame=(g,action={})=>g.step(.05,g.players.map(()=>action))
function duel(phase,n){
  const g=trial(Array.from({length:n},()=>({level:3,maxHp:5000})),false,()=>.5)
  g.phase=phase;g.enter('duel')
  return g
}

for(const phase of [1,2])for(const n of [1,2]){
  const g=duel(phase,n)
  // Half health activates the broad volley in phase one. Neither extra
  // projectiles nor a partner should accelerate Aster's own summons.
  g.boss.hp=g.boss.maxHp*.4
  let counted=0,casts=0
  const summons=new Set(),ranges=g.enemies.map(()=>({x:[],z:[]}))
  for(let f=0;f<700&&casts<7;f++){
    const wind=g.boss.wind
    frame(g)
    if(wind&&!g.boss.wind)casts++
    g.enemies.forEach((e,i)=>{ranges[i].x.push(e.x);ranges[i].z.push(e.z)})
    for(const b of g.brutes)if(b.common)summons.add(b.source)
    if(g.brutes.some(b=>!b.common&&b.age<=.05)){
      counted++
      assert.equal(casts,3*counted)
      assert(g.boss.puff&&g.events.includes('thunder'))
    }
    assert.equal(casts,g.volleys)
    assert(g.brutes.length<=(phase===1?2:4))
    assert.equal(new Set(g.brutes.map(b=>b.slot)).size,g.brutes.length)
    g.events.length=0
  }
  assert.equal(counted,2)
  assert.equal(summons.size,phase===1?0:2)
  for(const axes of ranges)for(const a of [axes.x,axes.z])assert(Math.max(...a)-Math.min(...a)>5)
  if(phase===2)assert(g.age<17&&g.enemies.every(e=>e.casts>=6))
  assert(g.brutes.some(b=>b.hp))
  for(const e of g.enemies)e.hp=0
  frame(g)
  assert.equal(g.stage,phase===1?'split':'gloves')
  assert.equal(g.brutes.length,0)
}

function encounter(){
  const g=duel(1,1)
  for(let f=0;f<200&&!g.brutes.length;f++)frame(g)
  assert.equal(g.brutes.length,1)
  // Isolate the brute once summoned.
  g.bolts.length=0;g.boss.wait=100
  return g
}
for(const strategy of ['still','dodge','ward','charge']){
  const g=encounter(),b=g.brutes[0],p=g.players[0]
  const hp=p.hp
  p.tokens=1
  for(let f=0;f<140&&!b.wind;f++)frame(g,strategy==='charge'?{cast:true}:{})
  assert(b.wind&&b.z>1)
  const center=[b.slamX,b.slamZ]
  const input={x:strategy==='dodge'?1:0,guard:strategy==='ward',cast:strategy==='charge'}
  for(let f=0;f<20;f++)frame(g,input)
  assert.deepEqual([b.slamX,b.slamZ],center)
  assert(b.swing>0)
  assert.equal(hp-p.hp,strategy==='still'?14:strategy==='charge'?28:0)
}
{
  const g=encounter(),b=g.brutes[0],p=g.players[0]
  for(let i=0;i<45;i++)frame(g,{cast:true})
  frame(g,{aim:Math.atan2(b.x-p.x,p.z-b.z)})
  for(let i=0;i<20;i++)frame(g)
  assert.equal(b.hp,0)
  assert(!g.brutes.length)
}
{
  const g=encounter()
  g.players[0].hp=0
  frame(g)
  assert.equal(g.stage,'fallen')
  assert(!g.brutes.length)
  for(let i=0;i<30;i++)frame(g)
  frame(g,{cast:true})
  assert.equal(g.stage,'duel')
  assert.equal(g.volleys,0)
}
console.log('Brute cadence, target selection, melee, dodge, ward, defeat, cleanup and retry passed.')
