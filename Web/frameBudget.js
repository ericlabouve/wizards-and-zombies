// Ignore isolated stalls when selecting render size. Two busy windows reduce
// pixel load; recovery waits for continuous headroom before reallocating the
// color, depth and bloom targets. A menu or scene transition starts a new sample.
export function createFrameBudget(){
  let seconds=0,frames=0,missed=0,busy=0,headroom=0
  function reset(){
    seconds=frames=missed=busy=headroom=0
  }
  function sample(elapsed,scale,gpuTime=0){
    if(elapsed<=0||elapsed>.24)return null
    seconds+=elapsed;frames++
    if(elapsed>.0215)missed++
    if(seconds<1.05)return null
    const fps=frames/seconds,missRate=missed/frames
    seconds=frames=missed=0
    let next=scale
    if(scale>1&&(gpuTime>15.1||fps<56&&missRate>.075)){
      // Give up supersampling first when the fight becomes more expensive.
      next=1;headroom=busy=0
    }else if(fps<54&&missRate>.13){
      busy++;headroom=0
      if(busy>=2||fps<40&&missRate>.55){
        next=Math.max(.65,scale*(fps<42?.86:.93))
        busy=0
      }
    }else if(fps>=58&&missRate<.035){
      headroom++;busy=0
      if(scale<1&&headroom>=7){next=Math.min(1,scale+.025);headroom=0}
      else if(scale>=1&&headroom>=6){
        // Two measured steps keep fine embroidery and leaf edges sharp on
        // roomy GPUs. Reserve several milliseconds for the next spell burst.
        if(gpuTime>0&&gpuTime<10.2)next=scale<1.08?1.08:1.16
        headroom=0
      }
    }else{
      busy=headroom=0
    }
    return {fps:Math.round(fps),scale:Math.round(next*1000)/1000}
  }
  return {sample,reset}
}

// The ground-contact pass keeps the near feet legible while a constrained
// GPU draws fewer texels for distant tree and architecture shadows.
export function shadowBudget(scene,scale){
  scene.traverse(object=>{
    if(!object.isDirectionalLight||!object.castShadow)return
    const shadow=object.shadow
    const base=object.userData.fullShadowSize??(object.userData.fullShadowSize=shadow.mapSize.width)
    let tier=object.userData.shadowTier??0
    if(scale<=.71)tier=2
    else if(scale<=.85)tier=tier===2&&scale<.79?2:1
    else if(scale>=.93)tier=0
    else if(tier===2)tier=1
    if(tier===(object.userData.shadowTier??0))return
    object.userData.shadowTier=tier
    const size=Math.max(256,Math.round(base*[1,.75,.5625][tier]))
    shadow.mapSize.set(size,size)
    shadow.map?.dispose();shadow.map=null
  })
}
