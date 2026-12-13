import * as T from 'three'
const {sin,cos,PI,pow}=Math, tau=PI*2
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)
const hash=i=>T.MathUtils.euclideanModulo(sin(34.185*i+45.7)*41456,1)
const iron=0x231826,bronze=0xa7471b,gold=0xf99631,hot=0xffe26b,coal=0xff3904
const v=(x,y,z)=>new T.Vector3(x,y,z)
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z);parent.add(g);return g
}
function metal(color){
  return new T.MeshStandardMaterial({color,roughness:.36,metalness:.48,emissive:color,emissiveIntensity:.24})
}
function light(color,k=1,opacity=1){
  return new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k),side:T.DoubleSide,
    transparent:true,opacity,depthWrite:false,blending:opacity<1?T.AdditiveBlending:T.NormalBlending})
}
function mesh(g,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o
}
function hoop(g,r,w,m,y=0){
  const o=mesh(g,new T.TorusGeometry(r,w,7,64),m,0,y)
  o.rotation.x=PI/2;return o
}
function path(g,coords,w,m){
  const curve=new T.CatmullRomCurve3(coords)
  return mesh(g,new T.TubeGeometry(curve,Math.max(12,coords.length*2),w,6,false),m)
}
// A flowing crust with hot veins. The same field climbs up flame tongues,
// spirals along the kiln bore, and spreads across horizontal pools.
function magma(clock,crust=false){
  const m=light(0xffffff)
  m.depthWrite=crust
  m.onBeforeCompile=s=>{
    s.uniforms.forgeTime=clock
    s.vertexShader='varying vec2 forgeUV;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nforgeUV=uv;')
    s.fragmentShader=`
      uniform float forgeTime;
      varying vec2 forgeUV;
      float ash(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        vec4 a=fract(sin(dot(i,vec2(43.7,91.4))+vec4(0.,43.7,91.4,135.1))*417.51);
        return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
      }\n`+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=forgeUV*vec2(12.,11.);
      float time=forgeTime;
      p.x+=1.4*sin(p.y*.8-time*5.);
      p.y-=time*5.;
      float n=ash(p)+.44*ash(2.7*p+time)+.21*ash(5.2*p-time*3.);
      #ifdef CRUST
        float h=1.-smoothstep(.01,.24,abs(n-.8));
        diffuseColor.rgb=mix(vec3(.063,.009,.006),vec3(2.3,.077,.004),h);
        diffuseColor.rgb+=vec3(1.,.86,.12)*pow(h,6.);
      #else
        float h=clamp(n*.67+.21-forgeUV.y*.69,0.,1.);
        diffuseColor.rgb=mix(vec3(.85,.008,.001),vec3(2.1,.48,.012),h*h*h);
        diffuseColor.rgb+=vec3(1.6,1.45,.94)*pow(h,8.);
        diffuseColor.a*=smoothstep(.19,.59,h)*(1.-smoothstep(.77,1.,forgeUV.y));
      #endif`)
  }
  if(crust)m.defines={CRUST:1}
  return m
}
// Asymmetric tongues bend and narrow toward a swept tip.
function tongue(){
  const geo=new T.CylinderGeometry(.02,1,1,12,10,true)
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getY(i)+.5,w=.71+.24*sin(8*u)
    p.setX(i,p.getX(i)*w+.32*sin(u*6)+u*.48)
    p.setZ(i,p.getZ(i)*w+u*u*.31)
  }
  return geo
}
function batch(g,geo,m,n){
  const o=new T.InstancedMesh(geo,m,n),a=new T.Object3D(),c=new T.Color()
  o.frustumCulled=false;g.add(o)
  o.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return (i,x,y,z,w,h,d,rx=0,ry=0,rz=0,color)=>{
    a.position.set(x,y,z);a.scale.set(Math.max(.0001,w),Math.max(.0001,h),Math.max(.0001,d))
    a.rotation.set(rx,ry,rz,'YXZ');a.updateMatrix();o.setMatrixAt(i,a.matrix)
    if(color!=null)o.setColorAt(i,c.set(color))
    if(i===n-1){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
  }
}
function eruption(g,n,reach,height){
  const sparks=batch(g,new T.OctahedronGeometry(1),light(0xffffff,2.4),n)
  return p=>{
    for(let i=0;i<n;i++){
      const a=i*2.4,u=smooth(p,hash(i)*.16,.72+hash(18+i)*.28),r=reach*u*(.39+.61*hash(31+i))
      const h=height*(.2+.8*hash(i+15)),w=(.024+.055*hash(i+8))*sin(PI*u)
      sparks(i,r*sin(a),.08+4*u*(1-u)*h,r*cos(a),w,w*3.3,w,Math.atan2(reach,4*h*(1-2*u)),a,0,i%3?gold:hot)
    }
  }
}
function backdraft(g,c,clock){
  // A rolling blast front peels outward like the lip of a breaking wave.
  const lip=hoop(g,1,.052,light(hot,3))
  const curl=mesh(g,new T.CylinderGeometry(1.16,.9,1,64,1,true),magma(clock))
  const debris=eruption(g,108,c.radius,1.9)
  return (t,p)=>{
    const u=smooth(p,0,.83),r=.44+(c.radius-.44)*(1-pow(1-u,2)),h=1.16*sin(PI*p)
    lip.scale.set(r,r,1);lip.position.y=.1+h*.26
    curl.scale.set(r,h,r);curl.position.y=.04+h*.5;curl.rotation.y=-2*t
    debris(p)
  }
}
function kiln(g,c,clock){
  // A broad helical jet with a white core and separated twisting filaments.
  const bore=group(g,...c.origin.toArray())
  const aim=c.target.clone().sub(c.origin).normalize()
  bore.quaternion.setFromUnitVectors(v(0,1,0),aim)
  const jet=group(bore)
  mesh(jet,new T.CylinderGeometry(.82,.07,1,32,8,true),magma(clock),0,.5)
  mesh(jet,new T.CylinderGeometry(.36,.056,1,18),light(hot,2,.31),0,.5)
  const helix=group(jet)
  for(let j=0;j<5;j++){
    const coords=[]
    for(let i=0;i<=42;i++){
      const u=i/42,a=j*tau/5+u*13,r=.07+u*.96
      coords.push(v(sin(a)*r,u*c.radius,cos(a)*r))
    }
    const rope=path(helix,coords,j%2?.038:.072,light(j%2?gold:coal,1.55,.92))
    rope.scale.y=1/c.radius
  }
  const blast=group(g,...c.target.toArray()),spray=eruption(blast,76,1.65,1.2)
  return(t,p)=>{
    const u=smooth(p,0,.18),k=1-smooth(p,.65,1)
    jet.scale.set(k,c.radius*u,k);helix.rotation.y=t*10
    jet.position.y=(1-k)*c.radius
    spray(smooth(p,.14,1))
  }
}
function blackIron(g,c){
  const steel=metal(0x493446)
  steel.transparent=true;steel.opacity=c.first?.54:.75;steel.depthWrite=false
  const plates=batch(g,new T.CylinderGeometry(.43,.56,1,6),steel,30)
  const rims=batch(g,new T.BoxGeometry(1,1,1),light(gold,1.7),30)
  const rivets=batch(g,new T.IcosahedronGeometry(.08),metal(gold),30)
  const rim=hoop(g,1.15,.032,light(coal,2),.16)
  const etch=batch(g,new T.OctahedronGeometry(1),light(coal,1.6),30)
  const links=hoop(g,1.17,.017,light(gold,1.6),c.first?1.11:1.65)
  return (t,p)=>{
    const u=smooth(t,0,.46)*(1-smooth(p,.84,1))
    for(let i=0;i<30;i++){
      const row=i%3,a=i/3|0,angle=a*tau/10+row*.24+.65*t
      const face=(1-cos(angle))*.5
      const r=1.17+.8*(1-u),x=sin(angle)*r,z=cos(angle)*r
      let y=.32+row*.64+.09*sin(t*3+angle)
      if(c.first)y+=row===2?.47:row===1?.028:0
      const h=u*(c.first?.24:.54)*(.56+.44*face)
      plates(i,x,y,z,.67*u,h,.18,0,angle)
      rims(i,x,y+h*.46,z,.48*u,.034*u,.138,0,angle)
      rivets(i,x*.916,y,z,u*.68,u*.68,u*.68,0,angle)
      etch(i,x*.92,y,z,.134*u,h*.44,.032,0,angle)
    }
    rim.scale.setScalar(u);links.scale.setScalar(u)
  }
}
function toll(g,c){
  const bell=group(g,0,2.86,-1.7),brass=metal(gold),lit=light(hot,2)
  const rim=[[.04,.69],[.21,.65],[.33,.55],[.4,.4],[.43,.03],[.54,-.24],[.69,-.39],[.68,-.46],[.61,-.46],[.49,-.26],[.34,.02],[.24,.51],[.02,.58]]
  mesh(bell,new T.LatheGeometry(rim.map(a=>new T.Vector2(...a)),40),brass)
  hoop(bell,.45,.024,lit,-.025);hoop(bell,.677,.027,lit,-.455)
  const crown=hoop(bell,.135,.055,brass,.735);crown.rotation.x=0
  const studs=batch(bell,new T.OctahedronGeometry(1),lit,16)
  for(let i=0;i<16;i++){
    const a=i*PI/8
    studs(i,.432*sin(a),.14,.432*cos(a),.055,.114,.031,0,a)
  }
  hoop(bell,.346,.022,lit,.44)
  const clapper=group(bell)
  mesh(clapper,new T.CylinderGeometry(.03,.05,.6,8),metal(iron),0,-.21)
  mesh(clapper,new T.SphereGeometry(.13,12,8),lit,0,-.54)
  const waves=[0,1,2].map(()=>hoop(g,1,.032,light(gold,2.8,.8)))
  const sparks=eruption(g,80,c.radius,1.45)
  return(t,p)=>{
    bell.scale.setScalar(smooth(t,0,.15)*(1-smooth(p,.61,1)))
    bell.rotation.z=sin(t*10)*.56;clapper.rotation.z=-bell.rotation.z*1.44
    bell.position.y=(c.first?2.12:2.43)+.15*cos(t*7)
    bell.position.z=c.first?-3.4:-2.1
    waves.forEach((o,i)=>{
      const u=smooth(p,.04+i*.12,.65+i*.14)
      o.scale.set(c.radius*u,c.radius*u,1);o.position.y=.22+i*.33+u*.18
      o.material.opacity=.85*sin(PI*u)
    })
    sparks(p)
  }
}
function hammer(g,c,clock){
  const impact=group(g,c.target.x,0,c.target.z),head=group(impact)
  mesh(head,new T.BoxGeometry(2.8,1.28,1.3),metal(iron))
  for(const s of [-1,1]){
    mesh(head,new T.BoxGeometry(.45,1.5,1.5),magma(clock,true),s*1.32)
    mesh(head,new T.BoxGeometry(.16,1.44,1.38),metal(gold),s*.97)
    mesh(head,new T.BoxGeometry(.06,1.4,1.36),light(hot,2),s*.82)
  }
  mesh(head,new T.CylinderGeometry(.12,.18,3,12),metal(bronze),0,1.7)
  hoop(head,.21,.055,light(hot),3.14)
  const crest=mesh(head,new T.OctahedronGeometry(.47),light(gold,2),0,0,.67)
  crest.scale.z=.4
  mesh(head,new T.OctahedronGeometry(.3),metal(bronze),0,0,.786).scale.z=.4
  for(let j=0;j<5;j++)hoop(head,.175-.012*j,.036,j%2?metal(gold):light(coal),1.45+.3*j)
  const studs=batch(head,new T.IcosahedronGeometry(.055),metal(gold),16)
  for(let j=0;j<16;j++)studs(j,(j%8-3.5)*.21,j<8?.51:-.51,.66,1,1,1)
  const blast=eruption(impact,128,c.radius,2.9),ring=hoop(impact,1,.038,light(hot,3),.1)
  return(t,p)=>{
    const u=smooth(t,.04,1.1),hit=smooth(t,1.1,2.25)
    head.position.y=.8+(1-u*u)*4.3
    head.rotation.set(-.42*u,.5,u-1)
    head.scale.setScalar(smooth(t,0,.3)*(1-smooth(hit,.25,.8)))
    blast(hit);ring.scale.setScalar(c.radius*hit);ring.visible=t>1.1
  }
}
function bloom(g,c,clock){
  const eruptionTime=eruption(g,230,c.radius,3.2)
  const balls=batch(g,new T.DodecahedronGeometry(1),magma(clock,true),36)
  const glow=batch(g,new T.IcosahedronGeometry(1),light(coal,2,.6),36)
  const jets=batch(g,tongue(),magma(clock),18)
  const pool=mesh(g,new T.CircleGeometry(1,56),magma(clock,true),0,.055)
  pool.rotation.x=-PI/2
  return(t,p)=>{
    const u=smooth(p,0,.62)
    pool.scale.setScalar(c.radius*u*(1-smooth(p,.72,1)))
    for(let i=0;i<36;i++){
      const a=i*2.4,r=(.4+.6*hash(i))*c.radius,age=smooth(p,.052*hash(i),.65+.34*hash(i+41))
      const w=(.065+.146*hash(i+2))*sin(PI*age),x=sin(a)*r*age,z=cos(a)*r*age
      const y=.22+sin(PI*age)*(1.1+hash(i+65)*3.2)
      balls(i,x,y,z,w,w*1.33,w,t*5,a);glow(i,x,y,z,w*1.27,w*1.5,w*1.27)
      if(i<18){
        const f=smooth(p,.04,.53),h=sin(PI*f)*(1.1+1.5*hash(i))
        jets(i,sin(a)*r*(.55+.45*f),h*.34,cos(a)*r*(.55+.45*f),h*.3,h,h*.3,.65,a)
      }
    }
    eruptionTime(p)
  }
}
function brand(g,c,clock){
  const seals=[],ember=light(hot,2.4),rim=light(coal,2)
  const targets=c.targets.length?c.targets:[c.target]
  for(const point of targets){
    const o=group(g,point.x,point.y+1.05,point.z);seals.push(o)
    hoop(o,.32,.032,rim).rotation.x=0
    path(o,[v(-.31,.44,0),v(-.16,0,0),v(0,-.45,0),v(.16,0,0),v(.31,.44,0)],.043,ember)
    mesh(o,new T.OctahedronGeometry(.135),rim)
  }
  const stamp=group(g,c.target.x,0,c.target.z)
  const circle=hoop(stamp,1,.027,light(gold,1.9),.12)
  const scorch=mesh(stamp,new T.RingGeometry(.79,1,64),magma(clock,true),0,.08)
  scorch.rotation.x=-PI/2
  return(t,p)=>{
    seals.forEach((s,i)=>{
      const k=smooth(t,i*.05,.3+i*.05)
      s.position.copy(targets[i]);s.position.y+=1.05;s.scale.setScalar(k*(1+.12*sin(6*t+i)));s.rotation.y=(1-k)*tau+.23*sin(t*3)
    })
    const r=c.radius*smooth(t,0,.67)
    circle.scale.set(r,r,1);scorch.scale.setScalar(r);scorch.rotation.z=t
  }
}
function wake(g,c,clock){
  const field=group(g,c.target.x,0,c.target.z)
  const rock=mesh(field,new T.CircleGeometry(1,72),magma(clock,true),0,.048)
  rock.rotation.x=-PI/2
  const flames=batch(field,tongue(),magma(clock),66)
  const cinders=batch(field,new T.OctahedronGeometry(1),light(hot,2),96)
  const border=hoop(field,1,.018,light(coal,3),.07)
  return(t,p)=>{
    const r=c.radius*smooth(t,0,.38)*(1-smooth(p,.87,1))
    rock.scale.setScalar(r);border.scale.set(r,r,1)
    for(let i=0;i<96;i++){
      const a=i*2.4,d=r*Math.sqrt(i/96),x=d*sin(a),z=d*cos(a),f=(t+hash(i))%1
      const w=.055*sin(PI*f)
      cinders(i,x+.23*sin(5*f+a),.36+2*f,z,w,w*2,w)
      if(i<66){
        const h=(.29+hash(i)*1.13)*(.82+.18*sin(a+12*t)+.47*cos(4*PI*t))
        flames(i,x,.045+h*.5,z,.48,h,.45,0,a,.26*sin(a+t*6))
      }
    }
  }
}
function phoenix(g,c,clock){
  const fire=group(g),gilt=light(gold,1.6),red=light(coal,1.3)
  const feathers=batch(fire,new T.OctahedronGeometry(1),light(0xffffff,1.8),52)
  const plumes=batch(fire,tongue(),magma(clock),15)
  mesh(fire,new T.IcosahedronGeometry(.32,2),magma(clock,true)).scale.set(.67,1.66,1.06)
  mesh(fire,new T.SphereGeometry(.19,16,12),metal(gold),0,.5,.13).scale.set(.8,1.16,1.28)
  mesh(fire,new T.ConeGeometry(.11,.38,7),metal(gold),0,.48,.43).rotation.x=1.67
  for(const s of [-1,1]){
    mesh(fire,new T.SphereGeometry(.036,8,6),gilt,s*.104,.56,.303)
    path(fire,[v(.04*s,.62,.34),v(.14*s,.64,.23),v(.32*s,.73,-.31)],.055,red)
    path(fire,[v(0,.58,.12),v(.18*s,.82,-.08),v(.25*s,.86,-.27)],.045,red)
  }
  const soul=mesh(g,new T.IcosahedronGeometry(.21,2),light(hot,1.2,.4))
  const corona=hoop(fire,.49,.015,light(gold,2),.42)
  corona.rotation.x=.22;corona.position.z=-.12
  const tips=batch(fire,new T.OctahedronGeometry(1),light(coal,1.55),52)
  const embers=eruption(group(g,c.target.x,0,c.target.z),106,2.5,2.2)
  return(t,p)=>{
    const u=smooth(p,.11,.91)
    fire.position.lerpVectors(c.target,c.origin,u)
    fire.position.y+=.46+sin(PI*u)*(c.first?.56:1.34)
    fire.scale.setScalar(smooth(p,0,.18)*(1-smooth(p,.53,.93))*(c.first?.77:1))
    for(let i=0;i<52;i++){
      const s=i%2?-1:1,f=Math.floor(i/2)/26
      const flap=sin(8*t-f*.88),x=.18+f*1.66,y=.08+.73*f*flap+.39*sin(f*PI)+.49*f*f,h=.24+.51*f
      const tilt=-s*(.65+f*.59-.35*flap)
      feathers(i,x*s,y,-.48*f,.106,h,.077,-.57,0,tilt,i%4<2?gold:i%3?coal:hot)
      tips(i,x*s,y-.15,-.48*f-.03,.076,h*1.25,.086,-.9,0,tilt)
      if(i<15){
        const a=i*2.4
        plumes(i,.41*sin(a),-.85+.23*cos(t*8+a),-.6-.42*hash(i),.21,1.56,.21,-2.23,.45*sin(a),.16)
      }
    }
    soul.position.lerpVectors(fire.position,c.origin,smooth(p,.68,1));soul.scale.setScalar(.85*smooth(p,.57,.7)*sin(PI*p))
    embers(smooth(p,0,.7))
  }
}
const forge=[null,backdraft,kiln,blackIron,toll,hammer,bloom,brand,wake,phoenix]
export function orrenMagic(root,slot,ctx){
  const clock={value:0},animate=forge[slot](root,ctx,clock)
  return(t,p)=>{clock.value=t;animate(t,p)}
}
