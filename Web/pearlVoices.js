import {sound} from './audio.js'
import layout from './orreryLayout.json'

// The order follows the party's shared pearl mask. Directions refer to the
// compass on the chart and keep working after the partitions fall.
const voices=[
  ['The shore child','Search the northeast corner of the arrival beach.',
    'At noon the bell rang twice. Father came running up the beach with the tide still in his lungs.'],
  ['The weaver','Follow the west bank of the Loom north.',
    'I wove seven black sails for the evacuation. The Prior cut them into shrouds.'],
  ['The pearl diver','Walk the eastern rim of the Arcade, halfway up the shore.',
    'Nacre came to the window last night. She carried a little sun in her mouth. It was warm through the glass.'],
  ['The archivist','Keep to the north edge and search the east end of the Archive.',
    'I wrote the names of the drowned. Every morning I found seven new ones in my own hand.'],
  ['The keeper','Search southeast of the shield altar, near the outer bank.',
    'They lowered a lantern. I counted its reflections until one climbed up the rope.'],
  ['The ferryman','Follow the south edge of the Quay toward the east.',
    'The last ferry rose from its cradle. For one breath I could see the sea nailed to the sky.'],
  ['The watchmaker','Walk west from the northern tip of the Crown.',
    'I made a clock to hold the sun still. Every second it kept cost someone a day.']
]
const gold='#ffd999',glint='#adf9f5',sea='#081529',tau=2*Math.PI
const stations=[116,194,272,350,428,506,584]
function arc(g,x,y,r,color,fill,width=1){
  g.beginPath();g.arc(x,y,r,0,tau)
  if(fill){g.fillStyle=fill;g.fill()}
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function ink(g,path,color=gold,weight=1.5,fill){
  const p=new Path2D(path)
  if(fill){g.fillStyle=fill;g.fill(p)}
  g.lineWidth=weight;g.strokeStyle=color;g.stroke(p)
}
function pearl(g,x,y,r){
  const shine=g.createRadialGradient(x-.32*r,y-.5*r,0,x,y,r)
  ;['white','#b9fff7','#46b7c5','#276081','#dfd6e3'].forEach((s,i)=>shine.addColorStop([0,.24,.61,.81,1][i],s))
  g.save();g.shadowBlur=r*1.35;g.shadowColor='#55fff1'
  arc(g,x,y,r,'#e3ffff',shine);g.restore()
}
function etching(g,index){
  // One small engraving per witness. One side of the image is reflected
  // around the meridian of the instrument, like the plates on its gates.
  const dark='#0e2533'
  const sides=draw=>{
    for(const side of [-1,1]){g.save();g.scale(side,1);draw();g.restore()}
  }
  switch(index){
    case 0:
      arc(g,0,-91,21,gold,dark,3)
      sides(()=>{
        ink(g,'M0 -78 C84 -77 40 -5 95 42 L0 42',gold,2,dark)
        for(let i=0;i<6;i++)ink(g,'M0 -76 Q'+i*13+' -76 '+(i*14)+' 42',gold,1)
        ink(g,'M0 -64 Q32 -64 44 -53 M0 26 Q37 26 78 21',gold,2)
      })
      g.beginPath();g.ellipse(0,43,96,13,0,0,tau);g.fillStyle=sea;g.fill();g.stroke()
      pearl(g,0,56,19)
      for(let i=0;i<4;i++)ink(g,'M-86 '+(74+i*7)+' q86 21 172 0',glint,1.2)
      break
    case 1:
      sides(()=>{
        for(let i=0;i<13;i++){
          const x=8+7*i
          ink(g,'M0 -108 Q'+x+' -61 '+(x+4)+' 0 Q'+x+' 57 0 108',i%3?gold:glint)
        }
        ink(g,'M0 -100 L23 0 0 100',gold,2,dark)
      })
      pearl(g,0,0,16)
      break
    case 2:
      for(let i=0;i<118;i++){
        const a=i*.119,r=112*Math.exp(-a*.165)
        g.rotate(-.119)
        ink(g,'M'+r+' 0 q0 '+(-r*.4)+' '+(-r*.63)+' '+(-r*.4),i%5?glint:gold,i%5?.9:2)
      }
      pearl(g,0,0,17)
      break
    case 3:
      sides(()=>{
        ink(g,'M0 -38 Q42 -79 104 -59 L104 58 Q32 48 0 83Z',gold,2,dark)
        ink(g,'M0 87 Q47 57 112 69 L112 -47',glint,1.7)
        for(let i=0;i<8;i++)ink(g,'M13 '+(-32+13*i)+' q32 -24 78 '+(-15+i),i%3?glint:gold)
      })
      pearl(g,0,-76,17)
      break
    case 4:
      for(let i=0;i<6;i++){
        g.beginPath();g.ellipse(0,55,106-i*14,36-i*5,0,0,tau)
        g.lineWidth=1.4;g.strokeStyle=i%2?gold:glint;g.stroke()
      }
      sides(()=>{
        ink(g,'M0 -113 L0 -87 41 -55 22 5 0 21',gold,2,dark)
        ink(g,'M0 -81 L23 -52 13 1 0 21 M0 -55 L41 -55 M0 5 L22 5',gold)
      })
      pearl(g,0,-26,15)
      break
    case 5:
      sides(()=>{
        ink(g,'M0 -36 Q17 -40 27 -65 C29 -11 64 -70 121 -56 C54 -21 59 39 8 34 L0 96',gold,2,dark)
        for(let i=0;i<9;i++)ink(g,'M5 '+(30-7*i)+' Q47 '+(24-9*i)+' 110 -54',i%3?glint:gold)
        arc(g,15,-19,3,gold,gold)
      })
      pearl(g,0,4,11)
      break
    case 6:
      for(let i=0;i<3;i++){
        g.rotate(Math.PI/3)
        g.beginPath();g.ellipse(0,0,119,43,0,0,tau);g.lineWidth=2;g.strokeStyle=glint;g.stroke()
        pearl(g,118,0,7)
      }
      for(let i=0;i<16;i++){
        g.rotate(tau/16);ink(g,'M-9 -47 L0 '+(i%2?-65:-83)+' 9 -47',gold,1.5,dark)
      }
      arc(g,0,0,48,gold,sea,3)
      ink(g,'M0 -31 L0 0 29 0',gold,3)
      pearl(g,0,0,7)
  }
}
function engrave(g,index,found){
  g.save()
  g.translate(350,203)
  g.lineJoin='round'
  const fog=g.createRadialGradient(0,0,0,0,0,327)
  fog.addColorStop(0,found?'#23535c':'#172c45');fog.addColorStop(1,'#050f1c')
  g.fillStyle=fog;g.fillRect(-350,-203,700,700)
  for(let i=0;i<624;i++){
    const x=348*Math.sin(i*105.1),y=202*Math.cos(i*33.54)
    g.fillStyle=i%6?'#a3e7ff55':'#ffd99988'
    g.fillRect(x,y,i%6?1:2,1.5)
  }
  for(const r of [136,141,170,175])arc(g,0,0,r,gold,null,r===141?2:1)
  for(let i=0;i<96;i++){
    g.rotate(tau/96)
    ink(g,i%8?'M0 -170 V-163':'M0 -175 L5 -157 0 -142 -5 -157Z',gold,1.3,i%8?null:gold)
    if(i%8===4)arc(g,0,-153,3,glint,glint)
  }
  for(const side of [-1,1]){
    g.save();g.scale(side,1)
    ink(g,'M176 0 L322 0 M180 0 L200 -7 239 0 200 7Z',gold,1,gold)
    arc(g,258,0,7,gold,sea);g.restore()
  }
  if(found)etching(g,index)
  else{
    for(let i=0;i<22;i++){
      g.rotate(tau/22)
      ink(g,'M0 -107 Q-54 -28 0 -35 Q19 -51 0 -107','#99ecdf82',1)
    }
    arc(g,0,0,27,glint,sea,2)
  }
  g.restore()
}

// Show the same plate briefly in the existing strip, never over the fight.
// Rasterize each miniature just once, even with two local views.
const stamps=[]
export function memoryStamp(g,index){
  if(!stamps[index]){
    const seal=document.createElement('canvas')
    seal.width=seal.height=128
    const ctx=seal.getContext('2d')
    ctx.translate(64,64);ctx.lineJoin='round'
    arc(ctx,0,0,61,gold,sea,5)
    ctx.scale(.44,.44)
    etching(ctx,index)
    stamps[index]=seal
  }
  g.drawImage(stamps[index],4,1,28,28)
  return voices[index][0]
}

export function pearlVoices(sheet,nav,witness){
  let index=witness?.index??0,mask=-1,shown=false
  const button=document.createElement('button')
  button.dataset.action='pearl-voices';button.textContent='Pearl voices'
  button.setAttribute('aria-expanded','false')
  nav.firstElementChild.after(button)
  const page=document.createElement('aside')
  page.className='orrery-chart pearl-voices'
  page.hidden=true;page.id='pearl-page'
  button.setAttribute('aria-controls',page.id)
  page.innerHTML='<div class="kicker">Pearl voices</div><canvas width="1400" height="1400" role="img"></canvas><div class="chart-key"></div><p>Use ← → or select a pearl</p>'
  sheet.after(page)
  const canvas=page.querySelector('canvas'),g=canvas.getContext('2d')
  function paint(){
    const [name,hint,line]=voices[index],found=!!(mask&(1<<index))
    const title=index?layout.gates[index-1].name:'Arrival Court'
    const words=found?'“'+line+'”':hint
    canvas.setAttribute('aria-label',title+'. '+(found?name:'Unfound')+'. '+words)
    page.querySelector('.chart-key').textContent=mask===127?'Fly from the south gate of Manta Quay':'Find all seven to open the sky gate at Manta Quay'
    g.setTransform(2,0,0,2,0,0)
    engrave(g,index,found)
    g.textAlign='center'
    g.fillStyle=gold;g.font='600 21px Barlow'
    g.fillText((index+1)+' / 7     ·     '+(found?name:'Unfound'),350,419)
    g.fillStyle='#fff5dd';g.font='600 38px Cinzel';g.fillText(title,350,469)
    g.font='400 26px Barlow';g.fillStyle=found?'#c6e9ee':'#a8fff9'
    // Tighten until the next word would force a fourth line. Each
    // inscription is measured in the actual face loaded by the menu.
    let lines
    for(let width=574;width>=320;width-=12){
      const attempt=['']
      for(const word of words.split(' ')){
        const str=(attempt.at(-1)+' '+word).trim()
        if(g.measureText(str).width>width)attempt.push(word)
        else attempt[attempt.length-1]=str
      }
      if(lines&&attempt.length>lines.length)break
      lines=attempt
    }
    lines.forEach((s,i)=>g.fillText(s,350,558+34*(i-lines.length*.5)))
    ink(g,'M56 636 H644',gold)
    stations.forEach((x,i)=>{
      arc(g,x,636,22,i===index?gold:'#62878a',sea,2)
      if(i===index)arc(g,x,636,29,gold,null,3)
      if(mask&(1<<i))pearl(g,x,636,16)
    })
    ink(g,'M71 621 L56 636 71 651 M629 621 L644 636 629 651',gold,4,sea)
  }
  function choose(n){
    index=(7+n)%7
    if(mask&(1<<index))sound('orreryMemory',index+1)
    else sound('select')
    paint()
  }
  canvas.addEventListener('click',e=>{
    const rect=canvas.getBoundingClientRect(),x=700*(e.clientX-rect.left)/rect.width
    if(Math.abs(700*(e.clientY-rect.top)/rect.height-636)>47)return
    if(x<78||x>622)choose(index+(x<78?-1:1))
    else choose(Math.round((x-stations[0])/78))
  })
  return {
    get open(){return shown},
    update(d){
      if(mask===d[3283])return
      mask=d[3283]
      if(shown)paint()
      else index=witness?.index??0
    },
    toggle(){
      shown=!shown
      page.hidden=!shown;sheet.hidden=shown
      button.textContent=shown?'Tide chart':'Pearl voices'
      button.setAttribute('aria-expanded',String(shown))
      if(shown)paint()
    },
    turn(delta){if(shown)choose(index+delta)}
  }
}
