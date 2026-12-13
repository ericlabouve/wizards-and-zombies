import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {enemyColors} from './emberSmoke.js'
import {createWizard,createAster} from './actors.js'
import {emptyFocusHand} from './adventureCast.js'
import {boxingPose} from './boxingPose.js'
import {createPipe} from './collegeArt.js'

const V=(...a)=>new T.Vector3(...a)
const {sin,cos}=Math

// The stem stays on the lip during the draw. Solve shoulder and elbow to
// reach a fixed point on the stem, even as the head tilts and the chest rises.
export function emberActor(scene,id,echo=0){
  const enemy=id===4,mage=enemy?createAster():createWizard(id)
  const root=mage.root,skin=root.children.find(o=>o.isSkinnedMesh)
  const bone=name=>skin.skeleton.getBoneByName(name)
  const head=bone('head'),wrist=bone('wrist1'),fore=wrist.parent,arm=fore.parent,body=arm.parent
  const upper=fore.position.length(),lower=wrist.position.length()
  const humerus=fore.position.clone().normalize(),radius=wrist.position.clone().normalize()
  const foreAxis=V(),pole=V(),axis=V(),elbow=V(),goal=V(),base=V(),a=V(),q=new T.Quaternion()
  const pipe=createPipe(),free=emptyFocusHand(skin),lip=V(),bowl=V()
  const halos=[]
  root.traverse(o=>{if(o.isSprite)halos.push(o)})
  const privateAssets=[]
  if(enemy){
    if(echo){
      skin.material.color.setHex(echo===1?0xffc777:0x71ffed)
      skin.material.emissive.setHex(enemyColors[echo]).multiplyScalar(.14)
      // One merged solar crest or pair of crescent horns per echo.
      const crest=[]
      if(echo===1){
        for(let j=-5;j<=5;j++){
          const theta=j*.265
          const spire=new T.OctahedronGeometry(.07)
          spire.scale(1,j%2===0?3.2:2,.42).translate(0,.38,-.17).rotateZ(theta)
          crest.push(spire)
        }
      }else{
        for(const side of [-1,1]){
          const horn=new T.TorusGeometry(.41,.035,6,26,2.48).toNonIndexed()
          horn.rotateZ(-.83).translate(-.035,.14,-.23).scale(side,1,.84)
          crest.push(horn)
        }
      }
      const diadem=new T.Mesh(mergeGeometries(crest),new T.MeshBasicMaterial({color:enemyColors[echo],side:T.DoubleSide}))
      head.add(diadem)
      for(const item of crest)item.dispose()
      privateAssets.push(diadem.geometry,diadem.material)
    }
    for(const h of halos){
      h.material=h.material.clone();h.material.color.setHex(enemyColors[echo]);privateAssets.push(h.material)
    }
  }
  scene.add(root,pipe.root)
  function hold(time,lift,glow,find=1){
    head.rotation.x+=.19*(1-lift)-.085*glow
    body.rotation.x+=.07*(1-lift)
    body.updateWorldMatrix(true,true)
    head.localToWorld(lip.set(enemy?.003:0,enemy?.066:.072,.114))
    pipe.root.position.copy(lip)
    pipe.root.quaternion.copy(head.getWorldQuaternion(q))
    pipe.root.rotateY(.72-.16*lift)
    pipe.root.rotateX(.48*(1-lift)+.035*sin(time*2))
    base.set(.04+.06*cos(time),.99+.03*sin(time*3),.02)
    pipe.root.position.y-=.29*(1-lift)
    pipe.root.position.x+=sin(root.rotation.y)*.13*(1-lift)
    pipe.root.position.z+=cos(root.rotation.y)*.13*(1-lift)
    pipe.root.position.lerp(base,1-find)
    pipe.root.updateMatrixWorld(true)
    pipe.root.localToWorld(bowl.set(0,-.034,.35))
    body.worldToLocal(pipe.root.localToWorld(goal.set(.02,-.079,.235)))
    goal.lerp(body.worldToLocal(wrist.getWorldPosition(base)),1-find)
    axis.subVectors(goal,arm.position)
    const reach=T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+.0001,upper+lower-.0001)
    axis.normalize();goal.copy(arm.position).addScaledVector(axis,reach)
    pole.set(.95,-.55,.25);pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const along=(upper*upper-lower*lower+reach*reach)/(2*reach)
    elbow.copy(arm.position).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
    arm.quaternion.setFromUnitVectors(humerus,a.subVectors(elbow,arm.position).normalize())
    foreAxis.subVectors(goal,elbow).normalize().applyQuaternion(q.copy(arm.quaternion).invert())
    fore.quaternion.setFromUnitVectors(radius,foreAxis)
    wrist.quaternion.multiplyQuaternions(arm.quaternion,fore.quaternion).invert()
    pipe.update(time,glow)
  }
  const fists=[V(),V()]
  let boxing
  function pose(t,dt,x,z,yaw,walk=0,cast=0,lift=-1,glow=0,find=1,scale=1){
    boxing?.reset()
    root.visible=true
    root.position.set(x,0,z)
    root.rotation.set(0,yaw,0)
    root.scale.setScalar((enemy?1.09:1)*scale)
    mage.castPose('bolt',cast>0?2:0,1-cast)
    mage.update(t,dt,walk,cast,0,0)
    const smoking=lift>=0
    pipe.root.visible=smoking
    free.equip(smoking)
    for(const h of halos)h.visible=!smoking
    if(smoking)hold(t,lift,glow,find)
  }
  function box(t,dt,x,z,yaw,game,seat=-1){
    pose(t,dt,x,z,yaw)
    for(const h of halos)h.visible=false
    boxing??=boxingPose(scene,skin,id,fists)
    boxing.pose(t,game,seat)
  }
  return {root,body,head,pipe,pose,speak:mage.speak,box,fists,tip:mage.tip,lip,bowl,surface:skin.material,
    hide(){boxing?.reset();root.visible=false;pipe.root.visible=false},
    dispose(){
      boxing?.dispose();pipe.dispose();free.dispose();root.removeFromParent()
      for(const asset of privateAssets)asset.dispose()
      mage.dispose()
    }}
}
