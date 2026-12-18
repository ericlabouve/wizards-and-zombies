import {regentHUD} from './inkStroke.js'
import {bellDiverHUD} from './bellDivers.js'
import {orreryHUD,orreryRadar} from './orreryTide.js'
import {consoleView} from './graphics.js'
import {pyreHeight} from './pyreHeight.js'
import {shoreMap,nextSeal} from './orreryRoutes.js'
import {courtHeight} from './orreryHeight.js'
import {mirrorSites} from './abbeyMirrors.js'
import heroes from './magic.json'
import dungeon from './adventureLayout.json'
import meadow from './adventureMeadowLayout.json'
import {chambers} from './adventureStory.js'
import maps from './endlessMaps.js'
import {bindings,keyboardId,padId,keyLabel} from './controls.js'
export const dragonNames=['Giltmaw','Kilnspine','Hollowbough',null,'Asterion']
const courtCue=['','Resonance · Jump the ring','Pendulum · Leave the mark','Undertow · Sidestep','Meridian · Stand on a dial','Starfall · Leave the marks','Midnight · Stand on a dial','Sunbreak · Get out','Moonfall · Get in','The Shears · Jump the blades']
const moveNames=courtCue.map(cue=>cue.split(' · ')[0])
function courtSafe(d,duo=false){
  const alive=d[36]>0,other=duo&&d[52]>0
  return (alive||other)&&(!alive||d[3452]===1)&&(!other||d[3453]===1)
}
const courtState=['','','Awakening','Pursuing','','Striking','Staggered']
function courtWarning(d,duo=false){
  if(d[1850]!==4)return courtState[d[1850]]
  const move=d[3233]
  if(d[1990]===6&&(move===4||move===6))return courtSafe(d,duo)?'Reversal · On the dial':'Reversal · Find a dial or slam the clock'
  if(courtSafe(d,duo))return moveNames[move]+(move===4||move===6?' · On the dial':' · Clear')
  if(duo&&d[36]>0&&d[52]>0&&(d[3452]===1||d[3453]===1))
    return (d[3452]===1?'P2':'P1')+' · '+courtCue[move].split(' · ')[1]
  return courtCue[move]
}
const court=['','The Bell Prior','Sirocco','Asterion','The Syzygy','The Last Astronomer','The Last Hour']
export const guardianName=(map,round)=>map===4?court[round]:round===5?'Big Daddy':round===4?'Big Mamma':dragonNames[map]
const canvas=document.getElementById('hud'),g=canvas.getContext('2d')
const clamp01=v=>Math.min(1,Math.max(0,v))
const gold='#f6d28e',ivory='#fff3db',dark='#030c18cc'
const glyph=[
  'M24 1L28 18L43 9L31 23L47 25L30 29L38 43L24 32L10 43L18 29L1 25L17 23L5 9L20 18Z M24 17L29 25L24 31L19 25Z',
  'M24 3C23 15 35 14 33 25C38 23 39 21 39 19C51 44 23 49 14 40C4 29 13 15 19 13L18 24Q27 17 24 3Z M24 26Q36 39 24 42Q14 39 24 26Z',
  'M24 45V13M24 37L10 25L7 13M11 26L3 24M10 22L16 15L15 7M24 37L38 25L41 13M37 26L45 24M38 22L32 15L33 7M24 1L29 11L24 18L19 11Z',
  'M32 5A20 20 0 1 0 44 32A17 17 0 0 1 32 5Z M34 12L37 20L44 22L37 24L34 32L31 24L24 22L31 20Z'
]
export const sigil=i=>'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="'+glyph[i]+'"/></svg>'
const paths=glyph.map(d=>new Path2D(d))
const radarArrow=new Path2D('M0 -7L5 5L0 3L-5 5Z')
const arrows=['↑','↓','←','→']
const faceInk=['#b9df99','#ffaf99','#9dd5ff','#ffe09c']
const faceFill=['#183524','#502b2a','#173b54','#473b20']
const spellKeys=['primary','ward','special']
const openCount=Array.from({length:64},(_,mask)=>mask.toString(2).split('1').length-1)
const caps=new Map()
let fade,panel,cachedHeight=-1
export function sizeHUD(){
  const k=consoleView?Math.min(devicePixelRatio,1,1280/innerWidth,720/innerHeight):Math.min(devicePixelRatio,1.6)
  const w=Math.floor(innerWidth*k),h=Math.floor(innerHeight*k)
  if(canvas.width===w&&canvas.height===h&&g.getTransform().a===k)return
  canvas.width=w;canvas.height=h
  g.setTransform(k,0,0,k,0,0)
  cachedHeight=-1; widths.clear(); caps.clear()
}
canvas.addEventListener('contextrestored',()=>{
  cachedHeight=-1; widths.clear(); caps.clear()
  sizeHUD()
})
export function clearHUD(){
  if(consoleView)g.setTransform(canvas.width/innerWidth,0,0,canvas.height/innerHeight,0,0)
  g.clearRect(0,0,innerWidth,innerHeight)
}
// A single title card covers both halves of local split-screen.
export function courtTitle(d){
  if(d[1990]===6&&d[1850]===7){
    const t=d[1857],w=innerWidth,h=innerHeight,s=Math.min(w/1140,h/740)
    g.save()
    rect(0,0,w,h*.05,dark);rect(0,h*.95,w,h*.05,dark)
    g.globalAlpha=clamp01(t*9)*clamp01((1-t)*7)
    g.translate(w*.5,h*.83);g.scale(s,s)
    g.shadowColor='#100a26';g.shadowBlur=9
    text('The Last Hour',0,0,37,ivory,'center','Cinzel')
    text('“I was holding back the beginning.”',0,35,24,gold,'center')
    g.restore();return
  }
  if(d[1990]===5&&d[1850]===7){
    const t=d[3426],w=innerWidth,h=innerHeight
    g.save()
    const gleam=clamp01(1-Math.abs(t-.26)*17)
    if(gleam){g.globalAlpha=gleam*gleam;rect(0,0,w,h,'#fff4da');g.globalAlpha=1}
    g.fillStyle='#110b12';g.fillRect(0,0,w,h*.049);g.fillRect(0,h*.951,w,h*.049)
    g.globalAlpha=clamp01((t-.53)*7)*clamp01((1-t)*14)
    const shade=g.createLinearGradient(0,h*.63,0,h*.95)
    shade.addColorStop(0,'#10071000');shade.addColorStop(1,'#100710e8')
    rect(0,h*.63,w,h*.33,shade)
    g.translate(w*.5,h*.817);g.scale(Math.min(w/1200,h/760),Math.min(w/1200,h/760))
    g.shadowColor='#140914';g.shadowBlur=9
    text('The First Dawn',0,0,42,ivory,'center','Cinzel')
    text('The Last Astronomer has fallen   ·   '+d[1996]+' shards   ·   3 m pickup range',0,34,20,gold,'center')
    g.restore()
    return
  }
  if(d[3413]){
    const t=d[3414],rewind=d[3413]===4,abyss=d[3413]===1,strand=d[3413]===3
    const w=innerWidth,h=innerHeight,s=Math.min(w/1200,h/760)
    g.save()
    g.fillStyle='#010608';g.fillRect(0,0,w,h*.049);g.fillRect(0,h*.951,w,h*.049)
    const reveal=rewind&&t>=.49
    g.globalAlpha=rewind?clamp01((t-(reveal?.49:.04))*10)*clamp01(((reveal?1:.49)-t)*12):clamp01((t-.48)*6)*clamp01((1-t)*9)
    const shade=g.createLinearGradient(0,h*.64,0,h*.95)
    shade.addColorStop(0,'#01030500');shade.addColorStop(1,'#010305ed')
    rect(0,h*.64,w,h*.31,shade)
    g.translate(w*.5,h*.83);g.scale(s,s)
    g.shadowColor='#020421';g.shadowBlur=9
    if(rewind){
      text(reveal?'You cast the first shadow':'The sky runs backward',0,0,41,ivory,'center','Cinzel')
      text(reveal?'Your return began the eclipse. The dead remember.':'The clock breaks. Your first sunrise draws you back.',0,34,23,gold,'center')
      g.restore();return
    }
    text(strand?"Astra's World":abyss?'The Inverted Sea':'The Dead Engine',0,0,41,ivory,'center','Cinzel')
    const hint=!(d[26]&2)?'Northwest · Star Archive relic · +50% spell damage':
      !(d[26]&1)?'Northeast · Well of Hours · Heal and shield the party':'The last seals yield to the eclipse.'
    text(strand?'Jump again in midair to shatter the salt.':abyss?'The bell has broken the tide.':hint,0,33,21,gold,'center')
    g.restore();return
  }
  if(d[3281]>0){
    const left=d[3281],s=6.5-left
    const fade=clamp01((s-4.06)*3.8)*clamp01(left*3.8)
    const w=innerWidth,h=innerHeight
    g.save()
    g.fillStyle='#020815';g.fillRect(0,0,w,h*.049);g.fillRect(0,h*.951,w,h*.049)
    const horizon=g.createLinearGradient(0,h*.65,0,h*.97)
    horizon.addColorStop(0,'#03061700');horizon.addColorStop(1,'#030617ea')
    g.globalAlpha=fade;rect(0,h*.65,w,h*.32,horizon)
    g.translate(w*.5,h*.82);g.scale(Math.min(w/1200,h/760),Math.min(w/1200,h/760))
    g.shadowColor='#020421';g.shadowBlur=8
    text('Nacre’s Passage',0,0,42,ivory,'center','Cinzel')
    text('Find a pearl in every chamber to open the sky gate at Manta Quay',0,34,21,gold,'center')
    g.restore()
    return
  }
  const t=d[1857],arrive=d[1850]===12
  const fade=arrive?clamp01((1-t)*5):clamp01(t*5)
  const H=innerHeight,W=innerWidth,c=W*.5,scale=Math.min(W/1200,H/760)
  const y=H*.84
  g.save()
  g.globalAlpha=fade
  const curtain=g.createLinearGradient(0,H*.67,0,H)
  curtain.addColorStop(0,'#03061500');curtain.addColorStop(1,'#030615e3')
  rect(0,.67*H,W,.33*H,curtain)
  g.translate(c,y)
  g.scale(scale,scale)
  g.shadowColor='#020510';g.shadowBlur=6
  const a=arrive?clamp01(t*6):clamp01((1-t)*6)
  g.globalAlpha=fade*a
  const stage=d[1990]+(arrive?0:1)
  const title=arrive?court[stage]:stage===4?'The two moons align':'The final hour strikes'
  const w=arrive?200:134
  text(stage===4?'I V':'V',0,-18,17,gold,'center','Cinzel')
  for(const s of [-1,1])line(s*26,-24,s*w,-24,gold,1.15)
  text(title,0,26,arrive?38:28,ivory,'center','Cinzel')
  g.restore()
}
function text(t,x,y,size,color=ivory,align='left',face='Barlow'){
  g.fillStyle=color;g.font='600 '+size+'px '+face;g.textAlign=align;g.fillText(t,x,y)
}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function line(x,y,b,d,c,l=1){
  g.beginPath();g.moveTo(x,y);g.lineTo(b,d);g.strokeStyle=c;g.lineWidth=l;g.stroke()
}
function circle(x,y,r,c,fill=false){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2)
  if(fill){g.fillStyle=c;g.fill()}else{g.lineWidth=1.3;g.strokeStyle=c;g.stroke()}
}
function icon(i,x,y,s,color){
  g.save();g.translate(x-s/2,y-s/2);g.scale(s/48,s/48)
  g.lineWidth=2;g.strokeStyle=color;g.stroke(paths[i]);g.restore()
}
const widths=new Map()
document.fonts?.addEventListener('loadingdone',()=>{widths.clear();caps.clear();spellLayout=undefined})
function labelWidth(label,size){
  const key=size+'|'+label
  if(!widths.has(key)){
    g.font='600 '+size+'px Barlow'
    widths.set(key,Math.ceil(g.measureText(label).width))
  }
  return widths.get(key)
}
function capLabel(code,id){
  if(code==='Pad8'&&id==='xbox')return '▣'
  if(code==='Pad9'&&id==='xbox')return '☰'
  if(code==='Pad10')return 'LS'
  if(code==='Pad11')return 'RS'
  if(/^Pad1[2-5]$/.test(code))return arrows[Number(code.slice(3))-12]
  return keyLabel(code,id)
}
function capGeometry(code,id){
  const key=id+'|'+code
  let cap=caps.get(key)
  if(cap)return cap
  const label=capLabel(code,id),w=Math.max(23,labelWidth(label,13)+13)
  const pad=code.startsWith('Pad'),n=pad?Number(code.slice(3)):-1
  const face=n>=0&&n<4,stick=n===10||n===11
  const shape=new Path2D()
  if(face||stick)shape.arc(w/2,0,10.5,0,Math.PI*2)
  else if(n>=12){
    const cx=w/2
    const pts=[[-4,-10],[4,-10],[4,-4],[10,-4],[10,4],[4,4],[4,10],[-4,10],[-4,4],[-10,4],[-10,-4],[-4,-4]]
    pts.forEach(([x,y],i)=>i?shape.lineTo(cx+x,y):shape.moveTo(cx+x,y))
    shape.closePath()
  }else if(typeof shape.roundRect==='function')shape.roundRect(.5,-9.5,w-1,19,pad?7:3)
  else shape.rect(.5,-9.5,w-1,19)
  cap={shape,label,w,pad,n,stick,color:face?faceInk[n]:'#dfebee',fill:face?faceFill[n]:'#101e2a'}
  caps.set(key,cap)
  return cap
}
function capWidth(code,id){return capGeometry(code,id).w}
function keycap(code,id,x,y){
  const {shape,label,w,pad,n,stick,color,fill}=capGeometry(code,id)
  g.save();g.translate(x,y);g.shadowBlur=0;g.lineWidth=1.2;g.fillStyle=fill;g.strokeStyle=color
  g.fill(shape);g.stroke(shape)
  if(!pad)line(3,7,w-3,7,'#9ab1bf62')
  if(id==='xbox'&&n===8){
    g.strokeStyle=color;g.lineWidth=1.2
    g.strokeRect(w/2-5,-4,7.5,5.5);g.fillStyle=fill;g.fillRect(w/2-2,-1.5,7.5,5.5)
    g.strokeRect(w/2-2,-1.5,7.5,5.5)
  }else text(label,w/2,4.4,stick?10.5:13,color,'center')
  g.restore()
  return w
}
function prompt(codes,id,label,anchor,y,align='center',color=ivory,size=15){
  const capSpace=codes.reduce((sum,code)=>sum+capWidth(code,id)+5,0)
  const labelSpace=label?labelWidth(label,size)+4:0
  const width=capSpace-5+labelSpace+(label?5:0)
  let x=anchor-(align==='right'?width:align==='center'?width/2:0)
  for(const code of codes)x+=keycap(code,id,x,y)+5
  if(label)text(label,x+2,y+size*.32,size,color)
}
const radarLayouts=new WeakMap()
function radarLayout(map,mask){
  const unit=map===maps[1]?1.75:2.7
  let layout=radarLayouts.get(map)
  if(!layout){
    const walls=new Path2D()
    for(const b of map.blocks)walls.rect((b.x-b.w/2)*unit,(b.z-b.d/2)*unit,b.w*unit,b.d*unit)
    layout={walls,gates:[]}
    radarLayouts.set(map,layout)
  }
  if(!layout.gates[mask]){
    const path=new Path2D()
    map.gates.forEach((gate,i)=>{
      for(const gap of gate.openings){
        if((mask&(1<<i))&&(gap.from<0||(mask&(1<<gap.from))))continue
        const rx=gap.vertical?1:gap.w*unit*.5,rz=gap.vertical?gap.w*unit*.5:1
        path.rect(gap.cx*unit-rx,gap.cz*unit-rz,rx*2,rz*2)
      }
    })
    layout.gates[mask]=path
  }
  return layout
}
function radar(d,yaw,map,x,y){
  g.save();g.translate(x,y);g.shadowBlur=0
  circle(0,0,64,dark,true);circle(0,0,64,'#e0cb9d91')
  g.clip();g.rotate(-yaw)
  for(let j=0;j<2;j++)circle(0,0,21*(j+1),'#afdae422')
  const unit=map===maps[1]?1.75:2.7
  const paths=radarLayout(map===maps[4]?shoreMap(d[3412]|0,d[24]):map,d[24])
  g.save();g.translate(-d[32]*unit,-d[33]*unit)
  g.fillStyle='#a7bbce40';g.fill(paths.walls)
  g.fillStyle='#72e6ff';g.fill(paths.gates[d[24]])
  if(map===maps[4])orreryRadar(g,d,unit,map)
  if(map===maps[0])for(const [mx,mz,,room] of mirrorSites){
    const pair=room===2||room===3?12:18
    if((d[24]&pair)===pair)circle(mx*unit,mz*unit,4,pair===12?'#adfaff':'#dfadff')
  }
  if(d[3108])for(let i=3110;i<=3170;i+=20){
    if(d[i+4]>0)circle(d[i]*unit,d[i+1]*unit,i===3170?5:3,d[i+7]?'#ff9749':'#94ed92',true)
  }
  g.fillStyle='#ff6853';g.beginPath()
  for(let p=96;p<800;p+=16){
    if(d[p+4]<=0)continue
    const px=d[p]*unit,pz=d[p+1]*unit,r=d[p+6]===2?4:2.3
    g.moveTo(px+r,pz);g.arc(px,pz,r,0,Math.PI*2)
  }
  g.fill()
  g.restore()
  for(let i=1;i<(d[2439]||(d[1868]?1:4));i++){
    const p=32+16*i,dx=d[p]-d[32],dz=d[p+1]-d[33],hue=heroes[d[p+6]].color
    if(d[p+4]>0){circle(dx*unit,dz*unit,2.8,hue,true);continue}
    if(i>=d[2438])continue
    // Pin a rescue cross at the rim when a teammate falls beyond the radar.
    const scale=Math.min(unit,57/Math.hypot(dx,dz))
    g.save();g.translate(dx*scale,dz*scale);g.rotate(yaw)
    circle(0,0,6,dark,true)
    rect(-1.5,-5,3,10,hue);rect(-5,-1.5,10,3,hue)
    g.restore()
  }
  const route=map===maps[4]&&nextSeal(d)
  const mark=route?route.gap:map===meadow?(d[1981]<3?meadow.gates[d[1981]].openings[0]:meadow.entrance):map===dungeon?(d[1869]<5?map.gates[d[1869]].openings[0]:map.boss):map.chest
  const dx=(mark.cx??mark.x)-d[32],dz=(mark.cz??mark.z)-d[33],scale=Math.min(unit,57/Math.hypot(dx,dz))
  g.save();g.translate(dx*scale,dz*scale);g.rotate(.785)
  if(route){circle(0,0,6,dark,true);circle(0,0,6,gold)}
  rect(-3.5,-3.5,7,7,gold);g.restore()
  g.rotate(yaw);g.fillStyle='white';g.fill(radarArrow);g.restore()
}
const spellColors={
  Attack:'#ffae8f',Defense:'#95dbff',Healing:'#91e9a7',
  Control:'#d5b2ff',Summon:'#8fe7db',Support:'#f4d78c'
}
let spellLayout
function layoutSpellNotice(spell,width){
  const badge=spell.category.toUpperCase(),tint=spellColors[spell.category]??gold;
  const badgeWidth=labelWidth(badge,13)+18;
  const lines=[];
  let row='';
  for(const word of spell.description.split(' ')){
    const next=row?row+' '+word:word;
    if(row && labelWidth(next,16)>width-32){lines.push(row);row=word;}
    else row=next;
  }
  lines.push(row);
  return {spell,width,tint,badge,badgeWidth,lines};
}
function drawSpellNotice(spell,remaining,c,bottom,maxWidth){
  const width=Math.min(440,maxWidth),left=c-width/2;
  if(spellLayout?.spell!==spell || spellLayout.width!==width)spellLayout=layoutSpellNotice(spell,width);
  const {tint,badge,badgeWidth,lines}=spellLayout;
  const top=bottom-48-lines.length*19;
  g.save();g.globalAlpha=clamp01(remaining*4);
  rect(left,top,width,bottom-top,'#03101df0');
  rect(left,top,3,bottom-top,tint);
  text(spell.name,left+15,top+28,21,ivory,'left','Cinzel');
  const badgeLeft=left+width-13-badgeWidth;
  rect(badgeLeft,top+10,badgeWidth,21,tint);
  g.shadowBlur=0;
  text(badge,badgeLeft+badgeWidth/2,top+25,13,'#101a21','center');
  lines.forEach((line,i)=>text(line,left+16,top+51+i*19,16,'#deedf4'));
  g.restore();
}
// The bite's floor fan is below the horizon at eye level. A pair of
// closing fangs tracks only players currently inside the actual strike.
function fangWarning(d,seat,x,y){
  if(!d[3447+seat])return
  const due=clamp01(d[3428]/.75)
  const half=17+68*(1-due)
  g.save()
  g.translate(x,y)
  g.shadowBlur=7;g.shadowColor='#260511'
  for(const side of [-1,1]){
    g.save();g.scale(side,1);g.translate(half,0)
    g.beginPath()
    g.moveTo(0,12);g.quadraticCurveTo(10,4,5,-12)
    g.lineTo(18,-5);g.quadraticCurveTo(16,8,0,12)
    g.fillStyle='#ff6141';g.fill()
    g.lineWidth=1.6;g.strokeStyle='#fff3bf';g.stroke()
    g.restore()
  }
  g.restore()
}
function glassStatus(d,c,y,w,duo,seat){
  const phase=d[3427]
  if(!phase||phase===7)return
  const bound=d[3435]&&phase!==6,target=d[3440]
  const hunt=duo?'P'+(target+1)+' · Lure it to a dial':seat===target?'Lure it to a dial':'Hunting a teammate'
  const cue=phase===1?hunt:bound?(phase===2?'Dial primed':'Trapped · Double damage'):phase===2?(d[3428]>.78?'Jump now':'Leave the ring'):
    phase===3&&d[3428]<.6?'Breaching':phase===3||phase===4?'Strike the mask':phase===5?(d[3447]||duo&&d[3448]?'Dodge the bite':'Clear of the bite'):'Diving'
  const size=Math.min(334,w*.42),left=c-size/2
  const color=bound?'#9cffe3':phase===2||phase===5?'#ff9968':'#ffdeb0'
  rect(left-4,y,size+8,31,'#0b0c1ad9')
  g.save()
  g.fillStyle=color;g.font='600 16px Barlow';g.textAlign='center'
  g.fillText('Glass Newt  ·  '+cue,c,y+19,size-7)
  g.restore()
  rect(left,y+25,size*clamp01(d[3437]/d[3438]),3,color)
}

