import * as T from 'three'
import heroes from './magic.json'
import {elaraMagic} from './elaraMagic.js'
import {orrenMagic} from './orrenMagic.js'
import {ivaraMagic} from './ivaraMagic.js'
import {sableMagic} from './sableMagic.js'

// These records share the actor order, with the local wizard in slot zero.
// Every human has a separate target, jump and persistent sentry.
const poseOffset=who=>2500+8*who
const sentryOffset=who=>poseOffset(who)+5
// Indexed by the saved spell slots. Animation time is in simulation seconds.
const schools=[elaraMagic,orrenMagic,ivaraMagic,sableMagic]
const lengths=[
  [0,6,3.2,1.05,6,2.5,1.05,7,3.5,3.2],
  [0,1.05,1.38,4,1.45,2.25,2.1,3,5,2.45],
  [0,2.25,2.5,7,1.25,2.3,3,1.65,Infinity,2.55],
  [0,.85,2.4,5,1.15,4.7,5,1.65,8,1.35]
]
const up=new T.Vector3(0,1,0)
const smooth=T.MathUtils.smoothstep
// Reuse one projectile for the whole planting. A pod lands before the
// next launch. Its transform is independent of subsequent swivel motion.
function seed(root,ctx){
  const a=new T.Vector3(),b=new T.Vector3()
  const pod=new T.Mesh(new T.IcosahedronGeometry(.12,1),new T.MeshBasicMaterial({color:0xffed72}))
  const flare=new T.Mesh(new T.SphereGeometry(.22,12,8),new T.MeshBasicMaterial({color:0x51ff68,transparent:true,opacity:.48,depthWrite:false,blending:T.AdditiveBlending}))
  pod.add(flare);root.add(pod)
  const trail=new T.InstancedMesh(new T.OctahedronGeometry(.09),new T.MeshBasicMaterial({color:0xb3ff48}),12)
  root.add(trail);trail.frustumCulled=false
  const dummy=new T.Object3D()
  function arc(v,s){v.lerpVectors(a,b,s);v.y+=.86*4*s*(1-s)}
  let launch=-1
  return t=>{
    if(ctx.shotTime!==launch){
      launch=ctx.shotTime
      a.copy(ctx.muzzle);b.copy(ctx.aim)
    }
    const p=launch<0?1:(t-launch)/ctx.flightTime
    pod.visible=trail.visible=p<1-1e-6
    if(!pod.visible)return
    arc(pod.position,p)
    for(let i=0;i<12;i++){
      arc(dummy.position,Math.max(0,p-.026*i));dummy.scale.setScalar(1-i/12)
      dummy.updateMatrix();trail.setMatrixAt(i,dummy.matrix)
    }
    trail.instanceMatrix.needsUpdate=true
  }
}

