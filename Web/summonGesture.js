import * as T from 'three'

// A successful invocation starts this clock on every peer. It is independent
// of the summoned creature's movement, attack cycle and individual lifetime.
function age(frame,seat){
  const i=3500+seat*10
  return frame[i]>=38?frame[3568+seat]:frame[i]?8-frame[i+8]:Infinity
}
export function poseSummoner(actor,frame,seat){
  const t=age(frame,seat)
  if(t>=1)return
  if(t<.38)actor.castPose('chain',1,t/.38)
  else actor.castPose('chain',2,(t-.38)/.62)
}

// Modelled and illustrated grips read the same stroke. Keep the extra pose
// local to rendering so game state and ordinary spell casting stay untouched.
const stroke=new Float32Array(1847)
export function summoningHands(source,frame,seat){
  const t=age(frame,seat)
  if(t>=1)return source
  stroke.set(source.subarray(0,stroke.length))
  const wind=T.MathUtils.smoothstep(t,0,.26)*(1-T.MathUtils.smoothstep(t,.26,.4))
  const snap=T.MathUtils.smoothstep(t,.25,.4)*(1-T.MathUtils.smoothstep(t,.43,1))
  stroke[1846]=Math.max(stroke[1846],T.MathUtils.smoothstep(t,0,.18)*(1-T.MathUtils.smoothstep(t,.62,1)))
  stroke[1840]+=.12*wind+.05*snap
  stroke[1841]+=.18*wind+.09*snap
  stroke[1842]-=.15*wind
  stroke[1843]+=.16*wind-.38*snap
  stroke[1844]+=.32*wind-.08*snap
  stroke[1845]+=-.32*wind+.32*snap
  return stroke
}

const colors=[0xff3858,0xff8b15,0xffed46,0x45ff9e,0x35edff,0x5387ff,0xe072ff]
const slices=30, count=colors.length*(slices+1)*2
function stream(scene){
  const mesh=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array(count*3),3)
  position.setUsage(T.DynamicDrawUsage)
  const rgb=[],indices=[]
  for(const shade of colors){
    const c=new T.Color(shade)
    for(let k=0;k<=slices;k++){
      const n=rgb.length/3
      rgb.push(c.r,c.g,c.b,c.r,c.g,c.b)
      if(k<slices)indices.push(n,n+1,n+2,n+1,n+3,n+2)
    }
  }
  mesh.setIndex(indices)
  mesh.setAttribute('position',position)
  mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false})
  mat.forceSinglePass=true
  const ribbon=new T.Mesh(mesh,mat)
  ribbon.frustumCulled=false
  const sparkGeometry=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(84*3),3)
  sparkGeometry.setAttribute('position',points)
  sparkGeometry.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:84},(_,i)=>new T.Color(colors[i%7]).lerp(new T.Color(0xffffff),.28).toArray()).flat(),3))
  // Soft four-point glints. Clamp the projected size near the first-person
  // camera so a particle crossing the wand never fills the viewport.
  const sparkMat=new T.ShaderMaterial({
    uniforms:{brightness:{value:0},size:{value:1}},
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float size;
      varying vec3 tint;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size/max(.1,-eye.z),3.,23.);
        tint=color;
      }`,
    fragmentShader:`
      varying vec3 tint;
      uniform float brightness;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float r=length(p),ray=exp(-16.*min(p.x,p.y));
        float light=(exp(-6.*r*r)+.85*ray)*(1.-smoothstep(.18,1.,r));
        gl_FragColor=vec4(tint,brightness*light);
      }`
  })
  const sparks=new T.Points(sparkGeometry,sparkMat)
  sparks.frustumCulled=false
  const root=new T.Group()
  root.add(ribbon,sparks)
  scene.add(root)
  const from=new T.Vector3(),delta=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3()
  function draw(caster,frame,i,t,ground,first){
    const p=3500+10*i,x=frame[p+1],z=frame[p+2]
    caster.tip.getWorldPosition(from)
    if(!first)from.y+=ground(caster.root.position.x,caster.root.position.z)
    delta.set(x,ground(x,z)+1.2,z).add(scene.position).sub(from)
    from.sub(scene.position)
    side.set(-delta.z,0,delta.x).normalize()
    up.crossVectors(side,delta).normalize()
    const head=T.MathUtils.smoothstep(t,.17,.61),tail=T.MathUtils.smoothstep(t,.65,1)
    const fade=T.MathUtils.smoothstep(t,.08,.29)*(1-T.MathUtils.smoothstep(t,.7,1))
    mat.opacity=.91*fade
    sparkMat.uniforms.brightness.value=fade
    sparkMat.uniforms.size.value=first?9:58
    let n=0
    for(let j=0;j<7;j++)for(let k=0;k<=slices;k++){
      const u=tail+(head-tail)*k/slices,bow=Math.sin(Math.PI*u)
      const a=u*3.4-t*4.5,r=(j-3)*(.009+.068*bow)*(first?.53:1.22)
      for(const edge of [-1,1]){
        const v=r+edge*(.005+.031*bow)*(first?.53:1.22),dx=Math.cos(a)*v,dy=Math.sin(a)*v
        position.setXYZ(n++,from.x+delta.x*u+side.x*dx+up.x*dy,
          from.y+delta.y*u+bow*.56+up.y*dy,from.z+delta.z*u+side.z*dx+up.z*dy)
      }
    }
    for(let j=0;j<84;j++){
      const u=tail+(head-tail)*(j%12)/11,a=j*2.4+t*8,bow=Math.sin(Math.PI*u)
      const radius=(.045+.34*bow+.26*tail)*(j%9+2)/10*(first?.7:1)
      points.setXYZ(j,from.x+delta.x*u+radius*Math.cos(a),from.y+delta.y*u+bow*.56+radius*Math.sin(a),from.z+delta.z*u+radius*Math.sin(j*1.8))
    }
    position.needsUpdate=points.needsUpdate=true
  }
  return {root,draw,dispose(){
    root.removeFromParent()
    mesh.dispose();mat.dispose();sparkGeometry.dispose();sparks.material.dispose()
  }}
}

export function summonTrails(scene,ground){
  const streams=[]
  return {
    show(frame,i,caster,first){
      const t=age(frame,i)
      if(!caster?.root.visible||t>=1){
        if(streams[i])streams[i].root.visible=false
        return
      }
      const effect=streams[i]??=stream(scene)
      effect.root.visible=true
      effect.draw(caster,frame,i,t,ground,first)
    },
    dispose(){for(const effect of streams)effect?.dispose()}
  }
}
