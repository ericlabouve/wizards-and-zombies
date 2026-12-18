// Logical XZ positions stay in the collision plane. Displace visible vertices
// together, including instanced shards, contact shadows and spell ribbons.
// Leaving the depth pass flat preserves shadow registration on the hillside.
export function pyreHeight(x,z){
  const t=Math.max(0,Math.min(1,(Math.hypot(x,z+2)-9)/26))
  return 6*(1-t*t*(3-2*t))
}

const warp=`
void main(){
  levelVertex();
  // Invert the perspective divide before the vertex leaves view space.
  vec3 eye=vec3(gl_Position.x/projectionMatrix[0][0],gl_Position.y/projectionMatrix[1][1],-gl_Position.w);
  vec2 ground=cameraPosition.xz+vec2(dot(viewMatrix[0].xyz,eye),dot(viewMatrix[2].xyz,eye));
  float rise=6.*(1.-smoothstep(9.,35.,length(ground+vec2(0.,2.))));
  gl_Position+=projectionMatrix*viewMatrix[1]*rise;
}`

export function pyreRelief(scene,rise=null,sight=null,undead=null){
  const bendShader=rise?warp.replace(/float rise=.*?;/,'float rise='+rise+';'):warp
  const suffix=rise?'-orrery':'-pyre'
  const saved=new Map()
  function release({target}){
    const prior=saved.get(target)
    if(!prior)return
    target.removeEventListener('dispose',release)
    target.onBeforeCompile=prior.compile;target.customProgramCacheKey=prior.key
    saved.delete(target)
  }
  function bend(m,occluder=false){
    if(!m||m.userData.flat||saved.has(m)||!m.depthTest||m.isMeshDepthMaterial)return
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey,signature=key.call(m)
    saved.set(m,{compile,key});m.addEventListener('dispose',release)
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      const src=shader.vertexShader
      // A pooled undead mesh can inherit the template's already-bent shader.
      if(src.includes('void levelVertex(')||src.includes('gl_Position.z=gl_Position.w'))return
      const base=src.replace(/void\s+main\s*\(/,'void levelVertex(')
      if(base!==src){
        shader.vertexShader=base+bendShader
        if(undead&&signature.startsWith('nightward-photographic-eyes-'))undead(shader)
        if(occluder)sight.weave(shader)
      }
    }
    m.customProgramCacheKey=()=>signature+suffix+(occluder?'-veil':'')
    m.needsUpdate=true
  }
  function bind(node){
    if(node.isCamera||node.userData.levelOnSlope)return
    if(node.material){
      const occluder=sight&&(node.userData.horde||node.parent?.name.startsWith('undead'))
      if(Array.isArray(node.material))node.material.forEach(m=>bend(m,occluder))
      else bend(node.material,occluder)
    }
    for(const child of node.children)bind(child)
  }
  bind(scene)
  const added=e=>bind(e.child)
  scene.addEventListener('childadded',added)
  return ()=>{
    scene.removeEventListener('childadded',added)
    for(const m of saved.keys()){
      release({target:m});m.needsUpdate=true
    }
    saved.clear()
  }
}
