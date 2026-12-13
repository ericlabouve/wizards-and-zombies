import * as T from 'three'
import {createHands} from './hands.js'

// Both objects and their anchors are children of the wrist. Their displacement
// follows the same authored, two-handed stroke as the native simulation.
export function firstPersonGrips(hero){
  const rig=createHands(hero)
  const sides=rig.root.children.slice(),rest=sides.map(h=>h.quaternion.clone())
  const origins=sides.map(h=>h.position.clone()),turn=new T.Quaternion(),rotation=new T.Euler()
  const zAxis=new T.Vector3(0,0,1)
  function update(camera,time,move,focused,frame){
    const breath=Math.sin(time*1.84),stride=Math.sin(time*10.2)*move
    const framing=Math.tan(camera.fov*Math.PI/360)/Math.tan(61*Math.PI/360)
    const width=Math.min(1,camera.aspect/1.4)
    const lowered=1-frame[1846]
    for(let i=0;i<2;i++){
      const h=sides[i],sign=i?1:-1,j=1840+3*i,strokeX=frame[j],strokeY=frame[j+1],roll=frame[j+2]
      const release=frame[28]===2?1-frame[29]:0
      h.position.copy(origins[i])
      h.position.x=h.position.x*width*framing+.31*strokeX+sign*lowered*.045
      h.position.y=h.position.y*framing+.27*strokeY-lowered*(i?.142:.173)*framing+.0025*breath+.0038*stride*sign
      h.position.z+=.055*(focused?1:0)-.035*release-.063*strokeY+.022*lowered
      rotation.set(-strokeY*.80+.23*lowered,strokeX*.70,sign*.011*stride+.004*breath,'YXZ')
      h.quaternion.copy(rest[i]).premultiply(turn.setFromEuler(rotation)).premultiply(turn.setFromAxisAngle(zAxis,roll))
    }
  }
  return {root:rig.root,tip:rig.tip,focusAnchor:rig.focusAnchor,update,dispose:rig.dispose}
}
