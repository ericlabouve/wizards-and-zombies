// All Edge browsers use the Xbox budget, including consoles reporting Windows.
// A connected Xbox controller alone should never change Chrome's graphics.
function xboxGraphics(){
  if(typeof window==='undefined')return false
  const edge=/\bEdg(?:e|A|iOS)?\//i.test(navigator.userAgent)||
    navigator.userAgentData?.brands?.some(({brand})=>brand==='Microsoft Edge')
  if(edge||/\bXbox/i.test(navigator.userAgent)){
    // Old bookmarks still work. Normalize without another request or a reload.
    if(location.pathname==='/xbox'){
      try{window.history.replaceState(window.history.state,'','/'+location.hash)}catch{}
    }
    return true
  }
  return location.pathname==='/xbox'||location.hash==='#xbox'
}
export const consoleView=xboxGraphics()

// Some drivers reject the requested framebuffer attributes but accept the
// browser defaults. Pass that working context directly to Three.
export async function arenaGraphics(canvas){
  if(!consoleView)return {canvas,antialias:true,powerPreference:'high-performance'}
  const options={alpha:false,antialias:false,depth:true,stencil:false}
  let context=canvas.getContext('webgl2',options)
  if(!context){
    await new Promise(requestAnimationFrame)
    context=canvas.getContext('webgl2')
  }
  if(!context)throw Error('WebGL 2 unavailable')
  return {canvas,context}
}

export function worldScale(w,h,limit,scale=1,dpr=1.6){
  if(consoleView){
    // Apply the budget on the first frame, before frame timings exist.
    return Math.min(devicePixelRatio,1,960/w,540/h)*Math.min(1,scale)
  }
  return Math.min(devicePixelRatio,dpr,Math.sqrt(limit/(w*h)))*scale
}
