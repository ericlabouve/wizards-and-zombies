import {courtHeight} from './orreryHeight.js'
import {Vector3,MathUtils} from 'three'
import {whaleCamera} from './nacre.js'
import {sound} from './audio.js'
const {smoothstep}=MathUtils
const eye=new Vector3(),aim=new Vector3()
const quake=(t,k)=>k*(Math.sin(t*47)+Math.cos(t*71)*.63)

// One uninterrupted shared view, even if two players normally play split-screen.
export function realmScenes(){
  let phase=0,last=0,warn=0,roots=0
  return (map,d,camera,notify)=>{
    if(map===4&&d[3281]>0)return whaleCamera(camera,d[3281])
    if(map===4&&(d[1850]===2||d[1850]===9||d[1850]===7&&d[1990]<5)&&d[1990]){
      const id=d[1990],p=d[1857],u=smoothstep(p,.02,.97),wake=d[1850]===2
      const x=d[1851],z=d[1852],rise=d[1993],level=courtHeight(x,z)
      // Track the actual last hit. Lead the ascent; let the camera stay
      // behind when the freed guardian disappears into the eclipse.
      const r=[0,7.84,10.3,12.4,17.4,14.3,11.4][id]*Math.max(1,1.48/camera.aspect)
      const height=[0,1.77,2.25,2.71,5.18,4.12,3.14][id]
      const angle=Math.atan2(d[1853],d[1854])+[0,-.86,.57,-1.39,.42,-.32,-.7][id]*(1.1-u)
      const dist=r*(wake?1.21-.35*u:.85+.47*u)
      const lift=rise*.69
      const feet=id===6?smoothstep(p,0,.76):1
      const y=height*(wake?.4+.6*u:1-.62*u)
      aim.set(x,level+y*feet+Math.min(rise,30),z)
      camera.position.set(x+Math.sin(angle)*dist,level+lift+height+(wake?(.25-u)*.24*r:.41*r*u),z+Math.cos(angle)*dist)
      camera.position.y=Math.max(camera.position.y,courtHeight(camera.position.x,camera.position.z)+.65)
      camera.lookAt(aim)
      camera.fov=46+5*(1-u);camera.updateProjectionMatrix();camera.updateMatrixWorld()
      return true
    }
    if(map===4&&d[1990]===6&&d[1850]===7){
      // Follow the face even when the party finished the fight far from
      // the centre. The wheel breaks away and the lens follows its spin.
      const t=d[1857],spread=smoothstep(t,.16,.84),fall=smoothstep(t,.71,1)
      const facing=Math.atan2(d[1853],d[1854]),wide=1-smoothstep(t,.18,.65)
      const a=facing-.29*wide+.21*spread
      const r=10.36+4.88*spread-10*fall
      // Start on the chained animal and the hand. Rack back to the seal
      // only after the chain is pulled into the collapsing wheel.
      aim.set(d[1851]-.89*wide*Math.cos(facing),3.08+spread-.87*wide,
        d[1852]+.89*wide*Math.sin(facing))
      const ground=courtHeight(d[1851],d[1852])
      aim.y+=ground
      camera.position.set(aim.x+r*Math.sin(a),ground+3.84+1.85*spread,aim.z+r*Math.cos(a))
      camera.lookAt(aim);camera.rotateZ(-.27*spread-.34*fall)
      camera.fov=48+spread*9+fall*16
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
      return true
    }
    if(map===4&&d[1990]===5&&d[1850]===7){
      // Stay with the fallen mask wherever the players caught it. The
      // first burst of sunlight wipes to the machine opening to the north.
      const t=d[3426],lift=smoothstep(t,.24,.59),fall=smoothstep(t,.59,.98)
      if(t<.26){
        const x=d[1851],z=d[1852],u=smoothstep(t,0,.26)
        const pan=-.19+.26*u
        const h=courtHeight(x,z),distance=12.3-.6*u
        const height=Math.max(4.45,h+4.4-.93*u)
        eye.set(x+distance*Math.sin(pan),height,z+distance*Math.cos(pan))
        aim.set(x,height+.27+.93*u,z)
        camera.fov=46+u*6
      }else{
        // The seven stars extend 22 degrees either side of the meridian.
        // Widen slightly on square and portrait displays.
        const tilt=.119-.029*lift+.022*fall
        const y=8+11*lift-15.91*fall
        eye.set(0,y,6-13*lift+14*fall)
        aim.set(0,y+Math.tan(tilt)*20,eye.z-20)
        camera.fov=Math.max(45-2*fall,Math.min(79,114.59*Math.atan(.54/camera.aspect)))
      }
      camera.position.copy(eye);camera.lookAt(aim)
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
      return true
    }
    const volcano=map===1&&(d[1850]===11||d[1850]===12)
    if(map===2){
      const age=d[3101],stage=d[3100]
      if(d[3106]&&warn!==d[3106]){
        sound('gate')
        notify(['TRUTHS','PEACE','TEAM UP?'][d[3106]-1],'Cease fire to keep the guardian friendly',3.3)
      }
      warn=d[3106]
      if(d[3182]>roots)sound('rootSnap')
      roots=d[3182]
      if(stage!==phase){
        if(stage===1)sound('gate')
        if(stage===2)sound('quake')
        if(stage===3)notify('The Cursed Ent','Dodge the roots and stay clear of its reach',3)
        if(stage===4){sound('dragonSlain',2);notify('The grove is still','Cursed Ent defeated  ·  55 shards',4)}
        phase=stage;last=0
      }
      if(stage===2){
        if(last<2.2&&age>=2.2)sound('rootSnap')
        if(last<3.5&&age>=3.5)sound('fatherWake',2)
      }
      last=age
      if(!d[3105])return
      if(stage===1){
        const t=smoothstep(age,0,2.4)
        eye.set(-12.4-t,1.05+.4*t,6.4-.5*t)
        aim.set(-16,.28+.46*t,4)
      }else{
        const t=smoothstep(age,0,4.7),shock=Math.sin(Math.PI*smoothstep(age,2.1,5))
        eye.set(-12+3*t,1.7+2*t+quake(age,.085*shock),9+4.7*t)
        aim.set(-16,2.4+3.05*t,4)
      }
    }else if(map===4&&(d[1850]===11||d[1850]===12)){
      // Cut from a bird's-eye view of the broken seal to the eclipsed sun.
      // Both players see the same track even when the last hit was offsite.
      const arrival=d[1850]===12,t=d[1857]
      if(!arrival){
        const rise=smoothstep(t,0,1)
        eye.set(3.5*Math.sin(2*t),9+12*rise,-11-3*rise)
        aim.set(0,.2,-16)
      }else{
        const drop=1-t,y=d[1993]+2.5*d[1992],arc=.49*drop
        const tremor=.12*smoothstep(t,.81,1)
        eye.set(10*Math.sin(arc)+quake(t*3,tremor),4+23*drop*drop+quake(t*3+.8,tremor),-8.15+drop*4)
        aim.set(0,y,-16)
      }
      eye.y+=courtHeight(0,-16);aim.y+=courtHeight(0,-16)
    }else if(volcano){
      const erupt=d[1850]===12,daddy=d[1990]===(erupt?5:4)
      const p=d[1857],t=erupt?2.15+p*3.6:p*2.15
      const pull=smoothstep(t,0,2.15),burst=smoothstep(t,2.43,3.83),land=smoothstep(t,3.86,5.73)
      const strength=.025+.08*pull+.21*Math.sin(Math.PI*smoothstep(t,2.46,3.43))+.09*land
      const arc=t*.225-.7,r=(daddy?17:14)-6*pull+(daddy?17:12)*burst-3*land
      eye.set(Math.sin(arc)*r+quake(t,strength),6+(daddy?10:6)*(1-pull)+2.3+(daddy?burst:smoothstep(t,2.32,2.96))*5.4+quake(t+.4,strength),-2+Math.cos(arc)*r)
      aim.set(0,6.4+(daddy?12.5:8.6)*burst-(daddy?7:5)*land,daddy?-2+7*land:-2)
      if(daddy&&erupt){
        // Crane high enough to clear the southern gateway before crossing it.
        eye.y+=7.8*(1-land*.6)
        aim.y+=3.7*(1-burst)
      }
      if(daddy&&!erupt){
        const retreat=smoothstep(p,.43,1)
        eye.set(quake(t,.022)-1.8*retreat,7.34+2.8*retreat,5.15+3*retreat)
        aim.set(0,7.19+quake(t,.019),.72-4.2*retreat)
      }
    }else return
    camera.fov=map===4?68:map===2&&phase===2?59:53
    camera.position.copy(eye);camera.lookAt(aim)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    return true
  }
}
