import * as T from 'three'
import {brinePatina} from './brinePatina.js'

// The Star Pilgrims carried the court's lost charts. Each wears the remains
// of a navigation circle, with the last guiding pearl hanging in the break.
// The Comet Couriers ran the quays with tide warnings. Their flying-fish
// crests and torn red pennants still point back along the path they ran.
const {PI,sin,cos,min,max,abs}=Math,turn=PI*2
const slots=44
const brass=0xce8638,gold=0xf1bc66,bronze=0x864327,rust=0x552726
const ink=0x111727,indigo=0x25304e,enamel=0x175257,pale=0xeabf81
const glass=0x6affdc,spark=0xff854a
const fixed=0,circle=1,pendant=2,plume=3,chest=4,tail=5
const metal=0,cloth=1,jewel=2

// A narrow band uses two triangles per span. Ridged sections use a third
// rail to carry the specular edge at a grazing angle. The whole costume is
// a single indexed surface, including buckles, tears and loose ends.
function pattern(lite){
  const positions=[],paint=[],tags=[],indices=[],dye=new T.Color()
  function point(x,y,z,color,part,finish,v=0,u=0){
    dye.setHex(color)
    positions.push(x,y,z);paint.push(dye.r,dye.g,dye.b)
    tags.push(part,finish,v,u)
  }
  function patch(rows,cols,emit){
    const base=positions.length/3
    for(let j=0;j<=rows;j++){
      for(let i=0;i<=cols;i++){
        emit(i/cols,j/rows,i,j)
        if(!i||!j)continue
        const k=base+j*(cols+1)+i
        indices.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2)
      }
    }
  }
  // The two opposing pyramids of each piece of beach glass share a girdle.
  function gem(x,y,z,rx,ry,rz,color,part,finish=metal,v=0){
    const start=positions.length/3
    point(x,y+ry,z,color,part,finish,v)
    point(x,y-ry,z,color,part,finish,v)
    for(let i=0;i<4;i++){
      const k=start+2+i,next=start+2+(i+1)%4
      point(x+rx*sin(i*PI/2),y,z+rz*cos(i*PI/2),color,part,finish,v)
      indices.push(start,k,next,start+1,next,k)
    }
  }
  function build(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('paint',new T.Float32BufferAttribute(paint,3))
    g.setAttribute('tag',new T.Float32BufferAttribute(tags,4))
    g.setIndex(indices)
    g.computeVertexNormals()
    for(const [key,size] of [['spine',16],['motion',4],['condition',4]]){
      g.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(slots*size),size).setUsage(T.DynamicDrawUsage))
    }
    return g
  }
  return {lite,point,patch,gem,build}
}

// The brow lies just above the character's scanned eye line. Turn down the
// back edge over the nape without covering the undead faces or jaws.
function circlet({point,patch,gem,lite},fast){
  const seal=fast?spark:glass
  patch(lite?10:14,2,(u,v)=>{
    const a=v*turn,r=1+.035*sin(u*PI),c=cos(a)
    point(.099*sin(a)*r,.146+.022*c+.041*u,.08+.122*c*r,
      u===0?bronze:u===1?gold:fast?rust:ink,fixed,metal)
  })
  for(const s of [-1,1]){
    gem(.097*s,.127,.089,.019,.049,.04,brass,fixed)
    gem(.109*s,.129,.093,.013,.024,.019,seal,fixed,jewel)
    if(!lite){
      gem(.071*s,.185,.168,.008,.011,.007,pale,fixed)
      // Scarred brass cheek guards stop short of the mouth.
      patch(2,1,(u,v)=>{
        point(s*(.094-.043*v+.014*u),.134-.1*v,.125+.04*v-.032*u, u?bronze:gold,fixed,metal)
      })
    }
  }
  gem(0,.196,.204,.036,.049,.017,bronze,fixed)
  gem(0,.196,.219,.015,.027,.009,seal,fixed,jewel)
}

