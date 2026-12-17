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
  'Ten seconds. Tap faster than me. Beat sixty puffs!',
  'Stay inside my smoke tunnel. The turns get faster!'
]
export const splitLine='One soul. Three bodies!'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const punchGoal=300
const punchInterval=.42
const drawWindow=.85, tapSeconds=10, tunnelSeconds=18
export const tunnelGoal=16, tunnelRadius=1.12
// Distance remaining down the tunnel becomes a preview of upcoming bends.
// The final lateral speed stays below the 7.2 m/s steering speed.
export function tunnelOffset(seconds,dir){
  const t=clamp(seconds,0,tunnelSeconds)
  return dir*2.25*Math.sin(t*(.78+.055*t))
}
// An explicit zero is a held-input refresh, including after a network
// timeout. Only devices without a tap counter need edge detection.
const press=(a,p)=>a?.presses??Number(!!a?.cast&&!p.held)
// Fit up to four equally playable lanes on the same shelf. Scale travel,
// steering and catch tolerance together so crossing time stays constant.
export const laneScale=count=>Math.min(1,2/count)
export const lane=(count,i)=>(i-(count-1)*.5)*7.3*laneScale(count)
export function trialRandom(seed=0x9e3779b9){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
}
export const spread=p=>.36+p.time*.124
export function trial(profiles,epilogue=false,random=Math.random){
  const players=profiles.map(({maxHp,maxMana=maxHp,level,learned,attack=1+.5*Math.floor((level-1)/2)})=>({
    x:0,z:0,moving:0,hp:maxHp,maxHp,mana:maxMana,maxMana,level,learned,attack,tokens:0,time:0,draw:0,
    released:false,held:false,bonus:0,cool:0,guard:0,ward:0,hit:0,shots:0,banked:0,
    taps:0,insideTime:0,inside:false,catchFlash:0,aim:0,puff:0,charge:0,target:0,next:0,burst:0
  }))
  const health=4100+2300*(players.length-1),scale=laneScale(players.length)
  const enemy=(x,maxHp)=>({x,z:-3.4,hp:maxHp,maxHp,hit:0,wind:0,aim:[],puff:0,charge:0,taps:0,wait:0,casts:0,moving:0})
  const boss=enemy(0,health),enemies=[boss],bolts=[]
  const traces=[{x:-4,z:.9},{x:3.9,z:-1},{x:-.5,z:-4}]
  const game={players,boss,enemies,brutes:[],volleys:0,bolts,tunnelDir:1,tunnelX:0,traces,round:0,phase:1,age:0,clock:0,stage:'',limit:0,delay:0,reason:'',cue:null,
    step,skip,enter,gap:1,events:[],punches:0,
    get voice(){
      if(this.stage==='ready')return instructions[this.round]
      if(this.stage==='split')return splitLine
      return this.cue?.[2]
    }}
  function positionEnemies(){
    enemies.length=1
    Object.assign(boss,enemy(0,health))
    if(game.phase===2)for(const x of [-4,4])enemies.push(enemy(x,Math.round(health*.35)))
    enemies.forEach((e,i)=>e.wait=game.phase===2?.85+i*.46:1.25)
  }
  function enter(stage){
    game.brutes.length=0;game.volleys=0
    game.age=0;game.stage=stage;game.cue=cues.find(c=>c[0]===stage)
    if(stage==='ready'){
      game.reason='';game.limit=[drawWindow,tapSeconds,tunnelSeconds][game.round]
      boss.taps=boss.puff=0
      for(const p of players){
        p.released=p.ready=false
        p.inside=false;p.taps=p.insideTime=p.puff=p.catchFlash=p.draw=p.bonus=0
      }
    }
    if(stage==='draw'){
      game.delay=1.75+random()*1.55
      game.events.push('gather')
    }
    if(stage==='taps'){
      for(const p of players){p.taps=Math.max(1,p.taps);p.puff=1}
      game.events.push('puff')
    }
    if(stage==='inhale'){
      for(const [i,p] of players.entries()){
        p.x=lane(players.length,i);p.z=3.6;p.moving=0
      }
      game.events.push('gather')
    }
    if(stage==='tunnel'){
      game.tunnelDir=random()<.5?-1:1
      game.tunnelX=0
      for(const p of players){p.puff=1;p.inside=true}
      game.events.push('puff')
    }
    if(stage==='reward'||stage==='miss'){
      if(stage==='reward'){
        for(const p of players){p.tokens+=p.bonus;p.banked=p.tokens}
        game.events.push('gate')
      }else game.events.push('hurt')
    }
    if(['duelReady','duel','trail','split'].includes(stage)){
      bolts.length=0
      game.gap=stage==='trail'||stage==='duelReady'?1:0
      if(stage==='split'){
        game.phase=2;game.events.push('split')
        for(const p of players)p.banked=p.tokens
      }
      positionEnemies()
      for(const [i,p] of players.entries()){
        Object.assign(p,{x:(i-(players.length-1)*.5)*2.3,z:3.6,hp:p.maxHp,mana:p.maxMana,cool:0,guard:0,ward:0,hit:0,
          moving:0,shots:0,next:0,burst:0,charge:0,puff:0,aim:0})
      }
    }
    if(stage==='gloves'||stage==='boxingReady'||stage==='boxing'){
      game.punches=0
      Object.assign(boss,{x:0,z:0,hit:0,punch:0,punches:0,hand:1,target:0})
      for(const [i,p] of players.entries()){
        const angle=(i-(players.length-1)*.5)*.98
        const x=players.length>2?Math.sin(angle):players.length===1?0:i?.57:-.57
        const z=players.length>2?Math.cos(angle):players.length===1?.95:.79
        Object.assign(p,{x,z,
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
    else if(game.cue)enter(game.stage==='smoke'?'escape':game.stage==='betrayal'?'duelReady':'ready')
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
      // any seat readies that player until the rest join.
      players.forEach((p,i)=>{
        const a=input[i]
        if(game.round===0)p.ready=!!a?.cast
        else{
          const count=press(a,p)
          // Count the ready tap plus any taps bundled in the starting
          // tick. Repeated tapping while waiting cannot bank extra points.
          if(game.round===1)p.taps=Number(p.ready)+count
          if(count)p.ready=true
        }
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
      const pace=Math.floor(Math.min(age,tapSeconds)*6)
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
      if(age>=1.35)enter('tunnel')
      return
    }
    if(stage==='tunnel'){
      game.tunnelX=tunnelOffset(age,game.tunnelDir)*scale
      const elapsed=Math.min(dt,Math.max(0,limit-age+dt))
      players.forEach((p,i)=>{
        const center=lane(players.length,i),x=clamp(input[i]?.x||0,-1,1)
        p.x=clamp(p.x+x*elapsed*7.2*scale,center-3.1*scale,center+3.1*scale)
        p.moving=Math.abs(x)
        p.inside=Math.abs(p.x-center-game.tunnelX)<=tunnelRadius*scale
        if(!p.inside)return
        const before=p.insideTime
        p.insideTime+=elapsed
        if(Math.floor(before)<Math.floor(p.insideTime)){
          p.catchFlash=1;game.events.push('catch');game.onCatch?.(i)
        }
      })
      if(age>=limit){
        const scores=players.map(p=>Math.round(p.insideTime*1000)),best=Math.max(...scores)
        if(best<tunnelGoal*1000)return miss('Outside too long · '+(best/1000).toFixed(2)+' s inside')
        players.forEach((p,i)=>p.bonus=scores[i]===best?3:0)
        enter('reward')
      }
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
    const v=dt*5*(1-.55*p.charge)/Math.max(1,n)
    p.x=clamp(p.x+v*x,-6.7,6.7)
    p.z=clamp(p.z+v*z,-5,5)
    p.moving=Math.min(1,n)
  }
  function fire(from,owner,tx,tz,velocity,power,charge,spell=-1){
    const dx=tx-from.x,dz=tz-from.z,len=Math.hypot(dx,dz)||1
    bolts.push({x:from.x,z:from.z,vx:velocity*dx/len,vz:velocity*dz/len,owner,power,charge,spell,life:2.3})
  }
  function exhale(p,i,infuse){
    const q=p.charge,kind=infuse&&p.tokens?p.next:-1
    const speed=kind===2?19:26
    // Drift is angular, independent of target positions or velocity.
    const angle=p.aim+(random()*2-1)*spread(p)*.064
    const damage=(32+280*q*q)*p.attack
    const shoot=(offset,scale,from=p)=>fire(from,i,from.x+Math.sin(angle+offset),from.z-Math.cos(angle+offset),speed,Math.round(damage*scale),q,kind)
    if(kind>=0){
      p.tokens--;p.burst=1.38;p.next=(kind+1)%memories.length
      if(kind===0){
        for(const side of [-.8,0,.8])shoot(-side*.09,.58,{x:p.x+side*Math.cos(angle),z:p.z+side*Math.sin(angle)})
      }else if(kind===1){
        for(let f=-4;f<=4;f++)shoot(f*.115,.76)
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
    if((a?.guard||a?.slot===1)&&!held&&!p.charge&&p.tokens&&p.ward===0){
      p.guard=1.65;p.ward=3.2;p.tokens--;game.events.push('gather')
    }
    if(!p.cool&&p.mana>=3&&(held||a?.presses))p.charge=Math.min(1,p.charge+dt*.5)
    move(p,a,dt)
    if(Number.isFinite(a?.aim))p.aim=a.aim
    if(!held&&p.charge>0)exhale(p,i,a?.special)
  }
  function hostile(e,i,dt){
    if(!e.hp)return
    // The trio circles in formation, trading front and rear positions.
    // Slow during a wind-up so the locked impact point remains readable.
    const split=game.phase===2
    const time=game.age,theta=time*.69+i*2*Math.PI/3
    const x=split?5.9*Math.sin(theta)+.6*Math.sin(time*1.35):4.9*Math.sin(time*.63)
    const z=split?.1-4.35*Math.cos(theta):-.8-3.6*Math.cos(time*.47)
    const dx=x-e.x,dz=z-e.z,dist=Math.hypot(dx,dz)
    const speed=(split?4.85:3.25)*(e.wind?.22:1)
    const step=Math.min(1,speed*dt/(dist||1))
    e.x+=dx*step;e.z+=dz*step
    // Keep a pocket of space for close passes and a visible tell before firing.
    for(const p of players)if(p.hp){
      const gap=Math.hypot(e.x-p.x,e.z-p.z)
      if(gap<2.2){
        const push=(2.2-gap)/Math.max(gap,.001)
        e.x=clamp(e.x+(e.x-p.x)*push,-6.65,6.65)
        e.z=clamp(e.z+(e.z-p.z)*push,-5,5)
      }
    }
    e.moving=Math.min(1,dist*step/Math.max(.001,dt*3))
    e.hit=Math.max(0,e.hit-dt)
    e.wait-=dt
    if(e.wait<=0&&!e.wind){
      const targets=players.filter(p=>p.hp)
      if(!targets.length)return
      const chosen=game.phase===1?targets:[targets[e.casts%targets.length]]
      e.aim=chosen.map(p=>({x:p.x,z:p.z}))
      e.wind=game.phase===1?.92:.72;game.events.push('gather')
    }else if(e.wind){
      e.wind=Math.max(0,e.wind-dt)
      e.charge=1-e.wind/(game.phase===1?.92:.72)
      if(!e.wind){
        const volley=game.phase===1&&e.hp<e.maxHp*.5
        for(const a of e.aim){
          fire(e,-1,a.x,a.z,9,split?14:22,1)
          if(volley)for(const side of [-1,1])fire(e,-1,a.x+side*1.75,a.z,8,14,.65)
        }
        e.casts++
        if(i===0){
          if(++game.volleys%3===0)summon(e,i)
        }else if(e.casts%2===0)summon(e,i)
        e.puff=1;e.charge=0;game.events.push('thunder')
        e.wait=game.phase===2?1.58:volley?1.12:1.47
      }
    }
  }
  function summon(e,source){
    // The boss has two heavy slots. Each clone maintains its own zombie.
    const common=source!==0
    const slot=common?source+1:[1,0].find(n=>!game.brutes.some(b=>b.slot===n))
    if(slot===undefined||game.brutes.some(b=>b.slot===slot))return
    const x=common?clamp(e.x+(source===1?1:-1),-6.4,6.4):slot?-4.7:4.7
    const z=common?clamp(e.z+.6,-4.6,4.6):-1.65,hp=common?68:165
    game.brutes.push({x,z,slot,source,common,hp,maxHp:hp,age:0,yaw:0,wind:0,swing:0,hit:0,
      moving:0,death:0,slamX:x,slamZ:z,radius:common?.92:1.2})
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
    if(b.age>=(b.common?7:11))b.hp=0
    if(!b.hp){b.death+=dt;return}
    if(b.age<.9)return
    b.moving=0
    if(b.wind){
      b.wind=Math.max(0,b.wind-dt)
      if(!b.wind){
        b.swing=.68;game.events.push('contact')
        for(const p of players){
          if(p.hp&&Math.hypot(p.x-b.slamX,p.z-b.slamZ)<=b.radius)hurt(p,b.common?8:14)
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
    if(distance<=(b.common?1.1:1.46)){
      // Commit to a fixed point before winding up so a sidestep works.
      b.slamX=target.x;b.slamZ=target.z;b.wind=.82
    }else{
      b.moving=1
      b.x+=Math.sin(b.yaw)*(b.common?2.25:1.55)*dt;b.z+=Math.cos(b.yaw)*(b.common?2.25:1.55)*dt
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
        if(!e.hp||!intersects(e,b.spell===2?1.52:.66+.56*b.charge))continue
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
      // Count from simulation time so a partial frame never slows Aster.
      const landed=Math.min(punchGoal,Math.floor((age+1e-8)/punchInterval))
      if(landed>boss.punches){
        boss.punches=landed
        boss.hand=landed%2?-1:1
        boss.punch=.2
        boss.target=players.length>2?landed%players.length:boss.hand===1?0:players.length-1
        players[boss.target].hit=.16
        if(landed===punchGoal)return enter('boxingMiss')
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
    }else if(stage==='duelReady'||stage==='fallen'){
      if((stage==='duelReady'||age>1.4)&&players.some((p,i)=>press(input[i],p))){
        enter('duel')
        players.forEach((p,i)=>wizard(p,i,input[i],dt))
      }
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
