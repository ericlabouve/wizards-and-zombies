import * as T from 'three'
import {sight} from './bellDivers.js'

const {sin,cos,PI,min,max,pow}=Math,tau=PI*2
const {smoothstep}=T.MathUtils
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// One timeline for the dome, the moving corona and the star above the rack.
// Times are derived from the cast, including after a spectator joins late.
// phase = windup, release, flash, envelope
// bounds = radius, reach, cast age, lunar
const uniforms=`
  uniform vec4 phase,bounds;
  uniform float apex;
`

// A small painted disc stays circular in both halves of a split screen.
// Seen from the zenith, it gives way to the attack's plan on the paving.
const diskVertex=uniforms+`
  varying vec2 p;
  varying float fade;
  void main(){
    vec4 view=modelViewMatrix*vec4(0.,apex,0.,1.);
    vec3 toEye=cameraPosition-modelMatrix[3].xyz-vec3(0.,apex,0.);
    float facing=abs(normalize(toEye).y);
    float distance=length(toEye);
    fade=phase.w*(1.-smoothstep(.68,.95,facing))*smoothstep(2.8,5.,distance);
    p=position.xy*2.86;
    view.xy+=p*(.71+.39*phase.x+.41*phase.z+.1*phase.y);
    gl_Position=projectionMatrix*view;
  }
`
const diskFragment=uniforms+`
  varying vec2 p;
  varying float fade;
  float ring(float d,float width){
    float a=max(fwidth(d),.004);
    return 1.-smoothstep(width,width+a,abs(d));
  }
  float star(vec2 q){
    q=abs(q);
    return 1.-smoothstep(.01,.126,length(q)+4.6*min(q.x,q.y));
  }
  void main(){
    float r=length(p);
    if(r>2.85||fade<.001)discard;
    float age=bounds.z,turn=atan(p.y,p.x),flash=phase.z;
    float shell=1.-smoothstep(.976,1.014,r);
    float edge=ring(r-1.,.022);
    float roundness=sqrt(max(0.,1.-r*r));
    float atmosphere,outer;
    vec3 disk,plume,ink;
    if(bounds.w<.5){
      // A faceted brass sunburst over moving convective bands. Rings of
      // different frequencies break up the prominences on the outer edge.
      vec2 c=p*vec2(11.,9.);
      c+=vec2(sin(c.y*.83+age*2.),sin(c.x*.67-age));
      float surface=sin(c.x+c.y)+.56*sin(c.x*1.38-c.y*1.59+age*4.);
      float fire=.7*sin(turn*18.+age*3.)+.46*sin(turn*35.-age*5.)+.29*cos(turn*73.+age*8.);
      float cone=abs(fract((turn-.287*age)*1.9098593+.5)-.5);
      float rays=max(0.,1.-cone*5.1);
      float rayLength=1.23+rays*(.848+.28*phase.x)+.124*fire;
      float spikes=smoothstep(rayLength-.13,rayLength,r)*(1.-smoothstep(rayLength,rayLength+.11,r));
      float wisps=.43+.29*fire;
      float flare=pow(max(0.,1.-abs(r-1.)*.64),3.);
      float spoke=pow(rays,4.)*(1.-smoothstep(1.61,2.666,r));
      float halo=ring(r-1.311,.016)+.65*ring(r-1.61,.009)*step(.15,cone);
      float trace=ring(r-1.19-.086*fire,.026)*smoothstep(.35,.68,wisps);
      outer=halo*.77+spikes*rays+.79*spoke+.52*trace;
      atmosphere=flare*(.43+.63*wisps)+outer;
      disk=mix(vec3(1.36,.067,.003),vec3(3.92,1.03,.057),roundness*.82+.116*surface);
      disk+=vec3(1.43,1.26,.73)*pow(roundness,4.);
      plume=mix(vec3(1.66,.042,.004),vec3(3.44,1.03,.084),clamp(outer+.37*wisps,0.,1.));
      ink=vec3(4.3,2.23,.46);
    }else{
      // A shaded lunar face, thin engraved epicycles and fixed stars in
      // the shadow. The crescent remains silver against a bright sky.
      float terminator=length(p-vec2(.399,.263));
      float crescent=smoothstep(.874,.899,terminator);
      float mare=.047*sin(8.*p.y+sin(p.x*12.))+.039*sin(19.*p.x+3.*p.y);
      vec3 night=vec3(.007,.067,.061)+vec3(.028,.169,.162)*(1.-roundness+mare);
      float stars=star(p-vec2(.211,.151))+star((p-vec2(.072,.47))*2.)+
        star((p-vec2(.418,-.215))*1.55)+star((p-vec2(-.173,-.354))*2.6);
      ink=vec3(.97,2.4,1.82);
      disk=mix(night+stars*ink,vec3(1.28,2.71,2.36)*(.91+mare),crescent);
      disk+=vec3(.49,.98,1.71)*ring(terminator-.859,.01);
      float vertex=abs(fract((turn+age*.216)*1.27323954+.5)-.5);
      float gems=1.-smoothstep(.072,.124,abs(r-1.438)*.39+vertex);
      float arcs=.81*ring(r-1.326,.017)+.61*ring(r-1.533,.012);
      float rays=pow(max(0.,1.-vertex*30.),2.)*(1.-smoothstep(1.84,2.42,r));
      float corona=pow(max(0.,1.-abs(r-1.)*.72),3.);
      outer=gems+arcs+.73*rays;
      atmosphere=.75*corona+outer;
      plume=mix(vec3(.09,.54,.47),vec3(.549,1.78,1.77),min(1.,outer));
    }
    vec3 color=mix(plume,disk,shell)+ink*(edge+flash*(bounds.w<.5?.57:.075));
    float alpha=clamp(shell+edge+atmosphere,0.,1.);
    gl_FragColor=vec4(color,alpha*fade);
    `+finish+`
  }
`