function pilgrim(p){
  const {point,gem,patch,lite}=p
  circlet(p,false)
  for(const s of [-1,1]){
    // A pair of tapering, notched arcs form the broken astrolabe.
    const arc=(a,r,z,color,v)=>point(s*sin(a)*r,.155+cos(a)*r,z-.056*cos(a),color,circle,metal,v)
    patch(lite?8:12,lite?2:3,(u,v)=>{
      const a=.24+1.69*v
      const width=.016+.023*sin(v*PI)
      const r=.184+(u-.5)*width
      const color=u===1?gold:u===0?brass:u>=.5?enamel:bronze
      arc(a,r,.048+.018*sin(PI*u),color,v)
    })
    // Raised compass teeth and a fork at the broken ends.
    const n=lite?4:6
    for(let j=0;j<n;j++){
      const v=j/n,a=.24+1.45*v,r=.18
      const length=j===0?.071:j===n/2?.046:.019
      patch(1,2,(u,t)=>{
        arc(a+(u-.5)*.116*(1-t),r+t*length,.057+.019*sin(PI*u),u===.5?gold:bronze,v)
      })
    }
    patch(2,1,(u,v)=>{
      point(s*(.096+.085*v),.111-.035*v+.039*u,.081-.015*v, u?brass:enamel,fixed,metal)
    })
    if(!lite){
      // A single ear chain has lost its lower link on one side.
      const len=s<0?.118:.07
      patch(2,1,(u,v)=>{
        point(.115*s+.006*(u-.5),.106-len*v,.094,brass,pendant,metal,v)
      })
      gem(.115*s,.106-len,.094,.011,.024,.011,glass,pendant,jewel,1)
      gem(.115*s,.12-len,.094,.012,.009,.012,brass,pendant,metal,1)
    }
  }
  // The pearl hangs between the two upper horns on a bowed filament.
  patch(6,1,(u,v)=>{
    const t=v*2-1
    point(.058*t,.318+.025*t*t+.004*u,-.003,brass,circle,metal,0)
  })
  gem(0,.31,0,.023,.04,.018,brass,circle)
  gem(0,.31,.01,.016,.029,.017,glass,circle,jewel)
}

function courier(p){
  const {point,patch,gem,lite}=p
  circlet(p,true)
  // Rigid swept spars with a folded vane between them. The longer dorsal
  // spar, lower fork and gold edge remain distinct from directly above.
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const length=[.366,.325,.264][j]
      const rise=[.274,.16,.051][j]
      const span=[.116,.17,.162][j]
      patch(lite?3:5,lite?2:4,(u,v)=>{
        const billow=sin(PI*v)
        const sweep=(u-.5)*(.016*(1-v)+.086*billow)
        const x=s*(.092+span*v+.024*billow+.017*sin(PI*u)-.57*sweep)
        const y=.131-j*.019+rise*v+.032*billow+sweep
        const z=.116-length*v+sweep-.015*sin(PI*u)
        const color=u===1?gold:u===0?bronze:u===.5?(j===1?0xb82b47:0x771a31):j===1?0xff8054:0xef5037
        point(x,y,z,color,plume,metal,v,j)
      })
      if(!lite)gem(.132*s,.143-j*.019,.083,.015,.012,.012,pale,fixed)
    }
    // Two narrow eyebrows join the spar roots to the central fire opal.
    patch(3,2,(u,v)=>{
      point(s*(.014+v*.096),.178+.068*v+.016*sin(v*PI)+.027*(u-.5)*(1-v),
        .209-.076*v+.008*sin(PI*u),u===.5?gold:bronze,fixed,metal)
    })
  }
  gem(0,.246,.177,.023,.066,.026,brass,fixed)
  gem(0,.251,.196,.011,.038,.011,spark,fixed,jewel)
}

