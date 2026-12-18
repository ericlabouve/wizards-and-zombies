import * as T from 'three'

const tau=2*Math.PI
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// Soft periodic noise in the red channel, separate turbulence
// and two finer layers for the eroded edges of the bronze and corona.
function weather(){
  const size=128,bytes=new Uint8Array(size*size*4)
  let seed=17331
  for(let i=0;i<bytes.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    bytes[i+3]=seed>>>24
  }
  const at=(x,y)=>bytes[4*((x%size)+(y%size)*size)+3]
  function octave(x,y,w){
    const i=x-x%w,j=y-y%w
    let a=(x-i)/w,b=(y-j)/w
    a*=a*(3-2*a);b*=b*(3-2*b)
    return (at(i,j)*(1-a)+at(i+w,j)*a)*(1-b)+(at(i,j+w)*(1-a)+at(i+w,j+w)*a)*b
  }
  for(let x=0;x<size;x++)for(let y=0;y<size;y++){
    const i=(x+y*size)*4
    bytes[i]=octave(x,y,16)*.563+octave(x,y,8)*.296+octave(x,y,4)*.141
    bytes[i+1]=octave(x+31,y+57,8)*.619+octave(x+31,y+57,4)*.244+octave(x+31,y+57,2)*.137
    bytes[i+2]=octave(x,y,4)*.606+octave(x,y,2)*.394
  }
  const m=new T.DataTexture(bytes,size,size)
  m.minFilter=T.LinearMipmapLinearFilter;m.magFilter=T.LinearFilter
  m.wrapS=m.wrapT=T.RepeatWrapping
  m.generateMipmaps=m.needsUpdate=true
  return m
}

