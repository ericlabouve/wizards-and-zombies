import * as T from 'three'
import {banks} from './orreryRoutes.js'
import {courtHeight} from './orreryHeight.js'
import {basalt,breakers} from './coastlineLight.js'

const {sin,cos,PI,abs,min,max,pow,sqrt,exp}=Math
const {smoothstep,lerp}=T.MathUtils
const tau=2*PI
const corners=banks[0].filter(b=>abs(b.x)>10&&abs(b.z)>14)

// Distances point inwards from the collision edge. Take the first
// intersection of a ray with the blocked banks, leaving room for the
// player to see exactly where the flat walking surface gives way.
function extent(x,z,nx,nz){
  let limit=0
  for(const b of corners){
    if(b.x*x<0||b.z*z<0)continue
    const dx=(abs(x)-abs(b.x)+b.w*.5)/max(.01,abs(nx))
    const dz=(abs(z)-abs(b.z)+b.d*.5)/max(.01,abs(nz))
    const inner=min(dx,dz),outer=max(dx-b.w/max(.01,abs(nx)),dz-b.d/max(.01,abs(nz)))
    if(inner>outer)limit=max(limit,inner)
  }
  return max(0,limit)
}

// Measured around the island, starting at the northwest corner.
// Tangled, deeply undercut headlands break up the long low beaches.
const promontories=[
  [4.3,5.8,3.5],[11.4,2.1,1.4],[22.2,3.4,1.1],[30.6,4.6,6.4],
  [40.2,3.3,1.3],[52.7,5.7,3.3],[60.1,1.9,1.6],[71.9,1.7,2.4],[75.2,4.7,7.53],
  [84.4,4.4,3.8],[91.3,2.1,1.7],[100.1,7.7,3.1],[111.4,4.7,5.2],
  [127.7,3.5,1.9],[135.7,5.7,4.9],[149.1,5.1,2.6],[158.4,2.7,1.7],
  [166.9,3.2,1.87],[173.7,2.1,2.9],[177.9,4.8,8.03],[183.1,2.2,2.4]
]
function edgePoint(s){
  s=(s%192+192)%192
  const side=Math.floor(s/48),t=s-48*side-24
  const x=[t,24,-t,-24][side],z=[-24,t,24,-t][side]
  const d=sqrt(x*x+z*z),nx=x/d,nz=z/d
  return {x,z,nx,nz,inset:extent(x,z,nx,nz)}
}
function profile(s){
  s=(s%192+192)%192
  const {x,z,nx,nz,inset:raw}=edgePoint(s)
  let bank=raw
  if(abs(x)>7&&abs(z)>12){
    // Smooth across the joined rectangles along the tangent. Keep a
    // low apron of wet pebbles, even at the foot of a deep notch.
    let sum=0
    for(let j=-5;j<=5;j++)sum+=edgePoint(s+.47*j).inset*(6-abs(j))
    bank=min(raw+.58,sum/36)
  }
  const a=tau*s/192
  const rock=.49+.264*sin(43*a+.821*sin(12*a))+.155*cos(81*a)+.088*sin(127*a)
  let horn=0
  for(const [anchor,width,reach] of promontories){
    const gap=abs(s-anchor)
    const n=min(gap,192-gap)/width
    if(n<2.6)horn+=reach*exp(-n*n)
  }
  const beach=.5+.31*sin(7*a+.57)+.17*cos(15*a+.914)
  const edge=.264+.29*rock+.273*beach
  const width=edge+.327*rock+horn*(.92+.388*rock)
  const inlet=smoothstep(horn,.19,2.47)
  const lift=.018+.247*rock+.079*beach+.141*min(horn,3.)
  const open=1-smoothstep(horn,.31,1.689)
  const water=width+.331+.149*rock
  const dip=smoothstep(horn,3.3,8.3)
  const height=offset=>courtHeight(x+offset*nx,z+offset*nz)
  const crown=(u)=>height(u)+.044+smoothstep(raw+u,-.14,1.59)*min(1.339,bank)*(.482+.739*rock)
  const level=height(0),inset=-bank
  const low=min(-1.37,level-.543)
  const drop=level-low
  function at(offset,y,light,wet,kind=0,aux=0){
    return [x+nx*offset,y,z+nz*offset,light,wet,kind,aux]
  }
  function crag(i){
    // Inward roots share the deck's relief. The shingle gives way to a
    // broken lip that steps back under the ledge, then out into the swell.
    const r=inset-max(.306,.319+.548*rock+.507*beach+.326*sin(2*a+cos(6*a))*sin(16*a))
    const shelf=inset*.572
    const base=crown(0)
    switch(i){
      case 0:return at(r-.369,-.13+height(r-.369),.14,.56)
      case 1:return at(r,.033+height(r),.381,.43)
      case 2:return at(inset-.219,height(inset-.219)+.03+.054*rock,.619,.66)
      case 3:{
        const ledge=smoothstep(raw+shelf,-.09,.491)
        return at(shelf-.01,crown(shelf)+(.039+.143*ledge-.058*open*ledge)*rock,.771,.63)
      }
      case 4:return at(width*.273,base+lift*(.235+.573*inlet),.872,.64)
      case 5:return at(width*.583,lerp(base,level,.59)+.427*lift+.169*rock-.141*open,.628,.72)
      case 6:return at(width*.907,lerp(level+lift*.193-.156+.293*rock,-.81,dip*.87),.847,.78)
      case 7:return at(width,lerp(level-.298-.067*rock,-1.13,dip*.91),.65,.93)
      case 8:return at(width-.131-.241*rock,lerp(level-.157-.513*drop,-1.31,dip*.91),.349,.91)
      case 9:return at(water-.145,low+.059,.629,1)
      case 10:return at(water+.981,-2.704,.168,1)
    }
  }
  return {s,x,z,nx,nz,width,water,bank,rock,beach,level,at,crag}
}

