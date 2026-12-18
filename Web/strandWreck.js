import * as T from 'three'
import {courtHeight} from './orreryHeight.js'
import {wreckSurface,saltMist} from './strandWreckLight.js'

const {PI,sin,cos,pow,exp,min,max,abs}=Math
const {lerp,smoothstep}=T.MathUtils
const tau=PI*2
const limb=0,copper=1,bronze=2,edge=3,shell=4,salt=5,iron=6,glass=7,railFace=8
const x=24,z=-41,turn=-.47

// Local +Z faces the approach. Keep every casting, spar, coil and bank
// in a single indexed mesh. The last attribute selects its finish.
export function foundry(lite){
  const xyz=[],finish=[],tri=[]
  function grid(material,n,m,point,round=false){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m
      const [a,b,c,light=1,s=u,t=v]=point(u,v,i,j)
      const k=xyz.length/3
      xyz.push(a,b,c);finish.push(s,t,light,material)
      if(i&&j){
        if(!round||j>1)tri.push(k-n-2,k-n-1,k-1)
        if(!round||j<m)tri.push(k-1,k-n-1,k)
      }
    }
  }
  function bead(material,[x,y,z],w,h,d,light=1,n=lite?5:8,m=lite?3:4){
    grid(material,n,m,(u,v)=>{
      const a=u*tau,b=(v-.5)*PI
      return [x+w*cos(a)*cos(b),y+h*sin(b),z+d*sin(a)*cos(b),light]
    },true)
  }
  // Transport a cross-section along the surviving rails. The little
  // twisted ends are simply the same section crushed down to a splint.
  function rail(material,n,path,width,light=1,m=lite?4:6){
    const track=[],frame=[]
    const axis=new T.Vector3(),radial=new T.Vector3(),side=new T.Vector3()
    for(let i=0;i<=n;i++)track.push(new T.Vector3(...path(i/n)))
    for(let i=0;i<=n;i++){
      axis.subVectors(track[min(n,i+1)],track[max(0,i-1)]).normalize()
      if(!i)radial.set(0,abs(axis.y)>.82?0:1,abs(axis.y)>.82?1:0)
      side.crossVectors(axis,radial).normalize()
      radial.crossVectors(side,axis)
      frame.push([radial.clone(),side.clone()])
    }
    grid(material,n,m,(u,v,i)=>{
      const [p,q]=frame[i],o=track[i],r=typeof width==='function'?width(u):width
      const a=r*cos(v*tau),b=r*sin(v*tau)
      return [o.x+p.x*a+q.x*b,o.y+p.y*a+q.y*b,o.z+p.z*a+q.z*b,light]
    })
  }
  function rod(material,a,b,r,light=1){
    rail(material,1,t=>a.map((w,i)=>lerp(w,b[i],t)),r,light)
  }
  function cast(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('stamp',new T.Float32BufferAttribute(finish,4))
    g.setIndex(tri);g.computeVertexNormals()
    return g
  }
  return {grid,bead,rail,rod,cast,lite}
}

