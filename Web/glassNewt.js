import {chooseAnatomy} from './ossuary.js'
import * as T from 'three'
import {newtMesh} from './newtMesh.js'
import {newtGlass} from './newtGlass.js'

const {sin,cos,PI}=Math
const {lerp,smoothstep:step,clamp}=T.MathUtils
const V=(x,y,z)=>new T.Vector3(x,y,z)

// Resting tangent of the tail, from sacrum to filament. The dorsal fin
// follows both yaw and pitch as a swimming wave runs out to its tip.
const bends=[.54,.65,.86,1.15,1.48,1.89,2.32,2.75,3.14,3.51,3.83,4.07,4.32,4.55,4.72,4.91,5.06]
const rises=[.048,.128,.175,.332,.583,.823,.93,.819,.636,.469,.321,.123,-.104,-.197,-.165,.17,.724]

export function glassNewt(lite){
  const root=new T.Group()
  root.name='Glass Newt'
  const rig=newtMesh(lite)
  const {bones,head,jaw,spine,gills,legs}=rig
  // Both drawing passes share this palette. Never bake a world transform
  // into the bind pose, since the encounter owns placement and yaw.
  const skin=newtGlass(),skeleton=new T.Skeleton(bones)
  root.add(...bones)
  root.updateMatrixWorld(true)
  skeleton.calculateInverses()
  for(const layer of ['solid','glass']){
    const mesh=new T.SkinnedMesh(rig[layer],skin[layer])
    mesh.name=layer==='solid'?'Nacre and night glass':'Gills, webs and dorsal veil'
    mesh.bind(skeleton,new T.Matrix4())
    mesh.frustumCulled=false
    root.add(mesh)
  }
  const xAxis=V(1,0,0),up=V(0,1,0),dir=V(),right=V(),top=V(),basis=new T.Matrix4()
  const start=V(),end=V(),elbow=V(),euler=new T.Euler(),offset=new T.Quaternion()
  function attach(b,parent,a,bend=0,c=0){
    b.position.copy(b.home).sub(parent.home).applyQuaternion(parent.quaternion).add(parent.position)
    b.quaternion.copy(parent.quaternion).multiply(offset.setFromEuler(euler.set(a,bend,c)))
  }
  function segment(b,p,q,s){
    dir.subVectors(q,p).multiplyScalar(s)
    b.position.copy(p)
    b.scale.x=dir.length()
    b.quaternion.setFromUnitVectors(xAxis,dir.normalize())
  }
  function trail(p,i,x,w){
    dir.set(x,-.07,-.046).applyQuaternion(spine[i].quaternion).add(spine[i].position)
    p.lerp(dir,w)
  }
  function pose(time,phase,t,hurt=0,turns=0){
    root.visible=phase>=3&&phase<=7
    if(!root.visible)return
    skin.turns.value=turns
    chooseAnatomy(rig.solid,turns>=1)
    t=clamp(t,0,1)
    const leap=phase===3?t:1,air=sin(PI*step(leap,0,.84))
    const toss=sin(PI*step(leap,.055,.402)),pounce=sin(PI*step(leap,.408,.792))
    const leaving=phase===6?t:0,endLife=phase===7?t:0
    const impact=phase===3?sin(PI*step(t,.762,1)):0
    const snap=phase===5?t:0
    const coil=step(snap,.015,.56)*(1-step(snap,.57,.725))
    const bite=step(snap,.57,.741)*(1-step(snap,.75,.996))
    const closed=step(snap,.663,.751)*(1-step(snap,.8,1))
    const gather=sin(PI*step(leaving,0,.48)),dive=step(leaving,.14,.74)
    const fall=step(endLife,.07,.66),sink=step(endLife,.65,1)
    const breath=.036*sin(3.65*time)*(1-fall)
    const pain=clamp(hurt,0,1)
    const flare=air+coil+.3*gather
    const heft=1.81*air-2.88*(1-step(leap,0,.34))-.26*impact
    const reach=.96*bite-.28*coil+.35*dive-.39*air
    const yaw=(.083*sin(1.82*time)-.066-.278*air+.164*pounce)*(1-bite)*(1-dive)
    const pitch=-.034+.146*air-.437*toss+.122*pounce+.227*impact-.137*coil+.194*bite+.972*dive+.24*fall-.066*pain
    const roll=.045*sin(2.55*time)-.187*air+.168*pounce+.092*coil+.716*fall
    head.position.set(.083*sin(1.82*time)+.42*fall-.357*air+.146*pounce,
      1.426+breath+heft+.334*coil-.18*bite-.16*gather-3.923*dive-.961*fall-1.5*sink+.063*pain,reach)
    head.rotation.set(pitch,yaw,roll,'YXZ')
    const gape=.473+.052*sin(3.65*time-.64)+.429*air+.517*coil-.453*closed
    attach(jaw,head,gape*(1-.96*dive)*(1-.85*fall))
    skin.state.set(time,coil,pain,endLife)
    skin.blink.value=Math.max(fall,.94*Math.pow(Math.max(cos(time*1.4+2.31),0),173)*(1-air)*(1-bite))

    // Each pair of gill bones lags the jaw and opens like a fan in air.
    for(const {b,distal,j,s} of gills){
      const wave=sin(time*5.2-j*1.45+s*.39)
      attach(b,head,(.037+.064*wave)+(.13-j*.07)*flare-.286*dive,-s*(.142+.069*wave+.17*flare),s*(.08+.07*flare))
      attach(distal,b,.137*sin(time*5.2-j*1.45-1.33),s*.149*cos(time*4.2-j),s*.018)
    }

    // The forebody follows the breach immediately. Each subsequent station
    // surfaces later, then the same motion runs nose-first into the dive.
    const launch=1-step(leap,.431,.773),fold=step(leaving,.172,.672)
    const tuck=launch+fold
    for(let i=0;i<=7;i++){
      const f=i/7,w=step(f,0,1),arch=sin(f*PI)
      const height=lerp(1.426,.982,w)+breath*(1+.55*arch)-.143*arch
      const rise=heft+launch*(.374*arch-1.601*f)+.314*w*sin(PI*step(leap,.526,.93))
      const drop=step(leaving,.14+.224*f,.74+.115*f)
      const shift=.754*f+.384*w+.141*f*sin(2*time-2*f)-.23*tuck*w
      spine[i].position.set(head.position.x*(1-w)+shift+.363*arch*launch,
        height+rise+.079*f*impact+(.334*coil-.18*bite+.063*pain)*(1-w)
          -.16*gather-3.923*drop-lerp(.961,.57,w)*fall-1.5*sink,
        reach*(1-w*.88)-i*.309+(launch*1.14+fold*.757+.116*gather)*w)
    }
    for(let j=0;j<bends.length;j++){
      const i=j+8,f=(j+1)/17,p=spine[i].position
      const wave=sin(time*2.54-f*6.1)
      const curl=step(leap,.455+f*.133,.812+f*.174)
      const sway=bends[j]*curl+(.149+.26*f)*wave+.21*coil*sin(f*PI)+.38*sink+.821*fold
      const lift=Math.min(1.424,rises[j]*(1-.66*fall)*curl+(.037+.098*f)*cos(time*3.33-f*6)
        -1.328*(1-step(leap,.426+f*.157,.812+f*.164))+.716*step(leaving,.225,.566))
      p.copy(spine[i-1].position)
      p.x+=.35*sin(sway)*cos(lift)
      p.y+=.35*sin(lift)-.232*step(leaving,.663,.978)
      p.z-=.35*cos(sway)*cos(lift)
    }
    // Let the tail travel over the original impact point instead of
    // disappearing through dry stone behind the newt.
    if(leaving>.28){
      const pull=step(leaving,.28,.599)
      const dx=(spine[12].position.x-.14)*pull,dz=(spine[12].position.z+.27)*pull
      for(let i=1;i<spine.length;i++){
        const follow=step(i,0,11)
        spine[i].position.x-=dx*follow
        spine[i].position.z-=dz*follow
      }
    }
    for(let i=0;i<spine.length;i++){
      const b=spine[i]
      dir.subVectors(spine[Math.max(0,i-1)].position,spine[Math.min(24,i+1)].position).normalize()
      right.crossVectors(up,dir).normalize()
      top.crossVectors(dir,right)
      b.quaternion.setFromRotationMatrix(basis.makeBasis(right,top,dir))
      b.rotateZ(roll*(1-step(i,0,11))+.184*step(i,4,18)*sin(time*2.78-i*.41))
      b.scale.set(1+breath*.42,1+breath*.55,1)
    }

    // Planted toes stay stationary through the breath and snap. Bring
    // them forward on the leap, then spread the palms to catch the fall.
    for(const {s,rear,upper,lower,foot} of legs){
      const anchor=spine[rear?7:3]
      const jump=sin(PI*step(leap,rear?.24:.068,rear?.951:.801))
      const swim=step(leaving,rear?.42:.26,rear?.92:.75)
      start.set(.361*s,-.06,0).applyQuaternion(anchor.quaternion).add(anchor.position)
      const spread=rear?1.32:1.563,drawIn=rear?step(leaving,.219,.489):0
      end.set((rear?.926:.192)+s*(spread+(rear?-.846*launch:.302*jump)+.23*fall)-.291*jump,
        .121+(rear?.735:2.054-.428*s+.291*toss)*jump-2.13*swim-2.46*(1-step(leap,rear?.468:.152,rear?.598:.342))-1.55*sink,
        (rear?-2.83+s*.441+1.17*launch:-.136+s*.278)+(rear?-.32:.653+.302*pounce)*jump+.42*swim)
      end.x*=1-.68*drawIn;end.z*=1-.65*drawIn;end.y-=.553*drawIn
      elbow.copy(start).lerp(end,.48)
      elbow.x+=s*(.406-.286*drawIn+.192*impact+(rear?-.423*launch:.138*jump))+(rear?-.086:.111)
      elbow.z+=(rear?.474:-.698)*(1-(rear?1.42:.42)*jump)
      elbow.y+=.121+(rear?.053:.237)*jump-.195*fall
      if(rear&&launch>0){
        // The hind pair trails along the immersed tail. Fold both joints
        // outward only after the lumbar spine has cleared the pool.
        const stow=1-step(leap,.48,.681)
        trail(elbow,10,.262*s,stow)
        trail(end,13,.192*s,stow)
      }
      segment(upper,start,elbow,s);segment(lower,elbow,end,s)
      foot.position.copy(end)
      foot.rotation.set((rear?.73:-.582)*jump+.29*swim,s*(rear?2.314:.411)-.186,s*(rear?.143:-.56)*jump,'YXZ')
    }
  }
  root.visible=false
  function dispose(){
    skeleton.dispose()
    for(const layer of ['solid','glass']){
      rig[layer].dispose()
      skin[layer].dispose()
    }
    skin.grain.dispose()
  }
  return {root,pose,dispose}
}
