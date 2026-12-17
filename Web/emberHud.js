import {Vector3} from 'three'
import heroes from './magic.json'
import {bindings,keyLabel,keyboardId} from './controls.js'
import {memories,punchGoal,tunnelGoal} from './embersTrial.js'
const label=new Vector3()
const ctx=document.getElementById('hud').getContext('2d')
const gold='#ffdc98',ghost='#cbadff',ivory='#fff9ed',mint='#85ffd6',danger='#ff9d85'
const clamp=v=>Math.min(1,Math.max(0,v))
function text(t,x,y,n,c=ivory,face='Barlow',w=960,align='center'){
  ctx.font='600 '+n+'px '+face;ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(t,x,y,w)
}
function strip(x,y,w,h,c=gold){
  const o=w/2
  ctx.fillStyle='#050b19eb';ctx.beginPath()
  ctx.moveTo(x-o-10,y+h/2);ctx.lineTo(x-o,y);ctx.lineTo(x+o,y);ctx.lineTo(x+o+10,y+h/2)
  ctx.lineTo(x+o,y+h);ctx.lineTo(x-o,y+h);ctx.closePath();ctx.fill()
  ctx.fillStyle=c;ctx.fillRect(x-o,y,w,1)
}
function meter(x,y,w,f,c){
  ctx.fillStyle='#e5e6ff35';ctx.fillRect(x-w/2,y,w,6)
  ctx.fillStyle=c;ctx.fillRect(x-w/2,y,w*clamp(f),6)
}
function fog(w,h,t,opacity){
  if(opacity<=0)return
  ctx.save();ctx.shadowBlur=0
  for(let i=0;i<14;i++){
    const x=w*(.5+Math.sin(2.43*i+.7*t)*.56),y=h*(1-(t*.17+i*.317)%1)
    const g=ctx.createRadialGradient(x,y,0,x,y,w*.38)
    g.addColorStop(0,i%2?'#cbcadf':'#8f86ac');g.addColorStop(1,'#706a9200')
    ctx.fillStyle=g;ctx.globalAlpha=clamp(opacity)*.8;ctx.fillRect(x-w*.38,y-w*.38,w*.76,w*.76)
  }
  ctx.fillStyle='#b2accb';ctx.globalAlpha=clamp((opacity-.54)*2.25);ctx.fillRect(0,0,w,h);ctx.restore()
}
const contests=['The Last Draw','Rapid Puffs','Smoke Tunnel']
const commands=['Hold until Aster’s flame goes out. Release within 0.85 seconds.','Tap 61 times in 10 seconds to beat Aster’s 60 puffs.','Stay inside the tunnel for at least '+tunnelGoal+' of 18 seconds.']
function drawSignal(game,k,flame){
  if(!flame)return
  const {stage,delay,age,limit}=game
  const x=flame.x/k,y=flame.y/k
  const go=stage==='draw'&&age>=delay
  const hue=go?mint:gold,r=go?40:34+2*Math.sin(5*age)
  ctx.save()
  ctx.lineWidth=3;ctx.strokeStyle=hue
  ctx.beginPath()
  if(go)ctx.arc(x,y,r,-Math.PI/2,Math.PI*(2*clamp(1-(age-delay)/limit)-.5))
  else for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    ctx.moveTo(x+r*Math.cos(a+.27),y+r*Math.sin(a+.27))
    ctx.arc(x,y,r,a+.27,a+Math.PI/2-.27)
  }
  ctx.stroke()
  strip(x,y+48,go?136:114,32,hue)
  text(go?'RELEASE!':stage==='draw'?'HOLD':'ASTER',x,y+71,19,hue)
  ctx.restore()
}
function contestBanner(game,c){
  const {round,stage,age,limit,delay,boss,reason,players}=game
  const taps=stage==='taps',tunnel=stage==='tunnel',draw=stage==='draw'
  const release=draw&&age>=delay,miss=stage==='miss',win=stage==='reward'
  if(taps||tunnel){
    const time=Math.max(0,limit-age),color=time<=3?danger:gold
    strip(c,15,656,77,color)
    text(contests[round],c-214,54,22,gold,'Cinzel',189)
    text(time.toFixed(1)+' s',c,57,31,color)
    text(taps?'Aster   '+boss.taps+(boss.taps===1?' puff':' puffs'):'Goal   '+tunnelGoal+' s',c+214,54,23,ghost)
    meter(c,73,597,time/limit,color)
    return
  }
  const tint=miss?danger:release||win?mint:gold
  strip(c,17,737,122,tint)
  text('ROUND '+(round+1)+'  /  3     ·     '+memories[round].toUpperCase(),c,45,17,gold)
  let title=contests[round],info=stage==='ready'?'Aster   “'+game.voice+'”':commands[round]
  if(miss){title=reason;info='Release to retry this round'}
  else if(win){
    title=contests[round]+' won'
    info=round===0?'A quicker release earns more tokens and steadies your aim.':
      (players.length>1?'Best score earns 3 tokens. Tied wizards all win.':'You earned 3 tokens for spells and wards.')
  }else if(draw){
    title=release?'Release now!':'Hold steady'
    info='Watch Aster’s flame. Release as soon as it goes out.'
  }else if(stage==='inhale'){
    title='Get ready to move'
    info='Stay inside the moving tunnel for '+tunnelGoal+' seconds. You can release now.'
  }
  text(title,c,85,30,tint,'Cinzel',690)
  if(release)meter(c,109,573,1-(age-delay)/limit,mint)
  else text(info,c,119,21,ivory,'Barlow',694)
}
// An online player uses this device's first input profile regardless of lobby seat.
function playerKey(keyboard,slot,action){
  const pad=slot===1||!keyboard,id=pad?'xbox':keyboardId
  const layout=bindings(id,slot)
  if(pad){
    if(action==='move'||action==='steer')return 'Left stick'
    return keyLabel(layout[action==='punchLeft'?'focus':action==='punchRight'?'primary':action],id)
  }
  const label=a=>keyLabel(layout[a],id)
  if(action==='steer')return label('left')+' / '+label('right')
  if(action==='move'){
    const keys=[label('forward'),label('left'),label('back'),label('right')]
    return keys.join('')==='WASD'?'WASD':keys.join(' ')
  }
  const left=action==='punchLeft',right=action==='punchRight'
  const code=layout[left?'primary':right?'ward':action]
  const key=code==='Mouse0'?'LMB':code==='Mouse2'?'RMB':keyLabel(code,id)
  if(left||right){
    const alias=left?'KeyF':'KeyJ'
    const punch=right&&code==='KeyQ'&&layout.focus==='Mouse2'?'RMB':key
    return (left&&layout.use===alias||!Object.values(layout).includes(alias))?keyLabel(alias,id)+' or '+punch:punch
  }
  if(action==='primary'&&code==='Mouse0'&&layout.use==='KeyF')return 'LMB or F'
  if(action==='ward'&&code==='KeyQ'&&layout.focus==='Mouse2'&&keyboardId==='laptop')return key+' or RMB'
  return key
}
export function partyKey(keyboard,duo,action){
  const first=playerKey(keyboard,0,action)
  if(!duo)return first
  const second=playerKey(keyboard,1,action)
  return first===second?first:'P1 '+first+'  /  P2 '+second
}
function contestCard(game,p,x,y,keyboard,slot){
  const {stage,round}=game
  const key=playerKey(keyboard,slot,'primary'),move=playerKey(keyboard,slot,'steer')
  const score=round===1?p.taps+(p.taps===1?' puff':' puffs'):p.insideTime.toFixed(1)+' s'
  const tap='Tap '+key
  let main,detail,color=gold,n=24
  if(stage==='ready'){
    main=p.ready?'Ready  ·  Waiting for party':(round?tap:'Hold '+key)+' to begin'
    detail=round===0?'Release within 0.85 s   ·   Faster releases improve aim':round===1?tap+' repeatedly  ·  Best score wins 3 tokens':move+' to steer  ·  Best score wins 3 tokens'
    if(p.ready)color=mint
  }else if(stage==='draw'){
    main=p.released?'Released':game.age>=game.delay?'Release '+key:'Keep holding '+key
    detail=p.draw.toFixed(2)+' s'
    if(p.released||game.age>=game.delay)color=mint
  }else if(stage==='miss'){
    main=round===0?p.draw.toFixed(2)+' s':score
    detail=p.held?'Release '+key:commands[round]
    color=danger
  }else if(stage==='reward'){
    main='+'+p.bonus+(p.bonus===1?' token':' tokens')
    detail=round===0?'Released '+Math.round((p.draw-game.delay)*1000)+' ms after Aster':round===1?score+'   ·   Aster '+game.boss.taps:score+' inside the tunnel'
    color=p.bonus?mint:ivory
  }else if(stage==='inhale'){
    main=move+'   ·   Steer left and right'
    detail='The turns get faster'
  }else{
    const taps=stage==='taps',flash=taps?p.puff:p.catchFlash
    main=taps?score:score+' / '+tunnelGoal+' s inside'
    n=24+Math.round(4*flash)
    detail=taps?tap+'   ·   Reach 61 puffs':move+(p.inside?'   ·   Stay inside':'   ·   Move back inside')
    if(!taps){
      color=p.inside?mint:danger
      meter(x,y+99,425,p.insideTime/tunnelGoal,color)
    }
    if(taps&&(flash>0||p.taps>=61))color=mint
  }
  text(main,x,y+62,n,color,'Barlow',430)
  text(detail,x,y+90,18,ivory,'Barlow',429)
}
const foes=['Aster','Amber clone','Jade clone']
const sigils=['#cd89ff','#ffbb4b','#4dffdc']
function battleBanner(game,c,h,cast){
  const split=game.phase===2
  for(const i of split?[1,0,2]:[0]){
    const e=game.enemies[i],x=c+(i===0?0:i===1?-352:352),w=split?315:470
    const color=e.hp?sigils[i]:'#82909a'
    strip(x,16,w,69,color)
    text(foes[i]+'   ·   '+(e.hp?Math.ceil(e.hp)+' / '+e.maxHp:'Defeated'),x,48,20,color,'Cinzel',w-22)
    meter(x,62,w-34,e.hp/e.maxHp,e.hit?ivory:color)
  }
  if(game.brutes.some(b=>b.hp&&b.age<1.65)){
    strip(c,94,390,36,danger)
    text(game.brutes.some(b=>!b.common&&b.hp&&b.age<1.65)?'Brute summoned':'Zombie summoned',c,119,18,danger)
  }
  if(game.stage==='fallen'){
    strip(c,h*.46,561,102,danger)
    text('The duel is lost',c,h*.46+39,29,danger,'Cinzel')
    text('Press '+cast+' to retry this phase with tokens restored',c,h*.46+75,20,ivory,'Barlow',539)
  }
}
function battleCard(p,x,y,color){
  meter(x,y+39,431,p.hp/p.maxHp,p.hit?ivory:color)
  if(!p.hp){text('Down',x,y+75,23,danger,'Cinzel');return}
  const status=p.guard?'Shielded':p.ward?'Ward in '+p.ward.toFixed(1)+' s':p.tokens?memories[p.next]:''
  text(Math.ceil(p.hp)+' HP   ·   '+Math.floor(p.mana)+' mana'+(status?'   ·   '+status:''),x,y+68,17,ivory,'Barlow',422)
  if(p.charge){
    meter(x,y+78,431,p.charge,p.charge===1?mint:gold)
    text('Charge   '+Math.round(p.charge*100)+'%',x,y+104,17,p.charge===1?mint:gold)
  }
}
function boxingHud(game,ids,keyboard,c,h,seat){
  const {players,stage,punches,boss}=game
  const ready=stage==='boxingReady',miss=stage==='boxingMiss',won=stage==='knockout'
  const team=players.length>1
  const hue=won?mint:miss||boss.punches>=punchGoal*.9?danger:gold
  strip(c,17,636,105,hue)
  if(ready||miss||won){
    text(won?'Knockout!':miss?'Aster wins':'Lefty & Righty',c,61,32,hue,'Cinzel',605)
    const goal='Beat Aster to '+punchGoal+' punches'+(team?' together':'')+'. Throw the first punch to begin.'
    const result=(team?'Team':'You')+'  '+punches+'   ·   Aster  '+boss.punches
    text(ready?goal:result+(miss?'   ·   Punch again to retry':''),c,99,21,ivory,'Barlow',606)
  }else{
    text(team?'Team':'You',c-285,55,23,mint,'Cinzel',100,'left')
    text(String(punches),c-133,57,34,ivory)
    text('First to '+punchGoal,c,54,20,gold,'Cinzel',148)
    text(String(boss.punches),c+133,57,34,ivory)
    text('Aster',c+285,55,23,danger,'Cinzel',100,'right')
    meter(c-149,81,274,punches/punchGoal,mint)
    meter(c+149,81,274,boss.punches/punchGoal,danger)
  }
  players.forEach((p,i)=>{
    if(seat>=0&&i!==seat)return
    const x=seat<0&&team?c+(i?231:-231):c,y=h-108,slot=seat<0?i:0
    const hero=heroes[ids[i]]
    strip(x,y,414,89,hero.color)
    text((team?'P'+(i+1)+'   ·   ':'')+hero.name,x-182,y+31,20,hero.color,'Cinzel',190,'left')
    text(p.punches+(p.punches===1?' hit':' hits'),x+182,y+31,20,gold,'Barlow',145,'right')
    for(const side of [-1,1]){
      const left=side===-1,lit=(left?p.leftTime:p.rightTime)>.08
      const key=playerKey(keyboard,slot,left?'punchLeft':'punchRight')
      const px=x+side*96
      ctx.fillStyle=lit?hero.color:'#ffffff13'
      ctx.fillRect(px-90,y+42,180,36)
      text(key+'   '+(left?'Left':'Right'),px,y+67,20,lit?'#080e18':ivory,'Barlow',165)
    }
  })
}
function partyStatus(game,ids,seat,w,h,camera,party,roster){
  const {players,stage,round}=game
  const battle=stage==='duel'||stage==='fallen',trail=stage==='trail'||stage==='end'
  for(const [i,p] of players.entries()){
    const hero=heroes[ids[i]],name=roster?.[i].name||'P'+(i+1)
    if((battle&&p.hp)||trail||stage==='tunnel'){
      label.copy(party[i].root.position)
      // Leave the incoming gate clear in the player's lane.
      const tunnel=stage==='tunnel'
      label.y=tunnel?0:2.45
      label.project(camera)
      const x=w*(1+label.x)*.5,y=h*(1-label.y)*.5+(tunnel?34:0)
      if(Math.abs(label.x)<=1&&Math.abs(label.z)<=1){
        const tag=name+(i===seat?' · You':'')
        ctx.font='600 15px Barlow'
        const width=Math.ceil(ctx.measureText(tag).width)+12,edge=width/2+10
        const center=Math.max(edge,Math.min(w-edge,x))
        strip(center,y-20,width,25,hero.color)
        text(tag,center,y-2,15,hero.color)
      }
    }
    if(i===seat||trail)continue
    const score=battle?(p.hp?Math.ceil(p.hp)+' HP':'Down'):
      stage.startsWith('boxing')||stage==='knockout'?p.punches+(p.punches===1?' hit':' hits'):
      stage==='ready'?(p.ready?'Ready':'Waiting'):
      round===2?p.insideTime.toFixed(1)+' s':round===1?p.taps+(p.taps===1?' puff':' puffs'):
      p.released?'Released':p.held?'Holding':'—'
    const x=w-150,y=h-54-(i<seat?i:i-1)*43
    strip(x,y,244,37,hero.color)
    text(roster?name:name+'   '+hero.name,x-110,y+24,17,hero.color,'Barlow',132,'left')
    text(score,x+110,y+24,17,ivory,'Barlow',82,'right')
  }
}
export function emberHud(game,ids,keyboard,fps,flame,seat=-1,camera,party,roster){
  const online=seat>=0
  const {stage,age,players,round,cue}=game
  const duo=!online&&players.length===2
  const k=Math.min(1.5,innerWidth/1152,innerHeight/720)
  const w=innerWidth/k,h=innerHeight/k,c=w/2
  ctx.clearRect(0,0,innerWidth,innerHeight);ctx.save();ctx.scale(k,k);ctx.shadowColor='#040414';ctx.shadowBlur=4
  const intro=stage==='escape',cinema=cue||intro
  if(online&&ids.length>1&&!cinema&&stage!=='duelReady'&&stage!=='split')partyStatus(game,ids,seat,w,h,camera,party,roster)
  if(cinema){
    fog(w,h,game.clock,stage==='smoke'?clamp((age-2.6)/3.35):intro?1-age/1.7:0)
    ctx.fillStyle='#050912f5';ctx.fillRect(0,0,w,53);ctx.fillRect(0,h-97,w,97)
    const campus=cue&&['college','spark','comets','bloom','eclipse'].includes(stage)
    text(intro?'IV    ·    BEYOND THE VEIL':campus?'STARLING COLLEGE    ·    YEARS EARLIER':'III    ·    THE LAST DRAW',c,33,18,gold,'Cinzel')
    text('Enter / Y    Skip',w-24,32,16,ivory,'Barlow',164,'right')
    if(stage==='gloves'&&age>=4.8){
      text('Lefty & Righty',c,h-41,26,gold,'Cinzel')
    }else if(cue){
      text('Aster',c,h-64,22,ghost,'Cinzel')
      text(cue[2],c,h-28,24,ivory,'Barlow',w-85)
    }else text('Find the three echoes left in Aster’s wake.',c,h-40,25)
    if(stage==='terms'||stage==='eclipse'){
      ctx.fillStyle='#f8dcab';ctx.globalAlpha=clamp((age-cue[1]+.65)/.65);ctx.fillRect(0,0,w,h)
    }
    if(stage==='college'){
      ctx.fillStyle='#f8dcab';ctx.globalAlpha=clamp(1-age/.6);ctx.fillRect(0,0,w,h)
    }
  }else if(stage==='trail'||stage==='end'){
    strip(c,20,530,87,mint)
    text('Beyond the Veil',c,55,28,gold,'Cinzel')
    text('Walk through the echoes   ·   '+game.traces.filter(t=>t.found).length+' / 3',c,88,21)
    strip(c,h-72,duo?520:390,48);text('Move with '+partyKey(keyboard,duo,'move'),c,h-41,19,ivory,'Barlow',duo?500:370)
  }else if(stage.startsWith('boxing')||stage==='knockout'){
    boxingHud(game,ids,keyboard,c,h,seat)
  }else if(stage==='duelReady'){
    strip(c,h-83,440,56)
    text('Press '+partyKey(keyboard,duo,'primary')+' to begin',c,h-46,24,gold,'Barlow',416)
  }else if(stage==='split'){
    strip(c,19,535,86,ghost)
    text('“'+game.voice+'”',c,56,28,ghost,'Cinzel')
    text('Defeat Aster and both clones',c,86,21)
    text('Enter / Y    Skip',w-24,32,16,ivory,'Barlow',164,'right')
  }else{
    const battle=stage==='duel'||stage==='fallen'
    if(battle)battleBanner(game,c,h,partyKey(keyboard,duo,'primary'))
    else{contestBanner(game,c);drawSignal(game,k,flame)}
    players.forEach((p,i)=>{
      if(online&&i!==seat)return
      const hero=heroes[ids[i]],x=online||players.length===1?c:c+(i?.5:-.5)*520
      const color=hero.color,slot=online?0:i,height=battle?114:106,y=h-height-14
      strip(x,y,480,height,color)
      text((players.length>1?'P'+(i+1)+'  ·  ':'')+hero.name,x-215,y+29,21,color,'Cinzel',220,'left')
      text(p.tokens+'  ◆  Tokens',x+215,y+29,18,gold,'Barlow',198,'right')
      if(battle)battleCard(p,x,y,color)
      else contestCard(game,p,x,y,keyboard,slot)
    })
  }
  if(stage==='ready'&&round===0&&age<.4){
    ctx.fillStyle='#f8dcab';ctx.globalAlpha=1-age/.4;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1
  }
  if(fps)text(fps+' FPS',28,32,16,ivory,'Barlow',120,'left')
  ctx.restore()
}
