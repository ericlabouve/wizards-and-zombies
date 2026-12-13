import heroes from './magic.json'
import {memories,spread,punchGoal} from './embersTrial.js'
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
const contests=['The Last Draw','Rapid Puffs','Ring Catch']
const commands=['Hold until Aster’s flame goes out. Release within 0.85 seconds.','Tap and release 21 times in 10 seconds to beat Aster’s 20 puffs.','Catch 8 of 16 smoke rings in your lane to beat Aster’s 7.']
function drawSignal(game,k){
  if(!game.flame)return
  const {stage,delay,age,limit}=game
  const x=game.flame.x/k,y=game.flame.y/k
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
  const taps=stage==='taps',rings=stage==='rings',draw=stage==='draw'
  const release=draw&&age>=delay,miss=stage==='miss',win=stage==='reward'
  if(taps||rings){
    const time=Math.max(0,limit-age),color=time<=3?danger:gold
    strip(c,15,656,77,color)
    text(contests[round],c-214,54,22,gold,'Cinzel',189)
    text(time.toFixed(1)+' s',c,57,31,color)
    text('Aster   '+(taps?boss.taps+' puffs':boss.catches+' rings'),c+214,54,23,ghost)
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
      (players.length===2?'Best score earns 3 tokens. Tied wizards both win.':'You earned 3 tokens for spells and wards.')
  }else if(draw){
    title=release?'Release now!':'Hold steady'
    info='Watch Aster’s flame. Release as soon as it goes out.'
  }else if(stage==='inhale'){
    title='Get ready to move'
    info='Steer into your rings. No need to hold the trigger.'
  }
  text(title,c,85,30,tint,'Cinzel',690)
  if(release)meter(c,109,573,1-(age-delay)/limit,mint)
  else text(info,c,119,21,ivory,'Barlow',694)
}
function contestCard(game,p,x,y,pad){
  const {stage,round}=game
  const key=pad?'RT':'left click or F',move=pad?'Left stick':'A / D'
  const score=round===1?p.taps+(p.taps===1?' puff':' puffs'):p.catches+(p.catches===1?' ring':' rings')
  const tap=pad?'Tap RT':'Click or tap F'
  let main,detail,color=gold,n=24
  if(stage==='ready'){
    main=p.ready?'Ready  ·  Waiting for partner':(round?tap:'Hold '+key)+' to begin'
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
    detail=round===0?'Released '+Math.round((p.draw-game.delay)*1000)+' ms after Aster':score+'   ·   Aster '+(round===1?game.boss.taps:game.boss.catches)
    color=p.bonus?mint:ivory
  }else if(stage==='inhale'){
    main=move+'   ·   Steer left and right'
    detail='Stay in your lane'
  }else{
    const taps=stage==='taps',flash=taps?p.puff:p.catchFlash
    main=score
    n=24+Math.round(4*flash)
    detail=taps?tap+'   ·   Reach 21 puffs':move+'   ·   Steer into 8 rings'
    if(flash>0||(taps?p.taps>=21:p.catches>=8))color=mint
  }
  text(main,x,y+62,n,color,'Barlow',430)
  text(detail,x,y+90,18,ivory,'Barlow',429)
}
function briefing(game,c,h,keyboard){
  const mixed=keyboard&&game.players.length===2
  const keys=(kb,pad)=>!keyboard?pad:mixed?kb+'  /  '+pad:kb
  const cast=keys('Left click or F','RT'),top=h/2-209
  strip(c,top,784,418)
  text('The smoke duel',c,top+50,34,gold,'Cinzel')
  text('Aster   “'+game.voice+'”',c,top+87,21,ghost)
  const row=(y,key,action)=>{
    text(key,c-126,top+y,20,mint,'Barlow',228,'right')
    text(action,c-99,top+y,20,ivory,'Barlow',457,'left')
  }
  row(136,keys('WASD','Left stick'),'Move to dodge incoming spells.')
  row(174,cast,'Charge up to 2 s. Release to fire  ·  3 mana')
  row(212,keys('E','RB'),'Hold as you release to infuse a shot  ·  1 token')
  row(250,keys('Right click','LB'),'Raise a ward while not charging  ·  1 token')
  text('Charging slows you down and increases damage taken up to 2×.',c,top+301,21,danger)
  text('Auto-aim targets the nearest foe. Every third volley summons a brute.',c,top+333,19,ivory,'Barlow',750)
  text(!keyboard?'Press RT to begin':mixed?'Click, press F or RT to begin':'Click or press F to begin',c,top+387,24,gold)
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
    text('Brute summoned   ·   Dodge the red circle',c,119,18,danger)
  }
  if(game.stage==='fallen'){
    strip(c,h*.46,561,102,danger)
    text('The duel is lost',c,h*.46+39,29,danger,'Cinzel')
    text('Press '+cast+' to retry this phase with tokens restored',c,h*.46+75,20,ivory,'Barlow',539)
  }
}
function battleCard(p,x,y,pad,color){
  meter(x,y+39,431,p.hp/p.maxHp,p.hit?ivory:color)
  if(!p.hp){text('Down',x,y+95,25,danger,'Cinzel');return}
  const key=pad?'RT':'left click or F',move=pad?'Left stick':'WASD',q=p.charge
  const status=p.guard?'Shielded':p.ward?'Ward in '+p.ward.toFixed(1)+' s':'Drift ±'+spread(p).toFixed(1)+' m'
  text(Math.ceil(p.hp)+' HP    ·    '+Math.floor(p.mana)+' mana    ·    '+status,x,y+68,17)
  const call=q?'Release '+key+' to fire   ·   '+Math.round(q*100)+'%   ·   '+(1+q).toFixed(1)+'× damage taken':'Hold '+key+' to charge, release to fire'
  text(call,x,y+94,19,q===1?mint:q?danger:gold,'Barlow',442)
  meter(x,y+104,431,q,q===1?mint:gold)
  const prompt=move+' to move'
  if(p.tokens){
    text(prompt+'   ·   '+(pad?'LB':'Right click')+' to ward   ·   1 token',x,y+134,17)
    text('Hold '+(pad?'RB':'E')+' on release   ·   '+memories[p.next]+'   ·   1 token',x,y+157,17,ghost,'Barlow',434)
  }else text(prompt+'   ·   Auto-aim nearest enemy',x,y+142,18)
}
function boxingHud(game,ids,keyboard,c,h){
  const {players,stage,punches,punchLimit,age}=game
  const ready=stage==='boxingReady',miss=stage==='boxingMiss',won=stage==='knockout'
  const remaining=ready?punchLimit:Math.max(0,punchLimit-age)
  const duo=players.length===2
  const hue=won?mint:miss||remaining<=4?danger:gold
  strip(c,17,636,105,hue)
  if(ready||miss||won){
    text(won?'Knockout!':miss?'Time up   ·   '+punches+' / '+punchGoal:'Lefty & Righty',c,61,32,hue,'Cinzel',605)
    const goal='Land '+punchGoal+' punches'+(duo?' together':'')+' in '+punchLimit+' seconds.'
    text(won?punchGoal+' punches landed':miss?'Punch again to retry this round':goal+' First punch starts the clock.',c,99,21,ivory,'Barlow',606)
  }else{
    text(duo?'Team hits':'Hits',c-215,61,22,gold,'Cinzel')
    text(punches+' / '+punchGoal,c,66,38,punches>=90?mint:ivory)
    text(remaining.toFixed(1)+' s',c+215,63,27,hue)
    meter(c,86,575,punches/punchGoal,mint)
    meter(c,101,575,remaining/punchLimit,hue)
  }
  players.forEach((p,i)=>{
    const x=duo?c+(i?231:-231):c,y=h-108,pad=i||!keyboard
    const hero=heroes[ids[i]]
    strip(x,y,414,89,hero.color)
    text((duo?'P'+(i+1)+'   ·   ':'')+hero.name,x-182,y+31,20,hero.color,'Cinzel',190,'left')
    text(p.punches+' hits',x+182,y+31,20,gold,'Barlow',145,'right')
    for(const side of [-1,1]){
      const left=side===-1,lit=(left?p.leftTime:p.rightTime)>.08
      const key=pad?left?'LT':'RT':left?'F or LMB':'J or RMB'
      const px=x+side*96
      ctx.fillStyle=lit?hero.color:'#ffffff13'
      ctx.fillRect(px-90,y+42,180,36)
      text(key+'   '+(left?'Left':'Right'),px,y+67,20,lit?'#080e18':ivory,'Barlow',165)
    }
  })
}
export function emberHud(game,ids,keyboard,fps){
  const {stage,age,players,round,cue}=game
  const k=Math.min(1.5,innerWidth/1152,innerHeight/720)
  const w=innerWidth/k,h=innerHeight/k,c=w/2
  ctx.clearRect(0,0,innerWidth,innerHeight);ctx.save();ctx.scale(k,k);ctx.shadowColor='#040414';ctx.shadowBlur=4
  const intro=stage==='escape',cinema=cue||intro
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
    strip(c,h-72,390,48);text('Move with WASD or the left stick',c,h-41,19)
  }else if(stage.startsWith('boxing')||stage==='knockout'){
    boxingHud(game,ids,keyboard,c,h)
  }else if(stage==='briefing'){
    briefing(game,c,h,keyboard)
  }else if(stage==='split'){
    strip(c,19,535,86,ghost)
    text('“'+game.voice+'”',c,56,28,ghost,'Cinzel')
    text('Defeat Aster and both clones',c,86,21)
    text('Enter / Y    Skip',w-24,32,16,ivory,'Barlow',164,'right')
  }else{
    const battle=stage==='duel'||stage==='fallen'
    if(battle)battleBanner(game,c,h,!keyboard?'RT':players.length===2?'click, F or RT':'click or F')
    else{contestBanner(game,c);drawSignal(game,k)}
    players.forEach((p,i)=>{
      const hero=heroes[ids[i]],x=players.length===1?c:c+(i?.5:-.5)*520
      const color=hero.color,pad=i||!keyboard,height=battle?172:106,y=h-height-14
      strip(x,y,480,height,color)
      text((players.length===2?'P'+(i+1)+'  ·  ':'')+hero.name,x-215,y+29,21,color,'Cinzel',220,'left')
      text(p.tokens+'  ◆  Tokens',x+215,y+29,18,gold,'Barlow',198,'right')
      if(battle)battleCard(p,x,y,pad,color)
      else contestCard(game,p,x,y,pad)
    })
  }
  if(stage==='ready'&&round===0&&age<.4){
    ctx.fillStyle='#f8dcab';ctx.globalAlpha=1-age/.4;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1
  }
  if(fps)text(fps+' FPS',28,32,16,ivory,'Barlow',120,'left')
  ctx.restore()
}
