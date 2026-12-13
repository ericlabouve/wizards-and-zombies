import {Vector2,Vector4} from 'three'
import {renderFeatures} from './wizardSkin.js'

// Front-scan landmarks in atlas pixels. The playable wizards share a program.
const landmarks=[
  [247.0,82.6,270.5,82.1], [243.0,51.4,266.3,51.6],
  [244.0,73.4,267.3,73.1], [245.0,54.0,268.2,53.7], [244.2,45.6,266.5,45.5]
]

export function lightWizardFace(surface,id,height){
  const prepare=surface.onBeforeCompile,key=surface.customProgramCacheKey(),portrait=surface.map
  const eyes={value:new Vector4(...landmarks[id])},blink={value:0,speech:{value:0},expression:{value:new Vector2()},gaze:{value:new Vector2()}}
  surface.onBeforeCompile=shader=>{
    prepare(shader)
    // Aster borrows Orren's skeleton, but uses his own portrait landmarks.
    if(id!==4 && surface.map!==portrait)return
    renderFeatures(shader,id,eyes,blink,height)
  }
  surface.customProgramCacheKey=()=>key+(id===4?'-aster-sculpt':surface.map===portrait?'-modeled-face':'-alternate-portrait')
  return (time,cast=0,speech=0)=>{
    blink.speech.value=speech
    const t=time+id*1.19
    const glance=.5+.5*Math.tanh(9*Math.sin(t*1.29))
    const focus=Math.min(1,cast)
    blink.gaze.value.set((.32*Math.sin(t*.94)+.63*(glance-.5))*(1-focus),.13*Math.cos(t*.87)-.13*focus)
    blink.expression.value.set(focus,Math.sin(t*1.71)*.38+.62*Math.sin(t*.94))
    if(id===4){
      blink.expression.value.x=.37+.63*focus
      blink.expression.value.y+=speech*.87
      blink.gaze.value.x*=.72
    }
    // Three uneven intervals prevent a party from blinking in unison.
    const cycle=(time+id*2.71)%18.3
    const elapsed=cycle>=12.4?cycle-12.4:cycle>=5.1?cycle-5.1:cycle
    let closed=elapsed<.095?elapsed/.095:Math.max(0,1-(elapsed-.095)/.13)
    blink.value=closed*closed*(3-2*closed)
  }
}