// The corona stays behind the boss even when the camera cranes underneath.
// In the overhead shot the instrument lies at the actual depth of the seal.
const projection=`
  uniform vec4 phase,source;
  vec4 projectSign(vec3 local){
    vec3 c=(viewMatrix*vec4(source.xyz,1.)).xyz;
    // The instrument starts flush to the Crown, then pivots towards
    // the lens as it rises. Its outer hands clear the floor throughout.
    if(phase.z==2.){
      float lift=smoothstep(.39,1.,phase.x);
      vec3 face=normalize(mix(mat3(viewMatrix)[1],vec3(0.,0.,1.),lift));
      vec3 right=vec3(1.,0.,0.);
      vec3 north=normalize(cross(face,right));
      local=local.x*right+local.y*north+local.z*face*mix(.03,1.,lift);
    }
    if(c.z>=0.)return vec4(2.,2.,2.,1.);
    float behind=phase.z==2.?0.:phase.z==3.?3.5:6.82;
    float scale=phase.z==3.?min(1.,max(0.,-c.z)*.109):1.;
    vec3 q=c+source.w*scale*local;
    float depth=max(.17,-q.z);
    q.xy*=(depth+behind)/depth;
    q.z-=behind;
    return projectionMatrix*vec4(q,1.);
  }
`
const skyVertex=projection+`
  varying vec2 pos;
  void main(){
    pos=position.xy;
    gl_Position=projectSign(vec3(pos,-.52));
  }
`
const skyFragment=`
  uniform sampler2D grain;
  uniform vec4 phase;
  uniform float strength,second;
  varying vec2 pos;
  const float tau=6.283185;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  float glow(float x){return sq(sq(sat(x)));}
  float stroke(float x,float thin,float w){return 1.-smoothstep(thin,thin+w,abs(x));}
  void main(){
    float t=phase.x,age=phase.y;
    bool twins=phase.z==1.,toll=phase.z==2.,last=phase.z==3.;
    vec2 p=pos;
    float r=length(p);
    if(r>2.89)discard;
    float a=atan(p.y,p.x+.00001);
    float side=1.-2.*second;
    vec3 copper=vec3(1.,.362,.093);
    vec3 amber=vec3(1.,.581,.239);
    vec3 ice=vec3(.203,.631,.977);
    vec3 fire=mix(twins?amber:copper,ice,second);
    vec3 cream=mix(vec3(1.,.827,.65),vec3(.651,.879,1.),second);
    vec3 ink=mix(vec3(.008,.0035,.005),vec3(.003,.009,.019),second);
    vec2 polar=vec2(a*side/tau,r);
    vec4 gas=texture2D(grain,polar*vec2(2.,.318)+vec2(-.041,-.14)*age);
    vec4 eddy=texture2D(grain,polar*vec2(4.,.967)+vec2(.018,-.19)*age+gas.rg*.071);
    float turbulence=.67*gas.r+.33*eddy.r;
    float filaments=eddy.g;
    #ifndef LITE
      vec4 dust=texture2D(grain,polar*vec2(9.,1.03)+.126*eddy.rb-vec2(.04,.26)*age);
      filaments=.41*filaments+.45*dust.g+.14*dust.a;
    #endif
    float ripples=sin(3.*a-age)*.012+.007*sin(9.*a+age);
    float wind=.198*(turbulence-.5)+ripples;
    float rim=r-1.,d=abs(rim);
    float pixel=max(.002,fwidth(r));
    float daylight=last?smoothstep(.383,.89,t):0.;
    float occult=smoothstep(-.003-pixel,.002+pixel,rim);
    float outflow=max(.0,rim+wind*.69);
    float inner=exp(-d*18.);
    float cloud=(.136+.471*turbulence+.782*glow(gas.g+.089))*exp(-outflow*2.27);
    float plumes=glow((filaments+turbulence)*.913-.401);
    float flame=exp(-outflow*7.)*(.43+turbulence+plumes*5.62);
    vec3 light=fire*(cloud*.74+flame*.71);
    light+=cream*(.34*inner+2.14*exp(-d*103.));
    light+=fire*plumes*exp(-outflow*2.2)*.887;
    float limb=.217+.782*sat(.5+.5*cos(a+age*.251));
    vec3 body=ink*(.66+.46*gas.r);
    body+=fire*(.072*inner+.476*exp(-d*84.))*limb;
    body+=fire*daylight*exp(-2.8*r)*1.72;
    vec3 c=mix(body,light,occult);
    float alpha=mix(1.,sat(1.19-.57*rim),occult);
    alpha*=1.-smoothstep(1.651,2.82,r);
    // The golden-hour contact point follows the limb and falls into shadow.
    float az=twins?(1.46+side*.64+age*side*.81):1.61-.52*cos(.89*age);
    float spec=length(p-vec2(cos(az),sin(az)));
    c+=cream*(exp(-spec*11.)*.74+3.4*exp(-spec*43.))*(.3+.7*occult);
    if(twins){
      vec2 q=vec2(.886*p.x+.464*p.y,-.464*p.x+.886*p.y);
      q.y*=1.78-.4*cos(.82*age+second);
      float orbit=length(q);
      float etched=stroke(orbit-1.84,.003,pixel*1.4)+.6*stroke(orbit-1.918,.002,pixel*1.4);
      float band=etched*occult*(.36+.34*sin(2.*a-age*side));
      // Counter-rotating clockwork eclipses. A short tooth alternates
      // with a tapered solar ray or an open silver cusp on the moon.
      float sector=abs(fract((a-.109*age*side)*24./tau)-.5);
      float taper=1.-smoothstep(1.,1.44,r);
      float spoke=stroke(sector,.103*taper,pixel*2.)*taper;
      float gear=stroke(r-1.19,.012,pixel)+.62*stroke(r-1.253,.004,pixel);
      float cusp=stroke(sector-.29*taper,.024,pixel*2.)*taper;
      float crown=(gear+mix(spoke,cusp,second)*1.37)*occult;
      c+=cream*(band*.782+crown*.84);
      alpha+=band*.41+crown*.44;
    }
    if(toll||last){
      float echo=stroke(r-1.26,.003,pixel)+stroke(r-1.51,.005,pixel);
      float tooth=abs(fract(a*24./tau-.17*age)-.5);
      echo+=stroke(r-1.398,.086,pixel)*stroke(tooth,.012,pixel*2.);
      c+=amber*echo*.57*(toll?1.-smoothstep(.704,.997,t):1.);
    }
    gl_FragColor=vec4(c,sat(alpha)*strength);
    `+finish+`
  }
`

