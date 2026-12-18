import * as T from 'three'
import garden from './Art/Garden.json'
import {embeddedBytes} from './embeddedBytes.js'

const {PI,sin,cos,max,min,abs,hypot,floor}=Math,tau=2*PI
const S=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp
function stream(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Four periodic fields for the sky, coast contours and fine spray. The
// off-grid octave offsets keep the water and the clouds independent.
function atlas(){
  const n=256,rnd=stream(6175),bytes=new Uint8Array(n*n*4)
  const field=Float32Array.from({length:n*n},rnd)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=(j*n+i)*4
    let sum=0
    for(let k=0;k<6;k++){
      const size=8<<k,scale=size/n
      const u=i*scale,v=j*scale,x=floor(u),y=floor(v)
      const a=(x+41*k)&255,b=(((x+1)%size)+41*k)&255
      const c=((y+k*31)&255)*n,d=((((y+1)%size)+k*31)&255)*n
      const f=(u-x)**2*(3-2*(u-x)),g=(v-y)**2*(3-2*(v-y))
      const val=mix(mix(field[a+c],field[b+c],f),mix(field[a+d],field[b+d],f),g)
      sum+=(val-.5)*(.52/(1<<k))
      if(k===0)bytes[p+1]=val*255
      if(k===2)bytes[p+2]=val*255
    }
    bytes[p]=min(255,max(0,(sum+.5)*255))
    bytes[p+3]=rnd()*255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

const common=`
  uniform sampler2D field;
  uniform sampler2D shadeMap;
  uniform float time;
  uniform float veil;
  const vec3 gold=vec3(1.,.46,.116);
  vec3 sun(){return normalize(vec3(-.17,.041+.136*smoothstep(0.,7.,time),-1.));}
  float dawn(){return smoothstep(.25,4.7,time);}
  float front(vec2 q){return length(q*vec2(1.,.64))+.63*sin(q.x*.79+q.y*.37)-max(0.,time-1.16)*7.1;}
  vec3 haze(vec3 color,vec3 p){
    vec3 ray=p-cameraPosition;
    float dust=exp(-1.6*max(0.,p.y)*.062);
    float fog=1.-exp(-.009*length(ray)*(.72+.91*dust));
    float light=pow(max(0.,dot(normalize(ray),sun())),8.);
    vec3 air=mix(vec3(.22,.24,.334),vec3(.255,.453,.58),dawn());
    air+=gold*light*(.29+.44*dawn());
    return mix(color,air,fog);
  }
  float occlusion(vec2 q){
    vec2 uv=q/64.+vec2(.5,.76);
    float shadow=texture2D(shadeMap,uv).a;
    return 1.-shadow*smoothstep(.0,.06,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)))*.83;
  }
`
const end=`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
const worldVertex=`
  varying vec3 p,n;
  void main(){
    p=position;
    n=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const skyVertex=`
  varying vec3 ray;
  void main(){
    ray=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
  }`
function mesh(scene,uniforms,geometry,vertexShader,fragmentShader,options={}){
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:common+fragmentShader+end,...options})
  const item=new T.Mesh(geometry,material)
  item.frustumCulled=false
  scene.add(item)
  return item
}

function sunrise(scene,u){
  const sky=mesh(scene,u,new T.SphereGeometry(1,32,18),skyVertex,`
    varying vec3 ray;
    void main(){
      vec3 v=normalize(ray);
      float h=max(0.,v.y),d=length(v-sun());
      vec3 upper=mix(vec3(.009,.018,.077),vec3(.028,.244,.53),dawn());
      vec3 horizon=mix(vec3(.48,.286,.23),vec3(1.,.588,.263),dawn());
      vec3 c=mix(upper,horizon,exp(-4.77*h));
      vec2 uv=v.xz*vec2(.25,.56)/(h+.098);
      vec3 n=texture2D(field,uv*.19+vec2(.007*time,0.)).rgb;
      vec3 a=texture2D(field,uv*.65+.21*n.rg).rgb;
      float bank=smoothstep(.46,.74,.56*n.r+.32*a.r+.12*a.g);
      vec3 cloud=mix(vec3(.126,.16,.284),vec3(1.,.614,.398),a.r+.24*dawn());
      c=mix(c,cloud,bank*.88*smoothstep(0.,.107,h));
      c+=gold*(.425*exp(-d*2.75)+1.95*exp(-d*10.));
      c+=vec3(1.32,.68,.22)*(2.51*exp(-d*24.)+6.*(1.-smoothstep(.042,.046,d)));
      gl_FragColor=vec4(c,1.);
    `,{side:T.BackSide,depthWrite:false})
  sky.renderOrder=-1
}

const streamX=z=>2.37*sin(z*.219)+.082*z+.103*sin(z*2.37)+.073*cos(z*1.39)
const bank=(x,z)=>abs(x-streamX(z))-(1.17+.42*cos(z*.42)+.131*sin(z*1.27))
function altitude(x,z){
  const shore=bank(x,z)
  const far=S(24,110,-z),rise=S(5,43,abs(x))
  const fold=sin(x*.213+z*.217)+.42*sin(.63*x-.27*z)+.23*sin(.46*x+.97*z)
  const crag=abs(sin(x*.079+.91*sin(z*.12))+.51*cos(z*.127+x*.062)+fold*.19)
  return -.24+S(-.83,.59,shore)*(.46+.063*fold)+S(1,14,shore)*(.73+.31*fold)+
    rise*(1.22+1.56*crag+.41*fold)+far*(4.5+crag*(6.4+.05*abs(x))+.74*fold)
}
function valley(scene,u,lite){
  const land=new T.PlaneGeometry(2,2,lite?142:214,lite?118:175)
  const pos=land.attributes.position
  for(let i=0;i<pos.count;i++){
    const a=pos.getX(i),b=(1+pos.getY(i))*.5
    const x=a*(16+157*a*a),z=17-44*b-182*b**4
    pos.setXYZ(i,x,altitude(x,z),z)
  }
  land.computeVertexNormals()
  mesh(scene,u,land,worldVertex,`
    varying vec3 p,n;
    float fault(vec2 q){
      vec2 cell=floor(q);
      float near=3.,next=4.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 tile=cell+vec2(float(i),float(j));
        vec2 random=texture2D(field,(tile+.5)/256.).ga;
        vec2 v=tile-q+random*.74+.13;
        float d=dot(v,v);
        next=min(next,max(d,near));
        near=min(d,near);
      }
      return sqrt(next)-sqrt(near);
    }
    void main(){
      vec3 v=normalize(n);
      vec3 grain=texture2D(field,p.xz*.113).rgb;
      vec4 detail=texture2D(field,p.xz*.762+.073*grain.rg);
      float light=.32+.75*max(0.,dot(v,normalize(vec3(-.44,.535,-.76))))+.23*grain.g;
      float edge=front(p.xz)+.8*grain.g+.4*detail.r;
      float green=1.-smoothstep(-2.,1.3,edge);
      vec3 salt=mix(vec3(.143,.119,.125),vec3(.8,.705,.644),grain.r+.21*detail.r);
      float dist=length(p-cameraPosition);
      if(green<.99&&dist<34.){
        float cracks=fault(p.xz*1.57+.23*grain.rg+.067*detail.rg);
        float footprint=min(.11,.32*fwidth(cracks));
        float seam=(1.-smoothstep(.006,.037+footprint,cracks))*(1.-smoothstep(5.,23.,dist));
        salt*=.74+.47*detail.g-.65*seam;
        salt+=vec3(.42,.219,.07)*seam*dawn();
      }
      vec3 turf=mix(vec3(.016,.074,.039),vec3(.256,.415,.039),smoothstep(.272,.713,.65*grain.r+.35*detail.r));
      turf*=.53+.57*detail.g+.56*detail.a;
      turf*=mix(1.,occlusion(p.xz),smoothstep(-.5,1.4,-edge));
      vec3 c=mix(salt,turf,green);
      vec3 stone=mix(vec3(.069,.062,.09),vec3(.367,.296,.248),grain.r);
      c=mix(c,stone,max(smoothstep(4.,10.,p.y),1.-smoothstep(.44,.81,v.y)));
      c=mix(c,vec3(.842,.867,.87),smoothstep(12.,19.,p.y+grain.r*4.)*smoothstep(.32,.8,v.y));
      c*=light*mix(vec3(.45,.46,.66),vec3(1.1,.97,.67),dawn());
      c*=.36+.64*smoothstep(0.,.216,p.y);
      c*=.73+.27*detail.a;
      c*=1.-.61*exp(-abs(p.z)*3.7-abs(abs(p.x)-1.65)*4.6);
      c+=vec3(1.,.64,.19)*exp(-abs(edge)*2.5)*smoothstep(1.,1.6,time)*2.45;
      gl_FragColor=vec4(haze(c,p),1.);
    `)
  const pool=new T.PlaneGeometry(100,122)
  pool.rotateX(-PI*.5);pool.translate(0,0,-44)
  mesh(scene,u,pool,worldVertex,`
    varying vec3 p;
    void main(){
      vec3 view=normalize(cameraPosition-p);
      vec2 q=p.xz*vec2(.092,.71);
      vec2 wave=texture2D(field,q+vec2(.005,-.09)*time).rg;
      vec2 ripples=texture2D(field,q*1.91+.05*wave+vec2(.01,.053)*time).rg;
      vec2 slope=(wave-.5)*.226+(ripples-.5)*.18;
      vec3 N=normalize(vec3(slope.x,1.,slope.y));
      vec3 r=reflect(-view,N);
      float shine=max(0.,dot(r,sun()));
      vec3 c=mix(vec3(.019,.033,.072),vec3(.003,.13,.163),dawn());
      vec3 sky=mix(vec3(.34,.417,.601),vec3(.573,.849,.957),dawn());
      float fringe=abs(p.x-2.37*sin(p.z*.219)-.082*p.z-.103*sin(2.37*p.z)-.073*cos(p.z*1.39));
      float shallows=smoothstep(.62,1.,fringe/(1.286+.42*cos(.42*p.z)+.131*sin(p.z*1.27))+.16*wave.g);
      c=mix(c,vec3(.092,.291,.118),shallows*.64*dawn());
      float ripple=wave.g*.38+ripples.g*.62;
      float fresnel=pow(1.-max(0.,dot(view,N)),3.);
      float trees=dawn()*smoothstep(.12,.38,abs(r.x)+.26*ripple);
      sky=mix(sky,vec3(.068,.142,.081),trees);
      c=mix(c,sky,min(.93,.084+fresnel));
      c*=.56+.73*ripple;
      // Intersect the reflected ray with the actual plane of the dial.
      if(p.z>0.&&r.z<-.05){
        vec2 gate=p.xy-r.xy*p.z/r.z-vec2(0.,1.37);
        float ring=abs(length(gate)-2.);
        c=mix(c,vec3(.166,.067,.019),.69*(1.-smoothstep(.095,.157,ring)));
        float gems=pow(max(0.,cos(7.*(atan(gate.y,gate.x)-1.5708))),21.);
        c+=gold*gems*exp(-ring*13.)*(.36+1.9*dawn());
      }
      c+=vec3(.211,.53,.408)*smoothstep(.78,.89,ripple)*(.12+shallows);
      c+=vec3(.435,.396,.183)*pow(ripple,6.)*dawn();
      c*=mix(1.,occlusion(p.xz),1.-smoothstep(-3.,0.,front(p.xz)));
      c+=gold*(.68*pow(shine,35.)+3.8*pow(shine,637.));
      c+=gold*exp(-abs(front(p.xz))*.87)*1.26;
      gl_FragColor=vec4(haze(c,p),1.);
    `)
}

// A model is built once per species. Small variations in wind, bearing,
// flowering time, height and colour are supplied per plant.
function nursery(){
  const vertices=[],tones=[]
  const point=(x,y,z)=>new T.Vector3(x,y,z)
  function face(a,b,c,tint){
    vertices.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    for(let j=0;j<3;j++)tones.push(...tint)
  }
  function limb(p,q,r,w,color,sides=5){
    const axis=q.clone().sub(p).normalize()
    const right=point(-axis.y,axis.x,0).normalize()
    const up=right.clone().cross(axis)
    const at=(origin,i,radius)=>origin.clone().addScaledVector(right,radius*cos(i*tau/sides)).addScaledVector(up,radius*sin(i*tau/sides))
    for(let j=0;j<sides;j++){
      const a=at(p,j,r),b=at(p,j+1,r),c=at(q,j,w),d=at(q,j+1,w)
      face(a,b,c,color);face(b,d,c,color)
    }
  }
  function plant(scene,u,roots,kind){
    if(!roots.length)return
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('tone',new T.Float32BufferAttribute(tones,3))
    g.setAttribute('foot',new T.InstancedBufferAttribute(new Float32Array(roots),4))
    g.instanceCount=roots.length/4
    g.computeVertexNormals()
    const lily=kind==='lily'
    const shader=`
      attribute vec4 foot;
      attribute vec3 tone;
      varying vec3 shade,location;
      void main(){
        float r=fract(dot(foot.xz,vec2(1.719,.577)));
        float a=r*6.283185;
        mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
        float young=1.-smoothstep(-4.-r*2.,-.12,front(foot.xz));
        if(young<=0.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec3 local=position;
        local.xz=spin*local.xz;
        local.xz*=.61+.39*young;
        float gust=sin(dot(foot.xz,vec2(1.32,.67))+time*1.55)+.31*sin(time*3.1+.37*a);
        local.x+=local.y*local.y*gust*${kind==='herb'||kind==='fern'?'.109':'.028'};
        ${kind==='willow'?`
          float flutter=sin(5.14*time+26.*local.x+9.*local.z);
          float canopy=smoothstep(.23,.49,local.y);
          local.x+=.01*flutter*canopy;
          local.z+=.014*gust*canopy;
        `:''}
        ${lily?`
          // The pads float first. The cup lifts out of the water, then
          // the petals turn outward around their attachment at the stem.
          if(position.y>.136){
            float radius=length(local.xz);
            float turn=(1.-smoothstep(.39,1.,young))*.83;
            float sprout=max(0.,radius-.064);
            local.xz*=1.-sprout*(1.-cos(turn))/max(radius,.01);
            local.y+=sin(turn)*sprout;
          }
          local.y+=.018+.016*sin(time*2.1+r*6.28);
        `:''}
        location=foot.xyz+local*(foot.w*young);
        ${lily?'':'location.y-=.032;'}
        vec3 N=normal;
        N.xz=spin*N.xz;
        float top=clamp(local.y,0.,1.);
        float light=.45+.38*abs(dot(N,normalize(vec3(-.63,.48,-.7))))+.22*r;
        shade=tone*light*(${lily?'.98':'.37'}+top*.93);
        shade*=mix(vec3(.72,.862,.721),vec3(1.28,1.,.75),r);
        shade+=tone*.71*max(0.,dot(normalize(vec3(-.58,.55,-.61)),N))*(.29+top);
        gl_Position=projectionMatrix*viewMatrix*vec4(location,1.);
      }`
    mesh(scene,u,g,common+shader,`
      varying vec3 shade,location;
      void main(){
        vec2 uv=location.xy*.47+location.zy*vec2(.263,.29);
        vec3 grain=texture2D(field,uv).rgb;
        vec3 detail=texture2D(field,uv*3.67+grain.rg*.142).rgb;
        vec3 c=shade*(.49+.6*grain.g+.47*detail.g);
        ${kind==='oak'||kind==='cherry'?'if(shade.r+shade.g>.144&&grain.b+.66*detail.g<.266)discard;':''}
        c*=.51+.49*occlusion(location.xz);
        gl_FragColor=vec4(haze(c,location),1.);
      `,{side:T.DoubleSide}).name=kind
  }
  // Read the editable Blender studies as indexed positions and pigment.
  // Expand face corners once for faceted normals on every instance.
  function specimen(key){
    const bytes=embeddedBytes(garden[key])
    const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    const first=2+9*data.getUint16(0,true)
    for(let i=first;i<data.byteLength;i+=2){
      const offset=2+9*data.getUint16(i,true)
      for(let j=0;j<3;j++){
        vertices.push(data.getInt16(offset+2*j,true)/16384)
        tones.push((data.getUint8(offset+6+j)/255)**2.2)
      }
    }
  }
  return {point,face,limb,plant,specimen}
}

function woods(scene,u,lite){
  const rnd=stream(4261)
  const map=document.createElement('canvas')
  map.width=map.height=512
  const ctx=map.getContext('2d')
  const shadows=u.shadeMap.value=new T.CanvasTexture(map)
  shadows.flipY=false
  function shadow(x,z,h){
    ctx.save()
    ctx.translate((x+32)*8,(z+48.64)*8)
    ctx.scale(h*4.83,h*8.31)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(255,255,255,.96)')
    g.addColorStop(.51,'rgba(255,255,255,.55)')
    g.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=g
    ctx.fillRect(-1,-1,2,2)
    ctx.translate(.36,.66)
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  // The first close plants along both banks are the three specimens
  // from Art/Astra/Garden.blend. Leave an aisle to see the sun and dial.
  for(const kind of ['willow','fern','lily']){
    const {specimen,plant}=nursery()
    specimen(kind)
    const roots=[],random=stream(4346)
    if(kind==='willow'){
      for(const [x,z,h] of [[4.48,-.62,4.19],[-4.31,-.86,4.36],[-6.89,4.1,3.78],[6.61,4.04,4.13],
        [2.83,-7.9,5.48],[-6.98,-11,4.48],[4.1,-17,5.04],[-4.74,-16.3,5.67]]){
        roots.push(x,altitude(x,z)-.07,z,h)
        shadow(x,z,h)
      }
    }else if(kind==='fern'){
      for(let i=0;i<(lite?27:62);i++){
        const z=6.27-random()*19.43
        const x=streamX(z)+(i%2?1:-1)*(1.68+.43*cos(z*.42)+.98*random())
        if(z>3.86&&abs(x)<1.87)continue
        roots.push(x,altitude(x,z),z,.26+.44*random())
      }
    }else{
      for(const [x,z,size] of [[.14,1.79,.61],[.66,2.42,.52],[1.17,3.13,.72],[1.85,4.25,.52],
        [2.66,2.23,.55],[2.31,1.77,.47],[1.94,.58,.63],[-1.27,-.83,.67],[.23,-1.28,.5]])roots.push(x,0,z,size)
      for(let i=0;i<(lite?7:18);i++){
        const z=-1.74-random()*13.2
        roots.push(streamX(z)+(i%2?1:-1)*(.71+.37*cos(z*.42)),0,z,.36+.52*random())
      }
    }
    if(kind==='lily')for(let i=0;i<roots.length;i+=4)shadow(roots[i],roots[i+2]+.03,roots[i+3]*1.28)
    plant(scene,u,roots,kind)
  }
  const trunk=[.082,.036,.016]
  const leaf=[.117,.296,.045]
  const shape=new T.IcosahedronGeometry(1)
  const poles=shape.attributes.position
  // A distant fir belt wraps the hills. Flowering trees on the near
  // bank have forking branches and dozens of small overlapping crowns.
  for(const kind of ['fir','oak','cherry']){
    const roots=[],pine=kind==='fir',bloom=kind==='cherry'
    const {point,face,limb,plant}=nursery()
    const density=lite?[398,26,54]:[874,67,129]
    for(let i=0;i<density[pine?0:bloom?1:2];i++){
      const x=(rnd()-.5)*(pine?123:57),z=10-rnd()*(pine?107:53)
      const dist=hypot(x,z*.63)
      if(bank(x,z)<1.3||dist<(pine?19:7.63)||abs(x)<7.95&&z>2||abs(x)<2.7&&z>-15)continue
      if(pine&&z>-3&&abs(x)<24)continue
      const height=pine?1.7+3.1*rnd():2.1+rnd()*3.2
      roots.push(x,altitude(x,z)-.14,z,height)
    }
    for(let i=0;i<roots.length;i+=4)shadow(roots[i],roots[i+2],roots[i+3])
    if(pine){
      limb(point(0,0,0),point(0,.82,0),.038,.01,trunk,4)
      for(let j=0;j<5;j++){
        const h=.16+j*.145,r=.243-j*.029
        for(let i=0;i<8;i++){
          const v=k=>point(cos(k*PI/4)*r,h+.037*rnd(),sin(k*PI/4)*r)
          face(v(i),v(i+1),point(0,h+.296,0),[.014+j*.009,.112+j*.017,.067])
        }
      }
    }else{
      function spray(x,y,z,r,color){
        const center=point(x,y,z)
        const corner=i=>point(poles.getX(i)*r,poles.getY(i)*r*.8,poles.getZ(i)*r).add(center)
        for(let j=0;j<poles.count;j+=3)face(corner(j),corner(j+1),corner(j+2),color)
        for(let j=0;j<(lite?0:4);j++){
          const a=j*2.4,b=rnd()-.45
          const tip=center.clone().add(point(cos(a)*r,b*r,sin(a)*r))
          const v=point(-sin(a)*r*.46,.21*r,cos(a)*r*.46)
          face(tip.clone().add(v),tip.clone().sub(v),tip.clone().add(point(.24*r,.56*r,.46*r)),color)
        }
      }
      const fork=point(-.067,.28,.024)
      const base=point(-.018,.118,-.006)
      limb(point(0,0,0),base,.082,.047,trunk,8)
      limb(base,fork,.047,.041,trunk,8)
      for(let j=0;j<5;j++){
        const a=j*tau/5
        limb(point(.164*cos(a),-.008,.155*sin(a)),base,.018,.03,trunk,4)
      }
      for(let i=0;i<(lite?6:8);i++){
        const a=i*2.399,d=.338-i*.028
        const joint=point(cos(a)*d*.59,.439+.024*i,sin(a)*d*.56)
        const end=point(cos(a)*d,.54+.038*i,sin(a)*d)
        limb(fork,joint,.026,.018,trunk)
        limb(joint,end,.018,.008,trunk)
        for(let j=0;j<(lite?4:5);j++){
          const b=j*2.4+a,r=.092+.063*rnd()
          const color=bloom&&j!==0?[.74+rnd()*.44,.147+rnd()*.22,.132+rnd()*.214]:
            j===0?[.026,.133,.021]:[.074+rnd()*.17,.237+rnd()*.233,.032]
          spray(end.x+r*cos(b)*.88,end.y+.05*j,end.z+r*sin(b)*.88,r,color)
        }
      }
    }
    plant(scene,u,roots,kind)
  }
  shape.dispose()

  for(const flower of [false,true]){
    const roots=[],{point,face,limb,plant}=nursery()
    const count=flower?(lite?553:1100):(lite?1970:5940)
    for(let i=0;i<count;i++){
      const x=(rnd()-.5)*24,z=13-31*rnd()
      if(bank(x,z)<.07)continue
      const h=flower?.23+.25*rnd():.09+.185*rnd()
      roots.push(x,altitude(x,z),z,h)
    }
    for(let j=0;j<(flower?5:9);j++){
      const a=j*2.4,r=.12+.39*rnd(),h=.44+.51*rnd()
      const dx=cos(a),dz=sin(a),w=.08+rnd()*.08
      const left=point(dx*r*.4-dz*w,h*.55,dz*r*.4+dx*w)
      const right=point(dx*r*.4+dz*w,h*.55,dz*r*.4-dx*w)
      face(point(0,0,0),left,right,[.05,.189,.017])
      face(left,right,point(dx*r,h*(flower?.49:1),dz*r),leaf)
    }
    if(flower){
      const cup=point(0,.82,0)
      limb(point(0,0,0),cup,.029,.012,leaf,3)
      for(let i=0;i<7;i++){
        const petal=(a,r,y)=>point(r*cos(a),y,r*sin(a))
        const a=i*tau/7
        const left=petal(a-.47,.16,.88),right=petal(a+.47,.16,.88)
        const tip=petal(a-.22,.244,.97),rim=petal(a+.22,.247,.96)
        face(cup,left,right,[1.38,.35,.028])
        face(left,right,tip,[1.89,.986,.326])
        face(tip,right,rim,[1.97,1.36,.54])
      }
    }
    plant(scene,u,roots,'herb')
  }
}

// The wreck's seven apertures fill with light. Joined once more, they
// hang over the river as a small stationary meridian in the new world.
function meridian(scene,u){
  const vertices=[],tint=[],rnd=stream(13067)
  function band(a,b,r,h,z,w,shade,count=56){
    const v=(i,j)=>[(r+(j===1||j===2?h:0))*cos(a+(b-a)*i/count),
      (r+(j===1||j===2?h:0))*sin(a+(b-a)*i/count)+1.37,z+(j>=2?w:0)]
    for(let i=0;i<count;i++)for(let j=0;j<4;j++){
      const k=(j+1)%4
      vertices.push(...v(i,j),...v(i,k),...v(i+1,j),...v(i,k),...v(i+1,k),...v(i+1,j))
      for(let t=0;t<6;t++)tint.push(shade)
    }
  }
  for(let j=0;j<7;j++){
    const a=PI/2+tau*j/7,b=a+tau/7
    band(a+.017,b-.017,1.895,.218,-.14,.24,.23,20)
    band(a+.012,b-.012,1.86,.053,-.14,.26,1.,20)
    band(a+.012,b-.012,2.105,.085,-.14,.26,.85,20)
    for(let i=1;i<15;i++){
      const t=a+i*tau/105
      band(t-.004,t+.004,1.934,i%5?.061:.142,.102,.031,.96,1)
    }
    band(a-.038,a+.038,1.812,.442,-.17,.321,.49,4)
    band(a-.026,a+.026,1.957,.133,.142,.025,3.,4)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('metal',new T.Float32BufferAttribute(tint,1))
  g.computeVertexNormals()
  mesh(scene,u,g,`
    attribute float metal;
    varying float copper;
    varying vec3 p,n;
    void main(){
      copper=metal;n=normal;p=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying float copper;
    varying vec3 p,n;
    void main(){
      vec3 view=normalize(cameraPosition-p);
      vec3 grain=texture2D(field,p.xy*.413).rgb;
      float rim=pow(1.-abs(dot(view,n)),3.);
      vec3 c=vec3(.166,.062,.021)*copper*(.61+grain.g);
      c+=gold*copper*(.82*rim+1.36*pow(abs(dot(n,normalize(vec3(-.57,.63,.59)))),21.));
      c+=gold*pow(max(0.,1.-abs(front(p.xz))*.36),4.)*dawn();
      if(copper>2.)c=vec3(2.6,2.1,.96);
      gl_FragColor=vec4(haze(c,p),1.);
    `,{side:T.DoubleSide})
  // Seven sparks leave the heart before pollen starts drifting above
  // the canopy. Their positions follow the shared film clock on seek.
  const data=Float32Array.from({length:1127*3},rnd)
  const dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.BufferAttribute(data,3))
  const points=new T.Points(dust,new T.ShaderMaterial({
    uniforms:u,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      uniform float screen;
      varying float alpha;
      void main(){
        float i=float(gl_VertexID);
        vec3 p=position*vec3(33.,7.,32.)-vec3(16.5,0.,19.);
        p.x+=.41*time+p.y*.51;
        p.y+=.49*sin(p.z+time*1.43);
        alpha=smoothstep(2.,4.9,time)*(.38+.36*sin(i+time*2.1));
        float scale=.046;
        if(i<7.){
          float a=i*6.283185/7.+1.570796;
          float t=smoothstep(.88+i*.032,2.91+i*.068,time);
          float radius=2.02*t+.163*(1.-t);
          a+=(1.-t)*(-2.8+time*2.74);
          p=vec3(cos(a)*radius,sin(a)*radius+1.37,.236+1.1*sin(t*3.14));
          alpha=1.;scale=.78;
        }
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(screen*scale/max(.3,-eye.z),2.,210.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=length(p);
        float shine=.86*exp(-d*9.)+2.1*exp(-d*64.);
        shine*=1.-smoothstep(.32,.5,d);
        gl_FragColor=vec4(1.,.79,.36,alpha*shine);
      }`
  }))
  points.frustumCulled=false;scene.add(points)
}

// Move through the cloud bank at the change of scale. Both cameras
// sample the same strata in view space so the cut stays inside the mist.
function clouds(scene,u){
  const cloud=mesh(scene,u,new T.SphereGeometry(1,24,16),`
    varying vec3 eye;
    void main(){
      eye=position;
      gl_Position=projectionMatrix*vec4(position,1.);
    }`,`
    varying vec3 eye;
    void main(){
      vec2 q=eye.xy/max(.01,-eye.z);
      float t=time-8.;
      float opacity=0.;
      vec3 sky=vec3(.09,.156,.225);
      for(int j=0;j<5;j++){
        float layer=float(j)*.25;
        vec2 uv=q*(.158+.28*layer)+vec2(layer*.341+t*.071,.23*t-.119*layer);
        vec3 soft=texture2D(field,uv).rgb;
        vec3 curl=texture2D(field,uv*2.53+.215*soft.rg).rgb;
        float body=.58*soft.r+.29*curl.r+.13*curl.g;
        float mass=smoothstep(.646,.963,body+.529*veil);
        vec3 shade=mix(vec3(.052,.119,.224),vec3(1.29,1.02,.812),smoothstep(.296,.776,body+q.y*.21));
        sky=mix(sky,shade,mass*.687);
        opacity+=mass*.48;
      }
      float alpha=mix(min(1.,opacity),1.,smoothstep(.62,.968,veil))*smoothstep(.0,.79,veil);
      sky+=gold*exp(-3.14*length(q-vec2(-.23,.21)))*.437;
      gl_FragColor=vec4(sky,alpha);
    `,{side:T.BackSide,transparent:true,depthTest:false,depthWrite:false})
  cloud.renderOrder=10
  return cloud
}

function orbit(scene,u){
  // The upper limb begins just over the cloud bank. Its iridescent
  // atmosphere is measured from the ray's closest approach to the globe.
  const sky=mesh(scene,u,new T.SphereGeometry(1,30,16),skyVertex,`
    varying vec3 ray;
    float stars(vec2 p){
      vec2 f=fract(p)-.5;
      vec2 seed=(floor(p)+.5)/256.;
      float key=texture2D(field,seed).a;
      float d=dot(f,f);
      return smoothstep(.94,1.,key)*exp(-d*(172.-key*133.));
    }
    void main(){
      vec3 v=normalize(ray);
      vec2 q=v.xy/max(.016,-v.z);
      vec3 mist=texture2D(field,q*.48).rgb;
      vec3 starscape=texture2D(field,q*1.24+.267*mist.rg).rgb;
      float arm=exp(-abs(.37*q.x-q.y+.078+.13*(mist.r-.5))*5.42);
      vec3 c=mix(vec3(.0018,.003,.012),vec3(.079,.11,.273),arm*pow(starscape.r,1.87));
      c+=vec3(.127,.055,.081)*pow(mist.r,3.14);
      c+=vec3(.65,.827,1.)*(stars(q*84.)*.93+stars(q*178.)*.316);
      float h=max(0.,length(cross(v,cameraPosition))-6.);
      vec3 tint=mix(vec3(.048,.34,1.),vec3(.03,.94,.633),smoothstep(-.5,.34,v.y));
      c+=tint*(1.52*exp(-h*17.)+.28*exp(-h*2.89)+.07*exp(-h*.68));
      vec2 flare=q-vec2(-.267,.197);
      float d=length(flare);
      float rise=1.-smoothstep(9.43,13.16,time);
      c+=gold*rise*(exp(-d*5.)+.64*exp(-abs(flare.y)*165.-abs(flare.x)*3.));
      c+=vec3(1.,.756,.439)*rise*(6.*exp(-d*56.)+.69*exp(-d*17.));
      gl_FragColor=vec4(c,1.);
    `,{side:T.BackSide,depthWrite:false})
  sky.renderOrder=-1
  // Triplanar sampling avoids a longitude seam or polar pinch. The
  // cloud bands drift independently and cast a displaced shadow.
  const globe=mesh(scene,u,new T.SphereGeometry(6,164,108),`
    varying vec3 p,local;
    void main(){
      local=position/6.;
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec3 p,local;
    vec3 sampleWorld(vec3 q,vec3 blend){
      return texture2D(field,q.xy).rgb*blend.z+
             texture2D(field,q.zy+vec2(.35,.513)).rgb*blend.x+
             texture2D(field,q.xz-vec2(.337,.704)).rgb*blend.y;
    }
    void main(){
      vec3 v=normalize(cameraPosition-p),n=normalize(p);
      vec3 q=normalize(local);
      vec3 blend=pow(abs(q),vec3(3.1));
      blend/=blend.x+blend.y+blend.z;
      vec3 sunward=normalize(vec3(-.772,.58,.54));
      float light=max(0.,dot(n,sunward));
      float rim=1.-max(0.,dot(n,v));
      vec3 flow=sampleWorld(q*.249+.478,blend);
      vec3 g=q+.19*(flow-.5);
      vec3 h=sampleWorld(g*.46,blend);
      vec3 a=sampleWorld(g*1.52+.174*h,blend);
      vec3 b=sampleWorld(g*4.17+.196*a,blend);
      vec3 f=sampleWorld(g*12.+.083*b,blend);
      float height=.53*h.r+.251*a.r+.143*b.r+.076*f.r-.026;
      float shelf=smoothstep(.392,.494,height);
      float island=smoothstep(.483,.493,height);
      float beach=smoothstep(.491,.51,height);
      float snow=smoothstep(.799,.993,abs(q.y)+.192*(h.r-.5)+.15*(b.g-.5));
      float glint=pow(max(0.,dot(v,reflect(-sunward,n))),41.);
      vec3 ocean=mix(vec3(.004,.032,.14),vec3(.013,.228,.277),shelf*shelf);
      ocean+=vec3(.007,.272,.241)*smoothstep(.47,.491,height);
      ocean+=vec3(1.,.898,.564)*glint*(.357+f.g*.39);
      vec3 green=mix(vec3(.009,.076,.034),vec3(.156,.433,.041),
        smoothstep(.24,.72,.42*a.r+.34*b.g+.24*f.r));
      vec3 earth=mix(vec3(.656,.521,.261),green,beach);
      float ridge=smoothstep(.574,.742,height+.113*(f.g-.5));
      earth=mix(earth,vec3(.244,.198,.157)*(.54+f.g),ridge);
      earth*=.67+.62*f.g+.21*f.b;
      earth=mix(earth,vec3(.89,.95,1.),smoothstep(.688,.779,height+.142*(f.g-.5)));
      vec3 c=mix(ocean,earth,island);
      c=mix(c,vec3(.875,.97,1.),snow);
      vec3 wind=q+vec3(time*.005,0.,0.)+.27*(flow.grb-.5);
      wind.x+=.16*sin(q.y*6.32+h.g*.42);
      vec3 soft=sampleWorld(wind*.622-.55,blend);
      vec3 cirrus=sampleWorld(wind*vec3(1.68,3.01,1.68)+.126*soft.gbr,blend);
      float cloud=.59*soft.r+.28*cirrus.r+.13*f.r;
      float vapor=smoothstep(.518,.689,cloud);
      c*=1.-.32*smoothstep(.48,.59,cloud);
      c=mix(c,vec3(.749,.861,.994)*(.62+.64*cirrus.r),vapor*.927);
      c*=vec3(.032,.054,.111)+vec3(1.27,1.21,1.16)*pow(light,.82);
      c+=vec3(.009,.062,.145)*pow(rim,1.6)*(.29+light);
      c=mix(c,vec3(.099,.56,1.2)*(.25+light),pow(rim,4.29));
      c+=vec3(.192,.849,1.29)*pow(rim,10.)*(.73+.97*light);
      gl_FragColor=vec4(c,1.);
    `)
  return globe
}

export function createHealedWorld(renderer,lite=false){
  const ground=new T.Scene(),space=new T.Scene(),lens=new T.PerspectiveCamera(52,1,.045,320)
  const field=atlas(),viewport=new T.Vector4()
  const uniforms={field:{value:field},shadeMap:{value:null},time:{value:0},veil:{value:0},screen:{value:720}}
  sunrise(ground,uniforms)
  valley(ground,uniforms,lite)
  woods(ground,uniforms,lite)
  meridian(ground,uniforms)
  const globe=orbit(space,uniforms)
  const overcast=[clouds(ground,uniforms),clouds(space,uniforms)]
  let linger=0
  return {
    prepare:()=>Promise.all([renderer.compileAsync(ground,lens),renderer.compileAsync(space,lens)]),
    draw(d,dt=0){
      const t=min(14,max(0,d[3414]*14))
      linger=t<14?0:linger+min(dt,.125)
      const time=uniforms.time.value=t+linger
      renderer.getViewport(viewport)
      lens.aspect=viewport.z/max(1,viewport.w)
      uniforms.screen.value=viewport.w*renderer.getPixelRatio()
      uniforms.veil.value=S(7.24,7.99,t)*(1-S(8.01,8.75,t))
      for(const layer of overcast)layer.visible=uniforms.veil.value>0
      if(t<8){
        const lift=S(3.04,8.43,t),pull=S(1.26,8.22,t)
        lens.fov=51+6*pull+18*(1-S(.47,.86,lens.aspect))
        lens.position.set(1.09-.61*S(-1,2.16,t)-1.8*pull,1.12+.74*pull+13.1*lift**2,7.38-1.11*S(-1,2.21,t)+9.24*pull)
        lens.lookAt(0,1.16+.72*lift,-.33-7.1*lift)
      }else{
        const high=S(8,14.25,t)
        const wide=max(1,1/lens.aspect)
        lens.fov=46
        const distance=7.97+11.77*high+(wide-1)*18.62*high
        lens.position.set(0,5.73*(1-high)+.25*high,distance)
        lens.rotation.set(0,0,0)
        globe.rotation.set(.31,.49+.277*high+.014*(time-8),-.256)
      }
      lens.updateProjectionMatrix()
      renderer.render(t<8?ground:space,lens)
    },
    dispose(){
      field.dispose();uniforms.shadeMap.value.dispose()
      for(const scene of [ground,space]){
        scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
        scene.clear()
      }
    }
  }
}
