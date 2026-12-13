import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Web/*.js is bundled as ESM, but this project also runs on Node without
// automatic ESM detection. Import this pure module without the browser bundle.
const source=readFileSync(new URL('../Web/skyRace.js',import.meta.url))
const {skyRace}=await import('data:text/javascript;base64,'+source.toString('base64'))
const heroes=JSON.parse(readFileSync(new URL('../Web/magic.json',import.meta.url)))
const profile=(hero,learned=7)=>({spells:heroes[hero].spells,learned,level:1,maxHp:100,maxMana:100})

// A simple pilot samples the same state available to the player every 200ms.
// No skips, damage edits or automatic retries along either of these runs.
function pilot(r,p,i,drift){
  const cloud=r.clouds.find(c=>c.d>0&&c.d<p.speed*1.5)
  const incoming=r.bolts.find(b=>b.player===i&&(b.fire||b.warning>.35))
  let x=r.players.length===2?(i?2:-2):0,y=3
  if(r.phase!=='race'){x=r.target.x*.55;y=r.target.y}
  if(cloud&&Math.abs(cloud.x-x)<4&&Math.abs(y+1.5-cloud.y)<4)y=cloud.y<5.5?7.8:0
  // Climb or dive clear of the full three-lane dragon volley.
  if(incoming?.fire)y=incoming.aimY<5.5?8:0
  else if(incoming)x=incoming.aimX<0?4:-4
  const steer=Math.abs(x-p.x)>1.1?Math.sign(x-p.x):0
  return {x:steer,y:Math.abs(y-p.y)>.9?Math.sign(y-p.y):0,drift:drift&&steer*r.turn>.1,
    guard:true,cast:true}
}

function run(count,drift){
  const r=skyRace(count,2760,count===1?[profile(0)]:[profile(1),profile(2)])
  assert.equal(r.limit,150)
  const phases=[],strikes=new Set()
  let left=0,right=0,surges=0,hit=false,cloudInDuel=false,slowed=false
  for(let n=0;n<2500&&r.phase!=='won'&&r.phase!=='lost';n++){
    const stage=r.phase
    const inputs=r.players.map((p,i)=>pilot(r,p,i,drift))
    r.step(.2,inputs)
    assert.equal(r.path(0).x,0);assert.equal(r.path(0).y,0)
    assert.equal(r.path(80).z,-80)
    if(stage!==r.phase)phases.push([r.phase,r.time])
    if(r.phase==='race'){
      if(r.target.slow>0)slowed=true
      assert.equal(r.target.hp,r.target.maxHp)
    }
    if(r.phase==='aster')assert.equal(r.target.maxHp,1380*2)
    if(r.phase==='dragon')assert.equal(r.target.maxHp,11592)
    if(stage==='aster'&&r.clouds.some(c=>Math.abs(c.d)<5))cloudInDuel=true
    if(r.bolts.some(b=>b.warning>0))strikes.add(stage)
    left=Math.min(left,r.turn);right=Math.max(right,r.turn)
    for(const p of r.players){
      assert(Math.abs(p.x)<10&&p.y>=0&&p.y<=8)
      assert(p.hp>=0&&p.hp<=100)
      assert(p.mana>=0&&p.mana<=p.maxMana)
      if(p.turbo)surges++
      if(p.hit)hit=true
    }
  }
  assert(left<-.65&&right>.65)
  assert.equal(drift,surges>0)
  assert(hit)
  assert(slowed)
  assert.deepEqual(phases.map(a=>a[0]),['aster','dragon','won'])
  assert(phases[0][1]>0&&phases[0][1]<150)
  assert.deepEqual([...strikes],['race','aster','dragon'])
  assert(cloudInDuel)
  const end=JSON.stringify(r)
  r.step(1)
  assert.equal(JSON.stringify(r),end)
  console.log(count+'P '+(drift?'drifting':'standard')+' '+phases.map(([phase,t])=>phase+' '+t.toFixed(1)+'s').join(', '))
}
run(1,false)
run(2,true)

for(const count of [1,2]){
  // No throttle input is needed by any seat, but riding the rail still
  // costs enough speed to lose the chase.
  const r=skyRace(count)
  r.step(1)
  assert(r.players.every(p=>p.speed>43))
  assert(r.gap<r.startGap)
  const rail=r.players.map(()=>({x:-1,y:1,guard:true}))
  for(let i=0;i<750&&r.phase==='race';i++)r.step(.2,rail)
  assert.equal(r.phase,'lost')
  assert.equal(r.time,150)
  assert.equal(r.reason,'timeout')
}

{
  // A frame crossing the deadline cannot lend extra flight time. The rider
  // can catch a tiny lead, but cannot close 5 cm in the final millisecond.
  for(const gap of [.001,.05]){
    const r=skyRace()
    r.time=149.999;r.gap=gap;r.players[0].speed=46
    r.step(.05)
    assert.equal(r.time,150)
    assert.equal(r.phase,gap===.001?'aster':'lost')
    if(r.phase==='lost')assert.equal(r.reason,'timeout')
  }
}

{
  // Compare identical courses. Only a connected projectile may narrow the gap,
  // and only for its duration. Chasing never depletes the duel's health bar.
  for(const hit of [true,false]){
    const shot=skyRace(),control=skyRace()
    if(!hit)shot.players[0].x=control.players[0].x=-9
    const step=(dt,cast=false)=>{
      shot.step(dt,[{cast}]);control.step(dt)
      assert.equal(shot.target.hp,shot.target.maxHp)
    }
    step(.02,true)
    assert.equal(shot.shots[0].kind,'bolt')
    assert.equal(shot.shots[0].tracking,hit)
    assert.equal(shot.gap,control.gap)
    assert.equal(shot.target.slow,0)
    for(let i=0;i<100&&shot.shots.length;i++)step(.02)
    assert.equal(shot.shots.length,0)
    assert.equal(shot.target.slow>0,hit)
    assert.equal(shot.target.penalty>0,hit)
    step(.1)
    if(hit)assert(shot.gap<control.gap)
    else assert.equal(shot.gap,control.gap)
    step(shot.target.slow+.1)
    assert.equal(shot.target.slow,0)
    const gain=control.gap-shot.gap
    step(.4)
    assert(Math.abs(control.gap-shot.gap-gain)<1e-8)
  }
}

{
  // A full Adventure spellbook keeps the wizard's own abilities in the air.
  // Defensive and party spells should benefit the rider without hitting Aster.
  for(const [id,hero] of heroes.entries())for(const [slot,spell] of hero.spells.entries()){
    const r=skyRace(1,2760,[profile(id,1023)]),p=r.players[0]
    p.hp=40;p.regen=2
    r.step(1/60,[{slot}])
    assert.equal(p.cds[slot],spell.cooldown,spell.name)
    assert(p.mana<p.maxMana)
    if(spell.kind==='ward')assert.equal(p.shield,spell.power)
    else if(spell.kind==='heal'||spell.kind==='sanctuary')assert(p.hp>40)
    else if(spell.kind==='haste')assert(p.haste>0)
    else if(spell.kind==='sentry'){
      assert.equal(r.shots.length,0)
      assert.equal(p.sentry.ammo,100)
      r.clouds.length=0
      r.step(.96)
      assert.equal(r.target.penalty,5)
      assert.equal(r.target.hp,r.target.maxHp)
      continue
    }
    else{
      assert.equal(r.shots[0].kind,spell.kind)
      r.step(.9)
      assert(r.target.slow>0,spell.name)
      assert.equal(r.target.hp,r.target.maxHp)
      continue
    }
    assert.equal(r.shots.length,0,spell.name)
    assert.equal(r.target.slow,0)
  }
}

{
  // Sample one millisecond before and exactly at every launch and impact
  // in clear air. Starting outside the rider's lock must make no difference.
  for(const locked of [true,false]){
    const r=skyRace(1,11592,[profile(2,1023)])
    r.phase='dragon'
    const p=r.players[0],gun=p.sentry
    p.hp=p.maxHp=2000
    if(!locked)p.x=-9
    r.step(.013,[{slot:8}])
    assert.equal(p.locked,locked)
    assert.equal(r.shots.length,0)
    assert.equal(gun.ammo,100)
    const loss=()=>r.target.maxHp-r.target.hp
    for(let n=1;n<=100;n++){
      r.clouds.length=0
      r.step(n===1?.786:.049)
      assert.equal(gun.ammo,101-n)
      // The base cooldown has expired by now. A recast must be free
      // and must not replenish the remaining seeds.
      r.step(.001,n===79?[{slot:8}]:[])
      if(n===79)assert(p.mana===p.maxMana&&p.cds[8]===0)
      assert.equal(gun.ammo,100-n)
      assert(Math.abs(gun.shotTime-(.8+.2*(n-1)))<1e-7)
      assert(gun.flight>0&&gun.active)
      r.step(.149)
      assert.equal(loss(),30*(n-1))
      r.step(.001)
      assert.equal(loss(),30*n)
      assert.equal(gun.active,n<100)
    }
    r.step(.6)
    assert.equal(loss(),3000)
    r.step(.01,[{slot:8}])
    assert(gun.active&&gun.ammo===100)
  }
}

{
  // A cloud interrupts fire, then both riders resume separately. A seed
  // fired during the chase must not hit Aster after the transition.
  const r=skyRace(2,2760,[profile(2,1023),profile(2,1023)])
  const [p,q]=r.players
  r.step(.799,[{slot:8},{slot:8}])
  r.clouds.push({x:0,y:3.5,d:40,r:18})
  r.step(.24)
  assert.equal(p.sentry.ammo,100)
  assert.equal(q.sentry.ammo,100)
  r.clouds.length=0
  r.step(.01)
  assert.equal(p.sentry.ammo,99)
  assert.equal(q.sentry.ammo,99)
  r.gap=.001;p.speed=q.speed=46;q.hp=0
  r.step(.01)
  assert.equal(r.phase,'aster')
  assert.equal(p.sentry.ammo,99)
  assert.equal(p.sentry.flight,0)
  assert(!q.sentry.active&&q.hp>0)
  r.step(.18)
  assert.equal(r.target.hp,2760)
  r.target.hp=30
  r.step(.18)
  assert.equal(r.phase,'dragon')
  assert.equal(p.sentry.ammo,98)
  assert.equal(r.target.hp,r.target.maxHp)
  p.hp=q.hp=0;r.step(.01)
  assert(!p.sentry.active)
}

{
  // Each wizard can cycle over gaps in their own spellbook. Exercise a chest
  // spell and a locked number key on the same tick, then check cooldowns.
  const r=skyRace(2,2760,[profile(0,7|1<<9),profile(3,7|1<<7)])
  const [one,two]=r.players
  r.step(.2,[{cycle:1},{cycle:-1}])
  assert.deepEqual([one.selected,two.selected],[9,7])
  r.step(.02,[{special:true},{slot:9}])
  assert.deepEqual(r.shots.map(s=>[s.player,s.slot,s.kind]),[[0,9,'storm']])
  assert(one.mana<one.maxMana&&one.cds[9]>0)
  assert.equal(two.mana,two.maxMana)
  assert.equal(two.cds[9],0)
  const cooldown=one.cds[9]
  r.step(.2,[{special:true},{slot:7}])
  assert(one.cds[9]<cooldown)
  assert(two.cds[7]>0)
  assert.deepEqual(r.shots.map(s=>s.kind).sort(),['chain','storm'])
}

{
  // Tunneling check, and a ward only protects the rider that cast it.
  const r=skyRace(2)
  r.clouds.push({x:0,y:3.5,r:3,d:4})
  r.step(.25,[{guard:true},{}])
  assert.equal(r.players[0].hp,100)
  assert(r.players[1].hp<100)
  r.players[1].hp=0;r.gap=.001;r.players[0].speed=46
  r.step(.05)
  assert.equal(r.phase,'aster')
  assert.equal(r.target.slow,0)
  assert(r.players[1].hp>0)
  r.players[0].hp=r.players[1].hp=0
  r.step(.02)
  assert.equal(r.reason,'fallen')
}

{
  // The deadline applies only to catching Aster. A late catch still permits
  // a full aerial duel and a spell fired outside the lock doesn't damage him.
  const r=skyRace(1,500)
  r.gap=.01;r.players[0].speed=46;r.time=149.9
  r.step(.05)
  assert.equal(r.phase,'aster')
  r.players[0].x=-9*Math.sign(r.target.x)
  r.step(.5,[{cast:true}])
  assert.equal(r.phase,'aster')
  assert(r.time>150)
  assert.equal(r.target.hp,500)
  r.players[0].x=r.target.x
  r.players[0].y=r.target.y
  r.step(.75,[{cast:true}])
  assert(r.target.hp<500)
  assert.equal(r.target.slow,0)
}
console.log('Stormflight solo and co-op, chase deadline, mounted spells, slowing, shields, revival and aerial bosses passed.')
