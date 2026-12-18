import * as T from 'three'

const {sin,cos,PI,sqrt}=Math,TAU=2*PI
const {lerp,clamp}=T.MathUtils

// The spring lives beyond the north edge of the court. At its tightest
// it has three complete turns. The last, broad curve spills toward the
// near bank and is still entirely outside the playable ground.
export function unwind(paint,engine,lite,sculpt,finish){
  const front=[
    [-32,6,-33],[-17,8,-32],[-2,10,-33],[11,12,-35],
    [19,13,-38],[22,14,-43],[18,14.5,-49],[6,15.1,-53],
    [-9,15.6,-52],[-22,15,-51],[-33,15.3,-57],[-40,17.2,-69]
  ]
  const points=front.map(p=>new T.Vector3(...p))
  const start=points.length
  for(let i=0;i<=94;i++){
    const v=i/94,a=v*TAU*3.12,r=1.54+23.51*(1-v)*Math.exp(-v*.923)
    points.push(new T.Vector3(-17.2-r*cos(a),19.6+.297*r*sin(a)-.043*r*cos(a),-81-r*sin(a)))
  }
  const path=new T.CatmullRomCurve3(points)
  path.arcLengthDivisions=706
  const length=path.getLength(),step=lite?171:248
  const spans=path.getLengths(points.length-1)
  const knee=spans[start]/spans[spans.length-1]
  const spring=sculpt(),frame=[]
  let seed=18839
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<=step;i++){
    const u=i/step,p=path.getPointAt(u),f=path.getTangentAt(u)
    const bank=lerp(.146*sin(u*21.3),.18*sin(u*31.7),u)
    const across=new T.Vector3(f.z,0,-f.x).normalize().applyAxisAngle(f,bank)
    const up=f.clone().cross(across).normalize()
    const width=u<knee?lerp(9.6,4.91,sqrt(u/knee)):lerp(4.91,.62,(u-knee)/(1-knee))
    frame.push({p,across,up,width})
  }

  // One arclength parameter runs through every feature. That keeps
  // the cables, polished edges and deck together as the spring lets go.
  function pos(u,x,h,layer,s=x,t=h){
    const ix=clamp(u,0,1)*step,i=Math.min(step-1,ix|0)
    const a=frame[i],b=frame[i+1],w=ix-i
    const offset=axis=>lerp(a.p[axis]+a.width*x*a.across[axis]+h*a.up[axis],
      b.p[axis]+b.width*x*b.across[axis]+h*b.up[axis],w)
    return [offset('x'),offset('y'),offset('z'),s,t,layer,u]
  }
  spring.grid(step,1,(u,v)=>pos(u,v-.5,0,0,length*u,v))
  for(const side of [-1,1]){
    // The running surface has a polished inlaid border, a rolled brass
    // lip and hanging walls of hammered, heat-darkened bronze.
    for(const [x,h,r,k] of [[.496,.11,.14,1],[.498,-.15,.09,1],[.486,-1.48,.11,2]]){
      spring.grid(step,lite?3:5,(u,v)=>{
        const id=Math.round(step*u),span=Math.min(1,frame[id].width*.25)
        return pos(u,side*(x+span*r*cos(v*TAU)/frame[id].width),span*(h+r*sin(v*TAU)),k,length*u,v)
      })
    }
    spring.grid(step,1,(u,v)=>pos(u,side*(.493-.008*v),lerp(-.056,-1.53,v)*Math.min(1,frame[Math.round(step*u)].width*.25),2,length*u,v))
    if(!lite)for(const k of [.281,.304,.351]){
      spring.grid(step,1,(u,v)=>pos(u,side*(k+.007*(v-.5)),.034,1,length*u,v))
    }
    const posts=lite?45:77
    let drop=0
    for(let i=0;i<posts;i++){
      const u=i/posts,heft=1-.68*u*u
      const height=(.21+.69*random()**3)*heft
      // The broken stanchions leave irregular teeth beneath the rail.
      const next=(1.61+4.17*random()**3)*heft
      const tower=(v,h)=>spring.grid(lite?4:6,1,(t,s)=>pos(v+.098*heft*cos(t*TAU)/length,
        side*.494+.026*heft*sin(t*TAU),s*h,h>0?1:2,t,s))
      tower(u,height)
      tower(u,-next)
      if(!lite&&i%2===0&&u<.73){
        const w=.042*heft
        spring.grid(4,2,(t,s)=>pos(u+w*cos(t*TAU)/length*.74,side*(.491-s*.073),-.31-.784*s+.088*sin(t*TAU),2,t,s))
      }
      if(!lite){
        const ray=.118*heft
        spring.grid(4,1,(t,s)=>pos(u+ray*cos(t*TAU)/length,
          side*.494+.028*heft*sin(t*TAU),height+.137*s,3,t,s))
      }
      if(i>0&&u<.84){
        const sag=(.71+3.49*random()**2)*(1-u*.71)
        spring.grid(lite?5:9,3,(t,s)=>{
          const fall=lerp(drop,next,t)+sag*4*t*(1-t)
          return pos((i-1+t)/posts,side*.495+.009*cos(s*TAU),.031*sin(s*TAU)-fall,4,t,s)
        })
      }
      drop=next
      if(i%3===2||u>.77)continue
      spring.grid(2,1,(t,s)=>pos(u+t*1.14/length,side*.478,
        -lerp(1.13,1.86+.861*next,s)+.18*(t-.5),2,t+.13*i,s))
    }
  }
  const mesh=paint(engine,'The spring of the Orrery',spring.done(false),vertex,metal+finish,{side:T.DoubleSide})
  mesh.visible=false
  const flakes=slivers(paint,engine,lite,finish,random)
  return p=>{
    mesh.visible=p>.171&&p<.887
    flakes.visible=p>.207&&p<.958
  }
}

