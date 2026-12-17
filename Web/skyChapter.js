import * as T from 'three'
import {skyWorld} from './skyWorld.js'
import {skyUnicorn,makeRider} from './skyUnicorn.js'
import {skyRace} from './skyRace.js'
import {skyMagic} from './skyMagic.js'
import {skyHud} from './skyHud.js'
import {createDragon} from './dragon.js'
import {sound} from './audio.js'
import {voiceLine,asterVoice} from './storyVoices.js'
import {progress} from './checkpoint.js'
import heroes from './magic.json'

const {sin,cos,PI}=Math,{smoothstep:s,lerp}=T.MathUtils
const duration={summit:10,dragon:4.5,lost:4.6,won:9}
const V=(...args)=>new T.Vector3(...args)
const spread=(i,n)=>(i-(n-1)*.5)*(n>2?3.3:4.6)

// Horses are animated in the transverse frame of the course. The long shots
// switch to a fixed stage so the summit and the crash have a stable horizon.
export function skyChapter(scene,renderer,ids,controls,profiles,onlineSeat=-1,roster){
  const online=onlineSeat>=0
  const race=skyRace(ids.length,2760,profiles),world=skyWorld(scene)
  const cameras=(online?[onlineSeat]:ids).map(()=>new T.PerspectiveCamera(60,1,.055,1550))
  const color=ids.map(id=>heroes[id].color)
  const magic=skyMagic(scene,color,ids)
  const dragon=createDragon(scene,1),bones=new Float32Array(2000)
  bones[1850]=9;bones[1854]=1;bones[1993]=1
  const footprint=document.createElement('canvas')
  footprint.width=footprint.height=64
  const brush=footprint.getContext('2d'),fadeOut=brush.createRadialGradient(32,32,6,32,32,32)
  fadeOut.addColorStop(0,'white');fadeOut.addColorStop(1,'transparent')
  brush.fillStyle=fadeOut;brush.fillRect(0,0,64,64)
  const shadowMap=new T.CanvasTexture(footprint)
  const horses=[...ids,4].map(id=>{
    const h=skyUnicorn(id===4,id===4?0xce68ff:heroes[id].color)
    h.rider=makeRider(id)
    h.seat.add(h.rider);scene.add(h.root)
    const shadow=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:shadowMap,color:0x171231,transparent:true,opacity:.38,depthWrite:false}))
    shadow.rotation.x=-PI/2;shadow.scale.set(.96,1.82,1)
    scene.add(shadow);h.shadow=shadow
    return h
  })
  const villain=horses.at(-1),party=horses.slice(0,-1)
  const rings=[...color,0xe062ff].map(c=>{
    const o=new T.Group()
    for(let i=0;i<4;i++){
      const m=new T.Mesh(new T.TorusGeometry(1+.08*i,i===0?.027:.012,5,96,2*PI-.57*i),new T.MeshBasicMaterial({color:i?c:0xfff8dd,toneMapped:false}))
      m.rotation.z=i*2;o.add(m)
    }
    const veil=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.29,side:T.DoubleSide,depthWrite:false}))
    o.add(veil);scene.add(o)
    return o
  })
  const aperture=rings.at(-1)
  let time=0,stage='summit',age=0,previous=0,fade=0,caption=null,gust=0
  const camera=cameras[0],look=V(),follow=V()
  function aim(eye,x,y,z,fov=55,roll=0,split=false){
    eye.lookAt(x,y,z);eye.rotateZ(roll)
    eye.aspect=innerWidth/innerHeight/(split?2:1);eye.fov=fov;eye.updateProjectionMatrix()
  }
  function place(h,x,y,z,yaw,f,bank=0){
    h.root.position.set(x,y,z);h.root.rotation.set(0,yaw,-bank*.59,'YXZ')
    h.shadow.visible=h.root.visible&&(stage==='summit'||stage==='won')
    h.shadow.position.set(x,.046,z);h.shadow.material.opacity=.64*(1-s(y,0,4))
    h.update(time,f,bank)
  }
  function ride(h,on=true){
    const a=h.rider
    const parent=on?h.seat:scene
    if(parent!==a.parent)parent.add(a)
    a.userData.onFoot=!on;a.userData.walk=0;a.position.set(0,0,0);a.rotation.set(0,0,0);a.visible=true
  }
  function mount(h,x,z,yaw,u){
    const lift=s(u,.12,.84),settle=s(u,.80,1.12)
    ride(h,u>=.8)
    place(h,x,0,z,yaw,0)
    if(u<.8){
      h.rider.position.set(x-1.1*cos(yaw)*(1-lift),1.56*lift,z+1.1*sin(yaw)*(1-lift))
      h.rider.rotation.y=yaw
    }else h.rider.position.y=.18*(1-settle)
  }
  function cue(t,key){if(previous<t&&age>=t)sound(key)}
  function summit(){
    const t=age,lift=s(t,3,4.92),launch=s(t,8.05,10)
    cue(.1,'blink');cue(2.1,'mount');cue(3.05,'thunder');cue(6.93,'mount');cue(8,'gust')
    const x=-.15+5*lift,y=lift*15,z=-4-lift*21
    mount(villain,x,z,-.55,t-1.85)
    if(t>3){
      place(villain,x,y,z,-.55,s(t,2.9,3.5))
      villain.root.rotation.x=.66*s(t,3,3.46)
    }
    for(const [i,h] of party.entries()){
      const offset=spread(i,party.length),u=t-i*.16
      mount(h,offset,1,0,u-6.6)
      if(u<6.6){
        h.rider.position.z=1+3.8*(1-s(u,.08,1.8))
        h.rider.userData.walk=u<1.8?1:0
      }
      const gate=rings[i]
      gate.visible=u<1.83;gate.position.set(offset-1.1,1.44,4.98);gate.scale.setScalar(1.57*(1-s(u,.53,1.83)))
      if(u>7.85){
        place(h,offset,launch*4.4,1-launch*14,0,s(u,7.8,8.55))
        h.root.rotation.x=.33*sin(PI*launch)
      }
    }
    if(t<1.84){
      if(party.length>2){
        camera.position.set(4-t,4.12,12.4);aim(camera,0,1.44,1,62)
      }else{camera.position.set(6.6-t,3.45,7.6);aim(camera,0,1.44,0,58)}
    }else if(t<5.14){
      camera.position.set(4.9,1.52+lift*1.6,-6.45+lift*8)
      aim(camera,x,1.44+y,z,43+lift*20)
    }else{
      const back=party.length>2?3:0
      camera.position.set(5.2*(1-s(t,5.1,8.5)),2.37+launch*5,6.1+1.9*s(t,5,8)-launch*10+back)
      aim(camera,0,1.25+launch*4,1-launch*16,party.length>1?64:51)
    }
    caption=t<1.85?['Storm Peak','High above the Drowned Reliquary']:t<5.15?['Aster','Keep up, little bones!']:t<8.3?[heroes[ids[0]].name,'The white herd knows the way. Fly!']:['Stormflight','Close the gap in 2:30. Hit Aster with spells to slow him!']
    fade=1-s(t,0,.56)+s(t,9.65,10)
  }
  function wingbeat(x,y,z,scale,dt){
    // Use a continuous wing cycle within the fully airborne section of the rig.
    bones[1857]=.24+(time*.99%1)/3.15
    bones[1851]=x;bones[1852]=z;bones[1993]=Math.max(.15,y-2.08*scale)
    bones[1863]=race.target.hit*7
    dragon.update(bones,dt);dragon.root.scale.setScalar(scale)
    dragon.root.position.y=y-2.08*scale
    dragon.root.rotation.x=.11*sin(time*6)
  }
  function summoning(dt){
    const t=age,grow=s(t,.56,2.7)
    cue(.1,'transfigure');cue(1.1,'motherArrival');cue(2.86,'dragonWake')
    place(villain,-2.4-6*grow,3+3*grow,-13-14*grow,PI*.8,1)
    villain.rider.userData.cast=1
    aperture.visible=true;aperture.position.set(0,5,-22)
    aperture.scale.setScalar(7*s(t,0,1.51)*(1-s(t,2.6,3.86)))
    wingbeat(0,5+sin(t),-23+grow*7,1.6*grow,dt)
    camera.position.set(1,4,0);aim(camera,0,5,-17,46+grow*13)
    caption=['Aster','Vyr! Tear the sky out from under them!']
    fade=s(t,4.12,4.5)
  }
  const debris=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xa4c8ff}),78)
  debris.frustumCulled=false;debris.visible=false;scene.add(debris)
  const chip=new T.Object3D()
  function crash(dt){
    const t=age,fall=Math.min(1,t/2.33),impact=s(t,2.33,3.62)
    cue(.03,'dragonFled');cue(2.33,'motherLanded');cue(2.47,'boom');cue(6.62,'round')
    if(t<2.33)wingbeat(3+fall*9,9-18*fall*fall,-14,1.35,dt)
    const x=-.8+fall*2,y=11*(1-fall*fall),z=5-9*fall-2.2*impact
    ride(villain,t<2.33)
    place(villain,x,y+.51*impact,z,-.24,1-s(t,1.87,2.66))
    villain.root.rotation.x=-.8*(1-impact)
    villain.root.rotation.z=1.53*impact
    villain.shadow.position.x-=1.1*impact
    const burst=t-2.33
    debris.visible=burst>0&&burst<1.55
    if(debris.visible){
      for(let i=0;i<debris.count;i++){
        const a=i*2.4,v=1+i%7
        const height=burst*(3+i%5-6*burst)
        chip.position.set(1+v*burst*cos(a),Math.max(.04,height),-4+burst*(sin(a)*v-2))
        chip.rotation.set(a,burst*12,a+burst*7)
        chip.scale.setScalar((.042+.018*(i%6))*(1-s(burst,.74,1.55)))
        chip.updateMatrix();debris.setMatrixAt(i,chip.matrix)
      }
      debris.instanceMatrix.needsUpdate=true
    }
    if(t>=2.33){
      const roll=s(t,2.33,3.85),rise=s(t,3.93,5.45)
      const a=villain.rider
      a.position.set(1.2-1.25*roll,1.6*(1-roll)+.45*sin(PI*roll),-4-5.3*roll-1.1*rise)
      a.rotation.set(-1.48*(1-rise)*roll,PI*roll,.35*sin(roll*PI),'YXZ')
      a.userData.walk=rise<1?.6:0
    }
    for(const [i,h] of party.entries()){
      h.root.visible=t>3.8
      const beat=s(t,3.8,6.25)
      const ox=spread(i,party.length)-1
      place(h,ox,4*(1-beat),4-8*beat,0,1-beat)
    }
    const shake=sin(57*t)*.22*(1-s(t,2.33,3.08))*(t>=2.33)
    if(t<3.8){
      camera.position.set(6,2.7+shake,3.8-5*fall);aim(camera,x,y+1,z,57)
    }else if(t<6.6){
      camera.position.set(3.2,2.9,6-4*s(t,3.8,6.6));aim(camera,0,1.45,-6.5,57)
    }else{
      camera.position.set(-1.25,1.35,-6-s(t,6.6,9));aim(camera,0,1.32,-10.35,42)
      caption=[heroes[ids[0]].name,'No more gates, Aster. It’s over.']
    }
  }
  function lost(){
    const t=age,u=s(t,0,3.6)
    cue(.08,'over')
    place(villain,-18*u,5+24*u,-12-160*u,-.38,1,-.46)
    camera.position.set(0,5,3);aim(camera,-14*u,5+21*u,-12-160*u,44+u*20)
    caption=[heroes[ids[0]].name,race.reason==='timeout'?'We lost his trail. Back to the summit!':'The storm’s too strong. Fall back!']
    fade=s(t,3.3,4.6)
  }
  const anim=party.map(()=>({hit:0,guard:0,cast:0,turbo:0}))
  let priorFirst=false,watched=-1
  function riderSeat(seat){
    return race.players[seat].hp?seat:race.players.findIndex(p=>p.hp)
  }
  function fly(dt,first){
    const target=race.target,o=race.path(target.d),x=o.x+target.x,y=o.y+target.y,z=o.z
    const fighting=race.phase!=='race'
    villain.root.visible=race.phase!=='dragon'
    if(villain.root.visible){
      villain.rider.userData.cast=race.bolts.some(b=>b.warning>0)?1:0
      place(villain,x,y,z,fighting?PI:-race.turn*.4,1,sin(time*.78)*.43)
      villain.root.scale.setScalar(fighting?1.35:1.65)
    }else wingbeat(x,y+1.5,z,1.56,dt)
    let alive=0
    const seat=online?riderSeat(onlineSeat):0
    const [one,two]=race.players
    const near=two&&one.hp&&two.hp?1-s(Math.hypot(one.x-two.x,(one.y-two.y)*1.8),1,5):0
    look.set(0,0,0)
    for(const [i,p] of race.players.entries()){
      const h=party[i],a=anim[i]
      h.root.visible=p.hp>0
      if(!p.hp)continue
      if(p.hit>a.hit)sound('hurt')
      if(p.cast>a.cast)sound('cast',ids[i],.2,p.spells[p.lastSlot].kind)
      if(p.turbo>a.turbo)sound('blink')
      a.hit=p.hit;a.cast=p.cast;a.guard=p.guard;a.turbo=p.turbo
      h.rider.userData.cast=p.cast>0?1:0
      // The local rider stays on the hazard plane. Offset overlapping
      // teammates down the course, including when spectating after a fall.
      let z=i===1?-near*3.25:0
      if(online){
        const self=race.players[seat],distance=Math.abs(p.x-self.x)
        // In first person an abreast teammate is entirely outside the
        // frustum. Use a shallow echelon, with the nearest rider closest.
        z=i===seat?0:first?-4-distance*.6:-Math.max(0,distance-7)*.88
        if(i!==seat)for(let j=0;j<i;j++){
          const q=race.players[j]
          if(q.hp&&j!==seat)z-=3.25*(1-s(Math.hypot(p.x-q.x,(p.y-q.y)*1.8),1,5))
        }
        if(!first&&i!==seat)z-=3.25*(1-s(Math.hypot(p.x-self.x,(p.y-self.y)*1.8),1,5))
      }
      place(h,p.x,p.y,z,-p.bank*.16,1,p.bank)
      if(online&&i!==seat)continue
      if(!alive)look.set(p.x,p.y,0)
      else look.lerp(V(p.x,p.y,0),.5)
      alive++
    }
    if((gust-=dt)<=0){gust=1.67;sound('gust')}
    if(first){
      for(const [i,eye] of cameras.entries()){
        const self=online?seat:riderSeat(i)
        const p=race.players[self],offset=party[self].root.position.z
        eye.position.set(p.x+1.34*p.bank,p.y+2.73-.24*Math.abs(p.bank),offset+.14)
        aim(eye,lerp(p.x*.77+race.turn*1.2,x,fighting?.27:.062),p.y+1.51,offset-20,76+p.turbo*2,-p.bank*.18,!online&&party.length>1)
      }
    }else{
      if(race.phaseTime<.1||priorFirst||watched!==seat)follow.copy(look)
      follow.lerp(look,1-Math.exp(-dt*6))
      const both=alive>1,spread=both?Math.abs(race.players[0].x-race.players[1].x):0
      const back=both?Math.max(10.4,(spread+6)/Math.max(.65,innerWidth/innerHeight)):7.6
      camera.position.set(follow.x*.91,follow.y+(both?6.3:4.54),back)
      aim(camera,follow.x*.72+race.turn*.84,follow.y+1.27,-10,both?65:60)
    }
    priorFirst=first;watched=seat
    fade=(1-s(age,0,.42))*.8
  }
  function enter(next){
    age=previous=0;stage=next
    for(const h of horses){
      h.root.visible=true;h.root.scale.setScalar(1)
      ride(h);h.rider.userData.cast=0
      h.shadow.visible=false
    }
    if(stage==='won')progress.complete(2)
  }
  function skip(){if(stage!=='flight')age=duration[stage]}
  function advance(dt,input){
    time+=dt;age+=dt
    if(stage==='flight'){
      const phase=race.phase
      race.step(dt,input)
      if(race.phase!==phase){
        if(race.phase==='aster')sound('round')
        else enter(race.phase)
      }
    }
    if(stage!=='flight'&&age>=duration[stage]){
      if(stage==='won'||stage==='lost')return stage
      enter('flight')
    }
    return ''
  }
  // The ordered input stream owns the clock. More than one tick may
  // arrive between renders, or a render may have no new ticks at all.
  let lastDraw=0,lastWidth,lastHeight,lastFPS,lastControls
  function onlineStep(inputs){
    if(inputs.some(a=>a?.skip))skip()
    return advance(1/30,inputs)
  }
  function draw(dt,input,first,fps,warming=false){
    const keys=controls()
    if(online){
      dt=time-lastDraw
      // The compositor retains the last frame. During flight all motion
      // follows the tick clock. Cinematics still animate to the dialogue.
      const {width,height}=renderer.domElement
      if(!dt&&stage==='flight'&&first===priorFirst&&lastWidth===width&&lastHeight===height&&lastFPS===fps&&lastControls===keys)return ''
      lastWidth=width;lastHeight=height;lastFPS=fps;lastControls=keys
    }else{
      const result=advance(dt,input)
      if(result)return result
    }
    lastDraw=time
    villain.rider.userData.speak(asterVoice())
    fade=0;caption=null
    const cinematic=stage!=='flight',split=!online&&!cinematic&&first&&ids.length===2
    world.summit.visible=stage==='summit'
    world.cliff.visible=stage==='won'
    world.track.visible=stage==='flight'||stage==='dragon'||stage==='lost'
    world.update(race.distance,time,race.path)
    for(const gate of rings){gate.visible=false;gate.rotation.z=time*1.9}
    dragon.root.visible=false
    for(const h of horses){h.root.visible=true;h.rider.visible=true}
    if(stage==='summit')summit()
    else if(stage==='dragon'||stage==='lost'){
      for(const h of party)h.root.visible=false
      if(stage==='dragon')summoning(dt);else lost()
    }else if(stage==='won')crash(dt)
    else fly(dt,first)
    for(const h of horses)if(h.rider.userData.onFoot)h.rider.userData.rideTick(time,0,0)
    previous=age
    const warning=magic.update(race,time,!cinematic,party,dt,first,online?watched:-1)
    renderer.info.reset()
    if(split)renderer.setScissorTest(true)
    try{
      for(let i=0;i<(split?2:1);i++){
        if(!cinematic&&first){
          const self=online?watched:riderSeat(i)
          party.forEach((h,j)=>{h.rider.visible=j!==self})
        }
        if(split){
          const w=Math.floor(innerWidth/2),rect=[i*w,0,i?innerWidth-w:w,innerHeight]
          renderer.setViewport(...rect);renderer.setScissor(...rect)
        }
        renderer.render(scene,cameras[i])
      }
    }finally{
      if(split){renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight)}
    }
    if(warming)return ''
    voiceLine(caption?.[0],caption?.[1])
    skyHud(race,ids,keys,cinematic,caption,fade,fps,split,warning,progress.saved,cameras,party,onlineSeat,watched,first,roster)
    return ''
  }
  return {draw,race,controls,get cinematic(){return stage!=='flight'},get stage(){return stage},
    skip,onlineStep,
    dispose(){
      for(const h of horses){h.rider.removeFromParent();h.rider.userData.dispose()}
      shadowMap.dispose();dragon.dispose();magic.dispose();world.dispose?.()
    }}
}