function groveStatus(d,x,y,duo=false){
  if(!d[3108])return
  if(d[3100]===1){
    const seconds=Math.ceil(d[3104])
    text('Briar Hollow  ·  Awakens in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),x,y,16,'#d9ffa9')
    return
  }
  for(let i=0;i<4;i++){
    const p=3110+20*i
    if(d[p+4]<=0||(!d[p+7]&&d[8]!==i+45&&!(duo&&d[2408]===i+45)))continue
    const hue=d[p+7]?'#ffad76':'#cbebb4'
    text(i===3?'Cursed Ent':['Truths','Peace','Team Up?'][i]+'  ·  '+(d[p+7]?'Hostile':'Guardian'),x,y,15,hue)
    rect(x,y+6,190,5,dark);rect(x,y+6,190*clamp01(d[p+4]/d[p+5]),5,hue)
    y+=32
  }
}
// bridge.cpp swaps the viewer with seat zero. Adventure's later chapters use lobby order.
function teammateName(online,i){
  return online?.players?.[i===online.seat?0:i]?.name
}
function teammateLabels(d,map,w,h,online){
  const {camera,project}=online
  for(let i=1;i<d[2438];i++){
    const actor=32+16*i,x=d[actor],z=d[actor+1],hero=heroes[d[actor+6]]
    const down=d[actor+4]<=0,ride=d[1971]&&d[2451]===i
    const height=(map===1?pyreHeight(x,z):map===4?courtHeight(x,z):0)+d[2500+8*i]+(ride?.66:map===4?(d[3250+i*3]?.37:d[3381+8*i]):0)+(down?.88:2.2)
    project.set(x,height,z).project(camera)
    if(Math.abs(project.z)>1||Math.abs(project.x)>.9||Math.abs(project.y)>.82)continue
    const label=(teammateName(online,i)||hero.name)+(down?'  ·  Down':'')
    const width=labelWidth(label,14)+16,edge=width/2+4
    const px=Math.max(edge,Math.min(w-edge,(1+project.x)*w*.5)),py=(1-project.y)*h*.5
    rect(px-width/2,py-19,width,23,dark)
    text(label,px,py-3,14,down?gold:hero.color,'center')
    if(!down)rect(px-width/2,py+3,width*clamp01(d[actor+4]/d[actor+5]),2,hero.color)
  }
}
const shoreNames=['The Salt Wake','The Inverted Sea','The Dead Engine',"Astra's World"]
function shoreTitle(d){
  const name=shoreNames[d[3412]|0]
  return d[3456]?name+' · Cycle '+(d[3456]+1):name
}
function waveHint(d){
  const wait=Math.ceil(d[6])+'s'
  const last=d[3412]===3&&d[3457]&&d[0]-d[3457]>=2
  if(d[1990]===6)return 'Shatter the clock'
  return d[6]>0?(last?'The Last Hour in ':'Next wave in ')+wait:d[1]+' undead left'
}
export function drawHUD(d,h,m,yaw,slot,laptopSlot,pad,message,aimPoint,fps,hitMark,noticeTime,spellNotice,spellNoticeTime,lockPoint,online,witness){
  clearHUD()
  const adventure=m===3,outside=adventure&&!!d[1980],map=outside?meadow:adventure?dungeon:maps[m],hero=heroes[h],color=hero.color,k=Math.max(.65,Math.min(innerWidth/1280,innerHeight/750))
  const w=innerWidth/k,H=innerHeight/k,c=w/2
  const id=pad?padId:keyboardId,keys=bindings(id)
  g.save();g.scale(k,k)
  if(cachedHeight!==H){
    cachedHeight=H
    fade=g.createLinearGradient(0,0,0,H)
    fade.addColorStop(0,'#01081a99');fade.addColorStop(.18,'#01081a00');fade.addColorStop(.73,'#01081a00');fade.addColorStop(1,'#01081adc')
    panel=g.createLinearGradient(0,H-91,0,H-29)
    panel.addColorStop(0,'#071222da');panel.addColorStop(1,'#020916aa')
  }
  rect(0,0,w,H,fade)
  const down=online&&d[36]<=0
  if(online)teammateLabels(d,m,w,H,online)
  g.shadowColor='#010614';g.shadowBlur=5
  text(outside?'T R A I L':adventure?'C H A M B E R':'W A V E',36,41,14,gold)
  text(String(outside?d[1981]+1:d[0]).padStart(2,'0'),33,91,51,ivory,'left','Cinzel')
  line(113,36,113,90,'#ebce9177')
  text(outside?(d[1981]?meadow.gates[d[1981]-1].name:meadow.name):adventure?chambers[d[1869]]:m===4?shoreTitle(d):map.name,130,56,20,ivory,'left','Cinzel')
  text(outside?(!d[1983]?(d[1981]?'Follow the trail through the gate':'Read the signs, then follow the path'):d[1984]?d[1984]+' undead on the trail':d[1981]===3?'Enter the ruined arch':'Open the next gate'):adventure?(d[1874]?'Enter the next chamber':d[1850]>=2?'Face Aster':d[1872]?d[1872]+' foes remaining':d[1869]===5?'Speak to Aster':'Find the next seal'):waveHint(d),131,82,17,'#d3e9f5')
  groveStatus(d,36,119)
  if(m===4){orreryHUD(g,d,36,119,0,witness);bellDiverHUD(g,d,36,152,0,online?.seat);regentHUD(g,d,36,185)}
  if(m===4){
    glassStatus(d,c,message?117:19,w,false,online?.seat??0)
    fangWarning(d,0,c,H*.64)
  }
  radar(d,yaw,map,w-98,96)
  if(m===4){
    const nx=w-98-71*Math.sin(yaw),ny=96-71*Math.cos(yaw)
    circle(nx,ny,7,dark,true)
    text('N',nx,ny+4,12,gold,'center')
  }
  text(openCount[d[24]]+(outside?' / 3 trails open':' / '+map.gates.length+' areas open'),w-98,186,14,ivory,'center')
  const route=m===4&&nextSeal(d)
  if(route)text(route.hint,w-98,205,14,gold,'center')
  else if(!adventure&&d[1990]>1&&d[1850]!==8&&d[1850]!==10){
    const room=map.gates[d[1991]]?.name
    if(room)text(room,w-98,205,14,gold,'center')
  }
  if(!adventure&&d[1850]===1)text(guardianName(m,d[1990])+' stirs  ·  '+Math.max(1,Math.ceil(3*(1-d[1857])))+'s',c,38,18,gold,'center')
  if(fps)text(fps+' FPS',w-26,24,13,'#cedee5','right')
  const locked=lockPoint&&lockPoint.z<1&&Math.abs(lockPoint.x)<1&&Math.abs(lockPoint.y)<1
  const x=locked?(lockPoint.x+1)*w/2:c,y=locked?(1-lockPoint.y)*H/2:H*.5
  const on=d[8]>=0, reticle=on?'#ffdd94':'#ffffffee'
  if(locked&&!down)lockMarker(x,y,color,16)
  else if(!down){
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      line(x+Math.sin(a)*6,y+Math.cos(a)*6,x+Math.sin(a)*12,y+Math.cos(a)*12,reticle,1.8)
    }
    circle(x,y,1.65,reticle,true)
  }
  if(hitMark>0){
    g.save();g.globalAlpha=Math.min(1,hitMark*8.5)
    for(const sx of [-1,1])for(const sy of [-1,1])line(x+sx*7,y+sy*7,x+sx*14,y+sy*14,'#ffe6ac',2.3)
    g.restore()
  }
  if(on&&d[8]<44&&aimPoint&&aimPoint.z<1&&!(m===4&&d[3436]===d[8]+1)){
    const hp=96+16*d[8]
    if(d[hp+4]>0){
      const ax=(aimPoint.x+1)*w/2,ay=(1-aimPoint.y)*H/2
      rect(ax-24,ay,48,4,dark);rect(ax-24,ay,48*d[hp+4]/d[hp+5],4,'#ff795d')
    }
  }
  for(let i=1;i<(d[2439]||(adventure?1:4));i++){
    const p=32+16*i,friend=heroes[d[p+6]],py=H-201+i*26
    text(friend.name,36,py,15,friend.color)
    if(d[p+4]>0){rect(101,py-9,90,6,dark);rect(101,py-9,90*clamp01(d[p+4]/d[p+5]),6,friend.color)}
    else if(i<d[2438])text('Down  ·  '+Math.ceil(Math.hypot(d[p]-d[32],d[p+1]-d[33]))+' m',101,py,14,gold)
    else text('Reviving  '+Math.ceil(d[p+14]),101,py,14,gold)
  }
  icon(h,50,H-91,32,color);text(hero.name+'  ·  '+d[1960],75,H-85,20,ivory,'left','Cinzel')
  text(Math.min(Math.ceil(d[36]),Math.round(d[37]))+' / '+Math.round(d[37])+' HP',296,H-85,15,ivory,'right')
  rect(36,H-74,260,8,dark);rect(36,H-74,260*clamp01(d[36]/d[37]),8,'#e46b5f')
  if(d[44]>0)rect(36,H-79,260*clamp01(d[44]/d[37]),3,'#9beaff')
  text(Math.floor(d[1963])+' / '+Math.round(d[1964])+' mana',36,H-49,15,'#9beaff')
  rect(36,H-43,260,5,dark);rect(36,H-43,260*clamp01(d[1963]/d[1964]),5,'#63bde8')
  const xp=!d[1962]?'Mastery reached':d[1962]>=100000?Math.min(99,Math.floor(100*d[1961]/d[1962]))+'% to next level':
    d[1961]+' / '+d[1962]+' XP'
  text('Level '+d[1960]+'  ·  '+xp,36,H-17,14,'#e5edf1')
  // Keep the balance inside the health bar's width, even in a very long run.
  g.fillStyle='#92efff';g.textAlign='right'
  g.fillText('◆ '+d[2]+' shards',296,H-17,88)
  for(let a=0;a<3;a++){
    const i=a===2?slot:a===0&&id==='laptop'?laptopSlot:a
    const px=c+(a-1)*157,py=H-62,cd=d[14+i]
    const active=i>=7?gold:color
    rect(px-74,py-29,148,62,panel)
    line(px-74,py-29,px-74,py-22,'#d2c29777');line(px+74,py-29,px+74,py-22,'#d2c29777')
    line(px-70,py+32,px+70,py+32,'#ab9f7f38')
    const seeds=hero.spells[i].kind==='sentry'&&d[8180]
    rect(px-74,py-29,148*(seeds?seeds/100:1-cd/hero.spells[i].cooldown),2,seeds?color:active)
    text(hero.spells[i].name,px,py-2,15,cd>.5&&!seeds?'#acb8c4':ivory,'center')
    if(seeds)text(seeds+' seeds left',px,py+16,14,color,'center')
    else prompt([keys[spellKeys[a]]],id,cd>.5?cd.toFixed(1)+'s':'',px,py+16,'center',active,14)
  }
  prompt([keys.prev,keys.next],id,id==='laptop'?'Select spell':'Change spell',c,H-111)
  prompt([keys.jump],id,'Jump',w-35,H-82,'right',d[7]>0?'#a7b9cd':ivory)
  if(!online&&keys.book)prompt([keys.book],id,'Spellbook',w-35,H-55,'right')
  prompt([keys.pause],id,online?'Menu':'Pause',w-35,H-28,'right')
  const near=d[25]
  let action=''
  if(near===0)action=((d[5]&896)===896?'Empower spells +15%':'Draw a rare spell')+(m===4&&d[3274]?'   ·   Use ivory key':'   ·   400 shards')
  else if(near>0&&(near<=5||near===13)){
    const gate=map.gates[near===13?5:near-1]
    action=outside?(d[1984]?'Clear the trail first':'Open '+gate.name+'   ·   '+gate.cost+' shards'):adventure?(d[1872]?'Defeat the chamber guardians':'Unseal '+gate.name):'Open '+gate.name+'   ·   '+gate.cost+' shards'
  }else if(near===6)action=adventure?'Claim a shield':'Claim party shields'
  else if(near===8 && adventure)action='Speak to Aster'
  else if(near===9)action=m===4?'Ride Brine':'Ride the Rowan Guide'
  else if(near===10)action='Dismount'
  else if(near===11)action=d[1984]?'Clear the trail first':'Enter the Drowned Reliquary'
  else if(near===7)action='Claim relic   ·   +50% spell damage'
  else if(!adventure&&d[6]>0)action='◆   Mystery chest   ·   '+Math.round(Math.hypot(map.chest.x-d[32],map.chest.z-d[33]))+' m   ·   '+(m===4&&d[3274]?d[3274]+' free draw'+(d[3274]>1?'s':''):'400 shards')
  const wardSite=near!==12&&!adventure&&d[2049]>=0
  const aimedSite=adventure?-1:d[2051]
  const wardHealth=aimedSite>=0?d[2062+8*aimedSite]:0
  if(wardHealth>0)action='Ward integrity   '+Math.ceil(100*wardHealth)+'%'
  else if(wardSite)action=d[2050]>0?'Weaving wall   '+Math.floor(d[2050]*100)+'%':'Hold to weave a wall   ·   3.5 s'
  if(near===12)action='Revive teammate'
  if(down)action=adventure?'Waiting for rescue or a room clear':'Waiting for rescue or a wave clear'
  const actionKeys=wardSite&&id!=='xbox'?[...new Set(['Mouse0',keys.use])]:[keys.use]
  const interactive=!down&&(near===12||wardHealth<=0&&(near>=0||wardSite))
  if(action){
    const bw=labelWidth(action,16)+(interactive?actionKeys.reduce((n,k)=>n+capWidth(k,id)+6,34):28)
    rect(c-bw/2,H-180,bw,36,'#030915df')
    if(interactive)prompt(actionKeys,id,action,c,H-162,'center',gold,16)
    else text(action,c,H-157,16,gold,'center')
  }
  if(spellNotice && spellNoticeTime>0)drawSpellNotice(spellNotice,spellNoticeTime,c,H-(action?192:134),w-32)
  if((d[1850]>=2&&d[1850]<=6)||(!adventure&&d[1850]>=13)){
    const barWidth=Math.min(340,w*.31),left=c-barWidth/2
    const jump=m===4&&d[3424]
    const cue=jump?'Jump now':m===4&&d[3232]?courtWarning(d):adventure?(['','','Drawing power','Dueling',['Soul lance · Sidestep','Grave ring · Get clear','Raising the dead'][d[1873]],['Soul lance','Grave ring','Summoning'][d[1873]],'Staggered'][d[1850]]):(d[1850]===14?'Tail whip  ·  Leave the ring':d[1850]===15?'Swooping':d[1850]===13?'Claw swipe  ·  Back away':['','','Roaring','Stalking','Inhaling  ·  Move aside','Fire breath','Staggered'][d[1850]])
    const mirror=adventure&&(d[1876]>0?'Mirror ward · Dodge returning spells':d[1878]>0?'Mirror forming · Hold your cast':'')
    text(adventure?(d[1875]===2?'Aster, the Twice-Risen':'Aster, the Bellkeeper'):guardianName(m,d[1990])+(d[1990]<4?'  ·  '+['','I','II','III'][d[1990]]:''),c,33,23,ivory,'center','Cinzel')
    rect(left,42,barWidth,6,dark);rect(left,42,barWidth*clamp01(d[1855]/d[1856]),6,d[1990]===5?'#ff483b':'#cc704f')
    if(jump||mirror||!message||d[1850]>=13||(!adventure&&d[1850]===4))text(mirror||cue,c,message?123:68,jump?21:15,jump?gold:mirror?'#a9edff':m===4&&courtSafe(d)?'#91ffe2':d[1850]===4?'#ffe2a4':'#e8d6ca','center')
  }
  if(message){
    g.save();g.globalAlpha=clamp01(noticeTime*3.7)
    text(message[0],c,77,24,gold,'center','Cinzel')
    if(message[1])text(message[1],c,103,17,ivory,'center')
    g.restore()
  }
  g.restore()
}