const vertex=`
  uniform float morning;
  attribute vec4 detail;
  varying vec3 world;
  varying vec4 panel;
  varying float ignition;
  void main(){
    panel=detail;
    float p=morning;
    float u=detail.w;
    // Movement travels from the innermost coil to the outermost lip.
    // Lift the mechanism from the shaft and let it sink again as the
    // released sun rises between the two halves of the old sky.
    float start=.168+.063*(1.-u);
    float away=.617+.041*u;
    float lift=smoothstep(start,.417+.018*(1.-u),p);
    float settle=smoothstep(away,.851+.026*u,p);
    float unroll=smoothstep(.173,.788,p);
    float strength=smoothstep(.14,.89,u);
    float arc=(unroll-.566)*strength*2.66;
    vec2 hub=vec2(-17.2,-81.);
    vec2 offset=position.xz-hub;
    vec2 q=mat2(cos(arc),sin(arc),-sin(arc),cos(arc))*offset;
    q*=1.+strength*.167*(unroll-.44);
    world.xz=q+hub;
    float rise=10.21*smoothstep(.18,.693,p);
    float room=.277+.723*smoothstep(.018,.589,u);
    float pitch=.309*strength*(offset.y-q.y);
    world.y=position.y+pitch+rise-8.22;
    world.y-=(1.-lift)*38.3+settle*52.;
    // Let both tips disappear well below the shaft even in portrait.
    world.y-=48.*(1.-smoothstep(.173,.293,p)+smoothstep(.769,.876,p));
    world.y+=room*1.78*sin(6.72*u+10.1*p);
    world.y+=2.74*strength*smoothstep(.466,.641,p);
    ignition=exp(-23.1*abs(.34+.347*u-p));
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`

