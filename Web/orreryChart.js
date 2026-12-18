import {pearlVoices} from './pearlVoices.js'
import {tracks} from './lastWatch.js'
import {drawBearing} from './tideBearing.js'
import {shoreMap} from './orreryRoutes.js'
import {pathX,pathWidth,beach,outer,east,current,salt,width,stream,pools} from './shoreChannels.js'
import heroes from './magic.json'

// The plate uses the very same mask, receding walls and banks as sight
// checks. A filled pearl records the room, never the secret's position.
const locations=[[0,-2],[-16.75,-2.9],[17.45,10.56],[-16.7,-18],[17,-18],[0,17],[0,-18.5]]
const stages=['The Salt Wake','The Inverted Sea','The Dead Engine']
const tau=2*Math.PI
const paper='#efd6a1',silver='#b4f7f3',ink='#071321'
const unit=13
function label(g,words,x,z,font,color,limit=172){
  g.font=font;g.textAlign='center';g.textBaseline='middle'
  g.strokeStyle='#050e1cef';g.lineWidth=4;g.strokeText(words,x,z,limit)
  g.fillStyle=color;g.fillText(words,x,z,limit)
}
function arc(g,x,y,r,tint,width=1,fill=false){
  g.beginPath();g.arc(x,y,r,0,tau)
  if(fill){g.fillStyle=fill;g.fill()}
  g.strokeStyle=tint;g.lineWidth=width;g.stroke()
}
function stroke(g,x,y,a,b,color,w=1){
  g.beginPath();g.moveTo(x,y);g.lineTo(a,b)
  g.strokeStyle=color;g.lineWidth=w;g.stroke()
}
function compass(g,zone){
  const gradient=g.createRadialGradient(0,0,35,0,0,454)
  gradient.addColorStop(0,['#17414f','#0e4949','#443343','#324256'][zone])
  gradient.addColorStop(.7,['#102c39','#0a3137','#2b2534','#15273b'][zone])
  gradient.addColorStop(1,'#070f1a')
  g.fillStyle=gradient;g.fillRect(-350,-350,700,700)
  for(const r of [75,150,225,300,315,322])arc(g,0,0,r,'#a1d7de29')
  for(let i=0;i<120;i++){
    g.rotate(tau/120)
    if(i%5===0)stroke(g,0,0,0,458,'#99dfe218')
    stroke(g,0,301,0,i%5?306:315,'#f2dca486',i%5?1:2)
  }
  // Engraved constellations. Fixed grain keeps the map still on pause.
  for(let i=0;i<2800;i++){
    const x=342*Math.sin(i*837.1),z=342*Math.cos(i*108.34)
    g.fillStyle=i%4?'#9cd4d21b':'#fae9bf48'
    g.fillRect(x,z,1.8,1.8)
  }
  for(let i=0;i<4;i++){
    const x=[0,331,0,-331][i],z=[-331,0,331,0][i]
    label(g,'NESW'[i],x,z,'600 18px Cinzel',paper)
  }
}
// Draw the landmarks that a player can follow with the menu closed.
// All geometry here is measured in game metres. Only the plate changes
// with the tides. Moving pins are drawn on a separate pass.
function landmarks(g,zone){
  g.save()
  g.scale(unit,unit)
  g.beginPath();g.roundRect(-23,-23,46,46,3.9);g.clip()
  function shore(from,to,color,edge,horizontal=false){
    const s=new Path2D()
    const point=(a,b)=>horizontal?s.lineTo(b,a):s.lineTo(a,b)
    for(let i=-96;i<=96;i++)point(from(i/4),i/4)
    for(let i=96;i>=-96;i--)point(to(i/4),i/4)
    s.closePath()
    g.fillStyle=color;g.fill(s)
    g.strokeStyle=edge;g.lineWidth=.089;g.stroke(s)
  }
  const deep='#03172789',water='#92dada76'
  if(zone===0){
    const coast=z=>{
      const target=east(z)
      let x=target
      for(let i=0;i<6;i++)x=target+1.21*Math.sin(.43*x)
      return x
    }
    shore(outer,beach,deep,water)
    shore(coast,()=>24,deep,water)
    for(const n of [.27,.6,1]){
      const stain='#73b9c84a'
      shore(z=>outer(z)+n,z=>beach(z)-n,'transparent',stain)
      shore(z=>coast(z)+n,()=>24,'transparent',stain)
    }
    // The path of overlapping shell scales from the surf to the Crown.
    shore(z=>pathX(z)-pathWidth(z),z=>pathX(z)+pathWidth(z),'#dfccaa29','#f5dda76e')
    for(let z=-24;z<=24;z+=1.06){
      const x=pathX(z),w=pathWidth(z)
      g.beginPath();g.moveTo(x-w,z)
      g.quadraticCurveTo(x,z-.85,x+w,z)
      g.strokeStyle='#ffebbd3a';g.lineWidth=.068;g.stroke()
    }
  }else if(zone===1){
    for(const [x,z,w,h,a] of pools){
      g.beginPath();g.ellipse(x,z,w,h,a,0,tau)
      g.fillStyle=deep;g.fill();g.strokeStyle='#b6e7db52';g.lineWidth=.077;g.stroke()
      g.beginPath();g.ellipse(x,z,w*.76,h*.76,a,0,tau);g.stroke()
    }
    for(const r of [2.25,1.96,1.31])
      shore(z=>current(z)-r,z=>current(z)+r,r>2?deep:'transparent',r>2?water:'#73cecf45')
  }else if(zone===2){
    g.translate(0,2)
    for(const r of [.42,.77,3.69,5.37]){
      g.beginPath()
      for(let j=0;j<832;j++){
        const t=j/192,a=t*tau-1.16,d=.34+8.25*t+r
        g.lineTo(Math.cos(a)*d,Math.sin(a)*d)
      }
      g.lineWidth=r===3.69?.37:.099
      g.strokeStyle=r===3.69?'#ebaf5c37':'#ffdc9c66';g.stroke()
    }
  }else{
    for(const shift of [.61,.25,0]){
      const ink=shift?'transparent':deep
      shore(z=>salt(z)-width(z)-shift,z=>salt(z)+width(z)+shift,ink,shift?'#b3dbfc50':water)
      shore(x=>stream(x)-.91-shift,x=>stream(x)+.91+shift,ink,shift?'#b3dbfc50':water,true)
    }
  }
  g.restore()
}

