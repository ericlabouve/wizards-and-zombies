import * as T from 'three'
import {makeShardPickups} from './shardPickups.js'
import {SpellLight} from './spellLight.js'
import {beamStamps,waveStamps,shardStamps,impactStamps} from './spellStamps.js'
import {makeShield,runeFields} from './ward.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeReliquaryReward} from './reliquaryReward.js'
import chestAsset from './Art/reliquary.glb'
import {embeddedBytes,fetchAsset} from './embeddedBytes.js'

let chestTemplate
export function loadChest(){
  if(!chestTemplate){
    const hosted=chestAsset.startsWith('/models/')
    const bytes=hosted?fetchAsset(chestAsset,'model/gltf-binary'):Promise.resolve(embeddedBytes(chestAsset))
    chestTemplate=bytes.then(data=>new GLTFLoader().parseAsync(data.buffer,'')).then(asset=>{
      asset.scene.scale.setScalar(1.95)
      asset.scene.traverse(object=>{
        if(!object.isMesh)return
        object.castShadow=object.receiveShadow=true
        object.material.envMapIntensity=.8
      })
      return asset.scene
    }).catch(error=>{
      chestTemplate=null
      if(!hosted)throw error
      return null
    })
  }
  return chestTemplate
}

export function makeChest(scene,spot,groundY=0){
  const chest=new T.Group()
  chest.position.set(spot.x,groundY,spot.z)
  if(groundY>0){
    // A rigid foundation keeps the asynchronously loaded box, lid and hardware together.
    chest.userData.levelOnSlope=true
    chest.position.y+=.25
    const base=new T.Mesh(new T.BoxGeometry(2.05,.65,1.38),
      new T.MeshStandardMaterial({color:0x493b39,roughness:.88}))
    base.position.y=-.325;base.receiveShadow=true;chest.add(base)
    const lip=new T.Mesh(new T.BoxGeometry(2.12,.085,1.45),
      new T.MeshStandardMaterial({color:0x95592f,metalness:.4,roughness:.58}))
    lip.position.y=-.075;lip.receiveShadow=true;chest.add(lip)
  }
  chest.rotation.y=spot.x>0?-.5:.5
  scene.add(chest)
  const gold=new T.MeshBasicMaterial({color:0xffda85,toneMapped:false})
  const bronze=new T.MeshStandardMaterial({color:0x96744a,roughness:.43,metalness:.65})
  const hinge=new T.Group()
  hinge.position.set(0,.820,-.502);chest.add(hinge)
  function hardware(parent,parts){
    const fused=mergeGeometries(parts)
    for(const part of parts)part.dispose()
    const mesh=new T.Mesh(fused,bronze)
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
  }
  const lower=[],upper=[]
  for(const x of [-.59,.59]){
    lower.push(new T.BoxGeometry(.14,.21,.026).translate(x,.72,-.51))
    for(const dx of [-.072,.072])
      lower.push(new T.CylinderGeometry(.032,.032,.064,12).rotateZ(Math.PI/2).translate(x+dx,.819,-.517))
    upper.push(new T.CylinderGeometry(.034,.034,.074,12).rotateZ(Math.PI/2).translate(x,0,-.015),
      new T.BoxGeometry(.088,.042,.17).translate(x,.026,.067))
  }
  hardware(chest,lower);hardware(hinge,upper)
  const seal=new T.Group()
  seal.position.set(0,.824,.507);chest.add(seal)
  const details=[new T.CylinderGeometry(.080,.079,.02,12).rotateX(Math.PI/2).translate(0,-.164,.017),
    new T.TorusGeometry(.061,.006,4,24).translate(0,-.164,.031)]
  for(let i=0;i<4;i++)details.push(new T.BoxGeometry(.014,.074,.013).rotateZ(i*Math.PI/4).translate(0,-.164,.035))
  hardware(seal,details)
  let chestLid,lock
  let box,closed=false
  const loading=loadChest().then(template=>{
    if(closed)return
    if(!template){
      // A temporary model failure keeps an operable chest. The existing
      // hinge and seal still control its opening, rewards and glow.
      const wood=new T.MeshStandardMaterial({color:0x734429,roughness:.76})
      const plank=(parent,y,z,height)=>{
        const piece=new T.Mesh(new T.BoxGeometry(1.68,height,.99),wood)
        piece.position.set(0,y,z)
        piece.castShadow=piece.receiveShadow=true
        parent.add(piece)
      }
      plank(chest,.42,0,.78)
      plank(hinge,.118,.502,.23)
      hardware(chest,[-.59,.59].map(x=>new T.BoxGeometry(.11,.79,1.01).translate(x,.42,0)))
      hardware(hinge,[-.59,.59].map(x=>new T.BoxGeometry(.11,.245,1.01).translate(x,.118,.502)))
      return
    }
    box=template.clone(true)
    chestLid=box.getObjectByName('treasure_chest_lid')
    lock=box.getObjectByName('treasure_chest_lock')
    chest.add(box)
  })
  const marker=new T.Mesh(new T.OctahedronGeometry(.095),gold)
  const ring=new T.Mesh(new T.TorusGeometry(.17,.005,6,32),gold)
  const book=makeReliquaryReward()
  chest.add(marker,ring,book)
  const vellum=document.createElement('canvas')
  vellum.width=256;vellum.height=128
  const ink= vellum.getContext('2d')
  ink.translate(128,64);ink.scale(1,.66)
  const radiance=ink.createRadialGradient(0,0,0,0,0,123)
  radiance.addColorStop(0,'#ffeeac');radiance.addColorStop(.53,'#eaac50');radiance.addColorStop(1,'#32160a00')
  ink.fillStyle=radiance;ink.fillRect(-128,-100,256,200)
  ink.strokeStyle='#fff5be';ink.lineWidth=2.1
  for(let i=0;i<8;i++){
    ink.rotate(Math.PI/4);ink.beginPath();ink.moveTo(0,-12);ink.lineTo(9,-32);ink.lineTo(0,-67)
    ink.lineTo(-9,-32);ink.closePath();ink.stroke()
  }
  const inscribed=new T.CanvasTexture(vellum);inscribed.colorSpace=T.SRGBColorSpace
  const reveal=new T.Mesh(new T.PlaneGeometry(1.56,.78),new T.MeshBasicMaterial({
    map:inscribed,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  reveal.rotation.x=-Math.PI/2;reveal.position.y=.787;chest.add(reveal)
  const light=new T.PointLight(0xffbc55,9,5)
  light.position.y=1.38;chest.add(light)
  let lastTime=0,lid=0
  const animate=(time,opening)=>{
    const elapsed=T.MathUtils.clamp(time-lastTime,0,.10)
    lastTime=time
    lid=Math.min(opening,lid+elapsed*5.5)
    const opened=T.MathUtils.smoothstep(lid,0,1)
    const lift=T.MathUtils.smoothstep(opened,.28,1)
    book.visible=lift>.025
    if(book.visible){
      book.position.set(0,.69+lift*.83,.05+lift*.10)
      book.rotation.set(-.30+.13*lift,.22*Math.sin(time*2.1),.14-.23*lift)
      book.scale.setScalar(.56+.59*lift)
    }
    ring.visible=marker.visible=opened<.24

    if(chestLid)chestLid.rotation.x=-1.13*opened
    if(lock)lock.rotation.x=.92*opened
    hinge.rotation.x=-1.13*opened
    seal.rotation.x=.92*opened
    reveal.visible=opened>.015
    reveal.material.opacity=opened*(.86+.09*Math.sin(time*6))
    ring.position.y=marker.position.y=1.73+.1*Math.sin(2.5*time)
    marker.rotation.y=time*1.8
    ring.rotation.y=time*.8
    light.intensity=2.2+.3*Math.sin(time*3)+opened*12
  }
  // Each lid has its own transform; the original meshes and decoded maps
  // stay ready for the next arena without a second GLTF parse or GPU upload.
  animate.dispose=()=>{closed=true;box?.removeFromParent()}
  animate.ready=loading
  return animate
}

const schoolColors=new Map([
  [0x7ce9ff,0],['#7ce9ff',0],[0xff9256,1],['#ff9256',1],
  [0x73f5ac,2],['#73f5ac',2],[0xcd9aff,3],['#cd9aff',3]
])
const turns=Math.PI*2

const chargeColors=[0x95dcff,0xffb576,0xa5eba2,0xd3a2ff]

export class Effects{
  constructor(scene,groupMana=false){
    this.time={value:0}
    this.color=new T.Color()
    this.pickups=makeShardPickups(scene,groupMana)
    this.motes=new SpellLight(scene)
    this.beams=beamStamps(scene,this.time)
    this.waves=waveStamps(scene,this.time)
    this.shards=shardStamps(scene,this.time)
    this.impacts=impactStamps(scene,this.time)
    this.direction=new T.Vector3()
    this.impactLight=0
    this.shield=makeShield(scene)
    this.runes=runeFields(scene,this.time)
    this.light=new T.PointLight(0x94ecff,0,6)
    scene.add(this.light)
  }
  gatherLight(tip,palm,kind,hero,phase,rare){
    // Use the impact light during the windup too. A nearby sleeve, hedge or
    // wall picks up the glow as the seal forms, before the projectile departs.
    const power=(rare?12:7)*phase*phase
    if(this.impactLight>power)return
    const support=kind==='ward'||kind==='heal'||kind==='sanctuary'||kind==='haste'
    this.light.position.lerpVectors(tip,palm,support?.78:.17)
    this.light.color.setHex(chargeColors[hero])
    this.light.intensity=power
  }
  ray(from,to,color,width,school){
    this.raySegment(from.x,from.y,from.z,to.x,to.y,to.z,color,width,school)
  }
  raySegment(x,y,z,tx,ty,tz,color,width,school=schoolColors.get(color)??0){
    if((tx-x)**2+(ty-y)**2+(tz-z)**2<.000001)return
    this.beams.write(this.time.value,.18,x,y,z,tx,ty,tz,width,school,x*2.11+tz*.81,0,this.color.set(color))
  }
  fan(from,to,color,width,school){
    const dx=to.x-from.x,dz=to.z-from.z
    for(let j=-3;j<=3;j++){
      if(!j)continue
      const a=j*.18,c=Math.cos(a),s=Math.sin(a)
      this.raySegment(from.x,from.y,from.z,from.x+c*dx+s*dz,to.y,from.z-s*dx+c*dz,color,width,school)
    }
  }
  sparks(x,y,z,color,count){
    const ink=this.color.set(color),now=this.time.value
    for(let i=0;i<count;i++){
      const vx=(Math.random()-.5)*5,vy=(Math.random()-.2)*5,vz=(Math.random()-.5)*5
      const size=.025+Math.random()*.065
      this.shards.write(now,.23+Math.random()*.42,x,y,z,vx,vy,vz,size*.56,size*(1.2+.7*Math.random()),i*2.4,0,ink)
    }
  }
  circle(x,z,color,size){
    const ink=this.color.set(color),now=this.time.value
    this.waves.write(now,.58,x,.085,z,0,0,0,size,.12,1,0,ink)
    this.waves.write(now,.65,x,.17,z,0,0,0,size*.91,.19,0,0,ink)
    this.sparks(x,.5,z,color,14)
    this.light.position.set(x,1.2,z);this.light.color.set(color);this.light.intensity=this.impactLight=22
  }
  spellCast(kind,hero,origin,end,color,strength,hit=true){
    if(kind==='chain'||kind==='drain'){
      const dx=end.x-origin.x,dy=end.y-origin.y,dz=end.z-origin.z
      const width=Math.sqrt(dx*dx+dz*dz),inverse=width?1/width:0
      const sideX=-dz*inverse,sideZ=dx*inverse
      let x=origin.x,y=origin.y,z=origin.z
      for(let j=1;j<=6;j++){
        const t=j/6,side=Math.sin(t*Math.PI)*(j%2===0?-.28:.36)
        const tx=origin.x+dx*t+sideX*side
        const ty=origin.y+dy*t+Math.sin(t*Math.PI*3)*.23
        const tz=origin.z+dz*t+sideZ*side
        this.raySegment(x,y,z,tx,ty,tz,color,.025,hero)
        x=tx;y=ty;z=tz
      }
    }
    const needle=hero===0&&kind==='bolt',thorn=hero===2&&kind==='pierce'
    if(needle||thorn){
      const reach=origin.distanceTo(end)
      if(reach>.03){
        // Match the bright center's arrival to the moving highlight in the ray.
        const flight=.18/2.15,now=this.time.value,ink=this.color.set(color)
        this.shards.write(now,flight,origin.x,origin.y,origin.z,end.x,end.y,end.z,
          thorn?.067:.046,thorn?.83:1.12,.35,2,ink)
        if(thorn){
          ink.setHex(0x91db48)
          for(let i=0;i<3;i++)this.shards.write(now,flight,origin.x,origin.y,origin.z,end.x,end.y,end.z,
            .031,.54,.51+i*turns/3,3,ink,.92)
        }
      }
    }
    this.motes.cast(origin,end,hero,kind,strength,hit)
    if(hit){
      const d=this.direction.subVectors(end,origin).normalize()
      const radius=kind==='chain'?.42:kind==='drain'?.47:.52
      this.impacts.write(this.time.value,.30,end.x,end.y,end.z,d.x,d.y,d.z,radius,hero,end.x*.83+end.z,0,this.color.set(color))
    }
    // A piercing spell's endpoint is its range limit. Keep its flash at the
    // caster unless the event supplies a confirmed surface to illuminate.
    if((needle||thorn)&&!hit){
      this.light.position.copy(origin)
      this.light.intensity=this.impactLight=Math.max(5,this.impactLight)
    }else{
      this.light.position.copy(end)
      if(needle&&hit)this.light.position.addScaledVector(this.direction,-.46)
      this.light.intensity=this.impactLight=Math.max(needle?4.6:11,this.impactLight)
    }
    this.light.color.set(color)
  }
  spellArea(kind,hero,x,z,radius,color){
    this.motes.field(x,z,radius,hero,kind)
    const n=kind==='freeze'||kind==='repel'?10:4
    const ink=this.color.set(color),now=this.time.value
    for(let i=0;i<n;i++){
      const angle=i*turns/n,scale=radius*(.45+.45*Math.random()),dx=Math.cos(angle),dz=Math.sin(angle)
      const px=x+dx*scale,pz=z+dz*scale
      if(kind==='freeze'||kind==='vortex'){
        this.shards.write(now,.38+Math.random()*.34,px,.37,pz,0,0,0,.105,.6+Math.random()*.5,angle+Math.PI,1,ink)
      }else{
        const speed=kind==='repel'?5:.4
        this.shards.write(now,.5+Math.random()*.35,px,.25,pz,dx*speed,hero===1?3.5:1.9,dz*speed,.041,.103,angle,0,ink)
      }
    }
  }
  update(dt,data,color,height,hideLoot=false){
    this.time.value+=dt
    this.pickups.update(data,hideLoot)
    this.motes.update(dt,height)
    const fade=Math.exp(-dt*8)
    this.light.intensity*=fade;this.impactLight*=fade
    this.shield.update(dt,data)
    this.runes.update()
    this.beams.update(this.time.value);this.waves.update(this.time.value)
    this.shards.update(this.time.value);this.impacts.update(this.time.value)
  }
}