// Broken limb of the sextant. The outer rail survived the impact, the
// inner one has been sheared away to a long, ragged copper hook.
function crescent({grid,bead,rail,rod,lite}){
  const n=lite?69:111
  function plate(u,v,depth=0,light=1){
    const a=-.173+2.14*u
    const lip=smoothstep(u,.59,.99)
    const crack=.231*sin(87*u)+.171*sin(204*u)+.253*cos(118*u)+.26*sin(37*u)
    const bite=exp(-((u-.748)**2)*4100)+.63*exp(-((u-.268)**2)*4600)
    const torn=lip*(.139+crack)+bite*.73
    const width=(6.735-.97*u)*(1-u**2.12)**1.21
    const rim=22.12+.053*cos(23*u)+.047*sin(46*u)-.79*smoothstep(u,.798,1)
    const r=rim-max(0,width-torn*(1-u**15))*v
    const twist=.25*sin(a)+.076*cos(a)
    const fall=.44+1.51*sin(a*1.074)-.168*cos(2.3*a)
    return [-7.46+1.052*r*cos(a),-1.61+r*sin(a),
      .574+fall+width*twist*(v-.5)+depth*(1-.61*lip),light,u,v]
  }
  // Half-round gutters and bevels flank the incised scales.
  const strips=[
    [0,-.061,.28],[.012,.087,1.61],[.031,.116,1.25],[.047,.036,.49],
    [.061,.02,.71],[.089,.067,1.26],[.123,0,.87],
    [.516,.061,1],[.854,0,.75],[.881,.074,1.13],[.902,-.013,.61],
    [.939,.094,1.18],[.981,.112,1.12],[1,-.073,.45]
  ]
  grid(limb,n,strips.length-1,(u,v,i,j)=>plate(u,...strips[j]))
  grid(bronze,n,2,(u,v)=>plate(u,v,-1.217,.51))
  for(const v of [0,1]){
    grid(copper,n,3,(u,t)=>{
      const depth=lerp(-1.217,v?-.073:-.061,t)
      return plate(u,v,depth,.39+.318*t)
    })
    rail(edge,n,u=>plate(u,v?.969:.017,.119),u=>.082*(1-u**5),1.36,4)
  }
  // Dovetailed plates with surviving rivets and hammered rosettes.
  for(let i=1;i<11;i++){
    const u=i/11
    grid(bronze,2,6,(s,v)=>plate(u+(s-.5)*.0021,v,.127,.52))
    for(const v of [.145,.814]){
      for(const side of [-1,1]){
        const p=plate(u+side*.006,v,.082)
        bead(edge,p,.117,.117,.083,1.28,5,3)
      }
    }
    if(i%2===0&&i<9){
      const c=plate(u,.634,.145),r=i===8?.24:.348
      bead(bronze,c,r*1.17,r*1.17,r*.41,.5)
      rail(edge,lite?10:15,t=>[c[0]+r*cos(t*tau),c[1]+r*sin(t*tau),c[2]+.133],.053,1.51,4)
      bead(copper,[c[0],c[1],c[2]+.098],r*.69,r*.69,r*.443,1.19)
    }
  }
  for(const [u,len,bend] of [[.796,2.17,.678],[.739,3.96,-.217],[.734,2.57,-.46],
    [.604,1.94,.263],[.863,.92,-.287],[.923,.617,-.351]]){
    const p=plate(u,.98,-.467)
    rail(bronze,7,t=>[p[0]+bend*sin(PI*t*.741),p[1]-len*t,p[2]-.5*t],
      t=>.128*(1-.923*t),.74,4)
  }
  // The long end is made of thin copper skins. Parted laminations
  // curl back from the crack, with their broken edges still exposed.
  for(const [u,length,fold] of [[.846,.612,-.13],[.764,.91,-.38],[.724,1.17,.41],
    [.694,.761,.37],[.615,.759,-.23]]){
    grid(copper,5,4,(s,t)=>{
      const p=plate(u+(s-.5)*.024,.945,-.552)
      const tear=t*(.56+.314*sin(7.2*s)+.196*cos(17*s))
      return [p[0]+fold*t,p[1]-length*tear,p[2]+.29*sin(6.12*s)*t,.738-.263*tear]
    })
  }
  // Snapped teeth along the underside have been torn out of line.
  // Their stems stay in the sockets even where the plate has folded.
  for(let j=0;j<13;j++){
    const u=.263+.0368*j
    const p=plate(u,.957,-.529)
    const length=.257+.196*sin(7.421*j)+.169*cos(2.164*j)
    const a=2.14*u-.173
    rod(iron,p,[p[0]-(.42+length)*cos(a),p[1]-(.42+length)*sin(a),p[2]-.081],.107,.62)
  }
  // The broken sight vane hangs a little way off its axis.
  const path=t=>plate(.33+.391*t,.971,-.811)
  rail(bronze,lite?21:37,t=>{
    const p=path(t)
    return [p[0]-.741*t*t,p[1]-1.726*t*t,p[2]+.29*sin(5*t)]
  },t=>.216-.107*t,.613)
}