function batch(scene,material,name,order){
  const xyz=[],fields=[],index=[]
  function grid(n,m,point){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,r,g,b,a]=point(i/n,j/m,i,j)
      const k=xyz.length/3
      xyz.push(x,y,z);fields.push(r,g,b,a)
      if(i&&j)index.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
    }
  }
  function submit(){
    const g=new T.BufferGeometry()
    g.setIndex(index)
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('strand',new T.Float32BufferAttribute(fields,4))
    g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.name='Salt Wake • '+name
    m.renderOrder=order
    m.userData.levelOnSlope=true
    scene.add(m)
    return m
  }
  return {grid,submit}
}

// Exposed rock breaks into tilted books of shale, all carried the same
// way by the swell. The faces are cut back near the water, pockmarked at
// their shoulders, and wind down to a rounded, chipped top.
function stack(batch,lite,x,z,floor,peak,span,depth,direction,lean,seed,bank){
  // Ease protruding faces back into the convex collision footprint.
  // Clamping the whole boulder to one bank keeps every triangle clear
  // of the adjacent path, including a diagonal between two joined banks.
  function shoulder(value,center,size){
    const range=size*.5
    const u=(value-center)/range
    return center+range*(abs(u)<.61?u:Math.sign(u)*(.61+.39*Math.tanh((abs(u)-.61)/.39)))
  }
  const dx=cos(direction),dz=sin(direction)
  const n=lite?6:8
  const strata=span<.55?[0,.719,1]:lite?[0,.57,.879,1]:[0,.42,.721,.921,1]
  batch.grid(n,strata.length-1,(u,v,i,j)=>{
    const t=strata[j],a=tau*u+seed+.16*t
    const ripple=.698+.167*sin(a*3+seed)+.131*cos(5*a+.671*seed+t)+.117*cos(9*t+a*4)
    const size=t===1?.001:t>.796?.583+.162*sin(seed):t>.55?.76:1.183
    const radius=size*(.644+.592*ripple)
    const along=span*(cos(a)*radius+lean*t*t)
    const side=depth*sin(a)*radius
    const h=lerp(floor,peak,t)+(peak-floor)*(.171*(ripple-.66)-.127*cos(a))*t*size
    let X=x+dx*along-dz*side,Z=z+dz*along+dx*side
    if(bank){
      X=shoulder(X,bank.x,bank.w)
      Z=shoulder(Z,bank.z,bank.d)
    }
    return [X,!bank&&j===0?min(h,-2.719):h,Z,
      .14+.84*t+.337*(ripple-.66),.858-.573*t,1,seed]
  })
}