// A cylinder up to eye level keeps the refuge's footprint exactly at the
// combat radius. Above it, the ribs curve inward to the lunar oculus.
// Sunbreak reuses the same strip as an advancing curtain of heat.
function mantle(seg,rows){
  const g=new T.PlaneGeometry(1,1,seg,rows)
  const limit=new T.BufferAttribute(new Float32Array((seg+1)*(rows+1)),1)
  g.setAttribute('limit',limit)
  return g
}

const veilVertex=uniforms+`
  varying vec2 at;
  varying vec3 tint;
  attribute float limit;
  varying vec3 eye;
  void main(){
    float u=uv.x,v=uv.y,r=bounds.x,t=bounds.z;
    float angle=6.2831853*u;
    vec2 ray=vec2(cos(angle),sin(angle));
    float rho,h,edge,fold;
    if(bounds.w>.5){
      float bend=max(0.,(v-.2)*1.25);
      float phi=bend*1.518;
      rho=r*cos(phi);
      h=.164+min(v,.2)*8.446+sin(phi)*(apex-2.271);
      vec3 normal=normalize(vec3(ray.x*cos(phi),sin(phi),ray.y*cos(phi)));
      vec3 point=vec3(ray.x*rho,h,ray.y*rho);
      vec3 V=normalize(cameraPosition-modelMatrix[3].xyz-point);
      edge=pow(1.-abs(dot(normal,V)),3.);
      fold=.53+.47*sin(18.84956*u+t*2.1+v*5.6);
    }else{
      float tongue=sin(17.*angle+t*5.4)+.79*sin(31.*angle-t*7.16);
      fold=.56+.23*tongue;
      edge=.42+.38*sin(12.*angle+t*2.6);
      float push=.104+.896*smoothstep(0.,1.,phase.x);
      float wave=1.-pow(1.-phase.y,5.);
      if(phase.y>0.||phase.z>0.)push=.139+.861*wave;
      float curl=.22*sin(v*4.71)*(1.-v);
      rho=r*push+curl+.229*v*edge;
      h=.172+v*(.898+1.76*fold+.75*phase.x+1.23*phase.z);
    }
    float exposed=smoothstep(-.09,.17,limit-rho);
    at=uv;tint=vec3(edge,fold,mix(exposed,1.,smoothstep(2.63,4.75,h)));
    vec4 view=modelViewMatrix*vec4(ray.x*rho,h,ray.y*rho,1.);
    eye=-view.xyz;
    gl_Position=projectionMatrix*view;
  }
`

