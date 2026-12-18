import * as T from 'three'
import {orreryIcons} from './orreryIcons.js'
import {eclipseHart} from './eclipseHart.js'
import {shoreRays} from './shoreRays.js'
import {lastHour} from './lastHour.js'
import {glassNewt} from './glassNewt.js'
import {inkRegent} from './inkRegent.js'
import {keepsake} from './noon.js'
import {courtHeight} from './orreryHeight.js'

// A stopped clock outside the playable world. The bodies called back here
// are the same skinned meshes encountered on the second pilgrimage. Never
// mutate the network snapshot or tick a combat actor in a cutaway.
export function secondToll(lite){
  const world=new T.Scene(),lens=new T.PerspectiveCamera(41,1,.08,150)
  const group=new T.Group(),d=new Float32Array(3500)
  world.add(group)
  world.background=new T.Color(0x070f1a)
  world.fog=new T.FogExp2(0x0b1621,.025)
  const key=new T.DirectionalLight(0xffe9c9,2.2),rim=new T.DirectionalLight(0x79d9ff,3.4)
  key.position.set(4,5,6);rim.position.set(-4,5,-6)
  world.add(key,rim,new T.HemisphereLight(0xc6ddff,0xd0a480,1.22))
  const hall=new T.Group(),ring=new T.Group(),arm=new T.Group()
  world.add(hall);hall.add(ring,arm)
  const brass=new T.MeshStandardMaterial({color:0xe7bb76,metalness:.58,roughness:.44})
  const bone=new T.MeshBasicMaterial({color:0x80d9d5})
  for(const r of [3.8,4.03,4.12]){
    const circle=new T.Mesh(new T.TorusGeometry(r,.018,5,112),r===4.03?bone:brass)
    ring.add(circle)
  }
  const broken=keepsake('Ruin')
  broken.scale.setScalar(5.37);broken.position.z=-.58
  broken.material.transparent=true;broken.material.opacity=.19;broken.material.depthWrite=false
  hall.add(broken)
  const bars=new T.InstancedMesh(new T.BoxGeometry(.045,.23,.07),brass,60),jig=new T.Object3D()
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30
    jig.position.set(3.86*Math.sin(a),3.86*Math.cos(a),0);jig.rotation.z=-a
    jig.scale.set(i%5?1:2,i%5?1:4,1);jig.updateMatrix()
    bars.setMatrixAt(i,jig.matrix)
  }
  ring.add(bars)
  const needle=new T.Mesh(new T.OctahedronGeometry(),bone)
  needle.scale.set(.13,2.6,.1);needle.position.y=1.48;arm.add(needle)
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(),bone,lite?75:220)
  sparks.frustumCulled=false;hall.add(sparks)
  const icons=orreryIcons(group,lite),hart=eclipseHart(group,lite),rays=shoreRays(group,lite),hour=lastHour(group,lite)
  const regent=inkRegent(group,lite),newt=glassNewt(lite)
  const shell=new T.Group(),actors={4:{root:shell,type:2}}
  shell.add(new T.Group());group.add(newt.root)
  const {smoothstep}=T.MathUtils
  function pose(id,t,aspect,dt,cycle=1){
    const wake=smoothstep(t,.02,.54),flare=Math.sin(wake*Math.PI)
    const distance=[0,8.55,10.3,15.85,13.5,10.9,12.1,11.1,6.4,7][id]
    const mid=[0,1.99,2.1,3.01,3.1,2.32,3.23,1.34,1.37,1.22][id]
    const pair=id===7,crab=pair||id===8
    const range=distance*(1.145-.21*t)*Math.max(1,1.45/aspect)
    const angle=[0,-.54,-.42,.22,-.32,-.49,-.55,-.21,-.64,-.42][id]+.54*t
    d[10]=1.17+t*2;d[1990]=id;d[1850]=2;d[1857]=.13+.87*wake
    d[1854]=1;d[1992]=1;d[3412]=3;d[3456]=cycle
    d[1993]=id===2||id===4?-courtHeight(0,0):0
    d[3262]=crab?1:0;d[3263]=1;d[3264]=t
    shell.position.x=pair?-1.94:0
    icons(d,dt);hart(d);rays(d);hour(d,dt);regent(d,actors,dt)
    newt.pose(d[10],pair||id===9?5:0,t,0,cycle)
    newt.root.position.x=pair?1.86:0
    newt.root.rotation.y=pair?-.61:.6
    group.position.y=-mid*.84*(1-wake)
    hall.position.set(0,mid,-4.2);hall.scale.setScalar(distance*.136)
    broken.rotation.z=-.88-.71*t;ring.rotation.z=t*1.05;arm.rotation.z=t*5.88
    key.intensity=1.95+3*flare;rim.intensity=2.88+flare*5
    for(let i=0;i<sparks.count;i++){
      const a=i*2.39996+2*t,u=(i*.618034+1-t)%1,r=.29+u*u*7
      jig.position.set(r*Math.sin(a),r*Math.cos(a),4+Math.sin(a*13)*1.56)
      jig.scale.setScalar((.012+.016*(i%3))*u);jig.scale.y*=1+4*flare
      jig.updateMatrix();sparks.setMatrixAt(i,jig.matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
    lens.aspect=aspect
    lens.position.set(range*Math.sin(angle),mid+range*(.19-.17*t),range*Math.cos(angle))
    lens.lookAt(0,mid-.04*range,0);lens.updateProjectionMatrix()
  }
  return {world,lens,pose,hall,group,draw(renderer,sec,aspect,dt){
    const index=Math.floor(sec/2),id=index===7?6:index===6?7:index
    pose(id,sec/2-index,aspect,dt)
    renderer.render(world,lens)
  },dispose(){
    newt.root.removeFromParent();newt.dispose()
    const used=new Set()
    function release(item){if(item&&!used.has(item)){used.add(item);item.dispose?.()}}
    world.traverse(o=>{
      if(o.isInstancedMesh)release(o)
      release(o.skeleton);release(o.geometry)
      for(const m of [o.material].flat()){release(m?.map);release(m)}
    })
    world.clear()
  }}
}
