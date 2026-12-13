import * as T from 'three'
import {createZombie} from './actors.js'

const smooth=T.MathUtils.smoothstep
function summoned(scene,slot){
  const root=new T.Group(),body=createZombie(2,slot+15)
  root.visible=false;scene.add(root);root.add(body.root)
  const markers=new T.Group()
  root.add(markers)
  function seal(inner,outer,color,y){
    const mesh=new T.Mesh(new T.RingGeometry(inner,outer,56),
      new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}))
    mesh.position.y=y;mesh.rotation.x=-Math.PI/2;markers.add(mesh)
    return mesh
  }
  const shadow=seal(0,1,0x120521,.026),rune=seal(.7,.76,0xc276ff,.05)
  const halo=seal(.9,.98,0x8bffc4,.09)
  const floor=seal(0,1,0xe83b17,.072),edge=seal(.94,1,0xff6549,.084)
  const pulse=seal(.96,1,0xffdf9a,.096)
  function show(b,t,dt){
    root.visible=true
    const rise=smooth(b.age,0,.78),sink=smooth(b.death,0,.55)
    const actor=body.root
    actor.position.set(b.x,-3.56*(1-rise)-1.45*sink,b.z)
    actor.scale.setScalar(1.86)
    actor.rotation.set(-sink*1.37,b.yaw,0,'YXZ')
    body.status(0,0,b.hit)
    body.update(t,dt,b.moving,Math.min(1,b.swing*2),1.55)
    if(b.age<1)body.screamPose(b.age)
    if(b.wind)actor.rotation.x-=.24*Math.sin(Math.PI*b.wind/.82)

    shadow.position.set(b.x,.026,b.z)
    shadow.material.opacity=(.28+.52*(1-rise))*(1-sink)
    shadow.scale.setScalar(1.06-.32*rise)
    halo.visible=rune.visible=b.age<1.35||b.death>0
    if(halo.visible){
      const opacity=1-smooth(b.age,.63,1.35)+Math.sin(Math.PI*sink)
      rune.position.set(b.x,.05,b.z)
      rune.scale.setScalar(1.34-.21*Math.cos(9*t))
      halo.position.set(b.x,.09+1.88*(b.death?1-sink:rise),b.z)
      halo.scale.setScalar(.83+.22*rise)
      halo.material.opacity=rune.material.opacity=opacity
    }

    // A fixed red footprint shows exactly what the impending blow will hit.
    // The bright inner edge expands to meet its boundary at contact.
    floor.visible=edge.visible=pulse.visible=!!b.hp&&(b.wind>0||b.swing>.48)
    if(floor.visible){
      const charge=b.wind?1-b.wind/.82:1,alpha=b.wind?1:(b.swing-.48)/.2
      floor.position.set(b.slamX,.072,b.slamZ)
      edge.position.set(b.slamX,.084,b.slamZ)
      pulse.position.set(b.slamX,.096,b.slamZ)
      floor.scale.setScalar(b.radius)
      edge.scale.setScalar(b.radius)
      pulse.scale.setScalar(b.radius*charge)
      floor.material.opacity=(.18+.29*charge)*alpha
      edge.material.opacity=pulse.material.opacity=alpha
    }
  }
  return {root,show,dispose(){
    root.removeFromParent();body.dispose()
    for(const m of markers.children){m.geometry.dispose();m.material.dispose()}
  }}
}

export function emberBrutes(scene){
  // Each summon lives less than two cast cycles. Keep its skinned rig warm
  // across retries instead of allocating new skeletons mid-fight.
  const pool=[summoned(scene,0),summoned(scene,1)]
  return {
    update(game,t,dt){
      for(const a of pool)a.root.visible=false
      for(const b of game.brutes)pool[b.slot].show(b,t,dt)
    },
    dispose(){for(const a of pool)a.dispose()}
  }
}
