import * as T from 'three'
import {fieldstone} from './sceneryGeometry.js'

const TAU=Math.PI*2
const endFragment=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
function seedRandom(n){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}

// One seamless field shared by the sky, sea of clouds, snowline and road.
// Mipmapped noise keeps the horizon quiet at high speed and in split screen.
function noiseMap(random){
  const n=512,data=new Uint8Array(n*n),work=new Float32Array(n*n)
  for(let cells=4,a=101;cells<=n;cells*=2,a*=.63){
    const samples=Float32Array.from({length:cells*cells},()=>random()-.5)
    for(let y=0;y<n;y++){
      const t=y*cells/n,i=t|0,r=i*cells,s=((i+1)%cells)*cells,v=t-i,f=v*v*(3-2*v)
      for(let x=0;x<n;x++){
        const u=x*cells/n,j=u|0,k=(j+1)%cells,m=u-j,h=m*m*(3-2*m)
        work[y*n+x]+=a*((samples[r+j]*(1-h)+samples[r+k]*h)*(1-f)+(samples[s+j]*(1-h)+samples[s+k]*h)*f)
      }
    }
  }
  for(let i=0;i<data.length;i++)data[i]=T.MathUtils.clamp(128+work[i],0,255)
  const map=new T.DataTexture(data,n,n,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
  return map
}

const paints=`
  uniform sampler2D grain;
  uniform float clockTime,travel;
  const vec3 sunDir=normalize(vec3(-.41,.19,-1.));
  const vec3 honey=vec3(1.,.51,.16);
  float n(vec2 p){return texture2D(grain,p).r;}
`
function firmament(scene,uniforms){
  const sky=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,uniforms,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;
      }`,
    fragmentShader:paints+`
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float s=length(d-sunDir),h=max(0.,d.y);
        vec3 horizon=mix(vec3(.51,.26,.57),vec3(1.,.41,.14),exp(-s*s*2.));
        vec3 c=mix(horizon,vec3(.046,.085,.48),smoothstep(-.005,.28,h));
        c=mix(c,vec3(.01,.014,.12),smoothstep(.22,.73,h));
        vec2 uv=d.xz/(.26+h)*vec2(.39,.68)+vec2(clockTime*.001,.000018*travel);
        float vapour=n(uv)+.32*n(uv*3.8)-.14;
        float cloud=smoothstep(.47,.66,vapour)*smoothstep(.005,.12,h);
        vec3 fluff=mix(vec3(.065,.053,.21),vec3(1.,.63,.35),.21+.59*exp(-s*2.8)-h*.44);
        c=mix(c,fluff*(1.46-vapour),cloud*.93);
        c+=vec3(1.,.58,.34)*.5*exp(-s*2.)*(1.-smoothstep(.43,.55,vapour))*smoothstep(.33,.47,vapour);
        c+=honey*(1.28*exp(-s*6.6)+3.1*exp(-s*29.))*(1.-cloud*.37);
        c+=vec3(7.,4.,2.3)*(1.-smoothstep(.039,.042,s));
        c+=honey*.16*(1.-smoothstep(.001,.005,abs(s-.084)));
        c=mix(c,vec3(.22,.29,.53),smoothstep(.01,.3,-d.y));
        gl_FragColor=vec4(c,1.);
        `+endFragment+`
      }`
  }))
  sky.frustumCulled=false;sky.renderOrder=20;scene.add(sky)
}

// Circular ridges keep the summit vista intact on reverse camera angles.
// Each snow mask combines slope, elevation, and mineral streaks on the cliffs.
function glacier(scene,random,uniforms){
  const positions=[],indices=[]
  const nx=432,nz=37
  for(let layer=0;layer<2;layer++){
    const base=positions.length/3
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const a=(i%nx)*TAU/nx,t=j/nz
      const b=a+layer*.81+.017*Math.sin(16*t+Math.sin(13*a))+.04*t
      const ridge=.62+.12*Math.sin(10*b)+.12*Math.sin(21*b)+.09*Math.sin(48*b)+.04*Math.sin(126*b)
      const r=layer?720+t*385:385+t*336
      const height=(layer?313:223)*ridge-(layer?33:62)
      const falloff=Math.abs(t-.64-.093*Math.cos(16*b)-.057*Math.cos(30*b))
      const y=height-485*falloff+random()*10-7
      positions.push(r*Math.sin(a),y,-r*Math.cos(a))
      if(i&&j){
        const k=base+j*(nx+1)+i
        indices.push(k-nx-2,k,k-1,k-nx-2,k-nx-1,k)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  const mountains=new T.Mesh(geo,new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      varying vec3 p,norm;
      void main(){
        p=position;norm=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:paints+`
      varying vec3 p,norm;
      void main(){
        vec3 dir=normalize(p);
        vec3 face=normalize(cross(dFdx(p),dFdy(p)));
        vec3 slope=normalize(mix(norm,face,.35));
        vec2 uv=(p.xz+vec2(.62,.93)*p.y)*.0046;
        float frost=n(uv*1.65)+n(uv*6.8)*.57+n(uv*24.)*.24;
        float snow=smoothstep(1.03,1.31,slope.y+frost*.69+p.y*.0057);
        vec3 c=mix(vec3(.009,.011,.04)*frost,vec3(.16,.18,.37),snow);
        float light=smoothstep(-.1,.46,dot(slope,sunDir)+.24*(frost-.82));
        c+=vec3(1.,.54,.36)*light*(.16+snow*.87)*smoothstep(-65.,103.,p.y);
        float far=smoothstep(460.,920.,length(p));
        float fog=.048+.38*far+.74*(1.-smoothstep(-142.,40.,p.y));
        c=mix(c,mix(vec3(.16,.14,.42),vec3(.44,.23,.34),far),min(fog,.95));
        c+=honey*.67*exp(-length(dir-sunDir)*8.5);
        gl_FragColor=vec4(c,1.);
        `+endFragment+`
      }`
  }))
  scene.add(mountains)
  const sea=new T.Mesh(new T.PlaneGeometry(1480,1480),new T.ShaderMaterial({uniforms,
    vertexShader:`
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:paints+`
      varying vec3 p;
      void main(){
        vec2 uv=(p.xz+vec2(clockTime*1.3,-travel*.46))*.0025;
        float cover=n(uv)+.51*n(uv*3.7)+.19*n(uv*12.);
        vec3 c=mix(vec3(.034,.042,.19),vec3(.53,.47,.78),smoothstep(.49,1.25,cover));
        c+=vec3(.63,.36,.25)*smoothstep(.91,1.31,cover);
        c=mix(c,vec3(.15,.135,.375),smoothstep(150.,370.,length(p)));
        gl_FragColor=vec4(c,1.);
        `+endFragment+`
      }`
  }))
  sea.rotation.x=-Math.PI/2;sea.position.y=-86;scene.add(sea)
}

