import {sunScars} from './sunScars.js'
import * as T from 'three'
import {courtHeight,courtRise} from './orreryHeight.js'
import {enamel} from './guardianFoundry.js'

const {sin,cos,exp,PI,abs,min,max,sqrt,atan2}=Math,tau=PI*2
const {clamp,smoothstep,lerp}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// One batch per animal. Skin, shell and the moving parts of each cuirass
// share the same wing hinges, so they stay seated through a power stroke.
const SKIN=0,BELLY=1,IVORY=2,ALLOY=3,TRIM=4,BLACK=5,GLOW=6,EYE=7,
  IRIS=8,GLASS=9,PLATE=10,FIN=11,VENT=12,CORE=13,HORN=14

function model(lite,kind){
  const sea=kind===0,moon=kind===2
  const positions=[],ink=[],indices=[]
  function grid(cols,rows,material,sample,label=0){
    const first=positions.length/3
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=j/cols,v=i/rows,p=sample(u,v)
      positions.push(p[0],p[1],p[2])
      ink.push(u,v,material,label)
      if(i&&j){
        const e=first+i*(cols+1)+j
        indices.push(e-cols-2,e-cols-1,e,e-cols-2,e,e-1)
      }
    }
  }
  function oval(at,size,m,tilt=0,n=lite?8:12,layer=0){
    grid(n,Math.ceil(n*.64),m,(u,v)=>{
      const x=size[0]*cos(tau*u)*sin(v*PI),y=size[1]*cos(v*PI)
      return [at[0]+x*cos(tilt)-y*sin(tilt),at[1]+x*sin(tilt)+y*cos(tilt),at[2]+size[2]*sin(tau*u)*sin(v*PI)]
    },layer)
  }
  // Parallel transport the profile along the rail. A flattened section
  // gives a knife edge or shell lip, a round one a tendon or wire.
  function sweep(path,m,radius,n=lite?10:17,sides=lite?5:7,ratio=1,axis=[0,1,0],seed=0){
    const curve=new T.CatmullRomCurve3(path.map(p=>V(...p)))
    const side=V(...axis),cross=V(),frames=[]
    for(let i=0;i<=n;i++){
      const t=i/n,point=curve.getPoint(t),tangent=curve.getTangent(t)
      if(abs(side.dot(tangent))>.999)side.set(1,0,0)
      cross.crossVectors(tangent,side).normalize()
      side.crossVectors(cross,tangent).normalize()
      const r=typeof radius==='number'?radius:radius(t)
      frames.push([point,side.clone().multiplyScalar(r),cross.clone().multiplyScalar(r*ratio)])
    }
    grid(sides,n,m,(u,t)=>{
      const [p,a,b]=frames[Math.round(t*n)]
      const x=cos(u*tau),y=sin(u*tau)
      return [p.x+x*a.x+y*b.x,p.y+x*a.y+y*b.y,p.z+x*a.z+y*b.z]
    },seed)
  }
  function rim(x,y,z,r,thickness,m,begin=0,end=tau){
    grid(lite?22:36,lite?4:6,m,(u,v)=>{
      const a=lerp(begin,end,u),b=tau*v,w=r+thickness*cos(b)
      return [x+w*cos(a),y+w*sin(a),z+thickness*sin(b)]
    })
  }
  // A deep keel and a swept leading edge. The trailing edge scallops
  // where the mobile ribs terminate, well behind the stiff shoulder.
  function surface(s,v,side,offset=0){
    const w=abs(s),muscle=exp(-w*w*16.76)
    const front=2.063-.791*w-1.887*w**2.74
    const chord=(3.165+1.047*muscle)*(1-w**1.38)
    const scallop=(sea?.039:.127)*sin(54*w)*v**3*sin(PI*w)
    const z=front-chord*v+scallop
    const thickness=(.087+.61*muscle+.074*(1-w))*(1-w**4)
    const bulge=Math.max(0,sin(PI*v))**.708*(1.26-.669*v)*thickness
    const center=.12*sin(PI*w)-.113*w**2+.087*sin(v*PI)*(1-w)
    return [s*4.61,center+side*(bulge+offset),z]
  }
  for(const side of [-1,1]){
    grid(lite?54:88,lite?15:28,side>0?SKIN:BELLY,(u,v)=>surface(2*u-1,v,side))
  }
  for(const sign of [-1,1]){
    const mirror=points=>points.map(([x,y,z])=>[sign*x,y,z])
    // Paired cephalic fins form a rolled funnel with a luminous throat.
    // The twins have honed brass edges, Sirocco retains a translucent lip.
    const fin=sea?[[.79,.04,1.47],[1.19,.011,2.041],[1.36,.312,2.49],[1.403,.586,2.846],[1.416,.807,3.156]]:
      moon?[[.786,.03,1.49],[1.147,-.031,1.973],[1.404,.242,2.39],[1.521,.713,2.643],[1.251,1.207,2.776]]:
      [[.836,.062,1.44],[1.186,.041,2.07],[1.431,.215,2.372],[1.784,.496,2.413],[1.89,.963,2.487]]
    sweep(mirror(fin),HORN,t=>.291*(1-t)**.926+.008,lite?14:23,lite?9:14,.497,[1,0,0])
    sweep(mirror(fin.map(([x,y,z],i)=>[x-.061*(1-i/4),y-.179*(1-i/4),z+.101*(1-i/4)])),
      sea?GLOW:TRIM,t=>.056*(1-t)+.005,lite?10:19,5)
    if(sea){
      const trail=mirror([[1.06,.093,1.786],[1.367,.38,2.172],[1.65,.769,1.976],
        [1.897,1.059,1.513],[2.125,1.14,.736],[2.421,1.082,-.249]])
      sweep(trail,FIN,t=>.059*(1-t)+.007,18,5,.58)
      oval(trail[5],[.032,.036,.097],GLOW)
    }
    // A swept dark socket leaves the two glass eyes readable through
    // bright spells. The lid and iris move together when the ray blinks.
    const s=sign,tilt=.398*s
    oval([s*.731,.061,1.622],[.476,.329,.432],sea?SKIN:ALLOY,tilt)
    oval([s*.734,.061,1.862],[.411,.154,.221],BLACK,tilt,16)
    oval([s*.729,.069,1.986],[.332,.097,.127],EYE,tilt,16)
    oval([s*.727,.051,2.081],[.163,.022,.041],IRIS,tilt,14)
    oval([s*.709,.047,2.122],[.026,.024,.014],GLASS,0,8,1)
    sweep(mirror([[.376,.012,2.157],[.583,.09,2.144],[.838,.217,2.043],[1.137,.299,1.893],[1.302,.337,1.371]]),
      sea?IVORY:ALLOY,t=>.009+.078*sin(t*PI)**.53,lite?9:16,6)
    sweep(mirror([[.428,-.09,2.069],[.659,-.072,2.09],[.931,.031,1.977],[1.089,.143,1.81]]),
      sea?FIN:TRIM,t=>.012+.026*sin(t*PI),12,5)
    // Layered grooves taper back under the eyes like the slotted arches
    // of a gill. Their inner ends disappear beneath the mask.
    for(let j=0;j<4;j++){
      const y=-.123-j*.097,back=j*.159
      const ridge=mirror([[.174,y-.122,2.051-back],[.426,y-.053,2.07-back],
        [.731-j*.026,y+.03,1.944-back],[.991-j*.052,y+.157,1.531-back]])
      sweep(ridge,sea?FIN:ALLOY,t=>.032+.049*sin(t*PI),10,5)
      for(const p of ridge){p[1]-=.029;p[2]+=.062}
      sweep(ridge,sea?IVORY:TRIM,t=>.008+.017*sin(t*PI),10,4)
    }
    // Five slotted branchial arches on the pale underside.
    for(let j=0;j<5;j++){
      const v=.281+j*.061
      const arch=[]
      for(let i=0;i<6;i++)arch.push(surface(s*(.034+i*.029),v+.044*sin(i*PI/5),-1,.016))
      sweep(arch,VENT,t=>.057*sin(PI*t)**.48+.002,9,5,1.32,[0,0,1])
      arch.forEach(p=>{p[1]-=.023;p[2]+=.036})
      sweep(arch,sea?IVORY:TRIM,t=>.026*sin(PI*t)**.44+.001,9,4)
    }
    // The wing root meets a row of articulated armour leaves. Tips
    // stay free to bend. Each leaf carries its own bevel and rivet.
    if(!sea){
      for(let j=0;j<7;j++){
        const start=.155+j*.108
        for(const side of [-1,1]){
          const leaf=(u,t)=>{
            const s=start+.101*u+.051*t
            const v=.042+(.631-.32*start+.065*sin(u*PI))*t
            const lift=.031+.061*sin(u*PI)*sin(t*PI)
            return surface(sign*s,v,side,lift)
          }
          grid(lite?4:8,lite?6:11,PLATE,leaf,j)
          if(j<5){
            const pin=leaf(.68,.183)
            pin[1]+=.024*side
            oval(pin,[.048,.038,.048],TRIM,0,6)
          }
        }
      }
    }
    const edge=Array.from({length:16},(_,i)=>surface(sign*(.182+i*.817/15),.019,1))
    sweep(edge,sea?IVORY:ALLOY,t=>.017+.078*(1-t)**.817,lite?17:27,6,.914)
    // Dorsal vanes follow the spine back from the eyes.
    for(let i=0;i<(sea?3:4);i++){
      const x=.251+i*.156,z=1.262-i*.197
      sweep(mirror([[x,.433,z],[x+.063,.722,z-.236],[x+.176,.855-i*.084,z-.893],[x+.262,.693-i*.074,z-1.645]]),
        sea?FIN:ALLOY,t=>.173*sin(PI*(.171+.829*t))**.675+.004,10,6,.481)
    }
  }

  // The brow tapers into a keel mask above a soft black mouth.
  for(const sign of [-1,1]){
    grid(lite?7:11,lite?12:19,sea||!moon?IVORY:PLATE,(u,v)=>{
      const w=.024+.386*(1-exp(-v*5))+.097*sin(v*PI)
      const x=u*w
      const z=2.361-.683*v*v-.151*u**1.37-.286*v**5-.727*(1-v)**5
      const y=-.621+1.464*v+.166*u*(1-v)
      return [sign*x,y,z]
    },-1)
    const lip=[[0,-.284,2.016],[.349,-.246,2.021],[.563,-.169,1.901],[.906,-.036,1.673]]
    sweep(lip.map(([x,y,z])=>[x*sign,y,z]),BLACK,t=>.046*(1-t)**.613+.008,13,7,.826)
    sweep(lip.map(([x,y,z])=>[x*sign,y-.073*(1-x),z-.053]),sea?IVORY:TRIM,t=>.021*(1-t)**.731+.005)
    sweep([[0,.672,1.766],[sign*.287,.607,1.819],[sign*.58,.376,1.993],[sign*.916,.267,1.91]],
      sea?IVORY:ALLOY,t=>.119-.064*t,12,7)
  }
  sweep(Array.from({length:13},(_,i)=>{const v=i/12;return [0,-.621+1.464*v,2.363-.683*v*v-.286*v**5-.727*(1-v)**5]}),sea?IVORY:TRIM,t=>.011+.016*t,18,5)
  if(sea){
    // A tall nacre keel whose luminous seams repeat the fluting of the gills.
    for(let s of [-1,1]){
      sweep([[s*.094,.362,1.967],[s*.182,.787,1.612],[s*.321,1.06,1.057],[s*.571,1.358,.083]],
        IVORY,t=>.128*(1-t)**.758+.007,14,7,.54,[1,0,0])
    }
    oval([0,.284,2.142],[.151,.279,.107],BLACK)
    oval([0,.293,2.162],[.042,.179,.121],GLOW)
    oval([0,.827,.415],[.183,.13,.399],GLASS)
  }else{
    // The little captive sun and moon are bolted into their brow plates.
    // A cast fan of rays and a crescent give different silhouettes.
    const y=.452,z=2.021
    oval([0,y,z-.093],[.416,.407,.27],BLACK,0,16)
    rim(0,y,z+.081,.381,.049,TRIM)
    rim(0,y,z+.127,.283,.021,ALLOY)
    rim(0,y,z+.135,.258,.011,GLOW)
    oval([0,y,z+.104],[.247,.247,.121],CORE,0,18)
    if(moon){
      rim(0,y,z+.193,.194,.034,GLOW,.782,4.861)
      for(const sign of [-1,1]){
        const pts=[[sign*.119,.68,1.511],[sign*.594,.868,1.471],[sign*.762,1.281,1.278],
          [sign*.651,1.544,1.183],[sign*.463,1.686,1.129]]
        sweep(pts,TRIM,t=>.148*(1-t)**.63+.006,18,6,.671,[1,0,0])
      }
    }else{
      for(let j=-3;j<=3;j++){
        const a=j*.357
        const h=1.043-(abs(j)%2)*.252-abs(j)*.019
        sweep([[.421*sin(a),y+.291*cos(a),1.613],[.639*sin(a),y+.591*cos(a),1.643],
          [1.173*h*sin(a),y+h*cos(a),1.353]],TRIM,t=>.009+.104*(1-t)**.614,7,4,.631,[1,0,0])
      }
    }
    for(let j=0;j<12;j++){
      const a=j*tau/12
      oval([.329*cos(a),y+.329*sin(a),z+.11],[.023,.025,.027],TRIM,0,6)
    }
    for(const sign of [-1,1]){
      sweep([[sign*.101,.763,.793],[sign*.522,.741,.659],[sign*.922,.536,.276],
        [sign*.882,.337,-.532],[sign*.227,.371,-1.404]],ALLOY,.087,19,6)
    }
    // A second face of the instrument is visible from the shared camera.
    oval([0,.834,.184],[.582,.189,.618],BLACK,0,22)
    for(let j=0;j<3;j++){
      grid(lite?23:37,5,j===1?GLOW:TRIM,(u,v)=>{
        const a=u*tau,b=v*tau,r=.464-.084*j+.029*cos(b)
        return [r*cos(a),.961+.034*j+.032*sin(b),.184+r*sin(a)]
      })
    }
    oval([0,1.011,.184],[.261,.095,.268],CORE,0,16,-2)
    for(let j=0;j<12;j++){
      const a=j*tau/12
      oval([.498*cos(a),.958,.184+.498*sin(a)],[.053,.073,.053],ALLOY,0,7)
    }
  }
  // Dorsal pinion, rudder and tapered trailing stinger.
  grid(9,10,FIN,(u,v)=>[(u-.5)*.046*(1-v),.231+.839*v*sin(PI*u)**.747,-.486-1.373*u-.487*v])
  const tail=[[0,.019,-1.21],[0,.097,-2.12],[0,.003,-3.19],[0,-.103,-5.333],[0,-.214,-7.263]]
  sweep(tail,sea?FIN:BLACK,t=>.021+.179*(1-t)**2.67,lite?25:43,8)
  if(!sea){
    for(let j=0;j<15;j++){
      const z=-1.819-.326*j,w=.179*(1-j/18)**1.311+.042
      oval([0,.094-.019*j,z],[w,w,.097],j%4===1?TRIM:ALLOY,0,8)
    }
    sweep([[0,-.172,-6.887],[0,-.221,-7.265],[0,-.143,-7.871]],TRIM,t=>.018+.173*sin(t*PI),10,4,.341,[1,0,0])
  }else{
    for(const s of [-1,1]){
      sweep([[s*.449,.037,-1.134],[s*.573,.112,-1.924],[s*.686,.267,-2.717],
        [s*1.046,.021,-4.276],[s*1.243,-.212,-5.609]],GLOW,t=>.041*(1-t)+.011,31,4)
      oval([s*1.243,-.212,-5.609],[.047,.052,.114],GLASS,0,7)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('ink',new T.Float32BufferAttribute(ink,4))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.boundingSphere=new T.Sphere(V(0,0,-1.716),7.86)
  return g
}

const vertex=`
  attribute vec4 ink;
  uniform vec4 motion,bend;
  varying vec4 feature;
  varying vec3 rest,world,N;
  mat2 roll(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void hinge(inout vec3 p,inout vec3 n,float x,float angle){
    float side=sign(p.x);
    float weight=smoothstep(x-.344,x+.344,abs(p.x));
    mat2 m=roll(side*angle*weight);
    p.x-=side*x;
    p.xy=m*p.xy;
    p.x+=side*x;
    n.xy=m*n.xy;
  }
  void main(){
    vec3 p=position,n=normal;
    float t=motion.x,wind=motion.y,strike=motion.z,life=motion.w;
    float fin=abs(p.x);
    float phase=t*1.96+.327*p.z;
    float sway=life*(1.-.418*wind)*(1.-.896*strike);
    if(ink.z==7.||ink.z==8.||ink.w==1.&&ink.z==5.||ink.w==1.&&ink.z==9.){
      p.y=mix(p.y,.048+.358*(abs(p.x)-.71),bend.y*.923);
    }
    if(ink.z==14.&&p.z>1.9){
      p.x+=sign(p.x)*(.066*sin(phase)+.097*wind)*smoothstep(1.91,2.99,p.z);
      p.y+=.11*sin(phase-.6)*smoothstep(1.9,2.98,p.z);
    }
    // Successive, delayed joints preserve the length of the wing during
    // a bank. The last rays of the fin recover behind the leading edge.
    float fold=bend.z;
    hinge(p,n,3.433,sway*.391*sin(phase-2.41)+.147+.126*wind-.43*strike+.246*fold);
    hinge(p,n,2.282,sway*.412*sin(phase-1.613)+.082+.341*wind-.392*strike+.643*fold);
    hinge(p,n,1.122,sway*.316*sin(phase-.631)+.041+.297*wind-.194*strike+.269*fold);
    // Tuck only the inward wing. When the blade origins are close
    // together this keeps both heads and both casting lanes visible.
    float tuck=max(.0,sign(p.x)*bend.w)*max(.0,abs(p.x)-1.073);
    p.x-=sign(p.x)*.868*tuck;
    p.z-=.913*tuck;
    p.y+=.166*tuck;
    float keel=exp(-fin*fin*2.14);
    p.y+=keel*.037*sin(t*2.09+.553*p.z)*life;
    if(p.z< -1.08){
      float length=-1.08-p.z;
      float trail=length*smoothstep(1.079,2.55,-p.z);
      float wave=t*1.883+.913*p.z;
      p.x+=trail*.213*sin(wave)*life;
      p.y+=trail*(.108*cos(wave*.84)*life+.107*wind+.074*strike+.389*fold);
      p.z+=trail*.113*fold;
    }
    feature=ink;
    rest=position;
    N=mat3(modelMatrix)*n;
    world=(modelMatrix*vec4(p,1.)).xyz;
    // The head follows the actual court at the root. Let only a low
    // wingtip or tail skim an uphill step, with a soft landing.
    if(world.y<4.84){
      vec2 ground=world.xz;
      float floorY=${courtRise};
      float contact=max(.0,floorY+.448-world.y);
      world.y+=contact*contact/(.421+contact);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`
const fragment=`
  ${sunScars}
  uniform sampler2D enamel;
  uniform vec4 motion,bend;
  uniform vec3 glow,metal,shell,hide;
  uniform float species,fade;
  varying vec3 rest,world,N;
  varying vec4 feature;
  float ridge(float d,float w){
    float aa=max(fwidth(d),.0001);
    return 1.-smoothstep(w-aa*.35,w+aa*.7,abs(d));
  }
  float sharp(float a,float k){return exp(-abs(a)*k);}
  void main(){
    bool sea=species<.5,moon=species>1.5;
    float now=motion.x,wind=motion.y,strike=motion.z,life=motion.w;
    float type=floor(feature.z+.5),u=feature.x,v=feature.y;
    float w=abs(rest.x)/4.61;
    vec3 view=normalize(cameraPosition-world);
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec3 smoothN=normalize(N);
    smoothN*=dot(smoothN,n)<0.?-1.:1.;
    n=normalize(mix(n,smoothN,type<1.5?.242:.718));
    vec2 p=rest.xz+rest.y*vec2(-.371,.913);
    vec4 salt=texture2D(enamel,p*.684);
    vec4 damage=texture2D(enamel,p*vec2(2.072,1.51)+salt.r*.106);
    #ifdef LITE
      vec4 grain=damage;
    #else
      vec4 grain=texture2D(enamel,p*vec2(.73,7.6)+damage.r*.23);
    #endif
    float fleck=.473*salt.r+.326*damage.r+.201*grain.r;
    float edge=pow(1.-clamp(dot(view,n),0.,1.),2.59);
    float sunward=max(0.,dot(n,normalize(vec3(.517,.853,.422))));
    vec3 r=reflect(-view,n);
    float glint=sharp(r.y-.161,27.);
    float key=pow(max(.0,dot(r,vec3(-.612,.597,.518))),15.);
    float catchLight=pow(max(.0,dot(r,vec3(.216,.189,.956))),41.);
    float iridescence=.5+.5*cos(9.42*(1.-edge)+4.9*fleck+2.078*w);
    float charge=.93*wind+1.23*strike;
    float beat=.73+.27*sin(2.91*now+rest.z*.914-7.176*w);
    float fire=(.761+.278*beat+1.413*charge)*life;
    vec3 pearl=mix(shell*vec3(.71,.917,1.018),shell,iridescence);
    vec3 shade=hide;
    vec3 emission=vec3(0.);
    float polish=.19,alloy=.0;
    if(type<1.5){
      float along=min(v,1.-v);
      float crease=sin(47.124*pow(max(.0001,w),.83)-5.473*v+1.32*v*v);
      float rib=ridge(crease,.096)*smoothstep(.148,.387,w);
      float mantle=smoothstep(.117,.381,w);
      float spot=smoothstep(.472,.761,fleck+.091*salt.b);
      float muscles=.5+.5*cos(25.97*w-2.61*v+salt.r*1.427);
      float back=1.-smoothstep(.011,.097,along);
      float silk=(.18+.371*fleck+.153*muscles);
      float ventral=exp(-w*w*6.37)*type;
      vec3 fin=mix(hide,shell,(sea?.103:.079)*muscles+.071*spot);
      fin=mix(fin,glow*.187,sea?.164+.531*spot:.084+.171*spot);
      fin+=.026*salt.g*glow;
      shade=mix(fin,pearl*.763,ventral*.8+back*.137);
      shade*=.51+.79*silk;
      float ridges=(.031+.071*beat+.063*charge)*rib;
      emission+=glow*fire*(ridges+.216*sharp(along-.013,167.)+.053*back);
      // Mother-of-pearl, broken chevrons and a double inlaid hem.
      float curl=length(vec2(rest.x*.919,rest.z-.487));
      float arc=ridge(curl-1.221,.012)+.61*ridge(curl-1.162,.009);
      float fillet=ridge(along-.074,.007)+ridge(along-.098,.002);
      float line=clamp(.71*arc+.76*fillet,.0,1.);
      shade=mix(shade,metal,line*.913);
      alloy=line;
      if(sea){
        float pores=sharp(v-.293-.031*sin(22.7*w),5.4)*salt.b*mantle;
        float thread=sharp(v-.23-.089*sin(w*9.),133.)+.64*sharp(v-.701-.031*sin(w*18.),145.);
        float resin=sharp(fleck-.43,51.)*damage.r*salt.r;
        emission+=glow*fire*(pores*.759+spot*spot*.083+rib*.064+.188*thread+.233*resin);
        shade+=glow*.042*iridescence;
      }
      polish=.391;
    }else if(type<2.5||type==14.&&sea){
      shade=pearl*(.497+.611*fleck-.106*salt.g-.224*damage.b);
      polish=.367;
      if(type==14.)shade=mix(hide,shade,.223+.777*v);
    }else if(type==3.||type==4.||type==14.){
      alloy=1.;
      shade=metal*(type==4.?.911:type==14.?.367:.213);
      polish=type==4.?.933:.667;
      if(type==14.){
        float band=ridge(fract(v*6.)-.5,.034);
        shade*=.361+.613*band;
        emission+=glow*.043*fire*band;
      }
    }else if(type==5.||type==12.){
      shade=vec3(.003,.004,.007);
      polish=.091;
      if(type==12.)emission+=glow*.214*fire*(.384+.616*beat);
    }else if(type==6.||type==9.){
      shade=pearl*.39;
      emission=glow*fire*(type==9.?2.31:.826);
      polish=.63;
    }else if(type==7.||type==8.){
      shade=vec3(.003,.006,.009);
      emission=glow*fire*(type==8.?2.81:.013);
      polish=.76;
    }else if(type==10.){
      float along=min(u,1.-u);
      float margin=min(along,min(v,1.-v));
      float lip=ridge(margin-.037,.029);
      float engraving=ridge(v-.794+.273*along,.012)+ridge(v-.823+.273*along,.006);
      shade=mix(pearl*(.087+.139*fleck),metal,.181);
      if(feature.w<0.)shade=pearl*.516;
      else{
        vec2 local=vec2((u-.68)*.48,v-.183);
        float orbit=length(local);
        float bezel=ridge(orbit-.099,.013)+.57*ridge(orbit-.124,.004);
        float flute=sin(18.85*u+1.331*v);
        float hatch=sharp(flute,17.)*smoothstep(.27,.44,v)*(1.-smoothstep(.644,.77,v));
        float trim=clamp(lip+.731*bezel+.493*hatch,.0,1.);
        float vein=smoothstep(.101,.349,v)*(1.-smoothstep(.76,.841,v));
        shade=mix(shade,hide,.423*vein+.097*cos(feature.w*3.141593));
        shade=mix(shade,metal,.66*trim);
        emission=glow*fire*(.161*engraving+.396*sharp(v-.963,61.)+.049*bezel);
      }
      alloy=.57+.371*lip;
      polish=.671;
    }else if(type==11.){
      shade=mix(hide,glow*.091,salt.r);
      emission=glow*.314*edge*fire;
    }else{
      // A black glass eclipse, rimmed in running fire.
      vec2 face=feature.w<0.?vec2(rest.x,rest.z-.184)/.259:vec2(rest.x,rest.y-.452)/.247;
      float ring=length(face);
      float spoke=.5+.5*sin(13.*atan(face.y,face.x)-now*.936);
      float flare=sharp(ring-.713,12.7);
      float contact=sharp(ring-.776,39.);
      shade=vec3(.007,.005,.013);
      emission=glow*fire*(moon?.013:contact*2.741+flare*(.796+.742*spoke));
      if(moon&&feature.w<0.)emission+=glow*fire*sharp(ring-.731,28.);
      polish=.091;
    }
    float tarnish=smoothstep(.44,.736,fleck+.16*salt.g+.139*damage.b);
    vec3 verdigris=mix(vec3(.009,.034,.039),vec3(.056,.018,.008),grain.r);
    shade=mix(shade,verdigris,alloy*tarnish*.587);
    shade*=1.-.314*damage.b*alloy-.234*salt.g*alloy;
    vec3 high=mix(vec3(.49,.737,.816),metal,alloy);
    float wet=polish*(.261+.839*grain.a+.321*grain.r);
    vec3 bright=high*wet*(.264*glint+key*1.21+catchLight*1.32+.301*edge);
    vec3 oxide=mix(vec3(.091,.044,.016),vec3(.051,.097,.131),moon?.95:.217);
    float scratch=smoothstep(.321,.69,grain.r)*damage.g+.19*grain.g;
    bright+=alloy*(.296*scratch*oxide+.161*glint*vec3(.977,.882,.773))*wet;
    shade*=1.-.217*alloy*scratch;
    vec3 col=shade*(.177+.573*sunward+.153*max(0.,n.z))+.748*bright;
    col+=glow*.094*edge*(.423+beat)*life;
    vec3 weld=sunScars(p*vec2(.58,.84)+species*2.,salt.r,now,wind+strike);
    if(type<4.5||type==14.)col+=weld*life;
    col+=emission;
    col+=glow*(.047*wind+.09*strike)*(.07+.631*edge+.329*fleck);
    col=mix(col,vec3(1.38,.248,.098),clamp(bend.x*.617,.0,.837));
    if(fade>0.){
      float erosion=1.22-.383*w-.043*abs(rest.z)+.271*(salt.r-.61)-fade*1.39;
      if(erosion<0.)discard;
      col+=glow*sharp(erosion,26.)*.761;
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function turn(a,b,t){
  if(t===1)return b
  return a+t*atan2(sin(b-a),cos(b-a))
}
export function shoreRays(scene,lite){
  const texture=scene.getObjectByName('The Bell Prior • relics and vestments')?.material.enamel??enamel()
  function animal(name,kind,glow,metal,shell,hide){
    const material=new T.ShaderMaterial({
      defines:lite?{LITE:1}:{},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      uniforms:{
        fade:{value:0},revolutions:{value:0},
        enamel:{value:texture},motion:{value:new T.Vector4()},bend:{value:new T.Vector4()},
        species:{value:kind},glow:{value:new T.Color(glow)},metal:{value:new T.Color(metal)},
        shell:{value:new T.Color(shell)},hide:{value:new T.Color(hide)}
      }
    })
    material.map=texture
    material.userData.flat=true
    const ray=new T.Mesh(model(lite,kind),material)
    ray.name=name
    ray.userData.levelOnSlope=true
    ray.visible=false
    scene.add(ray)
    return ray
  }
  const sirocco=animal('Sirocco',0,0x79efea,0x849d9c,0xbcd3cd,0x0b2429)
  const sun=animal('The Syzygy • Sun',1,0xff8624,0xb4693f,0xe9d8bb,0x201218)
  const moon=animal('The Syzygy • Moon',2,0x62beff,0x7899ae,0x222332,0x0a0e1e)
  let locked=false,rejoin=0,dx=0,dz=0,heading=0,inner=0,stopped=true
  return d=>{
    const time=d[10],state=d[1850],stage=d[1990],p=clamp(d[1857]||0,0,1)
    const visible=state!==8&&state!==10&&state!==11
    sirocco.visible=visible&&stage===2
    sun.visible=moon.visible=visible&&stage===4
    if(!sun.visible){locked=false;stopped=true}
    if(!sirocco.visible&&!sun.visible)return
    const base=d[1992]||1,dead=state===7?smoothstep(p,0,1):0
    const size=base*max(.001,1-smoothstep(dead,.416,1))
    const awake=state<2?0:state===2?smoothstep(p,0,.591):1
    const stun=state===6?sin(p*PI):0
    const wind=state===4?smoothstep(p,0,.849):state===5?1-smoothstep(p,0,.27):0
    const strike=state===5?sin(PI*smoothstep(p,0,.787)):0
    const x=d[1851],z=d[1852],yaw=atan2(d[1853],d[1854])
    const arrive=state===12?1-smoothstep(p,.84,1):0
    const active=sun.visible&&d[3233]===9&&(state===4||state===5)
    if(active){
      dx=d[3415]-x;dz=d[3416]-z
      heading=atan2(d[3240],d[3241])
      const across=dx*cos(heading)-dz*sin(heading)
      inner=Math.sign(across)*(1-.73*smoothstep(abs(across)/base,2.56,6.9))
      locked=true;stopped=false
    }else if(locked){
      // The simulation releases the moon coordinates on recovery. Keep
      // the last local offset just long enough to join the moving orbit.
      locked=false;rejoin=time
    }
    const split=active?(state===4?smoothstep(p,0,.12):1):
      !stopped&&time>=rejoin?1-smoothstep(time-rejoin,0,.241):0
    if(!active&&!split)stopped=true
    const orbit=time*1.6
    for(let k=0;k<=(moon.visible?1:0);k++){
      const m=k?moon:stage===2?sirocco:sun
      const u=m.material.uniforms,cycle=time+k*1.463
      const blink=(cycle+1.41)%5.7
      const lid=max(1-awake,dead,smoothstep(blink,0,.049)*(1-smoothstep(blink,.083,.198)))
      const life=awake*(1-dead)
      u.motion.value.set(cycle,wind,strike,life)
      u.fade.value=dead
      u.revolutions.value=d[3456]
      u.bend.value.set(clamp(d[1863]*3.74,0,1),lid,1-awake+dead+.433*stun,inner*split*(k?-1:1))
      const drift=(.174*sin(cycle*2.081)+.119*wind-.244*strike-.387*stun)*(1-arrive)
      let lift=lerp(1.09,2.45+drift,awake)-.721*dead
      let tx=x,tz=z,angle=yaw
      if(moon.visible){
        tx+=lerp(k?1.75*cos(orbit):0,k?3.3:-2.25,arrive)*size
        tz+=k?1.75*size*sin(orbit)*(1-arrive):0
        if(k){
          tx=lerp(tx,x+dx,split);tz=lerp(tz,z+dz,split)
          lift+=lerp(1.986,1.27,arrive)
          angle+=.671*cos(orbit)
        }
        lift=lerp(lift,2.45,split)
        angle=turn(turn(angle,0,arrive),heading,split)
      }
      m.position.set(tx,courtHeight(tx,tz)+(d[1993]||0)+size*lift,tz)
      const bank=(k?.317:.127)*sin(orbit+k*PI)+.213*stun
      const pitch=state===9?-.46:.071+(moon.visible?.166:.114)*wind+.223*strike+.093*stun-.046*cos(cycle*2.081)
      m.rotation.set(lerp(pitch,.673,arrive),angle,(bank*(1-split)*(1-.43*strike)+dead*(k?-1.24:1.24))*(1-arrive),'YXZ')
      m.scale.setScalar(size*(k?lerp(.62,.76,max(split,arrive)):1))
    }
  }
}
