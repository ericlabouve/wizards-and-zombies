import {shoreMap} from './orreryRoutes.js'
import heroes from './magic.json'

// The plate uses the very same mask, receding walls and banks as sight
// checks. A filled pearl records the room, never the secret's position.
const locations=[[0,-2],[-16.75,.3],[17,8],[-16.7,-18],[17,-18],[0,17],[0,-18.5]]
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
  for(const b of map.blocks){
    g.beginPath()
    const x=unit*(b.x-b.w*.5),z=unit*(b.z-b.d*.5)
    g.roundRect(x,z,b.w*unit,b.d*unit,b.barrier?1:7)
    g.fillStyle=b.barrier?'#8bb6b9':ink;g.fill()
    g.lineWidth=1.35;g.strokeStyle=b.bank?'#749499':'#9cc6c0';g.stroke()
    if(b.bank){
      g.save();g.clip()
      for(let j=-b.d*unit;j<b.w*unit;j+=6)stroke(g,x+j,z,x+j+b.d*unit,z+b.d*unit,'#73989355',1.4)
      g.restore()
    }
  }
  for(let i=0;i<locations.length;i++){
    const visible=!i||mask&(1<<(i-1))
    g.save();if(!visible)g.globalAlpha=.65
    const p=2151+i*3
    dial(g,d[p]*unit,d[p+1]*unit,d[2145]&(1<<i),d[3280]?d[3283]&(1<<i):null)
    const [x,z]=locations[i]
    const name=i?map.gates[i-1].name:'Arrival Court'
    label(g,name,x*unit,z*unit,'600 19px Cinzel',visible?'#f6eacc':'#e1f0fa',i===3||i===4?139:148)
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
function pointers(g,d){
  if(d[1850]<8||d[1850]===11||d[1850]===12){
    const x=d[1851]*unit,z=d[1852]*unit
    g.save();g.translate(x,z)
    arc(g,0,0,12,'#ffd290',1.7,'#992c2a')
    stroke(g,-4,-8,4,7,paper,2);stroke(g,4,-8,-4,7,paper,2)
    g.restore()
  }
  for(let i=d[2438]-1;i>=0;i--){
    const p=32+i*16,h=heroes[d[p+6]]
    if(!h)continue
    g.save();g.translate(unit*d[p],unit*d[p+1]);g.rotate(Math.atan2(d[p+2],-d[p+3]))
    arc(g,0,0,11,i?'#ffe8b5':'white',1.6,ink)
    g.beginPath();g.moveTo(0,-17);g.lineTo(9,8);g.lineTo(0,4);g.lineTo(-9,8);g.closePath()
    g.lineWidth=3;g.strokeStyle=ink;g.stroke()
    g.fillStyle=d[p+4]>0?h.color:'#ff7f76';g.fill()
    g.restore()
  }
}

export function addChart(menu,d){
  const sheet=document.createElement('aside')
  sheet.className='orrery-chart'
  sheet.innerHTML='<div class="kicker"></div><canvas width="1400" height="1400" role="img"></canvas><div class="chart-key"><span>Gate cost</span><span>Shield</span><span>Relic</span><span>Chest</span></div><p></p>'
  const canvas=sheet.querySelector('canvas'),g=canvas.getContext('2d')
  const plate=document.createElement('canvas')
  plate.width=plate.height=1400
  const base=plate.getContext('2d')
  base.setTransform(2,0,0,2,700,700)
  const wrapper=document.createElement('div')
  wrapper.className='orrery-atlas'
  wrapper.append(menu.firstElementChild,sheet)
  menu.append(wrapper)
  let key='',last=-1
  function update(d){
    if(last>=0&&d[10]>=last&&d[10]-last<.18)return
    last=d[10]
    const state=[d[3412],d[24],d[26],d[2145],d[3280],d[3283],d[3284],d[3426]===1].join('.')
    if(key!==state){
      key=state
      stagePlate(base,d)
      const stage=d[3412]===3?'The White Strand':d[3426]===1?'First Dawn':stages[d[3412]]
      const pearls=d[3283].toString(2).split('1').length-1
      const clue=d[3284]?'Cross Manta Quay’s south gate to take flight.':d[3280]?
        'Pearls   '+pearls+' / 7   ·   Search areas with hollow dials.':'Jump the tide or stand on a brass dial to turn it.'
      sheet.querySelector('.kicker').textContent=stage
      sheet.querySelector('p').textContent=clue
      canvas.setAttribute('aria-label',stage+'. '+mapLegend(d)+'. '+clue)
    }
    g.drawImage(plate,0,0)
    g.save();g.setTransform(2,0,0,2,700,700);pointers(g,d);g.restore()
  }
  update(d)
  return update
}
function mapLegend(d){
  return shoreMap(d[3412],d[24]).gates.map((gate,i)=>gate.name+' '+(d[24]&(1<<i)?'open':gate.cost+' shards')).join(', ')
}
