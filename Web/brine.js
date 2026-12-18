import * as T from 'three'
import {brineMesh} from './brineMesh.js'
import {brineGlass} from './brineGlass.js'

const {PI,sin,cos,min,max,atan2,hypot}=Math,tau=PI*2
const {clamp,lerp,damp,smoothstep:step}=T.MathUtils
const V=(x,y,z)=>new T.Vector3(x,y,z)

// Target curves for a resting spiral and a stretched swimming stroke.
// Equal arc-length samples keep the segmented shell's spacing as it opens.
function curve(knots){
  return new T.CatmullRomCurve3(knots.map(([z,y,x=0])=>V(x,y,z))).getSpacedPoints(30)
}
const moored=curve([
  [-.638,1.12],[-1.021,1.068],[-1.324,.826],[-1.627,.494],[-1.945,.322],
  [-2.286,.371],[-2.571,.648],[-2.636,1.019],[-2.465,1.36],[-2.142,1.502],
  [-1.862,1.413],[-1.747,1.172],[-1.828,.935],[-2.043,.867],[-2.215,.993],[-2.164,1.131],[-2.044,1.135]
])
const running=curve([
  [-.638,1.12],[-1.214,.98],[-1.631,.772],[-2.147,.593],[-2.67,.561],
  [-3.258,.735],[-3.568,1.124],[-3.419,1.516],[-3.036,1.571],[-2.869,1.304],[-3.009,1.12]
])