function skerries(land,sea,lite,rand){
  // Four distinct silhouettes: the submerged ribs below the shell,
  // the eastern spurs, a long stack to the south and a shattered horn.
  const spines=[
    [1.7,4,.74,1.6],[8.9,3,.94,.98],[31.8,3,1.3,1.46],[42.3,3,.63,1.07],
    [51.2,5,1.38,1.6],[74.7,5,1.19,1.637],[61.4,2,.59,.68],[84.9,5,1.21,1.93],[98.2,5,.91,1.31],
    [106.1,3,.62,.91],[130.7,3,.61,.83],[136.9,6,1.3,2.36],[146.2,4,1.17,1.43],
    [158.2,3,.58,.71],[172.8,3,.65,.94],[177.3,5,1.39,2.05],[184.3,4,.72,1.16]
  ]
  for(const [s,count,size,lift] of spines){
    const side=sin(s)>.1?1:-1
    for(let j=0;j<count;j++){
      const f=j/count,p=profile(s+side*j*size*.779)
      const turn=Math.atan2(p.nz,p.nx)+.83*side
      const width=size*(1-.59*f)*(.71+.43*rand())
      const reach=max(width+.081,p.width*(.51+.433*rand()))
      const top=p.level+lift*(.57+.42*rand())*(1.25-f)
      stack(land,lite,p.x+p.nx*reach,p.z+p.nz*reach,p.level-1.46,min(6.39,top),
        width*1.17,width*.661,turn,.786+rand()*.581,s+j*3.116)
    }
  }
  // The oldest beds break through at the four blocked corners.
  for(let i=0;i<corners.length;i++){
    const b=corners[i],length=max(b.w,b.d)
    const count=max(2,Math.round(length*.69))
    const along=b.w>b.d
    for(let j=0;j<count;j++){
      const t=(j+.25+.5*rand())/count-.5
      const x=b.x+(along?t*b.w:0)
      const z=b.z+(along?0:t*b.d)
      const h=courtHeight(x,z)
      const r=min(.911,b.w*.36,b.d*.36)
      const direction=Math.atan2(z,x)+.634*(i%2?1:-1)
      const height=min(1.836,.371+r*(1.19+1.063*rand()))
      stack(land,lite,x,z,h-.19,h+height,r*(1.461+.519*rand()),r*1.141,direction,.361+rand()*.596,7*i+j,b)
    }
  }
  // Low teeth emerge just outside the white water. They inherit the same
  // tilt while each forms a small lee of calm water behind it.
  for(let k=0;k<(lite?14:28);k++){
    const p=profile(k*73.33+5.141)
    const out=p.water+1.376+rand()*3.787
    const x=p.x+out*p.nx,z=p.z+out*p.nz
    const angle=Math.atan2(p.nz,p.nx)+.761
    const span=.36+rand()*1.17
    stack(land,lite,x,z,-2.521,-1.318+span*.684,span,span*.494,angle,.508,k)
    sea.grid(lite?9:14,2,(u,v)=>{
      const a=tau*u
      const s=span*(.411+1.27*v)*(.82+.14*cos(3*a+k))
      return [x+cos(a)*s,-1.667,z+sin(a)*s,.228+v*.772,k+u*span*4,2,1]
    })
  }
}

