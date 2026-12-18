import * as T from 'three'
import {surfLift} from './starMantas.js'

const {PI,sin,cos,pow,min,max,sqrt}=Math,tau=2*PI
const {smoothstep}=T.MathUtils
const count=7,base=3280,burstLife=.78
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// The pearl has a warm inner reflection and violet shadow, with interference
// colours that shift across its surface when either the eye or the tide moves.
const pearlVertex=`
  attribute vec4 note;
  varying vec3 n,viewRay;
  varying vec2 song;
  void main(){
    mat4 transform=modelViewMatrix*instanceMatrix;
    float scale=1.+.34*smoothstep(7.,24.,-transform[3].z);
    vec4 p=transform*vec4(position*scale,1.);
    n=mat3(transform)*normal;
    viewRay=-p.xyz;
    song=note.xy;
    gl_Position=projectionMatrix*p;
  }
`
const pearlFragment=`
  varying vec3 n,viewRay;
  varying vec2 song;
  float square(float x){return x*x;}
  void main(){
    vec3 v=normalize(viewRay),N=normalize(n),R=reflect(-v,N);
    float facing=clamp(dot(v,N),0.,1.);
    float rim=1.-facing;
    float band=sin(16.*rim+R.y*2.9+R.x*1.16+.6*sin(song.x));
    vec3 pink=vec3(1.14,.155,.34);
    vec3 mother=mix(pink,vec3(.235,.143,.75),smoothstep(-.96,.84,band));
    vec3 cream=vec3(1.48,.819,.24);
    vec3 col=mix(mother,cream,.337+.28*R.y+.13*R.x);
    col*=.39+.95*smoothstep(-.53,.18,R.y);
    col+=vec3(1.61,.73,.31)*(.13*square(rim)+.25*square(facing));
    col+=vec3(3.1,2.5,2.)*smoothstep(.85,1.,dot(R,vec3(-.536,.63,.562)));
    col+=vec3(2.8,1.5,.86)*pow(max(0.,dot(R,vec3(.71,-.61,.35))),18.);
    col+=vec3(.66,.22,.02)*exp(-11.*abs(R.y+.57+.06*sin(11.*R.x)));
    col+=vec3(2.08,1.02,.18)*smoothstep(.44,.84,rim);
    col+=vec3(.24,.08,.021)*song.y;
    gl_FragColor=vec4(col,1.);
    `+finish+`
  }
`