// The salt-stiff outer folds lie across the shoulders. Keep a narrow center
// over the ribs so the base character's layered clothing remains visible.
function mantle({point,patch,gem,lite},fast){
  const fabric=fast?0x981c36:0x135563,shade=fast?0x48142a:indigo
  const dye=fast?0xe95241:0x40a1a8
  const top=fast?.565:.581
  const segments=lite?12:20
  function cape(u,v,trim=0){
    const a=turn*v,c=cos(a),s=sin(a)
    const fold=.013*cos(7*a+u*1.42)*u
    // The runner's existing cobalt shoulder plate sits above the silk.
    const tuck=fast?max(0,s)*u:0
    const x=s*(.079+(fast?.139:.17)*u+fold+abs(trim)*.003-.051*tuck)
    const slope=.071+(fast?.108:.123)*max(0,c)**5+.063*max(0,-c)**3
    const y=top-slope*u+.012*cos(3*a+u)+.012*cos(7*a)*u+trim*.013-.033*tuck
    const z=.067+c*(.075+.12*u+fold+abs(trim)*.003-.017*tuck)
    const col=u===0||u===1?shade:(cos(a*7)>.32?dye:fabric)
    point(x,y,z,trim?(trim>0?brass:gold):col,chest,trim?metal:cloth,u,v)
  }
  patch(segments,lite?2:4,(u,v)=>cape(u,v))
  patch(segments,1,(u,v)=>cape(1,v,u?1:-.1))
  // Salvaged four-pointed clasp.
  const cy=top-(fast?.163:.18)
  gem(0,cy,.249,.049,.044,.021,ink,chest)
  gem(0,cy,.267,.061,.014,.013,brass,chest)
  gem(0,cy,.271,.014,.057,.013,gold,chest)
  gem(0,cy,.284,.012,.021,.011,fast?spark:glass,chest,jewel)
  gem(0,.474,-.135,.105,.027,.012,brass,chest)
  gem(0,.474,-.146,.022,.036,.009,fast?spark:glass,chest,jewel)

  for(const s of [-1,1]){
    // Local y measures distance along the cut silk. Motion bends around
    // its fastening on the spine, independent of head turns.
    const length=fast?(s>0?.74:.5):(s>0?.32:.44)
    const width=fast?.078:.125
    patch(lite?4:7,lite?2:4,(u,v)=>{
      const edge=abs(2*u-1)
      const tear=v===1?(.071*(1-edge)+.024*u):0
      const x=s*(.056+(fast?.125:.075)*v)+(u-.5)*width*(.87+.34*sin(v*PI))
      const y=.478-length*v+tear
      const z=-.065-.148*v-.045*sin(v*PI)-.016*sin(PI*u)
      const color=u===0?bronze:u===1?brass:u===.5?fabric:shade
      point(x,y,z,color,tail,cloth,v,u)
    })
  }
}

function makeBatch(scene,lite,fast,material){
  const p=pattern(lite)
  if(fast)courier(p)
  else pilgrim(p)
  mantle(p,fast)
  const mesh=new T.InstancedMesh(p.build(),material,slots)
  mesh.name=fast?'Comet Couriers':'Star Pilgrims'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false;mesh.visible=false
  mesh.userData.horde=true
  scene.add(mesh)
  return mesh
}

