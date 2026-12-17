import {Vector3} from 'three'
import heroes from './magic.json'
const tag=new Vector3()
const ink='#051327df',white='#fff9ed',gold='#ffd892',ice='#84edff',mint='#83ffd6',coral='#ff9581'
const ctx=document.getElementById('hud').getContext('2d')
function text(t,x,y,n,color=white,font='Barlow',align='center',width=innerWidth){
  ctx.fillStyle=color;ctx.textAlign=align;ctx.font='600 '+n+'px '+font;ctx.fillText(t,x,y,width)
}
function box(x,y,w,h,color){
  ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
}
function ribbon(x,y,w,h){
  ctx.fillStyle=ink;ctx.beginPath()
  ctx.moveTo(x-w/2-10,y+h/2);ctx.lineTo(x-w/2,y);ctx.lineTo(x+w/2,y)
  ctx.lineTo(x+w/2+10,y+h/2);ctx.lineTo(x+w/2,y+h);ctx.lineTo(x-w/2,y+h);ctx.fill()
  box(x-w/2,y,w,1,gold)
}
function meter(x,y,w,n,tint){
  box(x,y,w,5,'#a9c2d340');box(x,y,w*Math.max(0,Math.min(n,1)),5,tint)
}
function pursuit(r,c){
  const remaining=Math.max(0,Math.ceil(r.limit-r.time)),t=r.target
  const clock=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
  const progress=Math.max(0,Math.min(1,1-r.gap/r.startGap))
  const gaining=r.closing>0,rate=Math.round(Math.abs(r.closing))
  ribbon(c,16,452,82)
  text('Catch Aster',c-209,43,21,gold,'Cinzel','left')
  text(Math.ceil(r.gap)+' m gap',c+24,43,21)
  text(clock,c+209,44,26,remaining<=30?coral:white,'Barlow','right')
  meter(c-208,55,416,progress,t.slow?ice:gold)
  ctx.save();ctx.translate(c-208+416*progress,57.5);ctx.rotate(Math.PI/4)
  box(-5,-5,10,10,white);ctx.restore()
  text(rate?(gaining?'Closing at ':'Losing ')+rate+' m/s':'Matching speed',c-209,85,17,rate&&!gaining?coral:mint,'Barlow','left')
  text(t.slow?'Aster slowed  ·  '+t.slow.toFixed(1)+'s':'Hit Aster with spells to slow him',c+209,85,16,t.slow?ice:white,'Barlow','right')
}
function riderPanel(r,i,hero,x,y,controls){
  const p=r.players[i],color=hero.color
  const labels=controls.split('  ·  ')
  const dx=r.target.x-p.x,dy=r.target.y-p.y
  const steer=Math.abs(dx)>(r.phase==='dragon'?8:r.phase==='race'?5:6)?(dx<0?'left':'right'):(dy>0?'up':'down')
  ribbon(x,y,400,141)
  text((r.players.length>1?'P'+(i+1)+'  ':'')+hero.name,x-187,y+24,18,color,'Cinzel','left')
  text(!p.hp?'Down':p.locked?'Target locked':'Fly '+steer+' to lock',x+8,y+24,16,p.hp&&p.locked?mint:gold)
  text(Math.round(p.speed*3.6)+' km/h',x+187,y+24,16,white,'Barlow','right')
  const defense=p.guard?'  ·  Guard':p.shield?'  +'+Math.ceil(p.shield)+' ward':''
  text(Math.ceil(p.hp)+' HP'+defense,x-187,y+46,14,defense?ice:white,'Barlow','left',116)
  text(Math.floor(p.mana)+' mana',x-60,y+46,14,ice,'Barlow','left')
  text(p.turbo?'Surge':p.drift>=.25?'Release drift':p.haste?'Haste  '+p.haste.toFixed(1)+'s':'Drift',x+67,y+46,14,gold,'Barlow','left')
  meter(x-187,y+52,117,p.hp/p.maxHp,p.hit?white:coral)
  meter(x-60,y+52,117,p.mana/p.maxMana,ice)
  meter(x+67,y+52,120,p.turbo?1:p.drift,p.turbo?ice:gold)
  box(x+97,y+50,2,9,white)
  for(let j=0;j<3;j++){
    const slot=j===2?p.selected:j,spell=hero.spells[slot],sx=x+127*(j-1)
    const seeds=spell.kind==='sentry'&&p.sentry.ammo
    const cd=p.cds[slot],active=p.cast>0&&slot===p.lastSlot
    box(sx-60,y+68,120,43,active?color+'44':'#a9c2d314')
    box(sx-60,y+66,120*(seeds?seeds/100:Math.max(0,1-cd/spell.cooldown)),2,j===2?gold:color)
    text(spell.name,sx,y+85,15,cd&&!active&&!seeds?'#bdc9d7':white,'Barlow','center',116)
    text(seeds?seeds+' seeds left':cd>.5?cd.toFixed(1)+'s':labels[2+j],sx,y+104,14,cd>.5?white:gold,'Barlow','center',115)
  }
  const flight=labels.slice(0,2).concat(labels.slice(5)).join('   ·   ')
  text(flight,x,y+132,15,'#def1ff','Barlow','center',380)
  if(p.noticeTime>0&&p.notice){
    ribbon(x,y-36,282,29)
    text(p.notice,x,y-16,16,color,'Barlow','center',276)
  }
}
function flightTip(r,c,v,warning,seat){
  let title='',hint=''
  if(warning){
    title=warning
  }else if(r.phase==='race'){
    const rail=r.players.some((p,i)=>(seat<0||seat===i)&&p.hp&&Math.abs(p.x)>8.2)
    if(rail){
      title='Steer away from the rail'
      hint='Flying near the edge costs speed'
    }else if(r.time<6){
      title='Your unicorn accelerates automatically'
      hint='Fly toward Aster and cast to slow him'
    }else if(r.closing<=0){
      title='Dodge the clouds and lightning'
      hint='Stay on course to regain speed'
    }else if(r.time<16){
      title='Hold drift as you steer into a turn'
      hint='Release at the white mark for a burst'
    }
  }else if(r.phaseTime<7){
    title='Stay behind your target to lock on'
    hint='Hold cast and dodge the marked strikes'
  }
  if(title){
    ribbon(c,v-88,284,hint?62:39)
    text(title,c,v-62,17,warning?coral:gold,'Barlow','center',280)
    if(hint)text(hint,c,v-40,15,white,'Barlow','center',280)
  }
}
export function skyHud(r,ids,controls,cinema,caption,fade,fps,split,warning,saved,cameras,party,onlineSeat=-1,watched=-1,first=false,roster){
  const online=onlineSeat>=0
  const g=ctx,w=innerWidth,h=innerHeight,k=Math.min(1.35,w/1170,h/720)
  g.clearRect(0,0,w,h);g.save()
  const v=h/k,u=w/k,c=u/2
  g.scale(k,k)
  g.shadowColor='#051027';g.shadowBlur=4
  if(cinema){
    box(0,0,u,50,'#030917');box(0,v-74,u,74,'#030917')
    text('II     ·     S T O R M F L I G H T',c,31,15,gold)
    text('Enter / Y    Skip',u-24,31,15,white,'Barlow','right')
    if(caption){
      text(caption[0],c,v-46,16,gold,'Cinzel')
      text(caption[1],c,v-18,21)
    }
  }else{
    if(split)box(c-1,0,2,v,'#e9cc98c0')
    const chase=r.phase==='race',inputs=controls.split('   /   ')
    if(chase){
      pursuit(r,c)
      if(!saved)text('Session only · storage unavailable',c,164,16)
    }else{
      ribbon(c,18,438,65)
      text(r.phase==='aster'?'Aster, the Unbound':'Vyr, the Storm Drake',c,43,20,gold,'Cinzel')
      meter(c-199,54,398,r.target.hp/r.target.maxHp,'#ff735d')
      text(Math.ceil(Math.max(0,r.target.hp))+' / '+r.target.maxHp,c,76,14)
    }
    const left=r.turn<0
    if(Math.abs(r.turn)>.18){
      const sharp=Math.abs(r.turn)>.55
      ribbon(c,107,156,32)
      text((left?'‹‹  ':'')+(sharp?'Sharp ':'Bank ')+(left?'left':'right')+(left?'':'  ››'),c,129,18,sharp?gold:white)
    }
    for(const [i,p] of r.players.entries()){
      const hero=heroes[ids[i]],color=hero.color
      if(p.hit>0&&(!online||watched===i)){
        const amount=Math.min(.4,p.hit*.62)
        const min=split?c*i:0,width=split?c:u
        const vignette=g.createRadialGradient(min+width*.5,v*.5,v*.29,min+width*.5,v*.5,Math.hypot(width,v)*.5)
        vignette.addColorStop(0,'transparent');vignette.addColorStop(1,'rgba(227,35,53,'+amount+')')
        box(min,0,width,v,vignette)
      }
      if(i===0||split){
        const boss=r.target,world=r.path(boss.d),width=split?c:u
        tag.set(world.x+boss.x,world.y+boss.y+1.5,world.z).project(cameras[i])
        if(Math.abs(tag.x)>.93){
          const tx=width*i+(tag.x>0?width-42:42)
          const ty=Math.min(v-219,Math.max(152,v*.5*(1-tag.y)))
          ribbon(tx,ty-17,46,32)
          text(tag.x>0?'››':'‹‹',tx,ty+7,26,gold)
        }
      }
      if(!split&&ids.length>1&&p.hp>0&&(!online||!first||i!==watched)){
        tag.copy(party[i].root.position);tag.y+=3.5;tag.x+=p.bank*1.2;tag.project(cameras[0])
        const tx=c*(1+tag.x),ty=v*.5*(1-tag.y)
        if(tag.z>-1&&tag.z<1&&ty>22&&ty<v-160&&tx>=0&&tx<=u){
          const name=roster?.[i].name||'P'+(i+1)
          ctx.font='600 14px Barlow'
          const width=Math.max(32,Math.ceil(ctx.measureText(name).width)+16)
          const x=Math.max(width/2,Math.min(u-width/2,tx))
          box(x-width/2,ty-16,width,21,ink)
          text(name,x,ty,14,color)
        }
      }
      if(!online||i===onlineSeat)riderPanel(r,i,hero,!online&&i?u-223:223,v-158,online?inputs[0]:inputs[i]||inputs[0])
      else{
        const x=u-145,y=v-57-(i<onlineSeat?i:i-1)*47
        ribbon(x,y,230,42)
        text(roster?.[i].name||'P'+(i+1)+'   '+hero.name,x-102,y+21,16,color,'Barlow','left',126)
        text(!p.hp?'Down':watched===i?'Watching':Math.ceil(p.hp)+' HP',x+102,y+21,15,white,'Barlow','right')
        meter(x-102,y+28,204,p.hp/p.maxHp,p.hit?white:color)
      }
    }
    flightTip(r,c,v,warning,online?watched:-1)
  }
  if(fps)text(fps+' fps',22,32,16,white,'Barlow','left')
  if(fade>0){g.globalAlpha=Math.min(1,fade);box(0,0,u,v,'#d9f6ff')}
  g.restore()
}