// A continuous logarithmic coil. Consecutive turns meet at the umbilicus.
// The raised ribs curl around the section, with finer sutures between.
function ammonite({grid,bead,rail,lite}){
  const laps=3.25,ribs=22,segments=lite?286:429
  const front=lite?7:10,back=lite?3:4
  // The ratio of outer to inner radius must equal the expansion of
  // one revolution. A whole number of vertices per turn gives exactly
  // matching points even along the corrugated seam.
  const growth=3.316/(laps*tau),width=Math.tanh(growth*PI)
  grid(shell,segments,front+back,(t,v,i,j)=>{
    const b=PI*(j<=front?j/front:1+(j-front)/back)
    const a=3.96-laps*tau*(1-t)
    const theta=a+.32*sin(b)+.084*sin(2*b)+.019*sin(2*b+a)+.009*cos(3*a)
    const r=.238*exp(3.316*t+(theta-a)*growth)*(1+.141*cos(theta))
    const ridge=a*ribs+.86*sin(4*a)+.24*cos(9*a)
    const crown=.5+.5*cos(ridge)
    const groove=(.5+.5*sin(ridge-.87))**4
    const mantle=1+.111*crown**2.07-.039*groove+.013*sin(37*a+3*b)
    const rim=1+.029*crown-.014*groove+.005*sin(37*a+2*b)
    const reach=r*(1+width*cos(b))*rim
    const x=3.14+reach*cos(theta)
    const y=2.041+reach*sin(theta)
    const z=5.14-.146*(y-2.041)+.526*r*mantle*sin(b)-.087*reach*cos(theta)
    const depth=smoothstep(t,.57,.94)
    return [x,y,z,(.391+.656*depth)*(.718+.36*crown-.18*groove),
      ridge/tau,b/tau]
  })
  bead(iron,[3.14,2.041,5.14],.348,.348,.223,.51,10,5)
  rail(bronze,16,u=>{
    const a=4.2+u*tau*1.17,r=.298-.245*u
    return [3.14+r*cos(a),2.041+r*sin(a),5.372]
  },.039,1.48,4)
  bead(glass,[3.14,2.041,5.36],.084,.084,.063,.81,7,4)
}

