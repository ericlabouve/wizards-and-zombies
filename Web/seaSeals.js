import * as T from 'three'
import {corruption,courtHeight} from './orreryHeight.js'

const {sin,cos,abs,PI,pow,max,min}=Math,turn=2*PI
const shell=0,brass=1,lip=2,water=3,pearl=4,ribbing=5,drift=6

// Author both batches in metres above the local floor, including the
// corners of the wardable sills on the slopes up to the Crown.
function surface(){
  const xyz=[],mark=[],tri=[],lift=[]
  let X,Z,C,S,heading
  function at(x,z,yaw){
    X=x;Z=z;C=cos(yaw);S=sin(yaw);heading=yaw/turn
  }
  function patch(kind,cols,rows,point){
    const base=xyz.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows
      const [x,y,z,l=u,h=v,shade=1]=point(u,v,heading)
      const a=X+C*x+S*z,b=Z-S*x+C*z
      xyz.push(a,courtHeight(a,b)+y,b)
      mark.push(kind,l,h,shade);lift.push(y)
      if(i&&j){
        const k=base+i+j*(cols+1)
        tri.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2)
      }
    }
  }
  function build(scene,name,options){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('mark',new T.Float32BufferAttribute(mark,4))
    geo.setAttribute('rise',new T.Float32BufferAttribute(lift,1))
    geo.setIndex(tri)
    if(!options.transparent)geo.computeVertexNormals()
    const mat=new T.ShaderMaterial({...options,side:T.DoubleSide,forceSinglePass:true})
    mat.userData.flat=true
    mat.userData.shoreline=true
    const mesh=new T.Mesh(geo,mat)
    mesh.name=name
    scene.add(mesh)
    return mesh
  }
  return {at,patch,build,indexCount:()=>tri.length}
}

function drop(b,lite,x,y,z,r,stretch=1){
  b.patch(pearl,lite?7:10,lite?4:6,(u,v,heading)=>{
    const a=u*turn,w=r*sin(PI*v)
    return [x+w*sin(a),y-r*stretch*cos(v*PI),z+w*cos(a),u+heading,v]
  })
}

// Ground the gallery in the new crust. Most of each drift lies against
// the side walls. The flat edge a hand can grab remains exposed.
function skirt(b,lite,site,index){
  b.at(site.x,site.z,site.yaw)
  const n=lite?40:80,d=(abs(site.x)<10?2.83:3.2)*.5
  const power=v=>Math.sign(v)*pow(abs(v),.364)
  b.patch(drift,n,lite?4:8,(u,v)=>{
    const a=turn*u,s=power(sin(a)),c=power(cos(a))
    const wind=.5+.244*sin(a*5+index)+.21*cos(a*11-index)+.063*sin(a*22)
    const scatter=.5+.5*cos(6*a+2*index)
    const width=.425+.79*wind+.14*scatter
    const pull=v*width-.154,soft=1.-v*v*(3.-2.*v)
    const top=.17+.67*wind+.068*scatter
    const h=top*soft-.108*v+.041*sin(23*a+7*v)*soft
    return [s*(site.width*.5+pull),h,c*(d+.086+pull)-d+.07,u,v,.92+.078*scatter]
  })
}

// All the wells, the relic and the chest cast soft permanent shadows
// baked into the contact term of the court's floor at scene construction.
function groundShade(scene,sites,layout){
  const geo=scene.getObjectByName('Mother of pearl')?.geometry
  if(!geo)return
  const {position,shore}=geo.attributes
  const shapes=sites.map(({x,z,yaw,width})=>{
    const reach=(abs(x)<10?2.83:3.2)*.5
    const c=cos(yaw),s=sin(yaw)
    return {x:x-reach*s,z:z-reach*c,w:width*.5,r:reach,c,s}
  })
  for(const place of [layout.chest,layout.relic,layout.altar])
    shapes.push({...place,w:.76,r:.64,c:1,s:0})
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    let cover=0
    for(const o of shapes){
      const dx=x-o.x,dz=z-o.z
      if(abs(dx)>5||abs(dz)>6)continue
      const q=abs(dx*o.c-dz*o.s)-o.w
      const f=abs(dx*o.s+dz*o.c)-o.r
      const contact=1.-T.MathUtils.smoothstep(max(q,f),-.16,.67)
      const stretch=max(abs((dx-.26)*o.c-(dz-.5)*o.s)-o.w,abs((dx-.26)*o.s+(dz-.5)*o.c)-o.r)
      cover=max(cover,.59*contact+.214*(1.-T.MathUtils.smoothstep(stretch,-.18,1.29)))
    }
    shore.setX(i,1-cover)
  }
  shore.needsUpdate=true
}