// A betta is lofted from nose to tail root along Z. Each fin has an
// independent sweep and folds. The shader sends the beat back along the
// backbone first, then lets the much softer membranes follow it.
function betta(lite){
  const xyz=[],index=[],detail=[],uv=[]
  function grid(mode,cols,rows,point){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,k=xyz.length/3
      xyz.push(...point(u,v,i,j))
      detail.push(mode);uv.push(u,v)
      if(i&&j)index.push(k-cols-2,k-cols-1,k-1,k-1,k-cols-1,k)
    }
  }
  // Nose, cheek, gill plate, flank, peduncle. Radii are half-width and height.
  const body=[
    [.365,.009,.014,.031],[.348,.054,.056,.026],[.296,.084,.093,.016],
    [.224,.103,.122,.012],[.108,.101,.133,.012],[-.01,.084,.107,.021],
    [-.106,.052,.068,.038],[-.179,.031,.042,.042],[-.225,.021,.035,.039],
    [-.25,.003,.008,.038]
  ]
  grid(0,lite?8:12,body.length-1,(u,v,i,j)=>{
    const [z,w,h,y]=body[j]
    return [sin(tau*u)*w,y+cos(tau*u)*h,z]
  })
  // Cap the mouth and the invisible end of the spine.
  const width=lite?8:12,last=(body.length-1)*(width+1)
  for(let i=1;i<width-1;i++)index.push(0,i+1,i,last,last+i,last+i+1)
  // Rosetail. Longer paired outer lobes with radial pleats and a scalloped edge.
  grid(1,lite?10:20,lite?4:7,(u,v)=>{
    const f=2*u-1,a=f*1.11,curl=sin(PI*v),pleat=sin(tau*5*u)
    const d=v*(.496+.016*pleat-.042*cos(f*PI*2)+.044*sin(PI*u))
    return [.027*v*pleat+.017*curl,.041+(.026+.82*d)*sin(a)-v*v*.053,-.189-d*cos(a)]
  })
  // Dorsal sail and pendant anal fin.
  for(const s of [-1,1]){
    grid(2,lite?6:10,lite?3:5,(u,v)=>{
      const spread=.041+.19*pow(sin(PI*u),.71)+.011*cos(u*21)
      const reach=s>0?.286:.35
      return [.026*v*cos(18*u),.018+s*(.047*(1-u)+v*spread),.158-.349*u-v*(reach+.17*u)]
    })
    // Twin trailing filaments extend well past the pleated tail.
    grid(7,1,lite?6:12,(u,v)=>{
      const width=(.048-.041*v)*(u-.5)
      return [.017*sin(v*4.),.011+s*(.16+.121*sin(2.91*v)+.064*v)+width,
        -.432-.481*v-.063*sin(PI*v)]
    })
    // Swept side fins and a long, split ventral ribbon.
    grid(3,lite?3:5,lite?2:4,(u,v)=>[
      s*(.092+.127*v+.024*sin(PI*v)),.004+(u-.5)*(.045+v*.126)-.026*v,.186-.032*u-.24*v])
    grid(4,1,lite?4:7,(u,v)=>[
      s*(.024+.068*v),-.091-.174*v-.046*sin(3.1*v),.21-.31*v+(u-.5)*(.011+.06*sin(PI*v))])
  }
  const stone=new T.IcosahedronGeometry(1).getAttribute('position')
  function jewel(code,x,y,z,w,h,r){
    for(let i=0;i<stone.count;i++){
      index.push(xyz.length/3)
      xyz.push(x+w*stone.getX(i),y+h*stone.getY(i),z+r*stone.getZ(i))
      detail.push(code);uv.push(0,0)
    }
  }
  for(const s of [-1,1]){
    jewel(4,s*.077,.052,.292,.022,.035,.036)
    jewel(5,s*.091,.052,.293,.017,.025,.024)
    if(!lite)jewel(6,s*.104,.061,.298,.007,.009,.009)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('part',new T.Float32BufferAttribute(detail,1))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

const fishVertex=`
  attribute float part;
  attribute vec4 note;
  attribute vec2 home;
  varying vec3 p,n,eye;
  varying vec2 fin;
  varying vec3 paint;
  void main(){
    float t=note.x;
    p=position;fin=uv;
    float tail=smoothstep(.15,.86,.28-p.z);
    float beat=t+5.22*p.z;
    vec3 q=p;
    q.x+=.167*tail*sin(beat);
    q.y+=.067*tail*cos(beat*.67);
    q.z+=.056*tail*sin(beat)*sin(beat);
    if(part>0.5&&part<3.5){
      float lag=sin(beat+uv.x*4.-uv.y*1.8);
      q.x+=.053*lag*uv.y;
      q.y+=.028*cos(beat+uv.x*5.)*uv.y;
      if(part==3.)q.x+=.057*uv.y*sign(p.x)*cos(beat*1.31);
    }
    // In split screen each eye gets its own attenuation, including for
    // teammates. A wizard sees the school skim under the casting hand.
    float own=note.z*(1.-smoothstep(.25,.76,distance(home,cameraPosition.xz)));
    float range=distance(cameraPosition,instanceMatrix[3].xyz);
    float nearEye=smoothstep(.39,1.37,range);
    q*=mix(.23,1.,nearEye)*(1.-.21*own)*sqrt(note.w)*(1.+.252*smoothstep(6.,22.,range));
    vec4 center=instanceMatrix[3];
    center.y-=.196*own;
    vec4 view=modelViewMatrix*center;
    // Give a nearby fish room to duck out of the sight line, even when
    // aiming down while airborne. This uses the active eye in a split view.
    float aim=length(view.xy)/max(.01,-view.z);
    float clear=1.-(1.-smoothstep(1.16,2.19,range))*(1.-smoothstep(.082,.244,aim));
    vec4 point=view+vec4(mat3(modelViewMatrix*instanceMatrix)*q*clear,0.);
    paint=vec3(part,note.y,min(1.,2.4*note.w)*smoothstep(.0,.39,nearEye)*clear);
    n=mat3(modelViewMatrix*instanceMatrix)*normal;
    eye=-point.xyz;
    gl_Position=projectionMatrix*point;
  }
`
const fishFragment=`
  varying vec3 p,n,eye;
  varying vec2 fin;
  varying vec3 paint;
  void main(){
    if(paint.z<.025)discard;
    float part=floor(paint.x+.5);
    vec3 N=normalize(n),v=normalize(eye);
    float sheen=1.-clamp(abs(dot(N,v)),0.,1.);
    float sky=.54+.46*abs(N.y);
    vec3 gold=vec3(1.72,.524,.028);
    vec3 ruby=mix(vec3(.61,.009,.002),vec3(.435,.006,.079),paint.y);
    vec3 sun=vec3(2.26,1.26,.319);
    vec3 col=gold;
    if(part==0.){
      // Imbricated rows of little golden crescents. Fade out the etching
      // before it aliases to black specks at the shared-camera distance.
      float across=fin.x*21.;
      float along=15.3*p.z;
      float row=fract(across)-.5;
      float arc=fract(along+.5*mod(floor(across),2.)+.96*row*row);
      float sharp=1.-smoothstep(.125,.586,max(fwidth(across),fwidth(along)));
      float scales=smoothstep(.04,.22,.24-p.z)*sharp;
      float lip=(1.-smoothstep(.02,.115,abs(.158-arc)))*scales;
      float etch=smoothstep(.795,1.,arc)*scales;
      float gill=abs(p.z-.166-3.7*p.y*p.y);
      float back=smoothstep(.035,.143,p.y);
      col=mix(gold,ruby,.49*back+.25*(1.-sky)+.39*etch);
      col+=sun*(.20*lip+.229*smoothstep(-.013,.091,-p.y));
      col*=.74+.26*sky-.41*(1.-smoothstep(.001,.01,gill));
      col+=vec3(.85,.27,.029)*exp(-143.*abs(gill-.014));
      col+=vec3(1.7,.91,.38)*pow(max(0.,reflect(-v,N).y),18.);
      col+=.06*sun*sheen;
      float mouth=abs(p.y-.019-4.4*(p.z-.31)*(p.z-.31));
      col=mix(col,vec3(.16,.016,.005),smoothstep(.32,.351,p.z)*(1.-smoothstep(.001,.008,mouth)));
      float cheek=length((p.yz-vec2(.003,.26))*vec2(1.,.8));
      col=mix(col,vec3(.79,.064,.033),.59*(1.-smoothstep(.015,.051,cheek)));
    }else if(part<3.5){
      float feather=fin.x*(part<1.5?11.:7.);
      float pleat=.5+.5*cos(6.283*feather+2.8*fin.y);
      float fluting=pleat*pleat*(1.-smoothstep(.25,1.,fwidth(feather)));
      float trim=smoothstep(.927,.99,fin.y)+1.-smoothstep(.0,.041,min(fin.x,1.-fin.x));
      float lace=1.-smoothstep(.01,.033,abs(fin.y-.747-.036*sin(24.*fin.x)));
      col=mix(gold,ruby,.11+.88*smoothstep(.13,.878,fin.y));
      col*=.65+.26*sky;
      col+=gold*(.37*fluting+.031*sky);
      col=mix(col,sun,clamp(.74*trim+.59*lace,0.,1.));
    }else if(part==5.)col=vec3(.017,.006,.031);
    else if(part==7.)col=mix(gold,sun,fin.y);
    else col=sun;
    gl_FragColor=vec4(col,paint.z);
    `+finish+`
  }
`

// All wind strokes, ground marks, caustic glints and catch sprays share a
// dynamic indexed mesh. Sprite corners expand in view space per camera.
const washVertex=`
  attribute vec4 brush,tint;
  attribute vec3 nib;
  varying vec4 dab;
  varying vec3 mark;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float fade=smoothstep(.29,1.21,length(p.xyz));
    float range=smoothstep(6.,23.,-p.z);
    float aim=length(p.xy)/max(.01,-p.z);
    fade*=max(smoothstep(.041,.139,aim),smoothstep(1.19,2.41,-p.z));
    if(brush.z<.5){
      p.xyz+=mat3(modelViewMatrix)*nib*(1.+1.66*range);
    }else{
      p.xy+=brush.xy*brush.w*(1.+.52*range);
    }
    mark=brush.xyz;
    dab=vec4(tint.rgb,tint.a*fade);
    gl_Position=projectionMatrix*p;
  }
`
const washFragment=`
  varying vec4 dab;
  varying vec3 mark;
  void main(){
    vec3 c=dab.rgb;
    float a=dab.a;
    float kind=floor(mark.z+.5);
    vec2 q=abs(mark.xy);
    if(kind==0.){
      a*=1.-.81*smoothstep(.36,.99,q.x);
    }else if(kind==1.){
      float star=q.x+q.y+5.8*min(q.x,q.y);
      a*=1.-smoothstep(.18,1.,star);
      c+=.9*(1.-smoothstep(.025,.31,star));
    }else if(kind==2.){
      a*=pow(max(0.,1.-dot(q,q)),3.);
    }else{
      float r=length(q);
      a*=1.-smoothstep(.6,1.,r);
      c+=vec3(.72,.84,.62)*smoothstep(.32,.8,r);
    }
    if(a<.007)discard;
    gl_FragColor=vec4(c,a);
    `+finish+`
  }
`

const ivory=[4.1,2.86,1.05],amber=[3.2,1.22,.081],
  rose=[1.79,.087,.142],glow=[2.34,.42,.041]
function windBrush(scene,lite){
  // Maximum simultaneous load is the intact trail plus four choruses.
  // 2,734 vertices in reduced detail or 4,732 at full detail.
  const size=lite?3072:5120
  const stride=14
  const values=new T.InterleavedBuffer(new Float32Array(size*stride),stride).setUsage(T.DynamicDrawUsage)
  const faces=new T.BufferAttribute(new Uint16Array(size*3),1).setUsage(T.DynamicDrawUsage)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.InterleavedBufferAttribute(values,3,0))
  g.setAttribute('brush',new T.InterleavedBufferAttribute(values,4,3))
  g.setAttribute('tint',new T.InterleavedBufferAttribute(values,4,7))
  g.setAttribute('nib',new T.InterleavedBufferAttribute(values,3,11))
  g.setIndex(faces)
  const paint=new T.ShaderMaterial({
    vertexShader:washVertex,fragmentShader:washFragment,
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true
  })
  const mesh=new T.Mesh(g,paint)
  mesh.name='Nacre • wakes and starlight'
  mesh.frustumCulled=false
  mesh.renderOrder=6
  scene.add(mesh)
  let length=0,indices=0
  const v=values.array,f=faces.array
  function point(x,y,z,u,t,kind,r,c,a,dx=0,dy=0,dz=0){
    let i=length++*stride
    v[i++]=x;v[i++]=y;v[i++]=z
    v[i++]=u;v[i++]=t;v[i++]=kind;v[i++]=r
    v[i++]=c[0];v[i++]=c[1];v[i++]=c[2];v[i++]=a
    v[i++]=dx;v[i++]=dy;v[i]=dz
  }
  function join(){
    const k=length-4
    f[indices++]=k;f[indices++]=k+1;f[indices++]=k+2
    f[indices++]=k+2;f[indices++]=k+1;f[indices++]=k+3
  }
  function stroke(i,x,y,z,dx,dy,dz,c,a){
    point(x,y,z,-1,0,0,0,c,a,-dx,-dy,-dz)
    point(x,y,z,1,0,0,0,c,a,dx,dy,dz)
    if(i)join()
  }
  function dab(x,y,z,r,c,a,kind=1){
    point(x,y,z,-1,-1,kind,r,c,a);point(x,y,z,1,-1,kind,r,c,a)
    point(x,y,z,-1,1,kind,r,c,a);point(x,y,z,1,1,kind,r,c,a)
    join()
  }
  function finish(){
    mesh.visible=indices>0
    if(!indices)return
    g.setDrawRange(0,indices)
    values.clearUpdateRanges();values.addUpdateRange(0,length*stride);values.needsUpdate=true
    faces.clearUpdateRanges();faces.addUpdateRange(0,indices);faces.needsUpdate=true
    length=indices=0
  }
  return {mesh,stroke,dab,finish}
}