const metal=`
  varying vec3 world;
  varying vec4 panel;
  varying float ignition;
  void main(){
    vec3 direction=world-cameraPosition;
    float distance=length(direction);
    vec3 ray=direction/distance;
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    float u=panel.x,v=panel.y,part=panel.z;
    vec2 uv=world.xz*.136+vec2(.032,.079)*world.y;
    vec3 oxidation=texture2D(flow,uv).rgb;
    vec2 flake=texture2D(flow,uv*3.17+.117*oxidation.g).rg;
    float grain=.527*oxidation.r+.323*flake.x+.15*flake.y;
    float rust=smoothstep(.514,.79,grain);
    vec3 scratches=texture2D(flow,vec2(u*.317+.131*flake.g,v*3.15)).rgb;
    float noise=.367*scratches.r+.238*scratches.g+.395*flake.g;
    float blade=1.-smoothstep(.015,.041,abs(fract(2.31*u+.04*sin(112.*v))-.521));
    vec3 bronze=mix(vec3(.053,.027,.026),vec3(.207,.069,.018),grain);
    vec3 brass=vec3(.821,.331,.091);
    vec3 light=vec3(1.,.531,.263);
    float trim=0.,lamp=0.;
    float edge=pow(max(.0,1.-abs(dot(ray,n))),3.1);
    if(part<.5){
      float side=abs(v-.5);
      float block=abs(fract(u*.285)-.5);
      float deck=1.-smoothstep(.431,.451,side);
      float dots=length(vec2(block*.763,side-.402));
      float stripe=peak(side-.448,198.)+.621*peak(side-.367,337.);
      float bevel=peak(fract(u*.285)-.481,67.);
      float scales=peak(fract(1.14*u-.11*cos(v*3.142))-.57,25.);
      float tongue=.273*peak(side-.034,127.)+.087*peak(side,33.);
      trim=.318*bevel+stripe+.43*peak(dots-.057,113.)+tongue;
      bronze*=.236+.637*deck+.348*bevel;
      bronze*=1.-.69*scales;
      brass*=.423+.57*oxidation.g;
    }else if(part<1.5){
      trim=.743-.323*rust;
      lamp=.139+.239*ignition;
    }else if(part<2.5){
      float rod=peak(fract(u*.614)-.05,24.);
      float seam=peak(fract(u*.207)-.33,47.);
      trim=.351*rod+.433*seam;
      lamp=trim*grain*grain+.04*grain;
      bronze*=.51*(.38+.57*flake.r);
    }else if(part<3.5){
      lamp=.717+2.01*ignition+.138*sin(2.47*time+panel.w*41.);
      trim=.93;
    }else{
      bronze*=.157;
    }
    float sunward=max(.0,dot(n,north));
    vec3 bounce=reflect(ray,n);
    float polish=(.34+.66*grain)*(1.-rust*.483);
    float spot=length(bounce-north);
    float path=peak(ray.x,16.)*max(.0,-ray.z);
    float flicker=smoothstep(.18,.844,grain+.213*flake.g);
    float gleam=.261*peak(spot,7.2)+1.27*peak(spot,32.);
    vec3 col=bronze*(.417+.463*sunward+.318*edge);
    col+=brass*trim*polish*(.279+.537*edge+.161*sunward);
    col+=light*lamp*(.29+.581*grain);
    col+=light*(gleam+edge*path*.367)*(.44+1.36*polish);
    col+=light*trim*(.11+.583*edge)*ignition;
    if(part<1.5){
      float hit=.82*peak(spot-.31,12.)+.43*peak(spot-.86,11.);
      col+=vec3(.127,.097,.168)*polish*(.23+grain);
      col+=light*((.057+.517*path)*hit+.211*path+.081*edge)*flicker;
      col+=light*.473*ignition*flicker*flicker;
      float brine=peak(noise-.59,17.);
      float silk=smoothstep(.214,.677,grain*.553+.447*noise);
      float seam=1.-smoothstep(.0,.017,abs(fract(u*.374)-.53));
      col*=pow(.231+.584*silk,2.);
      col*=1.-.624*seam-.273*blade;
      col+=light*(.491*seam+.168*blade)*silk;
      col+=vec3(.162,.149,.218)*(.073+.411*noise)*brine;
      col+=light*(.041+.427*ignition)*brine*brine*grain;
      col+=light*path*(1.418*brine+.273*noise+.317*ignition);
      col+=light*trim*(.047+.87*noise*noise);
      col+=light*peak(noise-.572,133.)*peak(grain-.51,19.)*(1.731*ignition+.297*blade);
    }
    if(part>1.5&&part<2.5)col+=brass*pow(max(.0,v),3.)*.081;
    float dull=smoothstep(23.,93.,distance);
    float mist=1.-smoothstep(-18.,12.,world.y);
    float smoke=smoothstep(.211,.697,oxidation.r+.078*flake.x);
    vec3 haze=vec3(.266,.137,.127)+light*(path*.146+.167*mist)*smoke;
    // Backlit vapour runs between the pillars under the track.
    float tail=exp(-abs(.617-morning)*6.);
    vec2 steamUV=vec2(ray.x*.894,ray.y*1.94)-vec2(.082,.29)*morning;
    float steam=drift(steamUV+oxidation.r*.047);
    float smokeLight=smoothstep(.31,.61,steam)*smoothstep(.1,.87,dull+.193);
    haze+=light*smokeLight*(.031+.131*tail);
    col=mix(col,haze,.052+.281*dull+.31*mist+smokeLight*.092);
    gl_FragColor=vec4(col,1.);
`