const veilFragment=uniforms+`
  varying vec2 at;
  varying vec3 tint,eye;
  float thread(float x,float w){
    return 1.-smoothstep(w,w+.002+fwidth(x),abs(x));
  }
  void main(){
    float u=at.x,v=at.y,age=bounds.z,flash=phase.z;
    float camera=smoothstep(.58,2.73,length(eye));
    float aim=max(smoothstep(.028,.23,length(eye.xy)/max(.01,eye.z)),smoothstep(2.,4.,length(eye)));
    float edge=tint.x,fold=tint.y,a;
    vec3 col;
    if(bounds.w>.5){
      // A medusa bell with a scalloped lip. Leave the path to the
      // sanctuary transparent so the crossing can be judged from outside.
      float front=1.-smoothstep(.02,.63,phase.x);
      float raised=.163+.837*smoothstep(front-.11,front+.07,v);
      float bend=.052*sin(age*2.1+v*5.6+u*18.84956);
      float frond=12.*u+.762+.037*age+bend;
      float rib=thread(fract(frond)-.5,.0026)*(.05+.3*v*v);
      float scallop=.29+.081*cos(frond*6.2831853)+.03*sin(37.699*u+age*3.);
      float lace=thread(v-scallop,.0021)+.42*thread(v-.036-scallop,.001);
      float line=thread(v-.086,.0034)+.47*thread(v-.102,.0014);
      float cap=thread(v-.878,.0031)+.68*thread(v-.934,.007);
      float flow=.47+.53*cos(v*27.+age*4.+fold*2.);
      float charge=thread(v-front,.012)*(1.-phase.x);
      float trim=lace*.16+line*.51+cap*.52+rib;
      float sheen=.013+.03*v+.229*edge+.036*flow*fold;
      a=raised*(sheen+trim+.057*flash)+charge*.2;
      col=mix(vec3(.007,.47,.41),vec3(.33,1.91,1.63),clamp(trim*1.66+edge+.31*flash,0.,1.));
    }else{
      float swirl=sin(119.38052*u+.6*fold-4.*v+age*4.9);
      float heat=max(0.,.78+.181*swirl+.29*fold-v);
      float brush=smoothstep(.03,.6,heat);
      float flare=sin(245.044227*u-2.5*v+age*6.1);
      float flame=thread(v-.08-.061*swirl,.015)+.34*thread(v-.14-.092*swirl,.008);
      float spark=thread(v-.281-.083*swirl-.041*flare,.018);
      flame+=flash*(.83*spark+.32*thread(v-.345-.113*swirl,.02));
      float fire=(.48+.31*fold+.28*edge)*(1.-v);
      float pulse=phase.y>0.?1.-smoothstep(.62,.96,phase.y):.82+.18*phase.x;
      a=pulse*(brush*fire*.604+.62*flame+.161*flash)*(1.-smoothstep(.57,1.,v));
      a+=.19*max(0.,flare+.042*swirl)*brush*(1.-v)*phase.x*pulse;
      col=mix(vec3(1.58,.013,.002),vec3(3.24,.81,.036),clamp(fire*.68-.38*v+.73*flame+.51*flash,0.,1.));
    }
    gl_FragColor=vec4(col,min(.77,a)*camera*aim*tint.z*phase.w);
    `+finish+`
  }
`

// The rays obey the same sight test as the strike. Keep the low cues out
// of sealed rooms, even when the upper air is full of particles.
function exposure(geometry,seg,rows){
  const attr=geometry.getAttribute('limit')
  const reach=new Float32Array(seg+1)
  let previous=-1,gates=-1,X,Z,rangeLimit
  function update(d,x,z,range){
    if(d[3234]===previous&&d[24]===gates&&x===X&&z===Z&&range===rangeLimit)return
    previous=d[3234];gates=d[24];X=x;Z=z;rangeLimit=range
    for(let i=0;i<seg;i++){
      const a=tau*i/seg
      reach[i]=sight(x,z,cos(a),sin(a),range,d)
    }
    reach[seg]=reach[0]
    for(let j=0;j<=rows;j++)attr.array.set(reach,j*(seg+1))
    attr.needsUpdate=true
  }
  return {reach,update}
}

