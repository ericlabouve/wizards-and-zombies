import * as T from 'three'
import {consoleView,worldScale} from './graphics.js'
import heroes from './magic.json'
import {createWizard,createZombie} from './actors.js'
import {firstPersonGrips} from './grips.js'
import {firstPersonGrips as illustratedGrips} from './illustratedGrips.js'
import {createCastArt} from './castArt.js'
import {invokeCreation,firstCreation} from '../Server/creation.mjs'
import {timingText,totalTime} from './spellTiming.mjs'
import {spellDetails} from './spellDetails.mjs'
import {spellAtLevel} from '../Server/power.mjs'
import {poseSummoner,summoningHands,summonTrails} from './summonGesture.js'
import {divineArt,ascension} from './godArt.js'
import {artBounds} from './createdArt.js'
import {workshop} from './workshop.js'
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

// Fit a large summon once at release, keeping the same composition throughout
// its animation. Leave room for the result and caption over the canvas.
function wideShot(bounds,aspect){
  if(!bounds)return
  const {min,max}=bounds
  const width=max.x-min.x,top=Math.max(2,max.y)
  if(width<=4.5*Math.max(.84,aspect)&&top<=3.6)return
  const tan=Math.tan(T.MathUtils.degToRad(57/2))
  const depth=Math.max(0,max.z)
  const distance=Math.max(width/(1.84*aspect),top/1.32)/tan+depth*.28
  const x=(min.x+max.x)/2,y=.28*top
  return {x,y,z:Math.min(27,Math.max(4.3,distance))}
}
export function bookMarkup(){
  return `<section class="codex">
    <div class="pages">
      <div class="book-route"><button data-action="back">‹ &nbsp; Guides</button><i></i></div>
      <h2></h2>
      <div class="schools">${heroes.map((h,i)=>`<button data-action="guide-hero${i}" style="--tint:${h.color}">${h.name}</button>`).join('')}</div>
      <div class="spell-head"><span>Spell</span><span>Category</span><span>Mana</span><span>Cooldown</span></div>
      <div class="spells"></div>
      <button class="lab-open" data-action="book-lab">✧ God Mode</button>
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

export function openBook(el,module,careers,illustrated,waitImages,god){
  // Give previews their own WASM memory. Even rare, unlearned spells use
  // the actual charge, release, wrist animation and recovery from combat.
  const sim=new WebAssembly.Instance(module).exports
  const find=s=>el.querySelector(s)
  const canvas=find('#book-scene')
  const renderer=new T.WebGLRenderer({canvas,antialias:!consoleView,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
  renderer.shadowMap.enabled=!consoleView;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.07,190)
  scene.add(camera)
  const film=!consoleView&&renderer.extensions.has('EXT_color_buffer_float')?new Film(renderer,camera):null
  const stage=bookStage(scene),casting=createCastArt(scene),effects=createBookEffects(scene)
  const origin=new T.Vector3(),focus=new T.Vector3(),target=new T.Vector3(0,1.3,-5)
  const result=find('.book-result'),seeds=find('.book-seeds'),projected=new T.Vector3()
  let lastResult='',restored=false,damageDealt=0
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
    const summonsActive=custom?(frame[3500]?1:0)+frame[8192]:0
    const count=ammo?ammo+' seeds left':summonsActive>1?summonsActive+' summons active':''
    if(seeds.textContent!==count)seeds.textContent=count
    const reset=!!frame[8190]
    if(reset&&!restored)effects.reset()
    restored=reset
    const hit=frame[8188],down=frame[8189]
    let lost=0
    if(custom&&hit&&!reset){
      for(let i=96;i<96+5*16;i+=16)lost+=Math.max(0,frame[i+5]-Math.max(0,frame[i+4]))
    }
    damageDealt=Math.max(damageDealt,lost)
    const summary=reset?'Targets restored':hit?hit+' / 5 hit  ·  '+down+' defeated'+(damageDealt?' · '+Number(damageDealt.toFixed(1))+' HP lost':''):''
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
  let lab,choice,custom=false,light,lift=0,chant=0
  const impact=document.createElement('div')
  impact.className='lab-impact'
  find('.book-kind').after(impact)
  const frameSize=8193+17*252
  const designs=new Map(),summons=new T.Group(),blank=new Float32Array(frameSize)
  scene.add(summons)
  summons.position.z=-8
  const trails=summonTrails(summons,()=>0)
  const divine=divineArt(summons,()=>0,designs,sound)
  const viewButton=find('.book-top button')
  const replayButton=find('[data-action="book-replay"]')
  function playground(open){
    if(open){
      lab=workshop(el,god,preview)
    }else{
      lab.dispose()
      lab=choice=null
      light?.dispose()
      light=null
      lift=chant=wizard.root.position.y=0
      impact.replaceChildren()
      viewButton.hidden=false
      custom=false
      width=0
      divine(blank,[])
      designs.clear()
      replayButton.hidden=false
      replayButton.lastChild.textContent=' Replay'
      find('.book-kind').hidden=false
      cast(slot,false)
    }
  }
  function preview(entry,play,level=choice?.level??19){
    const resolved=entry&&spellAtLevel(entry.cast,level)
    const orbit=resolved?.program.reduce((r,[op,,,radius])=>op==='orbit'?Math.max(r,radius):r,0)||0
    choice={entry,level,orbit}
    width=0
    custom=true
    divine(blank,[])
    designs.clear()
    replayButton.hidden=!entry
    replayButton.lastChild.textContent=' Cast spell'
    find('h3').textContent=entry?.cast.name||'Training ground'
    find('.book-caption p').textContent=entry?.transcript?'“'+entry.transcript+'”':
      entry?.brief||(entry?'':'Select a saved spell to test it against the undead.')
    find('.book-kind').hidden=!entry
    impact.replaceChildren()
    if(entry){
      const {categories,damage,hits,lines}=spellDetails(resolved)
      const badge=find('.book-kind b')
      badge.textContent=categories.join(' · ')
      badge.dataset.kind=categories[0]
      find('.book-kind span').textContent=resolved.duration+'s active · '+resolved.cost+' mana · No cooldown'
      const summary=document.createElement('strong')
      const breakdown=document.createElement('div')
      summary.textContent=hits?'Base damage · '+damage+' per enemy'+(hits>1?' if all '+hits+' hits land':''):''
      breakdown.textContent=lines.join('  •  ')
      impact.append(summary,breakdown)
      if(entry.timing){
        const log=document.createElement('details')
        const title=document.createElement('summary')
        title.textContent='Created in '+totalTime(entry.timing)+' · Stage times'
        log.append(title,timingText(entry.timing))
        impact.append(log)
      }
      if(entry.revision||(entry.transcript&&entry.brief)||entry.references?.length){
        const design=document.createElement('details')
        const title=document.createElement('summary')
        title.textContent=entry.revision?'Latest edit and spell design':'Spell design'
        design.append(title)
        if(entry.revision){
          const edit=document.createElement('div')
          edit.textContent='“'+entry.revision+'”'
          design.append(edit)
        }
        if(entry.transcript&&entry.brief)design.append(entry.brief)
        if(entry.references?.length){
          const sources=document.createElement('div')
          sources.className='lab-sources'
          sources.append('Images sent to the artist')
          for(const {concept,url} of entry.references){
            const link=document.createElement('a')
            link.textContent=concept+' ↗'
            link.href=url
            link.target='_blank'
            link.rel='noopener noreferrer'
            sources.append(link)
          }
          design.append(sources)
        }
        impact.append(design)
      }
      impact.scrollTop=0
    }
    reset(-1,false)
    if(entry&&play){
      designs.set(firstCreation,entry.cast)
      invokeCreation(sim,0,firstCreation,entry.cast,0,level)
      sim.advance(.001)
      if(!first&&frame[3500]){
        const bounds=artBounds(resolved)
        if(bounds){
          const yaw=Math.atan2(frame[3503],frame[3504])
          bounds.applyMatrix4(new T.Matrix4().makeRotationY(yaw))
          choice.bounds=bounds.translate(new T.Vector3(frame[3501],0,frame[3502]+summons.position.z))
        }
      }
      canvas.dataset.cast='release'
      sound('cast',hero,.4,'summon')
    }else canvas.dataset.cast='idle'
  }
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
    if(custom)preview(choice.entry,!!(frame[3500]||frame[8192]))
    else cast(slot??0,false)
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
    reset(index,audible)
  }
  function reset(index,audible){
    effects.reset()
    release=-1;playSound=audible
    canvas.dataset.cast='gather'
    for(const unit of pack){unit.death=0;unit.trail=1}
    restored=false
    damageDealt=0
    frame=new Float32Array(sim.memory.buffer,sim.trainingRoom(hero,index),frameSize)
    sim.advance(.001)
    const token=++revision
    loading=true
    waitImages().then(()=>{if(token===revision)loading=false})
  }
  function update(dt){
    if(loading)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    // Show the full character while speaking, then restore the chosen view.
    const recording=!!lab?.dictating
    lift=T.MathUtils.clamp(lift+(recording?1:-1)*dt*3,0,1)
    chant=lift?chant+dt:0
    const closeUp=first&&!lift
    wizard.root.visible=!closeUp
    if(hands)hands.root.visible=closeUp
    wizard.root.position.y=0
    if(lift&&!light)light=ascension(scene)
    if(viewButton.hidden!==!!lift)viewButton.hidden=!!lift
    if(w!==width||h!==height||camera.userData.closeUp!==closeUp){
      camera.userData.closeUp=closeUp
      width=w;height=h
      const ratio=worldScale(w,h,1750000,1,1.65)
      renderer.setDrawingBufferSize(w,h,ratio)
      film?.size(canvas.width,canvas.height)
      camera.aspect=w/h
      camera.fov=closeUp?(custom?78:69):57
      const shot=custom&&!closeUp&&wideShot(choice.bounds,camera.aspect)
      if(custom)choice.shot=shot
      // Exclude the foreground arch when backing out of the observatory.
      camera.near=shot?Math.max(.07,shot.z-1.9):.07
      camera.updateProjectionMatrix()
    }
    time+=dt
    const spell=heroes[hero].spells[slot]
    const before=frame[28]
    // Stretch the fast combat gestures so a single click is easy to study.
    if(release<0||time-release<10||frame[8180]>0)sim.advance(dt*(before===1?(slot===0?.32:.58):before===2&&slot===0?.4:1))
    else frame[12]=0
    const state=frame[28],phase=frame[29]
    if(custom)canvas.dataset.cast=frame[3500]||frame[8192]?'release':'idle'
    else if(state!==before)canvas.dataset.cast=state===2?'release':'idle'
    if(state===2&&before===1){
      release=time
      if(playSound)sound('cast',hero,.4,spell.kind)
    }
    target.set(frame[96],1.22,frame[97]-8)
    if(closeUp){
      camera.position.set(0,1.64,0);camera.lookAt(0,1.15,-4.4)
      frame[1846]=1
      hands.update(camera,time,0,false,custom?summoningHands(frame,frame,0):frame)
    }else{
      const zoom=Math.max(1,.94/camera.aspect)
      // Look over the sentry so the group and the swivel stay visible together.
      if(custom){
        // Frame the orbit without swinging the camera after a fast companion.
        const extra=Math.max(lift*1.6,Math.min(6,choice.orbit*1.25))
        camera.position.set(1.35*zoom,3.6+extra*.48,(4.3+extra)*zoom)
        camera.lookAt(0,1.3+.35*lift,-2.55+extra*.35+lift)
        if(choice.shot){
          const {x,y,z}=choice.shot
          camera.position.set(x,y+2.1,Math.max(z,camera.position.z))
          camera.lookAt(x,y,-2.35)
        }
      }else if(spell.kind==='sentry'){
        camera.position.set(-4.5*zoom,4.95,3.22*zoom)
        camera.lookAt(0,1.04,-3.14)
      }else{
        camera.position.set(1.72*zoom,3.32,3.55*zoom)
        camera.lookAt(0,1.05,-2.7)
      }
      wizard.castPose(spell.kind,state,phase,slot)
      if(custom)poseSummoner(wizard,frame,0)
      wizard.update(time,dt,0,Math.min(1,frame[40]*3),0,0)
    }
    light?.update(wizard,chant,lift)
    camera.updateMatrixWorld()
    drawTargets(dt)
    const caster=closeUp?hands:wizard
    caster.tip.getWorldPosition(origin);caster.focusAnchor.getWorldPosition(focus)
    const pose={time,dt,stage:state,phase,kind:spell.kind,hero,slot,origin,focus,target,firstPerson:closeUp,height:canvas.height,position:wizard.root.position}
    stage.update(time);casting.update(pose);effects.update(pose,frame)
    trails.show(custom?frame:blank,0,caster,closeUp)
    if(custom)divine(frame,[])
    if(film)film.draw(scene,0);else renderer.render(scene,camera)
  }
  function dispose(){
    revision++
    lab?.dispose()
    light?.dispose()
    trails.dispose()
    divine(blank,[])
    for(const {z} of pack)z.dispose()
    wizard.dispose();hands?.dispose();casting.dispose();effects.dispose?.();stage.dispose()
    renderer.dispose();renderer.forceContextLoss()
  }
  select(0)
  return {update,dispose,select,cast,playground,get lab(){return lab},toggle:()=>view(!first),
    replay:()=>custom?preview(choice.entry,true):cast(slot)}
}
