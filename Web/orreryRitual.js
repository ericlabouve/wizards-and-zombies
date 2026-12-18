import * as T from 'three'
import {courtHeight} from './orreryHeight.js'
import {syzygy} from './syzygyRites.js'

const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const {PI,sin}=Math

// The twins occupy separate discs on one orbit. When they align they
// leave a dark sun, the centre of the Astronomer's six-handed clock.
export function orreryRitual(scene,lite){
  const group=new T.Group()
  group.name='The last conjunction'
  group.visible=false
  group.userData.levelOnSlope=true
  scene.add(group)
  const {sun,moon,shutters,ash,phase}=syzygy(group,lite)
  const crown=courtHeight(0,-16)

  return d=>{
    const state=d[1850],stage=d[1990],p=T.MathUtils.clamp(d[1857],0,1)
    const arrival=state===12
    const pair=arrival&&stage===4
    const toll=state===11&&stage===4
    const death=state===7&&stage===5
    group.visible=pair||toll||death||(arrival&&stage===5)
    if(!group.visible)return
    const x=arrival||death?d[1851]:0,z=arrival||death?d[1852]:-16
    const base=death?courtHeight(x,z):crown
    const y=base+(arrival?d[1993]:0),size=d[1992]||1
    const sec=arrival?2.15+3*p:toll?2.15*p:2.1*p
    // phase contains progress, time in seconds, shot index and opacity.
    // Shot 0 is the descent. Shot 2 cuts straight into it at 2.15 s.
    phase.set(p,sec,pair?1:toll?2:death?3:0,0)
    moon.visible=false
    if(pair){
      const turn=smooth(p,0,.64),merge=smooth(p,.704,.966)
      const drift=(1-merge)*sin(PI*turn)
      const show=smooth(p,0,.093)*(1-smooth(p,.771,.984))
      const radius=(2.72+1.186*(1-turn)+.431*drift)*size
      // The twins emerge on opposite sides of a slanting ecliptic.
      const rise=1.46*(1-turn)+.34
      sun.place(x-size*(2.25+1.73*(1-turn))*(1-merge),y+size*(2.45+rise-.51*drift),z,radius*.776,show)
      moon.place(x+size*(3.30+1.56*(1-turn))*(1-merge),y+size*(3.72+rise+.481*drift-merge),z,
        radius*(.588+.067*merge),show*(1-smooth(p,.721,.904)))
      phase.w=show
    }else if(toll){
      const take=smooth(p,.07,.928)
      phase.w=smooth(p,0,.251)
      // Match the disc projected by realmScenes on the very next frame.
      // The 3.532 m rise and 3.443 m radius give the same screen centre
      // and apparent size whether looking down at the seal or up at the sky.
      sun.place(x,y+.389+3.143*take*take,z,.36+3.083*take+.643*sin(PI*take),phase.w)
    }else if(death){
      const close=smooth(p,.441,.976)
      phase.w=smooth(p,.01,.26)*(1-smooth(p,.79,1))
      sun.place(x,y+(2.36+.43*sin(p*PI))*size,z,(1.31+.41*sin(p*PI)-1.19*close)*size,phase.w)
    }else{
      const reach=smooth(p,0,.48),prayer=smooth(p,.338,.923)
      const radius=(2.57-.788*reach-.624*prayer+.211*sin(p*PI))*size
      phase.w=1-smooth(p,.733,.992)
      sun.place(x,y+(3.312-.384*prayer)*size,z,radius,phase.w)
    }
    shutters.visible=!pair&&phase.w>.001&&(death||toll||p<.924)
    ash.visible=phase.w>.001
  }
}
