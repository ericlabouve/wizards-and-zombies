// Starling College's three measures. All times are simulation seconds.
export const memories=['Crown of Comets','Bloom of Glass','The Hollow Sun']
export const cues=[
  ['plea',5.2,'Wait! Spare my life. One last contest, by the old college rules.'],
  ['terms',6.3,'A wizard’s pipe. Hold the spell longer than I do, then let go before it turns on you.'],
  ['college',5.9,'I found it under the rowan at Starling College. My golden years.'],
  ['spark',5.2,'One puff, and I could see the shape of every spell.'],
  ['comets',4.5,'First came the Crown of Comets.'],
  ['bloom',4.5,'Then the Bloom of Glass.'],
  ['eclipse',5.1,'And the one they expelled me for. The Hollow Sun.'],
  ['betrayal',5.6,'You won. I promised you a contest. I never promised to fight fair.'],
  ['gloves',6.8,'I may be out of magic. But let me introduce you to Lefty and Righty!'],
  ['smoke',6.4,'You can’t catch smoke. I’ll see you beyond the veil.']
]
export const instructions=[
  'Hold until my flame goes out. Then release!',
  'Ten seconds. Tap faster than me. Beat twenty puffs!',
  'Move through the smoke rings. Catch eight to beat me!'
]
export const splitLine='One soul. Three bodies!'
export const fightLine='Hold to charge. Release to fire. I’ll strike while you draw!'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const punchGoal=100
const drawWindow=.85, tapSeconds=10, ringSeconds=18
const press=(a,p)=>a?.presses||Number(!!a?.cast&&!p.held)
const lane=(count,i)=>count===1?0:i?3.65:-3.65
export const spread=p=>.36+p.time*.124
export function trial(profiles,epilogue=false,random=Math.random){
  const players=profiles.map(({maxHp,maxMana=maxHp,level,learned,attack=1+.5*Math.floor((level-1)/2)})=>({
    x:0,z:0,moving:0,hp:maxHp,maxHp,mana:maxMana,maxMana,level,learned,attack,tokens:0,time:0,draw:0,
    released:false,held:false,bonus:0,cool:0,guard:0,ward:0,hit:0,shots:0,banked:0,
    taps:0,catches:0,catchFlash:0,puff:0,charge:0,target:0,next:0,burst:0
  }))
  const health=players.length===2?6400:4100
  const enemy=(x,maxHp)=>({x,z:-3.4,hp:maxHp,maxHp,hit:0,wind:0,aim:[],puff:0,charge:0,taps:0,catches:0,wait:0})
  const boss=enemy(0,health),enemies=[boss],bolts=[],rings=[]
  const traces=[{x:-4,z:.9},{x:3.9,z:-1},{x:-.5,z:-4}]
  const game={players,boss,enemies,brutes:[],volleys:0,bolts,rings,traces,round:0,phase:1,age:0,clock:0,stage:'',limit:0,delay:0,reason:'',cue:null,
    step,skip,enter,gap:1,events:[],punches:0,punchLimit:players.length===2?15:20,
    get voice(){
      if(this.stage==='ready')return instructions[this.round]
      if(this.stage==='split')return splitLine
      if(this.stage==='briefing')return fightLine
      return this.cue?.[2]
    }}
  let spawned=0,pattern=[]
  function positionEnemies(){
    enemies.length=1
    Object.assign(boss,enemy(0,health))
    if(game.phase===2)for(const x of [-4,4])enemies.push(enemy(x,Math.round(health*.35)))
    enemies.forEach((e,i)=>e.wait=1.25+i*.95)
  }
  function enter(stage){
    game.brutes.length=0;game.volleys=0
    for(const p of players)p.bruteTarget=null
    game.age=0;game.stage=stage;game.cue=cues.find(c=>c[0]===stage)
    if(stage==='ready'){
      game.reason='';game.limit=[drawWindow,tapSeconds,ringSeconds][game.round]
      boss.taps=boss.catches=boss.puff=0
      for(const p of players){
        p.released=p.ready=false
        p.taps=p.catches=p.puff=p.catchFlash=p.draw=p.bonus=0
      }
    }
    if(stage==='draw'){
      game.delay=1.75+random()*1.55
      game.events.push('gather')
    }
    if(stage==='taps'){
      for(const p of players){p.taps=1;p.puff=1}
      game.events.push('puff')
    }
    if(stage==='inhale'){
      for(const [i,p] of players.entries()){
        p.x=lane(players.length,i);p.z=3.6;p.moving=0
      }
      game.events.push('gather')
    }
    if(stage==='rings'){
      spawned=0;rings.length=0
      // Mirrored versions are chosen per run. Both seats see the same sequence,
      // with at least one second to reach each new gate at full steering speed.
      const dir=random()<.5?-1:1
      pattern=[0,1,0,-1,0,1,-1,1,0,-1,1,0,-1,0,1,-1].map(n=>dir*n*2.46)
      for(const p of players)p.puff=1
      game.events.push('puff')
    }
    if(stage==='reward'||stage==='miss'){
      rings.length=0
      if(stage==='reward'){
        for(const p of players){p.tokens+=p.bonus;p.banked=p.tokens}
        game.events.push('gate')
      }else game.events.push('hurt')
    }
    if(['briefing','duel','trail','split'].includes(stage)){
      bolts.length=0
      game.gap=stage==='trail'||stage==='briefing'?1:0
      if(stage==='split'){
        game.phase=2;game.events.push('split')
        for(const p of players)p.banked=p.tokens
      }
      positionEnemies()
      for(const [i,p] of players.entries()){
        Object.assign(p,{x:(i-(players.length-1)*.5)*2.3,z:3.6,hp:p.maxHp,mana:p.maxMana,cool:0,guard:0,ward:0,hit:0,
          moving:0,shots:0,next:0,burst:0,charge:0,puff:0,target:0})
      }
    }
    if(stage==='gloves'||stage==='boxingReady'||stage==='boxing'){
      game.punches=0
      Object.assign(boss,{x:0,z:0,hit:0,punch:0,hand:1,target:0,wait:1.1})
      for(const [i,p] of players.entries()){
        Object.assign(p,{x:players.length===1?0:i?.57:-.57,z:players.length===1?.95:.79,
          hp:p.maxHp,moving:0,hit:0,punches:0,punch:0,leftTime:0,rightTime:0,hand:0})
      }
      if(stage==='boxing')game.events.push('bell')
    }
    if(stage==='knockout')game.events.push('knockout')
    if(stage==='boxingMiss')game.events.push('bell')
    if(stage==='smoke'||stage==='gloves'||stage==='fallen'){
      bolts.length=0
      for(const e of enemies){e.wind=e.charge=e.puff=0;e.aim=[]}
      for(const p of players){p.charge=p.burst=p.guard=p.puff=0}
    }
  }
  function skip(){
    if(game.stage==='gloves')enter('boxingReady')
    else if(game.cue)enter(game.stage==='smoke'?'escape':game.stage==='betrayal'?'briefing':'ready')
    else if(game.stage==='split')enter('duel')
    else if(game.stage==='escape')enter('trail')
  }
  function miss(reason){game.reason=reason;enter('miss')}
  function award(key){
    const best=Math.max(...players.map(p=>p[key]))
    if(best<=boss[key]){
      miss((best===boss[key]?'Tie':'Aster wins')+' · '+best+' to '+boss[key])
      return
    }
    // A dead heat between partners is a shared win.
    for(const p of players)p.bonus=p[key]===best?3:0
    enter('reward')
  }
  function contest(dt,input){
    const {stage,age,delay,limit}=game
    if(stage==='miss'){
      if(age>1.65&&input.every(a=>!a.cast))enter('ready')
      return
    }
    if(stage==='ready'){
      // Only the hold contest requires simultaneous input. A tap on
      // either seat readies that player until their partner joins.
      players.forEach((p,i)=>{
        const a=input[i]
        if(game.round===0)p.ready=!!a?.cast
        else if(press(a,p))p.ready=true
      })
      if(players.every(p=>p.ready))enter(['draw','taps','inhale'][game.round])
      return
    }
    if(stage==='reward'){
      if(age>2.65){
        if(game.round===2)enter('betrayal')
        else{game.round++;enter('ready')}
      }
      return
    }
    if(stage==='taps'){
      const pace=Math.floor(Math.min(age,tapSeconds)*2)
      if(pace>boss.taps){boss.taps=pace;boss.puff=1}
      if(age>=tapSeconds)return award('taps')
      players.forEach((p,i)=>{
        const count=press(input[i],p)
        if(!count)return
        p.taps+=count;p.puff=1;game.events.push('puff')
      })
      return
    }
    if(stage==='inhale'){
      if(age>=1.35)enter('rings')
      return
    }
    if(stage==='rings'){
      while(spawned<pattern.length&&age>=spawned){
        for(let i=0;i<players.length;i++){
          rings.push({seat:i,x:lane(players.length,i)+pattern[spawned],z:-6.4,start:spawned})
        }
        spawned++
      }
      players.forEach((p,i)=>{
        const center=lane(players.length,i),x=clamp(input[i]?.x||0,-1,1)
        p.x=clamp(p.x+x*dt*7.2,center-3.1,center+3.1)
        p.moving=Math.abs(x)
      })
      boss.catches=Math.min(7,Math.floor(age/2.35))
      for(let i=rings.length-1;i>=0;i--){
        const r=rings[i],p=players[r.seat]
        r.z=-6.4+5*(age-r.start)
        if(Math.abs(p.z-r.z)<.68&&Math.abs(p.x-r.x)<.9){
          p.catches++;p.catchFlash=1;game.events.push('catch')
          game.onCatch?.(r.seat)
          rings.splice(i,1)
        }else if(r.z>p.z+.68)rings.splice(i,1)
      }
      if(age>=ringSeconds)award('catches')
      return
    }
    if(age>=delay&&age-dt<delay)game.events.push('round')
    for(const [i,p] of players.entries()){
      if(p.released)continue
      p.draw=age
      const who=players.length>1?'P'+(i+1)+' · ':''
      if(age>delay+limit)return miss(who+'Too late · release sooner')
      if(!input[i]?.cast){
        if(age<=delay)return miss(who+'Too early · wait for the flame to go out')
        p.released=true
        p.bonus=age-delay<.24?3:age-delay<.46?2:1
      }
    }
    if(players.every(p=>p.released)){
      for(const p of players)p.time+=p.draw
      enter('reward')
    }
  }
  function move(p,input,dt){
    const x=input?.x||0,z=-(input?.y||0),n=Math.hypot(x,z)
    const v=dt*5*(1-.72*p.charge)/Math.max(1,n)
    p.x=clamp(p.x+v*x,-6.7,6.7)
    p.z=clamp(p.z+v*z,game.stage==='trail'?-5:-1,5)
    p.moving=Math.min(1,n)
  }
  function fire(from,owner,tx,tz,velocity,power,charge,spell=-1){
    const dx=tx-from.x,dz=tz-from.z,len=Math.hypot(dx,dz)||1
    bolts.push({x:from.x,z:from.z,vx:velocity*dx/len,vz:velocity*dz/len,owner,power,charge,spell,life:2.3})
  }
  function path(i,t){
    if(game.phase===1)return 3.7*Math.sin(t*.68)+.89*Math.sin(t*1.17)
    return [0,-4,4][i]+1.24*Math.sin(t*(.78+i*.08)+i*2)
  }
  function exhale(p,i,infuse){
    const target=p.bruteTarget||enemies[p.target],q=p.charge
    const kind=infuse&&p.tokens?p.next:-1
    const speed=kind===2?10:14
    const travel=Math.hypot(target.x-p.x,target.z-p.z)/speed
    const drift=(random()*2-1)*spread(p)*travel*1.85
    const x=(p.bruteTarget?target.x:path(p.target,game.age+travel))+drift
    const damage=(32+280*q*q)*p.attack
    const shoot=(offset,scale,from=p)=>fire(from,i,x+offset,target.z,speed,Math.round(damage*scale),q,kind)
    if(kind>=0){
      p.tokens--;p.burst=1.38;p.next=(kind+1)%memories.length
      if(kind===0){
        for(const offset of [-.8,0,.8])shoot(offset*.42,.58,{x:p.x+offset,z:p.z})
      }else if(kind===1){
        for(let f=-4;f<=4;f++)shoot(f*.89,.76)
      }else shoot(0,1.85)
    }else shoot(0,1)
    p.mana-=3;p.cool=.39;p.shots++;p.puff=1;p.charge=0
    game.events.push('cast'+i)
  }
  function wizard(p,i,a,dt){
    if(!p.hp)return
    p.mana=Math.min(p.maxMana,p.mana+5*dt)
    for(const k of ['guard','ward','cool','hit','burst'])p[k]=Math.max(0,p[k]-dt)
    const held=!!a?.cast
    if(a?.guard&&!held&&!p.charge&&p.tokens&&p.ward===0){
      p.guard=1.65;p.ward=3.2;p.tokens--;game.events.push('gather')
    }
    if(!p.cool&&p.mana>=3&&(held||a?.presses))p.charge=Math.min(1,p.charge+dt*.5)
    move(p,a,dt)
    let distance=Infinity
    enemies.forEach((e,k)=>{
      const d=Math.hypot(p.x-e.x,p.z-e.z)
      if(e.hp&&d<distance){p.target=k;distance=d}
    })
    p.bruteTarget=null
    for(const b of game.brutes){
      const d=Math.hypot(p.x-b.x,p.z-b.z)
      if(b.hp&&b.age>=.42&&d<distance){p.bruteTarget=b;distance=d}
    }
    if(!held&&p.charge>0)exhale(p,i,a?.special)
  }
  function hostile(e,i,dt){
    if(!e.hp)return
    e.x=path(i,game.age)
    e.hit=Math.max(0,e.hit-dt)
    e.wait-=dt
    if(e.wait<=0&&!e.wind){
      const targets=players.filter(p=>p.hp)
      if(!targets.length)return
      const chosen=game.phase===1?targets:[targets[i%targets.length]]
      e.aim=chosen.map(p=>({x:p.x,z:p.z}))
      e.wind=game.phase===1?.92:1.06;game.events.push('gather')
    }else if(e.wind){
      e.wind=Math.max(0,e.wind-dt)
      e.charge=1-e.wind/(game.phase===1?.92:1.06)
      if(!e.wind){
        const volley=game.phase===1&&e.hp<e.maxHp*.5
        for(const a of e.aim){
          fire(e,-1,a.x,a.z,9,22,1)
          if(volley)for(const side of [-1,1])fire(e,-1,a.x+side*1.75,a.z,8,14,.65)
        }
        // Count completed casts by Aster only. Multiple projectiles,
        // extra targets and the two echoes never accelerate the cadence.
        if(i===0&&++game.volleys%3===0)summonBrute()
        e.puff=1;e.charge=0;game.events.push('thunder')
        e.wait=game.phase===2?2.43:volley?1.12:1.47
      }
    }
  }
  function summonBrute(){
    const slot=(game.volleys/3)%2
    const x=slot?-4.7:4.7,z=-1.65
    game.brutes.push({x,z,slot,hp:165,maxHp:165,age:0,yaw:0,wind:0,swing:0,hit:0,
      moving:0,death:0,slamX:x,slamZ:z,radius:1.2})
    game.events.push('gate')
  }
  function hurt(p,power){
    if(p.guard||p.hit)return
    p.hp=Math.max(0,p.hp-Math.round(power*(1+p.charge)))
    p.hit=.38;game.events.push('hurt')
  }
  function brute(b,dt){
    b.hit=Math.max(0,b.hit-dt)
    b.age+=dt
    // Timed summons permit kiting and bound the pool to two giants.
    if(b.age>=11)b.hp=0
    if(!b.hp){b.death+=dt;return}
    if(b.age<.9)return
    b.moving=0
    if(b.wind){
      b.wind=Math.max(0,b.wind-dt)
      if(!b.wind){
        b.swing=.68;game.events.push('contact')
        for(const p of players){
          if(p.hp&&Math.hypot(p.x-b.slamX,p.z-b.slamZ)<=b.radius)hurt(p,14)
        }
      }
      return
    }
    if(b.swing){b.swing=Math.max(0,b.swing-dt);return}
    let distance=Infinity,target
    for(const p of players){
      const d=Math.hypot(b.x-p.x,b.z-p.z)
      if(p.hp&&d<distance){distance=d;target=p}
    }
    if(!target)return
    b.yaw=Math.atan2(target.x-b.x,target.z-b.z)
    if(distance<=1.46){
      // Commit to a fixed point before winding up so a sidestep works.
      b.slamX=target.x;b.slamZ=target.z;b.wind=.82
    }else{
      b.moving=1
      b.x+=Math.sin(b.yaw)*1.55*dt;b.z+=Math.cos(b.yaw)*1.55*dt
    }
  }
  function collide(b,dt){
    const vx=b.vx*dt,vz=b.vz*dt
    // Test the swept path so smoke cannot jump through a target between frames.
    function intersects(p,r){
      const t=clamp(((p.x-b.x)*vx+(p.z-b.z)*vz)/(vx*vx+vz*vz||1),0,1)
      return Math.hypot(p.x-b.x-t*vx,p.z-b.z-t*vz)<r
    }
    if(b.owner>=0){
      for(const e of game.brutes){
        if(!e.hp||e.age<.42||!intersects(e,b.spell===2?1.68:.86+.32*b.charge))continue
        e.hp=Math.max(0,e.hp-b.power);e.hit=.16;b.life=0
        game.events.push(e.hp?'contact':'fall')
        return
      }
      for(const e of enemies){
        if(!e.hp||!intersects(e,b.spell===2?1.52:.66+.32*b.charge))continue
        e.hp=Math.max(0,e.hp-b.power);e.hit=.16;b.life=0;break
      }
    }else{
      for(const p of players)if(p.hp&&intersects(p,p.guard?.98:.54)){
        hurt(p,b.power)
        b.life=0;break
      }
    }
    b.x+=vx;b.z+=vz;b.life-=dt
  }
  function duel(dt,input){
    enemies.forEach((e,i)=>hostile(e,i,dt))
    for(let i=game.brutes.length-1;i>=0;i--){
      const b=game.brutes[i]
      brute(b,dt)
      if(b.death>=.55)game.brutes.splice(i,1)
    }
    players.forEach((p,i)=>wizard(p,i,input[i],dt))
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i]
      collide(b,dt)
      if(b.life<=0||Math.abs(b.x)>10||Math.abs(b.z)>9)bolts.splice(i,1)
    }
    if(enemies.every(e=>!e.hp)){
      if(game.phase===1)enter('split')
      else{game.events.push('boom');enter('gloves')}
    }else if(!players.some(p=>p.hp)){
      for(const p of players)p.tokens=p.banked
      enter('fallen')
    }
  }
  // A trigger pull counts once, even if the button stays held. A keyboard
  // tap can fit between two animation frames, so keep its buffered count.
  function boxing(dt,input){
    const {age,stage}=game
    boss.hit=Math.max(0,boss.hit-dt)
    boss.punch=Math.max(0,boss.punch-dt)
    for(const p of players){
      for(const key of ['punch','leftTime','rightTime','hit'])p[key]=Math.max(0,p[key]-dt)
    }
    if(stage==='knockout'){
      if(age>=1.45)enter('smoke')
      return
    }
    if(stage==='boxingMiss'&&age<1)return
    if(stage==='boxing'){
      if(age>=game.punchLimit)return enter('boxingMiss')
      // Aster's counters punctuate the timed bout. Only the clock can
      // end this round early, so previous health cannot cost a retry.
      boss.wait-=dt
      if(boss.wait<=0){
        boss.hand*=-1;boss.punch=.2;boss.wait=.84
        boss.target=boss.hand===1?0:players.length-1
        players[boss.target].hit=.16
      }
    }
    for(const [i,p] of players.entries()){
      const a=input[i]
      for(const key of ['left','right']){
        const count=a?.[key+'Taps']??Number(!!a?.[key]&&!p[key+'Held'])
        if(!count)continue
        if(game.stage!=='boxing')enter('boxing')
        const landed=Math.min(count,punchGoal-game.punches)
        game.punches+=landed;p.punches+=landed
        p.hand=key==='left'?-1:1;p.punch=p[key+'Time']=.2
        boss.hit=.16
        game.events.push(key==='left'?'jab':'hook')
        if(game.punches===punchGoal)return enter('knockout')
      }
    }
  }
  function step(dt,input=[]){
    game.age+=dt;game.clock+=dt
    const {stage,age,cue}=game
    for(const p of players){
      p.catchFlash=Math.max(0,p.catchFlash-dt*2.6)
      p.puff=Math.max(0,p.puff-dt*4)
    }
    for(const e of enemies)e.puff=Math.max(0,e.puff-dt*4)
    if(cue){
      if(age>=cue[1]){
        if(stage==='gloves'||stage==='betrayal'||stage==='smoke'||stage==='eclipse')skip()
        else enter(cues[cues.indexOf(cue)+1][0])
      }
    }else if(stage==='duel')duel(dt,input)
    else if(stage==='boxingReady'||stage==='boxing'||stage==='boxingMiss'||stage==='knockout')boxing(dt,input)
    else if(stage==='split'){
      if(age>=3.4)enter('duel')
    }else if(stage==='briefing'||stage==='fallen'){
      if((stage==='briefing'||age>1.4)&&players.some((p,i)=>press(input[i],p)))enter('duel')
    }else if(stage==='escape'){
      if(age>=4.8)enter('trail')
    }else if(stage==='trail'){
      for(const [i,p] of players.entries()){
        move(p,input[i],dt)
        for(const t of traces)if(!t.found&&Math.hypot(p.x-t.x,p.z-t.z)<1.15){
          t.found=true;game.events.push('gate')
        }
      }
      if(traces.every(t=>t.found))enter('end')
    }else if(stage!=='end')contest(dt,input)
    players.forEach((p,i)=>{
      p.held=!!input[i]?.cast
      p.leftHeld=!!input[i]?.left;p.rightHeld=!!input[i]?.right
    })
  }
  enter(epilogue?'escape':'plea')
  return game
}