const lightVertex=uniforms+`
  attribute vec2 shade;
  attribute vec3 sprite;
  varying vec4 beam;
  varying vec3 point;
  void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    eye.xy+=sprite.xy*max(0.,sprite.z);
    point=sprite;
    float dist=length(eye.xyz);
    float aim=length(eye.xy)/max(.01,-eye.z);
    float fade=smoothstep(.365,2.196,dist)*max(smoothstep(.06,.242,aim),smoothstep(4.,11.,dist));
    vec3 deep=bounds.w>.5?vec3(.011,.294,.369):vec3(1.32,.013,.001);
    vec3 middle=bounds.w>.5?vec3(.087,1.216,1.18):vec3(3.15,.376,.007);
    vec3 high=bounds.w>.5?vec3(.69,2.11,1.79):vec3(4.13,2.37,.671);
    vec3 col=mix(deep,middle,min(1.,shade.x));
    col=mix(col,high,max(0.,shade.x-1.));
    beam=vec4(col,shade.y*fade*phase.w*(1.-.32*phase.z));
    gl_Position=projectionMatrix*eye;
  }
`
const lightFragment=`
  varying vec4 beam;
  varying vec3 point;
  void main(){
    vec2 p=abs(point.xy);
    float a=beam.a;
    if(point.z>0.){
      float glint=length(p)+4.86*min(p.x,p.y);
      a*=.798*(1.-smoothstep(.12,1.,glint))+.202*pow(max(0.,1.-dot(p,p)),3.);
    }else if(point.z<0.){
      a*=pow(1.-min(1.,p.x),2.);
    }else{
      a*=1.-.71*smoothstep(.52,1.,p.x);
    }
    if(a<.005)discard;
    gl_FragColor=vec4(beam.rgb,a);
    `+finish+`
  }
`

function geometryOfLight(lite){
  // All spokes unobstructed at impact take 1,752 / 3,720 vertices.
  const size=lite?2048:4096,stride=8
  const g=new T.BufferGeometry()
  const data=new T.InterleavedBuffer(new Float32Array(size*stride),stride)
  const order=new T.BufferAttribute(new Uint16Array(size*3),1)
  data.setUsage(T.DynamicDrawUsage);order.setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
  g.setAttribute('shade',new T.InterleavedBufferAttribute(data,2,3))
  g.setAttribute('sprite',new T.InterleavedBufferAttribute(data,3,5))
  g.setIndex(order)
  const v=data.array,f=order.array
  let n=0,faces=0
  function point(x,y,z,color,alpha,u,w,r){
    let i=n++*stride
    v[i++]=x;v[i++]=y;v[i++]=z
    v[i++]=color;v[i++]=alpha
    v[i++]=u;v[i++]=w;v[i]=r
  }
  function join(){
    const k=n-4
    f[faces++]=k;f[faces++]=k+1;f[faces++]=k+2
    f[faces++]=k+2;f[faces++]=k+1;f[faces++]=k+3
  }
  function line(i,x,y,z,dx,dy,dz,tint,a,soft=0){
    point(x-dx,y-dy,z-dz,tint,a,-1,0,-soft)
    point(x+dx,y+dy,z+dz,tint,a,1,0,-soft)
    if(i)join()
  }
  function star(x,y,z,size,tint,a){
    point(x,y,z,tint,a,-1,-1,size)
    point(x,y,z,tint,a,1,-1,size)
    point(x,y,z,tint,a,-1,1,size)
    point(x,y,z,tint,a,1,1,size)
    join()
  }
  function finish(){
    g.setDrawRange(0,faces)
    data.clearUpdateRanges();data.addUpdateRange(0,n*stride)
    order.clearUpdateRanges();order.addUpdateRange(0,faces)
    data.needsUpdate=order.needsUpdate=true
    n=faces=0
  }
  return {g,line,star,finish}
}

