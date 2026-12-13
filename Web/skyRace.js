// Flight takes place in a moving frame. World props, hit tests and both
// views use the same forward offset d and cross-section coordinates x, y.
const {sin,cos,abs,exp,min,max}=Math
const clamp=(x,lo,hi)=>min(hi,max(lo,x))
const decay=(t,dt)=>max(0,t-dt)
const sq=x=>x*x
const closer=(x,to,speed,dt)=>to+(x-to)*exp(-speed*dt)
const limit=150,startGap=530,pace=38,cruise=46,rail=9.4,shotSpeed=85
const sentryCapacity=100,sentryDelay=.8,sentryInterval=.2,sentryFlight=.15
// Broad sweeps, then tighter switchbacks as the last harmonic swells.
function east(s){
  return 95*sin(s/168+.15)+27*sin(s/88-1)+4*sin(s/46-.5)
    +6.5*sin(s/31+1.6)*(1-cos(s/216))
}
function altitude(s){
  return 15*sin(s/146)+4*sin(s/102)+2*sin(s/62)
}

// Profiles come from the two Adventure seats. Defaults keep the course
// preview and standalone simulation independent of browser assets.
const starter=[
  {name:'Star Needle',kind:'bolt',power:39,cooldown:.36},
  {name:'Glass Halo',kind:'ward',power:65,cooldown:11,duration:6},
  {name:'Cold Orbit',kind:'freeze',power:48,cooldown:7,duration:3.2}
]
function rider(x,{spells=starter,learned=7,level=1,attack=1+.5*Math.floor((level-1)/2),maxHp=100,maxMana=100}={}){
  return {x,y:2,vx:0,vy:0,speed:32,hp:maxHp,maxHp,bank:0,drift:0,turbo:0,
    guard:0,guardCooldown:0,hit:0,cast:0,cooldown:0,locked:false,regen:0,slow:0,
    sentry:{active:false,ammo:0,elapsed:0,next:0,shotTime:-1,flight:0,slot:0},
    level,attack,spells,learned,selected:2,mana:maxMana,maxMana,cds:Array(10).fill(0),
    notice:'',noticeTime:0,lastSlot:0,haste:0,hastePower:1,shield:0,shieldTime:0}
}