// A hairline current runs only between adjacent live notes. The player can
// begin at either end, so there are no arrows and no implied first pickup.
function current(brush,lite,x,z,ex,ez,time,phase,fade){
  const {stroke,dab}=brush
  const dx=ex-x,dz=ez-z,d=Math.hypot(dx,dz)
  if(d<.42)return
  const nx=dz/d,nz=-dx/d,n=lite?12:22
  for(let s=-1;s<=1;s+=2){
    for(let j=0;j<=n;j++){
      const t=j/n,w=sin(t*PI),swell=sin(t*tau-time*2.42+phase)
      const drift=s*(.066+.124*w)+.139*w*swell
      const y=.198+.238*w+.078*s*swell
      const r=(.007+.009*w)*(s>0?1.21:.76)
      stroke(j,x+t*dx+nx*drift,y,z+t*dz+nz*drift,nx*r,r,nz*r,s>0?ivory:amber,.72*fade)
    }
    const t=.5+.421*s*cos(time*1.39+phase),w=sin(t*PI),swell=sin(t*tau-time*2.42+phase)
    const drift=s*(.066+.124*w)+.139*w*swell
    dab(x+t*dx+nx*drift,.198+.238*w+.078*s*swell,z+t*dz+nz*drift,.088,ivory,.96*fade)
  }
  // The scroll at each midpoint narrows to a hair, like the last stroke
  // of a broad pen. It rises out of the current and falls back into it.
  const steps=lite?11:19,f=.49+.083*sin(phase+time*1.41)
  const rise=.431+.126*cos(phase+time*2.13)
  for(let i=0;i<=steps;i++){
    const u=i/steps,a=9.283*u+.34*sin(phase+time),r=.227-.206*u
    const q=f+r*sin(a)/d,drift=.162+.101*cos(a)*r
    const w=.014*(1-u)
    stroke(i,x+q*dx+nx*drift,rise+r*(.74-cos(a)),z+q*dz+nz*drift,
      w*(nx+nz*sin(a)),w*cos(a),w*(nz-nx*sin(a)),amber,fade*.74)
  }
}