// Swifts of light approach the refuge for Moonfall or race out ahead of
// Sunbreak. Both the feathers and the motion point to the safer side.
function swifts(light,reach,seg,lite,moon,r,age,wind,release,flash){
  const {star,line}=light
  const n=lite?12:20
  const signal=1-smoothstep(release,.0,.41)
  const sign=moon?-1:1
  for(let i=0;i<n;i++){
    const k=i*seg/n,a=tau*i/n,stop=reach[k]
    if(stop<r+.22)continue
    const x=cos(a),z=sin(a)
    const t=(age*1.26+(i%2)*.321)%1
    const h=.52+.094*cos(t*PI)
    const tip=r+sign*(t*1.58-1.11)
    const alpha=signal*(.46+.54*wind)*sin(PI*t)
    if(tip<stop-.06){
      star(tip*x,h,tip*z,.194,2,alpha)
      for(let j=0;j<6;j++){
        const u=j/5,w=.022*(1-u)
        const d=tip-sign*.71*u
        line(j,d*x,h+.191*u*u,d*z,-w*z,.72*w,w*x,2-u,alpha*(1-u))
      }
    }
    // Keep a stable band of floating marks on the true perimeter.
    const height=.369+.061*cos(age*3.94+i)
    const radius=.156+.179*flash
    star(r*x,height,r*z,radius,2,.79)
    for(let j=0;j<=6;j++){
      const u=j/6,b=a+(u-.5)*4.93/n
      const w=.021+.015*sin(u*PI)
      const rho=r+.016*sin(u*PI)
      line(j,rho*cos(b),height-.085*sin(u*PI),rho*sin(b),w*cos(b),w,w*sin(b),1.34,.76)
    }
  }
}

// Prominences grow in loops, like the curved magnetic arcs seen around
// an eclipse. Their tips roll over and unravel when the heat is released.
function sunbreak(light,reach,seg,lite,r,age,wind,release,flash,apex){
  const {star,line}=light
  const n=lite?12:20,steps=lite?11:19
  const spread=.19+.81*smoothstep(wind,0,1),shock=1.-pow(1.-release,5)
  for(let i=0;i<n;i++){
    const a=i*tau/n,seed=i*2.3991
    const k=i*seg/n
    const drift=.748+.237*sin(seed+age*5.36)
    const high=1.42+.57*cos(seed+age*3.52)
    const envelope=(.36+.64*wind)*(1.-smoothstep(release,0,.53))
    // A loop of incandescent gas curling off the expanding ring.
    for(let j=0;j<=steps;j++){
      const t=j/steps,b=a+.483*(t-.5)+.137*sin(t*tau+age*2.5)
      const angle=Math.round((b/tau+1)*seg)%seg
      const bend=sin(PI*t)
      const d=(r-.49)*spread+(.63*bend-.29)*drift
      const soft=smoothstep(reach[angle]-d,-.09,.31)
      const y=.38+bend*(high+.62*wind)+.177*sin(age*4.1+7.*t)
      const w=.055+.092*bend*drift
      line(j,d*cos(b),y,d*sin(b),w*cos(b),w*.65,w*sin(b),
        .296+bend*1.21,soft*envelope*(.82-.31*bend))
    }
    // Slow filaments circle the solar medallion and fall like a veil of
    // fire toward the advancing front. Keep the central rack uncovered.
    if(i%2===0){
      for(let j=0;j<=steps;j++){
        const u=j/steps,b=a+1.13*(1.-u)+.227*age
        const d=.977+min(r*.792,6.5)*pow(u,.718)
        const height=apex-.112-(apex-1.42)*u*u
        const w=.021+.036*pow(sin(PI*u),2)
        const visibility=max(smoothstep(height,2.51,4.76),smoothstep(reach[k]-d,0,.49))
        line(j,d*cos(b),height,d*sin(b),w*sin(b),w*.27,-w*cos(b),
          1.66-.81*u,.436*visibility*envelope*sin(PI*u))
      }
    }
    const C=cos(a),S=sin(a),limit=min(r,reach[k]-.184)
    if(limit<.92)continue
    // Strike. Thin shafts tear away from the stag over a much softer pulse.
    if((release>0||flash>0)&&release<.91){
      const extent=min(1,.139+.861*shock)*limit
      const end=1-smoothstep(release,.43,.91)
      for(let j=0;j<=7;j++){
        const u=j/7,d=extent*(.29+.71*u)
        const w=(.027+.107*sin(PI*u))*end
        const h=.42+(.56+.382*sin(seed+age))*u*shock
        line(j,d*C,h,d*S,-S*w,.371*w,C*w,1.96,.88*sin(PI*u)*end)
      }
      // Swept petals spread horizontally from the hooves. Their broad
      // centre catches fire first and thins out to a sparkling outer tip.
      for(let s=-1;s<=1;s+=2){
        for(let j=0;j<=9;j++){
          const u=j/9,b=a+s*.133*sin(u*PI)+.252*u
          const d=limit*(.147+.848*u)*(.36+.64*shock)
          const h=.254+.641*(1.-u)+1.187*sin(u*PI)*(.61+.39*flash)
          const w=.067*(1.+sin(PI*u))*end
          line(j,d*cos(b),h,d*sin(b),-w*sin(b),.87*w,w*cos(b),
            1.981-.79*u,.37*end*sin(PI*u))
        }
      }
      star(C*extent,.81+.36*sin(seed),S*extent,.594+flash*.511,2,end)
    }
    for(let j=0;j<(lite?4:8);j++){
      const v=(i*.1397+j*.1983+age*(.508+.09*cos(seed+j)))%1
      const b=a+.051*sin(seed+j+age)+.28*v
      const d=limit*(.31+.619*v+.064*flash)
      const h=.363+(.27+.32*cos(j))*v+(.206+1.83*wind)*v*v
      const size=.073+.168*pow(cos(seed+3.*j),4)+flash*.186
      const opacity=sin(v*PI)*(.52+.453*wind)
      star(d*cos(b),h,d*sin(b),size,j%3?1.86:.73,opacity)
    }
  }
}

