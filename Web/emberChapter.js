import * as T from 'three'
import heroes from './magic.json'
import {createCollegeArt,createInventions} from './collegeArt.js'
import {emberBrutes} from './emberBrutes.js'
import {emberActor} from './emberActors.js'
import {emberSmoke,enemyColors} from './emberSmoke.js'
import {trial,trialRandom,punchGoal,tunnelGoal} from './embersTrial.js'
import {emberHud,partyKey} from './emberHud.js'
import {voiceLine,stopVoice,asterVoice} from './storyVoices.js'
import {progress} from './checkpoint.js'
import {sound} from './audio.js'

const {PI,sin,cos}=Math,ease=T.MathUtils.smoothstep
const violet=0xc682ff
function scenery(scene,colors){
  function mesh(parent,geometry,color,x=0,y=0,z=0,opacity=1){
    const obj=new T.Mesh(geometry,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}))
    obj.position.set(x,y,z);parent.add(obj);return obj
  }
  const pad=document.createElement('canvas')
  pad.width=pad.height=96
  const pen=pad.getContext('2d'),fade=pen.createRadialGradient(48,48,0,48,48,48)
  for(const [at,color] of [[0,'#fff'],[.25,'#ffffffa4'],[.6,'#ffffff38'],[1,'#ffffff00']])fade.addColorStop(at,color)
  pen.fillStyle=fade;pen.fillRect(0,0,96,96)
  const texture=new T.CanvasTexture(pad)
  function spot(parent,c,size,y=0){
    const s=new T.Sprite(new T.SpriteMaterial({map:texture,blending:T.AdditiveBlending,color:c,depthWrite:false}))
    parent.add(s);s.position.y=y;s.scale.setScalar(size);return s
  }
  function ring(parent,c,r,y){
    const m=mesh(parent,new T.RingGeometry(r-.035,r,64),c,0,y,0,.84)
    m.rotation.x=-PI/2;return m
  }
  const diary=new T.Group()
  scene.add(diary)
  for(const [y,w,h,z,c] of [[.055,.72,.1,.52,0x551c22],[.17,.68,.13,.46,0xfac778],[.26,.72,.055,.52,0x6b2227],[.294,.61,.016,.4,0xe7ab50],[.305,.56,.01,.35,0x562224]])
    mesh(diary,new T.BoxGeometry(w,h,z),c,0,y)
  diary.rotation.y=.36
  spot(diary,0xffb74b,.9,1)
  const marks=colors.map(c=>ring(scene,c,.69,.06))
  const wards=colors.map(c=>mesh(scene,new T.IcosahedronGeometry(1.28,2),c,0,0,0,.32))
  for(const w of wards){w.material.wireframe=true;w.material.blending=T.AdditiveBlending}
  const warn=enemyColors.flatMap(()=>colors).map(()=>ring(scene,0xff5031,.9,.07))
  const flares=[...colors,...enemyColors].map(()=>spot(scene,0xff8069,1.95))
  const traces=[0,1,2].map(i=>{
    const g=new T.Group();scene.add(g)
    mesh(g,new T.OctahedronGeometry(.31),[0xffbd52,0x69ffce,0xe7a0ff][i],0,1).scale.y=1.5
    ring(g,0xffdcac,.56,.06)
    for(const s of [-1,1])mesh(g,new T.TorusGeometry(.48,.014,6,36),0xffe3aa,0,1).rotation.x=.75*s
    spot(g,0xffae59,2,1);return g
  })
  const portal=new T.Group();scene.add(portal)
  portal.position.set(.1,1.36,-4.7)
  mesh(portal,new T.CircleGeometry(1.35,64),0x150923)
  for(let i=0;i<4;i++){
    const loop=mesh(portal,new T.TorusGeometry(1.35+i*.057,.024,8,88),i%2?violet:0xe1dcff)
    loop.rotation.y=.19*i
  }
  spot(portal,violet,4.3).position.z=.41
  for(let i=0;i<7;i++){
    const swirl=mesh(portal,new T.TorusGeometry(.18+i*.155,.025,6,48,PI*1.47),i%2?0xc7a8ff:0x8352f7,0,0,.15,.74)
    swirl.rotation.z=-i*.7
  }
  return {diary,portal,marks,wards,warn,traces,flares}
}