// An open gold setting turning in three dimensions, with a warm glint at
// the end of each horn and a narrow broken reflection down on the paving.
function setting(brush,lite,x,y,z,time,phase,fade,pulse){
  const {stroke,dab}=brush
  const theta=time*.77+phase,radius=.351+.026*pulse
  const n=lite?14:26
  dab(x,y,z,.785,glow,.31*fade,2)
  for(let s=-1;s<=1;s+=2){
    const yaw=theta+.182*s,l=cos(yaw),h=sin(yaw)
    for(let i=0;i<=n;i++){
      const u=i/n,a=s*(.068+u*2.691)
      const end=sin(PI*u)
      const r=radius*(1-.154*sin(u*4.22)),w=.006+.024*end*end
      const horiz=r*sin(a),vert=-r*cos(a)
      const X=x+l*horiz,Y=y+vert,Z=z+h*horiz
      stroke(i,X,Y,Z,l*sin(a)*w,-cos(a)*w,h*sin(a)*w,amber,fade)
      if(i===n)dab(X,Y,Z,.042,ivory,fade,3)
      if(i===n-2)dab(X,Y,Z,.133,ivory,fade)
    }
    // Long interrupted coils of wind on an oblique axis.
    for(let j=0;j<=n;j++){
      const u=j/n,a=theta*2.61+s*PI*.5+u*2.66
      const k=sin(u*PI),r=.442+.083*k,w=.003+k*.013
      stroke(j,x+r*cos(a),y+.267*sin(a+.42)+s*.074,z+r*sin(a),
        w*cos(a),.75*w,w*sin(a),s>0?ivory:rose,fade*.87)
    }
    for(let j=0;j<=n;j++){
      const u=j/n,a=s*PI*.5-theta*.59+2.81*u
      const w=(.009+.013*sin(u*PI))*(1+pulse*.43),r=.421+.066*pulse
      stroke(j,x+r*cos(a),.061,z+r*sin(a),w*cos(a),0,w*sin(a),s>0?amber:ivory,fade)
    }
    // Two broken strands of treasure rise from the foot of the pedestal.
    const turns=lite?8:14
    for(let j=0;j<=turns;j++){
      const u=j/turns,a=s*PI*.5+theta*3.467+u*4.74
      const r=.23-.139*sin(PI*u)
      stroke(j,x+r*cos(a),.089+(y-.29)*u,z+r*sin(a),
        .013*cos(a),.008,.013*sin(a),s>0?amber:rose,fade*.56)
    }
  }
  dab(x,y-.33,z,.073,amber,fade,3)
  dab(x,y+.433,z,.188+.048*pulse,ivory,fade)
  const motes=lite?5:11
  for(let i=0;i<motes;i++){
    const k=phase+2.39*i+time*(i%2?1.18:-.91)
    const t=(i/motes+time*.332)%1
    const r=.27+.297*sin(PI*t)
    dab(x+r*cos(k),.223+1.34*t,z+r*sin(k),i%3?.034:.106,i%2?ivory:amber,fade*sin(PI*t),i%3?3:1)
  }
}