export function skyRace(count=1,asterHP=2760,profiles=[]){
  const players=count===2?[rider(-2.25,profiles[0]),rider(2.25,profiles[1])]:[rider(0,profiles[0])]
  const target={x:0,y:3,d:65,hp:asterHP,maxHp:asterHP,hit:0,slow:0,penalty:0,curse:0,amp:1}
  const clouds=[],bolts=[],shots=[],pulses=[]
  const race={players,target,clouds,bolts,shots,phase:'race',reason:'',time:0,limit,startGap,closing:0,
    phaseTime:0,gap:startGap,distance:0,turn:0,path,step}
  let originX,originY,dx,dy,nextCloud=80,formation=0,nextBolt=7,attacker=0

  function followTrack(){
    const s=race.distance
    originX=east(s);originY=altitude(s)
    dx=(east(s+1)-east(s-1))*.5
    dy=(altitude(s+1)-altitude(s-1))*.5
    // Preview curvature rather than angle, so a straight diagonal doesn't push riders out.
    race.turn=clamp((east(s+16)-originX-dx*16)/1.84,-1,1)
  }
  function path(d,out={}){
    const s=race.distance+d
    // Translate into the lead tangent. Ease distant geometry back to the
    // horizon so peaks don't whip across the sky with every tight turn.
    const forward=d/(1+sq(max(0,abs(d)-100)/155))
    out.x=east(s)-originX-dx*forward
    out.y=altitude(s)-originY-dy*forward
    out.z=-d
    return out
  }

  // Storm cores can hide the opponent even when the rider is lined up.
  // Project their centres onto the same course tangent as the camera.
  const sight={},cover={}
  function visibleToSentry(p){
    if(!p.hp||!target.hp||target.d<=0)return false
    path(target.d,sight)
    const dx=sight.x+target.x-p.x,dy=sight.y+target.y-p.y
    for(const cloud of clouds){
      if(cloud.d<=0||cloud.d>=target.d)continue
      path(cloud.d,cover)
      const f=cloud.d/target.d
      if(sq(cover.x+cloud.x-p.x-dx*f)+sq(cover.y+cloud.y-p.y-1.5-dy*f)<sq(cloud.r))return false
    }
    return true
  }
  function resetSentry(p,keep){
    const s=p.sentry
    if(!keep||!p.hp||!s.ammo){
      s.active=false;s.ammo=0;s.elapsed=s.next=0
    }
    s.flight=0;s.shotTime=-1
  }
  function tickSentry(p,dt){
    const s=p.sentry
    if(!s.active)return
    if(!p.hp){resetSentry(p,false);return}
    s.elapsed+=dt
    // One pod at a time. Damage or pursuit slowdown belongs to its landing.
    if(s.flight>0){
      s.flight=Math.max(0,s.shotTime+sentryFlight-s.elapsed)
      if(s.flight<=1e-9){
        s.flight=0
        if(target.hp)impact(s)
        if(!s.ammo){s.active=false;return}
      }
    }
    if(s.elapsed+1e-9<s.next)return
    // Waiting must never accrue a burst of overdue launches.
    if(!visibleToSentry(p)){s.next=0;return}
    s.shotTime=s.next||s.elapsed
    s.next=s.shotTime+sentryInterval
    s.flight=s.shotTime+sentryFlight-s.elapsed
    s.ammo--
  }
  function hurt(p,amount){
    if(p.guard||p.hit||!p.hp)return
    const absorbed=min(amount,p.shield)
    p.shield-=absorbed
    if(amount===absorbed)return
    p.hp=max(0,p.hp-(amount-absorbed))
    if(!p.hp)resetSentry(p,false)
    p.hit=.68;p.regen=1.4;p.slow=.92
    p.turbo=p.drift=0
    p.speed*=.72
  }
  function fly(p,input,dt){
    const x=clamp(input.x||0,-1,1),y=clamp(input.y||0,-1,1)
    p.hit=decay(p.hit,dt);p.slow=decay(p.slow,dt);p.regen=decay(p.regen,dt)
    p.guard=decay(p.guard,dt)
    p.cast=decay(p.cast,dt);p.turbo=decay(p.turbo,dt)
    if(!p.regen)p.hp=min(p.maxHp,p.hp+2.15*dt)
    p.noticeTime=decay(p.noticeTime,dt)
    p.mana=min(p.maxMana,p.mana+dt*11)
    p.haste=decay(p.haste,dt);p.shieldTime=decay(p.shieldTime,dt)
    if(!p.shieldTime)p.shield=0
    const rate=p.haste?p.hastePower:1
    for(let i=0;i<10;i++)p.cds[i]=decay(p.cds[i],dt*rate)
    p.guardCooldown=p.cds[1];p.cooldown=p.cds[0]
    const bend=race.turn
    if(input.drift){
      if(x*bend>.075&&p.speed>30)
        p.drift=min(1,p.drift+dt*(.29+.8*abs(bend)))
    }else if(p.drift){
      if(p.drift>=.25)p.turbo=.2+p.drift
      p.drift=0
    }
    // Drift carries momentum and increases turn authority. A rail graze
    // scrubs speed until the rider steers back in. No invisible wall damage.
    const pull=bend*8.4*sq(p.speed/cruise)
    const velocity=x*(input.drift?15:12)-pull
    p.vx=closer(p.vx,velocity,input.drift?4.3:8,dt)
    p.vy=closer(p.vy,y*8,7,dt)
    p.bank=closer(p.bank,clamp(.32*bend+x*(input.drift?.94:.64),-1,1),6,dt)
    p.x=clamp(p.x+p.vx*dt,-rail,rail)
    p.y=clamp(p.y+p.vy*dt,0,8)
    if(abs(p.x)>=rail)p.vx=0
    if(p.y===0||p.y===8)p.vy=0
    const wanted=cruise+(p.turbo?8:0)+(rate-1)*10-(p.slow?10:0)
    const drag=clamp(abs(p.x)-8.2,0,1)*11
    p.speed=closer(p.speed,max(18,wanted-drag),drag?4:1.9,dt)
  }
  function cloudLine(distance){
    const n=++formation
    // Repeatable formations reward learning the route on retries. Pairs
    // always leave a corridor and a way to climb over or dive underneath.
    const pair=n%4===0
    const base=pair?4.7:6.4*sin(n*2.47)
    const y=n%5===1?3.3:4.7+2.2*sin(n*1.37)
    const r=pair?2.85:2.4+.72*cos(n*1.8)
    clouds.push({x:base,y,d:distance,r})
    if(pair)clouds.push({x:-base,y,d:distance,r})
    nextCloud+=114+20*sin(n*1.94)
  }
  function hazards(dt,advance){
    while(nextCloud<race.distance+165)cloudLine(nextCloud-race.distance+advance)
    for(let i=clouds.length-1;i>=0;i--){
      const c=clouds[i]
      c.d-=advance
      if(c.d<-12){clouds.splice(i,1);continue}
      if(abs(c.d)>c.r+1)continue
      for(const p of players){
        if(sq(c.x-p.x)+sq(c.y-p.y-1.5)+sq(c.d)<sq(c.r+.62))hurt(p,7)
      }
    }
    const dragon=race.phase==='dragon'
    nextBolt-=dt
    if(nextBolt<=0){
      const p=players[attacker++%players.length]
      const aim=p.hp?p:players.find(q=>q.hp>0)
      if(aim){
        const arc=dragon?[-3,0,3]:[0]
        for(const offset of arc)bolts.push({x:target.x,y:target.y+1.5,d:target.d,
          r:dragon?1.25:1.55,warning:dragon?.85:1,player:players.indexOf(aim),
          aimX:aim.x+offset,aimY:aim.y+1.5,fire:dragon})
      }
      nextBolt=race.phase==='race'?5.2+.65*cos(attacker*2):dragon?2.85:2.32
    }
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i]
      if(b.warning){
        b.warning=decay(b.warning,dt);b.x=target.x;b.y=target.y+1.5;b.d=target.d
        continue
      }
      const travel=min(b.d,dt*(b.fire?46:77))
      b.x+=(b.aimX-b.x)*travel/b.d;b.y+=(b.aimY-b.y)*travel/b.d
      b.d-=travel
      if(b.d<=0){
        for(const p of players){
          if(sq(p.x-b.aimX)+sq(p.y+1.5-b.aimY)<sq(b.r+.75))hurt(p,b.fire?17:(race.phase==='race'?9:12))
        }
        bolts.splice(i,1)
      }
    }
  }

  function change(phase){
    race.phase=phase;race.phaseTime=0
    shots.length=bolts.length=pulses.length=0
    for(const p of players)resetSentry(p,phase==='aster'||phase==='dragon')
    if(phase==='won'||phase==='lost')return
    race.gap=0
    if(phase==='dragon')target.maxHp=target.hp=Math.round(asterHP*1.4*3)
    target.hit=target.slow=target.penalty=target.curse=race.closing=0
    nextBolt=2
    for(const p of players){
      p.hp=min(p.maxHp,max(45,p.hp+35))
      p.guard=1.2;p.cds.fill(0);p.mana=p.maxMana;p.guardCooldown=p.cooldown=p.hit=p.slow=0
    }
  }
  function notice(p,text){
    p.notice=text;p.noticeTime=1.4
  }
  function cast(p,i,slot){
    const spell=p.spells[slot]
    if(!spell||!(p.learned&(1<<slot))||p.cds[slot]>0)return
    if(spell.kind==='sentry'&&p.sentry.active)return
    const cost=slot===0?3:slot<3?10:slot<7?15:22
    if(p.mana<cost){if(slot&&!p.noticeTime)notice(p,'Need '+cost+' mana');return}
    const {kind,duration,power}=spell
    p.mana-=cost;p.cds[slot]=spell.cooldown;p.lastSlot=slot;p.cast=.15
    if(slot===0)p.cooldown=spell.cooldown
    if(slot===1){p.guardCooldown=spell.cooldown;p.guard=1.5}
    if(slot)notice(p,spell.name)
    if(kind==='sentry'){
      Object.assign(p.sentry,{active:true,ammo:sentryCapacity,elapsed:0,next:sentryDelay,shotTime:-1,flight:0,slot,player:i,power,kind})
    }else if(kind==='ward'){
      p.shield=power;p.shieldTime=duration
    }else if(kind==='heal'||kind==='haste'){
      for(const ally of players)if(ally.hp){
        if(kind==='heal')ally.hp=min(ally.maxHp,ally.hp+power)
        else{ally.haste=duration;ally.hastePower=power}
      }
    }else if(kind==='sanctuary'){
      pulses.push({heal:true,power,left:duration,next:0})
    }else{
      shots.push({player:i,slot,kind,x:p.x,y:p.y+1.5,d:0,tracking:p.locked,
        power:power*(slot===0?p.attack:1),duration})
    }
  }
  function strike(amount){
    target.hit=.125
    target.hp=max(0,target.hp-amount*(target.curse?target.amp:1))
  }
  function impact(s){
    const {kind,power,duration}=s,p=players[s.player]
    if(kind==='drain'&&p.hp)p.hp=min(p.maxHp,p.hp+p.spells[s.slot].power*.16)
    target.hit=.125
    if(race.phase==='race'){
      // Slow on impact only. Refreshing the strongest debuff keeps two
      // riders from stacking enough effects to stop the chase outright.
      const bind=kind==='freeze'||kind==='vortex'
      target.penalty=max(target.penalty,bind?7:s.slot?5:3)
      target.slow=max(target.slow,bind?3:s.slot?2.5:1.5)
    }else if(kind==='curse'){
      target.amp=power;target.curse=duration
    }else if(kind==='vortex'||kind==='storm'||kind==='meteor'){
      pulses.push({power,left:duration,next:kind==='meteor'?duration:0,once:kind==='meteor'})
    }else strike(power)
  }
  function combat(dt,inputs,firstTick){
    const dragon=race.phase==='dragon',chase=race.phase==='race'
    for(let i=0;i<players.length;i++){
      const p=players[i],input=inputs[i]
      p.locked=p.hp>0&&abs(target.x-p.x)<=(chase?5:dragon?8:6)&&abs(target.y-p.y)<=(chase?4:dragon?6.5:5)
      if(!p.hp||!input)continue
      if(firstTick&&input.cycle){
        for(let n=0;n<8;n++){
          p.selected=2+(p.selected-2+(input.cycle>0?1:7))%8
          if(p.learned&(1<<p.selected))break
        }
        notice(p,p.spells[p.selected].name)
      }
      if(firstTick&&input.slot>=0)cast(p,i,input.slot)
      if(input.cast)cast(p,i,0)
      if(input.guard)cast(p,i,1)
      if(input.special)cast(p,i,p.selected)
    }
    for(const p of players)tickSentry(p,dt)
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i],left=target.d-s.d
      if(left<=dt*shotSpeed){
        if(s.tracking)impact(s)
        shots.splice(i,1)
      }else{
        if(s.tracking){
          s.x+=(target.x-s.x)*dt*shotSpeed/left
          s.y+=(target.y+1.5-s.y)*dt*shotSpeed/left
        }
        s.d+=dt*shotSpeed
      }
    }
    for(let i=pulses.length-1;i>=0;i--){
      const pulse=pulses[i]
      pulse.next-=dt
      pulse.left-=dt
      if(pulse.next<=0&&(pulse.once||pulse.left-pulse.next>.0001)){
        if(pulse.heal){
          for(const p of players)if(p.hp)p.hp=min(p.maxHp,p.hp+pulse.power)
        }else strike(pulse.power)
        pulse.next+=.5
      }
      if(pulse.left<=0)pulses.splice(i,1)
    }
    if(!chase&&target.hp===0)change(dragon?'won':'dragon')
  }
  function tick(dt,inputs,firstTick){
    if(race.phase==='race')dt=min(dt,limit-race.time)
    if(dt<=0){race.reason='timeout';change('lost');return}
    race.time+=dt;race.phaseTime+=dt
    let velocity=0,alive=0
    for(let i=0;i<players.length;i++){
      const p=players[i]
      if(!p.hp)continue
      fly(p,inputs[i]||{},dt)
      velocity+=p.speed;alive++
    }
    const advance=dt*velocity/max(1,alive)
    race.distance+=advance
    followTrack()
    const chase=race.phase==='race',dragon=race.phase==='dragon'
    const t=race.time
    target.x=sin(t*.78)*(chase?3.2:5.4)+sin(t*1.53)*1.45
    target.y=3.25+sin(t*.97)*1.7+(dragon?1:0)
    target.hit=decay(target.hit,dt)
    target.slow=decay(target.slow,dt);target.curse=decay(target.curse,dt)
    if(!target.slow)target.penalty=0
    // Compress the long pursuit into a visible lead. Only the actual gap
    // gates the duel. The chase clock stops once the party catches up.
    target.d=chase?22+min(43,race.gap*.08):22+sin(race.phaseTime*1.4)*3
    combat(dt,inputs,firstTick)
    if(race.phase==='won')return
    hazards(dt,advance)
    if(!players.some(p=>p.hp>0)){race.reason='fallen';change('lost');return}
    if(chase){
      race.closing=advance/dt-(pace-target.penalty)
      race.gap-=race.closing*dt
      if(race.gap<=0)change('aster')
      else if(race.time>=limit-1e-8){race.time=limit;race.reason='timeout';change('lost')}
    }
  }
  function step(dt,inputs=[]){
    // Bound each sweep so a low refresh rate can't skip a cloud or bolt.
    if(!Number.isFinite(dt)||dt<=0)return
    if(race.phase==='won'||race.phase==='lost')return
    const n=Math.ceil(dt*60),start=race.phase
    for(let i=0;i<n&&race.phase===start;i++)tick(dt/n,inputs,i===0)
  }
  followTrack()
  while(nextCloud<165)cloudLine(nextCloud)
  return race
}
