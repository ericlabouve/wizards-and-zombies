import * as T from 'three'
import {createWhale} from './whale.js'

// A single simulation clock drives all three shots and the creature.
// Reconstruct the origin at each particle's birth, so the spray hangs in
// the air behind her even if a client crosses a shot boundary in one frame.
const up=new T.Vector3(0,1,0),rotation=new T.Quaternion(),at=new T.Vector3()
const angles=new T.Euler(0,0,0,'YXZ')
const {sin,cos,PI}=Math
const ease=T.MathUtils.smoothstep
function track(t){
  at.set(5.4*(t-3.7),15+2.55*sin(.69*t),-13+t*1.9)
  rotation.setFromEuler(angles.set(-.27*cos(.69*t),1.232,.17*sin(t*.9),'YXZ'))
}
function offset(v,x,y,z){
  return v.set(x,y,z).applyQuaternion(rotation).add(at)
}

const aim=new T.Vector3()
export function whaleCamera(camera,left){
  const t=6.5-left
  track(t)
  if(t<2.07){
    // A high pass seen through two of the court's arched doorways.
    const u=ease(t,0,2.1)
    camera.position.set(-2+u*3,3.6+2*u,9-3*u)
    aim.copy(at);aim.x+=4;aim.y-=2.2
    camera.fov=65-u*5
  }else if(t<4.06){
    const u=ease(t,2.07,4.06)
    offset(camera.position,-5.7+.86*u,.14-.39*u,6.48-2*u)
    offset(aim,-2.61,-.186,5.01)
    camera.fov=43
  }else{
    const u=ease(t,4.06,6.5)
    camera.position.set(19-10*u,16-11*u,23-u*6)
    aim.copy(at);aim.x-=.85*u;aim.y+=2.24-2.1*u
    camera.fov=53+11*u
  }
  camera.up.copy(up);camera.lookAt(aim)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  return true
}

export function passage(scene,lite){
  const {root,animate}=createWhale(lite)
  root.userData.levelOnSlope=true
  scene.add(root)
  const count=lite?176:490
  const spray=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),count)
  spray.userData.levelOnSlope=true
  spray.frustumCulled=false
  spray.name='Starlight exhalation'
  const gold=new T.Color(0xffcf7c).multiplyScalar(1.8)
  const white=new T.Color(0xe5fcff).multiplyScalar(2.1)
  const foam=new T.Color(0x73eafc)
  const bead=new T.Object3D()
  const drops=Array.from({length:count},(_,i)=>{
    const angle=PI*2*((i*.618034)%1)
    spray.setColorAt(i,i%9?i%3?foam:white:gold)
    return {start:4.06+.71*((i*.38261)%1),h:8.6+6*sin(i*31.89)**2,
      dx:3.71*sin(angle),dz:2.75*cos(angle),radius:.023+.072*((i*.1753)%1)}
  })
  scene.add(spray);root.visible=spray.visible=false
  return d=>{
    const t=d[3278]
    root.visible=!!d[3280]&&t<17
    spray.visible=root.visible&&t>4.06&&t<7.7
    if(!root.visible)return
    track(t)
    root.position.copy(at);root.quaternion.copy(rotation)
    animate(t+3.1,.32+.59*ease(t,4.6,8))
    if(!spray.visible)return
    let n=0
    for(const b of drops){
      const s=t-b.start
      if(s<=0||s>=2.6)continue
      track(b.start)
      offset(bead.position,b.dx>0?.19:-.19,2.16,6.15)
      bead.position.y+=s*(b.h-5.8*s)
      bead.position.x+=s*(2.4+b.dx*s*.64)
      bead.position.z+=s*(.75+b.dz*s*.54)
      const radius=b.radius*ease(s,0,.16)*(1-ease(s,1.24,2.6))
      bead.scale.set(radius,radius*(1+Math.abs(b.h-11.6*s)*.22),radius)
      bead.rotation.z=-.11*b.dx
      bead.updateMatrix()
      spray.setMatrixAt(n++,bead.matrix)
    }
    spray.count=n;spray.instanceMatrix.needsUpdate=true
  }
}
