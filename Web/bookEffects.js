import {Group,Vector3} from 'three'
import heroes from './magic.json'
import {Effects} from './effects.js'
import {createSchoolMagic} from './schoolMagic.js'

// The preview simulation lives at (0,8) in the abbey. Its local terrace
// is centred on the wizard, so convert only render coordinates.
export function createBookEffects(scene){
  const root=new Group()
  scene.add(root)
  const fx=new Effects(root),magic=createSchoolMagic(root,true)
  const frame=new Float32Array(4098),end=new Vector3()
  function reset(){
    magic.clear()
    frame.fill(0)
    fx.update(4,frame,null,1)
    fx.light.intensity=fx.impactLight=0
  }
  function update({dt,stage,phase,hero,slot,origin,focus,firstPerson,height},data){
    const {kind}=heroes[hero].spells[slot],color=heroes[hero].color
    if(stage===1)fx.gatherLight(origin,focus,kind,hero,phase,slot>=7)
    for(let i=800;i<800+data[12]*8;i+=8){
      const event=data[i]
      if(event===15||event===40)magic.event(data,i,origin,firstPerson)
      if(event===0&&!slot){
        end.set(data[i+4],1.22,data[i+5]-8)
        fx.ray(origin,end,color,.022*data[i+6],hero)
        fx.spellCast(kind,hero,origin,end,color,data[i+6],true)
        fx.sparks(end.x,end.y,end.z,color,10)
      }
      if(event===1&&(!slot||kind==='sentry')){
        const x=data[i+2],z=data[i+3]-8
        fx.circle(x,z,color,data[i+6])
        fx.spellArea('burst',hero,x,z,data[i+6],color)
        fx.sparks(x,1,z,color,18)
      }
    }
    frame[10]+=dt
    magic.update(dt,data)
    fx.update(dt,frame,color,height)
  }
  function dispose(){
    magic.clear()
    root.removeFromParent()
    for(const o of root.children){
      o.geometry?.dispose()
      o.material?.dispose()
      o.dispose?.()
    }
  }
  return {update,reset,dispose,immersion:magic.immersion}
}