// A shower of cold light outside the shelter. Each streak grows a thin
// silver core on impact, with a bright star where it touches the air.
function moonfall(light,reach,seg,lite,r,age,wind,release,flash,apex){
  const {star,line}=light
  const n=lite?12:24,steps=lite?12:19
  const drop=smoothstep(wind,.04,.67)
  const fall=smoothstep(release,0,.57)
  for(let i=0;i<n;i++){
    const k=i*seg/n+Math.floor(seg/n*.5)
    const a=tau*k/seg,seed=i*2.3991
    const z=sin(a),x=cos(a)
    const extent=reach[k]
    // A spindle of moonlight twists down from the small pupil at the
    // dome's summit. Stars follow its twelve meridians into the shelter.
    if(lite||i%2===0){
      for(let j=0;j<=steps;j++){
        const u=j/steps,t=u*drop
        const theta=a+.357*(1-t)+.211*sin(PI*t+age*.9)
        const h=apex-.333-4.43*t*t
        const d=(r+.131)*sin(1.329*t)+.314*cos(t*4.242+age)
        const w=.033+.132*pow(sin(u*PI),2)
        line(j,d*cos(theta),h,d*sin(theta),-w*sin(theta),.31*w,w*cos(theta),
          1.28+.55*u,(.26+.23*flash)*sin(PI*u)*drop,1)
        if(j===steps)star(d*cos(theta),h,d*sin(theta),.213+.092*flash,1.92,.83*drop)
      }
    }
    // Shafts gather in the sky above the visible refuge even if a stone
    // occludes their landing point down on the court.
    const intensity=.54+.28*sin(seed*3.2+age*4.21)
    const climb=r*(.617+.167*sin(seed))
    const w=.179+.617*intensity
    const base=apex-.863-2.738*wind
    line(0,x*climb,base,z*climb,-z*w,0,x*w,1.56,0,1)
    line(1,x*climb,base+2.516,z*climb,-z*w,0,x*w,1.84,.173+.181*flash,1)
    line(2,x*climb,19.+2.*cos(seed),z*climb,-.34*z*w,0,.34*x*w,1.23,0,1)
    if(extent<=r+.483)continue
    // In danger, a few light drops anticipate the downpour. The lunar
    // meridians inside remain unbroken and much gentler than these shafts.
    const streaks=lite?2:3
    for(let j=0;j<streaks;j++){
      const q=seed+1.697*j
      const fraction=.5+.45*sin(2.17*q)
      const d=r+.292+fraction*(extent-r-.371)
      const t=(q*.364+age*(.839+.26*cos(q)))%1
      const phi=a+.079*cos(q)
      const C=cos(phi),S=sin(phi)
      const y=.406+(1.-t)*(.592+6.*wind)
      const grow=sin(PI*t)
      const a0=grow*(.292+.242*wind)
      const size=.045+.133*grow
      const w=.01+.022*grow
      line(0,d*C,y,d*S,-S*w,0,C*w,1.96,a0)
      line(1,d*C+.151,y+1.254,d*S+.087,-S*w*.28,0,C*w*.28,1.41,0)
      star(d*C,y,d*S,size,2,a0)
    }
    // Long pendants collect on the lip and plunge at the moment the
    // hooves hit the marble. Their bodies stop short of the refuge.
    const sharpen=smoothstep(wind,.553,.924)*(1.-smoothstep(release,.39,.831))
    if(sharpen>0){
      const d=r+min(extent-r-.134,.963+.473*sin(seed))
      const h=.352+(1.-smoothstep(wind,.845,1.))*(4.79+.547*sin(seed))
      const long=2.917+1.62*flash+.331*cos(seed)
      const w=.042+.024*flash
      for(let s=-1;s<=1;s+=2){
        const q=s*.227
        line(0,d*x,h,d*z,-z*w,0,x*w,1.956,sharpen)
        line(1,d*x-z*q,h+.898,d*z+x*q,-z*w,.041,x*w,1.43,sharpen)
        line(2,d*x,h+long,d*z,-z*w*.263,0,x*w*.263,.72,.163*sharpen)
      }
      const width=.226+.18*flash
      line(0,d*x,h,d*z,-z*width,0,x*width,1.96,.44*sharpen,1)
      line(1,d*x,h+long*.481,d*z,-z*width*.783,0,x*width*.783,1.34,.56*sharpen,1)
      line(2,d*x,h+long*2,d*z,-z*width*.34,0,x*width*.34,1.53,0,1)
      star(d*x,h+.169,d*z,.29+.462*flash,2,sharpen)
    }
    if(release>0||flash>0){
      const d=extent-.156-(extent-.526-r)*fall
      const width=.216+.34*flash
      for(const stroke of [0,1]){
        const size=stroke?.057:width
        const alpha=(stroke?.59:.19)*(1-smoothstep(release,.436,.916))
        line(0,x*d,.18,z*d,-z*size,0,x*size,1.84,alpha,1)
        line(1,x*d+.11,3.41,z*d+.07,-z*size*1.13,0,x*size*1.13,1.14,alpha*.63,1)
        line(2,x*d+.317,12.3,z*d+.23,-z*size*.23,0,x*size*.23,.94,0,1)
      }
      star(x*d,.347,z*d,.371+.417*flash,2,.91)
    }
  }
}

