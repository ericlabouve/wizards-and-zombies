import * as T from 'three'
import {shoreRays} from './shoreRays.js'
import {flightRings} from './flightRings.js'

// A single surface from nose to trailing edge. Draw the ink, gold and
// constellations in body space so that nothing slides across a beating fin.
const vertex=`
  varying vec3 local;
  varying vec2 wing;
  varying vec3 world;
  varying float feature;
  uniform float now, flare;
  attribute float detail;
  void main(){
    local=position;wing=uv;feature=detail;
    vec3 p=position;
    float span=abs(p.x)/4.6;
    float phase=now*2.14-2.7*span+.52*p.z;
    p.y+=span*span*(2.1*sin(phase)+.6)+.15*sin(phase);
    p.y+=flare*span*1.3;
    if(p.z< -1.1){
      float trail=-1.1-p.z;
      p.x+=trail*.23*sin(now*2.1+.86*p.z);
      p.y+=trail*.14*cos(now*2.4+.76*p.z);
    }
    world=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`
const fragment=`
  varying vec3 local,world;
  varying vec2 wing;
  varying float feature;
  uniform float now,flare,hurt;
  uniform vec3 lightInk,darkInk;
  float line(float x,float w){return 1.-smoothstep(w,w+fwidth(x),abs(x));}
  void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec3 eye=normalize(cameraPosition-world);
    float rim=pow(1.-abs(dot(eye,n)),2.);
    float x=abs(local.x),z=local.z;
    float u=abs(wing.x),v=wing.y;
    float gleam=.5+.5*sin(5.*z-7.*x+2.*now);
    vec3 gold=mix(vec3(.53,.185,.044),vec3(2.1,1.38,.41),gleam);
    vec3 col=darkInk;
    if(feature<.5){
      float edge=min(v,1.-v);
      float feather=v+.07*sin(u*10.)+.02*sin(u*39.);
      float stripe=fract(6.*feather+.75*sqrt(u+.001));
      float ribs=line(stripe-.45,.035)*smoothstep(.17,.4,u);
      float arc=length(vec2(.87*x,z-.82));
      float crown=line(arc-1.25,.014)+line(arc-1.14,.032);
      float vein=.11*gleam+.46*pow(v,4.)+.23*sin(feather*8.+u*4.);
      col=mix(darkInk,lightInk,clamp(vein,0.,1.));
      col+=lightInk*(ribs*.44+rim*.67);
      col=mix(col,gold,clamp(crown+line(edge-.06,.01)+line(edge-.08,.003),0.,1.));
      vec2 cell=vec2(4.*x,4.*z);
      vec2 id=floor(cell);
      float star=fract(sin(dot(id,vec2(93.62,21.47)))*108.4);
      float rad=length(fract(cell)-.5);
      float point=(1.-smoothstep(.027,.13,rad))*step(.57,star)*(.7+.26*cos(2.*now+star*41.));
      col+=vec3(.9,1.28,1.6)*point*2.;
      col+=lightInk*pow(1.-edge,48.)*(1.1+gleam);
      float jewel=length(vec2(x*1.7,z-.82));
      col=mix(col,gold,line(jewel-.41,.058));
      col+=lightInk*2.6*(1.-smoothstep(.15,.37,jewel));
    }else if(feature<1.5)col=gold;
    else if(feature<2.5)col=lightInk*(1.2+gleam);
    else if(feature<3.5)col=darkInk*.46;
    else col=vec3(3.,2.4,1.35);
    col*=.67+.38*max(0.,dot(n,vec3(.4,.87,.27)));
    col+=.55*rim*lightInk+flare*.4*vec3(2.,.64,.23)+hurt*vec3(1.4,.33,.18);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function rayGeometry(lite){
  const p=[],tex=[],detail=[],indices=[]
  function grid(cols,rows,material,sample){
    const start=p.length/3
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=j/cols,v=i/rows
      const [x,y,z]=sample(u,v)
      p.push(x,y,z);tex.push(2*u-1,v);detail.push(material)
      if(i&&j){
        const a=start+i*(cols+1)+j,b=a-cols-1
        indices.push(b-1,b,a-1,b,a,a-1)
      }
    }
  }
  for(const side of [-1,1]){
    grid(lite?36:82,lite?12:28,0,(u,v)=>{
      const s=Math.abs(u*2-1),r=1-s
      const z=2.12-2.1*s**1.5-(3.95-1.1*Math.sin(s*6.28)-1.2*s)*v*r
      const y=.33*s-.62*s**2+side*Math.sin(Math.PI*v)**.65*(.08+.63*Math.exp(-s*s*16))*r
      return [(u*2-1)*4.6,y,z]
    })
  }
  function pearl(x,y,z,rx,ry,rz,m){
    grid(lite?8:12,7,m,(u,v)=>{
      const a=2*Math.PI*u,b=Math.PI*v
      return [x+rx*Math.cos(a)*Math.sin(b),y+ry*Math.cos(b),z+rz*Math.sin(a)*Math.sin(b)]
    })
  }
  for(const sign of [-1,1]){
    // Rolled cephalic fins, eye masks, and two long rippling silk pennants.
    grid(12,20,1,(u,t)=>{
      const a=u*6.283,r=.26*(1-t)**.73
      return [sign*(.76+.45*Math.sin(t*3.4)+r*Math.cos(a)),r*Math.sin(a)+t*t*.66,1.54+t*1.52]
    })
    pearl(sign*.69,.06,1.82,.32,.245,.28,1)
    pearl(sign*.73,.05,1.98,.26,.19,.21,3)
    pearl(sign*.75,.075,2.1,.16,.11,.13,2)
    pearl(sign*.79,.1,2.185,.048,.056,.05,4)
    for(let i=0;i<5;i++)pearl(sign*(.55+i*.041),-.4+i*.014,1.35-i*.19,.19,.04,.054,2)
    grid(6,32,2,(u,t)=>{
      const a=u*6.283,r=.07*(1-t)
      return [sign*(.41+.65*t)+r*Math.cos(a),r*Math.sin(a),-1.08-4.4*t]
    })
    for(let j=0;j<6;j++)pearl(sign*(.41+.65*j/6),0,-1.08-4.4*j/6,.08,.08,.14,1)
  }
  grid(8,42,3,(u,t)=>{
    const a=u*6.283,r=.16*(1-t)
    return [r*Math.cos(a),r*Math.sin(a),-1.34-6*t]
  })
  for(let j=0;j<12;j++)pearl(0,0,-1.8-j*.46,.14-j*.009,.14-j*.009,.08,j%2?1:2)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('detail',new T.Float32BufferAttribute(detail,1))
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  g.setIndex(indices)
  g.boundingSphere=new T.Sphere(new T.Vector3(),9)
  return g
}

export function surfLift(left){
  return Math.min(1,left*3,(8-left)*5)*.37
}

export function starMantas(scene,lite){
  const geo=rayGeometry(lite)
  function manta(name,light,dark){
    const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      uniforms:{now:{value:0},flare:{value:0},hurt:{value:0},
        lightInk:{value:new T.Color(light)},darkInk:{value:new T.Color(dark)}}})
    const m=new T.Mesh(geo,material)
    m.name=name
    scene.add(m)
    return m
  }
  const surfers=Array.from({length:4},(_,i)=>manta('Star skiff '+(i+1),0x5cffff,0x102d61))
  const fire=new T.Color(0xff9633),ice=new T.Color(0x62eaff)
  const sky=manta('Keeper of the Quay',0x49fff3,0x201553)
  const guardians=shoreRays(scene,lite)
  const course=flightRings(scene)
  const turns=surfers.map(()=>({air:false,time:0,bank:0}))
  const update=d=>{
    const now=d[10],state=d[1850],stage=d[1990]
    course(d)
    for(let i=0;i<4;i++){
      const m=surfers[i],p=3250+i*3,remaining=d[p]
      const flight=d[3380+8*i]>0
      m.visible=(remaining>0||flight)&&state!==11&&state!==12
      const turn=turns[i]
      if(!flight){turn.air=false;turn.bank=0}
      if(!m.visible)continue
      const u=m.material.uniforms
      u.now.value=now*1.9
      u.lightInk.value.copy(d[1997]>=3?fire:ice)
      u.flare.value=.22+.12*Math.cos(now*4)
      if(flight){
        // Bank only the mount, easing into lateral motion without rolling
        // either rider's horizon. Repeated camera passes share one sample.
        const dt=now-turn.time
        if(!turn.air||dt<0||dt>.2)turn.bank=0
        else if(dt>0){
          const dx=d[32+16*i]-m.position.x,dz=d[33+16*i]-m.position.z
          const side=(dx*d[35+16*i]-dz*d[34+16*i])/dt
          const target=T.MathUtils.clamp(-side*.031,-.34,.34)
          turn.bank=T.MathUtils.damp(turn.bank,target,8,dt)
        }
        turn.time=now;turn.air=true
        const charge=d[3387+8*i],ring=3459+10*i
        u.lightInk.value.lerp(fire,charge)
        u.flare.value+=.35*charge+.42*Math.max(0,d[ring+2]*5-4)
      }
      const height=flight?d[3381+8*i]:surfLift(remaining)
      m.position.set(d[32+16*i],(flight?height-.22:height*.67)+d[2500+8*i],d[33+16*i])
      m.rotation.set(-.11,flight?Math.atan2(d[34+16*i],d[35+16*i]):Math.atan2(d[p+1],d[p+2]),turn.bank+.065*Math.sin(now*3),'YXZ')
      const size=flight?.79*Math.min(1,height):height*.75
      m.scale.set(size,size*.32,size*1.36)
    }
    const chart=d[2145]===127
    const angle=now*.105-.69
    sky.visible=(stage===1&&state<2||stage===5&&state===8)&&!d[3281]
    if(sky.visible){
      const r=chart?26:39
      sky.material.uniforms.now.value=now*.62
      sky.material.uniforms.flare.value=chart?.6:.08
      sky.position.set(Math.sin(angle)*r,chart?9+Math.cos(angle*3)*2:13+Math.cos(angle*3)*3,-Math.cos(angle)*r)
      sky.rotation.set(.16*Math.cos(angle*3),Math.PI*.5-angle,.34+.28*Math.sin(now*.4),'YXZ')
      sky.scale.setScalar(chart?1.3:.94)
    }
    guardians(d)
  }
  // In first person the camera looks down through the rider’s feet.
  // Keep the mount visible to everyone except the current eye.
  update.eye=who=>{
    course.eye(who)
    for(let i=0;i<2;i++)surfers[i].layers.set(i===who?31:0)
  }
  return update
}
