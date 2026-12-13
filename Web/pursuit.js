import * as T from 'three'
import {makeEscapePortal} from './escapePortal.js'
import {sound} from './audio.js'

// Stage one gateway per wizard down the centre aisle of the Pale Tribunal.
export function pursue(scene,actors,party,camera){
  const portals=party.map((hero,i)=>{
    const portal=makeEscapePortal(scene),x=16+(i-(party.length-1)/2)*3.2
    const light=new T.PointLight(hero.color,0,6)
    light.position.set(x,1.5,12)
    const link=new T.Mesh(new T.CylinderGeometry(.018,.044,1,8),new T.MeshBasicMaterial({color:new T.Color(hero.color).multiplyScalar(3)}))
    const ring=new T.Mesh(new T.TorusGeometry(1,.018,6,64),link.material)
    ring.position.set(x,1.73,11.08)
    scene.add(light,link,ring)
    const d=new Float32Array(1957)
    d[1875]=3;d[1952]=x;d[1953]=11;d[1854]=1
    return {portal,x,light,link,ring,d,actor:actors[i]}
  })
  const s=T.MathUtils.smoothstep,tip=new T.Vector3(),up=new T.Vector3(0,1,0)
  let t=0
  sound('gather',actors[0].type,1.35)
  return {
    draw(dt){
      const old=t;t+=dt
      if(old<1&&t>=1)sound('gate')
      if(old<3.4&&t>=3.4)sound('blink')
      for(const [i,{portal,x,light,link,ring,d,actor}] of portals.entries()){
        const u=t-i*.21,walk=s(u,1.92,3.85),open=s(u,.4,1.6)*(1-s(u,3.46,4.3))
        const root=actor.root
        root.position.set(x,0,15.7-walk*5.65);root.rotation.set(0,Math.PI,0)
        root.visible=walk<.84
        actor.update(t,dt,walk>0?1:0,s(u,0,.55)*(1-s(u,1.3,1.85)))
        d[1956]=Math.max(0,u*1.62)/7.4;portal.update(d)
        portal.mesh.position.y=1.73;portal.mesh.scale.set(.78,.69,1)
        light.intensity=open*15
        ring.visible=open>0;ring.scale.set(1.35*open,1.73*open,1)
        link.visible=u>.26&&u<1.64
        if(link.visible){
          actor.tip.getWorldPosition(tip)
          link.position.lerpVectors(tip,ring.position,.5)
          tip.sub(ring.position);link.scale.y=tip.length()
          link.quaternion.setFromUnitVectors(up,tip.normalize())
        }
      }
      camera.fov=55;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
      camera.position.set(18.4-2*s(t,0,4),2.55,19.6-6.9*s(t,1.44,4.5))
      camera.lookAt(16,1.45,13.7-3*s(t,1,4))
      return t>=4.42
    },
    dispose(){for(const {portal} of portals)portal.dispose()}
  }
}
