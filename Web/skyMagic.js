import * as T from 'three'
import {sound} from './audio.js'
import {createSchoolMagic} from './schoolMagic.js'
const TAU=Math.PI*2

// Build curled lobes once. The storm mass is a rotating billboard surrounded
// by a second, counter-rotating veil. Branching arcs sit in front of the gas.
function plume(){
  const c=document.createElement('canvas')
  c.width=c.height=384
  const g=c.getContext('2d')
  for(let i=0;i<140;i++){
    const a=i*2.4,d=124*Math.sqrt(1-i/140),x=192+Math.cos(a)*d,y=192+Math.sin(a)*d*.83
    const r=42+28*(.5+.5*Math.cos(a*7)),grad=g.createRadialGradient(x,y,0,x,y,r)
    const f=.5+.5*Math.cos(i*234.5)
    grad.addColorStop(0,f>.68?'#b2ff85b8':'#230937ce')
    grad.addColorStop(.4,f>.68?'#5adc7a8e':'#33104b8c')
    grad.addColorStop(1,'#925aca00')
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
function arc(color){
  const positions=new T.BufferAttribute(new Float32Array(3*25),3)
  const geo=new T.BufferGeometry();geo.setAttribute('position',positions)
  const line=new T.Line(geo,new T.LineBasicMaterial({color,toneMapped:false}))
  line.frustumCulled=false
  for(let i=0;i<25;i++){
    const a=i/24
    positions.setXYZ(i,Math.sin(a*21)*.14+Math.sin(a*59)*.05,2*a-1,.12*Math.cos(a*45))
  }
  return line
}
// Each ribbon tapers back along the flight axis. Keep the whole wake in
// one transparent draw, even when it branches into several separate rays.
function wake(count,twist,width,length,jagged=false){
  const points=[],rgba=[],faces=[]
  for(let j=0;j<count;j++){
    for(let i=0;i<=24;i++){
      const t=i/24,a=j*TAU/count+twist*t+(jagged?.23*Math.sin(i*91+j):0)
      const radius=.08+width*Math.sin(t*2.3)
      const start=points.length/3
      for(const side of [-1,1]){
        const d=radius+side*(.16-.15*t)
        points.push(d*Math.cos(a),d*Math.sin(a),t*length)
        rgba.push(1,1,1,(1-t)*(side<0?.95:.45))
      }
      if(i)faces.push(start-2,start-1,start,start,start-1,start+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  g.setIndex(faces)
  return g
}
// Keep the school animation in the rider's moving frame. Place attacks
// outside the sight line so the tracking shot and hazards remain visible.
function riderMagic(parent,hero,who,dual){
  const mount=new T.Group()
  parent.add(mount)
  function channel(x,y,z,scale){
    const frame=new T.Group()
    frame.position.set(x,y,z);frame.scale.setScalar(scale)
    mount.add(frame)
    return createSchoolMagic(frame)
  }
  const ward=channel(0,.07,0,1.44)
  const support=channel(0,.03,-.3,1.03)
  const attack=channel((dual&&!who?-1:1)*3.32,-.42,-6.2,1.04)
  const previous=new Float64Array(10)
  let phase,sentryAge=-1
  function clear(){
    ward.clear();support.clear();attack.clear()
    sentryAge=-1
  }
  function update(p,z,dt,first,mark,race){
    // Race resets its offensive effects when the chase becomes a duel.
    if(phase!==race.phase){attack.clear();sentryAge=-1;phase=race.phase}
    mount.position.set(p.x,p.y,z)
    if(!p.hp)clear()
    if(!p.shield)ward.clear()
    // Unspent seeds survive the chase-to-duel transition. Reconnect to
    // the live rider state even when the cooldown has already expired.
    const s=p.sentry
    if(p.hp&&s?.active){
      if(sentryAge<0||s.elapsed<sentryAge)attack.flight(hero,s.slot,who,first,mark,s)
      sentryAge=s.elapsed
    }else sentryAge=-1
    // One tick can cast a primary, a guard and a special together. Their
    // cooldowns advance separately even when lastSlot is overwritten.
    for(let slot=1;slot<p.cds.length;slot++){
      const cd=p.cds[slot]
      if(p.hp&&cd>previous[slot]&&p.spells[slot].kind!=='sentry'){
        const kind=p.spells[slot].kind
        const effect=kind==='ward'?ward:
          kind==='heal'||kind==='haste'||kind==='sanctuary'?support:attack
        effect.flight(hero,slot,who,first)
      }
      previous[slot]=cd
    }
    ward.update(dt);support.update(dt);attack.update(dt)
  }
  return {update,clear}
}
export function skyMagic(scene,colors,ids){
  const root=new T.Group(),map=plume()
  scene.add(root)
  const riders=ids.map((id,i)=>riderMagic(root,id,i,ids.length>1))
  const mesh=(o,g,color,extra={})=>{
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color,toneMapped:false,...extra}))
    o.add(m);return m
  }
  function spark(color){
    const ball=new T.Group()
    mesh(ball,new T.IcosahedronGeometry(.18,1),0xffffff)
    for(let i=1;i<=3;i++)mesh(ball,new T.IcosahedronGeometry(i*.17+.13,1),color,{transparent:true,opacity:.48/i,depthWrite:false})
    return ball
  }
  const needle=wake(4,.5,.28,5),flame=wake(6,2,.62,3.2,true)
  const coil=wake(2,TAU*1.4,.55,4),snow=wake(6,1,.94,2.2)
  const fork=wake(3,1,.82,5,true),spiral=wake(3,-TAU*1.2,1.2,3.1)
  const trails={bolt:needle,pierce:needle,freeze:snow,nova:snow,repel:snow,cone:flame,
    meteor:flame,burst:flame,chain:fork,storm:fork,drain:coil,curse:coil,vortex:spiral}
  const translucent={transparent:true,depthWrite:false}
  function spell(){
    const o=new T.Group()
    mesh(o,new T.OctahedronGeometry(.24),0xfff9dd)
    mesh(o,new T.IcosahedronGeometry(.39,1),0xffffff,{...translucent,opacity:.55})
    mesh(o,needle,0xffffff,{...translucent,side:T.DoubleSide,forceSinglePass:true,vertexColors:true})
    return o
  }
  function storm(){
    const o=new T.Group()
    for(let i=0;i<2;i++){
      const cloud=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,opacity:i?.55:.97,toneMapped:false}))
      cloud.scale.setScalar(i?2.1:2.68);o.add(cloud)
    }
    for(let i=0;i<4;i++){
      const a=arc(i%2?0xeec6ff:0xddff7c);a.position.z=.61
      o.add(a)
    }
    return o
  }
  const clouds=[],bolts=[],shots=[]
  const shields=colors.map(c=>mesh(root,new T.IcosahedronGeometry(2,1),c,{wireframe:true,...translucent,opacity:.36}))
  const halos=colors.map(c=>{
    const band=mesh(root,new T.TorusGeometry(1,.032,5,54,TAU*.86),c,translucent)
    band.rotation.x=Math.PI/2
    return band
  })
  const marker=new T.Group()
  root.add(marker)
  for(let i=0;i<4;i++){
    const g=mesh(marker,new T.TorusGeometry(1,.025,5,11,.55),0xffda61)
    g.rotation.z=i*Math.PI*.5+.51
  }
  const snare=new T.Group()
  root.add(snare)
  for(const side of [-1,1]){
    const band=mesh(snare,new T.TorusGeometry(2.86,.065,5,52,TAU*.85),0x87eeff,{...translucent,opacity:.85})
    band.rotation.x=1.28
    band.rotation.y=side*.32
    const jewel=mesh(band,new T.OctahedronGeometry(.29),0xd6fcff)
    jewel.position.x=2.86;jewel.scale.z=2
  }
  const burst=new T.Group()
  root.add(burst)
  for(let i=0;i<10;i++){
    const ray=mesh(burst,new T.ConeGeometry(.075,1.5,5),0xffefb5)
    const a=i*2.4
    ray.rotation.z=-a;ray.position.set(1.5*Math.sin(a),1.5*Math.cos(a),.6)
  }
  function pool(list,source,create,place){
    for(let i=0;i<source.length;i++){
      if(!list[i]){list[i]=create();root.add(list[i])}
      list[i].visible=true;place(list[i],source[i])
    }
    for(let i=source.length;i<list.length;i++)list[i].visible=false
  }
  function bolt(){
    const o=new T.Group(),orb=spark(0xff6e29)
    const telegraph=mesh(o,new T.TorusGeometry(1,.055,6,40),0xff6966)
    mesh(telegraph,new T.CircleGeometry(1,32),0xf93866,{transparent:true,opacity:.17,depthWrite:false})
    const tail=arc(0xffcef6)
    tail.rotation.x=-Math.PI/2;tail.position.z=-1.8;tail.scale.set(1,2,1)
    const charge=new T.Group()
    for(let i=0;i<4;i++){
      const spark=arc(i%2===0?0xbb6eff:0xeeedff)
      spark.rotation.z=i*.8;spark.scale.set(1,1.45,1)
      charge.add(spark)
    }
    o.add(orb,tail,charge)
    return o
  }
  const fired=new WeakSet()
  function update(r,time,active,party,dt,first,watched=-1){
    if(!active&&root.visible)for(const rider of riders)rider.clear()
    root.visible=active
    if(!active)return ''
    function at(o,a,y=0){
      const p=r.path(a.d)
      o.position.set(p.x+a.x,p.y+a.y+y,p.z)
    }
    marker.visible=true
    at(marker,r.target,1.65)
    let warning=''
    for(const [i,p] of r.players.entries()){
      const ward=shields[i],halo=halos[i],z=party?.[i].root.position.z??0
      riders[i].update(p,z,dt,first&&(watched<0||watched===i),marker.position,r)
      ward.visible=p.hp>0&&p.guard>0&&!p.shield
      ward.material.opacity=first?.12:.4
      ward.position.set(p.x,p.y+1.5,z);ward.rotation.y=time
      // Support magic rises around the mount instead of leaving as a shot.
      const kind=p.spells[p.lastSlot].kind
      if(p.cast&&(kind==='heal'||kind==='sanctuary'||kind==='haste')){
        halo.userData.start=time
        halo.material.color.setHex(kind==='haste'?0xffde7e:0x7fffaf)
      }
      const age=time-(halo.userData.start??-1)
      halo.visible=p.hp>0&&age<.82
      if(halo.visible){
        halo.position.set(p.x,p.y+age*3.6,z)
        halo.rotation.z=time*6;halo.scale.setScalar(1+age*2.2)
        halo.material.opacity=1-age/.82
      }
    }
    pool(clouds,r.clouds,storm,(o,a)=>{
      at(o,a);o.visible=a.d>-1.6&&a.d<210;o.scale.setScalar(a.r)
      o.children[0].material.rotation=.14*time
      o.children[1].material.rotation=-.36*time
      const f=Math.floor(time*10)
      for(let i=2;i<6;i++){
        const line=o.children[i]
        line.rotation.z=f*.66+i*1.23;line.scale.setScalar(.74+.24*Math.cos(f+i))
        line.visible=Math.sin(f*7+i*2)>-.26
      }
    })
    let thunder=false
    pool(bolts,r.bolts,bolt,(o,b)=>{
      const [spot,orb,tail,charge]=o.children
      at(orb,b);orb.scale.setScalar(b.fire?2.3:1.5)
      for(let j=1;j<4;j++)orb.children[j].material.color.setHex(b.fire?0xff5a05:0x953aff)
      tail.visible=b.warning<=0;tail.position.copy(orb.position);tail.position.z-=1.8
      tail.rotation.y=time*18
      charge.visible=!b.fire;charge.position.copy(orb.position)
      charge.rotation.z=Math.floor(time*17)*2
      charge.scale.setScalar(b.warning>0?1.3-b.warning:1)
      if(b.fire)tail.material.color.setHex(0xffc64c)
      else tail.material.color.setHex(0xffcef6)
      spot.visible=b.warning>0
      if(spot.visible){
        spot.position.set(b.aimX,b.aimY,-1.6);spot.scale.setScalar(b.r*(1+.15*Math.sin(time*19)))
        warning=(r.players.length>1?'P'+(b.player+1)+'   ·   ':'')+(b.fire?'Fire incoming':'Lightning incoming')+'   ·   Dodge!'
      }else if(!fired.has(b)){
        fired.add(b);if(!thunder)sound(b.fire?'boom':'thunder');thunder=true
      }
    })
    pool(shots,r.shots,spell,(o,a)=>{
      at(o,a)
      // Let remote projectiles launch from the visible mount and converge
      // on the unmodified point of impact on the authoritative tick.
      if(watched>=0)o.position.z+=party[a.player].root.position.z*Math.max(0,1-a.d/r.target.d)
      const [core,shell,trail]=o.children
      trail.geometry=trails[a.kind]||coil
      shell.material.color.set(colors[a.player]);trail.material.color.copy(shell.material.color)
      const lance=trail.geometry===needle
      const size=(a.slot<2?1:1.45)*(a.kind==='meteor'?1.4:1)
      core.scale.z=lance?4:1.5
      shell.scale.z=lance?2.7:1.1
      o.rotation.z=time*(lance?5:9)
      // Grow the tail clear of the rider before extending it toward the camera.
      const width=first?Math.min(size,a.d*.16):size
      o.scale.set(width,width,Math.min(size,a.d/(first?10:6)))
    })
    marker.rotation.z=time*.64
    marker.scale.setScalar(r.phase==='dragon'?5:r.phase==='aster'?2.3:3.6)
    // A shared world marker must not report a partner's lock as our own.
    const locked=watched<0?r.players.every(p=>!p.hp||p.locked):r.players[watched].locked
    const color=locked?0x65ffdc:0xffc14c
    for(const segment of marker.children)segment.material.color.setHex(color)
    snare.visible=r.phase==='race'&&r.target.slow>0
    if(snare.visible){
      snare.position.copy(marker.position)
      snare.scale.setScalar(1+.055*Math.cos(time*8))
      snare.children[0].rotation.z=time*2.8
      snare.children[1].rotation.z=Math.PI-time*2.8
    }
    burst.visible=r.target.hit>0
    if(burst.visible){
      burst.position.copy(marker.position);burst.position.z+=r.phase==='dragon'?3:1.8
      burst.rotation.z=time*4;burst.scale.setScalar(1.25-r.target.hit*8)
    }
    return warning
  }
  return {update,dispose(){
    for(const rider of riders)rider.clear()
    map.dispose()
    for(const g of new Set(Object.values(trails)))g.dispose()
  }}
}