// Each family is one draw, with a second rigid transform per instance for
// everything below the neck. No extra skeletons, shadow passes or textures.
const vertex=`
  uniform vec2 brineWater;
  attribute mat4 spine;
  attribute vec3 paint;
  attribute vec4 tag,motion,condition;
  varying vec3 tint,N,eye,local;
  varying vec4 surface;
  #include <fog_pars_vertex>
  mat2 bend(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void main(){
    float part=tag.x,u=tag.w,v=tag.z;
    float t=motion.x,run=motion.y,turning=motion.z,seed=motion.w;
    float fast=condition.w;
    vec3 p=position,n=normal;
    local=p;
    if(part==1.){
      // Bent and mismatched frames still have to meet both temple hinges.
      float side=seed-.5;
      float freeEnd=1.-v*v;
      mat2 lean=bend(.56*side*freeEnd);
      p.y+=(p.y-.134)*freeEnd*(.49*fract(seed*17.)-.29);
      p.x*=1.+freeEnd*(.33*fract(seed*11.)-.21);
      p.xy=lean*(p.xy-vec2(0.,.134))+vec2(0.,.134);
      p.z+=(p.y-.13)*freeEnd*(.47*fract(seed*17.)-.2);
      n.xy=lean*n.xy;
    }else if(part==2.){
      p.x+=v*(.021*sin(t*4.2)+.028*turning);
      p.z+=v*(.015*sin(t*3.1)-.04*run);
    }else if(part==3.){
      float bendAmount=v*v;
      float height=.105*(fract(seed*7.+sign(p.x)*.2)-.5);
      p.y+=bendAmount*(height+.015*sin(6.*t-u)-.06*run);
      p.x+=bendAmount*(.025*turning+sign(p.x)*.049*(seed-.5));
      p.z+=bendAmount*(.07*(fract(seed*4.)-.5));
    }else if(part==4.){
      p.y+=v*p.x*(.19*fract(seed*7.)-.095);
    }else if(part==5.){
      float flutter=sin(5.*t-5.3*v+sign(p.x));
      float lift=.05+run*(.36+.42*fast)+(.1+.12*run)*flutter*v;
      mat2 tilt=bend(lift);
      vec2 hook=vec2(.478,-.065);
      vec2 folded=p.yz-hook;
      folded.y+=.019*v*cos(8.*t-5.3*v+u);
      folded.x*=.81+.32*fract(seed*11.+sign(p.x)*.337);
      p.yz=tilt*folded+hook;
      p.x+=v*v*((.046+.02*run)*sin(3.*t-3.5*v)+.185*turning);
      p.z+=.027*v*(u-.5)*sin(4.*t-8.*v);
      n.yz=tilt*n.yz;
    }
    mat4 pose=part>=4.?spine:instanceMatrix;
    vec4 world=pose*vec4(p,1.);
    vec4 mvPosition=viewMatrix*world;
    N=mat3(pose)*n;
    eye=cameraPosition-world.xyz;
    surface=vec4(tag.y,seed,v,part==5.?-u-1.:u);
    tint=paint;
    if(tag.y==1.){
      // Cochineal and indigo survive differently on each salt-worn mantle.
      vec3 warm=mix(vec3(.67,.71,1.5),vec3(1.18,1.4,.55),seed);
      vec3 cool=seed<.26?vec3(1.2,.24,.86):seed<.51?vec3(.64,.59,.98):seed<.77?vec3(.7,1.08,.76):vec3(1.03,.69,.35);
      tint*=mix(cool,warm,fast);
    }else if(tag.y==2.)tint*=1.14+.28*sin(t*3.+local.y*5.);
    else tint*=.73+.42*fract(seed*37.);
    float shore=brineWater.x;
    if(shore>.5){
      float value=dot(tint,vec3(.3,.6,.1));
      vec3 plate=shore<1.5?vec3(.35,.94,.9):shore<2.5?vec3(1.2,.63,.24):vec3(.88,1.,1.28);
      vec3 sail=shore<1.5?vec3(.17,.49,.67):shore<2.5?vec3(.45,.19,.27):vec3(.39,.41,.73);
      vec3 enamel=shore<1.5?vec3(.09,1.,.81):shore<2.5?vec3(1.,.46,.091):vec3(.43,.64,1.);
      vec3 dye=tag.y==2.?enamel*(.87+.16*sin(t*3.)):tag.y==1.?sail*value:plate*value;
      tint=mix(tint,dye,fast>.5?.44:.76);
    }
    tint=mix(tint,vec3(.19,.57,.96),.64*condition.y);
    tint+=vec3(.34,.061,.012)*condition.x;
    if(condition.z>0.)tint=mix(tint,vec3(.22,1.,.48),.22);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`