function dial(g,x,z,used,pearl){
  g.save();g.translate(x,z)
  const line=used?paper:'#7bbbbe'
  arc(g,0,0,27,line,1,'#021324bb')
  arc(g,0,0,23,line,1)
  for(let i=0;i<8;i++){
    g.beginPath();g.moveTo(0,i%2?15:24);g.lineTo(-4,4);g.lineTo(0,0);g.closePath()
    g.fillStyle=line;g.fill()
    g.rotate(tau/8)
  }
  if(pearl!==null){
    if(pearl){g.shadowBlur=17;g.shadowColor='#b9fffa'}
    arc(g,0,0,9.2,pearl?'#ffffff':'#a7e5e3',1.8,pearl?silver:ink)
    if(pearl)arc(g,-2.8,-3.4,2,'#fff',1,'white')
  }
  g.restore()
}
function stagePlate(g,d){
  const depth=d[3412]|0,mask=d[24],map=shoreMap(depth,mask)
  g.save()
  compass(g,depth)
  landmarks(g,depth)
  // The outside coast is traced in several broken hairlines.
  for(let k=0;k<5;k++){
    g.beginPath()
    for(let i=0;i<=400;i++){
      const a=i*tau/400,x=Math.cos(a),z=Math.sin(a)
      const r=(299+k*4.5)/Math.pow(x**10+z**10,.1)+2*Math.sin(a*32+k*.34)+Math.sin(a*87+k)
      g.lineTo(x*r,z*r)
    }
    g.closePath()
    g.strokeStyle=k?'#b4e1df44':'#f3d899c6';g.lineWidth=k?1:2;g.stroke()
  }
  // Trace each contiguous shelf once. The inset fill covers internal
  // joints so the underlying collision boxes don't read as passageways.
  const shoals=new Path2D(),walls=new Path2D(),pillars=new Path2D()
  for(const b of map.blocks){
    const x=unit*(b.x-b.w*.5),z=unit*(b.z-b.d*.5)
    const shape=b.barrier?walls:b.bank?shoals:pillars
    shape.roundRect(x,z,b.w*unit,b.d*unit,b.barrier?4:8)
  }
  g.strokeStyle='#749499';g.lineWidth=3.2;g.stroke(shoals)
  g.fillStyle=ink;g.fill(shoals)
  g.save();g.clip(shoals)
  for(let j=-624;j<624;j+=7)stroke(g,j-312,-312,j+312,312,'#73989360',1.5)
  g.restore()
  g.strokeStyle='#9cc6c0';g.lineWidth=2.6;g.stroke(pillars);g.fill(pillars)
  g.fillStyle='#8bb6b9';g.stroke(walls);g.fill(walls)
  for(let i=0;i<locations.length;i++){
    const visible=!i||mask&(1<<(i-1))
    g.save();if(!visible)g.globalAlpha=.65
    const p=2151+i*3
    dial(g,d[p]*unit,d[p+1]*unit,d[2145]&(1<<i),d[3280]?d[3283]&(1<<i):null)
    const [x,z]=locations[i]
    const name=i?map.gates[i-1].name:'Arrival Court'
    label(g,name,x*unit,z*unit,'600 19px Cinzel',visible?'#f6eacc':'#e1f0fa',i===2?123:i===3||i===4?139:148)
    g.restore()
  }
  for(let i=0;i<map.gates.length;i++){
    for(const hole of map.gates[i].openings){
      const door=mask&(1<<i)?hole.from:i
      if(door<0||mask&(1<<door))continue
      const x=hole.cx*unit,z=hole.cz*unit
      const w=hole.w*unit/2,a=hole.vertical?0:w,b=hole.vertical?w:0
      stroke(g,x-a,z-b,x+a,z+b,'#f4c275',4)
      arc(g,x,z,15,'#f8ce83',1.75,'#2e2119')
      label(g,map.gates[door].cost,x,z,'600 18px Barlow','#ffe7ac')
    }
  }
  // Show available services at their mechanical positions.
  for(const [site,visible,kind] of [[map.altar,!(d[26]&1),1],[map.relic,!(d[26]&2),2],[map.chest,true,3]]){
    if(!visible)continue
    const x=site.x*unit,z=site.z*unit
    g.save();g.translate(x,z)
    const color=kind===1?silver:paper
    arc(g,0,0,13,color,1.4,ink)
    if(kind===1){
      stroke(g,-7,0,7,0,color,3);stroke(g,0,-7,0,7,color,3)
    }else if(kind===2){
      g.rotate(Math.PI/4);g.lineWidth=2;g.strokeRect(-5,-5,10,10)
    }else{
      g.strokeRect(-7,-5,14,10)
      stroke(g,-7,-1,7,-1,color,2)
      stroke(g,0,-2,0,3,color,2)
    }
    g.restore()
  }
  if(d[3284]){
    label(g,'Star Passage',0,289,'600 16px Cinzel',silver)
    for(const x of [-73,73])arc(g,x,289,5,paper,1.5,silver)
  }
  g.restore()
}
// The six shell wells are solid even when the surrounding walls sink.
// Their open side faces the player who can weave a ward. Keep this
// separate from the static plate so the last stand can replay a breach.
function shells(g,d){
  for(let i=0;i<d[2048];i++){
    const p=2056+i*8
    if(d[p+5])continue
    const active=d[p+4],ward=d[p+6]
    const color=ward?silver:active?'#efb270':'#788890'
    g.save()
    g.translate(d[p]*unit,d[p+1]*unit)
    g.rotate(-Math.atan2(d[p+2],d[p+3]))
    g.beginPath();g.moveTo(-17,0);g.lineTo(-18,-24)
    g.quadraticCurveTo(-17,-35,-11,-36)
    g.lineTo(-8,-33);g.lineTo(0,-40);g.lineTo(8,-33)
    g.lineTo(11,-36);g.quadraticCurveTo(17,-35,18,-24)
    g.lineTo(17,0);g.closePath()
    g.fillStyle=ink;g.fill()
    g.strokeStyle=active?'#7c9a9d':'#465c68';g.lineWidth=1.8;g.stroke()
    if(ward)stroke(g,-17,0,34*ward-17,0,silver,4)
    if(active){
      // Keep the eye upright on the east and west walls.
      g.translate(0,-18);g.rotate(Math.atan2(d[p+2],d[p+3]))
      const gap=7*(1-ward)
      g.beginPath();g.moveTo(-12,0)
      g.quadraticCurveTo(0,-2*gap,12,0)
      g.quadraticCurveTo(0,2*gap,-12,0)
      g.strokeStyle=color;g.lineWidth=2;g.stroke()
      if(gap>3)arc(g,0,0,2.8,color,1,color)
    }
    g.restore()
  }
}
function pointers(g,d){
  shells(g,d)
  drawBearing(g,d,unit,true)
  function foe(px,pz){
    const x=px*unit,z=pz*unit
    g.save();g.translate(x,z)
    arc(g,0,0,12,'#ffd290',1.7,'#992c2a')
    g.fillStyle=paper;g.beginPath()
    g.moveTo(-8,-5);g.lineTo(-3,0);g.lineTo(0,-8);g.lineTo(3,0);g.lineTo(8,-5)
    g.lineTo(6,5);g.lineTo(-6,5);g.fill()
    g.restore()
  }
  if(d[1850]<8||d[1850]===11||d[1850]===12)foe(d[1851],d[1852])
  if(d[3233]===9&&(d[1850]===4||d[1850]===5))foe(d[3415],d[3416])
  if(d[3427]>=2&&d[3427]<=5)foe(d[3429],d[3430])
  if(d[1970]&&d[1976]&&!d[1971]){
    const x=d[1972]*unit,z=d[1973]*unit
    arc(g,x,z,12,silver,1.3,ink)
    g.beginPath();g.arc(x,z,6,Math.PI*.73,Math.PI*2.27)
    g.strokeStyle=silver;g.lineWidth=3;g.stroke()
  }
  for(let i=d[2438]-1;i>=0;i--){
    const p=32+i*16,h=heroes[d[p+6]]
    if(!h)continue
    g.save();g.translate(unit*d[p],unit*d[p+1]);g.rotate(Math.atan2(d[p+2],-d[p+3]))
    arc(g,0,0,11,i?'#ffe8b5':'white',1.6,ink)
    if(d[p+4]<=0){
      stroke(g,-5,-5,5,5,'#ff9382',3)
      stroke(g,-5,5,5,-5,'#ff9382',3)
      g.restore()
      continue
    }
    g.beginPath();g.moveTo(0,-17);g.lineTo(9,8);g.lineTo(0,4);g.lineTo(-9,8);g.closePath()
    g.lineWidth=3;g.strokeStyle=ink;g.stroke()
    g.fillStyle=d[p+4]>0?h.color:'#ff7f76';g.fill()
    g.restore()
  }
}