// Each of the six clock hands is a folded blade with a hollow bearing,
// two lips and a suspended counterweight. All six share a single batch.
function clockHands(lite){
  const xyz=[],attr=[],idx=[]
  function grid(id,kind,cols,rows,point){
    const base=xyz.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows
      xyz.push(...point(u,v))
      attr.push(id,kind,u,v)
      if(i&&j){
        const a=base+j*(cols+1)+i
        idx.push(a-cols-2,a-cols-1,a,a,a-1,a-cols-2)
      }
    }
  }
  const {sin,cos,pow,PI}=Math
  for(let id=0;id<6;id++){
    const row=id%3
    const end=row===1?2.583:row===0?2.013:2.167
    function blade(u,v){
      const half=.091*pow(1-u,.44)+.052*pow(sin(u*PI),3)
      return [.828+(end-.828)*u,(v*2-1)*half,.039*sin(PI*v)]
    }
    grid(id,0,lite?14:22,4,blade)
    for(const side of [0,1])grid(id,1,lite?14:22,1,(u,v)=>{
      const [x,y,z]=blade(u,side+.076*v*(1-2*side))
      return [x,y,z+.004]
    })
    for(const centre of [1.23,1.454]){
      const r=centre===1.23?.174:.146
      grid(id,1,lite?14:24,5,(u,v)=>{
        const a=u*tau,rad=r+.016*cos(v*tau)
        return [centre+rad*cos(a),rad*sin(a),.061+.013*sin(v*tau)]
      })
    }
    // Turbulent light around a dark lens in each bearing. The lenses
    // retain their shape while the body of each hand bends and unwinds.
    grid(id,2,lite?16:24,3,(u,v)=>{
      const a=u*tau,r=.089*v
      return [1.394+r*cos(a),r*sin(a),.132-.071*v*v]
    })
    for(const side of [-1,1]){
      grid(id,3,lite?16:24,2,(u,v)=>{
        const radius=1.188+u*(end-1.34)
        const arc=.139*(1-u)+.097*sin(PI*u)
        return [radius,side*arc+(v-.5)*.013,-.012]
      })
    }
    if(row===2)continue
    // Short plumb bobs hang free once the clock unlocks.
    const count=lite?1:3
    for(let i=0;i<count;i++){
      const x=1.44+i*.214,length=.346+.21*i+.164*row
      grid(id,4,1,7,(u,v)=>[x+.005*(u-.5),.022+length*v,.014])
      grid(id,5,6,2,(u,v)=>{
        const r=.017*sin(PI*v)
        return [x+r*cos(tau*u),.022+length+.103*v,r*sin(tau*u)]
      })
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('detail',new T.Float32BufferAttribute(attr,4))
  g.setIndex(idx)
  return g
}

const bladeVertex=projection+`
  attribute vec4 detail;
  varying vec4 metal;
  varying vec3 world;
  void main(){
    float p=phase.x,age=phase.y;
    float hand=detail.x,row=mod(hand,3.);
    float side=hand<3.?1.:-1.;
    bool toll=phase.z==2.,dead=phase.z==3.;
    float arrive=toll?0.:smoothstep(.01,.43,p);
    float close=dead?smoothstep(.1,.83,p):smoothstep(.43,.931,p);
    float angle=(row-1.)*1.047198;
    float arc=mix(.73,-.371,arrive);
    float radius=position.x;
    float stretch=1.;
    if(toll){
      arc*=mix(side*.67,1.,smoothstep(.43,.987,p));
      stretch=.49+.51*p+(row==1.?-.092:.219)*sin(p*3.141593);
    }else{
      angle=mix(angle,-.529+row*.699,arrive);
      angle+=.324*close-.261*row*close;
      arc+=.204*close;
      stretch+=.149*arrive-.566*close;
    }
    float lens=step(1.5,detail.y)*(1.-step(2.5,detail.y));
    radius=mix(radius,1.394,lens);
    float drift=.019*sin(age*3.12+row*2.18);
    float spiral=(radius-1.)*arc+drift;
    float a=angle+spiral;
    vec2 arm=vec2(cos(a),sin(a)),crossing=vec2(-arm.y,arm.x);
    float hanging=step(3.5,detail.y);
    vec2 p2=arm*(.84+(radius-.84)*stretch);
    if(hanging>.5){
      float sway=.097*sin(3.8*age+row*3.18+side*radius);
      p2+=position.y*mix(-crossing,vec2(sway,-1.),arrive);
    }else{
      p2+=crossing*position.y+arm*(position.x-radius);
    }
    p2.x*=side;
    float spin=toll?1.15*cos(p*3.141593)+1.15:dead?-close:.0;
    mat2 swivel=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
    world=vec3(swivel*p2,position.z+.07*row);
    metal=vec4(detail.yzw,side);
    gl_Position=projectSign(world);
  }
`
const bladeFragment=`
  uniform sampler2D grain;
  uniform vec4 phase;
  varying vec4 metal;
  varying vec3 world;
  void main(){
    float kind=metal.x,u=metal.y,v=metal.z;
    float d=length(world.xy);
    vec2 q=world.xy;
    vec4 grit=texture2D(grain,vec2(u*1.64,v*.19)+metal.w*.171);
    vec4 salt=texture2D(grain,vec2(u*.39,v*.079)+grit.gg*.064);
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec3 ray=normalize(vec3(-q,.34));
    float facing=abs(dot(n,ray));
    float edge=pow(clamp(.89*abs(dot(n,vec3(-.46,.88,.241)))+.04,0.,1.),4.);
    float wet=.52*grit.g+.273*salt.r+.207*grit.a;
    float bright=(.071+.641*facing+.242*edge)*(.124+wet*wet*2.47);
    vec3 gold=vec3(.68,.261,.071);
    vec3 c=gold*(.09+.878*bright);
    if(kind<.5){
      float seam=abs(v-.47);
      float streak=1.-smoothstep(.005,.034+fwidth(seam),seam);
      c=vec3(.018,.009,.011)+gold*(.078*bright+streak*(.23+.61*wet));
      c+=vec3(.361,.309,.283)*edge*wet;
      c+=gold*.13*(1.-smoothstep(.21,.369,v));
      float glint=exp(-19.*abs(u-.38-.34*cos(phase.y*2.+metal.w)));
      c+=gold*glint*(.036+.439*edge+.185*streak);
    }else if(kind>1.5&&kind<2.5){
      float light=phase.z==2.?0.:smoothstep(.131,.318,phase.x)*(1.-smoothstep(.63,.791,phase.x));
      float contact=sin(6.283185*u+phase.y*metal.w);
      float eclipse=1.-smoothstep(.48,.71,v+.037*contact);
      float ring=.54+.37*contact;
      c=vec3(1.61,.319,.051)*(.319+.796*wet);
      c+=vec3(1.64,.698,.231)*exp(-11.*abs(.674-v))*ring;
      c=mix(c,vec3(.009,.003,.004),light*eclipse);
      c*=1.-smoothstep(.827,1.065,v);
      c+=vec3(.69,.318,.091)*exp(-18.*abs(.956-v));
    }else if(kind>2.5){
      c*=.49;
    }
    c+=gold*.38*exp(-3.78*abs(d-1.));
    float a=smoothstep(.874,1.034,d)*phase.w;
    if(phase.z<1.)a*=1.-smoothstep(.61,.924,phase.x);
    gl_FragColor=vec4(c,a);
    `+finish+`
  }
`

// A short train of matter sinks into each disc. The final collapse
// reverses the trails and returns the sparks to the sea.
function grains(lite){
  const n=lite?129:271,values=new Float32Array(n*4)
  for(let i=0;i<n;i++){
    values[4*i]=(i*.618034)%1
    values[4*i+1]=(i*.371094)%1
    values[4*i+2]=(i*.836837)%1
    values[4*i+3]=i%2
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  g.setAttribute('seed',new T.InstancedBufferAttribute(values,4))
  g.setIndex([0,1,2,2,1,3])
  g.instanceCount=n
  return g
}
const ashVertex=projection+`
  attribute vec4 seed;
  uniform vec4 twin;
  varying vec4 color;
  varying vec2 coord;
  void main(){
    float second=phase.z==1.?seed.w:0.;
    float death=phase.z==3.?1.:0.;
    float age=phase.y;
    float f=fract(seed.y+age*(.271+.311*seed.x));
    float x=mix(f,1.-f,death);
    float a=seed.x*6.283185+(1.-2.*second)*(.63*age-.751*asin(x));
    float r=1.028+(1.-x*x)*(.389+1.47*seed.z);
    vec2 rad=vec2(cos(a),sin(a)),orb=vec2(-rad.y,rad.x);
    float tail=.008+.047*seed.y*seed.z;
    vec2 dir=normalize(rad+orb*(.327+1.931*(1.-x)));
    coord=position.xy;
    vec2 k=rad*r+dir*tail*coord.x+vec2(dir.y,-dir.x)*coord.y*(.002+.008*seed.z);
    float brightness=sin(3.141593*f);
    color=vec4(mix(vec3(1.76,.539,.144),vec3(.271,.81,1.48),second),
      phase.w*brightness*brightness*(.26+.69*seed.z));
    if(second>.5){
      k*=twin.w/source.w;
      k+=(mat3(viewMatrix)*(twin.xyz-source.xyz)).xy/source.w;
    }
    gl_Position=projectSign(vec3(k,.16));
  }
`
const ashFragment=`
  varying vec4 color;
  varying vec2 coord;
  void main(){
    float f=max(0.,1.-dot(coord,coord));
    gl_FragColor=vec4(color.rgb,color.a*f*f);
    `+finish+`
  }
`

export function syzygy(group,lite){
  const grain=weather(),phase=new T.Vector4(),source=new T.Vector4(),twin=new T.Vector4()
  function draw(name,geometry,vertexShader,fragmentShader,order,extra={}){
    const uniforms={grain:{value:grain},phase:{value:phase},source:{value:source},...extra}
    const material=new T.ShaderMaterial({
      uniforms,defines:lite?{LITE:1}:{},vertexShader,fragmentShader,
      side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
    })
    material.userData.flat=true
    const m=new T.Mesh(geometry,material)
    m.name=name;m.renderOrder=order;m.frustumCulled=false
    group.add(m)
    return m
  }
  function disk(target,second){
    const strength={value:0}
    const m=draw(second?'The drowned moon':'The dark sun',new T.PlaneGeometry(5.8,5.8),
      skyVertex,skyFragment,second?-19:-20,{strength,source:{value:target},second:{value:second}})
    m.place=(x,y,z,r,a)=>{
      target.set(x,y,z,r)
      strength.value=a
      m.visible=a>.001
    }
    return m
  }
  const sun=disk(source,0),moon=disk(twin,1)
  const shutters=draw('The six hours',clockHands(lite),bladeVertex,bladeFragment,-18)
  const ash=draw('Borrowed light',grains(lite),ashVertex,ashFragment,-17,{twin:{value:twin}})
  sun.material.addEventListener('dispose',()=>grain.dispose())
  return {sun,moon,shutters,ash,phase}
}