const fragment=`
  varying vec3 tint,N,eye,local;
  varying vec4 surface;
  #include <fog_pars_fragment>
  void main(){
    vec3 n=normalize(N);
    vec3 v=normalize(eye);
    if(dot(n,v)<0.)n=-n;
    vec3 sun=normalize(vec3(19.,30.,-17.));
    float rim=1.-abs(dot(n,v));
    float light=.51+.23*n.y+.82*max(0.,dot(n,sun));
    float metal=1.-step(.5,surface.x);
    vec3 base=tint;
    #ifndef LITE
      vec3 q=local*134.+surface.y*11.;
      float grain=sin(q.y+q.z*.74)*cos(q.x-q.z);
      float vein=sin(q.z*2.7+q.y*4.-q.x)*grain;
      base*=.89+.18*grain+.2*vein;
      if(surface.x>.5&&surface.x<1.5){
        vec2 uv=surface.zw;
        float weave=sin(q.y*4.+q.z*1.64)*cos(q.x*5.1);
        base*=.94+.084*weave;
        float width=clamp(fwidth(uv.x),.01,.14);
        float wave=uv.y<0.?0.:sin(uv.y*75.398)*.063;
        float stripe=abs(uv.x-.72-wave);
        float hem=1.-smoothstep(.006,.006+width,stripe);
        float stitch=1.-smoothstep(.002,.011+width,abs(uv.x-.88));
        base=mix(base,vec3(.6,.29,.13),(.75*hem+.7*stitch)*(1.-smoothstep(.025,.12,width)));
      }
      base=mix(base,vec3(.031,.207,.19),.36*metal*smoothstep(.36,.85,grain));
    #endif
    float glint=pow(max(0.,dot(n,normalize(sun+v))),28.);
    vec3 outColor=base*light+vec3(.82,.52,.23)*metal*(.83*glint+.31*rim*rim);
    if(surface.x>1.5)outColor=tint*(1.45+light);
    gl_FragColor=vec4(outColor,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`
export function starPilgrims(scene,lite){
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
    defines:lite?{LITE:1}:{},fog:true,uniforms:T.UniformsUtils.clone(T.UniformsLib.fog)
  })
  const water=material.uniforms.brineWater={value:new T.Vector2()}
  const batches=[makeBatch(scene,lite,false,material),makeBatch(scene,lite,true,material)]
  const drift=Array.from({length:slots},(_,i)=>{
    const seed=((i+1)*.618033989)%1
    return {seed,time:seed*turn,speed:0,yaw:0,turn:0,wearer:null}
  })
  function update(d,actors,dt){
    water.value.set(d[3412],d[10])
    batches[0].count=batches[1].count=0
    for(let k=0;k<slots;k++){
      const a=actors[4+k],p=96+16*k,s=drift[k]
      if(!a?.root.visible||(a.type!==0&&a.type!==1)){
        s.wearer=null
        continue
      }
      const mesh=batches[a.type],row=mesh.count++,attributes=mesh.geometry.attributes
      const head=a.tip.parent,yaw=a.root.rotation.y
      if(s.wearer!==a){
        s.wearer=a;s.turn=s.speed=0;s.yaw=yaw
      }
      if(dt>0&&d[p+10]<=0&&!d[1995]){
        const delta=yaw-s.yaw
        const angular=max(-1,min(1,Math.atan2(sin(delta),cos(delta))/(dt*4)))
        s.turn+=(angular-s.turn)*min(1,8*dt)
        const pace=a.fall?0:min(1,d[p+7]*(.25+d[p+15]*.16))
        s.speed+=(pace-s.speed)*min(1,10*dt)
        s.time+=dt*(1+.62*s.speed)
      }
      s.yaw=yaw
      // The base rig has already solved its step, breach or fall. Only
      // refresh the chain to the head, never traverse the fingers or legs.
      head.updateWorldMatrix(true,false)
      mesh.setMatrixAt(row,head.matrixWorld)
      head.parent.matrixWorld.toArray(attributes.spine.array,row*16)
      attributes.motion.setXYZW(row,s.time,s.speed,s.turn,s.seed)
      attributes.condition.setXYZW(row,min(1,d[p+9]*7),min(1,d[p+10]*5),d[3600+k],a.type)
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.needsUpdate=true
      const a=mesh.geometry.attributes
      a.motion.needsUpdate=a.condition.needsUpdate=a.spine.needsUpdate=true
    }
  }
  update.dress=shader=>brinePatina(shader,water)
  return update
}