function spray(brush,lite,x,y,z,t,phase){
  const {stroke,dab}=brush
  const fade=1-smoothstep(t,.25,1),scatter=t*(2-t)
  dab(x,y,z,.52+scatter*.67,glow,.54*fade*(1-t),2)
  const spokes=lite?9:17
  for(let i=0;i<spokes;i++){
    const a=i*2.39996+phase
    const distance=.13+scatter*(.72+.413*cos(i*7.31))
    const h=.39+.738*sin(4.127*i)
    const Y=y+h*scatter-.76*t*t
    const X=x+distance*cos(a+t*.623),Z=z+distance*sin(a+t*.623)
    const tint=i%3===0?rose:i%3===1?ivory:amber
    dab(X,Y,Z,(i%2?.17:.061)*(1-.7*t),tint,fade,i%2?1:3)
    if(i%2||lite)continue
    for(let j=0;j<=5;j++){
      const k=j/5,p=t*(.48+.52*k),q=p*(2-p)
      const r=.13+q*(.72+.413*cos(i*7.31))
      const w=.016*k*fade
      stroke(j,x+r*cos(a+p*.623),y+h*q-.76*p*p,z+r*sin(a+p*.623),
        w*sin(a),w,-w*cos(a),tint,.87*k*fade)
    }
  }
  for(let k=0;k<2;k++){
    const n=lite?20:34
    for(let i=0;i<=n;i++){
      const a=tau*i/n,r=.26+scatter*(k?.72:.97),w=(1-t)*.042
      const h=k?y+.25*sin(a+phase)*scatter:.084
      stroke(i,x+r*cos(a),h,z+r*sin(a),w*cos(a),k?w:0,w*sin(a),k?ivory:amber,fade)
    }
  }
}