// Cast meshes are owned by one release. Cache material references once so
// fading and cleanup never traverse the arena or change another player's FX.
export function createSchoolMagic(scene,book=false){
  const live=[],planted=Array(4).fill(null)
  function drop(i){
    const cast=live[i],{root,owned}=cast
    if(planted[cast.who]===cast)planted[cast.who]=null
    root.removeFromParent()
    for(const resource of owned)resource.dispose()
    live.splice(i,1)
  }
  function add(root,animate,duration,who,ctx,follow=false){
    const owned=new Set(),mats=new Set()
    root.traverse(o=>{
      if(o.isInstancedMesh)owned.add(o)
      if(o.geometry)owned.add(o.geometry)
      if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){
        mats.add(m);owned.add(m)
        for(const key in m)if(m[key]?.isTexture)owned.add(m[key])
      }
    })
    const fade=Array.from(mats,m=>({m,opacity:m.opacity}))
    scene.add(root)
    const cast={root,animate,duration,who,ctx,follow,owned,fade,t:0,ending:null,lastDraw:-1}
    live.push(cast)
    return cast
  }
  // The snapshot's plant coordinates are authoritative, including after
  // returning from a scene that cleared its transient effects.
  function plant(who,x,z,origin,first,aim){
    const root=new T.Group()
    root.position.set(x,0,z)
    if(book&&first)root.scale.setScalar(.69)
    const ctx={turret:true,first,book,target:new T.Vector3(),shotTime:-1,launchClock:null,flightTime:0,ammo:100,
      origin:origin?origin.clone().sub(root.position).divide(root.scale):new T.Vector3(),
      aim:aim?aim.clone().sub(root.position).divide(root.scale):new T.Vector3(0,1,-5)}
    const animate=ivaraMagic(root,8,ctx),pod=seed(root,ctx)
    const cast=add(root,(t,p)=>{animate(t,p);pod(t)},Infinity,who,ctx)
    if(!origin)cast.t=.8
    planted[who]=cast
    return cast
  }
  function syncPlants(data){
    for(let who=0;who<data[2438];who++){
      const i=sentryOffset(who),ammo=data[i]
      if(!(ammo>0))continue
      const x=data[i+1],z=data[i+2]-(book?8:0)
      let cast=planted[who]
      if(!cast||cast.ending!==null||cast.root.position.x!==x||cast.root.position.z!==z)
        cast=plant(who,x,z,null,false)
      cast.ctx.ammo=ammo
    }
  }
  // Consume the same WASM release and seed projectile events in the book and arena.
  function event(data,i,origin,first){
    const type=data[i],who=data[i+1],slot=data[i+7]
    if(!slot||who<0||who>=data[2438])return
    const offset=book?8:0
    if(type===40){
      // A release can arrive before the first frame after a story cut.
      const cast=planted[who]??plant(who,data[i+2],data[i+3]-offset,null,first)
      const {ctx,root}=cast
      ctx.aim.set(data[i+4],1.22,data[i+5]-offset).sub(root.position).divide(root.scale)
      ctx.launchClock=data[10]
      ctx.flightTime=data[i+6]
      ctx.ammo=data[sentryOffset(who)]
      return
    }
    const start=new T.Vector3(data[i+2],0,data[i+3]-offset)
    const point=new T.Vector3(data[i+4],1.22,data[i+5]-offset)
    const root=new T.Group()
    const base=32+16*who,hero=data[base+6],spell=heroes[hero].spells[slot]
    const dir=point.clone().sub(start).setY(0)
    const turret=spell.kind==='sentry'
    if(turret){
      // Face the closest living target during growth, before the first shot.
      const aim=new T.Vector3(data[base+2],0,data[base+3]).multiplyScalar(4).add(point)
      let nearest=Infinity
      for(let j=96;j<800;j+=16)if(data[j+4]>0){
        const d=(data[j]-point.x)**2+(data[j+1]-offset-point.z)**2
        if(d<nearest){nearest=d;aim.set(data[j],1.22,data[j+1]-offset)}
      }
      plant(who,point.x,point.z,origin,first,aim)
      return
    }
    if(dir.lengthSq()<.001)dir.set(data[base+2],0,data[base+3])
    const angle=Math.atan2(-dir.x,-dir.z)
    root.position.copy(start);root.rotation.y=angle
    const local=v=>v.clone().sub(start).applyAxisAngle(up,-angle)
    const g=data[2532+who]
    if(g===44)point.y=2.45*Math.max(1,data[1992])
    else if(g>44)point.y=g===48?4.1:2.3
    else if(g>=0)point.y+=(data[2202+4*g]||0)+(data[102+16*g]===2?.6:0)
    const target=local(point),targets=[]
    if(spell.kind==='chain'||spell.kind==='pierce'){
      // Follow the actual sequence of hit events, including distant hops.
      for(let k=i+8;k<800+data[12]*8&&data[k]!==15;k+=8){
        if(data[k]!==0||data[k+7]!==slot)continue
        const hit=local(new T.Vector3(data[k+4],1.22,data[k+5]-offset))
        if(spell.kind==='pierce'){
          if(!book)target.copy(hit)
          break
        }
        targets.push(data[k+1]===who?target.clone():hit)
      }
    }else{
      for(let j=0;j<44;j++){
        const p=96+j*16
        if(data[p+4]<=0&&j!==g&&!data[p+9])continue
        const v=local(new T.Vector3(data[p],(data[p+6]===2?1.8:1.22)+data[2202+j*4],data[p+1]-offset))
        if(v.distanceToSquared(target)>Math.max(4,spell.radius)**2)continue
        v.actor=p
        targets.push(v)
      }
      targets.sort((a,b)=>a.distanceToSquared(target)-b.distanceToSquared(target))
      targets.length=Math.min(9,targets.length)
    }
    const duration=lengths[hero][slot]
    const ctx={target,targets,origin:local(origin),first,book,radius:spell.radius,duration}
    ctx.ward=spell.kind==='ward'
    ctx.hero=hero;ctx.slot=slot
    if(hero===0&&slot===8)ctx.vortex=point
    if(spell.kind==='curse')ctx.marked=true
    const animate=schools[hero](root,slot,ctx)
    add(root,animate,duration,who,ctx,spell.kind==='ward'||spell.kind==='haste')
  }
  // One .15 s pod fits between two .2 s releases. Keep the trail and
  // the previous impact in separate batches so the two can overlap.
  function flightSeeds(root,ctx,animate,mark){
    const dummy=new T.Object3D(),aim=ctx.aim,state=ctx.air
    let previousShot=-1,impactAt=-1
    function batch(n,color){
      const mat=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,
        toneMapped:false,blending:T.AdditiveBlending})
      const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),mat,n)
      mesh.frustumCulled=false;mesh.renderOrder=5
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      root.add(mesh)
      return mesh
    }
    const stream=batch(19,0xa7ff48),burst=batch(14,0xffbf42)
    const pod=new T.Mesh(new T.IcosahedronGeometry(.21,1),
      new T.MeshBasicMaterial({color:0xfff994,toneMapped:false,transparent:true}))
    root.add(pod)
    function arc(out,u,height){
      out.lerpVectors(ctx.muzzle,aim,u)
      out.y+=height*4*u*(1-u)
    }
    return (t,p)=>{
      // The rider's simulation owns every launch. The target marker moves
      // with the course, so reproject it in the mount's frame each update.
      scene.worldToLocal(aim.copy(mark))
      ctx.ammo=state.ammo
      ctx.shotTime=state.shotTime
      if(ctx.shotTime!==previousShot){
        if(previousShot>=0)impactAt=previousShot+.15
        previousShot=ctx.shotTime
      }
      animate(t,p)
      const age=Math.max(0,t-ctx.shotTime)
      pod.visible=state.flight>0
      stream.visible=ctx.shotTime>=0&&age<.19
      if(stream.visible){
        const height=Math.min(3,ctx.muzzle.distanceTo(aim)*.095)
        arc(pod.position,Math.min(1,age/.15),height)
        dummy.rotation.set(0,0,0)
        for(let j=0;j<stream.count;j++){
          const f=j/stream.count,u=(age-.04*f)/.15
          arc(dummy.position,Math.max(0,Math.min(1,u)),height)
          dummy.scale.setScalar(u>=0&&u<=1 ? .19*(1-f) : 0)
          dummy.updateMatrix();stream.setMatrixAt(j,dummy.matrix)
        }
        stream.instanceMatrix.needsUpdate=true
      }
      if(ctx.shotTime>=0&&!pod.visible)impactAt=ctx.shotTime+.15
      const impact=Math.max(0,t-impactAt)
      burst.visible=impact<.145
      if(burst.visible){
        const f=impact/.145,r=.34+1.91*f,w=.114*(1-f)
        for(let j=0;j<burst.count;j++){
          const a=j*Math.PI*2/burst.count+t
          dummy.position.set(Math.cos(a)*r,Math.sin(a)*r,2.85+f*(j%4)).add(aim)
          dummy.rotation.z=a;dummy.scale.set(4*w,w,w)
          dummy.updateMatrix();burst.setMatrixAt(j,dummy.matrix)
        }
        burst.instanceMatrix.needsUpdate=true
      }
    }
  }
  // Airborne effects use a small moving frame attached to the mount.
  // The race owns long-range tracking and resolves hits on its own path.
  function flight(hero,slot,who,first,mark,air){
    if(!slot)return
    const root=new T.Group(),duration=lengths[hero][slot]
    const turret=hero===2&&slot===8
    if(turret){
      // The simulation reuses its status record on a rapid recast.
      for(let i=live.length-1;i>=0;i--)if(live[i].ctx.air===air)drop(i)
    }
    const aim=new T.Vector3(0,1.22,-5)
    const target=turret?new T.Vector3(.95,0,-3.55):aim.clone()
    const ctx={target,targets:[aim],origin:new T.Vector3(.4,1.4,-.65),first,book:false,
      radius:heroes[hero].spells[slot].radius,duration,turret,aim,air:turret?air:null}
    const animate=schools[hero](root,slot,ctx)
    add(root,turret?flightSeeds(root,ctx,animate,mark):animate,duration,who,ctx)
  }
  function update(dt,data){
    if(data)syncPlants(data)
    for(let i=live.length-1;i>=0;i--){
      const c=live[i],ctx=c.ctx
      c.t+=dt
      let p=c.t/c.duration
      if(ctx.turret){
        const active=ctx.air?ctx.air.active:planted[c.who]===c&&data[sentryOffset(c.who)]>0
        if(ctx.air&&active)c.t=ctx.air.elapsed
        // The seed event gives flight time remaining at its simulation
        // substep. Advance only the substeps since that event this frame.
        if(ctx.launchClock!=null){
          ctx.shotTime=c.t-Math.max(0,data[10]-ctx.launchClock)
          ctx.launchClock=null
        }
        const shot=ctx.air?ctx.air.shotTime:ctx.shotTime
        if(active){
          // While waiting for a target, only the pollen is moving.
          if(c.t>.9&&c.t-shot>.35&&c.t-c.lastDraw<1/15)continue
          c.lastDraw=c.t
        }else{
          // Finish the final pod, then let its mount fade for .35 seconds.
          if(c.ending===null)c.ending=Math.max(c.t-dt,shot+(ctx.flightTime||0))
          p=.85+.15*Math.max(0,(c.t-c.ending)/.35)
        }
      }
      if(p>=1){drop(i);continue}
      if(c.follow){
        const a=32+16*c.who
        if(c.ctx.ward&&data[a+12]<=0){drop(i);continue}
        const mounted=data[1971]&&data[2451]===c.who
        c.root.position.set(data[a],data[poseOffset(c.who)]+(mounted?.66:0),data[a+1]-(book?8:0))
      }
      if(c.ctx?.marked&&data){
        for(const v of c.ctx.targets){
          const a=v.actor
          if(data[a+4]>0&&data[a+11]>0)
            v.set(data[a]-c.root.position.x,v.y,data[a+1]-(book?8:0)-c.root.position.z).applyAxisAngle(up,-c.root.rotation.y)
        }
      }
      if(p>.85)for(const f of c.fade)f.m.opacity=f.opacity
      c.animate(c.t,p)
      if(p>.85){
        const k=1-smooth(p,.85,1)
        for(const {m} of c.fade){
          if(!m.transparent){m.transparent=true;m.depthWrite=false;m.needsUpdate=true}
          m.opacity*=k
        }
      }
    }
  }
  function immersion(x,z){
    let depth=0
    for(const c of live)if(c.ctx?.vortex){
      const center=c.ctx.vortex
      const pull=1-Math.hypot(x-center.x,z-center.z)/c.ctx.radius
      depth=Math.max(depth,smooth(pull,0,1)*smooth(c.t,0,2.7)*smooth(c.duration-c.t,0,.34)*(1.55+.1*Math.sin(12*c.t)))
    }
    return depth
  }
  function view(first,online=false){
    // Refit any active wearable effects without renewing their lifetime.
    for(let i=live.length-1;i>=0;i--){
      const {ctx,t,follow,duration,who}=live[i]
      if(!follow||online&&who!==0||ctx.first===first)continue
      const root=new T.Group()
      root.rotation.copy(live[i].root.rotation)
      ctx.first=first
      drop(i)
      add(root,schools[ctx.hero](root,ctx.slot,ctx),duration,who,ctx,true)
      live[live.length-1].t=t
    }
  }
  function clear(){while(live.length)drop(live.length-1)}
  return {event,flight,update,clear,immersion,view}
}