// The ribbon is one surface. Its longitudinal coordinate stays fixed in
// course space, keeping the inlaid markings aligned with the gate posts.
function raceway(track,uniforms){
  const steps=254,geo=new T.PlaneGeometry(20,508,1,steps)
  const pos=geo.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  const lane=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,depthWrite:false,transparent:true,uniforms,
    vertexShader:`
      varying vec2 v;varying float ahead;
      void main(){
        v=uv;
        ahead=-position.z;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:paints+`
      varying vec2 v;varying float ahead;
      float line(float d,float width){
        float aa=max(.008,fwidth(d)*.65);
        return 1.-smoothstep(width-aa,width+aa,abs(d));
      }
      void main(){
        float x=abs(v.x*20.-10.),z=travel+ahead;
        float t=mod(z+8.,16.)-8.;
        float a=n(vec2(x*.34,z*.022-clockTime*.042));
        float w=n(vec2(v.x*2.5,z*.005+clockTime*.01));
        float band=.5+.5*sin(x*2.3+w*4.+a*.82-z*.026);
        vec3 c=mix(vec3(.008,.026,.15),vec3(.14,.028,.4),w);
        c+=vec3(.008,.32,.55)*band*pow(a,.85);
        c+=vec3(.02,.42,.88)*exp((x-10.)*1.3);
        float filigree=line(x-8.95,.027)+line(x-8.78,.013)+line(x-9.34-.22*sin(t*1.57),.025);
        c+=vec3(1.6,.85,.29)*filigree;
        c+=vec3(.22,2.25,3.6)*(line(x-9.83,.13)+.65*line(x-9.51,.052));
        float bolt=line(abs(t)*.72+abs(x-8.02)-.42,.087);
        c+=vec3(.24,1.7,2.8)*bolt;
        float marks=(line(t+x*.68,.085)+line(t+x*.68+1.,.035))*(1.-smoothstep(.85,2.32,x));
        c+=vec3(.14,.88,1.42)*marks;
        c+=vec3(.04,.45,.8)*line(x-5.6,.027)*smoothstep(.3,.9,a);
        float fade=smoothstep(175.,425.,ahead);
        gl_FragColor=vec4(mix(c,vec3(.54,.42,.78),fade),(.82+.17*smoothstep(6.,9.,x))*(1.-fade));
        `+endFragment+`
      }`
  }))
  lane.frustumCulled=false;lane.renderOrder=-3;track.add(lane)
  const point={}
  return path=>{
    for(let i=0;i<=steps;i++){
      const p=path(460-i*2,point)
      pos.setXYZ(i*2,p.x-10,p.y,p.z)
      pos.setXYZ(i*2+1,p.x+10,p.y,p.z)
    }
    pos.needsUpdate=true
  }
}

// Batch each set of architectural pieces by geometry and surface finish.
function kit(random,uniforms){
  const stones=[fieldstone(0),fieldstone(1.4),fieldstone(4.3)]
  const box=new T.BoxGeometry(),tower=new T.CylinderGeometry(.41,.52,1,10)
  const spike=new T.OctahedronGeometry(.5),wheel=new T.TorusGeometry(.5,.008,6,72)
  const matte=new T.MeshStandardMaterial({roughness:.78})
  matte.onBeforeCompile=shader=>{
    shader.uniforms.grain=uniforms.grain
    shader.vertexShader='varying vec3 mineral;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mineral=(instanceMatrix*vec4(position,1.)).xyz;`)
    shader.fragmentShader='uniform sampler2D grain; varying vec3 mineral;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 coords=(mineral.xz+vec2(.4,.69)*mineral.y)*.15;
      float fleck=texture2D(grain,coords*2.4).r-.5;
      float strata=texture2D(grain,coords*.49).r-.5;
      float seams=smoothstep(.006,.032,abs(strata+fleck*.34));
      diffuseColor.rgb*=clamp(.68+strata+fleck*.91,.22,1.35)*(.68+.32*seams);`)
  }
  const lit=new T.MeshBasicMaterial()
  const dummy=new T.Object3D()
  let set=new Map()
  function add(geo,x,y,z,sx,sy,sz,color,rz=0,ry=0,rx=0,glow=false){
    const key=geo.id*2+Number(glow)
    if(!set.has(key))set.set(key,{geo,glow,list:[]})
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(sx,sy,sz)
    dummy.updateMatrix()
    set.get(key).list.push([dummy.matrix.clone(),new T.Color(color).multiplyScalar(glow?2.68:1)])
  }
  function flush(group){
    for(const {geo,glow,list} of set.values()){
      const mesh=new T.InstancedMesh(geo,glow?lit:matte,list.length)
      list.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
      mesh.receiveShadow=!glow;group.add(mesh)
    }
    set.clear()
  }
  const rock=(...args)=>add(stones[Math.floor(random()*stones.length)],...args)
  return {box,tower,spike,wheel,add,rock,flush}
}
const slate=0x435071,gilt=0xc79354,ice=0xcddeff,frost=0x70eaff
function arches(track,kit){
  const {add,box,spike,wheel,flush}=kit
  const gate=new T.Group()
  for(const side of [-1,1]){
    const x=side*10.8
    add(spike,x,1,0,1.55,11,1.4,slate)
    add(spike,x,1,0,1.13,9.5,1.2,gilt)
    add(spike,x,1,.4,.46,6.7,.72,frost,0,0,0,true)
    for(const y of [0,2.7,4.2])add(box,x,y,0,1.05,.26,1.1,gilt,0,.78)
    add(spike,x,7.3,0,.78,1.95,.78,frost,0,0,0,true)
    for(let j=0;j<8;j++){
      const rad=(j+.5)*Math.PI/16
      const px=11.48*Math.cos(rad)*side,py=2.1+11.48*Math.sin(rad)
      add(box,px,py,0,.39,2.28,.38,gilt,side*rad)
      add(box,px,py,.21,.16,2.23,.11,frost,side*rad,0,0,true)
    }
  }
  add(spike,0,13.52,0,2.2,4.5,1.2,gilt)
  add(spike,0,13.52,.44,.9,2.58,.7,frost,0,0,0,true)
  add(wheel,0,13.52,0,3.2,3.2,3.2,gilt)
  flush(gate)
  const gates=Array.from({length:4},()=>{const g=gate.clone();track.add(g);return g})
  const tmp={}
  return (distance,path)=>{
    for(let i=0;i<gates.length;i++){
      const offset=(i*96+58-distance%384+432)%384-48
      const p=path(offset,tmp)
      gates[i].position.set(p.x,p.y,p.z)
      gates[i].scale.setScalar(1-T.MathUtils.smoothstep(offset,260,335))
    }
  }
}

function ledge(group,kit,random,wall){
  const {add,rock,box,spike,wheel,tower,flush}=kit
  // Scattered fractured stone surrounds a level disc for the choreography.
  add(tower,0,-2,-2,31,3.92,32,0x76839c)
  for(let i=0;i<43;i++){
    const a=i*TAU/43,r=13+random()*1.7
    rock(Math.sin(a)*r,-6.2-random()*1.7,Math.cos(a)*r-2,6,12,6,slate,random()*.3,a)
    rock(Math.sin(a)*r,-1.32-random(),Math.cos(a)*r-2,4,3,4,ice,random()*.3,a)
  }
  for(let i=0;i<30;i++){
    const a=TAU*i/30
    add(box,9*Math.sin(a),-.064,9*Math.cos(a)-2,1.84,.114,2.3,0x979ab4,0,a)
    add(box,7.25*Math.sin(a),.012,7.25*Math.cos(a)-2,.056,.018,1.12,gilt,0,a)
  }
  for(const r of [2.75,6.5,7.2]){
    add(wheel,0,.012,-2,2*r,2*r,1.4,wall?gilt:frost,0,0,Math.PI/2,!wall)
  }
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    add(spike,4.8*Math.sin(a),.014,4.8*Math.cos(a)-2,.76,.027,i%3?2.4:4.6,gilt,0,a)
  }
  if(wall){
    for(let i=0;i<19;i++){
      const x=(i-9)*1.65,y=10+random()*13,z=-16+Math.abs(x)*.26
      rock(x,y*.36,z,4+random()*4,y*1.3,6,random()<.55?0x41465e:0x606583,-x*.012,random())
      rock(x,y*.15,z+2,4+random()*2,4+random()*5,3,0x444354,.1+random()*.4,random())
      rock(x,-.18,z+3,2+random()*3,1+random()*4,3,slate,.28,random())
      for(let j=0;j<6;j++)rock(x,0,z+(Math.abs(x)<2?3:4)+random()*2,.4+random(),random(),random()+.25,slate,random(),random())
    }
  }
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const x=(8.8+random()*1.6)*s,z=5.9-i*4.8,h=3.8+random()*4
    add(tower,x,h*.5,z,1.25,h,1.25,slate)
    for(const y of [.44,h-.35,h])add(tower,x,y,z,1.58,.26,1.58,gilt)
    for(const y of [1.3,h-1.18])add(tower,x,y,z,1.35,.09,1.35,gilt)
    for(let j=0;j<6;j++){
      const a=TAU*j/6
      add(spike,x+.52*Math.sin(a),h+1,z+.52*Math.cos(a),.2,2.12,.2,gilt,0,a)
      add(spike,x+.51*Math.sin(a),h*.48,z+.51*Math.cos(a),.083,h*.26,.086,gilt,0,a)
    }
    add(spike,x,h+1.2,z,.9,2.26,.9,wall?0xffab59:frost,0,0,0,true)
    for(let j=0;j<12;j++)rock(x+random()*3-1.5,0,z+random()*3-1.5,random()*1.6,random()*1.9,random()*1.6,ice,random(),random())
  }
  flush(group)
}

export function skyWorld(scene){
  const random=seedRandom(2884)
  const uniforms={grain:{value:noiseMap(random)},clockTime:{value:0},travel:{value:0}}
  const tools=kit(random,uniforms)
  const summit=new T.Group(),cliff=new T.Group(),track=new T.Group()
  summit.visible=cliff.visible=false
  const rim=new T.DirectionalLight(0xffd2a2,3.15)
  rim.position.set(-23,26,-44)
  const fill=new T.DirectionalLight(0xcae7ff,1.52)
  fill.position.set(14,13,23)
  scene.fog=new T.FogExp2(0xb29fdb,.0047)
  scene.background=new T.Color(0x6274be)
  scene.add(track,summit,cliff,rim,fill,new T.HemisphereLight(0xf9f3ff,0x8676c3,1.47))
  firmament(scene,uniforms)
  glacier(scene,random,uniforms)
  ledge(summit,tools,random,false);ledge(cliff,tools,random,true)
  cloudBanks(scene,uniforms,random);winds(track,uniforms,random)
  const road=raceway(track,uniforms),gates=arches(track,tools),islands=lookouts(track,tools,random)
  return {summit,cliff,track,
    update(distance,time,path){
      uniforms.clockTime.value=time;uniforms.travel.value=distance
      if(track.visible){road(path);gates(distance,path);islands(distance,path)}
    },
    dispose(){uniforms.grain.value.dispose()}
  }
}

// Slanted banks cross below the course at different rates. Edge erosion
// comes from the same noise field as the continuous cloud deck beneath.
function cloudBanks(scene,uniforms,random){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,side:T.DoubleSide,
    vertexShader:`
      varying vec2 u;varying vec3 p;
      void main(){
        u=uv*2.-1.;p=(instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:paints+`
      varying vec2 u;varying vec3 p;
      void main(){
        vec2 st=u*vec2(.57,.36)+vec2(.003*clockTime,.00014*travel)+vec2(p.y*.001,0.);
        float plume=.8*n(st)+.33*n(st*3.3)+.12*n(st*8.5);
        float v=plume-dot(u,u)*.58;
        float mask=smoothstep(.19,.43,v)*(1.-smoothstep(.63,.99,dot(u,u)));
        vec3 c=mix(vec3(.055,.057,.24),vec3(.54,.36,.55),smoothstep(.16,.88,plume+u.y*.5));
        c+=honey*.63*exp(-length(normalize(p)-sunDir)*3.5);
        gl_FragColor=vec4(c,.88*mask);
        `+endFragment+`
      }`
  })
  const bank=new T.InstancedMesh(new T.PlaneGeometry(),mat,26)
  for(let i=0;i<26;i++){
    const a=i*TAU/26,r=235+random()*108
    const m=new T.Matrix4().makeRotationY(-a)
    m.scale(new T.Vector3(258+random()*174,95+random()*118,1))
    m.setPosition(Math.sin(a)*r,-74+random()*41,-Math.cos(a)*r)
    bank.setMatrixAt(i,m)
  }
  bank.renderOrder=-8;scene.add(bank)
}