export function emberChapter(scene,renderer,ids,profiles,epilogue,keyboard,onlineSeat=-1,seed,roster){
  const online=onlineSeat>=0
  const game=trial(profiles,epilogue,online?trialRandom(seed):undefined),camera=new T.PerspectiveCamera(50,1,.05,220)
  const hill=createCollegeArt(scene,true),campus=createCollegeArt(scene),visions=createInventions(scene)
  const aster=emberActor(scene,4),party=ids.map(id=>emberActor(scene,id))
  const inventions=party.map(()=>createInventions(scene))
  const foes=[aster,emberActor(scene,4,1),emberActor(scene,4,2)]
  const brutes=emberBrutes(scene)
  const colors=ids.map(id=>heroes[id].color)
  const fx=scenery(scene,colors),vapor=emberSmoke(scene,colors)
  // Reuse a single small spray of silver droplets for each fighter. Anchor
  // it to the extended knuckles, then let the fist retract independently.
  const drops=new T.InstancedMesh(new T.OctahedronGeometry(.011),
    new T.MeshBasicMaterial({color:0xfff4df,transparent:true,opacity:.8,depthWrite:false}),12*party.length)
  drops.frustumCulled=false
  scene.add(drops)
  const contacts=party.map(()=>new T.Vector3()),drop=new T.Object3D()
  const light=new T.PointLight(0xff8a32,0,3.5)
  scene.add(light)
  const team=ids.length>1,extra=Math.max(0,ids.length-2)
  const flank=(i,gap)=>gap*(i%2?1:-1)*(1+Math.floor(i/2))
  const center=i=>i-(ids.length-1)*.5
  const aim=new T.Vector3(),flame={x:0,y:0}
  const ray=new T.Raycaster(),chestHeight=new T.Plane(new T.Vector3(0,1,0),-1.15)
  function mouseAim(cursor){
    if(!['duelReady','duel','fallen'].includes(game.stage))return
    const p=game.players[online?onlineSeat:0]
    ray.setFromCamera(cursor,camera)
    if(ray.ray.intersectPlane(chestHeight,aim))return Math.atan2(aim.x-p.x,p.z-aim.z)
  }
  let previous=online?game.stage:'',lastDraw=0
  function shot(x,y,z,tx,ty,tz,fov=44){
    camera.position.set(x,y,z);camera.lookAt(tx,ty,tz)
    camera.aspect=innerWidth/innerHeight
    camera.fov=2*Math.atan(Math.tan(fov*PI/360)*Math.max(1,1.45/camera.aspect))*180/PI
    camera.updateProjectionMatrix()
  }
  function illuminate(x,y,z,amount,c=0xff8a32){
    light.position.set(x,y,z);light.color.setHex(c);light.intensity=amount
  }
  function arena(t,dt,trail,smoke){
    const {players,boss,age,enemies}=game
    shot(0,15,9.9,0,0,online&&!trail?2.55:1.23,54)
    if(smoke){
      // The fighters finish at arm's length. Isolate Aster for his last line.
      const recovery=ease(age,0,1.42)
      aster.pose(t,dt,0,-.88,0)
      aster.body.rotation.x+=.51*(1-recovery)
      aster.root.scale.multiplyScalar(1-.95*ease(age,3.6,6))
      shot(-1.1,1.7,2.33-age*.14,0,1.26+.24*recovery,-.77,39)
      return
    }
    if(!trail)enemies.forEach((e,k)=>{
      if(!e.hp)return
      const actor=foes[k],target=e.aim[0]||players[k%players.length]
      const turn=Math.atan2(target.x-e.x,target.z-e.z)
      const lift=.27+.73*ease(e.charge,0,.22)
      actor.pose(t,dt,e.x,e.z,turn,e.moving,e.puff,lift,e.charge)
      vapor.sigil(e,k)
      vapor.channel(actor,k,e.charge,e.puff,true)
      const flash=fx.flares[players.length+k]
      flash.visible=e.hit>0||e.wind>0
      flash.position.set(e.x,1.45,e.z+.52)
      flash.material.color.setHex(e.hit?0xffb889:0xff2850)
      flash.scale.setScalar(e.hit?2.1:1.2+e.charge*1.6)
      if(e.wind){
        illuminate(e.x,1.9,e.z+.76,2.5,0xff1757)
        e.aim.forEach((p,i)=>{
          const m=fx.warn[k*players.length+i];m.visible=true;m.position.set(p.x,.075,p.z)
          m.scale.setScalar(1+e.wind*.7);m.material.opacity=.64+.33*cos(23*t)
        })
      }
    })
    players.forEach((p,i)=>{
      if(p.burst&&p.hp){
        const form=inventions[i]
        form.root.position.set(p.x,1.25,p.z)
        form.root.scale.setScalar(.51)
        form.update(t,(p.next+2)%3,1-p.burst/1.38)
      }
      const actor=party[i]
      const direction=trail?PI:PI-p.aim
      if(!trail&&p.hp&&(!online||i===onlineSeat))vapor.reticle(p,i)
      const usingPipe=!trail&&p.hp>0
      const lift=usingPipe?.28+.72*ease(p.charge,0,.13):-1
      actor.pose(t,dt,p.x,p.z,direction,p.moving,p.puff,lift,p.charge)
      if(!p.hp){actor.root.rotation.x=-1.42;actor.root.position.y=.19;return}
      if(usingPipe)vapor.channel(actor,i,p.charge,p.puff)
      const m=fx.marks[i],w=fx.wards[i],f=fx.flares[i]
      m.visible=true;m.position.set(p.x,.065,p.z)
      if(p.guard){w.visible=true;w.position.set(p.x,1,p.z);w.rotation.y=t}
      if(p.hit){f.visible=true;f.position.set(p.x,1.2,p.z)}
    })
    if(trail)game.traces.forEach((p,i)=>{
      const g=fx.traces[i];g.visible=!p.found;g.position.set(p.x,0,p.z)
      g.rotation.y=t*1.9+i;g.children[0].position.y=1+.16*sin(t*3+i)
    })
    vapor.shots(game.bolts)
  }
  function split(t,dt){
    const {age,enemies,boss}=game
    const draw=ease(age,0,1.47),reveal=ease(age,1.76,2.97),spread=ease(age,1.77,2.68)
    const flash=1-ease(Math.abs(age-1.8),0,.32)
    const z=boss.z
    // Start close on the three orbitals, then pull wide with their separation.
    shot(.84-1.14*draw+.09*flash*sin(66*t),1.74+reveal*1.74+.071*flash*cos(81*t),
      z+5.4-1.07*draw+4.96*reveal,-.36*(1-reveal),1.61+.16*draw-.43*reveal,z+.57,41+9*reveal)
    aster.pose(t,dt,0,z,.06,0,.87*draw,1-.64*draw,.77)
    if(spread>0){
      for(let k=1;k<3;k++){
        const e=enemies[k]
        foes[k].pose(t,dt,e.x*spread,z,-Math.sign(e.x)*.24,0,.94*(1-spread),.37,.82,1,.06+.94*spread)
      }
      enemies.forEach((e,i)=>vapor.sigil(e,i,spread))
    }
    const power=vapor.atom(age,z)
    illuminate(-.78*(1-spread),1.64,z+1.03,power,flash>.4?0xffeac7:violet)
  }
  function tunnelFlight(t,dt){
    const {age,players}=game
    const pulse=.58+.14*cos(age*7)
    aster.pose(t,dt,0,-6.65,.09*sin(t),0,pulse,.84-.36*pulse,.79)
    vapor.channel(aster,0,.68,pulse,true)
    for(const [i,p] of players.entries()){
      const actor=party[i]
      actor.pose(t,dt,p.x,p.z,PI,p.moving,p.catchFlash,.33,p.catchFlash)
      vapor.channel(actor,i,p.catchFlash,p.puff)
      const m=fx.marks[i]
      m.visible=true;m.position.set(p.x,.065,p.z)
    }
    vapor.tunnel(game,aster.lip)
    shot(0,10.7,12.75,0,.8,.05,49)
  }
  function contest(t,dt){
    const {stage,age,players,delay,boss}=game
    const draw=stage==='draw',taps=stage==='taps',inhale=stage==='inhale'
    const x=team?0:.81
    const pulse=taps?boss.puff:0
    const lift=draw?1-ease(age-delay,0,.45):inhale?ease(age,0,.4):taps?1-.44*pulse:stage==='ready'?.32:0
    const heat=draw&&age<delay||inhale?1:taps?.35+.65*pulse:0
    aster.pose(t,dt,x,0,-.28,0,pulse*.17,lift,heat)
    if(heat)illuminate(x,1.83,.51,.91+.19*sin(21*t))
    if(taps)vapor.channel(aster,0,0,pulse,true)
    party.forEach((a,i)=>{
      const p=players[i],side=i%2?1:-1,hold=draw&&!p.released||stage==='ready'&&p.held||inhale
      const up=taps?1-.44*p.puff:hold?1:.34
      a.pose(t,dt,team?flank(i,1.5):-.81,.23,-side*.42,0,taps?.17*p.puff:0,up,hold?.96:taps?.35+.65*p.puff:0)
      if(taps)vapor.channel(a,i,0,p.puff)
    })
    shot(.08,1.59,team?4.7+Math.min(1,extra)*2.1:3.96,0,1.39,0,42)
  }
  function bout(t,dt){
    const {age,stage,players,boss}=game
    if(stage==='gloves'){
      const reply=age>=4.8
      if(!reply){
        aster.box(t,dt,0,0,.04,game,-1)
        const reveal=ease(age,.52,1.72)-.77*ease(age,2.54,4.72)
        shot(.57-.19*age,1.71-.09*reveal,2.43+2.45*reveal,0,1.56-.56*reveal,0,38)
        illuminate(-.9,2.12,1.35,1.34,0xffc887)
      }else{
        party.forEach((a,i)=>a.box(t,dt,center(i)*1.4,0,0,game,i))
        const push=ease(age,5.84,6.8)
        shot(-.16+.19*push,1.55,4.84-1.52*push+extra*.96,0,.99+.41*push,0,39)
        illuminate(.45,2.16,1.3,1.1,0xffdcba)
      }
      return
    }
    const ko=stage==='knockout'?ease(age,.08,.72):0
    const impact=stage==='knockout'?1-ease(age,0,.32):0
    // A small turn keeps both fighters in front of Aster when he counters.
    const target=players[boss.target]
    const yaw=extra?Math.atan2(target.x,target.z)*.68:team?(boss.target?.24:-.24):0
    aster.box(t,dt,0,0,yaw,game,-1)
    party.forEach((a,i)=>{
      const p=players[i]
      a.box(t,dt,p.x,p.z,Math.atan2(-p.x,-p.z),game,i)
    })
    let count=0
    for(const [i,p] of players.entries()){
      const elapsed=.2-p.punch
      if(elapsed<.043||elapsed>=.2)continue
      const origin=contacts[i]
      if(elapsed-dt<.043)origin.copy(party[i].fists[p.hand===-1?0:1])
      const age=elapsed-.043
      for(let j=0;j<12;j++){
        const sign=p.hand,dx=sign*sin(13*j)*1.43,dz=-1.32+.95*cos(7*j)
        drop.position.set(origin.x+age*dx,origin.y+age*(.9+sin(11*j)*1.6-5*age),origin.z+age*dz)
        drop.scale.setScalar((1-age*5)*(.55+.25*(j%3)))
        drop.scale.y*=1.6
        drop.updateMatrix()
        drops.setMatrixAt(count++,drop.matrix)
      }
    }
    drops.count=count
    if(count){drops.visible=true;drops.instanceMatrix.needsUpdate=true}
    const bump=.036*impact*sin(t*81)
    if(team)shot(.15*sin(.67*t),2.41+bump+1.33*ko+extra*.5,3.54+.48*ko+extra*.3,0,1.41-.88*ko,.33-1.11*ko,41)
    else shot(2.85+1.37*ko,1.79+bump+.68*ko,1.31+.16*sin(.65*t),0,1.4-.64*ko,.43-1.1*ko,38+4*ko)
    illuminate(-.25,2.58,1.15,1.15+.42*boss.hit,0xffd4a9)
  }
  function stageScene(t,dt){
    const {stage,age,cue}=game
    const invention=['comets','bloom','eclipse'].indexOf(stage)
    const memory=invention>=0||stage==='college'||stage==='spark'
    const next=stage==='escape'||stage==='trail'||stage==='end'
    const art=memory||next?campus:hill
    hill.root.visible=campus.root.visible=false;art.show();art.update(t)
    for(const a of party)a.hide()
    for(const v of inventions)v.root.visible=false
    for(const a of foes)a.hide()
    for(const list of [fx.marks,fx.warn,fx.wards,fx.flares,fx.traces])for(const o of list)o.visible=false
    fx.diary.visible=memory;fx.portal.visible=stage==='escape';light.intensity=0
    visions.update(t,invention,cue?age/cue[1]:0)
    drops.visible=false
    vapor.begin(t)
    brutes.update(game,t,dt)
    if(stage==='plea'||stage==='terms'||stage==='betrayal'){
      const plea=stage==='plea',terms=stage==='terms',r=ease(age,0,3)
      aster.pose(t,dt,0,-1,.12,0,terms?0:plea?.64-.5*r:ease(age,2,5),terms?0:-1,terms?.85:0)
      if(plea)aster.body.rotation.x+=.43*(1-r)
      if(terms)illuminate(.45,1.67,-.35,.65)
      if(plea){
        party.forEach((a,i)=>a.pose(t,dt,flank(i,1.1),1.5,PI+(i%2?.3:-.3)))
        shot(-.35,1.49,4.7-2.8*r,0,1.26+.17*r,-1,36)
      }else shot(.98-.16*age,1.7,1.43-.07*age,0,1.48,-.93,34)
    }else if(stage==='college'){
      const walk=ease(age,0,3.7),reach=ease(age,3.2,4.8)
      aster.pose(t,dt,-3.5+3.2*walk,-1.7+1.37*walk,1.11-.52*walk,1-reach,0,0,.66,reach)
      illuminate(0,1.24,.15,.58)
      shot(1.6,1.24,7-4.4*walk,-1.6+1.5*walk,1.36,0,43)
    }else if(stage==='spark'){
      const lift=ease(age,0,1.6),heat=lift*(1-ease(age,3.6,5.1))
      aster.pose(t,dt,-.3,-.33,.59,0,0,lift,heat)
      illuminate(.1,1.75,.1,heat*1.14)
      shot(1.52-.27*age,1.74,1.55,-.13,1.63,-.12,32)
    }else if(invention>=0){
      aster.pose(t,dt,-1.36,.12,.9,0,.33+.17*sin(age*2),.1,.85)
      visions.root.position.set(.53,.38,0)
      illuminate(.52,2,.63,4,[0xffb24d,0x46fbff,0xd455ff][invention])
      shot(1.35-.46*age,1.68,6.5,0,2.12,0,51)
    }else if(stage==='escape'){
      const run=ease(age,.1,3.8),vanish=ease(age,3.2,4.3)
      aster.pose(t,dt,.1+sin(run*PI)*.64,1.1-5.6*run,PI,1)
      aster.root.scale.multiplyScalar(1-.99*vanish)
      fx.portal.scale.setScalar(1-.999*ease(age,3.9,4.8))
      fx.portal.rotation.z=t*2
      illuminate(.1,1,-4,6*(1-vanish),violet)
      party.forEach((a,i)=>a.pose(t,dt,flank(i,1.25),3.7,PI))
      shot(.25,2.14,7.1-.31*age,0,1,-3.3)
    }else if(next||['duelReady','duel','fallen','smoke'].includes(stage)){
      arena(t,dt,next,stage==='smoke')
    }else if(stage==='gloves'||stage.startsWith('boxing')||stage==='knockout')bout(t,dt)
    else if(stage==='split')split(t,dt)
    else if(stage==='tunnel')tunnelFlight(t,dt)
    else contest(t,dt)
    vapor.end()
  }
  function transition(){
    if(previous===game.stage)return ''
    previous=game.stage
    if(previous==='smoke')progress.complete(3)
    if(previous==='escape'||(!online&&previous==='trail'))return 'veil'
    if(previous==='end'){progress.complete(4);return 'complete'}
    return ''
  }
  // Catch-up can deliver several ticks and up to four identical sounds at
  // once. Keep one of each cue per draw, including each wizard's own cast.
  const effects=new Set()
  function onlineStep(inputs){
    if(inputs.some(a=>a?.skip))game.skip()
    game.step(1/30,inputs)
    for(const ev of game.events)effects.add(ev)
    game.events.length=0
    return transition()
  }
  // A shared shot keeps the timing cue and every dodge target visible.
  let lastWidth,lastHeight,lastFPS,lastKeyboard
  function draw(dt,inputs,_firstPerson,fps,warming=false){
    const keys=keyboard()
    if(online){
      dt=game.clock-lastDraw
      // Only speaking actors animate between ticks, driven by audio time.
      const {width,height}=renderer.domElement
      if(!dt&&!game.voice&&lastWidth===width&&lastHeight===height&&lastFPS===fps&&lastKeyboard===keys)return ''
      lastDraw=game.clock;lastWidth=width;lastHeight=height;lastFPS=fps;lastKeyboard=keys
    }else game.step(dt,inputs)
    if(!warming)voiceLine('Aster',game.voice)
    aster.speak(asterVoice())
    const sounds=online?effects:game.events
    for(const ev of sounds){
      if(ev.startsWith('cast'))sound('cast',ids[+ev.at(-1)])
      else sound(ev,3)
    }
    if(online)effects.clear()
    else game.events.length=0
    stageScene(game.clock,dt)
    renderer.info.reset();renderer.render(scene,camera)
    if(warming){lastWidth=0;return ''}
    const signal=game.round===0&&(game.stage==='ready'||game.stage==='draw')
    if(signal){
      aim.copy(aster.bowl)
      aim.y+=.094
      aim.project(camera)
      flame.x=(1+aim.x)*.5*innerWidth
      flame.y=(1-aim.y)*.5*innerHeight
    }
    emberHud(game,ids,keys,fps,signal?flame:null,onlineSeat,camera,party,roster)
    return online?'':transition()
  }
  return {trial:game,race:game,mouseAim,get stage(){return game.stage},get cinematic(){return !!game.cue||game.stage==='escape'||game.stage==='split'},
    controls(){
      const keys=action=>partyKey(keyboard(),!online&&party.length===2,action)
      if(['trail','escape'].includes(game.stage))return 'Move with '+keys('move')+'. Find all three echoes.'
      if(game.stage==='gloves'||game.stage.startsWith('boxing')||game.stage==='knockout')
        return 'Left punch · '+keys('punchLeft')+'. Right punch · '+keys('punchRight')+'. Beat Aster to '+punchGoal+' punches. All players contribute.'
      const cast=keys('primary')
      if(['duelReady','duel','fallen','smoke','split'].includes(game.stage))
        return 'Move with '+keys('move')+'. Aim with the mouse or right stick. Hold '+cast+' to charge and release to fire. Hold '+keys('special')+' on release to infuse a shot. Use '+keys('ward')+' for a ward while not charging. Either costs one token.'
      if(game.round===2)return 'Press '+cast+' to inhale. Use '+keys('steer')+' to stay inside the tunnel for '+tunnelGoal+' of 18 seconds.'
      if(game.round===1)return 'Tap '+cast+' as often as possible. Beat Aster’s 60 puffs in ten seconds.'
      return 'Hold '+cast+'. Release just after the flame on Aster’s pipe goes out. A quick release earns extra tokens.'
    },
    skip:game.skip,draw,onlineStep,dispose(){
      drops.removeFromParent();drops.geometry.dispose();drops.material.dispose();drops.dispose()
      stopVoice();brutes.dispose();vapor.dispose();foes.forEach(a=>a.dispose());party.forEach(a=>a.dispose());visions.dispose();inventions.forEach(v=>v.dispose());campus.dispose();hill.dispose()
    }}
}