// The two stranded shells rest on sloping reefs. The wing on the
// exposed side of each one has broken into detached shards.
function reef(land,sea,lite,X,Z,heading,scale){
  const dx=cos(heading)*scale,dz=sin(heading)*scale
  const x=(u,v)=>X+u*dx-v*dz
  const z=(u,v)=>Z+u*dz+v*dx
  for(const [u,v,h,w,d] of [
    [-6.83,-.54,-.29,1.378,.761],[-4.61,-.58,1.633,2.597,1.702],
    [-2.794,.224,.719,2.827,1.719],[.26,-.192,1.069,3.12,1.628],
    [1.141,-1.473,.603,1.962,1.241],[3.27,-.19,1.619,2.193,1.783],
    [4.591,-.912,2.412,1.539,1.158],[6.52,-.318,1.13,1.14,.982],
    [8.21,.414,-.184,.728,.731],[10.486,-1.61,-.772,.69,.519]
  ]){
    const lift=h*scale+.49*sin(X+u)
    stack(land,lite,x(u,v),z(u,v),-2.916,lift,w*scale,d*scale,heading,.488,u+v+Z)
  }
  sea.grid(lite?25:36,3,(u,v)=>{
    const a=tau*u,r=v*(.426+.041*sin(7*a))
    const along=(6.981+11.36*r)*cos(a)+.719
    const out=(1.641+6.72*r)*sin(a)
    return [x(along,out),-1.669,z(along,out),v,along+out,2,1]
  })
}

// West of the quay a seam has washed through the headland. The
// opening curves under a thinner, fractured edge on the sea side.
function arch(land,sea,lite){
  const X=-15.68,Z=30.73,angle=.344,dx=cos(angle),dz=sin(angle)
  const point=(u,v)=>{
    const a=u*PI,b=v*tau
    const side=.637+.361*sin(a)
    const rough=.113*cos(16*a+2*b)+.069*sin(33*a-b)+.091*cos(7*b+a)
    const step=.843+.14*cos(7*a)+rough
    const depth=(1.42-.713*sin(a))*(step+.149*sin(4*b+a*3))
    const width=(1.627-.917*sin(a))*(step+.169*cos(3*b+a))
    const x=(4.841+width*cos(b))*cos(a)+.462*sin(4*a)
    const z=depth*sin(b)+1.144*cos(1.41*a)-.613*sin(PI*u)
    const h=-2.734+(6.44+width*cos(b))*pow(max(0,sin(a)),.868)+.388*sin(3*a)
    return [X+dx*x-dz*z,h,Z+dz*x+dx*z,(.553+.287*cos(b)+rough)*side,.717,1,1]
  }
  land.grid(lite?27:47,lite?8:14,point)
  for(const u of [.096,.127,.181,.247,.772,.843,.886]){
    const [x,y,z]=point(u,.49)
    const t=abs(u-.5)
    stack(land,lite,x,z,-2.84,y+.714+t*2,.629+.77*t,.54+t,angle,.26,u*13)
  }
  for(const sign of [-1,1]){
    const x=X+sign*4.81*dx,z=Z+sign*4.81*dz
    sea.grid(lite?15:23,3,(u,v)=>{
      const a=u*tau,r=1.54+v*(1.728+.316*cos(3*a))
      return [x+r*cos(a),-1.676,z+r*sin(a),v,u*8,2,.84]
    })
  }
}