function lockMarker(x,y,color,r){
  g.save()
  g.lineWidth=2.3;g.strokeStyle=color;g.shadowColor='#020710';g.shadowBlur=4
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2
    g.beginPath();g.arc(x,y,r,a-.5,a+.5);g.stroke()
  }
  g.restore()
}
function playerTarget(glyph,camera,d,index,w,h,project,map){
  const p=32+16*index,at=(x,y,z)=>project.set(x,y+(map===1?pyreHeight(x,z):map===4?courtHeight(x,z):0),z).project(camera)
  const lift=map===4?(d[3250+3*index]>0?.37:d[3381+8*index]):0
  let v=at(d[p],1.99+lift+d[index?2407:7],d[p+1]),x=(v.x+1)*w*.5,y=(1-v.y)*h*.5
  const hue=heroes[d[p+6]].color
  // At arena-wide zoom the original nameplate covers an entire wizard.
  // Keep a readable marker even against the shadows by the outer walls.
  const wide=d[1868]?0:clamp01((camera.position.y-18)/12)
  if(wide>0&&d[p+4]>0){
    const headX=x,headY=y
    v=at(d[p],.9+lift+d[index?2407:7],d[p+1])
    const cx=(v.x+1)*w*.5,cy=(1-v.y)*h*.5
    g.save();g.globalAlpha=wide
    circle(cx,cy,12,'#06121b');circle(cx,cy,11,hue)
    g.restore()
    x=headX+wide*(index?32:-32)
    y=headY+wide*(cy-headY-9)
  }
  rect(x-18,y-15,36,18,'#06121bd9');text(glyph,x,y-1,13,hue,'center')
  if(d[p+4]<=0)return
  if(d[2452+index]){
    const id=d[index?2408:8],boss=id===44,t=boss?1851:id>44?3110+(id-45)*20:96+16*id
    const height=id>44?(id===48?4.1:2.3):boss?(d[1868]?1.65:2.1*d[1992]):d[2202+4*id]+(d[t+6]===2?1.9:1.2)
    const aim=at(d[t],height,d[t+1])
    const ax=(aim.x+1)*w*.5,ay=(1-aim.y)*h*.5
    const same=index&&d[2452]&&d[8]===id
    if(aim.z<1 && Math.abs(aim.x)<1 && Math.abs(aim.y)<1){
      lockMarker(ax,ay,hue,(boss?26:15)+(same?6:0))
    }else{
      // A target may remain locked just beyond the shared view.
      const scale=Math.max(Math.abs(aim.x)/.93,Math.abs(aim.y)/.72)
      if(scale>0)lockMarker((1+aim.x/scale)*w*.5,(1-aim.y/scale)*h*.5,hue,same?14:9)
    }
  }
  const sin=d[p+2],cos=-d[p+3]
  v=at(d[p]+sin*2.45,.12,d[p+1]-cos*2.45)
  const tx=(v.x+1)*w*.5,ty=(1-v.y)*h*.5
  circle(tx,ty,3,hue)
}