// An open scallop with a submerged well where the dead start their climb.
// The straight central span aligns with both their hands and the hex ward.
function breach(b,lite,site,index){
  const {x,z,yaw,width}=site,r=width*.5
  b.at(x,z,yaw)
  const {patch}=b,n=lite?20:36,rows=lite?4:6
  // Recess a little less against the two inner wing walls at x = ±10.
  const length=abs(x)<10?2.83:3.2
  const sill=(u,v)=>{
    const t=u*2-1,s=sin(PI*v)
    const line=5.5*t/(1+.13*v)+.15*s
    const depth=.045+.141*s+.044*cos(line*turn)*s+.091*t*t
    return [r*t*(.995+.04*s),1.12*v-.06*(1-v),depth,line,v,.72+.31*v]
  }
  patch(ribbing,n,lite?4:7,sill)
  patch(brass,n,2,(u,v)=>{
    const p=sill(u,1)
    p[1]+=.024*sin(PI*v)
    p[2]-=.226*v
    return p
  })
  patch(lip,lite?6:12,1,(u,v)=>{
    const p=sill(u,1)
    p[1]-=.851*v;p[2]-=.226+.075*v
    return p
  })

  // Folded side lips curl outward at the ward and sweep down to the pool.
  const corners=[]
  for(const side of [-1,1]){
    const sideLip=(u,v,face)=>{
      const s=sin(PI*u),ridge=sin(PI*v),a=turn*(u*3.5+v*.33)
      const h=1.12-.459*s+.31*u*u+.236*pow(1-u,8)+.057*sin(u*8.4)
      const w=r-.071*s+.118*ridge+.048*cos(a)*ridge
      const depth=.137-u*(length+.137)
      return [side*(w+(1-v)*face*.139),-.096+v*(h+.096),depth,3.5*u+v*.33,v,.76+.25*v]
    }
    corners.push(v=>sideLip(1,v,0))
    for(const sign of [-1,1])patch(sign<0?lip:shell,lite?10:14,rows,(u,v)=>sideLip(u,v,sign))
    patch(brass,lite?10:14,2,(u,v)=>{
      const p=sideLip(u,1,0)
      p[0]+=side*(v-.5)*.117;p[1]+=.026*sin(PI*v)
      return p
    })
    for(const end of [0,1])patch(lip,1,rows,(u,v)=>sideLip(end,v,u*2-1))
    const flute=(u,v)=>{
      const a=u*turn,radius=.126+.039*sin(PI*v)+.019*cos(5*a)
      return [side*r+radius*cos(a),v*1.41-.079,.13+radius*sin(a),u*5,v,.82]
    }
    patch(shell,lite?8:12,5,flute)
    patch(brass,lite?8:12,1,(u,v)=>{
      const p=flute(u,.927+.073*v)
      p[0]+=.014*cos(u*turn);p[2]+=.014*sin(u*turn)
      return p
    })
    patch(brass,lite?8:12,1,(u,v)=>{
      const p=flute(u,1)
      p[0]+=(side*r-p[0])*v;p[2]+=(.13-p[2])*v
      return p
    })
    drop(b,lite,side*r,1.389,.13,.126,1.12)
  }

  // Nine rounded lobes fan out from one hinge. The scallop is low enough
  // to see the galleries and the sea over the rear edge.
  function fan(u,v){
    const a=(u-.5)*2.23,f=(u-.5)*9
    const rib=.5+.5*cos(f*turn),w=.046+.954*v
    const h=1.41+.38*cos(a)+.104*rib
    return [r*sin(a)*w/ sin(1.115),.19+(h-.19)*v,
      -length+.14*sin(v*PI)+.045*pow(rib,2)*v,f,v,.59+.46*v]
  }
  patch(shell,lite?27:45,rows,fan)
  patch(brass,lite?27:45,1,(u,v)=>{
    const p=fan(u,1)
    p[1]+=.043*v;p[2]+=.012
    return p
  })
  // Stitch each back corner to the curved return at matching heights.
  for(const [side,edge] of corners.entries())patch(lip,2,rows,(u,v)=>{
    const p=fan(side,v),q=edge(v)
    p[0]+=(q[0]-p[0])*u;p[1]+=(q[1]-p[1])*u;p[2]+=(q[2]+.013-p[2])*u
    return p
  })
  patch(lip,4,1,(u,v)=>[r*(u*2-1),-.1+.46*v,-length+.042])
  patch(water,lite?5:8,lite?5:8,(u,v)=>{
    const t=u*2-1
    return [t*(r-.059*sin(v*PI)),.347+.05*t*t,-.195-v*(length-.195),t,v*2-1,index]
  })
}

