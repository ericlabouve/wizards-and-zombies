import * as T from 'three'

// Draw two shoulders of broken water. Record the ridden path in metres,
// so slowing to aim compresses the trail and a turn leaves a curl behind.
export function riptideWake(scene){
  const rows=30,cols=9,step=.18
  const vertices=new T.BufferAttribute(new Float32Array(2*rows*cols*3),3).setUsage(T.DynamicDrawUsage)
  const uv=[],indices=[]
  for(let side=0;side<2;side++)for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const k=(side*rows+i)*cols+j
    uv.push(j/(cols-1),i/(rows-1))
    if(i&&j)indices.push(k-cols-1,k-cols,k,k,k-1,k-cols-1)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',vertices)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0},power:{value:0}},
    vertexShader:`
      uniform float clock;
      varying vec2 path;
      varying vec3 hit;
      void main(){
        path=uv;
        hit=position;
        float curls=sin(6.*position.x+clock*7.)*sin(4.2*position.z-clock*2.);
        float comb=sin(3.14159*uv.x);
        float lip=smoothstep(0.,.24,uv.y)*(1.-smoothstep(.24,1.,uv.y));
        hit.y=.05+(.31+.11*curls)*comb*comb*(1.-uv.y)+lip*(.3+.13*curls)*uv.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(hit,1.);
      }`,
    fragmentShader:`
      varying vec2 path;
      varying vec3 hit;
      uniform float clock,power;
      void main(){
        float v=path.y;
        float x=hit.x*10.+clock*2.,z=hit.z*8.-clock*3.;
        float wave=sin(x+1.3*sin(z))+sin(x*.7-z*.6)+.52*cos(z*1.6+x*2.3);
        float curl=path.x+wave*.077;
        float lace=sin(24.*curl-6.*v+wave+clock*1.5);
        float rim=smoothstep(.54,.84,curl+.16*lace);
        float foam=rim+.25*smoothstep(.56,.96,lace);
        vec3 hue=mix(vec3(.009,.11,.23),vec3(.023,.69,.72),curl);
        hue=mix(hue,vec3(1.3,1.8,1.55),min(1.,foam));
        float edge=smoothstep(0.,.23,path.x)*(1.-smoothstep(.78,1.,path.x));
        float life=smoothstep(0.,.14,v)*(1.-smoothstep(.34,.99,v));
        life*=smoothstep(-.25,.2,1.-v*1.31+wave*.37);
        gl_FragColor=vec4(hue,edge*life*power);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false;mesh.visible=false;mesh.name='Brine · whitewater'
  scene.add(mesh)
  const path=Array.from({length:rows},()=>new T.Vector2())
  let last=-1,strength=0
  function update(d){
    const remaining=d[1977],now=d[10],dt=now-last
    if(!d[1971]||!remaining||d[1995]||d[3413]){
      last=-1;mesh.visible=false;strength=0;return
    }
    const x=d[1972],z=d[1973],a=d[1974],b=d[1975]
    if(last<0||dt<0||dt>.3||Math.hypot(path[0].x-x,path[0].y-z)>3.8){
      for(const p of path)p.set(x,z)
      mesh.visible=false;last=now;strength=0;return
    }
    if(dt===0)return
    last=now
    const speed=Math.hypot(x-path[0].x,z-path[0].y)/dt
    strength+=((speed>3.95?1:0)-strength)*(1-Math.exp(-dt*14))
    path[0].set(x,z)
    let dx=a,dz=b
    for(let i=0;i<rows;i++){
      const p=path[i],q=path[i+1]
      if(q){
        const len=p.distanceTo(q)
        // Bounded angular change keeps both tips on the same side at a reversal.
        if(len>.002){
          dx=.7*dx+.3*(p.x-q.x)/len;dz=.7*dz+.3*(p.y-q.y)/len
          const n=Math.hypot(dx,dz)
          dx/=n;dz/=n
        }
        if(len>step)q.lerp(p,1-step/len)
      }
      const t=i/(rows-1)
      for(let side=0;side<2;side++)for(let j=0;j<cols;j++){
        const u=j/(cols-1),w=(side*2-1)*(.42+1.3*Math.sqrt(t)+1.16*u)
        const bow=1.1*(1-t)-.48*u
        vertices.setXYZ((side*rows+i)*cols+j,p.x+dz*w+dx*bow,0,p.y-dx*w+dz*bow)
      }
    }
    mesh.visible=strength>.02
    vertices.needsUpdate=true
    material.uniforms.power.value=strength*Math.min(1,(8-remaining)*3,remaining*3)
    material.uniforms.clock.value=now
  }
  update.dispose=()=>{mesh.removeFromParent();geometry.dispose();material.dispose()}
  return update
}