export function createBrine(lite=false,online=false){
  const rig=brineMesh(lite),{geometry,bones,trunk,neck,skull,tail,legs}=rig
  const {material,motion,tide}=brineGlass()
  const root=new T.Group(),mesh=new T.SkinnedMesh(geometry,material)
  root.name='Brine'
  mesh.name='Tide steed'
  root.add(mesh);mesh.add(...bones)
  mesh.castShadow=mesh.receiveShadow=true
  // Include the rendered crown of the north ramp in the culling bounds.
  mesh.boundingSphere=new T.Sphere(V(0,2.86,-.795),5.41)
  mesh.bind(new T.Skeleton(bones))
  const soles=legs.map(({hoof})=>({bone:hoof,local:V(0,-.164,.065)}))
  const fore=V(),right=V(),up=V(),basis=new T.Matrix4()
  const angle=new T.Euler(),bend=new T.Quaternion()
  let lastX=0,lastZ=0,speed=0,stride=0,bob=0,look=0,lean=0
  let placed=false,mounted=false

  function swim(time,gait,boost,turn){
    const open=.847*gait+.153*boost*gait
    const phase=time*1.907+stride*tau
    for(let i=0;i<tail.length;i++){
      const s=i/30,p=tail[i].position
      p.copy(moored[i]).lerp(running[i],open)
      p.x+=s*(.157+.319*gait)*sin(phase-5.163*s)+.61*turn*s
      p.y+=bob+(.052+.117*gait)*s*cos(phase-5.46*s)
      p.z+=s*.062*sin(time*1.69-3.6*s)
    }
    // A horizontal reference stays valid through the vertical turn
    // around the shell, so dorsal ribs never flip at the top of the arc.
    for(let i=0;i<tail.length;i++){
      fore.subVectors(tail[max(i-1,0)].position,tail[min(i+1,30)].position).normalize()
      right.set(1,0,0).addScaledVector(fore,-fore.x).normalize()
      up.crossVectors(fore,right)
      tail[i].quaternion.setFromRotationMatrix(basis.makeBasis(right,up,fore))
      tail[i].rotateZ(.137*sin(time*2.814-i*.229)*step(i,0,15))
    }
  }

  function canter(leg,gait,charge,jump){
    const {upper,lower,hoof,s}=leg
    const phase=(stride+(s<0?.083:.358))%1,land=.386-.138*charge
    const t=clamp((phase-land)/(1-land),0,1),swing=sin(t*PI)
    const travel=(phase<land?1-2*phase/land:2*step(t,0,1)-1)*(.318+.185*charge)
    const lift=gait*swing*(.236+.147*charge)+jump*(.253+.054*s)
    const dz=hoof.home.z-upper.home.z+travel*gait+.091*jump
    const dy=upper.home.y+bob-hoof.home.y-lift
    const a=.536,b=.421,dist=hypot(dy,dz),stretch=max(1,dist/(a+b))
    const phi=atan2(-dz,dy)
    const knee=Math.acos(clamp((a*a+dist*dist-b*b)/(2*a*dist),-1,1))
    const flex=max(gait,jump)
    const top=lerp(.10468,phi-knee,flex)
    upper.position.copy(upper.home);upper.position.y+=bob
    upper.rotation.x=top-.10468
    upper.scale.y=stretch
    lower.position.set(upper.position.x,upper.position.y-a*cos(top)*stretch,upper.position.z-a*sin(top)*stretch)
    const endY=hoof.home.y+lift,endZ=upper.position.z+dz
    lower.rotation.x=atan2(lower.position.z-endZ,lower.position.y-endY)-.03324
    lower.scale.y=hypot(lower.position.y-endY,lower.position.z-endZ)/b
    hoof.position.set(hoof.home.x,endY,endZ)
    hoof.rotation.x=lift*1.054
  }

  function update(d,dt){
    root.visible=!!d[1970]
    if(!root.visible){placed=false;return}
    const time=d[10],x=d[1972],z=d[1973],facing=atan2(d[1974],d[1975])
    const ride=!!d[1971],who=d[2451]|0
    const jumpSlot=who===0?7:who===1&&!online?2407:2500+8*who
    const air=ride?d[jumpSlot]||0:0
    const boost=ride?step(d[1977]||0,0,.32):0
    if(!placed||mounted!==ride){
      root.rotation.y=facing;speed=stride=look=0;lean=ride?1:0
      lastX=x;lastZ=z
    }else if(dt>0){
      speed=damp(speed,ride?min(12.2,hypot(x-lastX,z-lastZ)/dt):0,13,dt)
      lastX=x;lastZ=z
    }
    // Intermediate aiming passes have dt=0 and must leave stride intact.
    const turn=atan2(sin(facing-root.rotation.y),cos(facing-root.rotation.y))
    root.rotation.y+=turn*(1-Math.exp(-dt*15))
    root.position.set(x,air,z)
    placed=true;mounted=ride
    const gait=step(speed,0,5.4),charge=step(speed,5.4,9),jump=step(air,.02,.441)
    stride=(stride+dt*gait*(1.693+.536*charge+.351*boost))%1
    const idle=sin(time*1.94),wave=sin(stride*tau)
    bob=lerp(.008*idle,.014+.033*wave+.012*cos(2*tau*stride),gait)
    trunk.position.y=trunk.home.y+bob
    const dx=d[32]-x,dz=d[33]-z,target=atan2(dx,dz)-root.rotation.y
    const nearby=!ride&&dx*dx+dz*dz<36
    look=damp(look,nearby?clamp(atan2(sin(target),cos(target)),-.592,.592):0,4.53,dt)
    lean=damp(lean,ride?1:0,7,dt)
    neck.position.y=neck.home.y+bob
    neck.rotation.set(.035*idle+.106*lean+.125*charge+.041*gait*wave,.32*look,.044*sin(time))
    skull.position.copy(skull.home).sub(neck.home).applyQuaternion(neck.quaternion).add(neck.position)
    skull.quaternion.copy(neck.quaternion).multiply(bend.setFromEuler(angle.set(
      .036*idle+.041*wave*gait-.089*jump,.681*look+.048*sin(time*1.38),.017*sin(time*1.731))))
    for(const leg of legs)canter(leg,gait,charge,jump)
    swim(time,gait,boost,clamp(turn*Math.exp(-dt*15),-1,1))
    motion.set(time,ride?1:0,gait,boost)
    tide.set(max(d[3426]||0,d[3412]===2?.74:0),.981*max(0,cos(time*1.52+1.36))**155,0)
  }
  function dispose(){
    root.removeFromParent();mesh.skeleton.dispose();geometry.dispose();material.dispose()
  }
  return {root,soles,update,get saddleY(){return 1.49+bob},get bob(){return bob},dispose}
}