// Two instanced solids and one set of strokes cover every visible trail,
// including the instant the final burst and the first chorus overlap.
function group(scene,name,capacity,geo,vertexShader,fragmentShader,school=false){
  const m=new T.ShaderMaterial({vertexShader,fragmentShader,
    side:school?T.DoubleSide:T.FrontSide,transparent:school,forceSinglePass:true})
  const mesh=new T.InstancedMesh(geo,m,capacity)
  const notes=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
  notes.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('note',notes)
  let home
  if(school){
    home=new T.InstancedBufferAttribute(new Float32Array(2*capacity),2)
    home.setUsage(T.DynamicDrawUsage)
    geo.setAttribute('home',home)
  }
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name=name
  mesh.frustumCulled=false
  mesh.count=0
  mesh.visible=false
  scene.add(mesh)
  function finish(){
    mesh.visible=mesh.count>0
    if(!mesh.visible)return
    mesh.instanceMatrix.needsUpdate=notes.needsUpdate=true
    if(home)home.needsUpdate=true
  }
  return {mesh,notes,home,finish}
}

export function pearlTrail(scene,lite){
  const pearls=group(scene,'Nacre • singing pearls',count,
    new T.SphereGeometry(1,lite?14:24,lite?10:16),pearlVertex,pearlFragment)
  const perNote=lite?1:2,perWizard=lite?4:6
  const fish=group(scene,'Nacre • goldfish',count*perNote+4*perWizard,
    betta(lite),fishVertex,fishFragment,true)
  const brush=windBrush(scene,lite)
  brush.mesh.visible=false
  const caughtAt=new Float64Array(count)
  const schools=Array.from({length:4},()=>({active:false,anchor:new T.Vector3()}))
  const body=new T.Vector3(),slip=new T.Vector3()
  const pose=new T.Object3D()
  let elapsed=0,serial=0,previous=0,chorusStart=-1
  function swim(x,y,z,dx,dy,dz,bank,size,phase,color,alpha,who,cx,cz){
    pose.position.set(x,y,z)
    pose.rotation.set(-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz),bank,'YXZ')
    pose.scale.setScalar(size)
    pose.updateMatrix()
    const i=fish.mesh.count++
    fish.mesh.setMatrixAt(i,pose.matrix)
    fish.notes.setXYZW(i,phase,color,who,alpha)
    fish.home.setXY(i,cx,cz)
  }

  function escort(x,y,z,phase,fade,t,clock){
    const leaving=t*(2-t)
    for(let i=0;i<perNote;i++){
      const angle=phase+clock*2.06+i*PI+leaving*1.375
      const C=cos(angle),S=sin(angle),r=.564+.063*cos(phase)+leaving*.467
      const height=.282*sin(angle+.54)+leaving*.55
      const pitch=.282*cos(angle+.54)
      const size=(i?.328:.426)*(1-.55*leaving)
      swim(x+r*C,y+height,z+r*S,-r*S,pitch,r*C,.39*sin(angle*2.24),
        size,clock*11.75+phase-3*i,i,fade,0,x,z)
      for(let k=0;k<=8;k++){
        const u=k/8,a=angle-.32-1.13*u
        const w=.014*(1-u)
        brush.stroke(k,x+r*cos(a),y+.282*sin(a+.54)+leaving*.55,z+r*sin(a),
          w*cos(a),w,w*sin(a),i?rose:ivory,fade*.78)
      }
    }
  }

  function chorus(d,who,clock,fade,opening,dt){
    const at=32+16*who,school=schools[who]
    if(!(d[at+4]>0)||who>=d[2438]){
      school.active=false
      return
    }
    const x=d[at],z=d[at+1]
    const y=(d[2500+8*who]||0)+surfLift(d[3250+3*who]||0)
    // Let the trailing fish slip back in a sprint and bank into the turn.
    // Limit the delay on a teleport, a resurrection or a network correction.
    body.set(x,y,z)
    if(!school.active||body.distanceToSquared(school.anchor)>4)school.anchor.copy(body)
    school.active=true
    school.anchor.lerp(body,1-Math.exp(-11*dt))
    slip.copy(school.anchor).sub(body).clampLength(0,.357)
    const pack=perWizard/2
    // The two schools trade height across the wizard. The follower swims
    // through the leader's track a fraction of a beat later.
    for(let i=0;i<perWizard;i++){
      const j=i%pack,side=i>=pack?1:0
      const tempo=2.01+.087*cos(who*3.257)
      const phase=clock*tempo+who*2.153+side*PI-j*.543
      const bob=phase*2+clock*.429+side*PI
      const r=.973+.16*sin(phase+clock*.57)+.047*j-.22*(1-opening)
      const C=cos(phase),S=sin(phase)
      const level=.776+.306*sin(bob)+.072*j
      const size=(.424-j*.048)*(.67+.33*opening)
      const run=phase+clock*9.71-i
      const drag=.343+.32*j
      const X=x+slip.x*drag,Y=y+slip.y*drag,Z=z+slip.z*drag
      swim(X+r*C,Y+level,Z+r*S,-r*S-slip.x*1.61,.56*cos(bob)-slip.y,r*C-slip.z*1.61,
        .46*cos(phase+.78),size,run,side*.78+.08*j,fade,1,x,z)
      if(j===pack-1){
        const steps=lite?9:17
        for(let k=0;k<=steps;k++){
          const u=k/steps,a=phase-.183-u*1.292,w=.013*(1-u)
          const h=level+.306*(sin(bob-.366-u*2.584)-sin(bob))
          const tailX=X+r*cos(a)+slip.x*.56*u,tailZ=Z+r*sin(a)+slip.z*.56*u
          brush.stroke(k,tailX,Y+h,tailZ,
            w*cos(a),w,w*sin(a),side?amber:ivory,.47*(1-u)*fade)
          if(k%4===1)brush.dab(tailX,Y+h,tailZ,.059,ivory,.61*fade)
        }
      }
    }
  }

  return (d,dt)=>{
    const trial=d?.[base]|0
    const intro=d?.[base+1]>0
    const mask=d?.[base+3]|0
    pearls.mesh.count=fish.mesh.count=0
    if(trial!==serial){
      // A subsequent trial may have its first catch in the very frame it
      // arrives. Only a fresh client adopts the current mask silently.
      previous=serial&&trial===serial+1?0:mask
      serial=trial
      caughtAt.fill(-Infinity)
      chorusStart=-1
    }
    if(!trial||intro){
      pearls.mesh.visible=fish.mesh.visible=brush.mesh.visible=false
      return
    }
    elapsed+=max(0,dt||0)
    const clock=d[10]||elapsed
    const remaining=d[base+2],reward=d[base+4]
    // Record only edges actually seen on this client. Late joiners will
    // never replay the catches of a previous party.
    const changed=mask&~previous
    previous=mask
    const fade=smoothstep(remaining,0,.363)
    for(let i=0;i<count;i++){
      const bit=1<<i,at=base+5+i*2
      if(!(mask&bit))caughtAt[i]=-Infinity
      else if(changed&bit)caughtAt[i]=elapsed
      const t=(elapsed-caughtAt[i])/burstLife
      if((remaining<=0||mask&bit)&&t>=1)continue
      const phase=i*1.398+trial*.41
      const pulse=.5+.5*sin(clock*(remaining<4?9.63:3.35)-phase)
      const x=d[at],z=d[at+1],y=1.01+.078*sin(clock*2.23+phase)
      if(t<1){
        spray(brush,lite,x,y,z,t,phase)
        if(t<.71)escort(x,y,z,phase,1-smoothstep(t,.13,.71),t,clock)
        continue
      }
      const k=pearls.mesh.count++
      pose.position.set(x,y,z)
      pose.rotation.set(0,0,0)
      pose.scale.setScalar((.223+.013*pulse)*sqrt(fade))
      pose.updateMatrix()
      pearls.mesh.setMatrixAt(k,pose.matrix)
      pearls.notes.setXYZW(k,clock+phase,pulse,0,0)
      setting(brush,lite,x,y,z,clock,phase,fade,pulse)
      escort(x,y,z,phase,fade,0,clock)
      if(i<count-1&&!(mask&(bit<<1)))current(brush,lite,x,z,d[at+2],d[at+3],clock,phase,fade)
    }
    if(reward>0){
      if(chorusStart<0){
        chorusStart=elapsed
        for(const school of schools)school.active=false
      }
      const gain=smoothstep(reward,0,.81),opening=smoothstep(elapsed-chorusStart,0,.84)
      for(let i=0;i<4;i++)chorus(d,i,clock,gain,opening,max(0,dt||0))
    }else chorusStart=-1
    pearls.finish();fish.finish();brush.finish()
  }
}