function winds(track,uniforms,random){
  const pos=[]
  for(let i=0;i<430;i++)pos.push((random()-.5)*62,-4+random()*21,random()*90)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const motes=new T.Points(g,new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms,
    vertexShader:paints+`
      varying float alpha;
      void main(){
        float z=mod(position.z-travel,90.)-8.;
        vec3 p=vec3(position.x,position.y+.43*sin(position.x+clockTime),-z);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        alpha=smoothstep(1.,6.,gl_Position.w)*(1.-smoothstep(46.,82.,z));
        gl_PointSize=clamp(86./max(1.,gl_Position.w),1.,6.);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.5,.88,1.5,.67*alpha*(1.-smoothstep(.05,.5,d)));
        `+endFragment+`
      }`
  }))
  motes.frustumCulled=false;motes.renderOrder=1;track.add(motes)
}

// Broken lookout towers mark the inside of turns, set beyond both rails.
function lookouts(track,kit,random){
  const {add,rock,spike,tower,flush}=kit,ruin=new T.Group()
  rock(0,-7,0,19,14,19,slate)
  add(tower,0,-.65,0,19,1.3,19,ice)
  for(let i=0;i<16;i++){
    const a=TAU*i/16,x=7*Math.cos(a),z=7*Math.sin(a)
    rock(x,-4-random()*4,z,5,12+random()*8,5,slate,random()*.33,a)
    const h=2+random()*9
    add(tower,x,h/2,z,1.77,h,1.77,slate)
    add(tower,x,h,z,2.32,.76,2.32,gilt)
    if(i%3===0)add(spike,x,h+2,z,1.36,4,1.36,frost,0,0,0,true)
    add(spike,x*1.6,-7-random()*14,z*1.6,1.5,5.2,1.5,ice)
  }
  add(tower,0,5,0,6.4,10,6.4,slate)
  add(tower,0,10,0,8,.82,8,gilt)
  add(spike,0,16,0,5.8,12,5.8,frost,0,0,0,true)
  flush(ruin)
  const chain=Array.from({length:4},()=>{const g=ruin.clone();track.add(g);return g})
  const pt={}
  return (distance,path)=>{
    chain.forEach((o,i)=>{
      const d=(i*132+79-distance%528+588)%528-60,p=path(d,pt)
      const s=i%2===0?1:-1
      o.position.set(p.x+s*(40+9*(i%3)),p.y-13+i*4,p.z)
      o.rotation.y=i*2.23
      o.scale.setScalar((.75+i*.18)*(1-T.MathUtils.smoothstep(d,318,463)))
    })
  }
}