// The two low horns outside a gate are part of its neighbouring walls.
// Leave the full playable span free once the membrane disappears.
function hinge(b,lite,half,side){
  const x=side*(half+.085),n=lite?9:14
  const spine=t=>x-side*.078*sin(PI*t)
  const fold=(u,v)=>{
    const a=u*turn,drift=.017*cos(5*a+v*3.2)+.045*cos(v*turn)
    const r=.337-.168*v+drift,h=.48-.307*v+drift
    return [spine(v)+r*cos(a),1.885*v-.128,h*sin(a),5*u+v*.5,v,.77+.22*v]
  }
  b.patch(shell,n,lite?5:7,fold)
  for(const y of [.197,.858,.982]){
    if(lite&&y===.858)continue
    b.patch(brass,n,1,(u,v)=>{
      const p=fold(u,y+.024*v)
      p[0]+=.013*cos(u*turn);p[2]+=.013*sin(u*turn)
      return p
    })
  }
  b.patch(brass,n,2,(u,v)=>{
    const p=fold(u,1)
    p[0]+=(spine(1)-p[0])*v;p[2]*=1-v;p[1]+=.058*sin(PI*v)
    return p
  })
  drop(b,lite,spine(1),1.897,0,.159)
}

// Each medallion is drawn once. The lock and the price face the viewer
// from either side, including a return through a different gallery.
function medals(gates){
  const canvas=document.createElement('canvas')
  canvas.width=256*gates.length;canvas.height=256
  const g=canvas.getContext('2d')
  g.lineJoin=g.lineCap='round'
  for(const [j,gate] of gates.entries()){
    g.save()
    g.translate(128+j*256,128)
    function ring(r,paint,width){
      g.beginPath();g.arc(0,0,r,0,turn)
      if(width){g.strokeStyle=paint;g.lineWidth=width;g.stroke()}
      else {g.fillStyle=paint;g.fill()}
    }
    const field=g.createRadialGradient(-16,-44,7,0,0,116)
    field.addColorStop(0,'#155460');field.addColorStop(1,'#071824')
    ring(112,field)
    ring(109,'#f6d6a0',6)
    ring(99,'#a97b41',2.5)
    g.lineWidth=12;g.strokeStyle='#ffe5ae'
    g.beginPath();g.moveTo(-19,-37);g.lineTo(-19,-54)
    g.arc(0,-54,19,PI,turn);g.lineTo(19,-37);g.stroke()
    g.fillStyle='#ffe5ae'
    g.beginPath();g.roundRect(-34,-48,68,47,9);g.fill()
    g.fillStyle='#163043'
    g.beginPath();g.arc(0,-29,7,0,turn);g.fill();g.fillRect(-4,-28,8,17)
    g.fillStyle='#86fff9'
    g.beginPath();g.moveTo(-56,17);g.lineTo(-39,42);g.lineTo(-56,66);g.lineTo(-73,42);g.closePath();g.fill()
    g.fillStyle='#fff6d4'
    g.textAlign='center';g.textBaseline='middle'
    g.font='bold 73px Arial,sans-serif'
    g.fillText(String(gate.cost),18,47,89)
    g.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

// Shared salt and fine grit across all the nacre. Its mip chain fades
// away before the ornament starts to sparkle at long distances.
function saltMap(){
  const n=128,data=new Uint8Array(n*n*4)
  let seed=914
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    data[i]=seed>>>24
  }
  const t=new T.DataTexture(data,n,n)
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.needsUpdate=true
  return t
}

const solidVertex=`
  uniform float clock;
  uniform vec2 pools[POOL_COUNT];
  attribute float rise;
  varying float height;
  attribute vec4 mark;
  varying vec3 n,p;
  varying vec4 finish;
  void main(){
    p=position;n=normal;finish=mark;height=rise;
    if(mark.x==4.){
      vec2 a=mark.yz*vec2(6.283185,3.141593);
      n=vec3(sin(a.x)*sin(a.y),-cos(a.y),cos(a.x)*sin(a.y));
    }
    if(mark.x==3.){
      vec2 state=pools[int(mark.w)];
      float wave=sin(11.*length(mark.yz)-clock*1.82);
      p.y+=.026*wave;
      finish.w=state.x+.7*state.y;
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

const solidFragment=`
  varying float height;
  uniform float lunar;
  uniform float clock,blight;
  uniform sampler2D saltMap;
  varying vec3 n,p;
  varying vec4 finish;
  void main(){
    float kind=floor(finish.x+.5);
    vec2 uv=finish.yz;
    vec2 q=p.xz+p.y*vec2(.417,.896);
    vec4 grit=texture2D(saltMap,q*.104);
    #ifndef LITE
      grit=.55*grit+.45*texture2D(saltMap,q*.527);
    #endif
    grit-=.5;
    vec3 V=normalize(cameraPosition-p),N=normalize(n+grit.xyz*.18);
    if(dot(V,N)<0.)N=-N;
    vec3 R=reflect(-V,N);
    float rim=1.-max(0.,dot(V,N));
    rim*=rim;
    float light=.461+.367*N.y+.248*N.x-.142*N.z;
    float window=smoothstep(-.21,.33,R.y);
    float sheen=pow(max(0.,dot(R,vec3(.31,.59,.745))),10.);
    float sun=pow(max(0.,dot(R,vec3(.047,.184,-.982))),56.);
    float salt=sin(p.x*2.8+p.z*4.1)*sin(p.y*5.1-p.z*2.1);
    float film=2.51*uv.y+2.4*rim+.95*salt+.51*R.y+1.36*grit.b;
    vec3 opal=vec3(.6,.64,.68)+vec3(.077,.081,.091)*cos(film*2.+vec3(.1,2.09,4.18));
    vec3 warm=vec3(1.,.76,.463);
    vec3 tide=mix(vec3(.062,.44,.51),vec3(.219,.442,.111),blight);
    float grain=abs(fract(uv.x+.029*grit.z)-.5);
    float blur=.004+min(.21,fwidth(uv.x)*.46);
    float groove=(1.-smoothstep(.001,.015+blur,grain))*min(1.,.044/blur);
    vec3 foil=vec3(.086,.038,.011)+vec3(.438,.217,.081)*(.414*window+.211*light+.258*rim);
    foil+=warm*(.082*rim+1.51*sun+.259*sheen);
    foil*=1.+.215*grit.w;
    vec3 color;
    if(kind==3.){
      // A tide from the far end of each submerged gallery.
      float d=length(uv+vec2(.043,.172));
      float flow=sin(12.*d-1.82*clock+.65*salt);
      float lobe=sin(18.*d+.58*clock+salt);
      float wave=pow(max(0.,flow*.57+lobe*.43),4.);
      color=mix(vec3(.011,.034,.058),tide,.04+.16*d);
      color+=tide*(wave+.08*rim)*(.43+.47*finish.w);
      color+=vec3(.08,.185,.243)*pow(max(0.,sin(31.*uv.x+6.*flow+clock)),8.)*.27;
    }else if(kind==1.){
      color=foil*(1.-.52*blight);
    }else if(kind==4.){
      color=mix(opal,tide,.54)*(.66+.48*light+rim);
      color+=vec3(1.,.943,.751)*(.5*sheen+sun+1.36*pow(max(0.,dot(V,N)),14.));
    }else{
      vec3 bright=opal*(.047+.126*light+.074*window);
      bright+=warm*(.414*sun+.138*sheen)+tide*.086*rim;
      vec3 dark=bright*vec3(.126,.165,.157)+tide*(.024+.086*rim)+warm*.25*sun;
      color=mix(bright,dark,blight);
      if(kind==2.)color=color*.281+tide*.075;
      else color=mix(color,foil*(.71-.32*blight),.74*groove);
      color*=finish.w*(.873+.096*sin(uv.x*6.283)+.062*salt+.391*grit.w);
      if(kind==5.){
        float t=(uv.x-.15*sin(3.141593*uv.y))*(1.+.13*uv.y)/5.5;
        float inlay=abs(uv.y-.759-.143*t*t);
        float band=1.-smoothstep(.008,.021+.63*fwidth(inlay),inlay);
        color=mix(color,foil*(1.-.52*blight),band);
      }
    }
    if(lunar>.5){
      float face=clamp(.39+.48*N.y-.141*N.x-.21*N.z,0.,1.);
      vec3 crust=mix(vec3(.148,.176,.213),vec3(.817,.751,.731),face);
      crust*=.72+.13*salt+.212*grit.b+.16*smoothstep(.0,.42,height);
      if(kind==6.)color=crust*finish.w;
      else if(kind!=3.){
        float frost=1.-smoothstep(.06,.527,height+.127*salt+.418*grit.r);
        if(kind!=4.)color=mix(color,vec3(.32,.164,.109)*(.38+face+.206*salt),.315);
        color=mix(color,crust,.82*frost);
      }
    }
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const glassVertex=`
  attribute vec4 mark;
  uniform vec2 locks[LOCK_COUNT];
  uniform float clock;
  varying vec3 field;
  varying vec2 state;
  void main(){
    state=locks[int(mark.x)];
    if(state.x<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    field=mark.yzw;
    vec3 p=position;
    float wave=sin(3.1*field.x+clock*1.17+mark.x)*.022;
    p.y+=wave*field.y;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

const glassFragment=`
  uniform float clock,blight;
  uniform sampler2D medals;
  varying vec3 field;
  varying vec2 state;
  void main(){
    float x=field.x,v=field.y,u=abs(x)/field.z;
    vec3 sea=mix(vec3(.17,.692,.75),vec3(.417,.65,.109),blight);
    vec3 deep=mix(vec3(.022,.149,.226),vec3(.021,.088,.061),blight);
    vec3 gold=vec3(1.06,.693,.295)*(1.-.23*blight);
    float edge=pow(u,5.);
    float surface=pow(v,11.);
    float wave=sin(6.*x-1.93*clock)*.19+sin(x*1.34+clock*1.24)*.56;
    float scroll=sin(v*19.+wave*1.64+clock*.84);
    float film=.4+.21*wave+.18*scroll;
    vec3 c=mix(deep,sea,film+.31*surface+.14*edge);
    float alpha=.153+.384*pow(1.-v,3.)+.212*edge+.073*film+.233*surface;
    float w=max(.004,fwidth(v));
    float line=1.-smoothstep(.009,.01+w,1.-v);
    line+=.68*(1.-smoothstep(.003,.007+w,abs(v-.924+.011*wave)));
    if(state.y>=0.){
      float thread=.527+.392*pow(u,1.45);
      line+=.634*(1.-smoothstep(.003,.004+w,abs(v-thread)));
    }
    c=mix(c,gold,clamp(line,0.,1.));
    alpha+=.599*line;
    // Keep the pendant legible from both sides of a shared doorway.
    vec2 badge=vec2((gl_FrontFacing?x:-x)*.765+.5,(v-.519)*1.212+.5);
    if(state.y>=0.&&max(abs(badge.x-.5),abs(badge.y-.5))<.5){
      vec4 sigil=texture2D(medals,vec2((state.y+badge.x)/MEDAL_COUNT,badge.y));
      float paint=sigil.a*smoothstep(.61,.93,state.x);
      c=mix(c,sigil.rgb*1.14,paint);
      alpha=mix(alpha,1.,paint);
    }
    float opening=1.-state.x;
    alpha*=smoothstep(opening-.086,opening+.056,u+.062)*state.x;
    gl_FragColor=vec4(c,min(alpha,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function seaSeals(scene,lite,breaches,layout){
  const body=surface(),glass=surface()
  groundShade(scene,breaches,layout)
  const lunar={value:0}
  const gates=layout.gates
  const clock={value:0},blight={value:0}
  breaches.forEach((site,i)=>skirt(body,lite,site,i))
  const drifts=body.indexCount()
  const pools=breaches.map((site,i)=>{
    breach(body,lite,site,i)
    return new T.Vector2(1,0)
  })
  const sills=body.indexCount()-drifts
  const passages=[],locks=[]
  for(const [row,gate] of gates.entries()){
    for(const {cx,cz,w,vertical,from} of gate.openings){
      const yaw=vertical?PI/2:0,half=w*.5,index=passages.length
      body.at(cx,cz,yaw);glass.at(cx,cz,yaw)
      for(const side of [-1,1])hinge(body,lite,half,side)
      glass.patch(index,lite?12:20,2,(u,v)=>{
        const t=u*2-1
        const h=1.53+.307*pow(abs(t),3)
        return [t*half,(h+.069)*v-.069,.043*sin(t*PI),t*half,v,half]
      })
      passages.push({row,from,cost:-1,end:0})
      locks.push(new T.Vector2(1,row))
    }
  }
  const atlas=medals(gates),salt=saltMap()
  const stone=body.build(scene,'Nacre • drowned galleries',{
    defines:{POOL_COUNT:max(1,pools.length),...(lite?{LITE:1}:{})},
    uniforms:{clock,blight,lunar,saltMap:{value:salt},pools:{value:pools.length?pools:[new T.Vector2()]}},
    vertexShader:solidVertex,fragmentShader:solidFragment
  })
  const veil=glass.build(scene,'Nacre • sea glass seals',{
    uniforms:{clock,blight,locks:{value:locks},medals:{value:atlas}},
    defines:{LOCK_COUNT:locks.length,MEDAL_COUNT:gates.length.toFixed(1)},
    vertexShader:glassVertex,fragmentShader:glassFragment,
    transparent:true,depthWrite:false
  })
  stone.material.addEventListener('dispose',()=>salt.dispose())
  veil.material.addEventListener('dispose',()=>atlas.dispose())
  let previous=-1
  return function update(d){
    const now=d[10],mask=d[24]|0
    if(now<clock.value){
      previous=-1
      for(const a of passages)a.end=0
    }
    clock.value=now;blight.value=corruption(d)
    // The freed dial has no partitions. The six wardable sills remain.
    lunar.value=Number(d[3412]===3)
    stone.geometry.setDrawRange(lunar.value?0:drifts,d[3412]>=2?sills+drifts*lunar.value:Infinity)
    for(let i=0;i<pools.length;i++){
      const p=2056+8*i
      pools[i].set(d[p+4],d[p+7])
    }
    const added=mask&~previous
    const purchase=previous>=0&&(mask|previous)===mask&&added!==0&&!(added&(added-1))
    let live=false
    for(let i=0;i<passages.length;i++){
      const a=passages[i]
      const primary=mask&(1<<a.row),secondary=a.from<0||mask&(1<<a.from)
      // If both rooms are still closed there is no actionable price.
      // Opening the far room first changes the price on this same seal.
      if(primary&&secondary){
        if(purchase&&a.cost>=0)a.end=now+.38
        if(now<a.end){
          locks[i].x=min(1,(a.end-now)/.38)
          live=true
        }else locks[i].x=0
        a.cost=-1
      }else{
        a.cost=primary?a.from:secondary?a.row:-1
        a.end=0
        locks[i].set(1,a.cost)
        live=true
      }
    }
    previous=mask
    veil.visible=live
  }
}
