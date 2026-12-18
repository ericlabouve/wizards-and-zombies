import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import stoneMap from './Art/carved-stone.jpg'
import barkMap from './Art/tree-bark.jpg'
import ironMap from './Art/rusty-iron.jpg'

const TAU=Math.PI*2
const Y=new T.Vector3(0,1,0)
const clamp=T.MathUtils.clamp
const mapNames=['Vesper Abbey','Mount Pyre','Cursed Elvin Forest',null,'The Drowned Orrery']
const fireColors=[
  [0xffc662,0xff681b,0x92310c], [0xffda81,0xff5418,0x96230c], [0xe0f596,0xcba52e,0x846c19],
  null, [0xffe69e,0x74f5ff,0x7041c6]
]
function seeded(n){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}

// The guards' two organic treasures share a small wrapping scale. The furnace
// heart exposes hot seams in a black crust; the eggs use overlapping green scutes.
function treasureSkin(forge){
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const ink=canvas.getContext('2d'),rand=seeded(forge?161:407)
  ink.fillStyle=forge?'#9e441b':'#b9b598';ink.fillRect(0,0,size,size)
  if(forge){
    const n=8,sites=[]
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const h=seeded(31337+x*331+z*73)
      sites.push([.16+.68*h(),.16+.68*h()])
    }
    const pixels=ink.createImageData(size,size)
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      let near=Infinity,next=Infinity
      const gx=x>>5,gz=y>>5
      for(let j=gz-1;j<=gz+1;j++)for(let i=gx-1;i<=gx+1;i++){
        const p=sites[((j+n)%n)*n+(i+n)%n],d=(x-(i+p[0])*32)**2+(y-(j+p[1])*32)**2
        if(d<near){next=near;near=d}else if(d<next)next=d
      }
      const seam=1-clamp((Math.sqrt(next)-Math.sqrt(near)-.55)/3.1,0,1),g=rand()*18
      const i=4*(y*size+x)
      pixels.data[i]=42+g+207*seam;pixels.data[i+1]=29+g*.66+144*seam*seam
      pixels.data[i+2]=25+g*.60+43*seam**3;pixels.data[i+3]=255
    }
    ink.putImageData(pixels,0,0)
  }else{
    for(let j=-1;j<13;j++)for(let i=-1;i<13;i++){
      const x=(i+.5*(j&1))*24,y=j*21,k=rand(),s=11+k*1.8
      const colors=['#708878','#8b967d','#758d80','#98a384','#839686']
      ink.fillStyle=colors[Math.floor(k*colors.length)];ink.strokeStyle='#516a5b';ink.lineWidth=1.4
      ink.beginPath();ink.moveTo(x-s,y+1);ink.bezierCurveTo(x-s,y+9,x-4,y+17,x,y+20)
      ink.bezierCurveTo(x+6,y+15,x+s,y+6,x+s,y);ink.quadraticCurveTo(x,y-8,x-s,y+1)
      ink.fill();ink.stroke();ink.beginPath();ink.moveTo(x-1,y+16);ink.quadraticCurveTo(x+7,y+11,x+s-1,y+2)
      ink.strokeStyle='#c6c6a481';ink.lineWidth=.9;ink.stroke()
    }
    for(let i=0;i<4900;i++){ink.fillStyle=i%2?'#372f211e':'#e8d5aa22';ink.fillRect(rand()*size,rand()*size,1.2,1)}
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

// A single merged batch per surface. The coins have one shared instanced die.
function scenery(index){
  const root=new T.Group(),rand=seeded(761+index*89),buffers=new Map(),materials=[],maps=[]
  root.name=['Giltmaw — abbey hoard','Kilnspine — chained forge heart','Hollowbough — brood nest',null,'Asterion — the moon crèche'][index]
  const mat=(name,metalness,roughness,image=null,emission=null)=>{
    const options={vertexColors:true,metalness,roughness}
    if(image){
      const t=new T.TextureLoader().load(image)
      t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;maps.push(t);options.map=t
    }
    if(emission!==null){options.emissive=emission;options.emissiveIntensity=.36}
    const m=new T.MeshStandardMaterial(options);m.name=name;materials.push(m);return m
  }
  const stone=index===4?mat('Moonstone',.09,.38,null,0x14355d):mat('Old masonry',.02,.94,stoneMap)
  const metal=index===4?null:mat('Weathered iron',.54,.54,ironMap)
  const brass=index===4?mat('Solar gold',.45,.28,null,0x7b410d):mat('Hammered gold',.71,.36)
  const wood=index===4?null:mat('Ancient wood',.01,.89,barkMap)
  const living=mat(['Enamel','Furnace veins','Translucent eggshell',null,'Star nursery'][index],.08,.47,null,[0x39280d,0xcf3f0a,0x55775e,null,0x31d5df][index])
  if(index===1||index===2){
    const skin=treasureSkin(index===1);maps.push(skin);living.map=skin;living.bumpMap=skin
    living.bumpScale=index===1?.022:.007
    if(index===1)living.emissiveMap=skin
  }
  const forms={
    block:new T.BoxGeometry(),ring:new T.TorusGeometry(.5,.055,5,18),
    stone:new T.DodecahedronGeometry(.5,0),sphere:new T.SphereGeometry(.5,12,9),
    rod:new T.CylinderGeometry(.50,.50,1,10),bough:new T.CylinderGeometry(.31,.50,1,7),
    taper:new T.CylinderGeometry(.35,.5,1,12),die:new T.CylinderGeometry(.5,.5,.12,9),
    cup:new T.LatheGeometry([[.10,0],[.27,.045],[.13,.08],[.095,.35],[.21,.4],[.31,.64],[.32,.69],[.28,.70],[.17,.47]].map(([x,y])=>new T.Vector2(x,y)),16)
  }
  function part(form,m,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const src=forms[form],g=src.index?src.toNonIndexed():src.clone()
    const q=rx?.isQuaternion?rx:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))
    const tint=new T.Color(c),pos=g.attributes.position,n=pos.count,colors=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      const ox=pos.getX(i),oy=pos.getY(i),oz=pos.getZ(i)
      const mottling=(m===living&&index===2)?
        .91+.11*Math.sin(oy*43+ox*13)*Math.sin(oz*47+oy*6):.98+.025*Math.sin(ox*22+oy*15+oz*9)
      colors[i*3]=tint.r*mottling;colors[i*3+1]=tint.g*mottling;colors[i*3+2]=tint.b*mottling
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d)))
    if(!buffers.has(m))buffers.set(m,[])
    buffers.get(m).push(g)
  }
  function limb(m,c,a,b,width,form='bough'){
    const p=new T.Vector3(...a),end=new T.Vector3(...b),d=end.clone().sub(p),l=d.length()
    const q=new T.Quaternion().setFromUnitVectors(Y,d.normalize());p.lerp(end,.5)
    part(form,m,c,p.x,p.y,p.z,width,l,width,q)
  }
  // A broken back and a low footprint shelter the valuables without enclosing
  // the approach. The opening faces the dragon's initial look direction.
  if(index!==4)for(let i=0;i<15;i++){
    const a=Math.PI*.46+i*Math.PI*1.08/14,rx=Math.sin(a),rz=Math.cos(a)
    const height=.22+.26*rand()+.13*Math.max(0,-rz)
    part('stone',stone,index===2?0x8a947b:0xb3aba3,rx*2.57,height*.41,rz*2.18,.62+rand()*.5,height,.54+rand()*.44,rand()*.4,a,rand()*.33)
  }
  if(index===0){
    const goldScales=[0xc18a40,0xe0ab57,0xb77b39,0x96703d,0xead390]
    const coins=new T.InstancedMesh(forms.die,new T.MeshStandardMaterial({metalness:.77,roughness:.34}),300)
    coins.name='Three hundred stamped coins';materials.push(coins.material)
    const obj=new T.Object3D()
    for(let i=0;i<coins.count;i++){
      const mound=i%3,cx=[-1.55,1.38,-.35][mound],cz=[.23,.34,-1.45][mound]
      const a=rand()*TAU,r=Math.sqrt(rand()),s=.085+rand()*.086
      obj.position.set(cx+Math.cos(a)*r*.81,.033+(1-r*r)*(.18+.18*rand()),cz+Math.sin(a)*r*.57)
      obj.rotation.set((rand()-.52)*.6,a,(rand()-.5)*.57);obj.scale.set(s,s,s)
      obj.updateMatrix();coins.setMatrixAt(i,obj.matrix);coins.setColorAt(i,new T.Color(goldScales[i%5]))
    }
    coins.castShadow=false;coins.receiveShadow=true;coins.computeBoundingSphere();root.add(coins)
    // Dark silhouettes beneath the overlapping coin faces keep the piles grounded.
    for(const [x,z,w] of [[-1.55,.23,1.32],[1.38,.34,1.24],[-.35,-1.45,1.34]])
      part('stone',brass,0x997337,x,.095,z,w,.28,w*.67,.08,rand(),-.08)
    for(const [x,z,s,yaw] of [[1.62,-.85,1,.12],[-1.87,-.71,.74,-.32]]){
      const cs=Math.cos(yaw),ss=Math.sin(yaw)
      const at=(lx,ly,lz)=>[x+(lx*cs+lz*ss)*s,ly*s,z+(lz*cs-lx*ss)*s]
      part('block',wood,0xa98363,...at(0,.22,0),.84*s,.39*s,.52*s,0,yaw,0)
      part('taper',wood,0xaf8e68,...at(0,.46,0),.92*s,.16*s,.59*s,0,yaw,0)
      for(const face of [-1,1])for(const bx of [-.28,.28])
        part('block',brass,0xb99758,...at(bx,.26,face*.267),.064*s,.46*s,.025*s,0,yaw,0)
      part('block',brass,0xc6a46f,...at(0,.33,.28),.12*s,.17*s,.035*s,0,yaw,0)
    }
    for(const [x,z,s] of [[-1.72,.43,.56],[1.35,.54,.69],[-.75,-1.51,.45]])
      part('cup',brass,0xe1af64,x,.23,z,s,s,s,.11,rand(),-.16)
    part('ring',brass,0xd4af61,-1.27,.31,.28,.48,.48,.36,Math.PI/2)
    for(let i=0;i<7;i++){
      const a=i*TAU/7,x=-1.27+Math.cos(a)*.23,z=.28+Math.sin(a)*.23
      part('taper',brass,0xc8a35b,x,.36,z,.049,.13,.044)
      part('sphere',living,0x976459,x,.431,z,.037,.051,.037)
    }
    for(let i=0;i<12;i++){
      const a=rand()*TAU;part('stone',living,i%2?0x617951:0x72413d,1.4+Math.cos(a)*.42,.23+rand()*.07,.31+Math.sin(a)*.24,.078,.071,.092,rand(),a,rand())
    }
  }else if(index===1){
    const hx=0,hz=-1.12
    part('rod',stone,0xb1a69b,hx,.144,hz,1.58,.28,1.58)
    part('rod',metal,0xc3b39b,hx,.33,hz,1.22,.16,1.22)
    part('stone',living,0xf48e40,hx,.78,hz,.83,.88,.84,.35,.4,-.1)
    for(let i=0;i<8;i++){
      const a=i*TAU/8,r=.42,x=hx+Math.cos(a)*r,z=hz+Math.sin(a)*r
      limb(metal,0x9f8a75,[x,.40,z],[hx+Math.cos(a)*.29,1.04,hz+Math.sin(a)*.29],.095)
      part('rod',brass,0xcf9e5f,x,.49,z,.09,.1,.09)
    }
    for(let j=0;j<3;j++){
      const a=[-.97,1.1,Math.PI][j],ax=hx+Math.sin(a)*1.7,az=hz+Math.cos(a)*1.38
      part('block',metal,0xc2ad91,ax,.15,az,.48,.26,.46,0,a,0)
      for(let i=0;i<11;i++){
        const f=i/10,x=T.MathUtils.lerp(hx+Math.sin(a)*.37,ax,f),z=T.MathUtils.lerp(hz+Math.cos(a)*.36,az,f)
        const y=.74*(1-f)+.34*f-.26*Math.sin(Math.PI*f)
        part('ring',metal,i%3?0xc4b8a8:0xaa937c,x,y,z,.245,.151,.20,.12,i%2?a:a+Math.PI/2,i%2?.79:.08)
      }
    }
    for(let i=0;i<29;i++){
      const x=(rand()-.5)*3.5,z=-1.28+(rand()-.5)*1.4,s=.06+rand()*.13
      part('stone',i%6?stone:living,i%6?0x514c49:0xc16636,x,.027,z,s,.038+s*.28,s*.82,0,rand()*TAU,.23)
    }
  }else if(index===4){
    // A crescent crèche behind the forefeet, deliberately open on the player's
    // side. Its vertical brass orbits keep it distinct from a usable tide dial.
    const moon=0xb7dfef,ink=0x233862,teal=0x3e988e,gold=0xffc36b,pale=0xffdf96
    forms.orbit=new T.TorusGeometry(.5,.012,5,36)
    forms.pearl=new T.IcosahedronGeometry(.5,0)
    forms.needle=new T.CylinderGeometry(.012,.5,1,6)
    const cz=-1.94
    part('taper',stone,ink,0,.12,cz,1.69,.24,1.)
    part('rod',brass,gold,0,.27,cz,1.31,.07,.81)
    part('taper',stone,moon,0,.37,cz,1.32,.18,.79)
    // Three satellites around the unhatched moon.
    part('orbit',brass,gold,0,.91,cz,1.58,1.56,1.48,.06,.08)
    part('orbit',brass,pale,0,.91,cz,1.39,1.39,1.1,-.34,-.27)
    part('orbit',brass,gold,0,.91,cz,1.77,1.77,1.8,1.23,0,-.19)
    part('sphere',living,0xc9ffff,0,.85,cz,.67,.94,.67,.12)
    part('ring',brass,gold,0,.91,cz,.685,.685,.26,Math.PI*.5)
    for(let i=0;i<3;i++){
      const a=i*TAU/3,r=.79,x=Math.sin(a)*r,y=.91+Math.cos(a)*r
      part('pearl',brass,pale,x,y,cz,.165,.165,.165)
      part('pearl',living,moon,x,y,cz+.048,.112,.112,.112)
    }
    for(let i=-5;i<=5;i++){
      const a=i*.225
      limb(brass,gold,[.78*Math.sin(a),.91+.78*Math.cos(a),cz],[.9*Math.sin(a),.91+.9*Math.cos(a),cz],.048,'needle')
    }
    // Fanned enamel vanes resemble the swept fins of the sleeping guardian.
    for(const s of [-1,1]){
      for(let i=0;i<10;i++){
        const f=i/9,a=.23+f*1.52,x=s*Math.sin(a)*2.25,z=-.48-Math.cos(a)*1.55
        const tip=[x*1.17,.13+.78*(1-f)+.085*Math.sin(13*f),z-.32]
        const root=[x*.90,.035,z+.04]
        part('pearl',stone,i%2?teal:ink,x,.104,z,.72,.36,.54,.14,a*s,0)
        limb(stone,i%2?moon:0x7fa5dd,root,tip,.43,'needle')
        limb(brass,gold,[root[0],.12,root[2]+.14],tip,.089,'needle')
        part('pearl',living,moon,tip[0],tip[1],tip[2],.07,.128,.07)
      }
      for(let i=0;i<3;i++){
        const x=s*(1.1+i*.32),z=-1.31+i*.37,h=i===1?.51:.36
        part('pearl',brass,gold,x,.134,z,.52,.24,.43)
        part('pearl',living,moon,x,.17+h*.5,z,.30,h,.30,0,0,-s*.23)
      }
      for(let i=0;i<39;i++){
        const a=.14+rand()*1.91,r=1.9+rand()*.67,sz=.042+rand()**3*.097
        part('pearl',i%3?stone:brass,[pale,teal,moon][i%3],s*Math.sin(a)*r,.29*sz,-.49-Math.cos(a)*r*.69,sz,sz*.67,sz,.21,a,rand())
      }
    }
  }else{
    // Coiled loose branches taper out into the space around the egg clutch.
    for(let i=0;i<56;i++){
      const a=i*2.39996,r=.94+rand()*.7,z=-.83,p=.02+.13*rand()
      const start=[Math.cos(a)*r,p,z+Math.sin(a)*r*.76]
      const mid=[Math.cos(a+.38)*(r+.09),p+.06+rand()*.10,z+Math.sin(a+.38)*(r+.09)*.76]
      const tip=[Math.cos(a+.69)*(r+.10),p+.10,z+Math.sin(a+.69)*(r+.10)*.76]
      limb(wood,0xae9880,start,mid,.065+rand()*.094)
      limb(wood,0xb0a184,mid,tip,.052)
    }
    for(let i=0;i<14;i++){
      const a=rand()*TAU,r=.95+rand()*.73
      part('stone',stone,i%2?0x7c8c68:0x676c56,Math.cos(a)*r,.10,-.83+Math.sin(a)*r*.69,.36,.23,.42,.1,a,.1)
    }
    const eggShape=new T.LatheGeometry([[0,0],[.20,.02],[.34,.11],[.39,.31],[.36,.49],[.26,.68],[.115,.83],[0,.86]]
      .map(([x,y])=>new T.Vector2(x,y)),22)
    forms.egg=eggShape
    for(const [x,z,s,tilt,clr] of [[-.52,-.84,.87,-.19,0xbcc8ab],[.16,-1.25,1.04,.07,0xc0c7a3],[.61,-.67,.74,.22,0xa7bfa8],[-.10,-.28,.67,.09,0xc4c3a5]]){
      part('egg',living,clr,x,.07,z,s,s,s,.05,rand(),tilt)
      // Subtle overlapping scales on one side catch the sidelight.
      for(let j=0;j<9;j++){
        const a=.2+j*.24,r=.26*s,y=.24*s+Math.sin(j*.48)*.047
        part('stone',stone,0x83958a,x+Math.sin(a)*r,y,z+Math.cos(a)*r,.048*s,.049*s,.03*s,0,a,-.18)
      }
    }
  }
  for(const [m,list] of buffers){
    const geometry=mergeGeometries(list),mesh=new T.Mesh(geometry,m)
    mesh.receiveShadow=true;mesh.castShadow=false;mesh.name=m.name;root.add(mesh)
    for(const g of list)g.dispose()
  }
  const used=new Set(root.children.map(o=>o.geometry))
  for(const shape of Object.values(forms))if(!used.has(shape))shape.dispose()
  function dispose(){
    for(const mesh of root.children){if(mesh.isInstancedMesh)mesh.dispose();mesh.geometry.dispose()}
    for(const m of materials)m.dispose()
    for(const t of maps)t.dispose()
  }
  return {root,living,dispose}
}