// The lee side of a ridge catches spindrift. Use the same transparent
// batch as the wash so a long crest never costs a draw of its own.
function spray(sea,lite){
  for(const [s,span,lift] of [
    [7.1,2.9,2.3],[20.3,4.2,3.7],[33.7,2.14,3.1],[51.,4.79,2.93],
    [64.3,2.76,2.37],[78.9,3.74,1.54],[85.9,3.52,2.29],[96.,4.21,1.49],
    [101.,3.34,2.67],[115.64,5.33,1.51],[128.31,3.42,1.08],
    [139.5,4.86,2.11],[149.9,4.1,2.38],[161.6,3.7,2.29],[173.3,4.14,2.43],[182.,3.6,2.81]
  ]){
    const p=profile(s)
    const x=p.x+p.nx*(p.water+.586),z=p.z+p.nz*(p.water+.586)
    sea.grid(lite?5:9,lite?2:4,(u,v)=>{
      const t=(u-.5)*span
      const w=t*(.84+.633*v)+.153*v*cos(s+t)
      const y=lift*(.61+.31*sin(PI*u)+.231*cos(17*u+s))*v
      const curl=.419*sin(v*PI)+.117*sin(7*u)
      return [x-p.nz*w-p.nx*curl,y-1.842,z+p.nx*w-p.nz*curl,u,v,3,s]
    })
  }
}

function pebbles(land,lite,rand){
  // Gather the smaller fragments in drifts. No loose stone rises more
  // than an ankle above the walking plane.
  for(let i=0;i<(lite?29:59);i++){
    const s=192*rand()
    const n=lite?2:4
    for(let j=0;j<n;j++){
      const p=profile(s+(rand()-.5)*1.64)
      const width=(.157+.174*rand())/(1+j*.59)
      const reach=-p.bank-.454-.832*rand()
      const x=p.x+reach*p.nx,z=p.z+reach*p.nz
      const yaw=rand()*tau
      land.grid(5,1,(u,t)=>{
        const a=tau*u+yaw
        const r=width*(1-.989*t)*(.97+.22*cos(3*a+i))
        const X=x+r*cos(a),Z=z+r*.82*sin(a)
        return [X,courtHeight(X,Z)+width*(.673*t-.393+.096*sin(a)*(1-t)),Z,
          .24+.58*t,.68,1,s]
      })
    }
  }
}

export function saltWake(scene,lite,texture,clock){
  let seed=11795
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const land=batch(scene,basalt(clock),'black shale',0)
  const sea=batch(scene,breakers(texture,clock,lite),'white water',3)
  // The closure coincides exactly and each corner has its own profile.
  const n=lite?220:356
  const coast=Array.from({length:n+1},(_,i)=>profile(192*i/n))
  const rows=lite?[0,1,2,3,4,6,7,9,10]:[0,1,2,3,4,5,6,7,8,9,10]
  land.grid(n,rows.length-1,(u,v,i,j)=>coast[i].crag(rows[j]))
  const surf=lite?[-.337,0,.32,.719,1]:[-.337,-.154,0,.16,.391,.652,1]
  sea.grid(n,surf.length-1,(u,v,i,j)=>{
    const p=coast[i],t=surf[j]
    const distance=p.water+t*(2.73+3.56*p.beach+1.327*p.rock)
    return p.at(distance,-1.646,t,192*u,0,p.rock)
  })
  // A low wash reaches the black sand along the quay. At the raised
  // terraces it fades to dark wet grit, below the player's soles.
  sea.grid(n,lite?1:2,(u,v,i)=>{
    const p=coast[i]
    const edge=1.3+.73*p.beach+.43*sin(tau*41*u)+.19*cos(tau*16*u)
    const offset=-p.bank-.16-(1-v)*edge
    const y=courtHeight(p.x+p.nx*offset,p.z+p.nz*offset)
    return p.at(offset,y+.019,v,192*u,4,p.rock)
  })
  skerries(land,sea,lite,rand)
  reef(land,sea,lite,30.36,35.69,-.666,1)
  reef(land,sea,lite,-28.12,-33.08,2.632,1.26)
  arch(land,sea,lite)
  pebbles(land,lite,rand)
  spray(sea,lite)
  const rock=land.submit(),foam=sea.submit()
  return show=>{rock.visible=foam.visible=show}
}