export function addChart(menu,d,watch=null,witness){
  const sheet=document.createElement('aside')
  sheet.className='orrery-chart'
  sheet.innerHTML='<div class="kicker"></div><canvas width="1400" height="1400" role="img"></canvas><div class="chart-key"><span>Gate cost</span><span>Shield</span><span>Relic</span><span>Chest</span><span>Shell</span></div><p></p>'
  const canvas=sheet.querySelector('canvas'),g=canvas.getContext('2d')
  const plate=document.createElement('canvas')
  plate.width=plate.height=1400
  const base=plate.getContext('2d')
  base.setTransform(2,0,0,2,700,700)
  const wrapper=document.createElement('div')
  wrapper.className='orrery-atlas'
  wrapper.append(menu.firstElementChild,sheet)
  menu.append(wrapper)
  const voices=!watch&&d[3280]?pearlVoices(sheet,wrapper.querySelector('nav'),witness):null
  let key='',last=-1
  function update(d){
    if(last>=0&&d[10]>=last&&d[10]-last<.18)return
    last=d[10]
    voices?.update(d)
    let sealed=0
    for(let i=0;i<d[2048];i++)if(d[2062+8*i]>0&&!d[2061+8*i])sealed++
    const state=[d[3412],d[24],d[26],d[2145],d[3280],d[3283],d[3284],d[3426]===1,sealed].join('.')
    if(key!==state){
      key=state
      stagePlate(base,d)
      const stage=d[3412]===3?'The White Strand':d[3426]===1?'First Dawn':stages[d[3412]]
      const pearls=d[3283].toString(2).split('1').length-1
      const clue=d[3283]===127&&!d[3284]?'Reopen Manta Quay and the Crown of Noon to take flight.':d[3284]?'Cross Manta Quay’s south gate to take flight.':d[3280]?
        'Pearls   '+pearls+' / 7   ·   Search areas with hollow dials.':'Jump the tide or stand on a brass dial to turn it.'
      sheet.querySelector('.kicker').textContent=stage
      sheet.querySelector('p').textContent=clue
      canvas.setAttribute('aria-label',stage+'. '+mapLegend(d)+'. Warded shells '+sealed+' of 6. '+clue)
    }
    g.drawImage(plate,0,0)
    g.save();g.setTransform(2,0,0,2,700,700);pointers(g,d);g.restore()
  }
  update(d)
  if(watch?.frames.length)finalChart(sheet,watch,g,plate,d)
  return {update,voices}
}
function mapLegend(d){
  return shoreMap(d[3412],d[24]).gates.map((gate,i)=>gate.name+' '+(d[24]&(1<<i)?'open':gate.cost+' shards')).join(', ')
}