function coopPrompt(d,p,m){
  const near=p[25],adventure=m===3,map=d[1980]?meadow:adventure?dungeon:maps[m]
  if(!adventure&&p[2049]>=0)return p[2050]>0?'Weaving wall  '+Math.floor(p[2050]*100)+'%':'Hold to weave a wall'
  if(near===0)return ((p[5]&896)===896?'Empower spells':'Draw a rare spell')+(m===4&&d[p===d?3274:3275]?'  ·  Use ivory key':'  ·  400 shards')
  if(near>0&&(near<=5||near===13)){
    const gate=map.gates[near===13?5:near-1]
    if(!gate)return ''
    if(adventure&&!(d[1980]))return d[1872]?'Defeat the chamber guardians':'Unseal '+gate.name
    return d[1980]&&d[1984]?'Clear the trail first':gate.name+'  ·  '+gate.cost+' shards'
  }
  return ({6:'Claim shields',7:'Claim relic',8:'Speak to Aster',9:m===4?'Ride Brine':'Ride the Rowan Guide',10:'Dismount',11:d[1984]?'Clear the trail first':'Enter the Drowned Reliquary',12:'Revive your partner'})[near]||''
}

export function drawCoopHUD(d,partner,map,slots,split,camera,project,message,remaining,fps,devices,spellNotices,witness){
  clearHUD()
  const k=Math.max(.65,Math.min(innerWidth/1150,innerHeight/720,1.35))
  const w=innerWidth/k,H=innerHeight/k,half=w/2
  const outside=map===3&&d[1980],adventure=map===3
  const name=outside?meadow.name:adventure?chambers[d[1869]]:map===4?shoreTitle(d):maps[map].name
  g.save();g.scale(k,k);g.shadowColor='#020912';g.shadowBlur=5
  const fade=g.createLinearGradient(0,H-124,0,H)
  fade.addColorStop(0,'#03071600');fade.addColorStop(1,'#030716dd');rect(0,H-124,w,124,fade)
  if(split)line(half,0,half,H,'#101c29',3)
  for(let i=0;i<2;i++){
    const pane=i*half,p=i?partner:d,h=d[38+16*i],character=heroes[h],left=pane+19
    const target=p[8],mana=p[1963],maxMana=p[1964],hp=p[36],maxHP=p[37]
    const slot=slots[i],skill=character.spells[slot],tint=character.color,dev=devices[i],keys=bindings(dev,i)
    if(split){
      const cx=pane+half*.5,cy=H*.5,col=target>=0?'#ffe5a7':'#f5fbff'
      for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])line(cx+x*5,cy+y*5,cx+x*11,cy+y*11,col,1.5)
      circle(cx,cy,1.45,col,true)
      text('P'+(i+1)+'   '+character.name,left,30,17,tint)
    }else playerTarget('P'+(i+1),camera,d,i,w,H,project,map)
    if(map===4)fangWarning(d,i,pane+half*.5,split?H*.64:H-113)
    const bar=Math.min(185,half*.30)
    text('P'+(i+1)+'   '+character.name+'   ·   Lv '+p[1960],left,H-64,17,tint)
    rect(left,H-56,bar,6,dark);rect(left,H-56,bar*clamp01(hp/maxHP),6,'#ea746a')
    rect(left,H-46,bar,4,dark);rect(left,H-46,bar*clamp01(mana/maxMana),4,'#75d2f4')
    text(Math.ceil(hp)+' HP   ·   '+Math.floor(mana)+' mana',left,H-24,13,ivory)
    text('◆ '+p[2]+' shards',left,H-8,13,'#94edeb')
    if(hp<=0){
      text(adventure?'Waiting for rescue or a room clear':d[6]>0?'Returning next wave':'Waiting for rescue or a wave clear',pane+half/2,H-101,15,gold,'center')
      continue
    }
    const right=pane+half-19
    text(skill.name,right,H-50,19,tint,'right','Cinzel')
    const cd=p[14+slot],seeds=skill.kind==='sentry'&&d[8180+3*i]
    text(seeds?seeds+' seeds left':cd>.1?cd.toFixed(1)+' s':skill.category,right,H-31,14,ivory,'right')
    const action=coopCastLabel(keys,dev,slot)
    text(action,right,H-11,13,'#d4e6ef','right')
    const promptText=coopPrompt(d,p,map)
    if(promptText){const center=pane+half/2
      text(keyLabel(keys.use,dev)+'  ·  '+promptText,center,H-101,15,gold,'center')}
    const notice=spellNotices[i]
    if(notice?.time>0)drawSpellNotice(notice.spell,notice.time,pane+half/2,H-(promptText?120:92),half-28)
  }
  groveStatus(d,19,60,true)
  if(map===4){orreryHUD(g,d,19,78,w/2,witness,!split);bellDiverHUD(g,d,19,111,w/2);regentHUD(g,d,19,144,w/2)}
  const top=split?48:30
  if(map===4)glassStatus(d,w*.5,top+29,w,true,0)
  const compact=map===4&&!split&&d[1850]>=2&&d[1850]<=6
  if(compact){
    // Keep the guardian's upper silhouette clear when looking north.
    const bw=Math.min(260,w*.37),bx=w-20-bw
    rect(12,8,bw+8,51,dark);rect(bx-8,8,bw+16,51,dark)
    text('Wave '+d[0]+'   ·   '+d[1]+' undead left',22,30,17,ivory)
    text(name,22,49,14,gold,'left','Cinzel')
    text(guardianName(map,d[1990]),bx+bw/2,31,17,gold,'center','Cinzel')
    rect(bx,42,bw,5,'#3b3443');rect(bx,42,bw*clamp01(d[1855]/d[1856]),5,'#ff765b')
  }else{
    text(outside?'Trail '+(d[1981]+1)+'  ·  '+name:adventure?'Chamber '+(d[1869]+1)+'  ·  '+name:'Wave '+d[0]+'  ·  '+name,w*.5,top,18,ivory,'center','Cinzel')
    if(!adventure)text(waveHint(d),w*.5,top+21,14,'#cddfea','center')
    if((d[1850]>=2&&d[1850]<=6)||!adventure&&d[1850]>=13){
      const y=top+48,bw=Math.min(250,w*.3)
      text(adventure?'Aster':guardianName(map,d[1990]),w*.5,y,17,gold,'center')
      rect((w-bw)/2,y+7,bw,5,dark);rect((w-bw)/2,y+7,bw*clamp01(d[1855]/d[1856]),5,d[1990]===5?'#ff483b':'#e17458')
    }
  }
  const route=map===4&&!message&&nextSeal(d)
  if(route)text(route.hint,w*.5,top+42,14,gold,'center')
  const jump=map===4&&(d[3424]||d[3425])
  const warning=jump?(d[3424]===d[3425]?'Jump now':(d[3424]?'P1':'P2')+' · Jump now'):
    map===4&&d[1850]===4?courtWarning(d,true):''
  if(warning){
    const y=compact?top:top+84
    rect(w*.5-131,y-18,262,25,dark)
    text(warning,w*.5,y,15,courtSafe(d,true)?'#91ffe2':'#ffe2a4','center')
  }
  if(message&&remaining>0){const y=(compact?top:top+97)+(warning?29:0)
    text(message[0],w*.5,y,21,gold,'center','Cinzel');if(message[1])text(message[1],w*.5,y+21,14,ivory,'center')}
  if(fps)text(fps+' FPS',w-18,21,13,ivory,'right')
  g.restore()
}

function coopCastLabel(keys,device,slot){
  const cast=device==='laptop'||slot===0?'primary':slot===1?'ward':'special'
  const key=keys[cast]||keys.primary
  return keyLabel(key,device)+'  Cast    '+keyLabel(keys.next,device)+'  Cycle'
}