function flowMap(){
  const size=96,rand=seeded(14931),data=new Uint8Array(size*size*2)
  const lattice=[6,12,24,48].map(n=>Float32Array.from({length:n*n},()=>rand()))
  function field(x,y,n,nodes){
    const a=Math.floor(x),b=Math.floor(y),fx=x-a,fy=y-b
    const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
    const at=(dx,dy)=>nodes[((b+dy)%n)*n+(a+dx)%n]
    return T.MathUtils.lerp(T.MathUtils.lerp(at(0,0),at(1,0),u),T.MathUtils.lerp(at(0,1),at(1,1),u),v)
  }
  // A second channel holds the connected cracks in a heat-fractured surface.
  // Sampling both together keeps the warning, flame and fading scar in one atlas.
  const sites=Float32Array.from({length:72},()=>.16+rand()*.68)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let value=0
    for(let k=0;k<4;k++){const n=6<<k;value+=[.50,.27,.16,.07][k]*field(x*n/size,y*n/size,n,lattice[k])}
    const u=x/16+(value-.5)*.65,v=y/16+(value-.5)*.39
    const cx=Math.floor(u),cy=Math.floor(v)
    let near=9,second=9
    for(let j=cy-1;j<=cy+1;j++)for(let i=cx-1;i<=cx+1;i++){
      const k=2*(((j+6)%6)*6+(i+6)%6)
      const d=(i+sites[k]-u)**2+(j+sites[k+1]-v)**2
      if(d<near){second=near;near=d}else if(d<second)second=d
    }
    const seam=1-clamp((Math.sqrt(second)-Math.sqrt(near))/.126,0,1)
    const at=2*(y*size+x)
    data[at]=Math.round(255*value);data[at+1]=Math.round(255*seam)
  }
  const noise=new T.DataTexture(data,size,size,T.RGFormat,T.UnsignedByteType)
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=T.LinearFilter
  noise.generateMipmaps=true;noise.minFilter=T.LinearMipmapLinearFilter;noise.needsUpdate=true
  return noise
}
const gpu=`
  uniform vec3 muzzle,base,axis,shelter,body;
  uniform vec3 hot,flame,coal;
  uniform float clock,phase,stage,reach,mark,markAge,timeAlive,dragonScale;
  uniform sampler2D flow;
  vec3 rightward(){return vec3(axis.z,0.,-axis.x);}
  // Match the lateral damage test in Simulation::inFire, in metres.
  float fireRadius(float along){return .93*dragonScale+.23*along;}
  vec3 streamCenter(float s){
    vec3 b=base+axis*(s*reach);
    b.y=mix(muzzle.y,max(.49,min(.80,muzzle.y*.34)),pow(s,.82));
    b.xz+= (muzzle.xz-base.xz)*(1.-smoothstep(0.,.27,s));
    return b;
  }
`
const display=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
function shader(u,vertexShader,fragmentShader,extras={}){
  return new T.ShaderMaterial({uniforms:u,vertexShader:gpu+vertexShader,fragmentShader:gpu+fragmentShader,
    depthWrite:false,transparent:true,...extras})
}
function flameStream(u){
  const positions=[],layers=[],indices=[],steps=30
  for(let layer=0;layer<3;layer++){
    const offset=positions.length/3
    for(let j=0;j<=steps;j++)for(const side of [-1,1]){
      positions.push(j/steps,side,0);layers.push(layer)
    }
    for(let j=0;j<steps;j++){const n=offset+j*2;indices.push(n,n+1,n+2,n+2,n+1,n+3)}
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('layer',new T.Float32BufferAttribute(layers,1))
  geometry.setIndex(indices)
  const material=shader(u,`
    attribute float layer;
    varying vec3 plume;
    void main(){
      float s=position.x,edge=position.y;
      vec3 core=streamCenter(s);
      float angle=layer*1.0472+.23*sin(s*11.-clock*3.+layer*2.1);
      float width=mix(.087,fireRadius(s*reach)*.88,smoothstep(0.,.33,s));
      float height=min(width*.84,max(.14,core.y-.075));
      float curl=sin(s*15.-clock*6.+layer)*.14*s;
      vec3 v=core+rightward()*width*(edge*cos(angle)+curl);
      v.y+=height*edge*sin(angle);
      plume=vec3(s,edge,layer);
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
    }`,`
    varying vec3 plume;
    void main(){
      float s=plume.x,u=plume.y,k=plume.z;
      float eddy=texture2D(flow,vec2(s*1.62-clock*.67+k*.27,u*.54+k*.18+clock*.037)).r;
      float tongues=texture2D(flow,vec2(s*3.21-clock*.92,eddy*.42+u*.48+k*.21)).r;
      float curled=u+.13*s*sin(s*17.-clock*6.2+k*1.7);
      float inner=1.-abs(curled);
      float wave=.54*eddy+.46*tongues;
      float pockets=smoothstep(.27,.59,wave);
      float rim=1.-smoothstep(.42,1.,abs(curled)+(.50-wave)*1.45);
      float tip=1.-smoothstep(.72+.21*pockets,1.,s);
      // A narrow hot jet expands into distinct orange tongues. Their darker
      // gaps let the dragon and the wizard remain visible through the edges.
      float braid=inner*.64+wave*.75+.12*(1.-s);
      float tongue=smoothstep(.63,1.03,braid);
      float core=smoothstep(.99,1.24,braid)*(.91-.48*s);
      vec3 c=mix(coal*.72,flame*1.47,tongue);
      c=mix(c,hot*2.75,core);
      float opacity=rim*tip*(.24+.50*pockets)*(.6+.40*tongue);
      if(opacity<.022)discard;
      gl_FragColor=vec4(c,opacity);
      `+display+`
    }`,{side:T.DoubleSide,forceSinglePass:true})
  const mesh=new T.Mesh(geometry,material);mesh.name='Dragon breath • three folded flame sheets';mesh.renderOrder=2
  return mesh
}
function groundLane(u){
  const geometry=new T.PlaneGeometry(1,1,1,24)
  const material=shader(u,`
    uniform vec3 markBase,markAxis;
    varying vec2 lane;
    void main(){
      lane=vec2(uv.x*2.-1.,uv.y);
      vec3 center=markBase+markAxis*(uv.y*mark);
      float width=fireRadius(uv.y*mark);
      vec3 v=center+vec3(markAxis.z,0.,-markAxis.x)*(lane.x*width);
      v.y=.061;
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
    }`,`
    varying vec2 lane;
    uniform float warning,attacking;
    void main(){
      float across=abs(lane.x),t=lane.y,rad=fireRadius(t*mark);
      float fromEdge=(1.-across)*rad;
      float edge=1.-smoothstep(.024,.082,fromEdge);
      float tip=1.-smoothstep(.018,.084,(1.-t)*mark);
      vec2 surface=texture2D(flow,vec2(t*mark*.31,lane.x*rad*.31)).rg;
      float striation=surface.r;
      float fissure=smoothstep(.18,.86,surface.g);
      float deposit=smoothstep(.018,.18,fromEdge)*(.42+.58*striation);
      float pattern=pow(max(0.,cos(t*mark*1.9-across*4.8-clock*(warning>0.?3.:.15))),7.);
      vec3 c;
      float alpha;
      if(warning>.5){
        float pulse=(.78+.16*sin(clock*7.))*(.65+.35*phase);
        c=mix(vec3(.57,.052,.011),vec3(1.66,.54,.16),max(edge,tip));
        alpha=pulse*(.15+.11*striation+.65*max(edge,tip)+.35*pattern*(.38+.62*across));
        // A single chevron sweeps from the jaw to the end of the danger lane.
        // Its arrival coincides with ignition, even when a wall shortens the cast.
        float remaining=(t-phase)*mark+abs(lane.x)*min(.52,mark*.09);
        float cursor=1.-smoothstep(.055,.16,abs(remaining));
        c=mix(c,hot*1.72,cursor);
        alpha=max(alpha,cursor*.85);
      }else if(attacking>.5){
        c=mix(coal,flame*1.92,fissure*(.4+.6*striation));
        alpha=.075+.37*edge+.62*fissure*deposit;
      }else{
        float ash=(.34+.66*smoothstep(.33,.66,striation))*(1.-smoothstep(.68,1.,across));
        float cooling=1.-smoothstep(.1,1.76,markAge+.38*(1.-striation));
        c=mix(vec3(.04,.028,.019),flame*1.84,fissure*cooling);
        alpha=(ash*.44+.63*fissure*deposit)*(1.-smoothstep(.38,2.55,markAge));
      }
      gl_FragColor=vec4(c,alpha*(smoothstep(0.,.035,t)+.22)*(1.-smoothstep(.993,1.,t)));
      `+display+`
    }`,{side:T.DoubleSide,forceSinglePass:true})
  const mesh=new T.Mesh(geometry,material);mesh.name='Dragon breath • danger edges and cooling ash';mesh.renderOrder=1
  return mesh
}
function embers(u){
  const count=104,rand=seeded(331),seeds=[]
  for(let i=0;i<count;i++)seeds.push((i+.5)/count,rand(),rand())
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const material=shader(u,`
    varying float strength,smoke,spin,luck;
    void main(){
      float k=position.x,r=position.y,j=position.z;
      float f=fract(r+clock*(.38+j*.26)),a=k*6.283185*13.+clock*.42;
      vec3 p=muzzle;
      smoke=0.;luck=j;strength=sin(f*3.14159);
      float diam=.035+j*.068;
      if(stage<1.5){
        float w=fract(r+clock*(.13+.09*j));a=k*6.28318+clock*.23;
        p=muzzle+axis*(w*.64)+vec3(cos(a)*w*.30,w*.41,sin(a)*w*.26);
        smoke=1.;diam=.10+.29*w;strength=sin(w*3.14159)*(.15+.22*max(0.,sin(clock*1.03)));
        if(k>.23)strength=0.;
      }else if(stage<2.5){
        float t=clamp(phase*1.5-j*.34,0.,1.);a=k*6.283185*3.;
        p=shelter+vec3(cos(a)*(1.+2.3*t),.055+t*(1.3+j*1.7)-2.34*t*t,sin(a)*(1.+1.52*t));
        p.y=max(.049,p.y);smoke=step(.73,j);diam+=smoke*.35*t;strength=sin(t*3.14159)*.78;
        if(k>.65){
          // A short pulse of breath leaves the actual open jaws during the roar.
          float q=clamp((phase-.23-j*.19)*2.75,0.,1.);
          p=muzzle+axis*q*(1.5+j*.75)+rightward()*cos(a)*q*.46;
          p.y+=q*(.31+.36*sin(a));smoke=1.;diam=.12+.44*q;
          strength=sin(q*3.14159)*.46;
        }
      }else if(stage<4.5){
        float inward=1.-f;
        p=muzzle+axis*(inward*(.59+1.62*j))+rightward()*cos(a+inward*3.)*.89*inward;
        p.y+=sin(a+inward*3.)*inward*.83;
        strength*=.54+.44*phase;diam*=.78;
      }else if(stage<5.5){
        float s=f*.98;
        p=streamCenter(s);float w=fireRadius(s*reach)*s;
        p+=rightward()*(sin(a)*w*.83);
        smoke=step(.78,k);p.y+=sin(a*.61+j*6.)*w*.20+smoke*(.17+.44*s);
        diam=mix(.038+.077*j,.18+s*.49,smoke);strength*=mix(.94,.39,smoke);
      }else{
        float t=clamp(phase*1.38-j*.29,0.,1.);a=k*6.28318*5.;
        p=body+vec3(cos(a)*(.37+t*1.26),.44+t*(1.7+j*1.4)-2.2*t*t,sin(a)*(.47+t*1.1));
        p.y=max(.05,p.y);smoke=step(.71,k);diam+=smoke*.29*t;strength=sin(t*3.14159)*.61;
      }
      spin=a+clock*.9;
      vec4 eye=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(diam*660./max(.12,-eye.z),1.,mix(9.,32.,smoke));
      strength*=smoothstep(.16,.75,-eye.z);
    }`,`
    varying float strength,smoke,spin,luck;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;float radial=dot(p,p);
      if(radial>1. || strength<.02)discard;
      vec2 rot=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p;
      float sprite=1.-smoothstep(.32,1.,abs(rot.x)*1.74+abs(rot.y)*.79);
      float n=texture2D(flow,p*.28+vec2(luck,clock*.046)).r;
      float billow=(1.-radial)*(.26+.73*n);
      vec3 c=mix(mix(flame*1.9,hot*3.2,luck),mix(vec3(.16,.14,.13),vec3(.42,.38,.33),n),smoke);
      gl_FragColor=vec4(c,mix(sprite,billow,smoke)*strength);
      `+display+`
    }`)
  const points=new T.Points(geometry,material);points.name='Dragon breath • sparks and rolling ash';points.renderOrder=3
  return points
}

export function createDragonLair(scene,map){
  const id=typeof map==='number'?map:mapNames.indexOf(typeof map==='string'?map:map?.name||'')
  const index=id===4?4:clamp(id|0,0,2),palette=fireColors[index]
  const root=new T.Group();root.name='Dragon encounter environment';root.visible=false;scene.add(root)
  const sweep=new T.Mesh(new T.RingGeometry(8.15,8.5,96).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:index===4?0xffbe52:0xff732d,side:T.DoubleSide}))
  sweep.frustumCulled=false;root.add(sweep)
  const treasure=scenery(index);root.add(treasure.root)
  const vec=()=>({value:new T.Vector3()})
  const u={muzzle:vec(),base:vec(),axis:vec(),shelter:vec(),body:vec(),markBase:vec(),markAxis:vec(),
    dragonScale:{value:1},clock:{value:0},timeAlive:{value:0},stage:{value:0},phase:{value:0},reach:{value:0},mark:{value:0},
    markAge:{value:9},warning:{value:0},attacking:{value:0},flow:{value:flowMap()},
    hot:{value:new T.Color(palette[0])},flame:{value:new T.Color(palette[1])},coal:{value:new T.Color(palette[2])}}
  const stream=flameStream(u),lane=groundLane(u),particles=embers(u)
  for(const obj of [stream,lane,particles]){
    obj.geometry.boundingSphere=new T.Sphere()
    root.add(obj)
  }
  // Keep the lighting layout fixed. Adding a light on wake would switch
  // every visible character to a fresh shader variant during combat.
  const practical=new T.PointLight(palette[1],0,8,2)
  practical.name='Dragon encounter • pooled practical light';practical.castShadow=false;scene.add(practical)
  const axis=u.axis.value,base=u.base.value,muzzle=u.muzzle.value,body=u.body.value,shelter=u.shelter.value
  const impact=new T.Vector3(),scratch=new T.Vector3()
  let time=0,last=0,elapsed=0,ash=4,lairPlaced=false
  function bounds(mesh,a,b,r){
    const s=mesh.geometry.boundingSphere
    s.center.addVectors(a,b).multiplyScalar(.5);s.radius=.5*a.distanceTo(b)+r
  }
  function update(data,dt,mouthWorldVector){
    // Pose the sleeping dragon even before the gate starts its wake timer.
    const state=data[1850]===0&&data[1990]>0?1:data[1850]|0
    root.visible=state>0 && state!==10
    if(!root.visible){
      practical.intensity=0
      last=0;ash=4;lairPlaced=false
      return
    }
    const delta=clamp(Number.isFinite(dt)?dt:0,0,.15)
    time+=delta;elapsed=state===last?elapsed+delta:0
    const phase=clamp(data[1857]||0,0,1)
    body.set(data[1851],0,data[1852]);shelter.set(data[1858],0,data[1859])
    if(!lairPlaced){
      treasure.root.rotation.y=Math.atan2(data[1853]||0,data[1854]||1);lairPlaced=true
    }
    treasure.root.position.copy(shelter)
    treasure.root.visible=!(index===1&&data[3300])
    sweep.visible=state===14
    sweep.position.copy(body);sweep.position.y=.11
    sweep.material.opacity=.62+.38*Math.cos(phase*29)
    axis.set(data[1860]||0,0,data[1861]||0)
    if(axis.lengthSq()<.01)axis.set(data[1853]||0,0,data[1854]||1)
    axis.normalize()
    const scale=data[1992]||1;u.dragonScale.value=scale
    const father=data[1990]===5
    u.hot.value.setHex(father?0xffe5ae:palette[0])
    u.flame.value.setHex(father?0xff341e:palette[1])
    u.coal.value.setHex(father?0x910725:palette[2])
    base.copy(body).addScaledVector(axis,2.2*scale)
    const nominal=Math.max(0,data[1862]||0),clipped=data[1864]
    const reach=clamp(Number.isFinite(clipped)?clipped:nominal,0,nominal)
    if(mouthWorldVector?.isVector3&&Number.isFinite(mouthWorldVector.x)&&Number.isFinite(mouthWorldVector.y)&&Number.isFinite(mouthWorldVector.z))muzzle.copy(mouthWorldVector)
    else{muzzle.copy(base);muzzle.y=1.84}
    const forward=scratch.subVectors(muzzle,base).dot(axis)
    if((state===4||state===5)&&forward>reach)muzzle.addScaledVector(axis,reach-forward)
    impact.copy(base).addScaledVector(axis,reach);impact.y=.69
    if(state===4||state===5){
      u.markBase.value.copy(base);u.markAxis.value.copy(axis);u.mark.value=reach;ash=state===5?0:4
    }else ash=Math.min(4,ash+delta)
    u.clock.value=time;u.timeAlive.value=elapsed;u.stage.value=state;u.phase.value=phase;u.reach.value=reach
    u.warning.value=state===4?1:0;u.attacking.value=state===5?1:0;u.markAge.value=ash
    const dx=data[32]-body.x,dz=data[33]-body.z
    // In co-op the second wizard can be fighting across the entire arena.
    const nearby=data[2438]===2||dx*dx+dz*dz<=52*52
    stream.visible=nearby&&state===5&&reach>.06
    lane.visible=nearby&&u.mark.value>.06&&(state===4||state===5||ash<2.55)
    particles.visible=nearby&&(state===1||state===2||state===4||stream.visible||state===6||state===7)
    if(stream.visible)bounds(stream,muzzle,impact,1.8*scale+reach*.25)
    if(lane.visible){
      scratch.copy(u.markBase.value).addScaledVector(u.markAxis.value,u.mark.value)
      bounds(lane,u.markBase.value,scratch,1.1*scale+u.mark.value*.25)
    }
    if(particles.visible){
      if(state===5)bounds(particles,muzzle,impact,2*scale+reach*.26)
      else if(state===2)bounds(particles,shelter,shelter,4.7)
      else bounds(particles,state===6||state===7?body:muzzle,state===6||state===7?body:muzzle,3.8)
    }
    const breath=.5+.5*Math.sin(time*1.2)
    treasure.living.emissiveIntensity=index===1?.58+breath*.37:index===2?.21+breath*.17:.10
    if(index===4)treasure.living.emissiveIntensity=.5+breath*.42
    if(state===2)treasure.living.emissiveIntensity+=Math.sin(phase*Math.PI)*.51
    practical.color.copy(u.flame.value)
    if(father&&(state===12||state===2)){
      practical.position.copy(muzzle);practical.position.y-=.62
      practical.intensity=12+9*Math.sin(phase*Math.PI)
    }else if(state===4){
      practical.position.copy(muzzle).addScaledVector(axis,.36);practical.position.y-=.06
      practical.intensity=2.2+phase*6.6
    }else if(state===5&&reach>.06){
      // Light the impacted wall during a short blast, or the bright heart of a long jet.
      practical.position.lerpVectors(muzzle,impact,reach<nominal-.25?.90:.30+.25*phase)
      practical.intensity=19+2.7*Math.sin(time*24)+1.2*Math.sin(time*39)
    }else if(ash<.8){
      practical.position.copy(u.markBase.value).addScaledVector(u.markAxis.value,u.mark.value);practical.position.y=.55
      practical.intensity=7*(1-ash/.8)
    }else{
      practical.position.copy(shelter);practical.position.y=1.16
      practical.intensity=(index===1?4.2:1.7)+breath*.55+(state===2?phase*1.8:0)
      // Rake light across folded wings, especially in the shadow of the forest arch.
      if(state===1||state===2){
        const sleep=state===1?1:1-phase
        practical.position.addScaledVector(axis,2.6*sleep)
        practical.position.y+=1.76*sleep
        practical.intensity+=sleep*(index===2?18:7)
      }
      if(index===2)practical.color.setHex(0xb1e5ad)
      if(index===0)practical.color.setHex(0xefbd78)
      if(index===4){
        practical.color.setHex(0x89dbff)
        practical.intensity+=state===1?5.6:1.5
      }
    }
    if(!nearby)practical.intensity=0
    last=state
  }
  function dispose(){
    scene.remove(root,practical);treasure.dispose()
    for(const obj of [stream,lane,particles,sweep]){obj.geometry.dispose();obj.material.dispose()}
    u.flow.value.dispose();practical.dispose();root.clear()
  }
  return {root,update,dispose}
}