// Remains of the gimbals behind the dial. See the sky through the frame,
// including where one bearing has fallen out of the circular rail.
function orbits({grid,bead,rail,rod,lite}){
  const n=lite?25:39
  function arc(center,horizontal,vertical,begin,end,r,thickness,colour){
    const path=(u,width=0,depth=0)=>{
      const a=lerp(begin,end,u)
      return center.map((c,k)=>c+(1+width)*(cos(a)*horizontal[k]+sin(a)*vertical[k])+(k===2?depth:0))
    }
    const rows=[[-1,-1,.41],[-1,.64,.47],[-.81,1,.89],[.83,1,.57],
      [1,.58,1.44],[1,-1,.67],[-1,-1,.4]]
    grid(r>.02?railFace:colour,n,rows.length-1,(u,t,i,j)=>{
      const [side,depth,value]=rows[j]
      return [...path(u,side*r,depth*thickness),value*(colour===bronze?.71:1)]
    })
    if(r>.029)rail(edge,n,u=>path(u,-.83*r,thickness+.02),.057,1.17,4)
    for(let i=1;i<(r>.025?10:5);i++){
      const pos=path(i/10,0,thickness)
      if(pos[1]>.3)bead(edge,pos,.112,.112,.091,1.11,5,2)
    }
    return path
  }
  const casing=arc([1.94,-1.31,-6.33],[22.32,3.33,.21],[3.11,13.66,-.87],
    -.4,3.26,.022,.22,bronze)
  const railA=arc([-1.33,-3.11,-4.41],[16.72,2.87,2.14],[3.52,17.14,-1.49],
    .817,3.63,.027,.277,copper)
  const railB=arc([-.27,-3.13,-3.82],[18.12,1.53,-1.21],[6.13,14.12,3.14],
    -.22,3.61,.051,.562,copper)
  arc([-5.32,-4.23,-1.92],[6.32,2.13,-5.53],[-5.71,15.92,1.22],
    .323,3.361,.018,.133,bronze)
  arc([7.13,-3.61,-7.14],[5.18,3.17,5.94],[8.21,16.74,-2.35],
    -.32,2.11,.012,.128,copper)
  arc([-13.48,-.83,-1.29],[3.64,-1.22,-3.67],[-4.46,8.87,1.62],
    .49,3.41,.017,.079,bronze)
  // A sheared gear still carries a few supporting webs. They run up
  // toward the broken hook but stop well short of its leading point.
  const broken=arc([1.97,-1.63,-7.14],[12.07,3.92,1.13],[-3.89,18.17,2.21],
    .54,2.94,.021,.269,bronze)
  for(const [t,u] of [[.28,.344],[.37,.429],[.49,.561],[.57,.616],[.66,.715]]){
    rod(iron,broken(t),casing(u),.184,.77)
    bead(copper,broken(t),.293,.273,.26,.94,6,3)
    rod(bronze,broken(t),casing(u+.061),.089,.94)
  }
  const grip=[-3.1,18.02,.993]
  rod(iron,broken(.397),grip,.311,.751)
  rod(copper,broken(.475),grip,.146,.681)
  rail(bronze,12,t=>[-3.04+11*t,18.09-3.087*t-.814*sin(t*PI),.98-.841*t],.068,.439,4)
  // A cracked spar, still attached to its hinge, rests in the salt.
  const foot=[-5.23,-1.21,2.36]
  const shoulder=railB(.589)
  for(const offset of [-.35,.35]){
    rod(bronze,[foot[0]+offset,foot[1],foot[2]],shoulder,.123,.813)
  }
  for(let j=1;j<=6;j++){
    const t=j/7
    const p=foot.map((v,i)=>lerp(v,shoulder[i],t))
    rod(copper,[p[0]-.35*(1-t),p[1],p[2]],[p[0]+.35*(1-t),p[1],p[2]],.086,.71)
  }
  const spindle=[-.19,9.72,-3.78]
  for(const [path,s,t] of [[railA,.367,.535],[casing,.58,.71],[railB,.563,.786]]){
    rod(bronze,path(s),spindle,.199,.93)
    rod(bronze,path(t),spindle,.128,.79)
    const f=path((s+t)*.5)
    rod(copper,f,[f[0]*.792,-1,f[2]-.91],.226,.581)
  }
  const hub=casing(.51)
  rod(copper,hub,spindle,.309,.871)
  bead(bronze,spindle,1.59,1.51,1.02,.79,14,7)
  bead(copper,[spindle[0],spindle[1],spindle[2]+.771],.983,.972,.48,1.38,14,7)
  bead(glass,[spindle[0],spindle[1],spindle[2]+1.17],.497,.497,.329,1.07,12,6)
  for(const radius of [1.213,2.63]){
    rail(edge,n,t=>[spindle[0]+radius*cos(t*tau),spindle[1]+radius*sin(t*tau),spindle[2]+.78],
      .092,.99,5)
  }
  const anchor=[-12.11,4.47,-2.33]
  rod(iron,anchor,spindle,.461,.59)
  for(let j=0;j<4;j++){
    const a=anchor.map((p,k)=>lerp(p,spindle[k],.17+.195*j))
    bead(bronze,a,.31,.62,.49,.973,6,4)
  }
  // A snapped outer planet still stands in its curved cradle.
  bead(copper,anchor,1.118,1.118,1.118,.981,14,7)
  rail(edge,n,t=>[anchor[0]+1.812*cos(t*tau),anchor[1]+1.727*sin(t*tau),
    anchor[2]+.823*cos(t*tau)],.111,1.28,4)
  rod(bronze,[-15,-1,.139],anchor,.246,.834)
  for(let j=0;j<7;j++){
    const u=.547+.044*j
    rod(bronze,railB(u),railA(.387+j*.061),.117,.63)
  }
}

