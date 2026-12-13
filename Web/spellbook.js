import * as T from 'three'
import heroes from './magic.json'
import {createWizard,createZombie} from './actors.js'
import {firstPersonGrips} from './grips.js'
import {firstPersonGrips as illustratedGrips} from './illustratedGrips.js'
import {createCastArt} from './castArt.js'
import {Film} from './film.js'
import {sound} from './audio.js'
import {bookStage} from './bookStage.js'
import {createBookEffects} from './bookEffects.js'

export const categories={
  Attack:'Deals damage to one or more enemies.',
  Defense:'Absorbs incoming damage.',
  Control:'Stops, stuns or moves enemies.',
  Healing:'Restores health to you or your allies.',
  Support:'Strengthens allies or weakens enemies.',
  Summon:'Calls a temporary ally to attack enemies.'
}
// A symbol for each casting gesture, shared by wizards of different schools.
const marks={
  bolt:'M14 2 4 14h7l-2 8 11-13h-8Z',
  burst:'m12 2 2 6 6-3-3 6 5 2-6 1 2 6-6-4-5 5 1-7-6-2 6-2-2-6 6 4Z',
  chain:'M10 8 8 6a3 3 0 0 0-4 4l5 5a3 3 0 0 0 4 0m1 1 2 2a3 3 0 0 0 4-4l-5-5a3 3 0 0 0-4 0m-3 1 8 4',
  cone:'M3 12 19 4q5 8 0 16Zm5 0 9-2m-9 2 9 2',
  drain:'M12 2Q5 11 5 15a7 7 0 0 0 14 0q0-4-7-13Zm-3 13q0 3 3 3m0-10v3',
  pierce:'M3 21 18 6m-2-2 5-1-1 5m-9 0 5 5M6 12l6 6',
  nova:'M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3M12 8l4 4-4 4-4-4Z',
  freeze:'M12 2v20m-9-5L21 7M3 7l18 10M9 4l3 3 3-3M9 20l3-3 3 3M4 11l3-2-1-4m14 6-3-2 1-4M4 13l3 2-1 4m14-6-3 2 1 4',
  ward:'M12 2Q8 5 4 5v6q0 6 8 11 8-5 8-11V5q-4 0-8-3Zm0 5 3 5-3 5-3-5Z',
  heal:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  storm:'M5 14a4 4 0 0 1 1-8q6-8 11 1 7 0 3 7m-7-5-5 7h4l-1 6 6-9h-5Z',
  repel:'M4 4q8 8 0 16m5-16q8 8 0 16m-1-8h12m-3-3 3 3-3 3',
  sentry:'M12 21V10M12 16Q2 16 2 6Q12 6 12 16ZM12 13Q12 3 22 3Q22 13 12 13Z',
  haste:'M3 7h10M2 12h6m-4 5h3m5-14 9 9-9 9 3-9Z',
  vortex:'M12 12c5-4 7 4 1 5C4 19 3 5 12 5s12 14 1 16M3 12A10 10 0 0 1 16 2',
  meteor:'M3 14Q4 10 21 3L14 18a6 6 0 1 1-11-4Zm2 2a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM3 9l5-4m10 14 3-6',
  curse:'M2 12Q12 0 22 12 12 24 2 12ZM12 8l3 4-3 4-3-4Zm0-6v3m0 14v3',
  sanctuary:'M3 17a9 9 0 0 1 18 0M2 19h20m-10-7v5m-3-3h6M12 2v3'
}
const svg=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
const eye=svg('M2 12Q12-2 22 12 12 26 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z')
const replay=svg('M4 10a8 8 0 1 1 1 7M4 4v6h6')
export function bookMarkup(){
  return `<section class="codex">
    <div class="pages">
      <div class="book-route"><button data-action="back">‹ &nbsp; Guides</button><i></i></div>
      <h2></h2>
      <div class="schools">${heroes.map((h,i)=>`<button data-action="guide-hero${i}" style="--tint:${h.color}">${h.name}</button>`).join('')}</div>
      <div class="spell-head"><span>Spell</span><span>Category</span><span>Mana</span><span>Cooldown</span></div>
      <div class="spells"></div>
      <div class="book-note">✓ Learned in Adventure <span>◆ Chest spells cost 400 shards</span></div>
    </div>
    <section class="theatre" aria-label="Spell preview">
      <canvas id="book-scene" aria-label="Animated wizard"></canvas>
      <div class="book-targets" aria-hidden="true"></div>
      <div class="book-top"><div class="book-tally"><output class="book-result" aria-live="polite"></output><div class="book-seeds"></div></div><button data-action="book-view">${eye}<span></span></button></div>
      <div class="book-caption"><div aria-live="polite"><h3></h3><p></p><div class="book-kind"><b class="book-category"></b><span></span></div></div>
        <button data-action="book-replay">${replay} Replay</button>
      </div>
    </section>
  </section>`
}