// Little pieces of the globe tumble out of the fault. Keep their
// direction on the same plane as the shell, so a cut between cameras
// cannot change which piece of the eclipse they came from.
function slivers(paint,engine,lite,finish,random){
  const position=[],launch=[],spin=[]
  const count=lite?54:123
  const stone=new T.IcosahedronGeometry(1,0)
  const src=stone.attributes.position
  for(let i=0;i<count;i++){
    const side=i%2?1:-1
    const birth=.207+.37*random()
    const y=1.81*random()-.872
    const roll=random()*TAU
    const velocity=.076+.238*random()
    const lift=.016+.246*random()
    const size=(i%4?.00084+.00137*random():.0022+.00526*random()**2)*(lite?1.179:1)
    const life=.174+.208*random()
    const width=.311+.35*random(),height=.486+.926*random()
    for(let j=0;j<src.count;j++){
      const x=src.getX(j),z=src.getZ(j)
      position.push(width*x,height*src.getY(j),z*(.614+.246*x))
      launch.push(birth,life,y,side*size)
      spin.push(roll,velocity,lift)
    }
  }
  stone.dispose()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('launch',new T.Float32BufferAttribute(launch,4))
  geo.setAttribute('spin',new T.Float32BufferAttribute(spin,3))
  const flakes=paint(engine,'Fragments of the eclipse',geo,`
    attribute vec4 launch;
    attribute vec3 spin;
    uniform float morning;
    varying vec3 facet;
    varying vec2 burn;
    mat2 turn(float t){
      float c=cos(t),s=sin(t);
      return mat2(c,s,-s,c);
    }
    void main(){
      float born=launch.x;
      float t=clamp((morning-born)/launch.y,.0,1.);
      float side=sign(launch.w);
      float u=smoothstep(.298,.718,born);
      float spread=smoothstep(.401,.931,born);
      float size=.059+.096*smoothstep(.0,.226,born)+.067*smoothstep(.183,.52,born);
      float y=launch.z;
      float seam=.234*y+.078*sin(y*6.77)+.03*sin(y*11.723+.51);
      vec2 q=vec2(seam*size+side*(u*.277+spread*.208),size*y+u*.063+spread*.307);
      q+=t*vec2(side*spin.y,spin.z-.236*t);
      q.x+=.011*sin(6.2*t+spin.x);
      facet=position;
      facet.xy=turn(spin.x+8.21*side*t)*facet.xy;
      facet.yz=turn(2.91*spin.x-t*5.66)*facet.yz;
      float scale=abs(launch.w)*smoothstep(.0,.11,t)*(1.-smoothstep(.56,.97,t));
      vec3 r=vec3(q.x,.200629+q.y*.979667,-.979667+q.y*.200629)+facet*scale;
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*r,1.)).xyww;
      float flicker=.711+.289*sin(spin.x*.719+16.3*t);
      burn=vec2(flicker*(1.-t),abs(launch.w));
    }`,`
    varying vec3 facet;
    varying vec2 burn;
    void main(){
      vec3 face=normalize(cross(dFdx(facet),dFdy(facet)));
      float fire=pow(max(.0,1.-face.z),2.);
      float chip=smoothstep(.0017,.00293,burn.y);
      vec3 light=vec3(1.,.431,.176);
      vec3 hot=light*(3.41*burn.x+.476);
      vec3 slag=vec3(.053,.031,.044)+light*fire*(.311+2.82*burn.x);
      gl_FragColor=vec4(mix(hot,slag,chip),1.);
  `+finish,{side:T.DoubleSide,depthWrite:false})
  flakes.renderOrder=41
  flakes.visible=false
  return flakes
}