// Salt sifts through the settled mechanism. A single irregular bed rolls
// down to the existing white plain on every side, never onto the court.
function burial({grid,bead,lite}){
  const bell=(x,z)=>exp(-x*x-z*z)
  function bed(x,z){
    const reef=bell((x-10.46)/4.47,(z-3.22)/4.21)
    const funnel=bell((x+7.64)/7.67,(z+2.51)/4.81)
    const drift=bell((x-5.11)/6.61,(z-7.42)/2.49)
    const crest=.42*sin(.76*x+.43*z)+.21*sin(1.76*x+.529*z)+.19*sin(2.816*z-.813*x)
    return .283+reef*2.27+funnel*1.58+drift*.473+crest*.742+.132*cos(x*2.37+z*2.91)
  }
  grid(salt,lite?62:102,lite?10:18,(u,v)=>{
    const a=tau*u
    const x=v*24.2*cos(a),z=-1.18+v*11.78*sin(a)
    const y=bed(x,z)+.53*pow(.5+.5*cos(7*a+v*3.87),3)*v
    const skirt=smoothstep(v,.769,1)
    const ao=.731*bell((x-3)/8.2,(z-6.1)/2.6)+.583*bell((x+6)/10.7,(z+2)/2.67)
    return [x,lerp(y,-2.8,skirt),z,1.064-ao,u,v]
  })
  // A few swept tongues catch the low sun. Their downwind sides taper
  // almost flat while the windward sides curl back towards the bronze.
  const drifts=[[-12.3,3.1,7.7,1.23,2.4],[-7.9,5.27,4.52,.84,2.3],
    [11.57,5.89,5.71,1.923,2.17],[4.7,8,5.66,.29,1.2],
    [-18.3,-1.57,5.3,1.14,3.1],[14,-3.12,7.01,1.91,2.63]]
  // Broken fragments of salt-encrusted plate collect at the feet of
  // the braces. Keep them small enough to read as debris at eye level.
  for(let j=0;j<(lite?18:33);j++){
    const t=(j*.618033989)%1
    const x=-16.2+29.031*t
    const z=1.317+3.441*sin(j*.678)+1.592*t
    const h=bed(x,z),r=.38+.331*sin(2.633*j+1)
    bead(j%5?salt:bronze,[x,h-.19-r*.36,z],r,.723*r,.76*r,.762+.124*cos(5*j),5,3)
  }
  for(const [ox,oz,w,h,d] of drifts){
    grid(salt,lite?13:23,7,(u,v)=>{
      const s=2*u-1,t=2*v-1
      const x=ox+w*s,z=oz+d*t+.37*sin(s*4)
      const rise=pow(1-s*s,1.52)*pow(1-abs(t)**.9,1.22)
      const y=lerp(-1.42,h+.637*bed(x,z),rise**.43)+.126*sin(11*s)*rise
      return [x,y,z,.813+.176*rise,u,v]
    })
  }
}

export function strandWreck(scene,lite){
  const casting=foundry(lite)
  crescent(casting)
  ammonite(casting)
  orbits(casting)
  burial(casting)
  const root=new T.Group()
  root.name='The fallen sextant'
  // The dunes blend the northeast shelf into the height of the north dial.
  root.position.set(x,courtHeight(0,z),z)
  root.rotation.y=turn
  root.userData.levelOnSlope=true
  root.visible=false
  const {surface,time,field}=wreckSurface(scene)
  root.add(new T.Mesh(casting.cast(),surface),saltMist(lite,field,time))
  scene.add(root)
  return (seconds,d,zone)=>{
    root.visible=zone===3
    if(root.visible)time.value=seconds
  }
}
