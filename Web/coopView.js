import * as T from 'three'

// Keep one simulation and world. Each eye view draws from its own physical
// viewport; the HDR and bloom targets are reused at half width for both draws.
export function renderSplit(renderer,film,scene,map,cameras,selectView){
  const width=innerWidth,height=innerHeight,left=Math.floor(width/2)
  const autoShadow=renderer.shadowMap.autoUpdate
  renderer.setScissorTest(true)
  try{
    for(let i=0;i<2;i++){
      const x=i?left:0,w=i?width-left:left
      selectView(i)
      renderer.setViewport(x,0,w,height)
      renderer.setScissor(x,0,w,height)
      if(film)film.draw(scene,map,cameras[i])
      else renderer.render(scene,cameras[i])
      renderer.shadowMap.autoUpdate=false
    }
  }finally{
    renderer.shadowMap.autoUpdate=autoShadow
    renderer.setRenderTarget(null)
    renderer.setScissorTest(false);renderer.setViewport(0,0,width,height)
  }
}

export function overheadView(scene,{dungeon=false,endless=false,orrery=false}={}){
  // Clip high scenery only. Wizards, dragons, enemies and spell effects are
  // added after the arena and keep their complete silhouettes above the roofline.
  const surfaces=new Map(),origin=new T.Vector3()
  const cutaway=[[0,-1,0],[-1,0,0],[1,0,0],[0,0,-1],[0,0,1]].map(([x,y,z])=>new T.Plane(new T.Vector3(x,y,z)))
  cutaway[0].constant=2.25
  // A vault spans the entire room. Remove its upper shell across the
  // whole view so moving the party never exposes a moving patch of roof.
  const planes=dungeon?[cutaway[0]]:cutaway
  for(const node of scene.children){
    if(node.isCamera)continue
    node.traverse(o=>{
      if(!o.isMesh)return
      for(const m of Array.isArray(o.material)?o.material:[o.material])
        if(m&&!m.isShaderMaterial&&m.depthTest&&!surfaces.has(m))surfaces.set(m,{planes:m.clippingPlanes,intersection:m.clipIntersection,shadows:m.clipShadows})
    })
  }
  const density=scene.fog?.density
  let active=false,distance=0
  function enabled(on){
    if(active===on)return
    active=on;distance=0
    for(const [m,previous] of surfaces){
      m.clippingPlanes=on?planes:previous.planes
      m.clipIntersection=on ? !dungeon : previous.intersection
      // Cut away the vault's shadow with the ceiling.
      m.clipShadows=on&&dungeon ? true : previous.shadows
      m.needsUpdate=true
    }
    if(density!==undefined)scene.fog.density=on?density*.53:density
  }
  function update(camera,frame,dt){
    // Only living wizards frame the action. Keep the body in the world
    // for rescues, without holding the camera (or the cutaway) there.
    const a=frame[36]>0?32:48,b=frame[52]>0?48:a
    const x1=frame[a],z1=frame[a+1],x2=frame[b],z2=frame[b+1]
    const dx=Math.abs(x1-x2),dz=Math.abs(z1-z2)
    // Perspective magnifies the nearer wizard. Bias the center slightly
    // toward them on long north/south runs to balance the screen margins.
    const midX=(x1+x2)*.5,midZ=(z1+z2)*.5
    // Allow the nearby guardian's head and warning pose into view. Fall
    // back to the normal framing when the players run apart or retreat.
    let x=midX,z=midZ+(endless?Math.max(0,dz-9)*.085:0),room=0
    if(orrery&&frame[1850]>=2&&frame[1850]<=7){
      const sx=frame[1851]-midX,sz=frame[1852]-midZ
      const weight=Math.min(1,Math.max(0,(18-Math.hypot(sx,sz))/6))*
        Math.min(1,Math.max(0,(17-Math.hypot(dx,dz))/9))
      x+=sx*.34*weight;z+=sz*.39*weight
      room=weight*(frame[1990]===5?7:frame[1990]>=3?5:3)
    }
    cutaway[1].constant=Math.min(x1,x2)-6
    cutaway[2].constant=-Math.max(x1,x2)-6
    cutaway[3].constant=Math.min(z1,z2)-5
    cutaway[4].constant=-Math.max(z1,z2)-10

    // Keep a fixed tilt and field of view. A dead zone absorbs short
    // steps, and the camera eases back in as the wizards regroup.
    const tilt=66*Math.PI/180,sin=Math.sin(tilt),cos=Math.cos(tilt)
    const tangent=Math.tan(camera.fov*Math.PI/360)
    const spread=Math.hypot(dx,dz)
    const base=Math.max(16,7.5/(tangent*camera.aspect*.9))
    if(!distance)origin.set(x,.8,z)
    else{
      const delta=Math.hypot(x-origin.x,z-origin.z)
      // Recenter on discontinuities (e.g. a distant wizard returning to
      // play) instead of fitting both the old center and the new party.
      if(endless&&delta>10)origin.set(x,.8,z)
      else if(delta>.72){
        const follow=(1-.72/delta)*(1-Math.exp(-dt*7))
        origin.x+=(x-origin.x)*follow;origin.z+=(z-origin.z)*follow
      }
    }
    let desired,fit
    if(endless){
      // Fit from the actual, damped center. Allow room for jumps, name
      // markers and the bottom HUD, even if a revive or resize is abrupt.
      const side=dx*.5+Math.abs(midX-origin.x)
      const near=Math.max(z1,z2)-origin.z,far=origin.z-Math.min(z1,z2)
      fit=Math.max(
        (side+1.3)/(tangent*camera.aspect*.9)+near*cos+3*sin,
        (near*sin+1)/(tangent*.68)+near*cos,
        (far*sin+3*cos)/(tangent*.70)-far*cos+3*sin
      )
      // Preserve the steady starting height. At long range make use of
      // the extra width on widescreens instead of shrinking the party.
      desired=Math.max(base+room+Math.max(0,spread-9)*.62,fit*1.05)
    }else{
      desired=base+Math.max(0,spread-9)*1.2
      fit=Math.max((dx*.5+2)/(tangent*camera.aspect*.9),(dz*.5*sin+1.8)/(tangent*.8))+dz*.5*cos
    }
    distance=distance?Math.max(fit,T.MathUtils.lerp(distance,desired,1-Math.exp(-dt*(desired>distance?4:1.6)))):Math.max(desired,fit)
    if(endless&&density!==undefined)scene.fog.density=density*.53*Math.min(1,25/distance)
    camera.position.copy(origin);camera.position.y+=distance*sin;camera.position.z+=distance*cos
    camera.lookAt(origin);camera.updateMatrixWorld()
  }
  return {enabled,update}
}

// Translate the second wizard's published snapshot for the existing grip,
// spell and HUD artwork. Reuse one small buffer for the duration of the run.
export function partnerFrame(d,out){
  for(let i=0;i<31;i++)out[i]=d[2400+i]
  for(let i=0;i<16;i++)out[32+i]=d[48+i]
  for(let i=0;i<7;i++)out[1840+i]=d[2444+i]
  for(let i=0;i<6;i++)out[1960+i]=d[2432+i]
  out[10]=d[10];out[2049]=d[2442];out[2050]=d[2441];out[2051]=d[2443]
  return out
}
