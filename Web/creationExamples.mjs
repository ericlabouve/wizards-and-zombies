// Legacy fixtures for the simulation tests only. Never import from the game.
function sculpt(){
  const parts=[]
  function add(parent,shape,color,x,y,z,width,height,depth,rx=0,ry=0,rz=0,motion='still',amount=0,hz=0,phase=0){
    return parts.push([parent,shape,color,x,y,z,width,height,depth,rx,ry,rz,motion,amount,hz,phase])-1
  }
  return {parts,add}
}

function dawnBird(){
  const {parts,add}=sculpt()
  const body=add(-1,'orb',2,0,1.91,0,.56,.55,1.09,-24,0,0,'bob',.125,1.35,180)
  add(body,'orb',0,0,.01,.16,.59,.56,.76)
  add(body,'crystal',1,0,.22,-.14,.23,.2,.48)
  const neck=add(body,'orb',3,0,.18,.38,.34,.54,.36,36,0,0,'pitch',5,1.35,80)
  const head=add(neck,'orb',0,0,.28,.01,.4,.39,.44,-21)
  add(head,'cone',3,0,-.045,.29,.19,.29,.19,105)
  add(head,'blade',1,0,.24,-.15,.105,.49,.08,-44,0,0,'pitch',8,1.35)
  add(head,'ring',1,0,.24,-.16,.69,.69,.043,0,0,0,'pulse',.05,.75)
  add(head,'star',4,0,.59,-.15,.14,.17,.05,0,0,0,'roll',14,.65)

  for(const s of [-1,1]){
    add(head,'orb',5,s*.143,.028,.132,.09,.048,.077,0,0,22*s)
    add(head,'orb',1,s*.159,.028,.15,.062,.025,.058,0,0,22*s)
    add(head,'blade',3,s*.124,.16,-.166,.093,.41,.079,-53,0,-24*s,'pitch',9,1.35,45)
    add(head,'blade',4,s*.18,-.033,-.128,.105,.33,.086,-109,0,-13*s)
    // The elbow trails the shoulder, then each primary feathers out behind it.
    const shoulder=add(body,'joint',0,s*.16,.076,.066,1,1,1,0,0,14*s,'roll',32*s,1.35,0)
    const flip=s<0?180:0
    add(shoulder,'wing',0,0,0,0,.91,.18,.67,0,0,flip)
    add(shoulder,'orb',3,s*.39,.029,.115,.84,.142,.26)
    const elbow=add(shoulder,'joint',0,s*.71,0,.044,1,1,1,0,0,4*s,'roll',21*s,1.35,-60)
    add(elbow,'wing',2,0,0,0,.93,.122,.476,0,0,flip)
    add(elbow,'crystal',1,s*.36,.036,.081,.79,.109,.15)
    for(let i=0;i<7;i++){
      const outer=i>2,parent=outer?elbow:shoulder
      const theta=8+i*11,length=.67+i*.061
      const x=outer?.024+.137*(i-3):.178+.172*i
      const a=theta*Math.PI/180
      const cx=x+.39*length*Math.sin(a),cz=-.015-.39*length*Math.cos(a)
      add(parent,'blade',[2,0,3,0,3,0,1][i],s*cx,0,cz,.235,length,.067,-93,0,-theta*s,'pitch',7,1.35,-12*i)
      if(i%2===0)add(parent,'blade',4,s*(x+.135*length*Math.sin(a)),.058,-.135*length*Math.cos(a),.128,length*.56,.06,-90,0,-theta*s)
    }
  }

  // A fan of long tail plumes flexes separately from the wing stroke.
  for(let n=-2;n<=2;n++){
    const i=Math.abs(n),length=1.49-.29*i
    add(body,'blade',[3,0,2][i],n*.172,-.085,-.42-length*.41,.22,length,.085,-94,0,-14*n,'pitch',9,1.35,65+i*22)
    add(body,'flame',i===1?3:1,n*.124,-.027,-.41-length*.25,.092,length*.72,.075,-90,0,-14*n,'pitch',7,1.35,65+i*22)
  }
  return {
    name:'Dawnfire Phoenix',duration:24,
    palette:['#f14418','#fff183','#951533','#ff9f12','#fff4d5','#260f32'],
    parts,
    program:[
      ['guard',.8,65,3.05],['shield',.55,68,8],
      ['seek',1.2,76,16],['burst',.55,60,4],['chain',.55,45,8],
      ['guard',1.45,81,2],['heal',.65,64,8],['orbit',1.5,45,3]
    ]
  }
}

function tideSpirit(){
  const {parts,add}=sculpt()
  const bell=add(-1,'joint',0,0,2.04,0,1,1,1,0,0,0,'bob',.13,.51)
  const crown=add(bell,'orb',2,0,.075,0,1.6,.73,1.6,0,0,0,'pulse',.048,.51,90)
  add(crown,'orb',0,0,.217,0,1.34,.594,1.34,0,0,0,'pulse',.05,.51,90)
  add(crown,'ring',1,0,-.012,0,1.59,1.59,.076,90,0,0,'pulse',.05,.51,90)
  add(crown,'ring',3,0,.431,0,1.09,1.09,.058,90,0,0,'pulse',.08,.51,135)
  add(crown,'crystal',1,0,.54,0,.36,.51,.36,0,0,0,'spin',75)
  add(crown,'star',4,0,.852,0,.213,.213,.072,0,0,0,'spin',-50)
  add(bell,'orb',4,0,-.269,0,.816,.47,.816,0,0,0,'pulse',.13,.99)
  add(bell,'crystal',1,0,-.425,0,.504,.61,.504,0,0,0,'spin',-54)
  const skirt=add(bell,'joint',0,0,0,0,1,1,1,0,0,0,'spin',13)
  for(let i=0;i<12;i++){
    const a=Math.PI*i/6
    const x=Number((.62*Math.sin(a)).toFixed(3)),z=Number((.62*Math.cos(a)).toFixed(3))
    const lobe=add(skirt,'orb',i%2?5:0,x,-.084,z,.373,.279,.38,0,i*30,0,'bob',.04,.9,i*30)
    if(i%2){
      add(lobe,'orb',1,0,-.027,.176,.117,.082,.088,0,0,0,'pulse',.26,.92,i*30)
      continue
    }
    // Each tendril bends in its own radial plane. The wave arrives later at
    // successive links, giving the dangling lights a slow, trailing motion.
    const length=[.39,.315,.354][(i/2)%3]
    let tip=lobe
    for(let j=0;j<4;j++){
      const phase=(i*54+360-j*40)%360
      const width=[.119,.093,.075,.06][j]
      tip=add(tip,'orb',[3,5,0,1][j],0,j?-length:-length*.6,0,width,length+.117,width,
        [-19,12,17,-9][j],0,0,'pitch',j===0?11:16,.67,phase)
    }
    add(tip,'crystal',i%4?1:4,0,-length*.56,0,.123,.202,.123,0,0,0,'pulse',.21,.81,i*30)
  }
  return {
    name:'Moonveil Jellyfish',duration:22,
    palette:['#3074ef','#88fffb','#2c1869','#c464ff','#ff96d6','#6352da'],
    parts,
    program:[
      ['wait',1.15,0,1],['seek',1.45,51,14],['pull',.72,98,8],['frost',.62,59,5],
      ['burst',.69,65,5],['orbit',1.65,48,4],['chain',.72,46,9],['guard',.88,83,2]
    ]
  }
}

export const phoenix=dawnBird()
export const jellyfish=tideSpirit()