export function eclipse(scene,lite){
  const root=new T.Group()
  root.name='Asterion • the moving heavens'
  root.visible=false
  scene.add(root)
  const phase=new T.Vector4(),bounds=new T.Vector4()
  const u={phase:{value:phase},bounds:{value:bounds},apex:{value:9}}
  const seg=lite?72:120,rows=lite?15:24
  const glass=mantle(seg,rows)
  const air=geometryOfLight(lite)
  const field=exposure(glass,seg,rows)
  function add(name,geometry,vertexShader,fragmentShader,order){
    const material=new T.ShaderMaterial({
      uniforms:u,vertexShader,fragmentShader,depthWrite:false,transparent:true,
      side:T.DoubleSide,forceSinglePass:true
    })
    const m=new T.Mesh(geometry,material)
    m.frustumCulled=false;m.renderOrder=order;m.name=name
    root.add(m)
  }
  add('Celestial sign',new T.PlaneGeometry(2,2),diskVertex,diskFragment,7)
  add('Horizon',glass,veilVertex,veilFragment,5)
  add('Prominences and falling light',air.g,lightVertex,lightFragment,6)
  return d=>{
    const stage=d?.[1990],move=d?.[3233],state=d?.[1850]
    const moon=move===8,strike=state===5
    root.visible=stage===3&&(move===7||moon)&&(state===4||strike)
    if(!root.visible)return
    const t=T.MathUtils.clamp(d[1857],0,1)
    const x=d[1851],z=d[1852],r=d[3239],far=max(r+1.32,d[3237]||18)
    const wind=strike?1:t,release=strike?t:0,age=wind*2.2+release*.62
    const flash=strike?(1.-smoothstep(t,.026,.472)):0
    const envelope=strike?1.-smoothstep(t,.539,1):.36+.64*smoothstep(t,0,.162)
    const apex=8.677+.37*sin(age*1.51)+.234*wind
    phase.set(wind,release,flash,envelope)
    bounds.set(r,far,age,moon?1:0)
    u.apex.value=apex
    root.position.set(x,0,z)
    field.update(d,x,z,far)
    swifts(air,field.reach,seg,lite,moon,r,age,wind,release,flash)
    if(moon)moonfall(air,field.reach,seg,lite,r,age,wind,release,flash,apex)
    else sunbreak(air,field.reach,seg,lite,r,age,wind,release,flash,apex)
    air.finish()
  }
}
