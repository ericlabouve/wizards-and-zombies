import * as T from 'three'
import {createWizard} from './actors.js'
import {orreryDescent} from './orreryDescent.js'
import {strandFall} from './strandFall.js'
import {returnEclipse} from './returnEclipse.js'
import {secondToll} from './secondToll.js'
import {createHealedWorld} from './healedWorld.js'
import {sound} from './audio.js'

// One lens, even in split screen. The simulation owns the clock. Keep the
// players in network order so every viewer sees the same falling formation.
export function orreryFilm(ids,lite,scene){
  const world=new T.Scene(),lens=new T.PerspectiveCamera(56,1,.07,190)
  world.background=new T.Color(0x03090b)
  const track=orreryDescent(world,lite),spread=new T.Vector3()
  const impact=strandFall(world,lite,scene)
  const eclipse=returnEclipse(world,lite,scene)
  const party=ids.map(id=>{
    const wizard=createWizard(id)
    world.add(wizard.root)
    return wizard
  })
  let last=0,progress=-1,visions,healed
  return {
    prepare:renderer=>renderer.compileAsync(world,lens),
    warmEnding(renderer,returned){
      if(returned&&!healed){
        healed=createHealedWorld(renderer,lite)
        healed.prepare().catch(()=>{})
      }else if(!returned&&!visions)visions=secondToll(lite)
    },
    draw(renderer,film,d,dt,aspect){
      const which=d[3413],raw=d[3414],sec=20*raw
      if(which===5){
        if(last!==which){sound('orreryDescent',which);last=which}
        healed??=createHealedWorld(renderer,lite)
        healed.draw(d,dt)
        return
      }
      // Let the keeper call the seven images into the broken wheel.
      if(which===4&&sec>=2&&sec<16){
        visions??=secondToll(lite)
        visions.draw(renderer,sec,aspect,dt)
        return
      }
      if(visions&&sec>=16){visions.dispose();visions=null}
      const t=which!==4?raw:sec<2?sec*.13:.26+.74*(sec-16)/4
      if(last!==which||t<progress-.25){
        progress=-1;last=which
      }
      if(progress<0)sound('orreryDescent',which)
      if(progress<.92&&t>=.92)sound('courtLand',which)
      progress=t;lens.aspect=aspect
      // The deck and waves run backwards from the shared crossing clock.
      // Between them the party flies through its own shadow.
      const rewind=which===4
      const shot=rewind?(t<.26?3:t<.74?4:1):which
      const time=!rewind?t:shot===3?.918-.77*t/.26:shot===4?(t-.26)/.48:.58*(1-t)/.26
      impact.root.visible=shot===3
      eclipse.root.visible=shot===4
      lens.up.set(0,1,0)
      const model=track(shot<3?shot:0,time,lens,time*5.2)
      if(shot===3)impact.move(time,lens,party,dt)
      else if(shot===4)eclipse.move(time,lens,party,dt)
      else for(let i=0;i<party.length;i++){
        const wizard=party[i],root=wizard.root
        const plunge=shot===2?1:T.MathUtils.smoothstep(time,.18+i*.017,.41+i*.02)
        const reach=.37+Math.sin(time*8+i)*.125
        wizard.update(time*5.2+i*.413,dt,0,reach*plunge,1,.56*plunge)
        root.position.set(model.x,model.y,model.z)
        if(i){
          const side=[0,2.7,.35,3.96][i]*Math.min(1,lens.aspect*.74)
          const rise=plunge*[0,-.36,1.55,.83][i]
          spread.set(side,rise,-i*1.07).applyQuaternion(lens.quaternion)
          root.position.add(spread)
        }
        root.rotation.set(model.pitch+.21*Math.sin(i*3.1+8*time)*plunge,
          model.yaw-i*.18,model.roll+Math.sin(i*2.4+time*5)*.22*plunge,'YXZ')
      }
      if(film)film.draw(world,4,lens)
      else renderer.render(world,lens)
    },
    dispose(){
      visions?.dispose();healed?.dispose()
      for(const actor of party){actor.root.removeFromParent();actor.dispose()}
      track.dispose?.()
      world.traverse(o=>{
        o.geometry?.dispose()
        if(o.isInstancedMesh)o.dispose()
        if(o.material)for(const m of [o.material].flat())m.dispose()
      })
      world.clear()
    }
  }
}