export function openBook(el,module,careers,illustrated,waitImages){
  // Give previews their own WASM memory. Even rare, unlearned spells use
  // the actual charge, release, wrist animation and recovery from combat.
  const sim=new WebAssembly.Instance(module).exports
  const find=s=>el.querySelector(s)
  const canvas=find('#book-scene')
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.07,190)
  scene.add(camera)
  const film=renderer.extensions.has('EXT_color_buffer_float')?new Film(renderer,camera):null
  const stage=bookStage(scene),casting=createCastArt(scene),effects=createBookEffects(scene)
  const origin=new T.Vector3(),focus=new T.Vector3(),target=new T.Vector3(0,1.3,-5)
  const result=find('.book-result'),seeds=find('.book-seeds'),projected=new T.Vector3()
  let lastResult='',restored=false
  const pack=Array.from({length:5},(_,i)=>{
    const z=createZombie(0,i)
    scene.add(z.root)
    const meter=document.createElement('div')
    meter.className='target-hp'
    meter.innerHTML='<i></i><b></b>'
    find('.book-targets').append(meter)
    return {z,meter,death:0,trail:1}
  })
  function drawTargets(dt){
    const ammo=frame[8180]
    const count=ammo?ammo+' seeds left':''
    if(seeds.textContent!==count)seeds.textContent=count
    const reset=!!frame[8190]
    if(reset&&!restored)effects.reset()
    restored=reset
    const hit=frame[8188],down=frame[8189]
    const summary=reset?'Targets restored':hit?hit+' / 5 hit  ·  '+down+' defeated':''
    if(lastResult!==summary){
      result.textContent=lastResult=summary
      result.classList.toggle('restored',reset)
    }
    const smooth=T.MathUtils.smoothstep
    for(let j=0;j<pack.length;j++){
      const unit=pack[j],{z,meter}=unit,i=96+j*16,x=frame[i],depth=frame[i+1]-8
      const hp=frame[i+4]/frame[i+5],dead=hp<=0
      const t=unit.death=dead?unit.death+dt:0
      const fall=smooth(t,.04,.54),sink=smooth(t,.85,1.42)
      const y=effects.immersion(x,depth)
      z.root.visible=sink<1
      if(z.root.visible){
        const stagger=dead?Math.max(0,.14-t):frame[i+9]
        z.root.position.set(x,.19*fall-.68*sink-y,depth)
        z.root.rotation.set(-stagger*.65-1.51*fall,Math.atan2(-x,-depth),y*.48+(j%2?1:-1)*fall*.28,'YXZ')
        z.status(frame[i+10],frame[i+11],stagger)
        z.update(time,dead||frame[i+10]>0?0:dt,0,0)
      }
      meter.hidden=t>.92
      if(meter.hidden)continue
      projected.set(x,1.99-y-.72*fall,depth).project(camera)
      meter.style.left=(50+50*projected.x)+'%'
      meter.style.top=(50-50*projected.y)+'%'
      unit.trail=Math.max(hp,unit.trail-dt*1.32)
      meter.firstChild.style.transform='scaleX('+unit.trail+')'
      meter.lastChild.style.transform='scaleX('+hp+')'
      meter.classList.toggle('down',dead)
      meter.classList.toggle('marked',frame[i+11]>0)
      meter.classList.toggle('fresh',reset)
    }
  }
  let hero,slot,wizard,hands,frame,first=false,time=0,release=-1,loading=false,revision=0
  let width=0,height=0,playSound=false
  function select(id){
    const h=heroes[id],career=careers[id],level=sim.levelForXP(career.xp)
    hero=id
    if(wizard){wizard.root.removeFromParent();wizard.dispose()}
    if(hands){hands.root.removeFromParent();hands.dispose();hands=null}
    wizard=createWizard(id);wizard.root.rotation.y=Math.PI;scene.add(wizard.root)
    el.style.setProperty('--school',h.color)
    find('h2').textContent=h.name+'’s Spellbook'
    el.querySelectorAll('.schools button').forEach((b,i)=>b.setAttribute('aria-pressed',i===id))
    find('.spells').innerHTML=h.spells.map((s,i)=>{
      const learned=i<3||i<7&&level>=2*(i-2)||career.chest&(1<<i)
      const source=i<3?'Starter':i<7?'Level '+2*(i-2):'Chest only'
      return `<button data-action="book-cast${i}" class="spell-entry">
        <span class="book-seal">${svg(marks[s.kind])}</span>
        <span class="spell-title">${s.name}<small>${learned?'✓ ':''}${source}</small></span>
        <span class="book-category" data-kind="${s.category}">${s.category}</span><span>${sim.spellManaCost(i)}</span><span>${s.cooldown}s</span>
      </button>`
    }).join('')
    find('.spells').children[slot??0].scrollIntoView({block:'nearest'})
    view(first)
  }
  function view(value){
    first=value
    if(first&&!hands){
      hands=(illustrated?illustratedGrips:firstPersonGrips)(hero,0)
      camera.add(hands.root)
    }
    if(hands)hands.root.visible=first
    wizard.root.visible=!first
    find('.book-top span').textContent='Switch to '+(first?'third':'first')+' person'
    canvas.dataset.view=first?'first':'third'
    width=0
    cast(slot??0,false)
  }
  function cast(index,audible=true){
    slot=index
    const spell=heroes[hero].spells[slot]
    el.querySelectorAll('.spells button').forEach((b,i)=>b.setAttribute('aria-pressed',i===slot))
    find('.book-kind b').textContent=spell.category
    find('.book-kind b').dataset.kind=spell.category
    find('.book-kind span').textContent=categories[spell.category]
    find('h3').textContent=spell.name
    find('.book-caption p').textContent=spell.description
    effects.reset()
    release=-1;playSound=audible
    canvas.dataset.cast='gather'
    for(const unit of pack){unit.death=0;unit.trail=1}
    restored=false
    frame=new Float32Array(sim.memory.buffer,sim.trainingRoom(hero,slot),8192)
    sim.advance(.001)
    const token=++revision
    loading=true
    waitImages().then(()=>{if(token===revision)loading=false})
  }
  function update(dt){
    if(loading)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(w!==width||h!==height){
      width=w;height=h
      const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt(1750000/(w*h)))
      renderer.setDrawingBufferSize(w,h,ratio)
      film?.size(canvas.width,canvas.height)
      camera.aspect=w/h
      camera.fov=first?69:57
      camera.updateProjectionMatrix()
    }
    time+=dt
    const spell=heroes[hero].spells[slot]
    const before=frame[28]
    // Stretch the fast combat gestures so a single click is easy to study.
    if(release<0||time-release<10||frame[8180]>0)sim.advance(dt*(before===1?(slot===0?.32:.58):before===2&&slot===0?.4:1))
    else frame[12]=0
    const state=frame[28],phase=frame[29]
    if(state!==before)canvas.dataset.cast=state===2?'release':'idle'
    if(state===2&&before===1){
      release=time
      if(playSound)sound('cast',hero,.4,spell.kind)
    }
    target.set(frame[96],1.22,frame[97]-8)
    if(first){
      camera.position.set(0,1.64,0);camera.lookAt(0,1.15,-4.4)
      frame[1846]=1
      hands.update(camera,time,0,false,frame)
    }else{
      const zoom=Math.max(1,.94/camera.aspect)
      // Look over the sentry so the group and the swivel stay visible together.
      if(spell.kind==='sentry'){
        camera.position.set(-4.5*zoom,4.95,3.22*zoom)
        camera.lookAt(0,1.04,-3.14)
      }else{
        camera.position.set(1.72*zoom,3.32,3.55*zoom)
        camera.lookAt(0,1.05,-2.7)
      }
      wizard.castPose(spell.kind,state,phase,slot)
      wizard.update(time,dt,0,Math.min(1,frame[40]*3),0,0)
    }
    camera.updateMatrixWorld()
    drawTargets(dt)
    const caster=first?hands:wizard
    caster.tip.getWorldPosition(origin);caster.focusAnchor.getWorldPosition(focus)
    const pose={time,dt,stage:state,phase,kind:spell.kind,hero,slot,origin,focus,target,firstPerson:first,height:canvas.height,position:wizard.root.position}
    stage.update(time);casting.update(pose);effects.update(pose,frame)
    if(film)film.draw(scene,0);else renderer.render(scene,camera)
  }
  function dispose(){
    revision++
    for(const {z} of pack)z.dispose()
    wizard.dispose();hands?.dispose();casting.dispose();effects.dispose?.();stage.dispose()
    renderer.dispose();renderer.forceContextLoss()
  }
  select(0)
  return {update,dispose,select,cast,toggle:()=>view(!first),replay:()=>cast(slot)}
}