// A single sweep through the last approach. The menu remains interactive.
// Any navigation, including the party's automatic return, ends playback.
function finalChart(sheet,watch,g,plate,d){
  const last=watch.frames.length-1,duration=watch.time(last)-watch.time(0)
  const title=sheet.querySelector('.kicker'),zone=title.textContent
  const caption=sheet.querySelector('p')
  const pearls=d[3283].toString(2).split('1').length-1
  const stars=d[2145].toString(2).split('1').length-1
  const recap=d[1997]+'/5 guardians   ·   '+pearls+'/7 pearls   ·   '+stars+'/7 dials'
  const key=sheet.querySelector('.chart-key')
  key.classList.add('last-watch')
  key.innerHTML='<span>Path</span><span>Undead</span><span>Brute</span><span>Fallen</span><span>Boss</span>'
  sheet.querySelector('canvas').setAttribute('aria-label',zone+' · final positions and party trails. '+recap)
  caption.textContent=recap
  const still=duration<.7||matchMedia('(prefers-reduced-motion: reduce)').matches
  let frame=-1
  const start=performance.now()
  function paint(now){
    if(!sheet.isConnected)return
    const tick=still?watch.time(last):watch.time(0)+Math.max(0,now-start)*.002
    let next=Math.max(0,frame)
    while(next<last&&watch.time(next+1)<=tick)next++
    if(next!==frame){
      frame=next
      title.textContent=zone+'  ·  '+(frame===last?'Last stand':(watch.time(last)-watch.time(frame)).toFixed(1)+' s before defeat')
      g.drawImage(plate,0,0)
      g.save();g.setTransform(2,0,0,2,700,700)
      pointers(g,tracks(g,watch,frame,unit,heroes))
      g.restore()
    }
    if(frame<last)requestAnimationFrame(paint)
  }
  paint(start)
}
